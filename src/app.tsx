// ============================================================
// PART 1: IMPORTS & TOKENS
// ============================================================
import React, { useState, useEffect, useRef, useMemo } from 'react';
import { motion, AnimatePresence, Reorder } from 'framer-motion';
import {
  Home,
  Dumbbell,
  History,
  BarChart3,
  User,
  Check,
  X,
  Plus,
  Minus,
  Camera,
  Droplet,
  BookOpen,
  Sun,
  Apple,
  AlertCircle,
  FileWarning,
  ChevronRight,
  ChevronLeft,
  Scale,
  Footprints,
  Activity,
  RefreshCw,
  Edit3,
  RotateCcw,
  Info,
  GripVertical,
  Trash2,
  Settings,
  AlertTriangle,
  ArrowUp,
  ArrowDown,
  Image,
  Upload,
  Heart,
  Flame,
  Trophy,
} from 'lucide-react';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  ReferenceLine,
} from 'recharts';

const colors = {
  bg: '#0a0a0a',
  surface: '#141414',
  surfaceElevated: '#1c1c1c',
  border: '#262626',
  borderSubtle: '#1f1f1f',
  text: '#f5f5f0',
  textMuted: '#888880',
  textDim: '#555550',
  accent: '#c9a961',
  success: '#7a9970',
  warning: '#b08850',
  danger: '#a05550',
};

// ============================================================
// PART 2: HELPERS
// ============================================================
const round1 = (n) => Math.round(n * 10) / 10;

const formatHMS = (totalSeconds) => {
  const h = Math.floor(totalSeconds / 3600);
  const m = Math.floor((totalSeconds % 3600) / 60);
  const s = totalSeconds % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(
    s
  ).padStart(2, '0')}`;
};

const snapToDumbbell = (target, dumbbells) => {
  if (!dumbbells || dumbbells.length === 0) return round1(target);
  return dumbbells.reduce(
    (best, d) => (Math.abs(d - target) < Math.abs(best - target) ? d : best),
    dumbbells[0]
  );
};

const getEquipmentType = (ex) => {
  if (ex.equipment.includes('barbell')) return 'barbell';
  if (ex.equipment.includes('dumbbell')) return 'dumbbell';
  if (ex.equipment.includes('cable')) return 'cable';
  if (ex.equipment.includes('machine')) return 'machine';
  if (ex.equipment.includes('kettlebell')) return 'kettlebell';
  if (ex.equipment.includes('bodyweight')) return 'bodyweight';
  return 'other';
};

const getEquipmentIncrement = (ex, gymConfig) => {
  if (ex.equipment.includes('barbell')) return gymConfig.barbellIncrement;
  if (ex.equipment.includes('cable')) return gymConfig.cableIncrement;
  if (ex.equipment.includes('machine')) return gymConfig.machineIncrement;
  if (ex.equipment.includes('kettlebell')) return gymConfig.kettlebellIncrement;
  return 2.5;
};

// ============================================================
// PART 2B: STORAGE CONSTANTS
// ============================================================
const STORAGE_KEY = 'app75hard_v3';
const DB_NAME = 'app75hard_photos';
const STORE = 'photos';
const DEFAULT_DUMBBELLS = [
  2.5, 5, 7.5, 10, 12.5, 15, 17.5, 20, 22.5, 25, 27.5, 30, 32.5, 35, 40, 45, 50,
];

// ============================================================
// PART 2C: DEFAULT STATE
// ============================================================
const defaultState = () => ({
  onboarded: false,
  userName: '',
  age: null,
  gender: null,
  startWeight: null,
  goalWeight: null,
  fitnessLevel: null,
  currentDay: 1,
  startDate: new Date().toISOString().split('T')[0],
  units: 'kg',
  baselines: { bench: null, squat: null, deadlift: null, ohp: null, row: null },
  days: {},
  books: [],
  currentBookId: null,
  weightLog: [],
  previousAttempts: [],
  workoutHistory: [],
  exerciseHistory: {},
  machineMemory: {},
  sessionOverrides: {},
  gymConfig: {
    dumbbells: DEFAULT_DUMBBELLS,
    barbellIncrement: 2.5,
    cableIncrement: 5,
    machineIncrement: 5,
    kettlebellIncrement: 4,
  },
});

const blankDay = () => ({
  tasks: {
    workout1: false,
    workout2: false,
    water: false,
    reading: false,
    diet: false,
    photo: false,
  },
  water_ml: 0,
  pages: 0,
  weight: null,
  steps: 0,
  photo_front: null,
  photo_side: null,
  workouts: [],
  outdoor: null,
  soreness: { sore: [], injuries: [] },
  status: 'active',
  needs_review: [],
  manual_entries: [],
  date: new Date().toISOString().split('T')[0],
});

const getDay = (state, dayNum) => state.days[dayNum] || blankDay();

// ============================================================
// PART 2D: STORAGE FUNCTIONS
// ============================================================
const loadState = () => {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return defaultState();
    return { ...defaultState(), ...JSON.parse(raw) };
  } catch (e) {
    return defaultState();
  }
};

const saveState = (s) => {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(s));
  } catch (e) {}
};

const openDB = () =>
  new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => req.result.createObjectStore(STORE);
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });

const savePhoto = async (key, dataUrl) => {
  try {
    const db = await openDB();
    const tx = db.transaction(STORE, 'readwrite');
    tx.objectStore(STORE).put(dataUrl, key);
    return new Promise((res) => {
      tx.oncomplete = () => res(true);
      tx.onerror = () => res(false);
    });
  } catch (e) {
    return false;
  }
};

const loadPhoto = async (key) => {
  try {
    const db = await openDB();
    const tx = db.transaction(STORE, 'readonly');
    const req = tx.objectStore(STORE).get(key);
    return new Promise((res) => {
      req.onsuccess = () => res(req.result);
      req.onerror = () => res(null);
    });
  } catch (e) {
    return null;
  }
};

// ============================================================
// PART 2E: STATE HOOK
// ============================================================
const useAppState = () => {
  const [state, setStateRaw] = useState(loadState);
  const setState = (updater) =>
    setStateRaw((prev) => {
      const next = typeof updater === 'function' ? updater(prev) : updater;
      saveState(next);
      return next;
    });
  return [state, setState];
};

// ============================================================
// PART 7: EXERCISE LIBRARY (40 exercises)
// ============================================================
const EXERCISES = [
  {
    id: 'ex_001',
    name: 'Goblet Squat',
    primary: ['quads', 'glutes'],
    secondary: ['core'],
    pattern: 'squat',
    equipment: ['dumbbell'],
    laterality: 'bilateral',
    loads_spine: false,
    deep_knee: true,
    baseline_ratio: { squat: 0.3 },
    description: {
      focus: 'Quad loading, bracing mechanics, upright squat positioning.',
      why: 'Refines squat mechanics with lower spinal loading.',
      focusPoints: [
        'Rib cage stacked over pelvis',
        'Full foot pressure',
        'Knees track naturally',
        'Control bottom position',
      ],
      errors: ['Forward collapse', 'Heel lift', 'Relaxing at depth'],
      reps: '8-15 reps',
      notes: 'One of the best movements for restoring squat quality.',
    },
  },
  {
    id: 'ex_002',
    name: 'Back Squat',
    primary: ['quads', 'glutes'],
    secondary: ['adductors'],
    pattern: 'squat',
    equipment: ['barbell', 'rack'],
    laterality: 'bilateral',
    loads_spine: true,
    deep_knee: true,
    baseline_ratio: { squat: 1.0 },
    description: {
      focus: 'Global lower body strength and systemic loading.',
      why: 'Primary lower body strength builder with high loading potential.',
      focusPoints: [
        'Brace before descent',
        'Stable knee tracking',
        'Maintain upper back tension',
        'Drive evenly through floor',
      ],
      errors: ['Hips shooting up', 'Losing brace', 'Excessive forward lean'],
      reps: '3-10 reps',
      notes: 'Most squat breakdowns begin with loss of trunk position.',
    },
  },
  {
    id: 'ex_003',
    name: 'Front Squat',
    primary: ['quads', 'glutes'],
    secondary: ['core'],
    pattern: 'squat',
    equipment: ['barbell', 'rack'],
    laterality: 'bilateral',
    loads_spine: true,
    deep_knee: true,
    wrist_extension: true,
    baseline_ratio: { squat: 0.85 },
    description: {
      focus: 'Quad emphasis and trunk stiffness.',
      why: 'Front loading increases quad demand and forces upright posture.',
      focusPoints: ['Elbows high', 'Upper back locked in', 'Stay vertical'],
      errors: ['Elbows collapsing', 'Thoracic rounding'],
      reps: '4-10 reps',
    },
  },
  {
    id: 'ex_004',
    name: 'Bulgarian Split Squat',
    primary: ['quads', 'glutes'],
    secondary: ['adductors'],
    pattern: 'lunge',
    equipment: ['dumbbell', 'bench'],
    laterality: 'unilateral',
    loads_spine: false,
    deep_knee: true,
    baseline_ratio: { squat: 0.18 },
    description: {
      focus: 'Single-leg strength and glute loading.',
      why: 'Massive lower body stimulus with reduced spinal fatigue.',
      focusPoints: [
        'Front foot fully planted',
        'Vertical descent',
        'Own the bottom position',
      ],
      errors: ['Pushing off rear leg', 'Losing pelvic control'],
      reps: '8-15 each side',
    },
  },
  {
    id: 'ex_005',
    name: 'Walking Lunge',
    primary: ['quads', 'glutes'],
    secondary: ['hamstrings'],
    pattern: 'lunge',
    equipment: ['dumbbell'],
    laterality: 'unilateral',
    loads_spine: false,
    deep_knee: true,
    baseline_ratio: { squat: 0.2 },
    description: {
      focus: 'Dynamic unilateral lower body control.',
      why: 'Coordination, conditioning, and hypertrophy.',
      focusPoints: [
        'Long controlled stride',
        'Stable torso',
        'Smooth transitions',
      ],
      errors: ['Short stepping', 'Excessive torso movement'],
      reps: '10-20 total steps',
    },
  },
  {
    id: 'ex_006',
    name: 'Leg Press',
    primary: ['quads', 'glutes'],
    secondary: ['adductors'],
    pattern: 'squat',
    equipment: ['machine'],
    laterality: 'bilateral',
    loads_spine: false,
    deep_knee: true,
    baseline_ratio: { squat: 1.5 },
    description: {
      focus: 'Lower body hypertrophy with reduced balance demands.',
      why: 'High-volume quad loading with lower technical demand.',
      focusPoints: [
        'Full foot pressure',
        'Controlled eccentric',
        'Avoid excessive depth',
      ],
      errors: ['Lower back rounding', 'Locking knees aggressively'],
      reps: '10-20 reps',
    },
  },
  {
    id: 'ex_007',
    name: 'Conventional Deadlift',
    primary: ['posterior_chain', 'glutes'],
    secondary: ['quads', 'core'],
    pattern: 'hinge',
    equipment: ['barbell'],
    laterality: 'bilateral',
    loads_spine: true,
    loaded_flexion: true,
    baseline_ratio: { deadlift: 1.0 },
    description: {
      focus: 'Posterior chain force production and bracing.',
      why: 'One of the highest-output full body strength movements.',
      focusPoints: [
        'Bar close to body',
        'Push floor away',
        'Maintain lat tension',
        'Brace before pull',
      ],
      errors: ['Jerking from floor', 'Lumbar flexion', 'Bar drifting forward'],
      reps: '1-6 reps',
      notes: 'Most deadlift issues begin before the bar leaves the floor.',
    },
  },
  {
    id: 'ex_008',
    name: 'Romanian Deadlift',
    primary: ['hamstrings', 'glutes'],
    secondary: ['erectors'],
    pattern: 'hinge',
    equipment: ['barbell'],
    laterality: 'bilateral',
    loads_spine: true,
    loaded_flexion: true,
    baseline_ratio: { deadlift: 0.65 },
    description: {
      focus: 'Hamstring loading under stretch.',
      why: 'One of the best posterior chain hypertrophy movements.',
      focusPoints: [
        'Push hips backward',
        'Soft knees',
        'Maintain tension throughout',
      ],
      errors: ['Squatting the movement', 'Losing hamstring tension'],
      reps: '6-12 reps',
    },
  },
  {
    id: 'ex_009',
    name: 'Dumbbell RDL',
    primary: ['hamstrings', 'glutes'],
    secondary: ['erectors'],
    pattern: 'hinge',
    equipment: ['dumbbell'],
    laterality: 'bilateral',
    loads_spine: true,
    loaded_flexion: true,
    baseline_ratio: { deadlift: 0.3 },
    description: {
      focus: 'Controlled hinge mechanics and hamstring tension.',
      focusPoints: [
        'Dumbbells stay close',
        'Reach hips backward',
        'Slow eccentric',
      ],
      errors: ['Rounded shoulders', 'Excessive knee bend'],
      reps: '8-15 reps',
    },
  },
  {
    id: 'ex_010',
    name: 'Hip Thrust',
    primary: ['glutes'],
    secondary: ['hamstrings'],
    pattern: 'hinge',
    equipment: ['barbell', 'bench'],
    laterality: 'bilateral',
    loads_spine: false,
    baseline_ratio: { deadlift: 0.85 },
    description: {
      focus: 'Peak glute shortening and hip extension.',
      why: 'High glute stimulus with lower spinal fatigue.',
      focusPoints: [
        'Full lockout',
        'Posterior pelvic tilt',
        'Controlled tempo',
      ],
      errors: ['Hyperextending lumbar spine', 'Rushing reps'],
      reps: '8-15 reps',
    },
  },
  {
    id: 'ex_011',
    name: 'Single-Leg RDL',
    primary: ['hamstrings', 'glutes'],
    secondary: ['core'],
    pattern: 'hinge',
    equipment: ['dumbbell'],
    laterality: 'unilateral',
    loads_spine: true,
    loaded_flexion: true,
    baseline_ratio: { deadlift: 0.2 },
    description: {
      focus: 'Single-leg stability and posterior chain control.',
      focusPoints: ['Hips square', 'Reach long', 'Maintain balance'],
      errors: ['Hip rotation', 'Losing trunk position'],
      reps: '8-12 each side',
    },
  },
  {
    id: 'ex_012',
    name: 'Kettlebell Swing',
    primary: ['glutes', 'hamstrings'],
    secondary: ['core'],
    pattern: 'hinge',
    equipment: ['kettlebell'],
    laterality: 'bilateral',
    loads_spine: true,
    baseline_ratio: { deadlift: 0.2 },
    description: {
      focus: 'Explosive hip extension and conditioning.',
      focusPoints: [
        'Snap hips aggressively',
        'Arms relaxed',
        'Hinge, do not squat',
      ],
      errors: ['Lifting with shoulders', 'Excessive squat pattern'],
      reps: '15-25 reps',
    },
  },
  {
    id: 'ex_042',
    name: 'Glute Bridge',
    primary: ['glutes'],
    secondary: ['hamstrings'],
    pattern: 'hinge',
    equipment: ['bodyweight'],
    laterality: 'bilateral',
    loads_spine: false,
    description: {
      focus: 'Glute activation and hip extension.',
      focusPoints: [
        'Drive through heels',
        'Squeeze at top',
        'Avoid lumbar extension',
      ],
      reps: '12-20 reps',
    },
  },
  {
    id: 'ex_013',
    name: 'Barbell Bench Press',
    primary: ['chest', 'triceps'],
    secondary: ['shoulders'],
    pattern: 'push',
    equipment: ['barbell', 'bench'],
    laterality: 'bilateral',
    loads_spine: false,
    wrist_extension: true,
    baseline_ratio: { bench: 1.0 },
    description: {
      focus: 'Upper body pressing strength.',
      focusPoints: [
        'Upper back tightness',
        'Stable bar path',
        'Consistent leg drive',
      ],
      errors: ['Loose shoulders', 'Elbows flaring excessively'],
      reps: '3-10 reps',
    },
  },
  {
    id: 'ex_014',
    name: 'Dumbbell Bench Press',
    primary: ['chest', 'triceps'],
    secondary: ['shoulders'],
    pattern: 'push',
    equipment: ['dumbbell', 'bench'],
    laterality: 'bilateral',
    loads_spine: false,
    baseline_ratio: { bench: 0.4 },
    description: {
      focus: 'Chest hypertrophy and unilateral control.',
      focusPoints: [
        'Control both dumbbells evenly',
        'Stable shoulders',
        'Full range',
      ],
      errors: ['Uneven pressing', 'Excessive arching'],
      reps: '8-12 reps',
    },
  },
  {
    id: 'ex_015',
    name: 'Incline Dumbbell Press',
    primary: ['chest', 'shoulders'],
    secondary: ['triceps'],
    pattern: 'push',
    equipment: ['dumbbell', 'bench'],
    laterality: 'bilateral',
    loads_spine: false,
    baseline_ratio: { bench: 0.35 },
    description: {
      focus: 'Upper chest emphasis.',
      focusPoints: ['Controlled descent', 'Press upward and inward'],
      errors: ['Bench angle too high'],
      reps: '8-12 reps',
    },
  },
  {
    id: 'ex_016',
    name: 'Push-Up',
    primary: ['chest', 'triceps'],
    secondary: ['shoulders', 'core'],
    pattern: 'push',
    equipment: ['bodyweight'],
    laterality: 'bilateral',
    loads_spine: false,
    wrist_extension: true,
    description: {
      focus: 'Bodyweight pressing and trunk stiffness.',
      focusPoints: ['Straight body line', 'Full range', 'Controlled lowering'],
      errors: ['Sagging hips', 'Partial reps'],
      reps: '10-25 reps',
    },
  },
  {
    id: 'ex_017',
    name: 'Machine Chest Press',
    primary: ['chest', 'triceps'],
    secondary: ['shoulders'],
    pattern: 'push',
    equipment: ['machine'],
    laterality: 'bilateral',
    loads_spine: false,
    baseline_ratio: { bench: 0.85 },
    description: {
      focus: 'Chest hypertrophy with increased stability.',
      focusPoints: ['Controlled tempo', 'Stable shoulder positioning'],
      errors: ['Locking elbows aggressively'],
      reps: '10-15 reps',
    },
  },
  {
    id: 'ex_018',
    name: 'Cable Pec Fly',
    primary: ['chest'],
    secondary: ['shoulders'],
    pattern: 'isolation',
    equipment: ['cable'],
    laterality: 'bilateral',
    loads_spine: false,
    description: {
      focus: 'Chest isolation and shortened-position tension.',
      focusPoints: ['Soft elbows', 'Controlled stretch', 'Squeeze inward'],
      errors: ['Excessive shoulder stretch'],
      reps: '12-20 reps',
    },
  },
  {
    id: 'ex_019',
    name: 'Overhead Press',
    primary: ['shoulders', 'triceps'],
    secondary: ['core'],
    pattern: 'push',
    equipment: ['barbell'],
    laterality: 'bilateral',
    loads_spine: true,
    overhead: true,
    baseline_ratio: { ohp: 1.0 },
    description: {
      focus: 'Vertical pressing strength and trunk stiffness.',
      focusPoints: ['Glutes tight', 'Ribs down', 'Bar stacked over midfoot'],
      errors: ['Overarching lower back'],
      reps: '4-8 reps',
    },
  },
  {
    id: 'ex_020',
    name: 'Dumbbell Shoulder Press',
    primary: ['shoulders', 'triceps'],
    secondary: [],
    pattern: 'push',
    equipment: ['dumbbell'],
    laterality: 'bilateral',
    loads_spine: true,
    overhead: true,
    baseline_ratio: { ohp: 0.4 },
    description: {
      focus: 'Shoulder strength and stability.',
      focusPoints: ['Stable pressing path', 'Controlled lowering'],
      reps: '8-12 reps',
    },
  },
  {
    id: 'ex_021',
    name: 'Machine Shoulder Press',
    primary: ['shoulders', 'triceps'],
    secondary: [],
    pattern: 'push',
    equipment: ['machine'],
    laterality: 'bilateral',
    loads_spine: false,
    overhead: true,
    baseline_ratio: { ohp: 0.85 },
    description: {
      focus: 'Shoulder hypertrophy.',
      focusPoints: ['Controlled pressing', 'Full range'],
      reps: '10-15 reps',
    },
  },
  {
    id: 'ex_022',
    name: 'Cable Lateral Raise',
    primary: ['shoulders'],
    secondary: [],
    pattern: 'isolation',
    equipment: ['cable'],
    laterality: 'unilateral',
    loads_spine: false,
    description: {
      focus: 'Side delt isolation.',
      focusPoints: ['Lead with elbows', 'Smooth tempo', 'Constant tension'],
      errors: ['Swinging weight'],
      reps: '12-20 reps',
    },
  },
  {
    id: 'ex_023',
    name: 'Barbell Row',
    primary: ['back', 'biceps'],
    secondary: ['erectors'],
    pattern: 'pull',
    equipment: ['barbell'],
    laterality: 'bilateral',
    loads_spine: true,
    loaded_flexion: true,
    baseline_ratio: { row: 1.0 },
    description: {
      focus: 'Upper back thickness and pulling strength.',
      focusPoints: ['Stable torso angle', 'Pull elbows back', 'Maintain brace'],
      errors: ['Standing up each rep', 'Excessive momentum'],
      reps: '6-12 reps',
    },
  },
  {
    id: 'ex_024',
    name: 'Dumbbell Row',
    primary: ['back', 'biceps'],
    secondary: ['shoulders'],
    pattern: 'pull',
    equipment: ['dumbbell', 'bench'],
    laterality: 'unilateral',
    loads_spine: false,
    baseline_ratio: { row: 0.4 },
    description: {
      focus: 'Lat engagement and unilateral pulling.',
      focusPoints: ['Pull toward hip', 'Stable torso', 'Full stretch'],
      reps: '8-12 reps',
    },
  },
  {
    id: 'ex_025',
    name: 'Cable Seated Row',
    primary: ['back', 'biceps'],
    secondary: ['shoulders'],
    pattern: 'pull',
    equipment: ['cable'],
    laterality: 'bilateral',
    loads_spine: false,
    baseline_ratio: { row: 0.85 },
    description: {
      focus: 'Mid-back hypertrophy.',
      focusPoints: ['Chest tall', 'Controlled squeeze', 'Full reach forward'],
      reps: '10-15 reps',
    },
  },
  {
    id: 'ex_026',
    name: 'Chest-Supported Row',
    primary: ['back', 'biceps'],
    secondary: ['shoulders'],
    pattern: 'pull',
    equipment: ['dumbbell', 'bench'],
    laterality: 'bilateral',
    loads_spine: false,
    baseline_ratio: { row: 0.4 },
    description: {
      focus: 'Upper back loading with reduced lower back fatigue.',
      focusPoints: ['Pull through elbows', 'Controlled tempo'],
      reps: '8-12 reps',
    },
  },
  {
    id: 'ex_027',
    name: 'Face Pull',
    primary: ['shoulders', 'back'],
    secondary: [],
    pattern: 'pull',
    equipment: ['cable'],
    laterality: 'bilateral',
    loads_spine: false,
    description: {
      focus: 'Rear delt and scapular control.',
      focusPoints: [
        'Elbows high',
        'Pull toward face',
        'External rotation finish',
      ],
      errors: ['Using momentum'],
      reps: '12-20 reps',
    },
  },
  {
    id: 'ex_028',
    name: 'Pull-Up',
    primary: ['back', 'biceps'],
    secondary: ['core'],
    pattern: 'pull',
    equipment: ['bodyweight'],
    laterality: 'bilateral',
    loads_spine: false,
    overhead: true,
    description: {
      focus: 'Relative upper body strength.',
      focusPoints: ['Full hang', 'Pull elbows down', 'Controlled eccentric'],
      errors: ['Swinging', 'Half reps'],
      reps: '5-12 reps',
    },
  },
  {
    id: 'ex_029',
    name: 'Lat Pulldown',
    primary: ['back', 'biceps'],
    secondary: ['shoulders'],
    pattern: 'pull',
    equipment: ['cable'],
    laterality: 'bilateral',
    loads_spine: false,
    overhead: true,
    baseline_ratio: { row: 0.85 },
    description: {
      focus: 'Lat hypertrophy and vertical pulling strength.',
      focusPoints: [
        'Pull elbows toward ribs',
        'Chest tall',
        'Controlled stretch',
      ],
      errors: ['Pulling behind neck', 'Excessive leaning'],
      reps: '8-15 reps',
    },
  },
  {
    id: 'ex_030',
    name: 'Chin-Up',
    primary: ['back', 'biceps'],
    secondary: ['core'],
    pattern: 'pull',
    equipment: ['bodyweight'],
    laterality: 'bilateral',
    loads_spine: false,
    overhead: true,
    description: {
      focus: 'Lats and biceps.',
      focusPoints: ['Supinated grip', 'Full range', 'Controlled lowering'],
      reps: '5-12 reps',
    },
  },
  {
    id: 'ex_031',
    name: 'Dumbbell Curl',
    primary: ['biceps'],
    secondary: [],
    pattern: 'isolation',
    equipment: ['dumbbell'],
    laterality: 'bilateral',
    elbow_isolation: true,
    description: {
      focus: 'Bicep hypertrophy.',
      focusPoints: ['Elbows stable', 'Full supination', 'Controlled lowering'],
      reps: '10-15 reps',
    },
  },
  {
    id: 'ex_032',
    name: 'Cable Tricep Pushdown',
    primary: ['triceps'],
    secondary: [],
    pattern: 'isolation',
    equipment: ['cable'],
    laterality: 'bilateral',
    elbow_isolation: true,
    description: {
      focus: 'Tricep isolation.',
      focusPoints: ['Elbows fixed', 'Full extension', 'Constant tension'],
      reps: '10-15 reps',
    },
  },
  {
    id: 'ex_033',
    name: 'Hammer Curl',
    primary: ['biceps'],
    secondary: ['forearms'],
    pattern: 'isolation',
    equipment: ['dumbbell'],
    laterality: 'bilateral',
    elbow_isolation: true,
    description: {
      focus: 'Brachialis and forearm development.',
      focusPoints: ['Neutral grip', 'Controlled tempo'],
      reps: '10-15 reps',
    },
  },
  {
    id: 'ex_034',
    name: 'Overhead Tricep Extension',
    primary: ['triceps'],
    secondary: [],
    pattern: 'isolation',
    equipment: ['dumbbell'],
    laterality: 'bilateral',
    elbow_isolation: true,
    overhead: true,
    description: {
      focus: 'Long head tricep loading.',
      focusPoints: ['Full stretch', 'Stable elbows'],
      reps: '10-15 reps',
    },
  },
  {
    id: 'ex_035',
    name: 'Hanging Knee Raise',
    primary: ['core'],
    secondary: ['back'],
    pattern: 'isolation',
    equipment: ['bodyweight'],
    laterality: 'bilateral',
    loads_spine: false,
    description: {
      focus: 'Anterior core and hip flexor control.',
      focusPoints: ['Posterior pelvic tilt', 'Controlled lowering'],
      reps: '10-20 reps',
    },
  },
  {
    id: 'ex_036',
    name: 'Cable Crunch',
    primary: ['core'],
    secondary: [],
    pattern: 'isolation',
    equipment: ['cable'],
    laterality: 'bilateral',
    loaded_flexion: true,
    description: {
      focus: 'Weighted spinal flexion.',
      focusPoints: ['Flex through trunk', 'Keep hips stable'],
      reps: '12-20 reps',
    },
  },
  {
    id: 'ex_037',
    name: 'Plank',
    primary: ['core'],
    secondary: ['shoulders', 'glutes'],
    pattern: 'isolation',
    equipment: ['bodyweight'],
    laterality: 'bilateral',
    loads_spine: false,
    description: {
      focus: 'Anti-extension trunk stiffness.',
      focusPoints: ['Glutes tight', 'Ribs down', 'Full-body tension'],
      reps: '30-90 sec',
    },
  },
  {
    id: 'ex_038',
    name: 'Side Plank',
    primary: ['core'],
    secondary: ['shoulders'],
    pattern: 'isolation',
    equipment: ['bodyweight'],
    laterality: 'unilateral',
    loads_spine: false,
    description: {
      focus: 'Lateral core stability.',
      focusPoints: ['Straight body line', 'Hips elevated', 'Stable shoulders'],
      reps: '20-60 sec each side',
    },
  },
  {
    id: 'ex_039',
    name: 'Standing Calf Raise',
    primary: ['calves'],
    secondary: [],
    pattern: 'isolation',
    equipment: ['machine'],
    laterality: 'bilateral',
    description: {
      focus: 'Gastrocnemius hypertrophy.',
      focusPoints: ['Full stretch', 'Full contraction', 'Controlled tempo'],
      reps: '12-20 reps',
    },
  },
  {
    id: 'ex_040',
    name: 'Seated Calf Raise',
    primary: ['calves'],
    secondary: [],
    pattern: 'isolation',
    equipment: ['machine'],
    laterality: 'bilateral',
    description: {
      focus: 'Soleus development.',
      focusPoints: ['Slow eccentric', 'Deep stretch', 'Full lockout'],
      reps: '15-25 reps',
    },
  },
];

// ============================================================
// PART 8: RECOVERY LIBRARY (18 exercises)
// ============================================================
const RECOVERY_EXERCISES = [
  {
    id: 'rec_001',
    name: 'Cat-Cow',
    category: 'mobility',
    primary: ['back'],
    duration: '6-12 slow reps',
    notes: 'Move vertebra by vertebra. Quality, not stretching aggressively.',
  },
  {
    id: 'rec_002',
    name: 'Thoracic Opener',
    category: 'mobility',
    primary: ['back', 'shoulders'],
    duration: '30-60 sec holds',
    notes: 'Forearms on bench, palms facing each other, head between arms.',
  },
  {
    id: 'rec_003',
    name: 'Hip Flexor Stretch',
    category: 'mobility',
    primary: ['quads', 'core'],
    duration: '30-60 sec each side',
    notes:
      'Half-kneeling. Squeeze rear glute. Contraction creates the stretch quality.',
  },
  {
    id: 'rec_004',
    name: 'Dead Bug',
    category: 'isometric',
    primary: ['core'],
    sets: 3,
    reps: '6-12 each side',
    notes: 'Trunk control drill. Lower back stays pressed into floor.',
  },
  {
    id: 'rec_005',
    name: 'Bird Dog',
    category: 'isometric',
    primary: ['core', 'back'],
    sets: 3,
    reps: '6-10 each side',
    notes: 'Hips square, reach long not high. No rotation.',
  },
  {
    id: 'rec_006',
    name: 'Side Plank Hold (recovery)',
    category: 'isometric',
    primary: ['core'],
    duration: '20-60 sec each side',
    notes: 'Recovery variant. Lower intensity, focus on alignment.',
  },
  {
    id: 'rec_007',
    name: 'Stationary Bike Z2',
    category: 'aerobic',
    primary: ['legs'],
    duration: '20-45 min',
    notes:
      'Conversational pace. If you cannot hold a conversation, you are going too hard.',
  },
  {
    id: 'rec_008',
    name: 'Walking',
    category: 'aerobic',
    primary: ['legs'],
    duration: '20-60 min',
    notes: 'Easy pace. Conversational. Recovery driver, not cardio session.',
  },
  {
    id: 'rec_009',
    name: 'Band Pull-Apart',
    category: 'corrective',
    primary: ['shoulders', 'back'],
    sets: 3,
    reps: '12-25',
    notes: 'Control shoulder blades. Avoid shrugging.',
  },
  {
    id: 'rec_010',
    name: 'Wall Slides',
    category: 'corrective',
    primary: ['shoulders'],
    sets: 3,
    reps: '8-15',
    notes: 'Maintain wall contact. Effective before pressing or overhead work.',
  },
  {
    id: 'rec_011',
    name: 'Glute Bridge Hold',
    category: 'corrective',
    primary: ['glutes', 'core'],
    duration: '20-45 sec holds',
    notes: 'Isometric variant. Activation and low-fatigue recovery.',
  },
  {
    id: 'rec_012',
    name: 'Standing Hip Circles',
    category: 'mobility',
    primary: ['glutes', 'quads'],
    duration: '5-10 each direction',
    notes: 'Joint control work, not flexibility work.',
  },
  {
    id: 'rec_013',
    name: '90/90 Hip Stretch',
    category: 'mobility',
    primary: ['glutes', 'quads'],
    duration: '60-90 sec each side',
    notes:
      'One leg in front (90 hip/knee), one out side (90 hip/knee). Best hip mobility drill.',
  },
  {
    id: 'rec_014',
    name: 'Couch Stretch',
    category: 'mobility',
    primary: ['quads', 'core'],
    duration: '60-90 sec each side',
    notes: 'Foot up against wall, kneel in front, drive hips forward.',
  },
  {
    id: 'rec_015',
    name: 'Pigeon Stretch',
    category: 'mobility',
    primary: ['glutes'],
    duration: '60-90 sec each side',
    notes:
      'Front shin perpendicular, rear leg extended. Glute and external rotator mobility.',
  },
  {
    id: 'rec_016',
    name: 'Foam Roll Thoracic Extension',
    category: 'mobility',
    primary: ['back'],
    duration: '90 sec',
    notes:
      'Foam roller across mid-back, hands behind head, extend over the roller.',
  },
  {
    id: 'rec_017',
    name: 'Dead Hang',
    category: 'mobility',
    primary: ['shoulders', 'back'],
    duration: '30-60 sec',
    notes: 'Passive shoulder decompression. Hang from a pull-up bar.',
  },
  {
    id: 'rec_018',
    name: 'Diaphragmatic Breathing',
    category: 'recovery',
    primary: ['core'],
    duration: '5 min',
    notes: 'Supine, hands on belly. Slow nasal breathing.',
  },
];

// ============================================================
// PART 9: MUSCLE GROUPS / INJURY RULES / SPLITS / DAILY TASKS
// ============================================================
const MUSCLE_GROUPS = [
  { id: 'chest', label: 'Chest' },
  { id: 'back', label: 'Back' },
  { id: 'shoulders', label: 'Shoulders' },
  { id: 'biceps', label: 'Biceps' },
  { id: 'triceps', label: 'Triceps' },
  { id: 'quads', label: 'Quads' },
  { id: 'hamstrings', label: 'Hamstrings' },
  { id: 'glutes', label: 'Glutes' },
  { id: 'calves', label: 'Calves' },
  { id: 'core', label: 'Core' },
  { id: 'posterior_chain', label: 'Lower back' },
  { id: 'knee', label: 'Knee' },
  { id: 'shoulder_joint', label: 'Shoulder joint' },
  { id: 'wrist', label: 'Wrist' },
  { id: 'elbow', label: 'Elbow' },
];

const MUSCLE_FAMILY = {
  back: ['back', 'posterior_chain'],
  posterior_chain: ['posterior_chain', 'back', 'hamstrings'],
  hamstrings: ['hamstrings', 'posterior_chain'],
};

const INJURY_RULES = {
  back: {
    blocks: (ex) => ex.loads_spine || ex.loaded_flexion,
    blocksMuscles: ['posterior_chain'],
    note: 'Spine-loaded and loaded-flexion movements excluded',
  },
  posterior_chain: {
    blocks: (ex) => ex.loads_spine || ex.loaded_flexion,
    blocksMuscles: ['posterior_chain', 'back'],
    note: 'Spine-loaded and loaded-flexion movements excluded',
  },
  shoulder_joint: {
    blocks: (ex) =>
      ex.overhead ||
      (ex.primary.includes('chest') && ex.equipment.includes('barbell')),
    blocksMuscles: ['shoulders'],
    note: 'Overhead and barbell pressing excluded',
  },
  shoulders: {
    blocks: (ex) => ex.overhead || ex.primary.includes('shoulders'),
    blocksMuscles: ['shoulders'],
    note: 'Overhead movements excluded',
  },
  knee: {
    blocks: (ex) => ex.deep_knee,
    blocksMuscles: ['quads'],
    note: 'Deep knee flexion excluded',
  },
  wrist: {
    blocks: (ex) => ex.wrist_extension,
    blocksMuscles: [],
    note: 'Wrist-loading movements excluded',
  },
  elbow: {
    blocks: (ex) => ex.elbow_isolation,
    blocksMuscles: [],
    note: 'Direct elbow work excluded',
  },
};

const SPLITS = [
  {
    name: 'Upper — Push',
    targets: ['chest', 'shoulders', 'triceps'],
    volume: { compound: 2, accessory: 3 },
  },
  {
    name: 'Lower',
    targets: ['quads', 'glutes', 'hamstrings', 'calves'],
    volume: { compound: 2, accessory: 2 },
  },
  {
    name: 'Upper — Pull',
    targets: ['back', 'biceps'],
    volume: { compound: 2, accessory: 3 },
  },
  {
    name: 'Full Body',
    targets: ['quads', 'glutes', 'chest', 'back', 'core'],
    volume: { compound: 3, accessory: 2 },
  },
];

const DAILY_TASKS = [
  {
    id: 'workout1',
    label: 'Indoor workout',
    sub: '45 min minimum',
    icon: Dumbbell,
  },
  {
    id: 'workout2',
    label: 'Outdoor workout',
    sub: '45 min, any weather',
    icon: Sun,
  },
  { id: 'water', label: 'Water', sub: '3.78 L (1 gallon)', icon: Droplet },
  {
    id: 'reading',
    label: 'Reading',
    sub: '10 pages, non-fiction',
    icon: BookOpen,
  },
  { id: 'diet', label: 'Diet', sub: 'Followed, no alcohol', icon: Apple },
  { id: 'photo', label: 'Progress photo', sub: 'Front and side', icon: Camera },
];

// ============================================================
// PART 10: ENGINES (suggestWeight, generateWorkout)
// ============================================================
const suggestWeight = (ex, exerciseHistory, baselines, machineMemory) => {
  if (ex.equipment.includes('bodyweight'))
    return { value: 0, source: 'bodyweight' };
  const memory = machineMemory[ex.id];
  if (memory && memory.lastWeight !== null && memory.lastWeight !== undefined) {
    return {
      value: round1(memory.lastWeight),
      source: 'memory',
      last: memory.lastWeight,
    };
  }
  const log = exerciseHistory[ex.id];
  if (log && log.length > 0) {
    const last = log[log.length - 1];
    if (last.sets && last.sets.length > 0) {
      const top = Math.max(...last.sets.map((s) => s.weight || 0));
      const allHigh = last.sets.every((s) => (s.reps || 0) >= 10);
      if (allHigh)
        return { value: round1(top + 2.5), source: 'progression', last: top };
      return { value: round1(top), source: 'last_session', last: top };
    }
  }
  if (ex.baseline_ratio) {
    for (const [lift, ratio] of Object.entries(ex.baseline_ratio)) {
      const b = baselines[lift];
      if (b && b > 0)
        return { value: round1(b * ratio), source: 'baseline', basedOn: lift };
    }
  }
  if (ex.equipment.includes('barbell')) return { value: 40, source: 'default' };
  if (ex.equipment.includes('dumbbell'))
    return { value: 12, source: 'default' };
  if (ex.equipment.includes('cable')) return { value: 20, source: 'default' };
  if (ex.equipment.includes('machine')) return { value: 35, source: 'default' };
  return { value: 10, source: 'default' };
};

const generateWorkout = (
  dayIndex,
  sore = [],
  injuries = [],
  history = [],
  exerciseHistory = {},
  baselines = {},
  machineMemory = {}
) => {
  const split = SPLITS[dayIndex % SPLITS.length];
  const excludedMuscles = new Set();
  sore.forEach((m) => {
    excludedMuscles.add(m);
    (MUSCLE_FAMILY[m] || []).forEach((r) => excludedMuscles.add(r));
  });
  const injuryNotes = [];
  injuries.forEach((inj) => {
    const rule = INJURY_RULES[inj];
    if (rule) {
      rule.blocksMuscles.forEach((m) => excludedMuscles.add(m));
      injuryNotes.push(rule.note);
    }
  });
  const isBlocked = (ex) =>
    injuries.some((inj) => INJURY_RULES[inj]?.blocks(ex));
  const isExcluded = (ex) =>
    ex.primary.some((m) => excludedMuscles.has(m)) || isBlocked(ex);
  const recentIds = new Set();
  history
    .slice(-2)
    .forEach((w) => (w.exercises || []).forEach((e) => recentIds.add(e.id)));
  const picks = [];
  const usedIds = new Set();
  const compoundPool = EXERCISES.filter(
    (e) =>
      split.targets.some((t) => e.primary.includes(t)) &&
      e.pattern !== 'isolation' &&
      !isExcluded(e)
  );
  const sortedC = [...compoundPool].sort(
    (a, b) => (recentIds.has(a.id) ? 1 : 0) - (recentIds.has(b.id) ? 1 : 0)
  );
  const patternsHit = new Set();
  for (const ex of sortedC) {
    if (picks.length >= split.volume.compound) break;
    if (usedIds.has(ex.id)) continue;
    if (patternsHit.has(ex.pattern) && picks.length < split.volume.compound - 1)
      continue;
    picks.push({
      ...ex,
      role: 'compound',
      sets: 4,
      reps: '6-10',
      suggestedWeight: suggestWeight(
        ex,
        exerciseHistory,
        baselines,
        machineMemory
      ),
    });
    usedIds.add(ex.id);
    patternsHit.add(ex.pattern);
  }
  const accessoryPool = EXERCISES.filter(
    (e) =>
      split.targets.some((t) => e.primary.includes(t)) &&
      !usedIds.has(e.id) &&
      !isExcluded(e)
  );
  const sortedA = [...accessoryPool].sort(
    (a, b) => (recentIds.has(a.id) ? 1 : 0) - (recentIds.has(b.id) ? 1 : 0)
  );
  for (const ex of sortedA) {
    if (picks.length >= split.volume.compound + split.volume.accessory) break;
    picks.push({
      ...ex,
      role: 'accessory',
      sets: 3,
      reps: '10-15',
      suggestedWeight: suggestWeight(
        ex,
        exerciseHistory,
        baselines,
        machineMemory
      ),
    });
    usedIds.add(ex.id);
  }
  const targetPct =
    picks.length / (split.volume.compound + split.volume.accessory);
  let recoveryBlock = null;
  if (targetPct < 0.6 && injuries.length > 0) {
    recoveryBlock = {
      reason:
        'Significant restrictions from injury. Recovery and corrective work prioritised.',
      exercises: RECOVERY_EXERCISES.filter(
        (r) => r.category !== 'aerobic'
      ).slice(0, 4),
    };
  }
  const skipped = split.targets.filter((t) => excludedMuscles.has(t));
  const notes = [];
  if (injuryNotes.length) notes.push(...new Set(injuryNotes));
  if (skipped.length)
    notes.push(
      `Skipped: ${skipped
        .map((t) => MUSCLE_GROUPS.find((g) => g.id === t)?.label || t)
        .join(', ')}.`
    );
  if (excludedMuscles.size === 0 && injuries.length === 0)
    notes.push('Full session. No restrictions.');
  else if (recoveryBlock) notes.push('Recovery block added below.');
  return {
    name: split.name,
    targets: split.targets,
    exercises: picks,
    duration: 45,
    notes,
    excludedMuscles: Array.from(excludedMuscles),
    recoveryBlock,
  };
};

// ============================================================
// PART 3: SHARED UI - Section, Row
// ============================================================
function Section({ title, children }) {
  return (
    <div style={{ marginBottom: 16 }}>
      <div
        style={{
          fontSize: 11,
          color: colors.textDim,
          letterSpacing: '0.08em',
          textTransform: 'uppercase',
          marginBottom: 8,
        }}
      >
        {title}
      </div>
      <div
        style={{
          background: colors.surface,
          border: `1px solid ${colors.border}`,
          borderRadius: 12,
          overflow: 'hidden',
        }}
      >
        {children}
      </div>
    </div>
  );
}

function Row({ label, value, muted }) {
  return (
    <div
      style={{
        padding: '14px 18px',
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'center',
        borderBottom: `1px solid ${colors.borderSubtle}`,
        fontSize: 14,
        gap: 12,
      }}
    >
      <span style={{ color: colors.textMuted, flexShrink: 0 }}>{label}</span>
      <span
        style={{
          color: muted ? colors.textDim : colors.text,
          fontVariantNumeric: 'tabular-nums',
          textAlign: 'right',
        }}
      >
        {value}
      </span>
    </div>
  );
}

// ============================================================
// PART 3B: SHARED UI - smallBtn, MiniCard, TaskCard, WaterTask, ReadingTask
// ============================================================
const smallBtn = {
  width: 32,
  height: 32,
  borderRadius: 16,
  background: colors.surfaceElevated,
  border: `1px solid ${colors.border}`,
  color: colors.text,
  fontSize: 16,
  cursor: 'pointer',
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
};

function MiniCard({ icon: Icon, label, value, onPress, muted, highlight }) {
  return (
    <button
      onClick={onPress}
      style={{
        background: colors.surface,
        border: `1px solid ${highlight || colors.border}`,
        color: colors.text,
        padding: '14px',
        borderRadius: 12,
        fontSize: 13,
        cursor: 'pointer',
        textAlign: 'left',
      }}
    >
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: 8,
          marginBottom: 4,
        }}
      >
        <Icon size={14} color={highlight || colors.accent} />
        <span
          style={{
            fontSize: 11,
            color: colors.textMuted,
            letterSpacing: '0.05em',
            textTransform: 'uppercase',
          }}
        >
          {label}
        </span>
      </div>
      <div
        style={{ fontSize: 13, color: muted ? colors.textDim : colors.text }}
      >
        {value}
      </div>
    </button>
  );
}

function TaskCard({ task, complete, needsReview, onPress, meta }) {
  const Icon = task.icon;
  const borderColor = complete
    ? colors.success + '60'
    : needsReview
    ? colors.warning
    : colors.border;
  return (
    <motion.button
      onClick={onPress}
      whileTap={{ scale: 0.98 }}
      style={{
        width: '100%',
        background: complete ? colors.surfaceElevated : colors.surface,
        border: `1px solid ${borderColor}`,
        borderRadius: 14,
        padding: '16px 18px',
        marginBottom: 10,
        cursor: 'pointer',
        display: 'flex',
        alignItems: 'center',
        gap: 14,
        textAlign: 'left',
      }}
    >
      <div
        style={{
          width: 40,
          height: 40,
          borderRadius: 12,
          background: complete
            ? colors.success + '20'
            : needsReview
            ? colors.warning + '20'
            : colors.surfaceElevated,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          flexShrink: 0,
        }}
      >
        {complete ? (
          <Check size={20} color={colors.success} />
        ) : needsReview ? (
          <FileWarning size={20} color={colors.warning} />
        ) : (
          <Icon size={20} color={colors.accent} strokeWidth={1.5} />
        )}
      </div>
      <div style={{ flex: 1, minWidth: 0 }}>
        <div
          style={{
            fontSize: 15,
            fontWeight: 500,
            color: complete ? colors.textMuted : colors.text,
            textDecoration: complete ? 'line-through' : 'none',
          }}
        >
          {task.label}
        </div>
        <div
          style={{
            fontSize: 12,
            color: needsReview ? colors.warning : colors.textMuted,
            marginTop: 2,
            whiteSpace: 'nowrap',
            overflow: 'hidden',
            textOverflow: 'ellipsis',
          }}
        >
          {needsReview ? 'Needs review' : meta || task.sub}
        </div>
      </div>
      <ChevronRight size={16} color={colors.textDim} />
    </motion.button>
  );
}

function WaterTask({ complete, waterMl, setWaterMl }) {
  const pct = Math.min(100, (waterMl / 3780) * 100);
  return (
    <div
      style={{
        background: complete ? colors.surfaceElevated : colors.surface,
        border: `1px solid ${complete ? colors.success + '60' : colors.border}`,
        borderRadius: 14,
        padding: '16px 18px',
        marginBottom: 10,
      }}
    >
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: 14,
          marginBottom: 12,
        }}
      >
        <div
          style={{
            width: 40,
            height: 40,
            borderRadius: 12,
            background: complete
              ? colors.success + '20'
              : colors.surfaceElevated,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            flexShrink: 0,
          }}
        >
          {complete ? (
            <Check size={20} color={colors.success} />
          ) : (
            <Droplet size={20} color={colors.accent} strokeWidth={1.5} />
          )}
        </div>
        <div style={{ flex: 1 }}>
          <div style={{ fontSize: 15, fontWeight: 500 }}>Water</div>
          <div
            style={{
              fontSize: 12,
              color: colors.textMuted,
              fontVariantNumeric: 'tabular-nums',
            }}
          >
            {(waterMl / 1000).toFixed(2)} / 3.78 L
          </div>
        </div>
        <div style={{ display: 'flex', gap: 6 }}>
          <button
            onClick={() => setWaterMl(Math.max(0, waterMl - 250))}
            style={smallBtn}
          >
            −
          </button>
          <button onClick={() => setWaterMl(waterMl + 250)} style={smallBtn}>
            +
          </button>
        </div>
      </div>
      <div
        style={{
          height: 4,
          background: colors.borderSubtle,
          borderRadius: 2,
          overflow: 'hidden',
        }}
      >
        <motion.div
          animate={{ width: `${pct}%` }}
          style={{
            height: '100%',
            background: complete ? colors.success : colors.accent,
          }}
        />
      </div>
    </div>
  );
}

function ReadingTask({ complete, pages, currentBook, setPages, onAddBook }) {
  const pct = Math.min(100, (pages / 10) * 100);
  return (
    <div
      style={{
        background: complete ? colors.surfaceElevated : colors.surface,
        border: `1px solid ${complete ? colors.success + '60' : colors.border}`,
        borderRadius: 14,
        padding: '16px 18px',
        marginBottom: 10,
      }}
    >
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: 14,
          marginBottom: 12,
        }}
      >
        <div
          style={{
            width: 40,
            height: 40,
            borderRadius: 12,
            background: complete
              ? colors.success + '20'
              : colors.surfaceElevated,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            flexShrink: 0,
          }}
        >
          {complete ? (
            <Check size={20} color={colors.success} />
          ) : (
            <BookOpen size={20} color={colors.accent} strokeWidth={1.5} />
          )}
        </div>
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ fontSize: 15, fontWeight: 500 }}>Reading</div>
          <div
            style={{
              fontSize: 12,
              color: colors.textMuted,
              fontVariantNumeric: 'tabular-nums',
              whiteSpace: 'nowrap',
              overflow: 'hidden',
              textOverflow: 'ellipsis',
            }}
          >
            {currentBook
              ? `${currentBook.title} · ${pages}/10`
              : `${pages} / 10 pages`}
          </div>
        </div>
        <div style={{ display: 'flex', gap: 6 }}>
          <button
            onClick={() => setPages(Math.max(0, pages - 1))}
            style={smallBtn}
          >
            −
          </button>
          <button onClick={() => setPages(pages + 1)} style={smallBtn}>
            +
          </button>
        </div>
      </div>
      <div
        style={{
          height: 4,
          background: colors.borderSubtle,
          borderRadius: 2,
          overflow: 'hidden',
          marginBottom: currentBook ? 0 : 8,
        }}
      >
        <motion.div
          animate={{ width: `${pct}%` }}
          style={{
            height: '100%',
            background: complete ? colors.success : colors.accent,
          }}
        />
      </div>
      {!currentBook && onAddBook && (
        <button
          onClick={onAddBook}
          style={{
            marginTop: 8,
            background: 'transparent',
            border: 'none',
            color: colors.accent,
            fontSize: 12,
            padding: 0,
            cursor: 'pointer',
          }}
        >
          + Set current book
        </button>
      )}
    </div>
  );
}

// ============================================================
// PART 4: BOTTOM NAV
// ============================================================
function BottomNav({ screen, setScreen }) {
  const items = [
    { id: 'home', label: 'Today', Icon: Home },
    { id: 'workout', label: 'Workout', Icon: Dumbbell },
    { id: 'history', label: 'History', Icon: History },
    { id: 'trends', label: 'Trends', Icon: BarChart3 },
    { id: 'profile', label: 'Profile', Icon: User },
  ];
  return (
    <div
      style={{
        position: 'fixed',
        bottom: 0,
        left: 0,
        right: 0,
        maxWidth: 430,
        margin: '0 auto',
        background: 'rgba(10, 10, 10, 0.85)',
        backdropFilter: 'blur(20px)',
        borderTop: `1px solid ${colors.border}`,
        display: 'flex',
        padding: '12px 0 24px',
      }}
    >
      {items.map((item) => {
        const active = screen === item.id;
        const Icon = item.Icon;
        return (
          <button
            key={item.id}
            onClick={() => setScreen(item.id)}
            style={{
              flex: 1,
              background: 'transparent',
              border: 'none',
              color: active ? colors.accent : colors.textDim,
              padding: 8,
              cursor: 'pointer',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              gap: 4,
            }}
          >
            <Icon size={20} strokeWidth={1.5} />
            <span
              style={{ fontSize: 10, fontWeight: 500, letterSpacing: '0.02em' }}
            >
              {item.label}
            </span>
          </button>
        );
      })}
    </div>
  );
}

// ============================================================
// PART 3C: EDITABLE STEPPER (tap number to type, plus quick-add)
// ============================================================
function EditableStepper({
  value,
  setValue,
  step,
  suffix,
  quickAdds,
  integer,
}) {
  const [editing, setEditing] = useState(false);
  const [editValue, setEditValue] = useState(String(value));
  useEffect(() => {
    if (!editing) setEditValue(String(value));
  }, [value, editing]);
  const commitEdit = () => {
    const parsed = parseFloat(editValue);
    if (!isNaN(parsed) && parsed >= 0)
      setValue(integer ? Math.round(parsed) : round1(parsed));
    setEditing(false);
  };
  return (
    <div>
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 12,
        }}
      >
        <button
          onClick={() => setValue(Math.max(0, value - step))}
          style={{
            width: 56,
            height: 56,
            borderRadius: 28,
            background: colors.surfaceElevated,
            border: `1px solid ${colors.border}`,
            color: colors.text,
            cursor: 'pointer',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            flexShrink: 0,
          }}
        >
          <Minus size={20} />
        </button>
        {editing ? (
          <input
            type="number"
            inputMode={integer ? 'numeric' : 'decimal'}
            step={step}
            value={editValue}
            autoFocus
            onChange={(e) => setEditValue(e.target.value)}
            onBlur={commitEdit}
            onKeyDown={(e) => {
              if (e.key === 'Enter') commitEdit();
              if (e.key === 'Escape') {
                setEditValue(String(value));
                setEditing(false);
              }
            }}
            style={{
              flex: 1,
              background: colors.surfaceElevated,
              border: `1px solid ${colors.accent}`,
              color: colors.text,
              fontSize: 36,
              fontWeight: 300,
              fontFamily: 'inherit',
              fontVariantNumeric: 'tabular-nums',
              textAlign: 'center',
              padding: '8px 12px',
              borderRadius: 12,
              boxSizing: 'border-box',
              minWidth: 0,
            }}
          />
        ) : (
          <button
            onClick={() => {
              setEditValue(String(value));
              setEditing(true);
            }}
            style={{
              flex: 1,
              background: 'transparent',
              border: 'none',
              color: colors.text,
              fontSize: 44,
              fontWeight: 300,
              letterSpacing: '-0.03em',
              fontVariantNumeric: 'tabular-nums',
              cursor: 'pointer',
              padding: 0,
              fontFamily: 'inherit',
              whiteSpace: 'nowrap',
            }}
          >
            {integer ? value : round1(value)}
            {suffix && (
              <span
                style={{ fontSize: 18, color: colors.textMuted, marginLeft: 6 }}
              >
                {suffix}
              </span>
            )}
          </button>
        )}
        <button
          onClick={() => setValue(value + step)}
          style={{
            width: 56,
            height: 56,
            borderRadius: 28,
            background: colors.surfaceElevated,
            border: `1px solid ${colors.border}`,
            color: colors.text,
            cursor: 'pointer',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            flexShrink: 0,
          }}
        >
          <Plus size={20} />
        </button>
      </div>
      {quickAdds && (
        <div
          style={{
            display: 'flex',
            gap: 6,
            marginTop: 12,
            justifyContent: 'center',
          }}
        >
          {quickAdds.map((n) => (
            <button
              key={n}
              onClick={() => setValue(Math.max(0, value + n))}
              style={{
                flex: 1,
                padding: '6px 8px',
                background: colors.surfaceElevated,
                border: `1px solid ${colors.borderSubtle}`,
                color: n > 0 ? colors.success : colors.textMuted,
                borderRadius: 8,
                fontSize: 12,
                cursor: 'pointer',
                fontVariantNumeric: 'tabular-nums',
                fontWeight: 500,
              }}
            >
              {n > 0 ? `+${n}` : n}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

// ============================================================
// PART 12: WORKOUT EXECUTION (ActiveSet, RestState, WorkoutExecution)
// ============================================================
function ActiveSet({
  exercise,
  setIdx,
  totalIdx,
  totalExercises,
  memory,
  gymConfig,
  onSetupMachine,
  onComplete,
}) {
  const eqType = getEquipmentType(exercise);
  const isBodyweight = eqType === 'bodyweight';
  const isDumbbell = eqType === 'dumbbell';
  const initialIncrement =
    memory?.increment || getEquipmentIncrement(exercise, gymConfig);
  const initialWeight =
    memory?.lastWeight !== undefined && memory?.lastWeight !== null
      ? memory.lastWeight
      : exercise.suggestedWeight?.value || 0;
  const [reps, setReps] = useState(parseInt(exercise.reps.split('-')[1]) || 10);
  const [weight, setWeight] = useState(initialWeight);
  const sugg = exercise.suggestedWeight;
  const overMax = memory?.maxWeight && weight > memory.maxWeight;

  const setWeightSnapped = (v) => {
    if (isDumbbell && gymConfig.dumbbells && gymConfig.dumbbells.length > 0)
      setWeight(snapToDumbbell(v, gymConfig.dumbbells));
    else setWeight(round1(v));
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      style={{
        flex: 1,
        display: 'flex',
        flexDirection: 'column',
        padding: '32px 24px',
      }}
    >
      <div style={{ flex: 1 }}>
        <div
          style={{
            fontSize: 11,
            color: colors.textDim,
            letterSpacing: '0.1em',
            textTransform: 'uppercase',
            marginBottom: 8,
          }}
        >
          Exercise {totalIdx + 1} of {totalExercises}
        </div>
        <h1
          style={{
            fontSize: 28,
            fontWeight: 300,
            letterSpacing: '-0.02em',
            margin: '0 0 4px',
            lineHeight: 1.15,
          }}
        >
          {exercise.name}
        </h1>
        <div
          style={{ fontSize: 14, color: colors.textMuted, marginBottom: 12 }}
        >
          Set {setIdx + 1} of {exercise.sets} · Target {exercise.reps}
        </div>
        {memory?.attachment && (
          <div
            style={{
              fontSize: 12,
              color: colors.accent,
              marginBottom: 8,
              fontStyle: 'italic',
            }}
          >
            {memory.attachment}
            {memory.notes ? ` · ${memory.notes}` : ''}
          </div>
        )}
        {!memory && !isBodyweight && (
          <button
            onClick={onSetupMachine}
            style={{
              width: '100%',
              background: colors.accent + '15',
              border: `1px dashed ${colors.accent}`,
              color: colors.accent,
              padding: '10px',
              borderRadius: 10,
              fontSize: 12,
              cursor: 'pointer',
              marginBottom: 16,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 6,
            }}
          >
            <Settings size={14} />
            Set up this exercise
          </button>
        )}
        {memory && !isBodyweight && (
          <button
            onClick={onSetupMachine}
            style={{
              background: 'transparent',
              border: 'none',
              color: colors.textDim,
              padding: 0,
              fontSize: 11,
              cursor: 'pointer',
              marginBottom: 16,
            }}
          >
            Edit setup
          </button>
        )}
        {!isBodyweight && (
          <div
            style={{
              background: colors.surface,
              border: `1px solid ${overMax ? colors.warning : colors.border}`,
              borderRadius: 16,
              padding: 20,
              marginBottom: 12,
            }}
          >
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                marginBottom: 12,
              }}
            >
              <div
                style={{
                  fontSize: 11,
                  color: colors.textDim,
                  letterSpacing: '0.08em',
                  textTransform: 'uppercase',
                }}
              >
                Load
              </div>
              <div style={{ fontSize: 11, color: colors.textMuted }}>
                +/− {initialIncrement}kg
                {isDumbbell && gymConfig.dumbbells.length > 0 ? ' (snap)' : ''}
              </div>
            </div>
            <EditableStepper
              value={weight}
              setValue={setWeightSnapped}
              step={initialIncrement}
              suffix="kg"
              quickAdds={[-5, -1, 1, 5]}
            />
            {overMax && (
              <div
                style={{
                  marginTop: 10,
                  fontSize: 12,
                  color: colors.warning,
                  display: 'flex',
                  alignItems: 'center',
                  gap: 6,
                }}
              >
                <AlertTriangle size={12} />
                Above your saved max ({memory.maxWeight}kg)
              </div>
            )}
            {memory && (
              <div
                style={{
                  display: 'flex',
                  gap: 6,
                  marginTop: 12,
                  flexWrap: 'wrap',
                }}
              >
                <button
                  onClick={() => setWeightSnapped(memory.lastWeight)}
                  style={{
                    padding: '6px 12px',
                    borderRadius: 999,
                    border: `1px solid ${colors.success}40`,
                    background: colors.success + '15',
                    color: colors.success,
                    fontSize: 11,
                    cursor: 'pointer',
                    fontWeight: 500,
                  }}
                >
                  Same as last ({memory.lastWeight}kg)
                </button>
                <button
                  onClick={() => setWeightSnapped(weight + initialIncrement)}
                  style={{
                    padding: '6px 12px',
                    borderRadius: 999,
                    border: `1px solid ${colors.accent}40`,
                    background: colors.accent + '15',
                    color: colors.accent,
                    fontSize: 11,
                    cursor: 'pointer',
                    fontWeight: 500,
                  }}
                >
                  +1 inc
                </button>
                <button
                  onClick={() => setWeightSnapped(weight - initialIncrement)}
                  style={{
                    padding: '6px 12px',
                    borderRadius: 999,
                    border: `1px solid ${colors.accent}40`,
                    background: colors.accent + '15',
                    color: colors.accent,
                    fontSize: 11,
                    cursor: 'pointer',
                    fontWeight: 500,
                  }}
                >
                  −1 inc
                </button>
              </div>
            )}
            {!memory && sugg && (
              <div
                style={{
                  marginTop: 8,
                  fontSize: 11,
                  color: colors.textDim,
                  textAlign: 'right',
                }}
              >
                {sugg.source === 'progression' && `↑ from ${sugg.last}kg`}
                {sugg.source === 'last_session' && `last: ${sugg.last}kg`}
                {sugg.source === 'baseline' && `from ${sugg.basedOn} baseline`}
                {sugg.source === 'default' && 'estimate'}
              </div>
            )}
          </div>
        )}
        <div
          style={{
            background: colors.surface,
            border: `1px solid ${colors.border}`,
            borderRadius: 16,
            padding: 20,
          }}
        >
          <div
            style={{
              fontSize: 11,
              color: colors.textDim,
              letterSpacing: '0.08em',
              textTransform: 'uppercase',
              marginBottom: 12,
            }}
          >
            Reps completed
          </div>
          <EditableStepper
            value={reps}
            setValue={(v) => setReps(Math.max(0, Math.round(v)))}
            step={1}
            quickAdds={[-3, -1, 1, 3]}
            integer
          />
        </div>
      </div>
      <button
        onClick={() => onComplete(round1(weight), reps)}
        style={{
          background: colors.accent,
          border: 'none',
          color: colors.bg,
          padding: '20px',
          fontSize: 16,
          fontWeight: 500,
          borderRadius: 14,
          cursor: 'pointer',
          marginTop: 24,
        }}
      >
        Complete set
      </button>
    </motion.div>
  );
}

function RestState({ restTime, onSkip, onAdd, nextExercise, nextSet }) {
  const minutes = Math.floor(restTime / 60);
  const seconds = restTime % 60;
  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      style={{
        flex: 1,
        display: 'flex',
        flexDirection: 'column',
        padding: '40px 24px',
        justifyContent: 'center',
      }}
    >
      <div
        style={{
          textAlign: 'center',
          flex: 1,
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'center',
        }}
      >
        <div
          style={{
            fontSize: 11,
            color: colors.textDim,
            letterSpacing: '0.1em',
            textTransform: 'uppercase',
            marginBottom: 16,
          }}
        >
          Rest
        </div>
        <div
          style={{
            fontSize: 96,
            fontWeight: 200,
            letterSpacing: '-0.04em',
            fontVariantNumeric: 'tabular-nums',
            color: colors.accent,
            lineHeight: 1,
            marginBottom: 24,
          }}
        >
          {minutes}:{seconds.toString().padStart(2, '0')}
        </div>
        <div style={{ fontSize: 14, color: colors.textMuted, marginBottom: 8 }}>
          Up next
        </div>
        <div style={{ fontSize: 18, fontWeight: 500 }}>{nextExercise.name}</div>
        <div style={{ fontSize: 13, color: colors.textMuted, marginTop: 4 }}>
          Set {nextSet} of {nextExercise.sets}
        </div>
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
        <button
          onClick={() => onAdd(30)}
          style={{
            background: 'transparent',
            border: `1px solid ${colors.border}`,
            color: colors.text,
            padding: '16px',
            fontSize: 14,
            borderRadius: 12,
            cursor: 'pointer',
          }}
        >
          +30s
        </button>
        <button
          onClick={onSkip}
          style={{
            background: colors.accent,
            border: 'none',
            color: colors.bg,
            padding: '16px',
            fontSize: 14,
            fontWeight: 500,
            borderRadius: 12,
            cursor: 'pointer',
          }}
        >
          Skip rest
        </button>
      </div>
    </motion.div>
  );
}

function WorkoutExecution({
  session: initialSession,
  state,
  onExit,
  onEdit,
  onSetupMachine,
  onComplete,
}) {
  const [session, setSession] = useState(initialSession);
  const [exerciseIdx, setExerciseIdx] = useState(0);
  const [setIdx, setSetIdx] = useState(0);
  const [restEndTime, setRestEndTime] = useState(null);
  const [restRemaining, setRestRemaining] = useState(0);
  const resting = restEndTime !== null;
  const [executedExercises, setExecutedExercises] = useState([]);
  const [done, setDone] = useState(false);
  const sessionStart = useRef(Date.now());
  const [summaryHours, setSummaryHours] = useState(0);
  const [summaryMinutes, setSummaryMinutes] = useState(0);
  const [summarySeconds, setSummarySeconds] = useState(0);
  const [summaryHr, setSummaryHr] = useState('');
  const [summaryCalories, setSummaryCalories] = useState('');
  const [summaryInitialised, setSummaryInitialised] = useState(false);

  useEffect(() => {
    setSession(initialSession);
  }, [initialSession]);

  useEffect(() => {
    if (!resting) return;
    const tick = () => {
      const rem = Math.max(0, Math.round((restEndTime - Date.now()) / 1000));
      setRestRemaining(rem);
      if (rem <= 0) setRestEndTime(null);
    };
    tick();
    const interval = setInterval(tick, 250);
    const onVisible = () => {
      if (!document.hidden) tick();
    };
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      clearInterval(interval);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [resting, restEndTime]);

  // When workout completes, prefill summary time from actual elapsed
  useEffect(() => {
    if (done && !summaryInitialised) {
      const elapsed = Math.round((Date.now() - sessionStart.current) / 1000);
      setSummaryHours(Math.floor(elapsed / 3600));
      setSummaryMinutes(Math.floor((elapsed % 3600) / 60));
      setSummarySeconds(elapsed % 60);
      setSummaryInitialised(true);
    }
  }, [done, summaryInitialised]);

  const exercise = session.exercises[exerciseIdx];
  if (!exercise) {
    setDone(true);
    return null;
  }
  const totalSets = session.exercises.reduce((sum, e) => sum + e.sets, 0);
  const completedCount = executedExercises.reduce(
    (sum, e) => sum + e.sets.length,
    0
  );
  const startRest = (s) => setRestEndTime(Date.now() + s * 1000);

  const completeSet = (weight, reps) => {
    const existing = executedExercises.find((e) => e.id === exercise.id);
    let updated;
    if (existing)
      updated = executedExercises.map((e) =>
        e.id === exercise.id ? { ...e, sets: [...e.sets, { weight, reps }] } : e
      );
    else
      updated = [
        ...executedExercises,
        { id: exercise.id, name: exercise.name, sets: [{ weight, reps }] },
      ];
    setExecutedExercises(updated);
    if (setIdx + 1 < exercise.sets) {
      setSetIdx(setIdx + 1);
      startRest(exercise.role === 'compound' ? 180 : 90);
    } else if (exerciseIdx + 1 < session.exercises.length) {
      setExerciseIdx(exerciseIdx + 1);
      setSetIdx(0);
      startRest(120);
    } else {
      setDone(true);
    }
  };

  if (done) {
    const totalSeconds =
      summaryHours * 3600 + summaryMinutes * 60 + summarySeconds;
    const hrNum = parseInt(summaryHr);
    const calNum = parseInt(summaryCalories);
    const finish = () =>
      onComplete({
        executedExercises,
        totalSeconds,
        avgHr: !isNaN(hrNum) && hrNum > 0 ? hrNum : null,
        calories: !isNaN(calNum) && calNum > 0 ? calNum : null,
      });
    return (
      <motion.div
        initial={{ opacity: 0, scale: 0.96 }}
        animate={{ opacity: 1, scale: 1 }}
        style={{
          background: colors.bg,
          color: colors.text,
          minHeight: '100vh',
          maxWidth: 430,
          margin: '0 auto',
          padding: '60px 24px 24px',
          display: 'flex',
          flexDirection: 'column',
          fontFamily: 'system-ui, -apple-system, sans-serif',
        }}
      >
        <div style={{ textAlign: 'center', marginBottom: 24 }}>
          <motion.div
            initial={{ scale: 0 }}
            animate={{ scale: 1 }}
            transition={{ delay: 0.2, type: 'spring' }}
            style={{
              width: 64,
              height: 64,
              borderRadius: 32,
              background: colors.accent,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              margin: '0 auto 16px',
            }}
          >
            <Check size={32} color={colors.bg} strokeWidth={2.5} />
          </motion.div>
          <h1 style={{ fontSize: 24, fontWeight: 300, margin: '0 0 4px' }}>
            Workout complete
          </h1>
          <p style={{ color: colors.textMuted, fontSize: 13 }}>
            {completedCount} sets · {executedExercises.length} exercises
          </p>
        </div>
        <div
          style={{
            marginBottom: 14,
            background: colors.surface,
            border: `1px solid ${colors.border}`,
            borderRadius: 16,
            padding: 18,
          }}
        >
          <div
            style={{
              fontSize: 11,
              color: colors.textDim,
              letterSpacing: '0.08em',
              textTransform: 'uppercase',
              marginBottom: 10,
            }}
          >
            Total time
          </div>
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: '1fr 1fr 1fr',
              gap: 8,
            }}
          >
            <ScrollPicker
              label="hr"
              max={23}
              value={summaryHours}
              onChange={setSummaryHours}
            />
            <ScrollPicker
              label="min"
              max={59}
              value={summaryMinutes}
              onChange={setSummaryMinutes}
            />
            <ScrollPicker
              label="sec"
              max={59}
              value={summarySeconds}
              onChange={setSummarySeconds}
            />
          </div>
          <div
            style={{
              marginTop: 8,
              fontSize: 11,
              color: colors.textDim,
              textAlign: 'center',
            }}
          >
            Auto-filled from session start. Edit if needed.
          </div>
        </div>
        <div
          style={{
            marginBottom: 20,
            background: colors.surface,
            border: `1px solid ${colors.border}`,
            borderRadius: 16,
            padding: 18,
          }}
        >
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              marginBottom: 10,
            }}
          >
            <div
              style={{
                fontSize: 11,
                color: colors.textDim,
                letterSpacing: '0.08em',
                textTransform: 'uppercase',
              }}
            >
              Effort
            </div>
            <span style={{ fontSize: 11, color: colors.textDim }}>
              optional
            </span>
          </div>
          <div
            style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}
          >
            <div style={{ minWidth: 0 }}>
              <div
                style={{
                  fontSize: 10,
                  color: colors.textDim,
                  marginBottom: 6,
                  display: 'flex',
                  alignItems: 'center',
                  gap: 4,
                }}
              >
                <Heart size={11} color={colors.danger} />
                AVG HR
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                <input
                  type="number"
                  inputMode="numeric"
                  value={summaryHr}
                  onChange={(e) => setSummaryHr(e.target.value)}
                  placeholder="—"
                  style={{
                    flex: 1,
                    minWidth: 0,
                    width: '100%',
                    background: colors.surfaceElevated,
                    border: `1px solid ${colors.border}`,
                    color: colors.text,
                    padding: '12px 10px',
                    borderRadius: 10,
                    fontSize: 16,
                    fontVariantNumeric: 'tabular-nums',
                    fontFamily: 'inherit',
                    boxSizing: 'border-box',
                  }}
                />
                <span
                  style={{
                    fontSize: 12,
                    color: colors.textMuted,
                    flexShrink: 0,
                  }}
                >
                  bpm
                </span>
              </div>
            </div>
            <div style={{ minWidth: 0 }}>
              <div
                style={{
                  fontSize: 10,
                  color: colors.textDim,
                  marginBottom: 6,
                  display: 'flex',
                  alignItems: 'center',
                  gap: 4,
                }}
              >
                <Flame size={11} color={colors.warning} />
                CALORIES
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                <input
                  type="number"
                  inputMode="numeric"
                  value={summaryCalories}
                  onChange={(e) => setSummaryCalories(e.target.value)}
                  placeholder="—"
                  style={{
                    flex: 1,
                    minWidth: 0,
                    width: '100%',
                    background: colors.surfaceElevated,
                    border: `1px solid ${colors.border}`,
                    color: colors.text,
                    padding: '12px 10px',
                    borderRadius: 10,
                    fontSize: 16,
                    fontVariantNumeric: 'tabular-nums',
                    fontFamily: 'inherit',
                    boxSizing: 'border-box',
                  }}
                />
                <span
                  style={{
                    fontSize: 12,
                    color: colors.textMuted,
                    flexShrink: 0,
                  }}
                >
                  kcal
                </span>
              </div>
            </div>
          </div>
        </div>
        <button
          onClick={finish}
          style={{
            background: colors.accent,
            border: 'none',
            color: colors.bg,
            padding: '20px',
            fontSize: 16,
            fontWeight: 500,
            borderRadius: 14,
            cursor: 'pointer',
          }}
        >
          Save workout
        </button>
      </motion.div>
    );
  }

  return (
    <div
      style={{
        background: colors.bg,
        color: colors.text,
        minHeight: '100vh',
        fontFamily: 'system-ui, -apple-system, sans-serif',
        maxWidth: 430,
        margin: '0 auto',
        display: 'flex',
        flexDirection: 'column',
      }}
    >
      <div
        style={{
          padding: '60px 24px 16px',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
        }}
      >
        <button
          onClick={onExit}
          style={{
            background: 'transparent',
            border: 'none',
            color: colors.textMuted,
            cursor: 'pointer',
            padding: 8,
            marginLeft: -8,
          }}
        >
          <X size={24} />
        </button>
        <div
          style={{
            flex: 1,
            textAlign: 'center',
            fontSize: 13,
            color: colors.textMuted,
            fontVariantNumeric: 'tabular-nums',
          }}
        >
          {completedCount} / {totalSets} sets
        </div>
        <button
          onClick={onEdit}
          style={{
            background: 'transparent',
            border: 'none',
            color: colors.textMuted,
            cursor: 'pointer',
            padding: 8,
          }}
        >
          <Edit3 size={20} />
        </button>
      </div>
      <div
        style={{ height: 2, background: colors.borderSubtle, margin: '0 24px' }}
      >
        <motion.div
          animate={{ width: `${(completedCount / totalSets) * 100}%` }}
          style={{ height: '100%', background: colors.accent }}
        />
      </div>
      {resting ? (
        <RestState
          restTime={restRemaining}
          onSkip={() => setRestEndTime(null)}
          onAdd={(s) => setRestEndTime((t) => t + s * 1000)}
          nextExercise={exercise}
          nextSet={setIdx + 1}
        />
      ) : (
        <ActiveSet
          key={`${exercise.id}-${setIdx}`}
          exercise={exercise}
          setIdx={setIdx}
          totalIdx={exerciseIdx}
          totalExercises={session.exercises.length}
          memory={state.machineMemory[exercise.id]}
          gymConfig={state.gymConfig}
          onSetupMachine={() => onSetupMachine(exercise)}
          onComplete={completeSet}
        />
      )}
    </div>
  );
}

// ============================================================
// PART 5: HOME + WORKOUT SCREENS
// ============================================================
function HomeScreen({
  state,
  today,
  updateTask,
  updateToday,
  advanceDay,
  onStartWorkout,
  setOverlay,
}) {
  const completedCount = Object.values(today.tasks).filter(Boolean).length;
  const allComplete = completedCount === 6;
  const hasNeedsReview = today.needs_review && today.needs_review.length > 0;

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.3 }}
      style={{ padding: '60px 24px 24px' }}
    >
      <div style={{ marginBottom: 24 }}>
        <div
          style={{
            color: colors.textMuted,
            fontSize: 12,
            letterSpacing: '0.1em',
            textTransform: 'uppercase',
            marginBottom: 6,
          }}
        >
          {new Date().toLocaleDateString('en-AU', {
            weekday: 'long',
            day: 'numeric',
            month: 'short',
          })}
        </div>
        <div style={{ display: 'flex', alignItems: 'baseline', gap: 12 }}>
          <span
            style={{
              fontSize: 48,
              fontWeight: 200,
              color: colors.accent,
              letterSpacing: '-0.03em',
              lineHeight: 1,
            }}
          >
            Day {state.currentDay}
          </span>
          <span style={{ fontSize: 16, color: colors.textMuted }}>of 75</span>
        </div>
      </div>
      <div
        style={{
          height: 3,
          background: colors.borderSubtle,
          borderRadius: 2,
          marginBottom: 8,
          overflow: 'hidden',
        }}
      >
        <motion.div
          animate={{ width: `${(state.currentDay / 75) * 100}%` }}
          transition={{ duration: 0.6 }}
          style={{ height: '100%', background: colors.accent }}
        />
      </div>
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          fontSize: 11,
          color: colors.textDim,
          marginBottom: 24,
        }}
      >
        <span>{75 - state.currentDay} days remaining</span>
        <span>{Math.round((state.currentDay / 75) * 100)}%</span>
      </div>

      {hasNeedsReview && (
        <div
          style={{
            background: colors.warning + '15',
            border: `1px solid ${colors.warning}`,
            borderRadius: 12,
            padding: 14,
            marginBottom: 16,
            display: 'flex',
            alignItems: 'center',
            gap: 12,
          }}
        >
          <FileWarning size={18} color={colors.warning} />
          <div style={{ flex: 1, fontSize: 13, color: colors.text }}>
            <div style={{ fontWeight: 500, marginBottom: 2 }}>
              {today.needs_review.length} item
              {today.needs_review.length > 1 ? 's' : ''} needs review
            </div>
            <div style={{ color: colors.textMuted, fontSize: 12 }}>
              Backfill before end of day
            </div>
          </div>
        </div>
      )}

      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          marginBottom: 16,
        }}
      >
        <h2 style={{ fontSize: 18, fontWeight: 500, margin: 0 }}>
          Today's tasks
        </h2>
        <div
          style={{
            fontSize: 13,
            color: colors.textMuted,
            fontVariantNumeric: 'tabular-nums',
          }}
        >
          {completedCount} / 6
        </div>
      </div>

      <TaskCard
        task={DAILY_TASKS[0]}
        complete={today.tasks.workout1}
        needsReview={today.needs_review.includes('workout1')}
        onPress={onStartWorkout}
        meta={
          today.soreness.sore.length + today.soreness.injuries.length > 0
            ? `Adapted for restrictions`
            : 'Adaptive session ready'
        }
      />
      <TaskCard
        task={DAILY_TASKS[1]}
        complete={today.tasks.workout2}
        needsReview={today.needs_review.includes('workout2')}
        onPress={() => setOverlay('outdoor')}
        meta={
          today.outdoor
            ? `${today.outdoor.activity} · ${formatHMS(
                today.outdoor.totalSeconds || 0
              )}${
                today.outdoor.distance_km
                  ? ` · ${today.outdoor.distance_km}km`
                  : ''
              }`
            : null
        }
      />
      <WaterTask
        complete={today.tasks.water}
        waterMl={today.water_ml}
        setWaterMl={(ml) =>
          updateToday((d) => ({
            ...d,
            water_ml: ml,
            tasks: { ...d.tasks, water: ml >= 3780 },
          }))
        }
      />
      <ReadingTask
        complete={today.tasks.reading}
        pages={today.pages}
        currentBook={state.books.find((b) => b.id === state.currentBookId)}
        setPages={(p) =>
          updateToday((d) => ({
            ...d,
            pages: p,
            tasks: { ...d.tasks, reading: p >= 10 },
          }))
        }
        onAddBook={() => setOverlay('add_book')}
      />
      <TaskCard
        task={DAILY_TASKS[4]}
        complete={today.tasks.diet}
        onPress={() => updateTask('diet', !today.tasks.diet)}
        meta="Tap to confirm followed"
      />
      <TaskCard
        task={DAILY_TASKS[5]}
        complete={today.tasks.photo}
        needsReview={today.needs_review.includes('photo')}
        onPress={() =>
          setOverlay(
            today.photo_front && !today.photo_side
              ? 'camera_side'
              : 'camera_front'
          )
        }
        meta={
          today.photo_front && today.photo_side
            ? 'Front & side captured'
            : today.photo_front
            ? 'Side view needed'
            : 'Front and side required'
        }
      />

      <div
        style={{
          marginTop: 24,
          display: 'grid',
          gridTemplateColumns: '1fr 1fr',
          gap: 10,
        }}
      >
        <MiniCard
          icon={AlertCircle}
          label="Soreness"
          value={
            today.soreness.sore.length === 0 &&
            today.soreness.injuries.length === 0
              ? 'None flagged'
              : `${today.soreness.sore.length} sore, ${today.soreness.injuries.length} injured`
          }
          onPress={() => setOverlay('soreness')}
          highlight={today.soreness.injuries.length > 0 ? colors.danger : null}
        />
        <MiniCard
          icon={Scale}
          label="Weight"
          value={
            today.weight
              ? state.goalWeight !== null
                ? `${today.weight} → ${state.goalWeight} ${state.units}`
                : `${today.weight} ${state.units}`
              : 'Not logged'
          }
          onPress={() => setOverlay('weight')}
          muted={!today.weight}
        />
        <MiniCard
          icon={Footprints}
          label="Steps"
          value={today.steps > 0 ? today.steps.toLocaleString() : 'Not logged'}
          onPress={() => setOverlay('steps')}
          muted={today.steps === 0}
        />
        <MiniCard
          icon={Activity}
          label="Baselines"
          value={
            Object.values(state.baselines).some((v) => v) ? 'Set' : 'Optional'
          }
          onPress={() => setOverlay('baselines')}
          muted={!Object.values(state.baselines).some((v) => v)}
        />
      </div>

      {allComplete && (
        <motion.div
          initial={{ opacity: 0, scale: 0.96 }}
          animate={{ opacity: 1, scale: 1 }}
          style={{
            marginTop: 24,
            padding: 20,
            background: colors.success + '15',
            border: `1px solid ${colors.success}`,
            borderRadius: 16,
            textAlign: 'center',
          }}
        >
          <Check
            size={32}
            color={colors.success}
            style={{ marginBottom: 12 }}
          />
          <div style={{ fontSize: 18, fontWeight: 500, marginBottom: 4 }}>
            Day {state.currentDay} complete
          </div>
          <button
            onClick={advanceDay}
            style={{
              background: colors.success,
              border: 'none',
              color: colors.bg,
              padding: '12px 24px',
              borderRadius: 10,
              fontSize: 14,
              fontWeight: 500,
              cursor: 'pointer',
              marginTop: 12,
            }}
          >
            Lock day & advance
          </button>
        </motion.div>
      )}

      <button
        onClick={() => setOverlay('fail')}
        style={{
          width: '100%',
          marginTop: 16,
          background: 'transparent',
          border: `1px solid ${colors.border}`,
          color: colors.textDim,
          padding: '14px',
          borderRadius: 12,
          fontSize: 13,
          cursor: 'pointer',
        }}
      >
        Failed today — restart
      </button>
    </motion.div>
  );
}

function WorkoutScreen({
  state,
  today,
  onStart,
  onEdit,
  onResetOverride,
  onShowExercise,
  setOverlay,
}) {
  const override = state.sessionOverrides[state.currentDay];
  const workout = useMemo(() => {
    if (override) return override;
    return generateWorkout(
      state.currentDay - 1,
      today.soreness.sore,
      today.soreness.injuries,
      state.workoutHistory.filter((w) => w.type === 'indoor'),
      state.exerciseHistory,
      state.baselines,
      state.machineMemory
    );
  }, [
    override,
    state.currentDay,
    today.soreness,
    state.workoutHistory,
    state.exerciseHistory,
    state.baselines,
    state.machineMemory,
  ]);

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      style={{ padding: '60px 24px 24px' }}
    >
      <div style={{ marginBottom: 24 }}>
        <div
          style={{
            color: colors.textMuted,
            fontSize: 12,
            letterSpacing: '0.1em',
            textTransform: 'uppercase',
            marginBottom: 6,
            display: 'flex',
            alignItems: 'center',
            gap: 8,
          }}
        >
          <span>Day {state.currentDay} indoor</span>
          {override && (
            <span
              style={{
                background: colors.accent + '30',
                color: colors.accent,
                padding: '2px 8px',
                borderRadius: 999,
                fontSize: 10,
              }}
            >
              EDITED
            </span>
          )}
        </div>
        <h1
          style={{
            fontSize: 28,
            fontWeight: 300,
            margin: 0,
            letterSpacing: '-0.02em',
          }}
        >
          {workout.name}
        </h1>
      </div>
      <div
        style={{
          background: colors.surface,
          border: `1px solid ${colors.border}`,
          borderRadius: 16,
          overflow: 'hidden',
          marginBottom: 16,
        }}
      >
        <div
          style={{
            padding: 20,
            borderBottom: `1px solid ${colors.borderSubtle}`,
          }}
        >
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              marginBottom: 8,
            }}
          >
            <span style={{ fontSize: 13, color: colors.textMuted }}>
              Targets
            </span>
            <span style={{ fontSize: 13, color: colors.textMuted }}>
              {workout.duration} min
            </span>
          </div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
            {workout.targets &&
              workout.targets.map((t) => {
                const excluded =
                  workout.excludedMuscles &&
                  workout.excludedMuscles.includes(t);
                const label = MUSCLE_GROUPS.find((g) => g.id === t)?.label || t;
                return (
                  <span
                    key={t}
                    style={{
                      fontSize: 12,
                      padding: '4px 10px',
                      borderRadius: 999,
                      background: excluded
                        ? colors.danger + '15'
                        : colors.surfaceElevated,
                      color: excluded ? colors.danger : colors.text,
                      textDecoration: excluded ? 'line-through' : 'none',
                    }}
                  >
                    {label}
                  </span>
                );
              })}
          </div>
        </div>
        <div style={{ padding: '12px 20px' }}>
          {workout.exercises.map((ex, i) => (
            <button
              key={ex.id + '_' + i}
              onClick={() => onShowExercise(ex)}
              style={{
                width: '100%',
                background: 'transparent',
                border: 'none',
                color: colors.text,
                padding: '12px 0',
                borderBottom:
                  i < workout.exercises.length - 1
                    ? `1px solid ${colors.borderSubtle}`
                    : 'none',
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                cursor: 'pointer',
                textAlign: 'left',
              }}
            >
              <div style={{ flex: 1 }}>
                <div
                  style={{
                    fontSize: 14,
                    marginBottom: 2,
                    display: 'flex',
                    alignItems: 'center',
                    gap: 6,
                  }}
                >
                  {ex.name}
                  {ex.description && <Info size={12} color={colors.textDim} />}
                </div>
                <div style={{ fontSize: 11, color: colors.textDim }}>
                  {ex.role} ·{' '}
                  {ex.suggestedWeight && ex.suggestedWeight.value > 0
                    ? `${ex.suggestedWeight.value} kg`
                    : ex.equipment.includes('bodyweight')
                    ? 'bodyweight'
                    : 'first time'}
                </div>
              </div>
              <div
                style={{
                  fontSize: 13,
                  color: colors.textMuted,
                  fontVariantNumeric: 'tabular-nums',
                }}
              >
                {ex.sets} × {ex.reps}
              </div>
            </button>
          ))}
        </div>
        {workout.recoveryBlock && (
          <div
            style={{
              padding: '14px 20px',
              background: colors.warning + '10',
              borderTop: `1px solid ${colors.warning}40`,
            }}
          >
            <div
              style={{
                fontSize: 11,
                color: colors.warning,
                letterSpacing: '0.08em',
                textTransform: 'uppercase',
                marginBottom: 8,
                fontWeight: 500,
              }}
            >
              Recovery block
            </div>
            <div style={{ fontSize: 13, color: colors.text, marginBottom: 12 }}>
              {workout.recoveryBlock.reason}
            </div>
            {workout.recoveryBlock.exercises.map((r) => (
              <div
                key={r.id}
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  padding: '6px 0',
                  fontSize: 13,
                }}
              >
                <span style={{ color: colors.text }}>{r.name}</span>
                <span style={{ color: colors.textMuted, fontSize: 12 }}>
                  {r.sets ? `${r.sets} × ${r.reps}` : r.duration}
                </span>
              </div>
            ))}
          </div>
        )}
        {workout.notes && workout.notes.length > 0 && (
          <div
            style={{
              padding: '14px 20px',
              background: colors.surfaceElevated,
              borderTop: `1px solid ${colors.borderSubtle}`,
            }}
          >
            <div
              style={{
                fontSize: 11,
                color: colors.textDim,
                letterSpacing: '0.08em',
                textTransform: 'uppercase',
                marginBottom: 6,
              }}
            >
              Notes
            </div>
            {workout.notes.map((n, i) => (
              <div
                key={i}
                style={{ fontSize: 13, color: colors.text, lineHeight: 1.5 }}
              >
                {n}
              </div>
            ))}
          </div>
        )}
      </div>
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: '1fr 1fr',
          gap: 10,
          marginBottom: 12,
        }}
      >
        <button
          onClick={() => setOverlay('soreness')}
          style={{
            background: 'transparent',
            border: `1px solid ${colors.border}`,
            color: colors.textMuted,
            padding: '14px',
            borderRadius: 12,
            fontSize: 13,
            cursor: 'pointer',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: 6,
          }}
        >
          <RefreshCw size={14} />
          Update soreness
        </button>
        <button
          onClick={() => onEdit(workout)}
          style={{
            background: 'transparent',
            border: `1px solid ${colors.border}`,
            color: colors.textMuted,
            padding: '14px',
            borderRadius: 12,
            fontSize: 13,
            cursor: 'pointer',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: 6,
          }}
        >
          <Edit3 size={14} />
          Edit session
        </button>
      </div>
      {override && (
        <button
          onClick={onResetOverride}
          style={{
            width: '100%',
            background: 'transparent',
            border: `1px solid ${colors.border}`,
            color: colors.textDim,
            padding: '12px',
            borderRadius: 12,
            fontSize: 12,
            cursor: 'pointer',
            marginBottom: 12,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: 6,
          }}
        >
          <RotateCcw size={12} />
          Reset to generated session
        </button>
      )}
      <button
        onClick={() => onStart(workout)}
        disabled={today.tasks.workout1}
        style={{
          width: '100%',
          background: today.tasks.workout1 ? colors.surface : colors.accent,
          border: today.tasks.workout1 ? `1px solid ${colors.border}` : 'none',
          color: today.tasks.workout1 ? colors.textMuted : colors.bg,
          padding: '20px',
          fontSize: 16,
          fontWeight: 500,
          borderRadius: 14,
          cursor: today.tasks.workout1 ? 'default' : 'pointer',
        }}
      >
        {today.tasks.workout1 ? 'Already completed today' : 'Begin workout'}
      </button>
    </motion.div>
  );
}

// ============================================================
// PART 11B: EXERCISE DETAIL
// ============================================================
function ExerciseDetail({ exercise, onClose }) {
  const desc = exercise.description;
  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      style={{
        background: colors.bg,
        color: colors.text,
        minHeight: '100vh',
        maxWidth: 430,
        margin: '0 auto',
        padding: '60px 24px 24px',
        fontFamily: 'system-ui, -apple-system, sans-serif',
      }}
    >
      <button
        onClick={onClose}
        style={{
          background: 'transparent',
          border: 'none',
          color: colors.textMuted,
          cursor: 'pointer',
          padding: 8,
          marginLeft: -8,
          marginBottom: 16,
        }}
      >
        <X size={24} />
      </button>
      <div style={{ marginBottom: 20 }}>
        <div
          style={{
            color: colors.textMuted,
            fontSize: 12,
            letterSpacing: '0.1em',
            textTransform: 'uppercase',
            marginBottom: 6,
          }}
        >
          {exercise.pattern} · {exercise.equipment.join(' / ')}
        </div>
        <h1
          style={{
            fontSize: 28,
            fontWeight: 300,
            margin: 0,
            letterSpacing: '-0.02em',
          }}
        >
          {exercise.name}
        </h1>
        <div
          style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginTop: 12 }}
        >
          {exercise.primary.map((m) => (
            <span
              key={m}
              style={{
                fontSize: 11,
                padding: '4px 10px',
                borderRadius: 999,
                background: colors.accent + '20',
                color: colors.accent,
              }}
            >
              {m}
            </span>
          ))}
        </div>
      </div>
      {desc?.focus && (
        <Section title="Primary focus">
          <div style={{ padding: '14px 18px', fontSize: 14, lineHeight: 1.6 }}>
            {desc.focus}
          </div>
        </Section>
      )}
      {desc?.why && (
        <Section title="Why use it">
          <div
            style={{
              padding: '14px 18px',
              fontSize: 14,
              lineHeight: 1.6,
              color: colors.textMuted,
            }}
          >
            {desc.why}
          </div>
        </Section>
      )}
      {desc?.focusPoints && (
        <Section title="Focus points">
          {desc.focusPoints.map((p, i) => (
            <div
              key={i}
              style={{
                padding: '10px 18px',
                fontSize: 14,
                color: colors.text,
                borderBottom:
                  i < desc.focusPoints.length - 1
                    ? `1px solid ${colors.borderSubtle}`
                    : 'none',
                display: 'flex',
                alignItems: 'flex-start',
                gap: 10,
              }}
            >
              <span style={{ color: colors.success, marginTop: 2 }}>•</span>
              {p}
            </div>
          ))}
        </Section>
      )}
      {desc?.errors && (
        <Section title="Common errors">
          {desc.errors.map((p, i) => (
            <div
              key={i}
              style={{
                padding: '10px 18px',
                fontSize: 14,
                color: colors.text,
                borderBottom:
                  i < desc.errors.length - 1
                    ? `1px solid ${colors.borderSubtle}`
                    : 'none',
                display: 'flex',
                alignItems: 'flex-start',
                gap: 10,
              }}
            >
              <span style={{ color: colors.danger, marginTop: 2 }}>×</span>
              {p}
            </div>
          ))}
        </Section>
      )}
      {desc?.reps && (
        <Section title="Rep range">
          <div style={{ padding: '14px 18px', fontSize: 14 }}>{desc.reps}</div>
        </Section>
      )}
      {desc?.notes && (
        <Section title="Coaching note">
          <div
            style={{
              padding: '14px 18px',
              fontSize: 14,
              lineHeight: 1.6,
              color: colors.textMuted,
              fontStyle: 'italic',
            }}
          >
            {desc.notes}
          </div>
        </Section>
      )}
    </motion.div>
  );
}

// ============================================================
// PART 11C: SORENESS CHECK-IN
// ============================================================
function SorenessCheckIn({ sore, injuries, onSave, onCancel }) {
  const [s, setS] = useState(sore);
  const [inj, setInj] = useState(injuries);
  const toggle = (id, list, setList) =>
    list.includes(id)
      ? setList(list.filter((x) => x !== id))
      : setList([...list, id]);
  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      style={{
        background: colors.bg,
        color: colors.text,
        minHeight: '100vh',
        maxWidth: 430,
        margin: '0 auto',
        padding: '60px 24px 24px',
        fontFamily: 'system-ui, -apple-system, sans-serif',
      }}
    >
      <button
        onClick={onCancel}
        style={{
          background: 'transparent',
          border: 'none',
          color: colors.textMuted,
          cursor: 'pointer',
          padding: 8,
          marginLeft: -8,
          marginBottom: 16,
        }}
      >
        <X size={24} />
      </button>
      <div style={{ marginBottom: 24 }}>
        <h1
          style={{
            fontSize: 28,
            fontWeight: 300,
            margin: 0,
            letterSpacing: '-0.02em',
          }}
        >
          Soreness & injuries
        </h1>
        <p
          style={{
            color: colors.textMuted,
            fontSize: 14,
            lineHeight: 1.6,
            marginTop: 8,
          }}
        >
          Sore = avoid for a session. Injured = ongoing restriction.
        </p>
      </div>
      <div style={{ marginBottom: 24 }}>
        <div
          style={{
            fontSize: 11,
            color: colors.textDim,
            letterSpacing: '0.1em',
            textTransform: 'uppercase',
            marginBottom: 12,
          }}
        >
          Sore today
        </div>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
          {MUSCLE_GROUPS.filter(
            (m) => !['knee', 'shoulder_joint', 'wrist', 'elbow'].includes(m.id)
          ).map((m) => (
            <button
              key={m.id}
              onClick={() => toggle(m.id, s, setS)}
              style={{
                padding: '10px 16px',
                borderRadius: 999,
                border: `1px solid ${
                  s.includes(m.id) ? colors.warning : colors.border
                }`,
                background: s.includes(m.id)
                  ? colors.warning + '20'
                  : 'transparent',
                color: s.includes(m.id) ? colors.warning : colors.text,
                fontSize: 13,
                cursor: 'pointer',
              }}
            >
              {m.label}
            </button>
          ))}
        </div>
      </div>
      <div style={{ marginBottom: 32 }}>
        <div
          style={{
            fontSize: 11,
            color: colors.textDim,
            letterSpacing: '0.1em',
            textTransform: 'uppercase',
            marginBottom: 12,
          }}
        >
          Injured
        </div>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
          {MUSCLE_GROUPS.map((m) => (
            <button
              key={m.id}
              onClick={() => toggle(m.id, inj, setInj)}
              style={{
                padding: '10px 16px',
                borderRadius: 999,
                border: `1px solid ${
                  inj.includes(m.id) ? colors.danger : colors.border
                }`,
                background: inj.includes(m.id)
                  ? colors.danger + '20'
                  : 'transparent',
                color: inj.includes(m.id) ? colors.danger : colors.text,
                fontSize: 13,
                cursor: 'pointer',
              }}
            >
              {m.label}
            </button>
          ))}
        </div>
      </div>
      <button
        onClick={() => onSave(s, inj)}
        style={{
          width: '100%',
          background: colors.accent,
          border: 'none',
          color: colors.bg,
          padding: '18px',
          borderRadius: 14,
          fontSize: 15,
          fontWeight: 500,
          cursor: 'pointer',
        }}
      >
        Save check-in
      </button>
    </motion.div>
  );
}

// ============================================================
// PART 11D: MACHINE SETUP FORM
// ============================================================
function MachineSetupForm({ exercise, existing, gymConfig, onSave, onCancel }) {
  const eqType = getEquipmentType(exercise);
  const defaultIncrement = getEquipmentIncrement(exercise, gymConfig);
  const [increment, setIncrement] = useState(
    existing?.increment || defaultIncrement
  );
  const [startWeight, setStartWeight] = useState(existing?.lastWeight || 0);
  const [maxWeight, setMaxWeight] = useState(existing?.maxWeight || '');
  const [attachment, setAttachment] = useState(existing?.attachment || '');
  const [notes, setNotes] = useState(existing?.notes || '');
  const incrementOptions =
    eqType === 'dumbbell'
      ? [1, 2, 2.5, 5]
      : eqType === 'cable'
      ? [1, 2.5, 4.5, 5, 7]
      : eqType === 'barbell'
      ? [2.5, 5]
      : [1, 2.5, 5, 10];
  const showAttachment = eqType === 'cable' || eqType === 'machine';

  const submit = () =>
    onSave({
      equipmentType: eqType,
      increment: round1(increment),
      lastWeight: round1(parseFloat(startWeight) || 0),
      maxWeight: maxWeight ? round1(parseFloat(maxWeight)) : null,
      attachment: attachment.trim() || null,
      notes: notes.trim() || null,
      timesUsed: existing?.timesUsed || 0,
    });

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      style={{
        background: colors.bg,
        color: colors.text,
        minHeight: '100vh',
        maxWidth: 430,
        margin: '0 auto',
        padding: '60px 24px 24px',
        fontFamily: 'system-ui, -apple-system, sans-serif',
      }}
    >
      <button
        onClick={onCancel}
        style={{
          background: 'transparent',
          border: 'none',
          color: colors.textMuted,
          cursor: 'pointer',
          padding: 8,
          marginLeft: -8,
          marginBottom: 16,
        }}
      >
        <X size={24} />
      </button>
      <div style={{ marginBottom: 20 }}>
        <div
          style={{
            color: colors.textMuted,
            fontSize: 12,
            letterSpacing: '0.1em',
            textTransform: 'uppercase',
            marginBottom: 6,
          }}
        >
          Machine setup
        </div>
        <h1
          style={{
            fontSize: 26,
            fontWeight: 300,
            margin: 0,
            letterSpacing: '-0.02em',
          }}
        >
          {exercise.name}
        </h1>
        <p style={{ color: colors.textMuted, fontSize: 13, marginTop: 8 }}>
          Saved per exercise. Auto-loaded next time.
        </p>
      </div>
      <Section title={`Equipment: ${eqType}`}>
        <div
          style={{
            padding: '14px 18px',
            fontSize: 13,
            color: colors.textMuted,
          }}
        >
          Auto-detected.
        </div>
      </Section>
      <Section title="Increment">
        <div style={{ padding: '14px 18px' }}>
          <div
            style={{
              display: 'flex',
              flexWrap: 'wrap',
              gap: 6,
              marginBottom: 10,
            }}
          >
            {incrementOptions.map((v) => (
              <button
                key={v}
                onClick={() => setIncrement(v)}
                style={{
                  padding: '8px 14px',
                  borderRadius: 999,
                  border: `1px solid ${
                    increment === v ? colors.accent : colors.border
                  }`,
                  background:
                    increment === v ? colors.accent + '20' : 'transparent',
                  color: increment === v ? colors.accent : colors.text,
                  fontSize: 13,
                  cursor: 'pointer',
                }}
              >
                {v}kg
              </button>
            ))}
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <span style={{ fontSize: 12, color: colors.textMuted }}>
              Custom:
            </span>
            <input
              type="number"
              inputMode="decimal"
              step="0.5"
              value={increment}
              onChange={(e) => setIncrement(parseFloat(e.target.value) || 0)}
              style={{
                width: 80,
                background: colors.surfaceElevated,
                border: `1px solid ${colors.border}`,
                color: colors.text,
                padding: '8px 10px',
                borderRadius: 8,
                fontSize: 14,
                fontFamily: 'inherit',
                boxSizing: 'border-box',
              }}
            />
            <span style={{ fontSize: 12, color: colors.textMuted }}>kg</span>
          </div>
        </div>
      </Section>
      <Section title="Starting weight">
        <div
          style={{
            padding: '14px 18px',
            display: 'flex',
            alignItems: 'center',
            gap: 8,
          }}
        >
          <input
            type="number"
            inputMode="decimal"
            step={increment}
            value={startWeight}
            onChange={(e) => setStartWeight(e.target.value)}
            placeholder="0"
            style={{
              flex: 1,
              background: colors.surfaceElevated,
              border: `1px solid ${colors.border}`,
              color: colors.text,
              padding: '10px 14px',
              borderRadius: 8,
              fontSize: 16,
              fontFamily: 'inherit',
              fontVariantNumeric: 'tabular-nums',
              boxSizing: 'border-box',
            }}
          />
          <span style={{ fontSize: 13, color: colors.textMuted }}>kg</span>
        </div>
      </Section>
      <Section title="Max weight (optional)">
        <div style={{ padding: '14px 18px' }}>
          <div
            style={{ fontSize: 12, color: colors.textMuted, marginBottom: 8 }}
          >
            Soft cap. Stepper warns when crossed.
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <input
              type="number"
              inputMode="decimal"
              step={increment}
              value={maxWeight}
              onChange={(e) => setMaxWeight(e.target.value)}
              placeholder="—"
              style={{
                flex: 1,
                background: colors.surfaceElevated,
                border: `1px solid ${colors.border}`,
                color: colors.text,
                padding: '10px 14px',
                borderRadius: 8,
                fontSize: 16,
                fontFamily: 'inherit',
                fontVariantNumeric: 'tabular-nums',
                boxSizing: 'border-box',
              }}
            />
            <span style={{ fontSize: 13, color: colors.textMuted }}>kg</span>
          </div>
        </div>
      </Section>
      {showAttachment && (
        <Section title="Attachment">
          <div style={{ padding: '14px 18px' }}>
            <input
              value={attachment}
              onChange={(e) => setAttachment(e.target.value)}
              placeholder="Wide grip, V-bar, rope, etc."
              style={{
                width: '100%',
                background: colors.surfaceElevated,
                border: `1px solid ${colors.border}`,
                color: colors.text,
                padding: '10px 14px',
                borderRadius: 8,
                fontSize: 14,
                fontFamily: 'inherit',
                boxSizing: 'border-box',
              }}
            />
          </div>
        </Section>
      )}
      <Section title="Notes (optional)">
        <div style={{ padding: '14px 18px' }}>
          <textarea
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            rows={2}
            placeholder="Setup details, reminders..."
            style={{
              width: '100%',
              background: colors.surfaceElevated,
              border: `1px solid ${colors.border}`,
              color: colors.text,
              padding: '10px 14px',
              borderRadius: 8,
              fontSize: 14,
              fontFamily: 'inherit',
              resize: 'none',
              boxSizing: 'border-box',
            }}
          />
        </div>
      </Section>
      <button
        onClick={submit}
        style={{
          width: '100%',
          background: colors.accent,
          border: 'none',
          color: colors.bg,
          padding: '18px',
          fontSize: 15,
          fontWeight: 500,
          borderRadius: 14,
          cursor: 'pointer',
          marginTop: 16,
        }}
      >
        Save setup
      </button>
    </motion.div>
  );
}

// ============================================================
// PART 11E: WORKOUT EDIT + EXERCISE LIBRARY
// ============================================================
function WorkoutEdit({
  initialWorkout,
  state,
  isActiveSession,
  onSave,
  onCancel,
}) {
  const [exercises, setExercises] = useState(initialWorkout.exercises);
  const [showLibrary, setShowLibrary] = useState(false);
  const [confirming, setConfirming] = useState(false);

  const updateExercise = (id, changes) =>
    setExercises((prev) =>
      prev.map((e) => (e.id === id ? { ...e, ...changes } : e))
    );
  const removeExercise = (id) =>
    setExercises((prev) => prev.filter((e) => e.id !== id));
  const addExercise = (ex) => {
    const suggestion = suggestWeight(
      ex,
      state.exerciseHistory,
      state.baselines,
      state.machineMemory
    );
    setExercises((prev) => [
      ...prev,
      {
        ...ex,
        role: 'accessory',
        sets: 3,
        reps: '10-15',
        suggestedWeight: suggestion,
      },
    ]);
    setShowLibrary(false);
  };

  if (showLibrary)
    return (
      <ExerciseLibrary
        onPick={addExercise}
        onCancel={() => setShowLibrary(false)}
      />
    );

  if (confirming) {
    return (
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        style={{
          background: colors.bg,
          color: colors.text,
          minHeight: '100vh',
          maxWidth: 430,
          margin: '0 auto',
          padding: '120px 24px 24px',
          fontFamily: 'system-ui, -apple-system, sans-serif',
        }}
      >
        <div style={{ marginBottom: 32 }}>
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 10,
              color: colors.warning,
              marginBottom: 12,
            }}
          >
            <AlertCircle size={20} />
            <span
              style={{
                fontSize: 12,
                letterSpacing: '0.1em',
                textTransform: 'uppercase',
                fontWeight: 500,
              }}
            >
              Confirm
            </span>
          </div>
          <h1
            style={{
              fontSize: 26,
              fontWeight: 300,
              margin: 0,
              letterSpacing: '-0.02em',
              lineHeight: 1.2,
            }}
          >
            {isActiveSession
              ? 'Update active workout?'
              : "Override today's session?"}
          </h1>
          <p
            style={{
              color: colors.textMuted,
              fontSize: 14,
              lineHeight: 1.6,
              marginTop: 12,
            }}
          >
            {isActiveSession
              ? 'Changes apply to the workout in progress.'
              : 'Your edited session replaces the generated one for today only. Reset anytime.'}
          </p>
        </div>
        <div
          style={{
            background: colors.surface,
            border: `1px solid ${colors.border}`,
            borderRadius: 12,
            padding: 16,
            marginBottom: 24,
          }}
        >
          <div style={{ fontSize: 12, color: colors.textDim, marginBottom: 8 }}>
            {exercises.length} exercises
          </div>
          {exercises.slice(0, 5).map((e, i) => (
            <div
              key={i}
              style={{ fontSize: 13, color: colors.text, padding: '4px 0' }}
            >
              {e.name} · {e.sets} × {e.reps}
            </div>
          ))}
          {exercises.length > 5 && (
            <div style={{ fontSize: 12, color: colors.textDim, marginTop: 4 }}>
              + {exercises.length - 5} more
            </div>
          )}
        </div>
        <div style={{ display: 'flex', gap: 12 }}>
          <button
            onClick={() => setConfirming(false)}
            style={{
              flex: 1,
              background: 'transparent',
              border: `1px solid ${colors.border}`,
              color: colors.text,
              padding: '18px',
              borderRadius: 14,
              fontSize: 15,
              cursor: 'pointer',
            }}
          >
            Cancel
          </button>
          <button
            onClick={() => onSave({ ...initialWorkout, exercises })}
            style={{
              flex: 2,
              background: colors.accent,
              border: 'none',
              color: colors.bg,
              padding: '18px',
              borderRadius: 14,
              fontSize: 15,
              fontWeight: 500,
              cursor: 'pointer',
            }}
          >
            Yes, override
          </button>
        </div>
      </motion.div>
    );
  }

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      style={{
        background: colors.bg,
        color: colors.text,
        minHeight: '100vh',
        maxWidth: 430,
        margin: '0 auto',
        padding: '60px 24px 100px',
        fontFamily: 'system-ui, -apple-system, sans-serif',
      }}
    >
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          marginBottom: 24,
        }}
      >
        <button
          onClick={onCancel}
          style={{
            background: 'transparent',
            border: 'none',
            color: colors.textMuted,
            cursor: 'pointer',
            padding: 8,
            marginLeft: -8,
          }}
        >
          <X size={24} />
        </button>
        <button
          onClick={() => setConfirming(true)}
          style={{
            background: colors.accent,
            border: 'none',
            color: colors.bg,
            padding: '8px 16px',
            borderRadius: 8,
            fontSize: 13,
            fontWeight: 500,
            cursor: 'pointer',
          }}
        >
          Save
        </button>
      </div>
      <div style={{ marginBottom: 16 }}>
        <div
          style={{
            color: colors.textMuted,
            fontSize: 12,
            letterSpacing: '0.1em',
            textTransform: 'uppercase',
            marginBottom: 6,
          }}
        >
          Edit session
        </div>
        <h1
          style={{
            fontSize: 26,
            fontWeight: 300,
            margin: 0,
            letterSpacing: '-0.02em',
          }}
        >
          {initialWorkout.name}
        </h1>
        <p style={{ fontSize: 12, color: colors.textDim, marginTop: 8 }}>
          Long-press the handle to drag and reorder.
        </p>
      </div>
      <Reorder.Group
        axis="y"
        values={exercises}
        onReorder={setExercises}
        style={{ listStyle: 'none', padding: 0, margin: 0 }}
      >
        {exercises.map((ex) => (
          <Reorder.Item
            key={ex.id}
            value={ex}
            style={{
              background: colors.surface,
              border: `1px solid ${colors.border}`,
              borderRadius: 12,
              padding: 14,
              marginBottom: 10,
              listStyle: 'none',
              touchAction: 'none',
            }}
            whileDrag={{
              scale: 1.03,
              boxShadow: `0 8px 24px rgba(0,0,0,0.4)`,
              borderColor: colors.accent,
            }}
          >
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                marginBottom: 10,
              }}
            >
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 8,
                  flex: 1,
                }}
              >
                <GripVertical
                  size={18}
                  color={colors.textDim}
                  style={{ cursor: 'grab' }}
                />
                <div style={{ fontSize: 14, fontWeight: 500 }}>{ex.name}</div>
              </div>
              <button
                onClick={() => removeExercise(ex.id)}
                style={{
                  background: 'transparent',
                  border: 'none',
                  color: colors.danger,
                  cursor: 'pointer',
                  padding: 4,
                }}
              >
                <Trash2 size={16} />
              </button>
            </div>
            <div style={{ display: 'flex', gap: 10 }}>
              <div style={{ flex: 1 }}>
                <div
                  style={{
                    fontSize: 10,
                    color: colors.textDim,
                    marginBottom: 4,
                  }}
                >
                  SETS
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                  <button
                    onClick={() =>
                      updateExercise(ex.id, { sets: Math.max(1, ex.sets - 1) })
                    }
                    style={smallBtn}
                  >
                    −
                  </button>
                  <span
                    style={{
                      fontSize: 16,
                      fontWeight: 500,
                      fontVariantNumeric: 'tabular-nums',
                      minWidth: 24,
                      textAlign: 'center',
                    }}
                  >
                    {ex.sets}
                  </span>
                  <button
                    onClick={() => updateExercise(ex.id, { sets: ex.sets + 1 })}
                    style={smallBtn}
                  >
                    +
                  </button>
                </div>
              </div>
              <div style={{ flex: 2 }}>
                <div
                  style={{
                    fontSize: 10,
                    color: colors.textDim,
                    marginBottom: 4,
                  }}
                >
                  REPS
                </div>
                <input
                  value={ex.reps}
                  onChange={(e) =>
                    updateExercise(ex.id, { reps: e.target.value })
                  }
                  style={{
                    width: '100%',
                    background: colors.surfaceElevated,
                    border: `1px solid ${colors.border}`,
                    color: colors.text,
                    padding: '8px 10px',
                    borderRadius: 8,
                    fontSize: 14,
                    fontFamily: 'inherit',
                    boxSizing: 'border-box',
                  }}
                />
              </div>
            </div>
          </Reorder.Item>
        ))}
      </Reorder.Group>
      <button
        onClick={() => setShowLibrary(true)}
        style={{
          width: '100%',
          background: 'transparent',
          border: `1px dashed ${colors.border}`,
          color: colors.accent,
          padding: '16px',
          borderRadius: 12,
          fontSize: 14,
          cursor: 'pointer',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          gap: 6,
          marginTop: 8,
        }}
      >
        <Plus size={16} />
        Add exercise from library
      </button>
    </motion.div>
  );
}

function ExerciseLibrary({ onPick, onCancel }) {
  const [filter, setFilter] = useState('');
  const [muscleFilter, setMuscleFilter] = useState(null);
  const filtered = EXERCISES.filter((e) => {
    if (muscleFilter && !e.primary.includes(muscleFilter)) return false;
    if (filter && !e.name.toLowerCase().includes(filter.toLowerCase()))
      return false;
    return true;
  });
  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      style={{
        background: colors.bg,
        color: colors.text,
        minHeight: '100vh',
        maxWidth: 430,
        margin: '0 auto',
        padding: '60px 24px 24px',
        fontFamily: 'system-ui, -apple-system, sans-serif',
      }}
    >
      <button
        onClick={onCancel}
        style={{
          background: 'transparent',
          border: 'none',
          color: colors.textMuted,
          cursor: 'pointer',
          padding: 8,
          marginLeft: -8,
          marginBottom: 16,
        }}
      >
        <X size={24} />
      </button>
      <h1
        style={{
          fontSize: 26,
          fontWeight: 300,
          margin: '0 0 16px',
          letterSpacing: '-0.02em',
        }}
      >
        Add exercise
      </h1>
      <input
        value={filter}
        onChange={(e) => setFilter(e.target.value)}
        placeholder="Search..."
        style={{
          width: '100%',
          background: colors.surface,
          border: `1px solid ${colors.border}`,
          color: colors.text,
          padding: '12px 14px',
          borderRadius: 10,
          fontSize: 14,
          fontFamily: 'inherit',
          boxSizing: 'border-box',
          marginBottom: 12,
        }}
      />
      <div
        style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginBottom: 16 }}
      >
        {[
          'chest',
          'back',
          'shoulders',
          'quads',
          'hamstrings',
          'glutes',
          'core',
          'biceps',
          'triceps',
        ].map((m) => (
          <button
            key={m}
            onClick={() => setMuscleFilter(muscleFilter === m ? null : m)}
            style={{
              padding: '6px 12px',
              borderRadius: 999,
              border: `1px solid ${
                muscleFilter === m ? colors.accent : colors.border
              }`,
              background:
                muscleFilter === m ? colors.accent + '20' : 'transparent',
              color: muscleFilter === m ? colors.accent : colors.text,
              fontSize: 12,
              cursor: 'pointer',
            }}
          >
            {MUSCLE_GROUPS.find((g) => g.id === m)?.label || m}
          </button>
        ))}
      </div>
      {filtered.map((ex) => (
        <button
          key={ex.id}
          onClick={() => onPick(ex)}
          style={{
            width: '100%',
            background: colors.surface,
            border: `1px solid ${colors.border}`,
            color: colors.text,
            padding: '12px 14px',
            borderRadius: 10,
            fontSize: 14,
            cursor: 'pointer',
            textAlign: 'left',
            marginBottom: 6,
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
          }}
        >
          <div>
            <div style={{ fontSize: 14 }}>{ex.name}</div>
            <div style={{ fontSize: 11, color: colors.textDim }}>
              {ex.primary.join(', ')} · {ex.equipment.join('/')}
            </div>
          </div>
          <Plus size={16} color={colors.textMuted} />
        </button>
      ))}
    </motion.div>
  );
}

// ============================================================
// PART 13: ONBOARDING (full setup flow)
// ============================================================

// Strength ratios relative to bodyweight. Source: composite of common lifting standards.
// Female ratios run ~0.55-0.7x of male depending on lift (upper-body gap larger than lower).
const STRENGTH_RATIOS = {
  male: {
    novice: { bench: 0.75, squat: 1.0, deadlift: 1.25, ohp: 0.5, row: 0.65 },
    intermediate: {
      bench: 1.0,
      squat: 1.5,
      deadlift: 2.0,
      ohp: 0.65,
      row: 1.0,
    },
    advanced: { bench: 1.5, squat: 2.0, deadlift: 2.5, ohp: 1.0, row: 1.4 },
  },
  female: {
    novice: { bench: 0.4, squat: 0.65, deadlift: 0.8, ohp: 0.25, row: 0.4 },
    intermediate: {
      bench: 0.65,
      squat: 1.0,
      deadlift: 1.4,
      ohp: 0.4,
      row: 0.65,
    },
    advanced: { bench: 1.0, squat: 1.5, deadlift: 2.0, ohp: 0.65, row: 1.0 },
  },
};

const STRENGTH_LEVELS = {
  novice: { label: 'Novice', desc: 'New to lifting or under 6 months' },
  intermediate: {
    label: 'Intermediate',
    desc: '6 months to 2 years consistent',
  },
  advanced: { label: 'Advanced', desc: '2+ years, knows their numbers' },
};

// Peak strength window 25-35 = 1.0. Pre-18 underdeveloped. Post-35 gentle decline.
const ageModifier = (age) => {
  if (!age || isNaN(age) || age <= 0) return 1.0;
  if (age < 18) return 0.85;
  if (age < 25) return 0.95;
  if (age <= 35) return 1.0;
  if (age <= 45) return 0.95;
  if (age <= 55) return 0.88;
  if (age <= 65) return 0.8;
  return 0.7;
};

const computeBaselines = (level, gender, bodyweight, age) => {
  const g = gender === 'female' ? 'female' : 'male'; // default to male if unset
  const ratios = STRENGTH_RATIOS[g][level];
  if (!ratios) return null;
  const mod = ageModifier(age);
  return {
    bench: round1(bodyweight * ratios.bench * mod),
    squat: round1(bodyweight * ratios.squat * mod),
    deadlift: round1(bodyweight * ratios.deadlift * mod),
    ohp: round1(bodyweight * ratios.ohp * mod),
    row: round1(bodyweight * ratios.row * mod),
  };
};

function Onboarding({ onComplete }) {
  const [step, setStep] = useState(0);
  const [name, setName] = useState('');
  const [age, setAge] = useState('');
  const [gender, setGender] = useState(null); // 'male' | 'female' | 'other' (other -> use male ratios as default)
  const [units, setUnits] = useState('kg');
  const [startWeight, setStartWeight] = useState('');
  const [goalWeight, setGoalWeight] = useState('');
  const [levelMode, setLevelMode] = useState(null); // 'manual' | 'estimate' | 'skip'
  const [fitnessLevel, setFitnessLevel] = useState(null); // 'novice' | 'intermediate' | 'advanced'
  const [bench, setBench] = useState('');
  const [squat, setSquat] = useState('');
  const [deadlift, setDeadlift] = useState('');
  const [ohp, setOhp] = useState('');
  const [row, setRow] = useState('');

  const startW = parseFloat(startWeight);
  const goalW = parseFloat(goalWeight);
  const ageNum = parseInt(age);
  const validStart = !isNaN(startW) && startW > 0;
  const validGoal = !isNaN(goalW) && goalW > 0;
  const validAge = !isNaN(ageNum) && ageNum > 0 && ageNum < 120;
  const weightDirection =
    validStart && validGoal
      ? goalW < startW
        ? 'lose'
        : goalW > startW
        ? 'gain'
        : 'maintain'
      : null;
  const weightDelta =
    validStart && validGoal ? round1(Math.abs(goalW - startW)) : 0;

  // Computed estimates from level + bodyweight + gender + age
  const estimatedBaselines = useMemo(() => {
    if (!fitnessLevel || !validStart) return null;
    return computeBaselines(
      fitnessLevel,
      gender,
      startW,
      validAge ? ageNum : null
    );
  }, [fitnessLevel, gender, startW, validStart, ageNum, validAge]);

  const finalize = () => {
    let baselines = {
      bench: null,
      squat: null,
      deadlift: null,
      ohp: null,
      row: null,
    };
    let level = null;
    if (levelMode === 'manual') {
      const parse = (v) => {
        const n = parseFloat(v);
        return !isNaN(n) && n > 0 ? round1(n) : null;
      };
      baselines = {
        bench: parse(bench),
        squat: parse(squat),
        deadlift: parse(deadlift),
        ohp: parse(ohp),
        row: parse(row),
      };
      // Infer level from numbers if at least 3 lifts entered, accounting for gender + age
      if (validStart) {
        const filledLifts = Object.entries(baselines).filter(
          ([k, v]) => v !== null
        );
        if (filledLifts.length >= 3) {
          const g = gender === 'female' ? 'female' : 'male';
          const mod = ageModifier(validAge ? ageNum : null);
          let scores = { novice: 0, intermediate: 0, advanced: 0 };
          filledLifts.forEach(([k, v]) => {
            // Adjust observed ratio back to "peak adult" reference by dividing out the age modifier
            const observedRatio = v / startW / mod;
            for (const lvl of ['novice', 'intermediate', 'advanced']) {
              const target = STRENGTH_RATIOS[g][lvl][k];
              scores[lvl] += 1 / (1 + Math.abs(observedRatio - target));
            }
          });
          level = Object.entries(scores).sort((a, b) => b[1] - a[1])[0][0];
        }
      }
    } else if (levelMode === 'estimate' && estimatedBaselines) {
      baselines = estimatedBaselines;
      level = fitnessLevel;
    }
    onComplete({
      userName: name.trim() || '',
      age: validAge ? ageNum : null,
      gender: gender || null,
      units,
      startWeight: validStart ? round1(startW) : null,
      goalWeight: validGoal ? round1(goalW) : null,
      baselines,
      fitnessLevel: level,
    });
  };

  const totalSteps = 6;
  const canContinue = (() => {
    if (step === 0) return true;
    if (step === 1) return true;
    if (step === 2) return true; // name optional
    if (step === 3) return validStart && validGoal;
    if (step === 4) {
      if (!levelMode) return false;
      if (levelMode === 'estimate') return !!fitnessLevel;
      if (levelMode === 'manual')
        return (
          [bench, squat, deadlift, ohp, row].filter((v) => v !== '').length >= 3
        );
      return true; // skip
    }
    if (step === 5) return true;
    return false;
  })();

  const next = () => {
    if (step < totalSteps - 1) setStep(step + 1);
    else finalize();
  };
  const back = () => setStep(Math.max(0, step - 1));

  const numInput = (val, setVal, placeholder) => (
    <input
      type="number"
      inputMode="decimal"
      step="0.5"
      value={val}
      onChange={(e) => setVal(e.target.value)}
      placeholder={placeholder}
      style={{
        width: '100%',
        minWidth: 0,
        background: colors.surfaceElevated,
        border: `1px solid ${colors.border}`,
        color: colors.text,
        padding: '14px 16px',
        borderRadius: 10,
        fontSize: 18,
        fontVariantNumeric: 'tabular-nums',
        fontFamily: 'inherit',
        boxSizing: 'border-box',
      }}
    />
  );

  return (
    <div
      style={{
        background: colors.bg,
        color: colors.text,
        minHeight: '100vh',
        fontFamily: 'system-ui, -apple-system, sans-serif',
        maxWidth: 430,
        margin: '0 auto',
        padding: '60px 24px 100px',
        display: 'flex',
        flexDirection: 'column',
      }}
    >
      <div style={{ display: 'flex', gap: 4, marginBottom: 32 }}>
        {Array.from({ length: totalSteps }, (_, i) => (
          <div
            key={i}
            style={{
              flex: 1,
              height: 2,
              background: i <= step ? colors.accent : colors.border,
              transition: 'background 400ms',
            }}
          />
        ))}
      </div>

      <motion.div
        key={step}
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.35 }}
        style={{ flex: 1 }}
      >
        {step === 0 && (
          <>
            <h1
              style={{
                fontSize: 32,
                fontWeight: 300,
                letterSpacing: '-0.02em',
                marginBottom: 8,
                lineHeight: 1.1,
              }}
            >
              75 Hard
            </h1>
            <p
              style={{
                color: colors.textMuted,
                fontSize: 16,
                lineHeight: 1.5,
                marginBottom: 0,
              }}
            >
              Five tasks, every day, for 75 days. Miss one — restart from day 1.
            </p>
            <div
              style={{
                display: 'flex',
                flexDirection: 'column',
                gap: 12,
                marginTop: 32,
              }}
            >
              {[
                ['Two 45-min workouts', 'One must be outdoors'],
                ['1 gallon of water', '3.78 litres daily'],
                ['10 pages of reading', 'Non-fiction'],
                ['Follow a diet', 'No alcohol, no cheats'],
                ['Progress photos', 'Front and side, daily'],
              ].map(([t, s], i) => (
                <div
                  key={i}
                  style={{
                    display: 'flex',
                    alignItems: 'flex-start',
                    gap: 14,
                    padding: '14px 0',
                    borderBottom:
                      i < 4 ? `1px solid ${colors.borderSubtle}` : 'none',
                  }}
                >
                  <div
                    style={{
                      width: 24,
                      height: 24,
                      borderRadius: 12,
                      background: colors.surfaceElevated,
                      color: colors.accent,
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      fontSize: 12,
                      fontWeight: 500,
                      flexShrink: 0,
                    }}
                  >
                    {i + 1}
                  </div>
                  <div>
                    <div
                      style={{ fontSize: 15, fontWeight: 500, marginBottom: 2 }}
                    >
                      {t}
                    </div>
                    <div style={{ fontSize: 13, color: colors.textMuted }}>
                      {s}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </>
        )}

        {step === 1 && (
          <>
            <h1
              style={{
                fontSize: 32,
                fontWeight: 300,
                letterSpacing: '-0.02em',
                marginBottom: 8,
                lineHeight: 1.1,
              }}
            >
              Strict but fair
            </h1>
            <p
              style={{
                color: colors.textMuted,
                fontSize: 16,
                lineHeight: 1.5,
                marginBottom: 0,
              }}
            >
              Genuine misses reset the count. App or camera issues do not.
            </p>
            <div style={{ marginTop: 32 }}>
              <div
                style={{
                  background: colors.surface,
                  border: `1px solid ${colors.danger}`,
                  borderRadius: 12,
                  padding: 20,
                  marginBottom: 12,
                }}
              >
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 10,
                    marginBottom: 12,
                    color: colors.danger,
                  }}
                >
                  <AlertCircle size={18} />
                  <span
                    style={{
                      fontSize: 13,
                      fontWeight: 500,
                      letterSpacing: '0.05em',
                      textTransform: 'uppercase',
                    }}
                  >
                    Restart
                  </span>
                </div>
                <div
                  style={{
                    fontSize: 14,
                    lineHeight: 1.6,
                    color: colors.textMuted,
                  }}
                >
                  Missed workout. Less than a gallon. Fewer than 10 pages. Cheat
                  meal or alcohol.
                </div>
              </div>
              <div
                style={{
                  background: colors.surface,
                  border: `1px solid ${colors.warning}`,
                  borderRadius: 12,
                  padding: 20,
                }}
              >
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 10,
                    marginBottom: 12,
                    color: colors.warning,
                  }}
                >
                  <FileWarning size={18} />
                  <span
                    style={{
                      fontSize: 13,
                      fontWeight: 500,
                      letterSpacing: '0.05em',
                      textTransform: 'uppercase',
                    }}
                  >
                    Needs Review
                  </span>
                </div>
                <div
                  style={{
                    fontSize: 14,
                    lineHeight: 1.6,
                    color: colors.textMuted,
                  }}
                >
                  Camera failed. Browser refresh. Backfill from history with
                  evidence.
                </div>
              </div>
            </div>
          </>
        )}

        {step === 2 && (
          <>
            <h1
              style={{
                fontSize: 32,
                fontWeight: 300,
                letterSpacing: '-0.02em',
                marginBottom: 8,
                lineHeight: 1.1,
              }}
            >
              About you
            </h1>
            <p
              style={{
                color: colors.textMuted,
                fontSize: 16,
                lineHeight: 1.5,
                marginBottom: 0,
              }}
            >
              Age and gender help size your starting weights. All optional.
            </p>
            <div style={{ marginTop: 32 }}>
              <div style={{ marginBottom: 20 }}>
                <div
                  style={{
                    fontSize: 11,
                    color: colors.textDim,
                    letterSpacing: '0.1em',
                    textTransform: 'uppercase',
                    marginBottom: 8,
                  }}
                >
                  Name (optional)
                </div>
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="What should we call you?"
                  style={{
                    width: '100%',
                    minWidth: 0,
                    background: colors.surface,
                    border: `1px solid ${colors.border}`,
                    color: colors.text,
                    padding: '14px 16px',
                    borderRadius: 12,
                    fontSize: 16,
                    fontFamily: 'inherit',
                    boxSizing: 'border-box',
                  }}
                />
              </div>
              <div
                style={{
                  marginBottom: 20,
                  display: 'grid',
                  gridTemplateColumns: '1fr 1fr',
                  gap: 12,
                }}
              >
                <div style={{ minWidth: 0 }}>
                  <div
                    style={{
                      fontSize: 11,
                      color: colors.textDim,
                      letterSpacing: '0.1em',
                      textTransform: 'uppercase',
                      marginBottom: 8,
                    }}
                  >
                    Age
                  </div>
                  <input
                    type="number"
                    inputMode="numeric"
                    value={age}
                    onChange={(e) => setAge(e.target.value)}
                    placeholder="—"
                    style={{
                      width: '100%',
                      minWidth: 0,
                      background: colors.surface,
                      border: `1px solid ${colors.border}`,
                      color: colors.text,
                      padding: '14px 16px',
                      borderRadius: 12,
                      fontSize: 16,
                      fontVariantNumeric: 'tabular-nums',
                      fontFamily: 'inherit',
                      boxSizing: 'border-box',
                    }}
                  />
                </div>
                <div style={{ minWidth: 0 }}>
                  <div
                    style={{
                      fontSize: 11,
                      color: colors.textDim,
                      letterSpacing: '0.1em',
                      textTransform: 'uppercase',
                      marginBottom: 8,
                    }}
                  >
                    Units
                  </div>
                  <div style={{ display: 'flex', gap: 6 }}>
                    {['kg', 'lb'].map((u) => (
                      <button
                        key={u}
                        onClick={() => setUnits(u)}
                        style={{
                          flex: 1,
                          padding: '14px 0',
                          borderRadius: 12,
                          border: `1px solid ${
                            units === u ? colors.accent : colors.border
                          }`,
                          background:
                            units === u ? colors.accent + '20' : 'transparent',
                          color: units === u ? colors.accent : colors.text,
                          fontSize: 15,
                          cursor: 'pointer',
                          fontWeight: units === u ? 500 : 400,
                        }}
                      >
                        {u}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
              <div>
                <div
                  style={{
                    fontSize: 11,
                    color: colors.textDim,
                    letterSpacing: '0.1em',
                    textTransform: 'uppercase',
                    marginBottom: 8,
                  }}
                >
                  Gender
                </div>
                <div style={{ display: 'flex', gap: 8 }}>
                  {[
                    { id: 'male', label: 'Male' },
                    { id: 'female', label: 'Female' },
                    { id: 'other', label: 'Prefer not to say' },
                  ].map((g) => (
                    <button
                      key={g.id}
                      onClick={() => setGender(g.id)}
                      style={{
                        flex: 1,
                        padding: '14px 8px',
                        borderRadius: 12,
                        border: `1px solid ${
                          gender === g.id ? colors.accent : colors.border
                        }`,
                        background:
                          gender === g.id
                            ? colors.accent + '20'
                            : 'transparent',
                        color: gender === g.id ? colors.accent : colors.text,
                        fontSize: 13,
                        cursor: 'pointer',
                        fontWeight: gender === g.id ? 500 : 400,
                      }}
                    >
                      {g.label}
                    </button>
                  ))}
                </div>
                <div
                  style={{
                    fontSize: 11,
                    color: colors.textDim,
                    marginTop: 8,
                    lineHeight: 1.5,
                  }}
                >
                  Used to estimate strength baselines. Has no effect on the 75
                  Hard rules.
                </div>
              </div>
            </div>
          </>
        )}

        {step === 3 && (
          <>
            <h1
              style={{
                fontSize: 32,
                fontWeight: 300,
                letterSpacing: '-0.02em',
                marginBottom: 8,
                lineHeight: 1.1,
              }}
            >
              Your numbers
            </h1>
            <p
              style={{
                color: colors.textMuted,
                fontSize: 16,
                lineHeight: 1.5,
                marginBottom: 0,
              }}
            >
              Starting weight is logged as day 1. Goal weight tracks progress.
            </p>
            <div style={{ marginTop: 32 }}>
              <div style={{ marginBottom: 20 }}>
                <div
                  style={{
                    fontSize: 11,
                    color: colors.textDim,
                    letterSpacing: '0.1em',
                    textTransform: 'uppercase',
                    marginBottom: 8,
                  }}
                >
                  Starting weight
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                  {numInput(startWeight, setStartWeight, '0.0')}
                  <span
                    style={{
                      fontSize: 14,
                      color: colors.textMuted,
                      flexShrink: 0,
                    }}
                  >
                    {units}
                  </span>
                </div>
              </div>
              <div style={{ marginBottom: 20 }}>
                <div
                  style={{
                    fontSize: 11,
                    color: colors.textDim,
                    letterSpacing: '0.1em',
                    textTransform: 'uppercase',
                    marginBottom: 8,
                  }}
                >
                  Goal weight
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                  {numInput(goalWeight, setGoalWeight, '0.0')}
                  <span
                    style={{
                      fontSize: 14,
                      color: colors.textMuted,
                      flexShrink: 0,
                    }}
                  >
                    {units}
                  </span>
                </div>
              </div>
              {validStart && validGoal && (
                <div
                  style={{
                    background: colors.surface,
                    border: `1px solid ${colors.border}`,
                    borderRadius: 12,
                    padding: 16,
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                  }}
                >
                  <span style={{ fontSize: 13, color: colors.textMuted }}>
                    {weightDirection === 'lose'
                      ? 'Lose'
                      : weightDirection === 'gain'
                      ? 'Gain'
                      : 'Maintain'}
                  </span>
                  <span
                    style={{
                      fontSize: 16,
                      color: colors.accent,
                      fontVariantNumeric: 'tabular-nums',
                      fontWeight: 500,
                    }}
                  >
                    {weightDelta > 0 ? `${weightDelta} ${units}` : '—'}
                  </span>
                </div>
              )}
            </div>
          </>
        )}

        {step === 4 && (
          <>
            <h1
              style={{
                fontSize: 32,
                fontWeight: 300,
                letterSpacing: '-0.02em',
                marginBottom: 8,
                lineHeight: 1.1,
              }}
            >
              Strength level
            </h1>
            <p
              style={{
                color: colors.textMuted,
                fontSize: 16,
                lineHeight: 1.5,
                marginBottom: 0,
              }}
            >
              Sets your starting weights for indoor workouts. You can change
              later.
            </p>
            <div style={{ marginTop: 24 }}>
              {[
                {
                  id: 'manual',
                  title: 'I know my 1RMs',
                  desc: 'Enter bench, squat, deadlift, OHP, row',
                },
                {
                  id: 'estimate',
                  title: 'Estimate from level',
                  desc: 'Pick novice / intermediate / advanced',
                },
                {
                  id: 'skip',
                  title: 'Skip — start everything light',
                  desc: 'Defaults: 40kg bench, 12kg dumbbells',
                },
              ].map((opt) => (
                <button
                  key={opt.id}
                  onClick={() => setLevelMode(opt.id)}
                  style={{
                    width: '100%',
                    textAlign: 'left',
                    background:
                      levelMode === opt.id
                        ? colors.accent + '15'
                        : colors.surface,
                    border: `1px solid ${
                      levelMode === opt.id ? colors.accent : colors.border
                    }`,
                    color: colors.text,
                    padding: '16px 18px',
                    borderRadius: 12,
                    marginBottom: 10,
                    cursor: 'pointer',
                  }}
                >
                  <div
                    style={{
                      fontSize: 15,
                      fontWeight: 500,
                      marginBottom: 4,
                      color: levelMode === opt.id ? colors.accent : colors.text,
                    }}
                  >
                    {opt.title}
                  </div>
                  <div style={{ fontSize: 13, color: colors.textMuted }}>
                    {opt.desc}
                  </div>
                </button>
              ))}
            </div>

            {levelMode === 'manual' && (
              <div
                style={{
                  marginTop: 16,
                  background: colors.surface,
                  border: `1px solid ${colors.border}`,
                  borderRadius: 12,
                  padding: 18,
                }}
              >
                <div
                  style={{
                    fontSize: 11,
                    color: colors.textDim,
                    letterSpacing: '0.1em',
                    textTransform: 'uppercase',
                    marginBottom: 12,
                  }}
                >
                  1RM (or working max)
                </div>
                {[
                  ['Bench', bench, setBench],
                  ['Squat', squat, setSquat],
                  ['Deadlift', deadlift, setDeadlift],
                  ['OHP', ohp, setOhp],
                  ['Row', row, setRow],
                ].map(([label, val, setter], i, arr) => (
                  <div
                    key={label}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      padding: '10px 0',
                      borderBottom:
                        i < arr.length - 1
                          ? `1px solid ${colors.borderSubtle}`
                          : 'none',
                    }}
                  >
                    <span style={{ fontSize: 14, color: colors.text }}>
                      {label}
                    </span>
                    <div
                      style={{ display: 'flex', alignItems: 'center', gap: 8 }}
                    >
                      <input
                        type="number"
                        inputMode="decimal"
                        step="0.5"
                        value={val}
                        onChange={(e) => setter(e.target.value)}
                        placeholder="—"
                        style={{
                          width: 90,
                          background: colors.surfaceElevated,
                          border: `1px solid ${colors.border}`,
                          color: colors.text,
                          padding: '8px 10px',
                          borderRadius: 8,
                          fontSize: 14,
                          textAlign: 'right',
                          fontVariantNumeric: 'tabular-nums',
                          fontFamily: 'inherit',
                          boxSizing: 'border-box',
                        }}
                      />
                      <span style={{ fontSize: 12, color: colors.textMuted }}>
                        {units}
                      </span>
                    </div>
                  </div>
                ))}
                <div
                  style={{ fontSize: 11, color: colors.textDim, marginTop: 10 }}
                >
                  Enter at least 3 lifts. Skip what you don't know.
                </div>
              </div>
            )}

            {levelMode === 'estimate' && (
              <div style={{ marginTop: 16 }}>
                {!validStart && (
                  <div
                    style={{
                      background: colors.warning + '15',
                      border: `1px solid ${colors.warning}`,
                      borderRadius: 10,
                      padding: 14,
                      marginBottom: 12,
                      fontSize: 13,
                      color: colors.text,
                    }}
                  >
                    Go back to step 4 and enter starting weight first — needed
                    for estimates.
                  </div>
                )}
                {validStart && (
                  <div
                    style={{
                      fontSize: 11,
                      color: colors.textDim,
                      marginBottom: 10,
                      lineHeight: 1.5,
                    }}
                  >
                    Calibrated from {startW}
                    {units} bodyweight{validAge ? `, age ${ageNum}` : ''},{' '}
                    {gender === 'female'
                      ? 'female'
                      : gender === 'male'
                      ? 'male'
                      : 'default'}{' '}
                    ratios
                    {validAge && ageNum > 35
                      ? ` (× ${ageModifier(ageNum)} age modifier)`
                      : ''}
                    .
                  </div>
                )}
                {validStart &&
                  Object.entries(STRENGTH_LEVELS).map(([id, cfg]) => (
                    <button
                      key={id}
                      onClick={() => setFitnessLevel(id)}
                      style={{
                        width: '100%',
                        textAlign: 'left',
                        background:
                          fitnessLevel === id
                            ? colors.accent + '15'
                            : colors.surface,
                        border: `1px solid ${
                          fitnessLevel === id ? colors.accent : colors.border
                        }`,
                        color: colors.text,
                        padding: '14px 16px',
                        borderRadius: 12,
                        marginBottom: 8,
                        cursor: 'pointer',
                      }}
                    >
                      <div
                        style={{
                          display: 'flex',
                          justifyContent: 'space-between',
                          alignItems: 'center',
                          marginBottom: 4,
                        }}
                      >
                        <span
                          style={{
                            fontSize: 15,
                            fontWeight: 500,
                            color:
                              fitnessLevel === id ? colors.accent : colors.text,
                          }}
                        >
                          {cfg.label}
                        </span>
                        <span style={{ fontSize: 12, color: colors.textDim }}>
                          {cfg.desc}
                        </span>
                      </div>
                      {fitnessLevel === id && estimatedBaselines && (
                        <div
                          style={{
                            fontSize: 12,
                            color: colors.textMuted,
                            marginTop: 8,
                            display: 'flex',
                            flexWrap: 'wrap',
                            gap: 10,
                            fontVariantNumeric: 'tabular-nums',
                          }}
                        >
                          <span>Bench {estimatedBaselines.bench}</span>
                          <span>Squat {estimatedBaselines.squat}</span>
                          <span>DL {estimatedBaselines.deadlift}</span>
                          <span>OHP {estimatedBaselines.ohp}</span>
                          <span>Row {estimatedBaselines.row}</span>
                        </div>
                      )}
                    </button>
                  ))}
              </div>
            )}
          </>
        )}

        {step === 5 && (
          <>
            <h1
              style={{
                fontSize: 32,
                fontWeight: 300,
                letterSpacing: '-0.02em',
                marginBottom: 8,
                lineHeight: 1.1,
              }}
            >
              Ready{name ? `, ${name}` : ''}?
            </h1>
            <p
              style={{
                color: colors.textMuted,
                fontSize: 16,
                lineHeight: 1.5,
                marginBottom: 0,
              }}
            >
              Day 1 begins now.
            </p>
            <div
              style={{
                marginTop: 32,
                background: colors.surface,
                border: `1px solid ${colors.border}`,
                borderRadius: 16,
                padding: 20,
              }}
            >
              <div
                style={{
                  fontSize: 11,
                  color: colors.textDim,
                  letterSpacing: '0.1em',
                  textTransform: 'uppercase',
                  marginBottom: 12,
                }}
              >
                Setup
              </div>
              {name && (
                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    padding: '10px 0',
                    borderBottom: `1px solid ${colors.borderSubtle}`,
                  }}
                >
                  <span style={{ fontSize: 14, color: colors.textMuted }}>
                    Name
                  </span>
                  <span style={{ fontSize: 14, color: colors.text }}>
                    {name}
                  </span>
                </div>
              )}
              {validAge && (
                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    padding: '10px 0',
                    borderBottom: `1px solid ${colors.borderSubtle}`,
                  }}
                >
                  <span style={{ fontSize: 14, color: colors.textMuted }}>
                    Age
                  </span>
                  <span style={{ fontSize: 14, color: colors.text }}>
                    {ageNum}
                  </span>
                </div>
              )}
              {gender && (
                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    padding: '10px 0',
                    borderBottom: `1px solid ${colors.borderSubtle}`,
                  }}
                >
                  <span style={{ fontSize: 14, color: colors.textMuted }}>
                    Gender
                  </span>
                  <span style={{ fontSize: 14, color: colors.text }}>
                    {gender === 'male'
                      ? 'Male'
                      : gender === 'female'
                      ? 'Female'
                      : 'Prefer not to say'}
                  </span>
                </div>
              )}
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  padding: '10px 0',
                  borderBottom: `1px solid ${colors.borderSubtle}`,
                }}
              >
                <span style={{ fontSize: 14, color: colors.textMuted }}>
                  Units
                </span>
                <span style={{ fontSize: 14, color: colors.text }}>
                  {units}
                </span>
              </div>
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  padding: '10px 0',
                  borderBottom: `1px solid ${colors.borderSubtle}`,
                }}
              >
                <span style={{ fontSize: 14, color: colors.textMuted }}>
                  Starting weight
                </span>
                <span
                  style={{
                    fontSize: 14,
                    color: colors.text,
                    fontVariantNumeric: 'tabular-nums',
                  }}
                >
                  {startW} {units}
                </span>
              </div>
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  padding: '10px 0',
                  borderBottom: `1px solid ${colors.borderSubtle}`,
                }}
              >
                <span style={{ fontSize: 14, color: colors.textMuted }}>
                  Goal weight
                </span>
                <span
                  style={{
                    fontSize: 14,
                    color: colors.text,
                    fontVariantNumeric: 'tabular-nums',
                  }}
                >
                  {goalW} {units}
                </span>
              </div>
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  padding: '10px 0',
                }}
              >
                <span style={{ fontSize: 14, color: colors.textMuted }}>
                  Strength
                </span>
                <span style={{ fontSize: 14, color: colors.text }}>
                  {levelMode === 'manual'
                    ? 'Manual 1RMs'
                    : levelMode === 'estimate'
                    ? `Estimated (${STRENGTH_LEVELS[fitnessLevel]?.label})`
                    : 'Default starting weights'}
                </span>
              </div>
            </div>
            <div style={{ marginTop: 24, textAlign: 'center' }}>
              <div
                style={{
                  fontSize: 96,
                  fontWeight: 200,
                  color: colors.accent,
                  lineHeight: 1,
                  letterSpacing: '-0.04em',
                }}
              >
                75
              </div>
              <div
                style={{
                  color: colors.textMuted,
                  fontSize: 14,
                  marginTop: 8,
                  letterSpacing: '0.1em',
                  textTransform: 'uppercase',
                }}
              >
                Days
              </div>
            </div>
          </>
        )}
      </motion.div>

      <div style={{ display: 'flex', gap: 12, marginTop: 24 }}>
        {step > 0 && (
          <button
            onClick={back}
            style={{
              flex: 1,
              background: 'transparent',
              border: `1px solid ${colors.border}`,
              color: colors.textMuted,
              padding: '16px',
              borderRadius: 12,
              fontSize: 15,
              cursor: 'pointer',
            }}
          >
            Back
          </button>
        )}
        <button
          onClick={next}
          disabled={!canContinue}
          style={{
            flex: 2,
            background: canContinue ? colors.accent : colors.border,
            border: 'none',
            color: canContinue ? colors.bg : colors.textDim,
            padding: '16px',
            borderRadius: 12,
            fontSize: 15,
            fontWeight: 500,
            cursor: canContinue ? 'pointer' : 'not-allowed',
          }}
        >
          {step === totalSteps - 1 ? 'Start Day 1' : 'Continue'}
        </button>
      </div>
    </div>
  );
}

// ============================================================
// PART 14: OUTDOOR LOG
// ============================================================
function OutdoorLog({ initial, onLog, onCancel }) {
  const [activity, setActivity] = useState(initial?.activity || '');
  const [hours, setHours] = useState(
    initial ? Math.floor((initial.totalSeconds || 2700) / 3600) : 0
  );
  const [minutes, setMinutes] = useState(
    initial ? Math.floor(((initial.totalSeconds || 2700) % 3600) / 60) : 45
  );
  const [seconds, setSeconds] = useState(
    initial ? (initial.totalSeconds || 2700) % 60 : 0
  );
  const [distance, setDistance] = useState(initial?.distance_km || '');
  const [avgHr, setAvgHr] = useState(initial?.avgHr || '');
  const [calories, setCalories] = useState(initial?.calories || '');
  const [notes, setNotes] = useState(initial?.notes || '');

  const activities = ['Walk', 'Run', 'Hike', 'Cycle', 'Swim', 'Sport', 'Other'];
  const distanceTracked = ['Walk', 'Run', 'Hike', 'Cycle', 'Swim'].includes(
    activity
  );
  const totalSeconds = hours * 3600 + minutes * 60 + seconds;
  const distNum = parseFloat(distance);
  const validDistance = !isNaN(distNum) && distNum > 0;
  const avgSpeed =
    validDistance && totalSeconds > 0
      ? round1(distNum / (totalSeconds / 3600))
      : null;
  const hrNum = parseInt(avgHr);
  const calNum = parseInt(calories);

  const submit = () =>
    onLog({
      activity,
      totalSeconds,
      distance_km: validDistance ? round1(distNum) : null,
      avgSpeed_kmh: avgSpeed,
      avgHr: !isNaN(hrNum) && hrNum > 0 ? hrNum : null,
      calories: !isNaN(calNum) && calNum > 0 ? calNum : null,
      notes: notes.trim() || null,
      timestamp: new Date().toISOString(),
    });

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      style={{
        background: colors.bg,
        color: colors.text,
        minHeight: '100vh',
        maxWidth: 430,
        margin: '0 auto',
        padding: '60px 24px 24px',
        fontFamily: 'system-ui, -apple-system, sans-serif',
      }}
    >
      <button
        onClick={onCancel}
        style={{
          background: 'transparent',
          border: 'none',
          color: colors.textMuted,
          cursor: 'pointer',
          padding: 8,
          marginLeft: -8,
          marginBottom: 16,
        }}
      >
        <X size={24} />
      </button>
      <div style={{ marginBottom: 24 }}>
        <div
          style={{
            color: colors.textMuted,
            fontSize: 12,
            letterSpacing: '0.1em',
            textTransform: 'uppercase',
            marginBottom: 6,
          }}
        >
          Outdoor
        </div>
        <h1
          style={{
            fontSize: 28,
            fontWeight: 300,
            margin: 0,
            letterSpacing: '-0.02em',
          }}
        >
          Log activity
        </h1>
        <p
          style={{
            color: colors.textMuted,
            fontSize: 14,
            lineHeight: 1.6,
            marginTop: 8,
          }}
        >
          Any outdoor activity. Minimum 45 minutes. Distance optional.
        </p>
      </div>
      <div style={{ marginBottom: 20 }}>
        <div
          style={{
            fontSize: 11,
            color: colors.textDim,
            letterSpacing: '0.1em',
            textTransform: 'uppercase',
            marginBottom: 12,
          }}
        >
          Activity
        </div>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
          {activities.map((a) => (
            <button
              key={a}
              onClick={() => setActivity(a)}
              style={{
                padding: '12px 18px',
                borderRadius: 999,
                border: `1px solid ${
                  activity === a ? colors.accent : colors.border
                }`,
                background:
                  activity === a ? colors.accent + '20' : 'transparent',
                color: activity === a ? colors.accent : colors.text,
                fontSize: 14,
                cursor: 'pointer',
              }}
            >
              {a}
            </button>
          ))}
        </div>
      </div>
      <div
        style={{
          marginBottom: 16,
          background: colors.surface,
          border: `1px solid ${colors.border}`,
          borderRadius: 16,
          padding: 20,
        }}
      >
        <div
          style={{
            fontSize: 11,
            color: colors.textDim,
            letterSpacing: '0.08em',
            textTransform: 'uppercase',
            marginBottom: 12,
          }}
        >
          Total time
          <span style={{ color: colors.danger, marginLeft: 6 }}>*</span>
        </div>
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: '1fr 1fr 1fr',
            gap: 8,
          }}
        >
          <ScrollPicker label="hr" max={23} value={hours} onChange={setHours} />
          <ScrollPicker
            label="min"
            max={59}
            value={minutes}
            onChange={setMinutes}
          />
          <ScrollPicker
            label="sec"
            max={59}
            value={seconds}
            onChange={setSeconds}
          />
        </div>
        {totalSeconds < 2700 && totalSeconds > 0 && (
          <div
            style={{
              marginTop: 12,
              fontSize: 12,
              color: colors.danger,
              display: 'flex',
              alignItems: 'center',
              gap: 6,
            }}
          >
            <AlertCircle size={14} />
            <span>Below 45 min — does not count</span>
          </div>
        )}
      </div>
      {distanceTracked && (
        <div
          style={{
            marginBottom: 16,
            background: colors.surface,
            border: `1px solid ${colors.border}`,
            borderRadius: 16,
            padding: 20,
          }}
        >
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              marginBottom: 12,
            }}
          >
            <div
              style={{
                fontSize: 11,
                color: colors.textDim,
                letterSpacing: '0.08em',
                textTransform: 'uppercase',
              }}
            >
              Distance
            </div>
            <span style={{ fontSize: 11, color: colors.textDim }}>
              optional
            </span>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <input
              type="number"
              inputMode="decimal"
              step="0.1"
              value={distance}
              onChange={(e) => setDistance(e.target.value)}
              placeholder="0.0"
              style={{
                flex: 1,
                background: colors.surfaceElevated,
                border: `1px solid ${colors.border}`,
                color: colors.text,
                padding: '14px 16px',
                borderRadius: 10,
                fontSize: 18,
                fontVariantNumeric: 'tabular-nums',
                fontFamily: 'inherit',
                boxSizing: 'border-box',
              }}
            />
            <span style={{ fontSize: 14, color: colors.textMuted }}>km</span>
          </div>
          {avgSpeed !== null && (
            <div
              style={{
                marginTop: 12,
                fontSize: 12,
                color: colors.textMuted,
                display: 'flex',
                justifyContent: 'space-between',
              }}
            >
              <span>Avg speed</span>
              <span
                style={{
                  color: colors.text,
                  fontVariantNumeric: 'tabular-nums',
                }}
              >
                {avgSpeed} km/h
              </span>
            </div>
          )}
        </div>
      )}
      <div
        style={{
          marginBottom: 16,
          background: colors.surface,
          border: `1px solid ${colors.border}`,
          borderRadius: 16,
          padding: 20,
        }}
      >
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            marginBottom: 12,
          }}
        >
          <div
            style={{
              fontSize: 11,
              color: colors.textDim,
              letterSpacing: '0.08em',
              textTransform: 'uppercase',
            }}
          >
            Effort
          </div>
          <span style={{ fontSize: 11, color: colors.textDim }}>optional</span>
        </div>
        <div
          style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}
        >
          <div style={{ minWidth: 0 }}>
            <div
              style={{
                fontSize: 10,
                color: colors.textDim,
                marginBottom: 6,
                display: 'flex',
                alignItems: 'center',
                gap: 4,
              }}
            >
              <Heart size={11} color={colors.danger} />
              AVG HR
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              <input
                type="number"
                inputMode="numeric"
                value={avgHr}
                onChange={(e) => setAvgHr(e.target.value)}
                placeholder="—"
                style={{
                  flex: 1,
                  minWidth: 0,
                  width: '100%',
                  background: colors.surfaceElevated,
                  border: `1px solid ${colors.border}`,
                  color: colors.text,
                  padding: '12px 10px',
                  borderRadius: 10,
                  fontSize: 16,
                  fontVariantNumeric: 'tabular-nums',
                  fontFamily: 'inherit',
                  boxSizing: 'border-box',
                }}
              />
              <span
                style={{ fontSize: 12, color: colors.textMuted, flexShrink: 0 }}
              >
                bpm
              </span>
            </div>
          </div>
          <div style={{ minWidth: 0 }}>
            <div
              style={{
                fontSize: 10,
                color: colors.textDim,
                marginBottom: 6,
                display: 'flex',
                alignItems: 'center',
                gap: 4,
              }}
            >
              <Flame size={11} color={colors.warning} />
              CALORIES
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              <input
                type="number"
                inputMode="numeric"
                value={calories}
                onChange={(e) => setCalories(e.target.value)}
                placeholder="—"
                style={{
                  flex: 1,
                  minWidth: 0,
                  width: '100%',
                  background: colors.surfaceElevated,
                  border: `1px solid ${colors.border}`,
                  color: colors.text,
                  padding: '12px 10px',
                  borderRadius: 10,
                  fontSize: 16,
                  fontVariantNumeric: 'tabular-nums',
                  fontFamily: 'inherit',
                  boxSizing: 'border-box',
                }}
              />
              <span
                style={{ fontSize: 12, color: colors.textMuted, flexShrink: 0 }}
              >
                kcal
              </span>
            </div>
          </div>
        </div>
      </div>
      <div style={{ marginBottom: 24 }}>
        <div
          style={{
            fontSize: 11,
            color: colors.textDim,
            letterSpacing: '0.1em',
            textTransform: 'uppercase',
            marginBottom: 8,
          }}
        >
          Notes (optional)
        </div>
        <textarea
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          rows={2}
          placeholder="Route, weather, how it felt..."
          style={{
            width: '100%',
            background: colors.surface,
            border: `1px solid ${colors.border}`,
            color: colors.text,
            padding: 14,
            borderRadius: 12,
            fontSize: 14,
            fontFamily: 'inherit',
            resize: 'none',
            boxSizing: 'border-box',
          }}
        />
      </div>
      <button
        onClick={submit}
        disabled={!activity || totalSeconds < 2700}
        style={{
          width: '100%',
          background:
            !activity || totalSeconds < 2700 ? colors.border : colors.accent,
          border: 'none',
          color: !activity || totalSeconds < 2700 ? colors.textDim : colors.bg,
          padding: '20px',
          fontSize: 16,
          fontWeight: 500,
          borderRadius: 14,
          cursor: !activity || totalSeconds < 2700 ? 'not-allowed' : 'pointer',
        }}
      >
        Log workout
      </button>
    </motion.div>
  );
}

function ScrollPicker({ label, max, value, onChange }) {
  const containerRef = useRef(null);
  const ITEM_HEIGHT = 36;
  const items = Array.from({ length: max + 1 }, (_, i) => i);
  const settling = useRef(null);
  const isUserScrolling = useRef(false);

  useEffect(() => {
    const el = containerRef.current;
    if (!el || isUserScrolling.current) return;
    const target = value * ITEM_HEIGHT;
    if (Math.abs(el.scrollTop - target) > 1) el.scrollTop = target;
  }, [value]);

  useEffect(() => {
    const el = containerRef.current;
    if (el) el.scrollTop = value * ITEM_HEIGHT;
  }, []);

  const handleScroll = () => {
    isUserScrolling.current = true;
    const el = containerRef.current;
    if (!el) return;
    if (settling.current) clearTimeout(settling.current);
    settling.current = setTimeout(() => {
      const idx = Math.round(el.scrollTop / ITEM_HEIGHT);
      const clamped = Math.max(0, Math.min(max, idx));
      el.scrollTo({ top: clamped * ITEM_HEIGHT, behavior: 'smooth' });
      if (clamped !== value) onChange(clamped);
      isUserScrolling.current = false;
    }, 120);
  };

  const tapItem = (i) => {
    const el = containerRef.current;
    if (!el) return;
    if (settling.current) clearTimeout(settling.current);
    isUserScrolling.current = false;
    el.scrollTo({ top: i * ITEM_HEIGHT, behavior: 'smooth' });
    if (i !== value) onChange(i);
  };

  return (
    <div
      style={{
        background: colors.surfaceElevated,
        border: `1px solid ${colors.borderSubtle}`,
        borderRadius: 10,
        overflow: 'hidden',
        position: 'relative',
      }}
    >
      <div
        style={{
          fontSize: 10,
          color: colors.textDim,
          padding: '6px 0 4px',
          textAlign: 'center',
        }}
      >
        {label.toUpperCase()}
      </div>
      <div style={{ position: 'relative', height: ITEM_HEIGHT * 3 }}>
        <div
          style={{
            position: 'absolute',
            top: ITEM_HEIGHT,
            left: 0,
            right: 0,
            height: ITEM_HEIGHT,
            borderTop: `1px solid ${colors.accent}40`,
            borderBottom: `1px solid ${colors.accent}40`,
            pointerEvents: 'none',
            zIndex: 2,
          }}
        />
        <div
          style={{
            position: 'absolute',
            top: 0,
            left: 0,
            right: 0,
            height: ITEM_HEIGHT,
            background: `linear-gradient(to bottom, ${colors.surfaceElevated}, transparent)`,
            pointerEvents: 'none',
            zIndex: 3,
          }}
        />
        <div
          style={{
            position: 'absolute',
            bottom: 0,
            left: 0,
            right: 0,
            height: ITEM_HEIGHT,
            background: `linear-gradient(to top, ${colors.surfaceElevated}, transparent)`,
            pointerEvents: 'none',
            zIndex: 3,
          }}
        />
        <div
          ref={containerRef}
          onScroll={handleScroll}
          className="hide-scrollbar"
          style={{
            height: '100%',
            overflowY: 'auto',
            scrollSnapType: 'y mandatory',
            scrollbarWidth: 'none',
            WebkitOverflowScrolling: 'touch',
            paddingTop: ITEM_HEIGHT,
            paddingBottom: ITEM_HEIGHT,
            boxSizing: 'border-box',
          }}
        >
          <style>{`.hide-scrollbar::-webkit-scrollbar { display: none; }`}</style>
          {items.map((i) => (
            <div
              key={i}
              onClick={() => tapItem(i)}
              style={{
                height: ITEM_HEIGHT,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontSize: 18,
                fontWeight: i === value ? 500 : 300,
                color: i === value ? colors.text : colors.textDim,
                fontVariantNumeric: 'tabular-nums',
                scrollSnapAlign: 'center',
                transition: 'color 150ms, font-weight 150ms',
                cursor: 'pointer',
              }}
            >
              {String(i).padStart(2, '0')}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

// ============================================================
// PART 15: CAMERA CAPTURE
// ============================================================
function CameraCapture({ angle, onCapture, onCancel, onSkip }) {
  const videoRef = useRef(null);
  const fileInputRef = useRef(null);
  const [stream, setStream] = useState(null);
  const [error, setError] = useState(null);
  const [skipReason, setSkipReason] = useState(null);

  useEffect(() => {
    let active = true;
    let activeStream = null;
    navigator.mediaDevices
      .getUserMedia({ video: { facingMode: 'user' }, audio: false })
      .then((s) => {
        if (!active) {
          s.getTracks().forEach((t) => t.stop());
          return;
        }
        activeStream = s;
        setStream(s);
        if (videoRef.current) videoRef.current.srcObject = s;
      })
      .catch((e) => setError(e.message));
    return () => {
      active = false;
      if (activeStream) activeStream.getTracks().forEach((t) => t.stop());
    };
  }, []);

  const capture = () => {
    if (!videoRef.current) return;
    const canvas = document.createElement('canvas');
    canvas.width = videoRef.current.videoWidth;
    canvas.height = videoRef.current.videoHeight;
    canvas.getContext('2d').drawImage(videoRef.current, 0, 0);
    const dataUrl = canvas.toDataURL('image/jpeg', 0.7);
    if (stream) stream.getTracks().forEach((t) => t.stop());
    onCapture(dataUrl);
  };

  const handleUpload = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      // Re-encode through canvas to compress and normalise to JPEG
      const img = new window.Image();
      img.onload = () => {
        const maxDim = 1600;
        const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
        const w = Math.round(img.width * scale);
        const h = Math.round(img.height * scale);
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        canvas.getContext('2d').drawImage(img, 0, 0, w, h);
        const dataUrl = canvas.toDataURL('image/jpeg', 0.7);
        if (stream) stream.getTracks().forEach((t) => t.stop());
        onCapture(dataUrl);
      };
      img.onerror = () => alert('Could not read image file');
      img.src = ev.target.result;
    };
    reader.readAsDataURL(file);
  };

  if (skipReason) {
    return (
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        style={{
          background: colors.bg,
          color: colors.text,
          minHeight: '100vh',
          maxWidth: 430,
          margin: '0 auto',
          padding: '60px 24px 24px',
          fontFamily: 'system-ui, -apple-system, sans-serif',
        }}
      >
        <button
          onClick={() => setSkipReason(null)}
          style={{
            background: 'transparent',
            border: 'none',
            color: colors.textMuted,
            cursor: 'pointer',
            padding: 8,
            marginLeft: -8,
            marginBottom: 16,
          }}
        >
          <ChevronLeft size={24} />
        </button>
        <div style={{ marginBottom: 32 }}>
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 10,
              color: colors.warning,
              marginBottom: 12,
            }}
          >
            <FileWarning size={20} />
            <span
              style={{
                fontSize: 12,
                letterSpacing: '0.1em',
                textTransform: 'uppercase',
                fontWeight: 500,
              }}
            >
              Mark for review
            </span>
          </div>
          <h1
            style={{
              fontSize: 26,
              fontWeight: 300,
              margin: 0,
              letterSpacing: '-0.02em',
            }}
          >
            Why skip?
          </h1>
        </div>
        {[
          'Camera permission denied',
          'Camera unavailable',
          'Will photograph later',
          'Other',
        ].map((r) => (
          <button
            key={r}
            onClick={() => onSkip(r)}
            style={{
              width: '100%',
              background: colors.surface,
              border: `1px solid ${colors.border}`,
              color: colors.text,
              padding: '16px 18px',
              borderRadius: 12,
              fontSize: 14,
              cursor: 'pointer',
              marginBottom: 8,
              textAlign: 'left',
            }}
          >
            {r}
          </button>
        ))}
      </motion.div>
    );
  }

  if (error) {
    return (
      <div
        style={{
          background: colors.bg,
          color: colors.text,
          minHeight: '100vh',
          maxWidth: 430,
          margin: '0 auto',
          padding: '80px 24px 24px',
          fontFamily: 'system-ui, -apple-system, sans-serif',
          display: 'flex',
          flexDirection: 'column',
        }}
      >
        <input
          ref={fileInputRef}
          type="file"
          accept="image/*"
          onChange={handleUpload}
          style={{ display: 'none' }}
        />
        <div
          style={{
            flex: 1,
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'center',
            textAlign: 'center',
          }}
        >
          <AlertCircle
            size={48}
            color={colors.warning}
            style={{ margin: '0 auto 16px' }}
          />
          <div style={{ fontSize: 18, fontWeight: 500, marginBottom: 8 }}>
            Camera unavailable
          </div>
          <div
            style={{
              fontSize: 14,
              color: colors.textMuted,
              lineHeight: 1.6,
              marginBottom: 24,
            }}
          >
            Allow camera access in browser settings, or upload a photo from your
            device.
          </div>
          <button
            onClick={() => fileInputRef.current?.click()}
            style={{
              background: colors.accent,
              border: 'none',
              color: colors.bg,
              padding: '16px',
              fontSize: 15,
              fontWeight: 500,
              borderRadius: 14,
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 8,
              margin: '0 auto',
              minWidth: 200,
            }}
          >
            <Upload size={16} />
            Upload photo
          </button>
        </div>
        <div style={{ display: 'flex', gap: 10 }}>
          <button
            onClick={onCancel}
            style={{
              flex: 1,
              background: 'transparent',
              border: `1px solid ${colors.border}`,
              color: colors.text,
              padding: '18px',
              fontSize: 15,
              borderRadius: 14,
              cursor: 'pointer',
            }}
          >
            Back
          </button>
          <button
            onClick={() => onSkip('Camera unavailable')}
            style={{
              flex: 1,
              background: colors.warning,
              border: 'none',
              color: colors.bg,
              padding: '18px',
              fontSize: 15,
              fontWeight: 500,
              borderRadius: 14,
              cursor: 'pointer',
            }}
          >
            Mark for review
          </button>
        </div>
      </div>
    );
  }

  return (
    <div
      style={{
        background: '#000',
        color: colors.text,
        minHeight: '100vh',
        maxWidth: 430,
        margin: '0 auto',
        position: 'relative',
        fontFamily: 'system-ui, -apple-system, sans-serif',
        overflow: 'hidden',
      }}
    >
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        onChange={handleUpload}
        style={{ display: 'none' }}
      />
      <video
        ref={videoRef}
        autoPlay
        playsInline
        style={{ width: '100%', height: '100vh', objectFit: 'cover' }}
      />
      <svg
        viewBox="0 0 100 200"
        style={{
          position: 'absolute',
          top: 0,
          left: 0,
          width: '100%',
          height: '100vh',
          pointerEvents: 'none',
          opacity: 0.4,
        }}
        preserveAspectRatio="xMidYMid meet"
      >
        {angle === 'front' ? (
          <g stroke="white" strokeWidth="0.4" fill="none">
            <ellipse cx="50" cy="35" rx="9" ry="11" />
            <line x1="50" y1="46" x2="50" y2="55" />
            <path d="M 30 55 L 70 55 L 75 110 L 60 110 L 55 80 L 45 80 L 40 110 L 25 110 Z" />
            <line x1="35" y1="60" x2="22" y2="95" />
            <line x1="65" y1="60" x2="78" y2="95" />
            <line x1="22" y1="95" x2="20" y2="115" />
            <line x1="78" y1="95" x2="80" y2="115" />
            <line x1="42" y1="110" x2="38" y2="170" />
            <line x1="58" y1="110" x2="62" y2="170" />
          </g>
        ) : (
          <g stroke="white" strokeWidth="0.4" fill="none">
            <ellipse cx="50" cy="35" rx="7" ry="11" />
            <line x1="50" y1="46" x2="50" y2="55" />
            <path d="M 42 55 L 58 55 L 60 110 L 40 110 Z" />
            <line x1="50" y1="60" x2="35" y2="95" />
            <line x1="35" y1="95" x2="35" y2="115" />
            <line x1="50" y1="110" x2="45" y2="170" />
          </g>
        )}
      </svg>
      <div
        style={{
          position: 'absolute',
          top: 0,
          left: 0,
          right: 0,
          padding: '60px 24px 24px',
          background:
            'linear-gradient(to bottom, rgba(0,0,0,0.7), transparent)',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'flex-start',
        }}
      >
        <button
          onClick={onCancel}
          style={{
            background: 'rgba(0,0,0,0.4)',
            border: 'none',
            color: '#fff',
            padding: 10,
            borderRadius: 999,
            cursor: 'pointer',
          }}
        >
          <X size={20} />
        </button>
        <button
          onClick={() => setSkipReason('open')}
          style={{
            background: 'rgba(0,0,0,0.4)',
            border: 'none',
            color: '#fff',
            padding: '8px 14px',
            borderRadius: 999,
            fontSize: 12,
            cursor: 'pointer',
          }}
        >
          Mark for review
        </button>
      </div>
      <div
        style={{
          position: 'absolute',
          top: 100,
          left: 0,
          right: 0,
          textAlign: 'center',
          padding: '0 24px',
          pointerEvents: 'none',
        }}
      >
        <div
          style={{
            color: '#fff',
            fontSize: 13,
            letterSpacing: '0.15em',
            textTransform: 'uppercase',
            opacity: 0.85,
            marginBottom: 6,
          }}
        >
          {angle === 'front' ? 'Front view' : 'Side view'}
        </div>
        <div style={{ color: '#fff', fontSize: 13, opacity: 0.6 }}>
          Align body to outline
        </div>
      </div>
      <div
        style={{
          position: 'absolute',
          bottom: 0,
          left: 0,
          right: 0,
          padding: '32px 24px 48px',
          background: 'linear-gradient(to top, rgba(0,0,0,0.7), transparent)',
          display: 'flex',
          justifyContent: 'center',
          alignItems: 'center',
          gap: 24,
        }}
      >
        <div style={{ flex: 1 }}>
          <button
            onClick={() => fileInputRef.current?.click()}
            style={{
              background: 'rgba(255,255,255,0.15)',
              border: '1px solid rgba(255,255,255,0.25)',
              color: '#fff',
              padding: '10px 14px',
              borderRadius: 999,
              fontSize: 12,
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              gap: 6,
            }}
          >
            <Upload size={14} />
            Upload
          </button>
        </div>
        <button
          onClick={capture}
          style={{
            width: 72,
            height: 72,
            borderRadius: 36,
            background: '#fff',
            border: '4px solid rgba(255,255,255,0.3)',
            cursor: 'pointer',
            flexShrink: 0,
          }}
        />
        <div
          style={{
            flex: 1,
            textAlign: 'right',
            color: '#fff',
            fontSize: 11,
            opacity: 0.7,
          }}
        >
          {angle === 'front' ? 'Front view' : 'Side view'}
        </div>
      </div>
    </div>
  );
}

// ============================================================
// PART 15B: PHOTO REVIEW
// ============================================================
function PhotoReview({ angle, image, onConfirm, onRetake, onCancel }) {
  return (
    <div
      style={{
        background: '#000',
        color: colors.text,
        minHeight: '100vh',
        maxWidth: 430,
        margin: '0 auto',
        position: 'relative',
        fontFamily: 'system-ui, -apple-system, sans-serif',
        display: 'flex',
        flexDirection: 'column',
      }}
    >
      <div
        style={{
          padding: '60px 24px 16px',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
        }}
      >
        <button
          onClick={onCancel}
          style={{
            background: 'rgba(0,0,0,0.4)',
            border: 'none',
            color: '#fff',
            padding: 10,
            borderRadius: 999,
            cursor: 'pointer',
          }}
        >
          <X size={20} />
        </button>
        <div
          style={{
            color: '#fff',
            fontSize: 12,
            letterSpacing: '0.1em',
            textTransform: 'uppercase',
          }}
        >
          Review {angle}
        </div>
        <div style={{ width: 40 }} />
      </div>
      <div
        style={{
          flex: 1,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          padding: '0 16px',
        }}
      >
        <img
          src={image}
          alt={angle}
          style={{
            maxWidth: '100%',
            maxHeight: '70vh',
            borderRadius: 12,
            objectFit: 'contain',
          }}
        />
      </div>
      <div
        style={{
          padding: '24px 24px 48px',
          display: 'grid',
          gridTemplateColumns: '1fr 2fr',
          gap: 12,
        }}
      >
        <button
          onClick={onRetake}
          style={{
            background: 'rgba(255,255,255,0.1)',
            border: '1px solid rgba(255,255,255,0.2)',
            color: '#fff',
            padding: '18px',
            borderRadius: 14,
            fontSize: 15,
            cursor: 'pointer',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: 6,
          }}
        >
          <RefreshCw size={16} />
          Retake
        </button>
        <button
          onClick={onConfirm}
          style={{
            background: colors.accent,
            border: 'none',
            color: colors.bg,
            padding: '18px',
            borderRadius: 14,
            fontSize: 15,
            fontWeight: 500,
            cursor: 'pointer',
          }}
        >
          Use this photo
        </button>
      </div>
    </div>
  );
}

// ============================================================
// PART 16: FAIL DIALOG
// ============================================================
function FailDialog({ currentDay, onConfirm, onCancel }) {
  const [reason, setReason] = useState('');
  const reasons = [
    'Missed workout',
    'Water short',
    'Reading short',
    'Diet broken',
    'Photo missed',
    'Other',
  ];
  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      style={{
        background: colors.bg,
        color: colors.text,
        minHeight: '100vh',
        maxWidth: 430,
        margin: '0 auto',
        padding: '60px 24px 24px',
        fontFamily: 'system-ui, -apple-system, sans-serif',
      }}
    >
      <button
        onClick={onCancel}
        style={{
          background: 'transparent',
          border: 'none',
          color: colors.textMuted,
          cursor: 'pointer',
          padding: 8,
          marginLeft: -8,
          marginBottom: 24,
        }}
      >
        <X size={24} />
      </button>
      <div style={{ marginBottom: 32 }}>
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 10,
            color: colors.danger,
            marginBottom: 12,
          }}
        >
          <AlertCircle size={20} />
          <span
            style={{
              fontSize: 12,
              letterSpacing: '0.1em',
              textTransform: 'uppercase',
              fontWeight: 500,
            }}
          >
            Restart
          </span>
        </div>
        <h1
          style={{
            fontSize: 28,
            fontWeight: 300,
            margin: 0,
            letterSpacing: '-0.02em',
          }}
        >
          Day {currentDay} → Day 1
        </h1>
        <p
          style={{
            color: colors.textMuted,
            fontSize: 14,
            lineHeight: 1.7,
            marginTop: 12,
          }}
        >
          Confirming resets to Day 1.
        </p>
      </div>
      <div style={{ marginBottom: 32 }}>
        <div
          style={{
            fontSize: 11,
            color: colors.textDim,
            letterSpacing: '0.1em',
            textTransform: 'uppercase',
            marginBottom: 12,
          }}
        >
          Reason
        </div>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
          {reasons.map((r) => (
            <button
              key={r}
              onClick={() => setReason(r)}
              style={{
                padding: '10px 16px',
                borderRadius: 999,
                border: `1px solid ${
                  reason === r ? colors.danger : colors.border
                }`,
                background: reason === r ? colors.danger + '20' : 'transparent',
                color: reason === r ? colors.danger : colors.text,
                fontSize: 13,
                cursor: 'pointer',
              }}
            >
              {r}
            </button>
          ))}
        </div>
      </div>
      <div style={{ display: 'flex', gap: 12 }}>
        <button
          onClick={onCancel}
          style={{
            flex: 1,
            background: 'transparent',
            border: `1px solid ${colors.border}`,
            color: colors.text,
            padding: '18px',
            borderRadius: 14,
            fontSize: 15,
            cursor: 'pointer',
          }}
        >
          Cancel
        </button>
        <button
          onClick={() => onConfirm(reason || 'Other')}
          disabled={!reason}
          style={{
            flex: 2,
            background: !reason ? colors.border : colors.danger,
            border: 'none',
            color: !reason ? colors.textDim : '#fff',
            padding: '18px',
            borderRadius: 14,
            fontSize: 15,
            fontWeight: 500,
            cursor: !reason ? 'not-allowed' : 'pointer',
          }}
        >
          Restart from Day 1
        </button>
      </div>
    </motion.div>
  );
}

// ============================================================
// PART 17: WEIGHT / STEPS / BOOK / BASELINE ENTRY
// ============================================================
function WeightEntry({ currentWeight, lastWeight, units, onSave, onCancel }) {
  const initial =
    currentWeight !== null
      ? currentWeight
      : lastWeight !== null
      ? lastWeight
      : 80;
  const [value, setValue] = useState(round1(initial));
  const delta =
    lastWeight !== null && lastWeight !== undefined
      ? round1(value - lastWeight)
      : 0;
  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      style={{
        background: colors.bg,
        color: colors.text,
        minHeight: '100vh',
        maxWidth: 430,
        margin: '0 auto',
        padding: '60px 24px 24px',
        fontFamily: 'system-ui, -apple-system, sans-serif',
      }}
    >
      <button
        onClick={onCancel}
        style={{
          background: 'transparent',
          border: 'none',
          color: colors.textMuted,
          cursor: 'pointer',
          padding: 8,
          marginLeft: -8,
          marginBottom: 16,
        }}
      >
        <X size={24} />
      </button>
      <div style={{ marginBottom: 32 }}>
        <div
          style={{
            color: colors.textMuted,
            fontSize: 12,
            letterSpacing: '0.1em',
            textTransform: 'uppercase',
            marginBottom: 6,
          }}
        >
          Daily weigh-in
        </div>
        <h1
          style={{
            fontSize: 28,
            fontWeight: 300,
            margin: 0,
            letterSpacing: '-0.02em',
          }}
        >
          Today's weight
        </h1>
        {lastWeight !== null && lastWeight !== undefined && (
          <p style={{ color: colors.textMuted, fontSize: 14, marginTop: 8 }}>
            Last: {round1(lastWeight)} {units}
          </p>
        )}
      </div>
      <div
        style={{
          background: colors.surface,
          border: `1px solid ${colors.border}`,
          borderRadius: 16,
          padding: 32,
          marginBottom: 16,
        }}
      >
        <EditableStepper
          value={value}
          setValue={setValue}
          step={0.1}
          suffix={units}
          quickAdds={[-1, -0.1, 0.1, 1]}
        />
        {delta !== 0 && lastWeight !== null && lastWeight !== undefined && (
          <div
            style={{
              marginTop: 20,
              textAlign: 'center',
              fontSize: 13,
              color: colors.textMuted,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 6,
            }}
          >
            {delta > 0 ? (
              <ArrowUp size={14} color={colors.warning} />
            ) : (
              <ArrowDown size={14} color={colors.success} />
            )}
            <span>
              {Math.abs(delta).toFixed(1)} {units} from last entry
            </span>
          </div>
        )}
      </div>
      <button
        onClick={() => onSave(round1(value))}
        style={{
          width: '100%',
          background: colors.accent,
          border: 'none',
          color: colors.bg,
          padding: '20px',
          fontSize: 16,
          fontWeight: 500,
          borderRadius: 14,
          cursor: 'pointer',
        }}
      >
        Save weigh-in
      </button>
    </motion.div>
  );
}

function StepsEntry({ initial, onSave, onCancel }) {
  const [value, setValue] = useState(initial || 0);
  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      style={{
        background: colors.bg,
        color: colors.text,
        minHeight: '100vh',
        maxWidth: 430,
        margin: '0 auto',
        padding: '60px 24px 24px',
        fontFamily: 'system-ui, -apple-system, sans-serif',
      }}
    >
      <button
        onClick={onCancel}
        style={{
          background: 'transparent',
          border: 'none',
          color: colors.textMuted,
          cursor: 'pointer',
          padding: 8,
          marginLeft: -8,
          marginBottom: 16,
        }}
      >
        <X size={24} />
      </button>
      <div style={{ marginBottom: 32 }}>
        <div
          style={{
            color: colors.textMuted,
            fontSize: 12,
            letterSpacing: '0.1em',
            textTransform: 'uppercase',
            marginBottom: 6,
          }}
        >
          Daily steps
        </div>
        <h1
          style={{
            fontSize: 28,
            fontWeight: 300,
            margin: 0,
            letterSpacing: '-0.02em',
          }}
        >
          Total steps
        </h1>
      </div>
      <div
        style={{
          background: colors.surface,
          border: `1px solid ${colors.border}`,
          borderRadius: 16,
          padding: 32,
          marginBottom: 16,
        }}
      >
        <input
          type="number"
          inputMode="numeric"
          value={value}
          onChange={(e) => setValue(parseInt(e.target.value) || 0)}
          style={{
            width: '100%',
            background: 'transparent',
            border: 'none',
            color: colors.text,
            fontSize: 44,
            fontWeight: 300,
            fontVariantNumeric: 'tabular-nums',
            textAlign: 'center',
            fontFamily: 'inherit',
            boxSizing: 'border-box',
          }}
        />
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(4, 1fr)',
            gap: 8,
            marginTop: 16,
          }}
        >
          {[1000, 5000, 10000, 15000].map((n) => (
            <button
              key={n}
              onClick={() => setValue(value + n)}
              style={{
                padding: '10px',
                background: colors.surfaceElevated,
                border: `1px solid ${colors.border}`,
                color: colors.text,
                borderRadius: 8,
                fontSize: 12,
                cursor: 'pointer',
              }}
            >
              +{n.toLocaleString()}
            </button>
          ))}
        </div>
      </div>
      <button
        onClick={() => onSave(value)}
        style={{
          width: '100%',
          background: colors.accent,
          border: 'none',
          color: colors.bg,
          padding: '20px',
          fontSize: 16,
          fontWeight: 500,
          borderRadius: 14,
          cursor: 'pointer',
        }}
      >
        Save steps
      </button>
    </motion.div>
  );
}

function BookEntry({ onSave, onCancel }) {
  const [title, setTitle] = useState('');
  const [author, setAuthor] = useState('');
  const [totalPages, setTotalPages] = useState(0);
  const [currentPage, setCurrentPage] = useState(0);
  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      style={{
        background: colors.bg,
        color: colors.text,
        minHeight: '100vh',
        maxWidth: 430,
        margin: '0 auto',
        padding: '60px 24px 24px',
        fontFamily: 'system-ui, -apple-system, sans-serif',
      }}
    >
      <button
        onClick={onCancel}
        style={{
          background: 'transparent',
          border: 'none',
          color: colors.textMuted,
          cursor: 'pointer',
          padding: 8,
          marginLeft: -8,
          marginBottom: 16,
        }}
      >
        <X size={24} />
      </button>
      <div style={{ marginBottom: 32 }}>
        <div
          style={{
            color: colors.textMuted,
            fontSize: 12,
            letterSpacing: '0.1em',
            textTransform: 'uppercase',
            marginBottom: 6,
          }}
        >
          Reading
        </div>
        <h1
          style={{
            fontSize: 28,
            fontWeight: 300,
            margin: 0,
            letterSpacing: '-0.02em',
          }}
        >
          Add book
        </h1>
      </div>
      <Field
        label="Title"
        value={title}
        onChange={setTitle}
        placeholder="Atomic Habits"
      />
      <Field
        label="Author"
        value={author}
        onChange={setAuthor}
        placeholder="James Clear"
      />
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: '1fr 1fr',
          gap: 12,
          marginBottom: 24,
        }}
      >
        <NumberField
          label="Total pages"
          value={totalPages}
          setValue={setTotalPages}
        />
        <NumberField
          label="Starting page"
          value={currentPage}
          setValue={setCurrentPage}
        />
      </div>
      <button
        onClick={() => onSave({ title, author, totalPages, currentPage })}
        disabled={!title}
        style={{
          width: '100%',
          background: !title ? colors.border : colors.accent,
          border: 'none',
          color: !title ? colors.textDim : colors.bg,
          padding: '20px',
          fontSize: 16,
          fontWeight: 500,
          borderRadius: 14,
          cursor: !title ? 'not-allowed' : 'pointer',
        }}
      >
        Set as current book
      </button>
    </motion.div>
  );
}

function Field({ label, value, onChange, placeholder, type = 'text' }) {
  return (
    <div style={{ marginBottom: 16 }}>
      <div
        style={{
          fontSize: 11,
          color: colors.textDim,
          letterSpacing: '0.1em',
          textTransform: 'uppercase',
          marginBottom: 8,
        }}
      >
        {label}
      </div>
      <input
        type={type}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        style={{
          width: '100%',
          background: colors.surface,
          border: `1px solid ${colors.border}`,
          color: colors.text,
          padding: '14px 16px',
          borderRadius: 12,
          fontSize: 15,
          fontFamily: 'inherit',
          boxSizing: 'border-box',
        }}
      />
    </div>
  );
}

function NumberField({ label, value, setValue }) {
  return (
    <div
      style={{
        background: colors.surface,
        border: `1px solid ${colors.border}`,
        borderRadius: 12,
        padding: 14,
      }}
    >
      <div
        style={{
          fontSize: 11,
          color: colors.textDim,
          letterSpacing: '0.08em',
          textTransform: 'uppercase',
          marginBottom: 8,
        }}
      >
        {label}
      </div>
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
        }}
      >
        <button
          onClick={() => setValue(Math.max(0, value - 1))}
          style={{
            width: 28,
            height: 28,
            borderRadius: 14,
            background: colors.surfaceElevated,
            border: `1px solid ${colors.border}`,
            color: colors.text,
            fontSize: 14,
            cursor: 'pointer',
          }}
        >
          −
        </button>
        <span
          style={{
            fontSize: 22,
            fontWeight: 300,
            fontVariantNumeric: 'tabular-nums',
          }}
        >
          {value}
        </span>
        <button
          onClick={() => setValue(value + 1)}
          style={{
            width: 28,
            height: 28,
            borderRadius: 14,
            background: colors.surfaceElevated,
            border: `1px solid ${colors.border}`,
            color: colors.text,
            fontSize: 14,
            cursor: 'pointer',
          }}
        >
          +
        </button>
      </div>
    </div>
  );
}

function BaselineEntry({ baselines, units, onSave, onCancel }) {
  const [b, setB] = useState(baselines);
  const lifts = [
    { id: 'bench', label: 'Bench Press', desc: 'Working set or 1RM' },
    { id: 'squat', label: 'Back Squat', desc: 'Working set or 1RM' },
    { id: 'deadlift', label: 'Deadlift', desc: 'Working set or 1RM' },
    { id: 'ohp', label: 'Overhead Press', desc: 'Working set or 1RM' },
    { id: 'row', label: 'Bent-Over Row', desc: 'Working set or 1RM' },
  ];
  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      style={{
        background: colors.bg,
        color: colors.text,
        minHeight: '100vh',
        maxWidth: 430,
        margin: '0 auto',
        padding: '60px 24px 24px',
        fontFamily: 'system-ui, -apple-system, sans-serif',
      }}
    >
      <button
        onClick={onCancel}
        style={{
          background: 'transparent',
          border: 'none',
          color: colors.textMuted,
          cursor: 'pointer',
          padding: 8,
          marginLeft: -8,
          marginBottom: 16,
        }}
      >
        <X size={24} />
      </button>
      <div style={{ marginBottom: 24 }}>
        <div
          style={{
            color: colors.textMuted,
            fontSize: 12,
            letterSpacing: '0.1em',
            textTransform: 'uppercase',
            marginBottom: 6,
          }}
        >
          Optional
        </div>
        <h1
          style={{
            fontSize: 28,
            fontWeight: 300,
            margin: 0,
            letterSpacing: '-0.02em',
          }}
        >
          Baseline lifts
        </h1>
        <p
          style={{
            color: colors.textMuted,
            fontSize: 14,
            lineHeight: 1.6,
            marginTop: 8,
          }}
        >
          Used to seed first-time exercise weights. Leave blank if unsure — the
          app will learn from your sessions.
        </p>
      </div>
      {lifts.map((l) => (
        <div
          key={l.id}
          style={{
            background: colors.surface,
            border: `1px solid ${colors.border}`,
            borderRadius: 12,
            padding: 16,
            marginBottom: 10,
            display: 'flex',
            alignItems: 'center',
            gap: 14,
          }}
        >
          <div style={{ flex: 1 }}>
            <div style={{ fontSize: 14, fontWeight: 500 }}>{l.label}</div>
            <div style={{ fontSize: 12, color: colors.textMuted }}>
              {l.desc}
            </div>
          </div>
          <input
            type="number"
            inputMode="decimal"
            step="2.5"
            value={b[l.id] || ''}
            onChange={(e) =>
              setB({
                ...b,
                [l.id]: e.target.value ? parseFloat(e.target.value) : null,
              })
            }
            placeholder="—"
            style={{
              width: 80,
              background: colors.surfaceElevated,
              border: `1px solid ${colors.border}`,
              color: colors.text,
              padding: '10px 12px',
              borderRadius: 8,
              fontSize: 14,
              textAlign: 'right',
              fontVariantNumeric: 'tabular-nums',
              fontFamily: 'inherit',
              boxSizing: 'border-box',
            }}
          />
          <span style={{ fontSize: 12, color: colors.textMuted }}>{units}</span>
        </div>
      ))}
      <button
        onClick={() => onSave(b)}
        style={{
          width: '100%',
          background: colors.accent,
          border: 'none',
          color: colors.bg,
          padding: '20px',
          fontSize: 16,
          fontWeight: 500,
          borderRadius: 14,
          cursor: 'pointer',
          marginTop: 16,
        }}
      >
        Save baselines
      </button>
    </motion.div>
  );
}

// ============================================================
// PART 17B: GYM SETTINGS
// ============================================================
function GymSettings({ gymConfig, onSave, onCancel }) {
  const [dumbbellList, setDumbbellList] = useState(
    gymConfig.dumbbells.join(', ')
  );
  const [barbell, setBarbell] = useState(gymConfig.barbellIncrement);
  const [cable, setCable] = useState(gymConfig.cableIncrement);
  const [machine, setMachine] = useState(gymConfig.machineIncrement);
  const [kettlebell, setKettlebell] = useState(gymConfig.kettlebellIncrement);

  const submit = () => {
    const dumbbells = dumbbellList
      .split(',')
      .map((s) => parseFloat(s.trim()))
      .filter((n) => !isNaN(n) && n > 0)
      .sort((a, b) => a - b);
    onSave({
      dumbbells: dumbbells.length > 0 ? dumbbells : DEFAULT_DUMBBELLS,
      barbellIncrement: parseFloat(barbell) || 2.5,
      cableIncrement: parseFloat(cable) || 5,
      machineIncrement: parseFloat(machine) || 5,
      kettlebellIncrement: parseFloat(kettlebell) || 4,
    });
  };

  const reset = () => {
    setDumbbellList(DEFAULT_DUMBBELLS.join(', '));
    setBarbell(2.5);
    setCable(5);
    setMachine(5);
    setKettlebell(4);
  };

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      style={{
        background: colors.bg,
        color: colors.text,
        minHeight: '100vh',
        maxWidth: 430,
        margin: '0 auto',
        padding: '60px 24px 24px',
        fontFamily: 'system-ui, -apple-system, sans-serif',
      }}
    >
      <button
        onClick={onCancel}
        style={{
          background: 'transparent',
          border: 'none',
          color: colors.textMuted,
          cursor: 'pointer',
          padding: 8,
          marginLeft: -8,
          marginBottom: 16,
        }}
      >
        <X size={24} />
      </button>
      <div style={{ marginBottom: 24 }}>
        <h1
          style={{
            fontSize: 28,
            fontWeight: 300,
            margin: 0,
            letterSpacing: '-0.02em',
          }}
        >
          Gym equipment
        </h1>
        <p
          style={{
            color: colors.textMuted,
            fontSize: 14,
            lineHeight: 1.6,
            marginTop: 8,
          }}
        >
          Configure available weights for your gym.
        </p>
      </div>
      <Section title="Available dumbbells (kg)">
        <div style={{ padding: 14 }}>
          <textarea
            value={dumbbellList}
            onChange={(e) => setDumbbellList(e.target.value)}
            rows={3}
            style={{
              width: '100%',
              background: colors.surfaceElevated,
              border: `1px solid ${colors.border}`,
              color: colors.text,
              padding: '10px 14px',
              borderRadius: 8,
              fontSize: 13,
              fontFamily: 'inherit',
              resize: 'none',
              boxSizing: 'border-box',
            }}
          />
          <div style={{ fontSize: 11, color: colors.textDim, marginTop: 6 }}>
            Comma-separated. Stepper snaps to these values.
          </div>
        </div>
      </Section>
      <Section title="Increments (kg)">
        <IncrementRow label="Barbell" value={barbell} setValue={setBarbell} />
        <IncrementRow label="Cable" value={cable} setValue={setCable} />
        <IncrementRow label="Machine" value={machine} setValue={setMachine} />
        <IncrementRow
          label="Kettlebell"
          value={kettlebell}
          setValue={setKettlebell}
          last
        />
      </Section>
      <div style={{ display: 'flex', gap: 10, marginTop: 24 }}>
        <button
          onClick={reset}
          style={{
            flex: 1,
            background: 'transparent',
            border: `1px solid ${colors.border}`,
            color: colors.textMuted,
            padding: '16px',
            borderRadius: 12,
            fontSize: 13,
            cursor: 'pointer',
          }}
        >
          Reset defaults
        </button>
        <button
          onClick={submit}
          style={{
            flex: 2,
            background: colors.accent,
            border: 'none',
            color: colors.bg,
            padding: '16px',
            fontSize: 15,
            fontWeight: 500,
            borderRadius: 12,
            cursor: 'pointer',
          }}
        >
          Save settings
        </button>
      </div>
    </motion.div>
  );
}

function IncrementRow({ label, value, setValue, last }) {
  return (
    <div
      style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        padding: '14px 18px',
        borderBottom: last ? 'none' : `1px solid ${colors.borderSubtle}`,
      }}
    >
      <span style={{ fontSize: 14, color: colors.text }}>{label}</span>
      <input
        type="number"
        inputMode="decimal"
        step="0.5"
        value={value}
        onChange={(e) => setValue(e.target.value)}
        style={{
          width: 80,
          background: colors.surfaceElevated,
          border: `1px solid ${colors.border}`,
          color: colors.text,
          padding: '8px 10px',
          borderRadius: 8,
          fontSize: 14,
          textAlign: 'right',
          fontVariantNumeric: 'tabular-nums',
          fontFamily: 'inherit',
          boxSizing: 'border-box',
        }}
      />
    </div>
  );
}

// ============================================================
// PART 18: HISTORY SCREEN
// ============================================================
function HistoryScreen({
  state,
  onOpenWorkout,
  onOpenDay,
  setOverlay,
  setOverlayData,
}) {
  const [tab, setTab] = useState('calendar');
  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.3 }}
      style={{ padding: '60px 24px 24px' }}
    >
      <div style={{ marginBottom: 24 }}>
        <div
          style={{
            color: colors.textMuted,
            fontSize: 12,
            letterSpacing: '0.1em',
            textTransform: 'uppercase',
            marginBottom: 6,
          }}
        >
          History
        </div>
        <h1
          style={{
            fontSize: 28,
            fontWeight: 300,
            margin: 0,
            letterSpacing: '-0.02em',
          }}
        >
          Day-by-day
        </h1>
      </div>
      <div
        style={{
          display: 'flex',
          gap: 8,
          marginBottom: 20,
          padding: 4,
          background: colors.surface,
          border: `1px solid ${colors.border}`,
          borderRadius: 12,
        }}
      >
        {[
          { id: 'calendar', label: 'Calendar' },
          { id: 'workouts', label: 'Workouts' },
          { id: 'photos', label: 'Photos' },
        ].map((t) => (
          <button
            key={t.id}
            onClick={() => setTab(t.id)}
            style={{
              flex: 1,
              background: tab === t.id ? colors.surfaceElevated : 'transparent',
              border: 'none',
              color: tab === t.id ? colors.text : colors.textMuted,
              padding: '10px',
              borderRadius: 8,
              fontSize: 13,
              fontWeight: 500,
              cursor: 'pointer',
            }}
          >
            {t.label}
          </button>
        ))}
      </div>
      {tab === 'calendar' && (
        <CalendarView state={state} onOpenDay={onOpenDay} />
      )}
      {tab === 'workouts' && (
        <WorkoutsView state={state} onOpen={onOpenWorkout} />
      )}
      {tab === 'photos' && (
        <PhotosView
          state={state}
          setOverlay={setOverlay}
          setOverlayData={setOverlayData}
        />
      )}
    </motion.div>
  );
}

function CalendarView({ state, onOpenDay }) {
  return (
    <div>
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(5, 1fr)',
          gap: 6,
        }}
      >
        {Array.from({ length: 75 }).map((_, i) => {
          const day = i + 1;
          const d = state.days[day];
          const isCurrent = day === state.currentDay;
          const isFuture = day > state.currentDay;
          const completedCount = d
            ? Object.values(d.tasks).filter(Boolean).length
            : 0;
          const tone = isFuture
            ? colors.borderSubtle
            : completedCount === 6
            ? colors.success
            : completedCount >= 4
            ? colors.warning
            : completedCount >= 1
            ? colors.danger
            : colors.borderSubtle;
          return (
            <button
              key={i}
              onClick={() => !isFuture && onOpenDay(day)}
              disabled={isFuture}
              style={{
                aspectRatio: '1',
                background: tone,
                opacity: isFuture ? 0.3 : 1,
                borderRadius: 6,
                border: isCurrent
                  ? `2px solid ${colors.accent}`
                  : `1px solid ${colors.borderSubtle}`,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontSize: 11,
                fontWeight: 500,
                color: isFuture ? colors.textDim : colors.bg,
                fontVariantNumeric: 'tabular-nums',
                cursor: isFuture ? 'default' : 'pointer',
              }}
            >
              {day}
            </button>
          );
        })}
      </div>
      <div
        style={{
          display: 'flex',
          gap: 14,
          marginTop: 16,
          fontSize: 11,
          color: colors.textMuted,
          justifyContent: 'center',
        }}
      >
        <LegendDot color={colors.success} label="6/6" />
        <LegendDot color={colors.warning} label="4-5" />
        <LegendDot color={colors.danger} label="<4" />
        <LegendDot color={colors.borderSubtle} label="None" />
      </div>
      <p
        style={{
          fontSize: 12,
          color: colors.textDim,
          textAlign: 'center',
          marginTop: 12,
        }}
      >
        Tap any past day to view or edit
      </p>
    </div>
  );
}

function WorkoutsView({ state, onOpen }) {
  if (state.workoutHistory.length === 0) {
    return (
      <div
        style={{
          background: colors.surface,
          border: `1px solid ${colors.border}`,
          borderRadius: 16,
          padding: 32,
          textAlign: 'center',
        }}
      >
        <Dumbbell
          size={32}
          color={colors.textDim}
          style={{ margin: '0 auto 12px' }}
        />
        <div style={{ fontSize: 14, color: colors.textMuted }}>
          No workouts logged yet
        </div>
      </div>
    );
  }
  const sorted = [...state.workoutHistory].sort((a, b) => b.day - a.day);
  return (
    <div>
      {sorted.map((w, i) => (
        <button
          key={i}
          onClick={() => onOpen(w)}
          style={{
            width: '100%',
            background: colors.surface,
            border: `1px solid ${colors.border}`,
            borderRadius: 12,
            padding: '14px 16px',
            marginBottom: 8,
            cursor: 'pointer',
            textAlign: 'left',
            display: 'flex',
            alignItems: 'center',
            gap: 12,
          }}
        >
          <div
            style={{
              width: 36,
              height: 36,
              borderRadius: 10,
              background: colors.surfaceElevated,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              flexShrink: 0,
            }}
          >
            {w.type === 'indoor' ? (
              <Dumbbell size={16} color={colors.accent} />
            ) : (
              <Sun size={16} color={colors.accent} />
            )}
          </div>
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ fontSize: 14, fontWeight: 500, marginBottom: 2 }}>
              {w.type === 'indoor' ? w.name : w.activity}
            </div>
            <div style={{ fontSize: 12, color: colors.textMuted }}>
              Day {w.day} ·{' '}
              {w.type === 'indoor'
                ? `${w.exercises?.length || 0} exercises`
                : `${formatHMS(w.totalSeconds || 0)}${
                    w.distance_km ? ` · ${w.distance_km}km` : ''
                  }`}
            </div>
          </div>
          <ChevronRight size={16} color={colors.textDim} />
        </button>
      ))}
    </div>
  );
}

function PhotosView({ state, setOverlay, setOverlayData }) {
  const photoDays = Object.entries(state.days)
    .filter(([_, d]) => d.photo_front || d.photo_side)
    .sort((a, b) => parseInt(b[0]) - parseInt(a[0]));
  if (photoDays.length === 0) {
    return (
      <div
        style={{
          background: colors.surface,
          border: `1px solid ${colors.border}`,
          borderRadius: 16,
          padding: 32,
          textAlign: 'center',
        }}
      >
        <Camera
          size={32}
          color={colors.textDim}
          style={{ margin: '0 auto 12px' }}
        />
        <div style={{ fontSize: 14, color: colors.textMuted }}>
          No photos yet
        </div>
      </div>
    );
  }
  const openGallery = (day) => {
    setOverlayData({ startDay: day });
    setOverlay('photo_gallery');
  };
  return (
    <div>
      <button
        onClick={() => openGallery(null)}
        style={{
          width: '100%',
          background: colors.accent,
          border: 'none',
          color: colors.bg,
          padding: '14px',
          borderRadius: 12,
          fontSize: 14,
          fontWeight: 500,
          cursor: 'pointer',
          marginBottom: 8,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          gap: 8,
        }}
      >
        <Image size={16} />
        Press to preview
      </button>
      {photoDays.length >= 2 && (
        <button
          onClick={() => setOverlay('photo_compare')}
          style={{
            width: '100%',
            background: colors.surface,
            border: `1px solid ${colors.accent}`,
            color: colors.accent,
            padding: '14px',
            borderRadius: 12,
            fontSize: 14,
            fontWeight: 500,
            cursor: 'pointer',
            marginBottom: 12,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: 8,
          }}
        >
          Compare two days
        </button>
      )}
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
        {photoDays.map(([day, d]) => (
          <PhotoTile
            key={day}
            day={day}
            dayData={d}
            onPress={() => openGallery(day)}
          />
        ))}
      </div>
    </div>
  );
}

function PhotoTile({ day, dayData, onPress }) {
  const [front, setFront] = useState(null);
  const [side, setSide] = useState(null);
  useEffect(() => {
    if (dayData.photo_front) loadPhoto(dayData.photo_front).then(setFront);
    if (dayData.photo_side) loadPhoto(dayData.photo_side).then(setSide);
  }, [dayData.photo_front, dayData.photo_side]);
  return (
    <button
      onClick={onPress}
      style={{
        background: colors.surface,
        border: `1px solid ${colors.border}`,
        borderRadius: 12,
        overflow: 'hidden',
        padding: 0,
        cursor: 'pointer',
        textAlign: 'left',
        fontFamily: 'inherit',
      }}
    >
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: '1fr 1fr',
          gap: 1,
          background: colors.border,
          aspectRatio: '1',
        }}
      >
        {front ? (
          <img
            src={front}
            alt="front"
            style={{ width: '100%', height: '100%', objectFit: 'cover' }}
          />
        ) : (
          <div style={{ background: colors.surfaceElevated }} />
        )}
        {side ? (
          <img
            src={side}
            alt="side"
            style={{ width: '100%', height: '100%', objectFit: 'cover' }}
          />
        ) : (
          <div style={{ background: colors.surfaceElevated }} />
        )}
      </div>
      <div style={{ padding: 10, fontSize: 12, color: colors.textMuted }}>
        Day {day}
      </div>
    </button>
  );
}

// ============================================================
// PART 19: DAY EDIT
// ============================================================
function DayEdit({ dayNum, state, updateDay, setState, onClose }) {
  const day = state.days[dayNum] || blankDay();
  const [waterMl, setWaterMl] = useState(day.water_ml);
  const [pages, setPages] = useState(day.pages);
  const [steps, setSteps] = useState(day.steps);
  const [weight, setWeight] = useState(day.weight !== null ? day.weight : '');
  const [diet, setDiet] = useState(day.tasks.diet);

  const save = () => {
    const newWeight = weight === '' ? null : round1(parseFloat(weight));
    updateDay(dayNum, (d) => ({
      ...d,
      water_ml: waterMl,
      pages,
      steps,
      weight: newWeight,
      tasks: { ...d.tasks, water: waterMl >= 3780, reading: pages >= 10, diet },
      manual_entries: [
        ...(d.manual_entries || []),
        {
          task: 'day_edit',
          reason: 'Backfilled',
          timestamp: new Date().toISOString(),
        },
      ],
    }));
    if (newWeight !== day.weight) {
      setState((s) => {
        const filtered = s.weightLog.filter((w) => w.day !== dayNum);
        return {
          ...s,
          weightLog:
            newWeight !== null
              ? [
                  ...filtered,
                  { day: dayNum, value: newWeight, date: day.date },
                ].sort((a, b) => a.day - b.day)
              : filtered,
        };
      });
    }
    onClose();
  };

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      style={{
        background: colors.bg,
        color: colors.text,
        minHeight: '100vh',
        maxWidth: 430,
        margin: '0 auto',
        padding: '60px 24px 100px',
        fontFamily: 'system-ui, -apple-system, sans-serif',
      }}
    >
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          marginBottom: 24,
        }}
      >
        <button
          onClick={onClose}
          style={{
            background: 'transparent',
            border: 'none',
            color: colors.textMuted,
            cursor: 'pointer',
            padding: 8,
            marginLeft: -8,
          }}
        >
          <X size={24} />
        </button>
        <button
          onClick={save}
          style={{
            background: colors.accent,
            border: 'none',
            color: colors.bg,
            padding: '8px 16px',
            borderRadius: 8,
            fontSize: 13,
            fontWeight: 500,
            cursor: 'pointer',
          }}
        >
          Save
        </button>
      </div>
      <div style={{ marginBottom: 24 }}>
        <div
          style={{
            color: colors.textMuted,
            fontSize: 12,
            letterSpacing: '0.1em',
            textTransform: 'uppercase',
            marginBottom: 6,
          }}
        >
          Day {dayNum}
        </div>
        <h1
          style={{
            fontSize: 26,
            fontWeight: 300,
            margin: 0,
            letterSpacing: '-0.02em',
          }}
        >
          Edit details
        </h1>
        <p style={{ color: colors.textMuted, fontSize: 13, marginTop: 8 }}>
          Manual edits are flagged in your history.
        </p>
      </div>
      <Section title="Water">
        <div style={{ padding: '14px 18px' }}>
          <div
            style={{ fontSize: 12, color: colors.textMuted, marginBottom: 8 }}
          >
            {(waterMl / 1000).toFixed(2)} / 3.78 L
          </div>
          <div style={{ display: 'flex', gap: 6 }}>
            <button
              onClick={() => setWaterMl(Math.max(0, waterMl - 250))}
              style={smallBtn}
            >
              −
            </button>
            <button onClick={() => setWaterMl(waterMl + 250)} style={smallBtn}>
              +
            </button>
            <input
              type="number"
              value={waterMl}
              onChange={(e) =>
                setWaterMl(Math.max(0, parseInt(e.target.value) || 0))
              }
              style={{
                flex: 1,
                background: colors.surfaceElevated,
                border: `1px solid ${colors.border}`,
                color: colors.text,
                padding: '6px 10px',
                borderRadius: 8,
                fontSize: 13,
                fontFamily: 'inherit',
                fontVariantNumeric: 'tabular-nums',
                boxSizing: 'border-box',
              }}
            />
            <span
              style={{
                fontSize: 12,
                color: colors.textMuted,
                alignSelf: 'center',
              }}
            >
              ml
            </span>
          </div>
        </div>
      </Section>
      <Section title="Pages read">
        <div style={{ padding: '14px 18px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <button
              onClick={() => setPages(Math.max(0, pages - 1))}
              style={smallBtn}
            >
              −
            </button>
            <span
              style={{
                fontSize: 18,
                fontWeight: 500,
                fontVariantNumeric: 'tabular-nums',
                flex: 1,
                textAlign: 'center',
              }}
            >
              {pages}
            </span>
            <button onClick={() => setPages(pages + 1)} style={smallBtn}>
              +
            </button>
          </div>
        </div>
      </Section>
      <Section title="Steps">
        <div style={{ padding: '14px 18px' }}>
          <input
            type="number"
            inputMode="numeric"
            value={steps}
            onChange={(e) =>
              setSteps(Math.max(0, parseInt(e.target.value) || 0))
            }
            style={{
              width: '100%',
              background: colors.surfaceElevated,
              border: `1px solid ${colors.border}`,
              color: colors.text,
              padding: '10px 14px',
              borderRadius: 8,
              fontSize: 16,
              fontFamily: 'inherit',
              fontVariantNumeric: 'tabular-nums',
              boxSizing: 'border-box',
              textAlign: 'center',
            }}
          />
        </div>
      </Section>
      <Section title="Weight">
        <div
          style={{
            padding: '14px 18px',
            display: 'flex',
            alignItems: 'center',
            gap: 10,
          }}
        >
          <input
            type="number"
            inputMode="decimal"
            step="0.1"
            value={weight}
            onChange={(e) => setWeight(e.target.value)}
            placeholder="—"
            style={{
              flex: 1,
              background: colors.surfaceElevated,
              border: `1px solid ${colors.border}`,
              color: colors.text,
              padding: '10px 14px',
              borderRadius: 8,
              fontSize: 16,
              fontFamily: 'inherit',
              fontVariantNumeric: 'tabular-nums',
              boxSizing: 'border-box',
            }}
          />
          <span style={{ fontSize: 13, color: colors.textMuted }}>
            {state.units}
          </span>
        </div>
      </Section>
      <Section title="Diet">
        <div
          style={{
            padding: '14px 18px',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
          }}
        >
          <span style={{ fontSize: 14, color: colors.textMuted }}>
            Followed plan
          </span>
          <button
            onClick={() => setDiet(!diet)}
            style={{
              width: 48,
              height: 28,
              borderRadius: 14,
              background: diet ? colors.success : colors.border,
              border: 'none',
              cursor: 'pointer',
              position: 'relative',
              transition: 'background 200ms',
            }}
          >
            <div
              style={{
                position: 'absolute',
                top: 2,
                left: diet ? 22 : 2,
                width: 24,
                height: 24,
                borderRadius: 12,
                background: '#fff',
                transition: 'left 200ms',
              }}
            />
          </button>
        </div>
      </Section>
      {day.workouts && day.workouts.length > 0 && (
        <Section title="Indoor sessions">
          {day.workouts.map((w, i) => (
            <div
              key={i}
              style={{
                padding: '12px 18px',
                borderBottom:
                  i < day.workouts.length - 1
                    ? `1px solid ${colors.borderSubtle}`
                    : 'none',
              }}
            >
              <div style={{ fontSize: 14, marginBottom: 4 }}>{w.name}</div>
              <div style={{ fontSize: 12, color: colors.textMuted }}>
                {w.exercises?.length || 0} exercises
              </div>
            </div>
          ))}
        </Section>
      )}
      {day.outdoor && (
        <Section title="Outdoor activity">
          <Row label="Activity" value={day.outdoor.activity} />
          <Row label="Time" value={formatHMS(day.outdoor.totalSeconds || 0)} />
          {day.outdoor.distance_km && (
            <Row label="Distance" value={`${day.outdoor.distance_km} km`} />
          )}
          {day.outdoor.avgSpeed_kmh && (
            <Row label="Avg speed" value={`${day.outdoor.avgSpeed_kmh} km/h`} />
          )}
        </Section>
      )}
    </motion.div>
  );
}

// ============================================================
// PART 20: WORKOUT DETAIL
// ============================================================
function WorkoutDetail({ entry, onClose }) {
  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      style={{
        background: colors.bg,
        color: colors.text,
        minHeight: '100vh',
        maxWidth: 430,
        margin: '0 auto',
        padding: '60px 24px 24px',
        fontFamily: 'system-ui, -apple-system, sans-serif',
      }}
    >
      <button
        onClick={onClose}
        style={{
          background: 'transparent',
          border: 'none',
          color: colors.textMuted,
          cursor: 'pointer',
          padding: 8,
          marginLeft: -8,
          marginBottom: 16,
        }}
      >
        <X size={24} />
      </button>
      <div style={{ marginBottom: 24 }}>
        <div
          style={{
            color: colors.textMuted,
            fontSize: 12,
            letterSpacing: '0.1em',
            textTransform: 'uppercase',
            marginBottom: 6,
          }}
        >
          Day {entry.day} · {entry.type}
        </div>
        <h1
          style={{
            fontSize: 26,
            fontWeight: 300,
            margin: 0,
            letterSpacing: '-0.02em',
          }}
        >
          {entry.type === 'indoor' ? entry.name : entry.activity}
        </h1>
      </div>
      {entry.type === 'indoor' &&
        (entry.totalSeconds || entry.avgHr || entry.calories) && (
          <div
            style={{
              background: colors.surface,
              border: `1px solid ${colors.border}`,
              borderRadius: 16,
              overflow: 'hidden',
              marginBottom: 16,
            }}
          >
            {entry.totalSeconds ? (
              <Row label="Total time" value={formatHMS(entry.totalSeconds)} />
            ) : null}
            {entry.avgHr ? (
              <Row label="Avg HR" value={`${entry.avgHr} bpm`} />
            ) : null}
            {entry.calories ? (
              <Row label="Calories" value={`${entry.calories} kcal`} />
            ) : null}
          </div>
        )}
      {entry.type === 'indoor' && entry.exercises && (
        <div
          style={{
            background: colors.surface,
            border: `1px solid ${colors.border}`,
            borderRadius: 16,
            overflow: 'hidden',
          }}
        >
          {entry.exercises.map((ex, i) => (
            <div
              key={i}
              style={{
                padding: 16,
                borderBottom:
                  i < entry.exercises.length - 1
                    ? `1px solid ${colors.borderSubtle}`
                    : 'none',
              }}
            >
              <div style={{ fontSize: 15, fontWeight: 500, marginBottom: 8 }}>
                {ex.name}
              </div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                {ex.sets.map((s, j) => (
                  <div
                    key={j}
                    style={{
                      fontSize: 12,
                      padding: '4px 10px',
                      borderRadius: 8,
                      background: colors.surfaceElevated,
                      color: colors.textMuted,
                      fontVariantNumeric: 'tabular-nums',
                    }}
                  >
                    {s.weight}kg × {s.reps}
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}
      {entry.type === 'outdoor' && (
        <div
          style={{
            background: colors.surface,
            border: `1px solid ${colors.border}`,
            borderRadius: 16,
            overflow: 'hidden',
          }}
        >
          <Row label="Activity" value={entry.activity} />
          <Row label="Total time" value={formatHMS(entry.totalSeconds || 0)} />
          {entry.distance_km && (
            <Row label="Distance" value={`${entry.distance_km} km`} />
          )}
          {entry.avgSpeed_kmh && (
            <Row label="Avg speed" value={`${entry.avgSpeed_kmh} km/h`} />
          )}
          {entry.avgHr && <Row label="Avg HR" value={`${entry.avgHr} bpm`} />}
          {entry.calories && (
            <Row label="Calories" value={`${entry.calories} kcal`} />
          )}
          {entry.notes && <Row label="Notes" value={entry.notes} />}
        </div>
      )}
    </motion.div>
  );
}

// ============================================================
// PART 21: PHOTO COMPARE
// ============================================================
function PhotoCompare({ days, onClose }) {
  const photoDays = Object.entries(days)
    .filter(([_, d]) => d.photo_front || d.photo_side)
    .sort((a, b) => parseInt(a[0]) - parseInt(b[0]));
  const [leftIdx, setLeftIdx] = useState(0);
  const [rightIdx, setRightIdx] = useState(photoDays.length - 1);
  const [angle, setAngle] = useState('front');
  const left = photoDays[leftIdx];
  const right = photoDays[rightIdx];
  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      style={{
        background: colors.bg,
        color: colors.text,
        minHeight: '100vh',
        maxWidth: 430,
        margin: '0 auto',
        padding: '60px 16px 24px',
        fontFamily: 'system-ui, -apple-system, sans-serif',
      }}
    >
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          padding: '0 8px',
          marginBottom: 16,
        }}
      >
        <button
          onClick={onClose}
          style={{
            background: 'transparent',
            border: 'none',
            color: colors.textMuted,
            cursor: 'pointer',
            padding: 8,
            marginLeft: -8,
          }}
        >
          <X size={24} />
        </button>
        <div
          style={{
            display: 'flex',
            gap: 6,
            padding: 3,
            background: colors.surface,
            borderRadius: 8,
          }}
        >
          {['front', 'side'].map((a) => (
            <button
              key={a}
              onClick={() => setAngle(a)}
              style={{
                padding: '6px 14px',
                background:
                  angle === a ? colors.surfaceElevated : 'transparent',
                border: 'none',
                color: angle === a ? colors.text : colors.textMuted,
                fontSize: 12,
                borderRadius: 6,
                cursor: 'pointer',
              }}
            >
              {a}
            </button>
          ))}
        </div>
      </div>
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: '1fr 1fr',
          gap: 8,
          marginBottom: 16,
        }}
      >
        <PhotoFrame
          day={left}
          angle={angle}
          idx={leftIdx}
          setIdx={setLeftIdx}
          max={photoDays.length}
        />
        <PhotoFrame
          day={right}
          angle={angle}
          idx={rightIdx}
          setIdx={setRightIdx}
          max={photoDays.length}
        />
      </div>
    </motion.div>
  );
}

function PhotoFrame({ day, angle, idx, setIdx, max }) {
  const [photo, setPhoto] = useState(null);
  const [dayNum, data] = day || [];
  const key = data
    ? angle === 'front'
      ? data.photo_front
      : data.photo_side
    : null;
  useEffect(() => {
    if (key) loadPhoto(key).then(setPhoto);
    else setPhoto(null);
  }, [key]);
  if (!day) return null;
  return (
    <div>
      <div
        style={{
          background: colors.surface,
          border: `1px solid ${colors.border}`,
          borderRadius: 12,
          overflow: 'hidden',
          aspectRatio: '3/4',
        }}
      >
        {photo ? (
          <img
            src={photo}
            alt={`Day ${dayNum}`}
            style={{ width: '100%', height: '100%', objectFit: 'cover' }}
          />
        ) : (
          <div
            style={{
              width: '100%',
              height: '100%',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              color: colors.textDim,
              fontSize: 12,
            }}
          >
            No {angle}
          </div>
        )}
      </div>
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          marginTop: 8,
        }}
      >
        <button
          onClick={() => setIdx(Math.max(0, idx - 1))}
          disabled={idx === 0}
          style={{
            background: 'transparent',
            border: 'none',
            color: idx === 0 ? colors.textDim : colors.text,
            cursor: idx === 0 ? 'default' : 'pointer',
            padding: 4,
          }}
        >
          <ChevronLeft size={18} />
        </button>
        <div
          style={{
            fontSize: 12,
            color: colors.textMuted,
            fontVariantNumeric: 'tabular-nums',
          }}
        >
          Day {dayNum}
        </div>
        <button
          onClick={() => setIdx(Math.min(max - 1, idx + 1))}
          disabled={idx === max - 1}
          style={{
            background: 'transparent',
            border: 'none',
            color: idx === max - 1 ? colors.textDim : colors.text,
            cursor: idx === max - 1 ? 'default' : 'pointer',
            padding: 4,
          }}
        >
          <ChevronRight size={18} />
        </button>
      </div>
    </div>
  );
}

// ============================================================
// PART 21B: PHOTO GALLERY (full-screen browse)
// ============================================================
function PhotoGallery({ days, startDay, onClose }) {
  // Build chronological list of (day, angle) entries, only including angles that exist
  const entries = useMemo(() => {
    const result = [];
    Object.entries(days)
      .filter(([_, d]) => d.photo_front || d.photo_side)
      .sort((a, b) => parseInt(a[0]) - parseInt(b[0]))
      .forEach(([day, d]) => {
        if (d.photo_front)
          result.push({
            day: parseInt(day),
            angle: 'front',
            key: d.photo_front,
          });
        if (d.photo_side)
          result.push({ day: parseInt(day), angle: 'side', key: d.photo_side });
      });
    return result;
  }, [days]);

  // Find starting index: first entry on startDay if provided
  const initialIdx = useMemo(() => {
    if (!startDay) return 0;
    const idx = entries.findIndex((e) => e.day === parseInt(startDay));
    return idx >= 0 ? idx : 0;
  }, [entries, startDay]);

  const [idx, setIdx] = useState(initialIdx);
  const [photo, setPhoto] = useState(null);
  const [loading, setLoading] = useState(true);
  const touchStart = useRef(null);

  const current = entries[idx];

  useEffect(() => {
    if (!current) return;
    setLoading(true);
    let cancelled = false;
    loadPhoto(current.key).then((p) => {
      if (!cancelled) {
        setPhoto(p);
        setLoading(false);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [idx, current?.key]);

  // Keyboard nav
  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'ArrowLeft') setIdx((i) => Math.max(0, i - 1));
      else if (e.key === 'ArrowRight')
        setIdx((i) => Math.min(entries.length - 1, i + 1));
      else if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [entries.length, onClose]);

  // Touch swipe nav
  const onTouchStart = (e) => {
    touchStart.current = e.touches[0].clientX;
  };
  const onTouchEnd = (e) => {
    if (touchStart.current === null) return;
    const delta = e.changedTouches[0].clientX - touchStart.current;
    if (Math.abs(delta) > 50) {
      if (delta < 0) setIdx((i) => Math.min(entries.length - 1, i + 1));
      else setIdx((i) => Math.max(0, i - 1));
    }
    touchStart.current = null;
  };

  if (entries.length === 0) {
    return (
      <div
        style={{
          background: '#000',
          color: '#fff',
          minHeight: '100vh',
          maxWidth: 430,
          margin: '0 auto',
          display: 'flex',
          flexDirection: 'column',
          fontFamily: 'system-ui, -apple-system, sans-serif',
        }}
      >
        <div
          style={{
            padding: '60px 24px 16px',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
          }}
        >
          <button
            onClick={onClose}
            style={{
              background: 'rgba(255,255,255,0.1)',
              border: 'none',
              color: '#fff',
              padding: 10,
              borderRadius: 999,
              cursor: 'pointer',
            }}
          >
            <X size={20} />
          </button>
          <div
            style={{
              fontSize: 12,
              letterSpacing: '0.1em',
              textTransform: 'uppercase',
              color: 'rgba(255,255,255,0.6)',
            }}
          >
            Preview
          </div>
          <div style={{ width: 40 }} />
        </div>
        <div
          style={{
            flex: 1,
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            textAlign: 'center',
            padding: 24,
          }}
        >
          <Camera
            size={32}
            color="rgba(255,255,255,0.3)"
            style={{ marginBottom: 12 }}
          />
          <div style={{ fontSize: 14, color: 'rgba(255,255,255,0.6)' }}>
            No photos to preview yet
          </div>
        </div>
      </div>
    );
  }

  return (
    <div
      onTouchStart={onTouchStart}
      onTouchEnd={onTouchEnd}
      style={{
        background: '#000',
        color: '#fff',
        minHeight: '100vh',
        maxWidth: 430,
        margin: '0 auto',
        position: 'relative',
        fontFamily: 'system-ui, -apple-system, sans-serif',
        display: 'flex',
        flexDirection: 'column',
      }}
    >
      <div
        style={{
          padding: '60px 24px 16px',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          zIndex: 2,
        }}
      >
        <button
          onClick={onClose}
          style={{
            background: 'rgba(255,255,255,0.1)',
            border: 'none',
            color: '#fff',
            padding: 10,
            borderRadius: 999,
            cursor: 'pointer',
          }}
        >
          <X size={20} />
        </button>
        <div style={{ textAlign: 'center' }}>
          <div
            style={{
              fontSize: 11,
              letterSpacing: '0.15em',
              textTransform: 'uppercase',
              color: 'rgba(255,255,255,0.5)',
              marginBottom: 2,
            }}
          >
            {current.angle} view
          </div>
          <div
            style={{
              fontSize: 18,
              fontWeight: 500,
              fontVariantNumeric: 'tabular-nums',
            }}
          >
            Day {current.day}
          </div>
        </div>
        <div style={{ width: 40 }} />
      </div>

      <div
        style={{
          flex: 1,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          padding: '0 8px',
          position: 'relative',
          minHeight: 0,
        }}
      >
        {loading ? (
          <div
            style={{
              width: 32,
              height: 32,
              border: '2px solid rgba(255,255,255,0.2)',
              borderTopColor: colors.accent,
              borderRadius: '50%',
              animation: 'spin 800ms linear infinite',
            }}
          >
            <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
          </div>
        ) : photo ? (
          <motion.img
            key={current.key}
            src={photo}
            alt={`Day ${current.day} ${current.angle}`}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.2 }}
            style={{
              maxWidth: '100%',
              maxHeight: '70vh',
              objectFit: 'contain',
              borderRadius: 8,
            }}
          />
        ) : (
          <div style={{ color: 'rgba(255,255,255,0.4)', fontSize: 13 }}>
            Photo unavailable
          </div>
        )}
      </div>

      {/* Position indicator dots — capped to first/middle/last for many photos */}
      <div
        style={{
          padding: '8px 24px 4px',
          display: 'flex',
          justifyContent: 'center',
          alignItems: 'center',
          gap: 4,
          flexWrap: 'wrap',
        }}
      >
        {entries.length <= 30 ? (
          entries.map((_, i) => (
            <div
              key={i}
              style={{
                width: i === idx ? 16 : 4,
                height: 4,
                borderRadius: 2,
                background: i === idx ? colors.accent : 'rgba(255,255,255,0.2)',
                transition: 'all 200ms',
              }}
            />
          ))
        ) : (
          <div
            style={{
              fontSize: 11,
              color: 'rgba(255,255,255,0.5)',
              fontVariantNumeric: 'tabular-nums',
            }}
          >
            {idx + 1} / {entries.length}
          </div>
        )}
      </div>

      <div
        style={{
          padding: '12px 24px 32px',
          display: 'flex',
          alignItems: 'center',
          gap: 12,
        }}
      >
        <button
          onClick={() => setIdx(Math.max(0, idx - 1))}
          disabled={idx === 0}
          style={{
            flex: 1,
            background: 'rgba(255,255,255,0.1)',
            border: '1px solid rgba(255,255,255,0.2)',
            color: idx === 0 ? 'rgba(255,255,255,0.3)' : '#fff',
            padding: '14px',
            borderRadius: 12,
            fontSize: 14,
            cursor: idx === 0 ? 'default' : 'pointer',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: 6,
          }}
        >
          <ChevronLeft size={16} />
          Prev
        </button>
        <div
          style={{
            fontSize: 11,
            color: 'rgba(255,255,255,0.5)',
            fontVariantNumeric: 'tabular-nums',
            minWidth: 60,
            textAlign: 'center',
          }}
        >
          {idx + 1} / {entries.length}
        </div>
        <button
          onClick={() => setIdx(Math.min(entries.length - 1, idx + 1))}
          disabled={idx === entries.length - 1}
          style={{
            flex: 1,
            background: 'rgba(255,255,255,0.1)',
            border: '1px solid rgba(255,255,255,0.2)',
            color:
              idx === entries.length - 1 ? 'rgba(255,255,255,0.3)' : '#fff',
            padding: '14px',
            borderRadius: 12,
            fontSize: 14,
            cursor: idx === entries.length - 1 ? 'default' : 'pointer',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: 6,
          }}
        >
          Next
          <ChevronRight size={16} />
        </button>
      </div>
    </div>
  );
}

// ============================================================
// PART 22: TRENDS SCREEN
// ============================================================
function TrendsScreen({ state, setOverlay }) {
  const allDays = Array.from({ length: state.currentDay }, (_, i) => {
    const d = state.days[i + 1] || blankDay();
    const completed = Object.values(d.tasks).filter(Boolean).length;
    return {
      day: i + 1,
      completed,
      water: round1((d.water_ml || 0) / 1000),
      pages: d.pages || 0,
      pages_cumulative: 0,
      steps: d.steps || 0,
      weight: d.weight,
    };
  });
  let cumPages = 0;
  allDays.forEach((d) => {
    cumPages += d.pages;
    d.pages_cumulative = cumPages;
  });
  const perfectDays = allDays.filter((d) => d.completed === 6).length;
  const waterHit = allDays.filter((d) => d.water >= 3.78).length;
  const readingHit = allDays.filter((d) => d.pages >= 10).length;
  const bothWorkouts = allDays.filter((d) => {
    const day = state.days[d.day];
    return day && day.tasks.workout1 && day.tasks.workout2;
  }).length;
  const weightLog = state.weightLog;
  const weightDelta =
    weightLog.length >= 2
      ? round1(weightLog[weightLog.length - 1].value - weightLog[0].value)
      : 0;
  const distanceByActivity = {};
  state.workoutHistory
    .filter((w) => w.type === 'outdoor' && w.distance_km)
    .forEach((w) => {
      if (!distanceByActivity[w.activity]) distanceByActivity[w.activity] = [];
      distanceByActivity[w.activity].push({
        day: w.day,
        distance: w.distance_km,
      });
    });
  const booksFinished = state.books.filter((b) => b.finishedDay).length;

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.3 }}
      style={{ padding: '60px 24px 24px' }}
    >
      <div style={{ marginBottom: 24 }}>
        <div
          style={{
            color: colors.textMuted,
            fontSize: 12,
            letterSpacing: '0.1em',
            textTransform: 'uppercase',
            marginBottom: 6,
          }}
        >
          Trends
        </div>
        <h1
          style={{
            fontSize: 28,
            fontWeight: 300,
            margin: 0,
            letterSpacing: '-0.02em',
          }}
        >
          Day {state.currentDay} of 75
        </h1>
      </div>
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: '1fr 1fr',
          gap: 12,
          marginBottom: 16,
        }}
      >
        <ConsistencyCard
          label="Perfect days"
          value={perfectDays}
          total={state.currentDay}
        />
        <ConsistencyCard
          label="Water hit"
          value={waterHit}
          total={state.currentDay}
        />
        <ConsistencyCard
          label="Reading hit"
          value={readingHit}
          total={state.currentDay}
        />
        <ConsistencyCard
          label="Both workouts"
          value={bothWorkouts}
          total={state.currentDay}
        />
      </div>
      <div
        style={{
          background: colors.surface,
          border: `1px solid ${colors.border}`,
          borderRadius: 16,
          padding: 20,
          marginBottom: 12,
        }}
      >
        <div
          style={{ fontSize: 13, color: colors.textMuted, marginBottom: 16 }}
        >
          Daily completion
        </div>
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(15, 1fr)',
            gap: 4,
          }}
        >
          {Array.from({ length: 75 }).map((_, i) => {
            const day = i + 1;
            const d = state.days[day];
            const future = day > state.currentDay;
            const c = d ? Object.values(d.tasks).filter(Boolean).length : 0;
            const tone = future
              ? colors.borderSubtle
              : c === 6
              ? colors.success
              : c >= 4
              ? colors.warning
              : c >= 1
              ? colors.danger
              : colors.borderSubtle;
            return (
              <div
                key={i}
                style={{
                  aspectRatio: '1',
                  background: tone,
                  borderRadius: 3,
                  opacity: future ? 0.3 : 1,
                  border:
                    day === state.currentDay
                      ? `1px solid ${colors.accent}`
                      : 'none',
                }}
                title={`Day ${day}`}
              />
            );
          })}
        </div>
        <div
          style={{
            display: 'flex',
            gap: 14,
            marginTop: 14,
            fontSize: 11,
            color: colors.textMuted,
          }}
        >
          <LegendDot color={colors.success} label="6/6" />
          <LegendDot color={colors.warning} label="4-5" />
          <LegendDot color={colors.danger} label="<4" />
        </div>
      </div>
      {weightLog.length > 0 && (
        <TrendCard
          title="Weight"
          data={weightLog.map((w) => ({ day: w.day, value: w.value }))}
          dataKey="value"
          color={colors.accent}
          unit={state.units}
          delta={weightDelta}
          deltaUnit={state.units}
          deltaInverted
        />
      )}
      <TrendCard
        title="Water"
        data={allDays}
        dataKey="water"
        color={colors.accent}
        unit="L"
        target={3.78}
      />
      <TrendCard
        title="Pages per day"
        data={allDays}
        dataKey="pages"
        color={colors.success}
        unit="pages"
        target={10}
      />
      <TrendCard
        title="Cumulative pages"
        data={allDays}
        dataKey="pages_cumulative"
        color={colors.success}
        unit="total"
      />
      <TrendCard
        title="Daily steps"
        data={allDays.filter((d) => d.steps > 0)}
        dataKey="steps"
        color={colors.warning}
        unit="steps"
      />
      {Object.entries(distanceByActivity).map(([activity, data]) => (
        <TrendCard
          key={activity}
          title={`${activity} distance`}
          data={data}
          dataKey="distance"
          color={colors.accent}
          unit="km"
        />
      ))}
      <Section title="Books">
        <Row
          label="Reading"
          value={
            state.currentBookId
              ? state.books.find((b) => b.id === state.currentBookId)?.title
              : 'None set'
          }
        />
        <Row label="Finished" value={booksFinished} />
        <Row label="Total in library" value={state.books.length} />
      </Section>
    </motion.div>
  );
}

function ConsistencyCard({ label, value, total }) {
  const pct = total > 0 ? Math.round((value / total) * 100) : 0;
  return (
    <div
      style={{
        background: colors.surface,
        border: `1px solid ${colors.border}`,
        borderRadius: 12,
        padding: 16,
      }}
    >
      <div
        style={{
          fontSize: 11,
          color: colors.textDim,
          letterSpacing: '0.08em',
          textTransform: 'uppercase',
          marginBottom: 8,
        }}
      >
        {label}
      </div>
      <div
        style={{
          display: 'flex',
          alignItems: 'baseline',
          gap: 6,
          marginBottom: 4,
        }}
      >
        <span
          style={{ fontSize: 24, fontWeight: 300, letterSpacing: '-0.02em' }}
        >
          {value}
        </span>
        <span style={{ fontSize: 12, color: colors.textMuted }}>/ {total}</span>
      </div>
      <div
        style={{
          fontSize: 12,
          color:
            pct >= 80
              ? colors.success
              : pct >= 60
              ? colors.warning
              : colors.danger,
        }}
      >
        {pct}%
      </div>
    </div>
  );
}

function LegendDot({ color, label }) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
      <div
        style={{ width: 8, height: 8, background: color, borderRadius: 2 }}
      />
      <span>{label}</span>
    </div>
  );
}

function TrendCard({
  title,
  data,
  dataKey,
  color,
  unit,
  target,
  delta,
  deltaUnit,
  deltaInverted,
}) {
  const WINDOW = 14;
  const windowed = data.length > WINDOW ? data.slice(-WINDOW) : data;
  const current = data.length > 0 ? data[data.length - 1][dataKey] : 0;
  const firstDay = windowed.length > 0 ? windowed[0].day : 1;
  const lastDay = windowed.length > 0 ? windowed[windowed.length - 1].day : 1;
  const rangeLabel =
    firstDay === lastDay ? `Day ${firstDay}` : `Day ${firstDay}–${lastDay}`;
  const fmt = (v) => {
    if (typeof v !== 'number') return v;
    if (Number.isInteger(v)) return v.toLocaleString();
    return round1(v).toFixed(1);
  };
  return (
    <div
      style={{
        background: colors.surface,
        border: `1px solid ${colors.border}`,
        borderRadius: 16,
        padding: 20,
        marginBottom: 12,
      }}
    >
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'flex-start',
          marginBottom: 16,
        }}
      >
        <div>
          <div
            style={{ fontSize: 13, color: colors.textMuted, marginBottom: 4 }}
          >
            {title}
          </div>
          <div style={{ display: 'flex', alignItems: 'baseline', gap: 6 }}>
            <span
              style={{
                fontSize: 22,
                fontWeight: 300,
                letterSpacing: '-0.02em',
              }}
            >
              {fmt(current)}
            </span>
            {unit && (
              <span style={{ fontSize: 12, color: colors.textMuted }}>
                {unit}
              </span>
            )}
          </div>
        </div>
        <div style={{ textAlign: 'right' }}>
          {target && (
            <div style={{ fontSize: 11, color: colors.textDim }}>
              Target
              <br />
              {target}
            </div>
          )}
          {delta !== undefined && delta !== 0 && (
            <div
              style={{
                fontSize: 12,
                color: deltaInverted
                  ? delta < 0
                    ? colors.success
                    : colors.warning
                  : delta > 0
                  ? colors.success
                  : colors.warning,
                display: 'flex',
                alignItems: 'center',
                gap: 4,
                justifyContent: 'flex-end',
              }}
            >
              {delta > 0 ? <ArrowUp size={12} /> : <ArrowDown size={12} />}
              {Math.abs(delta).toFixed(1)} {deltaUnit}
            </div>
          )}
        </div>
      </div>
      <div style={{ height: 80 }}>
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart
            data={windowed}
            margin={{ top: 4, right: 4, bottom: 16, left: 4 }}
          >
            <defs>
              <linearGradient
                id={`grad-${dataKey}`}
                x1="0"
                y1="0"
                x2="0"
                y2="1"
              >
                <stop offset="0%" stopColor={color} stopOpacity={0.25} />
                <stop offset="100%" stopColor={color} stopOpacity={0} />
              </linearGradient>
            </defs>
            <XAxis
              dataKey="day"
              tick={{ fill: colors.textDim, fontSize: 10 }}
              axisLine={{ stroke: colors.borderSubtle }}
              tickLine={false}
              interval="preserveStartEnd"
              minTickGap={20}
            />
            {target && (
              <ReferenceLine
                y={target}
                stroke={colors.textDim}
                strokeDasharray="3 3"
                strokeWidth={0.5}
              />
            )}
            <Area
              type="monotone"
              dataKey={dataKey}
              stroke={color}
              strokeWidth={1.5}
              fill={`url(#grad-${dataKey})`}
            />
          </AreaChart>
        </ResponsiveContainer>
      </div>
      <div
        style={{
          fontSize: 10,
          color: colors.textDim,
          textAlign: 'center',
          marginTop: 4,
        }}
      >
        {rangeLabel}
        {data.length > WINDOW && ` · last ${WINDOW} days`}
      </div>
    </div>
  );
}

// ============================================================
// PART 22B: COMPLETION SCREEN (Day 75)
// ============================================================
function CompletionScreen({ state, onClaim, onStartFresh }) {
  const stats = useMemo(() => {
    const dayList = Array.from({ length: 75 }, (_, i) => i + 1).map(
      (n) => state.days[n] || null
    );
    const perfect = dayList.filter(
      (d) => d && Object.values(d.tasks).filter(Boolean).length === 6
    ).length;
    const totalWaterMl = dayList.reduce(
      (sum, d) => sum + (d?.water_ml || 0),
      0
    );
    const totalPages = dayList.reduce((sum, d) => sum + (d?.pages || 0), 0);
    const totalSteps = dayList.reduce((sum, d) => sum + (d?.steps || 0), 0);
    const indoorWorkouts = state.workoutHistory.filter(
      (h) => h.type === 'indoor'
    ).length;
    const outdoorWorkouts = state.workoutHistory.filter(
      (h) => h.type === 'outdoor'
    ).length;
    const booksFinished = state.books.filter((b) => b.finishedDay).length;
    const startWeight = state.weightLog[0]?.value ?? null;
    const endWeight =
      state.weightLog[state.weightLog.length - 1]?.value ?? null;
    const weightDelta =
      startWeight !== null && endWeight !== null
        ? round1(endWeight - startWeight)
        : null;
    const startDateFmt = new Date(state.startDate).toLocaleDateString('en-AU', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    });
    const endDateFmt = state.completedAt
      ? new Date(state.completedAt).toLocaleDateString('en-AU', {
          day: 'numeric',
          month: 'short',
          year: 'numeric',
        })
      : 'today';
    return {
      perfect,
      totalWaterL: round1(totalWaterMl / 1000),
      totalPages,
      totalSteps,
      indoorWorkouts,
      outdoorWorkouts,
      booksFinished,
      startWeight,
      endWeight,
      weightDelta,
      startDateFmt,
      endDateFmt,
    };
  }, [state]);

  const claimed = !!state.completedAt;

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      style={{
        background: colors.bg,
        color: colors.text,
        minHeight: '100vh',
        maxWidth: 430,
        margin: '0 auto',
        padding: '60px 24px 24px',
        fontFamily: 'system-ui, -apple-system, sans-serif',
      }}
    >
      <div style={{ textAlign: 'center', marginBottom: 32 }}>
        <motion.div
          initial={{ scale: 0, rotate: -180 }}
          animate={{ scale: 1, rotate: 0 }}
          transition={{
            type: 'spring',
            delay: 0.1,
            stiffness: 200,
            damping: 15,
          }}
          style={{
            width: 88,
            height: 88,
            borderRadius: 44,
            background: colors.accent,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            margin: '0 auto 20px',
            boxShadow: `0 0 40px ${colors.accent}60`,
          }}
        >
          <Trophy size={44} color={colors.bg} strokeWidth={2} />
        </motion.div>
        <div
          style={{
            color: colors.accent,
            fontSize: 12,
            letterSpacing: '0.18em',
            textTransform: 'uppercase',
            marginBottom: 8,
            fontWeight: 500,
          }}
        >
          {claimed ? 'Challenge complete' : 'Final day cleared'}
        </div>
        <h1
          style={{
            fontSize: 36,
            fontWeight: 300,
            margin: 0,
            letterSpacing: '-0.02em',
            lineHeight: 1.1,
          }}
        >
          75 days.
        </h1>
        <h1
          style={{
            fontSize: 36,
            fontWeight: 300,
            margin: '4px 0 0',
            letterSpacing: '-0.02em',
            lineHeight: 1.1,
            color: colors.accent,
          }}
        >
          Done.
        </h1>
        <p
          style={{
            color: colors.textMuted,
            fontSize: 14,
            lineHeight: 1.6,
            marginTop: 16,
          }}
        >
          {stats.startDateFmt} → {stats.endDateFmt}
        </p>
      </div>

      <Section title="Discipline">
        <Row label="Perfect days" value={`${stats.perfect} / 75`} />
        <Row label="Indoor workouts" value={`${stats.indoorWorkouts}`} />
        <Row label="Outdoor workouts" value={`${stats.outdoorWorkouts}`} />
        <Row
          label="Total workouts"
          value={`${stats.indoorWorkouts + stats.outdoorWorkouts}`}
        />
      </Section>

      <Section title="Volume">
        <Row label="Water consumed" value={`${stats.totalWaterL} L`} />
        <Row label="Pages read" value={`${stats.totalPages}`} />
        <Row label="Books finished" value={`${stats.booksFinished}`} />
        {stats.totalSteps > 0 && (
          <Row label="Steps logged" value={stats.totalSteps.toLocaleString()} />
        )}
      </Section>

      {stats.weightDelta !== null && (
        <Section title="Body">
          <Row
            label="Start weight"
            value={`${stats.startWeight} ${state.units}`}
          />
          <Row label="End weight" value={`${stats.endWeight} ${state.units}`} />
          <Row
            label="Change"
            value={`${stats.weightDelta > 0 ? '+' : ''}${stats.weightDelta} ${
              state.units
            }`}
          />
        </Section>
      )}

      {state.previousAttempts.length > 0 && (
        <Section title="Journey">
          <Row
            label="Previous attempts"
            value={`${state.previousAttempts.length}`}
            muted
          />
          <Row label="This attempt" value="Completed" />
        </Section>
      )}

      {!claimed ? (
        <button
          onClick={onClaim}
          style={{
            width: '100%',
            marginTop: 24,
            background: colors.accent,
            border: 'none',
            color: colors.bg,
            padding: '20px',
            fontSize: 16,
            fontWeight: 500,
            borderRadius: 14,
            cursor: 'pointer',
          }}
        >
          Lock in 75 Hard
        </button>
      ) : (
        <div style={{ marginTop: 24 }}>
          <div
            style={{
              background: colors.surface,
              border: `1px solid ${colors.border}`,
              borderRadius: 16,
              padding: 16,
              marginBottom: 14,
              textAlign: 'center',
            }}
          >
            <div
              style={{ fontSize: 13, color: colors.textMuted, lineHeight: 1.5 }}
            >
              You finished 75 Hard on {stats.endDateFmt}. This screen stays here
              as a record. Start a fresh attempt when ready.
            </div>
          </div>
          <button
            onClick={onStartFresh}
            style={{
              width: '100%',
              background: 'transparent',
              border: `1px solid ${colors.border}`,
              color: colors.text,
              padding: '18px',
              fontSize: 14,
              borderRadius: 14,
              cursor: 'pointer',
            }}
          >
            Start fresh attempt
          </button>
        </div>
      )}
    </motion.div>
  );
}

// ============================================================
// PART 23: PROFILE SCREEN
// ============================================================
function ProfileScreen({ state, setState, setOverlay }) {
  const [showResetDialog, setShowResetDialog] = useState(false);

  const performReset = () => {
    try {
      localStorage.removeItem(STORAGE_KEY);
    } catch (e) {}
    try {
      indexedDB.deleteDatabase(DB_NAME);
    } catch (e) {}
    setState(defaultState());
    setShowResetDialog(false);
    // Reload after a tick so state flush + storage clear settle
    setTimeout(() => {
      try {
        window.location.reload();
      } catch (e) {}
    }, 50);
  };
  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.3 }}
      style={{ padding: '60px 24px 24px' }}
    >
      <div style={{ marginBottom: 24 }}>
        <div
          style={{
            color: colors.textMuted,
            fontSize: 12,
            letterSpacing: '0.1em',
            textTransform: 'uppercase',
            marginBottom: 6,
          }}
        >
          Profile
        </div>
        <h1
          style={{
            fontSize: 28,
            fontWeight: 300,
            margin: 0,
            letterSpacing: '-0.02em',
          }}
        >
          {state.userName || 'You'}
        </h1>
      </div>
      <Section title="Current attempt">
        <Row
          label="Started"
          value={new Date(state.startDate).toLocaleDateString('en-AU', {
            day: 'numeric',
            month: 'short',
            year: 'numeric',
          })}
        />
        <Row label="Day" value={`${state.currentDay} of 75`} />
        <Row
          label="Completion"
          value={`${Math.round((state.currentDay / 75) * 100)}%`}
        />
      </Section>
      {(state.startWeight !== null ||
        state.goalWeight !== null ||
        state.age !== null ||
        state.gender) &&
        (() => {
          const latest =
            state.weightLog.length > 0
              ? state.weightLog[state.weightLog.length - 1].value
              : null;
          const start = state.startWeight;
          const goal = state.goalWeight;
          let progressLabel = '—';
          if (start !== null && goal !== null && latest !== null) {
            const totalDelta = goal - start;
            const currentDelta = latest - start;
            if (Math.abs(totalDelta) < 0.01) progressLabel = 'Maintain';
            else {
              const pct = Math.max(
                0,
                Math.min(100, Math.round((currentDelta / totalDelta) * 100))
              );
              progressLabel = `${pct}% to goal`;
            }
          }
          return (
            <Section title="Body">
              {state.age !== null && <Row label="Age" value={`${state.age}`} />}
              {state.gender && (
                <Row
                  label="Gender"
                  value={
                    state.gender === 'male'
                      ? 'Male'
                      : state.gender === 'female'
                      ? 'Female'
                      : 'Prefer not to say'
                  }
                />
              )}
              {state.startWeight !== null && (
                <Row
                  label="Starting weight"
                  value={`${state.startWeight} ${state.units}`}
                />
              )}
              {latest !== null && latest !== state.startWeight && (
                <Row
                  label="Current weight"
                  value={`${latest} ${state.units}`}
                />
              )}
              {state.goalWeight !== null && (
                <Row
                  label="Goal weight"
                  value={`${state.goalWeight} ${state.units}`}
                />
              )}
              {start !== null && goal !== null && latest !== null && (
                <Row label="Progress" value={progressLabel} />
              )}
            </Section>
          );
        })()}
      {state.fitnessLevel && (
        <Section title="Strength level">
          <Row
            label="Level at start"
            value={
              STRENGTH_LEVELS[state.fitnessLevel]?.label || state.fitnessLevel
            }
          />
          {state.gender && (
            <Row
              label="Ratio basis"
              value={
                state.gender === 'female'
                  ? 'Female standards'
                  : 'Male standards'
              }
              muted
            />
          )}
          {state.age && state.age > 35 && (
            <Row
              label="Age modifier"
              value={`× ${ageModifier(state.age)}`}
              muted
            />
          )}
        </Section>
      )}
      <Section title="Books">
        {state.books.length === 0 ? (
          <Row label="No books added" value="" muted />
        ) : (
          state.books.map((b) => (
            <Row
              key={b.id}
              label={b.title}
              value={b.id === state.currentBookId ? 'Current' : 'Past'}
            />
          ))
        )}
      </Section>
      <button
        onClick={() => setOverlay('add_book')}
        style={{
          width: '100%',
          background: colors.surface,
          border: `1px solid ${colors.border}`,
          color: colors.text,
          padding: '14px',
          borderRadius: 12,
          fontSize: 13,
          cursor: 'pointer',
          marginBottom: 16,
        }}
      >
        + Add a book
      </button>
      <Section title="Baseline lifts">
        {Object.entries({
          bench: 'Bench',
          squat: 'Squat',
          deadlift: 'Deadlift',
          ohp: 'OHP',
          row: 'Row',
        }).map(([k, l]) => (
          <Row
            key={k}
            label={l}
            value={
              state.baselines[k] ? `${state.baselines[k]} ${state.units}` : '—'
            }
            muted={!state.baselines[k]}
          />
        ))}
      </Section>
      <button
        onClick={() => setOverlay('baselines')}
        style={{
          width: '100%',
          background: colors.surface,
          border: `1px solid ${colors.border}`,
          color: colors.text,
          padding: '14px',
          borderRadius: 12,
          fontSize: 13,
          cursor: 'pointer',
          marginBottom: 24,
        }}
      >
        Edit baselines
      </button>
      <Section title="Previous attempts">
        {state.previousAttempts.length === 0 ? (
          <Row label="None" value="" muted />
        ) : (
          state.previousAttempts.map((a, i) => (
            <Row
              key={i}
              label={`Reached Day ${a.daysReached}`}
              value={a.failedOn}
              muted
            />
          ))
        )}
      </Section>
      <Section title="Gym equipment">
        <Row
          label="Dumbbells"
          value={`${state.gymConfig.dumbbells.length} sizes`}
        />
        <Row
          label="Barbell increment"
          value={`${state.gymConfig.barbellIncrement} kg`}
        />
        <Row
          label="Cable increment"
          value={`${state.gymConfig.cableIncrement} kg`}
        />
        <Row
          label="Machine increment"
          value={`${state.gymConfig.machineIncrement} kg`}
        />
        <Row
          label="Kettlebell increment"
          value={`${state.gymConfig.kettlebellIncrement} kg`}
        />
      </Section>
      <button
        onClick={() => setOverlay('gym_settings')}
        style={{
          width: '100%',
          background: colors.surface,
          border: `1px solid ${colors.border}`,
          color: colors.text,
          padding: '14px',
          borderRadius: 12,
          fontSize: 13,
          cursor: 'pointer',
          marginBottom: 24,
        }}
      >
        Edit gym equipment
      </button>
      <Section title="Settings">
        <Row label="Units" value={state.units} />
        <Row label="Distance" value="km" />
        <Row label="Exercise library" value={`${EXERCISES.length} exercises`} />
        <Row
          label="Recovery library"
          value={`${RECOVERY_EXERCISES.length} exercises`}
        />
        <Row label="Photos" value="IndexedDB" />
        <Row label="Data" value="LocalStorage" />
      </Section>
      <button
        onClick={() => setShowResetDialog(true)}
        style={{
          width: '100%',
          background: 'transparent',
          border: `1px solid ${colors.danger}40`,
          color: colors.danger,
          padding: '14px',
          borderRadius: 12,
          fontSize: 13,
          cursor: 'pointer',
          marginTop: 16,
        }}
      >
        Reset all app data
      </button>

      {showResetDialog && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(0,0,0,0.85)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 1000,
            padding: 24,
          }}
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.96 }}
            animate={{ opacity: 1, scale: 1 }}
            style={{
              background: colors.surface,
              border: `1px solid ${colors.danger}`,
              borderRadius: 16,
              padding: 24,
              maxWidth: 360,
              width: '100%',
            }}
          >
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 10,
                color: colors.danger,
                marginBottom: 12,
              }}
            >
              <AlertTriangle size={20} />
              <span
                style={{
                  fontSize: 12,
                  letterSpacing: '0.1em',
                  textTransform: 'uppercase',
                  fontWeight: 500,
                }}
              >
                Wipe everything
              </span>
            </div>
            <h2 style={{ fontSize: 20, fontWeight: 400, margin: '0 0 8px' }}>
              Reset all app data?
            </h2>
            <p
              style={{
                color: colors.textMuted,
                fontSize: 14,
                lineHeight: 1.6,
                margin: '0 0 20px',
              }}
            >
              This deletes every day, workout, photo, weight log, and setting.
              Cannot be undone.
            </p>
            <div style={{ display: 'flex', gap: 10 }}>
              <button
                onClick={() => setShowResetDialog(false)}
                style={{
                  flex: 1,
                  background: 'transparent',
                  border: `1px solid ${colors.border}`,
                  color: colors.text,
                  padding: '14px',
                  fontSize: 14,
                  borderRadius: 12,
                  cursor: 'pointer',
                }}
              >
                Cancel
              </button>
              <button
                onClick={performReset}
                style={{
                  flex: 1,
                  background: colors.danger,
                  border: 'none',
                  color: '#fff',
                  padding: '14px',
                  fontSize: 14,
                  fontWeight: 500,
                  borderRadius: 12,
                  cursor: 'pointer',
                }}
              >
                Wipe & restart
              </button>
            </div>
          </motion.div>
        </div>
      )}
    </motion.div>
  );
}

// ============================================================
// PART 6: MAIN APP
// ============================================================
function App() {
  const [state, setState] = useAppState();
  const [screen, setScreen] = useState('home');
  const [overlay, setOverlay] = useState(null);
  const [overlayData, setOverlayData] = useState(null);
  const [activeWorkout, setActiveWorkout] = useState(null);
  const today = getDay(state, state.currentDay);

  const updateToday = (updater) =>
    setState((prev) => {
      const day = prev.days[prev.currentDay] || blankDay();
      const next =
        typeof updater === 'function' ? updater(day) : { ...day, ...updater };
      return { ...prev, days: { ...prev.days, [prev.currentDay]: next } };
    });
  const updateDay = (dayNum, updater) =>
    setState((prev) => {
      const day = prev.days[dayNum] || blankDay();
      const next =
        typeof updater === 'function' ? updater(day) : { ...day, ...updater };
      return { ...prev, days: { ...prev.days, [dayNum]: next } };
    });
  const updateTask = (taskId, value) =>
    updateToday((d) => ({ ...d, tasks: { ...d.tasks, [taskId]: value } }));
  const updateMachineMemory = (exId, changes) =>
    setState((s) => ({
      ...s,
      machineMemory: {
        ...s.machineMemory,
        [exId]: { ...(s.machineMemory[exId] || {}), ...changes },
      },
    }));
  const closeOverlay = () => {
    setOverlay(null);
    setOverlayData(null);
  };

  const restartChallenge = (reason) =>
    setState((prev) => ({
      ...prev,
      previousAttempts: [
        ...prev.previousAttempts,
        {
          startDate: prev.startDate,
          daysReached: prev.currentDay,
          failedOn: reason,
        },
      ],
      currentDay: 1,
      startDate: new Date().toISOString().split('T')[0],
      days: {},
      workoutHistory: [],
      exerciseHistory: {},
      sessionOverrides: {},
    }));

  const advanceDay = () =>
    setState((prev) => {
      if (prev.currentDay >= 75) return prev;
      return {
        ...prev,
        currentDay: prev.currentDay + 1,
        days: {
          ...prev.days,
          [prev.currentDay]: {
            ...(prev.days[prev.currentDay] || blankDay()),
            status: 'complete',
          },
        },
      };
    });

  const claim75 = () =>
    setState((prev) => ({
      ...prev,
      completedAt: new Date().toISOString(),
      days: {
        ...prev.days,
        75: { ...(prev.days[75] || blankDay()), status: 'complete' },
      },
    }));

  const startFreshAttempt = () =>
    setState((prev) => ({
      ...prev,
      previousAttempts: [
        ...prev.previousAttempts,
        {
          startDate: prev.startDate,
          daysReached: 75,
          failedOn: 'Completed',
          completedAt: prev.completedAt || new Date().toISOString(),
          success: true,
        },
      ],
      currentDay: 1,
      startDate: new Date().toISOString().split('T')[0],
      completedAt: null,
      days: {},
      workoutHistory: [],
      exerciseHistory: {},
      sessionOverrides: {},
      weightLog: [],
    }));

  const startWorkout = () => {
    const override = state.sessionOverrides[state.currentDay];
    if (override) {
      setActiveWorkout(override);
      return;
    }
    const w = generateWorkout(
      state.currentDay - 1,
      today.soreness.sore,
      today.soreness.injuries,
      state.workoutHistory.filter((h) => h.type === 'indoor'),
      state.exerciseHistory,
      state.baselines,
      state.machineMemory
    );
    setActiveWorkout(w);
  };

  const completeWorkout = (payload) => {
    // Backwards-compat: accept either bare array or { executedExercises, totalSeconds, avgHr, calories }
    const executed = Array.isArray(payload)
      ? payload
      : payload.executedExercises;
    const totalSeconds = Array.isArray(payload) ? null : payload.totalSeconds;
    const avgHr = Array.isArray(payload) ? null : payload.avgHr;
    const calories = Array.isArray(payload) ? null : payload.calories;
    setState((s) => {
      const newHist = { ...s.exerciseHistory };
      const newMem = { ...s.machineMemory };
      executed.forEach((ex) => {
        if (!newHist[ex.id]) newHist[ex.id] = [];
        newHist[ex.id].push({ day: s.currentDay, sets: ex.sets });
        if (ex.sets.length > 0) {
          const top = Math.max(...ex.sets.map((set) => set.weight || 0));
          if (top > 0)
            newMem[ex.id] = {
              ...(newMem[ex.id] || {}),
              lastWeight: top,
              timesUsed: ((newMem[ex.id] || {}).timesUsed || 0) + 1,
            };
        }
      });
      return { ...s, exerciseHistory: newHist, machineMemory: newMem };
    });
    updateToday((d) => ({
      ...d,
      tasks: { ...d.tasks, workout1: true },
      workouts: [
        ...d.workouts,
        {
          ...activeWorkout,
          exercises: executed,
          completedAt: new Date().toISOString(),
        },
      ],
    }));
    setState((s) => ({
      ...s,
      workoutHistory: [
        ...s.workoutHistory,
        {
          day: s.currentDay,
          date: today.date,
          type: 'indoor',
          name: activeWorkout.name,
          exercises: executed,
          totalSeconds: totalSeconds || activeWorkout.duration * 60,
          duration: activeWorkout.duration,
          avgHr,
          calories,
          sorenessAtTime: today.soreness,
        },
      ],
    }));
    setActiveWorkout(null);
  };

  // Onboarding gate
  if (!state.onboarded)
    return (
      <Onboarding
        onComplete={(data) =>
          setState((s) => {
            const dateStr = new Date().toISOString().split('T')[0];
            return {
              ...s,
              onboarded: true,
              userName: data.userName || '',
              age: data.age || null,
              gender: data.gender || null,
              units: data.units || 'kg',
              startWeight: data.startWeight,
              goalWeight: data.goalWeight,
              baselines: data.baselines || s.baselines,
              fitnessLevel: data.fitnessLevel || null,
              weightLog:
                data.startWeight !== null
                  ? [{ day: 1, value: data.startWeight, date: dateStr }]
                  : [],
              days: {
                ...s.days,
                1: {
                  ...(s.days[1] || blankDay()),
                  weight: data.startWeight,
                  date: dateStr,
                },
              },
            };
          })
        }
      />
    );

  // Camera flow: capture → review → save
  if (overlay === 'camera_front' || overlay === 'camera_side') {
    const angle = overlay === 'camera_front' ? 'front' : 'side';
    return (
      <CameraCapture
        angle={angle}
        onCapture={(img) => {
          setOverlayData({ angle, image: img });
          setOverlay('photo_review');
        }}
        onCancel={() => setOverlay(null)}
        onSkip={(reason) => {
          updateToday((d) => ({
            ...d,
            needs_review: [...new Set([...d.needs_review, 'photo'])],
            manual_entries: [
              ...d.manual_entries,
              { task: 'photo', reason, timestamp: new Date().toISOString() },
            ],
          }));
          setOverlay(null);
        }}
      />
    );
  }

  if (overlay === 'photo_review' && overlayData) {
    return (
      <PhotoReview
        angle={overlayData.angle}
        image={overlayData.image}
        onConfirm={async () => {
          const { angle, image } = overlayData;
          const key = `photo_${state.currentDay}_${angle}`;
          await savePhoto(key, image);
          if (angle === 'front') {
            updateToday((d) => ({ ...d, photo_front: key }));
            setOverlay('camera_side');
            setOverlayData(null);
          } else {
            updateToday((d) => ({
              ...d,
              photo_side: key,
              tasks: { ...d.tasks, photo: true },
              needs_review: d.needs_review.filter((r) => r !== 'photo'),
            }));
            closeOverlay();
          }
        }}
        onRetake={() => {
          const a = overlayData.angle;
          setOverlayData(null);
          setOverlay(a === 'front' ? 'camera_front' : 'camera_side');
        }}
        onCancel={closeOverlay}
      />
    );
  }

  if (overlay === 'soreness')
    return (
      <SorenessCheckIn
        sore={today.soreness.sore}
        injuries={today.soreness.injuries}
        onSave={(s, inj) => {
          updateToday((d) => ({ ...d, soreness: { sore: s, injuries: inj } }));
          closeOverlay();
        }}
        onCancel={closeOverlay}
      />
    );

  if (overlay === 'outdoor')
    return (
      <OutdoorLog
        initial={today.outdoor}
        onLog={(data) => {
          updateToday((d) => ({
            ...d,
            outdoor: data,
            tasks: { ...d.tasks, workout2: true },
          }));
          setState((s) => ({
            ...s,
            workoutHistory: [
              ...s.workoutHistory,
              { day: s.currentDay, date: today.date, type: 'outdoor', ...data },
            ],
          }));
          closeOverlay();
        }}
        onCancel={closeOverlay}
      />
    );

  if (overlay === 'fail')
    return (
      <FailDialog
        currentDay={state.currentDay}
        onConfirm={(reason) => {
          restartChallenge(reason);
          closeOverlay();
        }}
        onCancel={closeOverlay}
      />
    );

  if (overlay === 'weight') {
    const lastWeight =
      state.weightLog.length > 0
        ? state.weightLog[state.weightLog.length - 1].value
        : null;
    return (
      <WeightEntry
        currentWeight={today.weight}
        lastWeight={lastWeight}
        units={state.units}
        onSave={(v) => {
          updateToday((d) => ({ ...d, weight: v }));
          setState((s) => ({
            ...s,
            weightLog: [
              ...s.weightLog.filter((w) => w.day !== s.currentDay),
              { day: s.currentDay, value: v, date: today.date },
            ].sort((a, b) => a.day - b.day),
          }));
          closeOverlay();
        }}
        onCancel={closeOverlay}
      />
    );
  }

  if (overlay === 'steps')
    return (
      <StepsEntry
        initial={today.steps}
        onSave={(v) => {
          updateToday((d) => ({ ...d, steps: v }));
          closeOverlay();
        }}
        onCancel={closeOverlay}
      />
    );

  if (overlay === 'add_book')
    return (
      <BookEntry
        onSave={(book) => {
          const newBook = {
            ...book,
            id: 'b_' + Date.now(),
            startDay: state.currentDay,
            finishedDay: null,
          };
          setState((s) => ({
            ...s,
            books: [...s.books, newBook],
            currentBookId: newBook.id,
          }));
          closeOverlay();
        }}
        onCancel={closeOverlay}
      />
    );

  if (overlay === 'baselines')
    return (
      <BaselineEntry
        baselines={state.baselines}
        units={state.units}
        onSave={(b) => {
          setState((s) => ({ ...s, baselines: b }));
          closeOverlay();
        }}
        onCancel={closeOverlay}
      />
    );

  if (overlay === 'gym_settings')
    return (
      <GymSettings
        gymConfig={state.gymConfig}
        onSave={(cfg) => {
          setState((s) => ({ ...s, gymConfig: cfg }));
          closeOverlay();
        }}
        onCancel={closeOverlay}
      />
    );

  if (overlay === 'photo_compare')
    return <PhotoCompare days={state.days} onClose={closeOverlay} />;

  if (overlay === 'photo_gallery')
    return (
      <PhotoGallery
        days={state.days}
        startDay={overlayData?.startDay}
        onClose={closeOverlay}
      />
    );

  if (overlay === 'workout_detail' && overlayData)
    return <WorkoutDetail entry={overlayData} onClose={closeOverlay} />;

  if (overlay === 'day_edit' && overlayData)
    return (
      <DayEdit
        dayNum={overlayData}
        state={state}
        updateDay={updateDay}
        setState={setState}
        onClose={closeOverlay}
      />
    );

  if (overlay === 'exercise_detail' && overlayData)
    return <ExerciseDetail exercise={overlayData} onClose={closeOverlay} />;

  if (overlay === 'machine_setup' && overlayData)
    return (
      <MachineSetupForm
        exercise={overlayData.exercise}
        existing={state.machineMemory[overlayData.exercise.id]}
        gymConfig={state.gymConfig}
        onSave={(setup) => {
          updateMachineMemory(overlayData.exercise.id, setup);
          closeOverlay();
        }}
        onCancel={closeOverlay}
      />
    );

  if (overlay === 'workout_edit' && overlayData)
    return (
      <WorkoutEdit
        initialWorkout={overlayData.workout}
        state={state}
        isActiveSession={overlayData.isActive}
        onSave={(updated) => {
          if (overlayData.isActive) setActiveWorkout(updated);
          else
            setState((s) => ({
              ...s,
              sessionOverrides: {
                ...s.sessionOverrides,
                [s.currentDay]: updated,
              },
            }));
          closeOverlay();
        }}
        onCancel={closeOverlay}
      />
    );

  if (activeWorkout) {
    return (
      <WorkoutExecution
        session={activeWorkout}
        state={state}
        onExit={() => setActiveWorkout(null)}
        onEdit={() => {
          setOverlayData({ workout: activeWorkout, isActive: true });
          setOverlay('workout_edit');
        }}
        onSetupMachine={(exercise) => {
          setOverlayData({ exercise });
          setOverlay('machine_setup');
        }}
        onComplete={completeWorkout}
      />
    );
  }

  return (
    <div
      style={{
        background: colors.bg,
        color: colors.text,
        minHeight: '100vh',
        fontFamily: 'system-ui, -apple-system, sans-serif',
        maxWidth: 430,
        margin: '0 auto',
        position: 'relative',
        paddingBottom: 80,
      }}
    >
      <AnimatePresence mode="wait">
        {screen === 'home' &&
          (() => {
            const day75Tasks = state.days[75]?.tasks;
            const day75AllDone =
              day75Tasks &&
              Object.values(day75Tasks).filter(Boolean).length === 6;
            const showCompletion =
              state.currentDay === 75 && (state.completedAt || day75AllDone);
            if (showCompletion) {
              return (
                <CompletionScreen
                  key="completion"
                  state={state}
                  onClaim={claim75}
                  onStartFresh={startFreshAttempt}
                />
              );
            }
            return (
              <HomeScreen
                key="home"
                state={state}
                today={today}
                updateTask={updateTask}
                updateToday={updateToday}
                advanceDay={advanceDay}
                onStartWorkout={startWorkout}
                setOverlay={setOverlay}
              />
            );
          })()}
        {screen === 'workout' && (
          <WorkoutScreen
            key="workout"
            state={state}
            today={today}
            onStart={(w) => setActiveWorkout(w)}
            onEdit={(w) => {
              setOverlayData({ workout: w, isActive: false });
              setOverlay('workout_edit');
            }}
            onResetOverride={() =>
              setState((s) => {
                const o = { ...s.sessionOverrides };
                delete o[s.currentDay];
                return { ...s, sessionOverrides: o };
              })
            }
            onShowExercise={(ex) => {
              setOverlayData(ex);
              setOverlay('exercise_detail');
            }}
            setOverlay={setOverlay}
          />
        )}
        {screen === 'history' && (
          <HistoryScreen
            key="history"
            state={state}
            onOpenWorkout={(entry) => {
              setOverlayData(entry);
              setOverlay('workout_detail');
            }}
            onOpenDay={(dayNum) => {
              setOverlayData(dayNum);
              setOverlay('day_edit');
            }}
            setOverlay={setOverlay}
            setOverlayData={setOverlayData}
          />
        )}
        {screen === 'trends' && (
          <TrendsScreen key="trends" state={state} setOverlay={setOverlay} />
        )}
        {screen === 'profile' && (
          <ProfileScreen
            key="profile"
            state={state}
            setState={setState}
            setOverlay={setOverlay}
          />
        )}
      </AnimatePresence>
      <BottomNav screen={screen} setScreen={setScreen} />
    </div>
  );
}
export default App;
