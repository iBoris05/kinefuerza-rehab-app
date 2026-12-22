export type Environment = 'casa' | 'gym';

export type BodyZone =
  | 'rodilla_der'
  | 'cadera_der'
  | 'pie_der'
  | 'lumbar'
  | 'pierna_izq_comp'
  | 'nervio_ciatico_izq'
  | 'hombro_der'
  | 'codo_der';

export const BODY_ZONE_LABELS: Record<BodyZone, string> = {
  rodilla_der: 'Rodilla der.',
  cadera_der: 'Cadera der.',
  pie_der: 'Pie / apoyo der.',
  lumbar: 'Zona lumbar',
  pierna_izq_comp: 'Pierna izq. (comp.)',
  nervio_ciatico_izq: 'Tensión neural izq.',
  hombro_der: 'Hombro der.',
  codo_der: 'Codo der.',
};

export type DiagramType =
  | 'foot_tripod'
  | 'knee_tke'
  | 'glute_bridge'
  | 'clamshell'
  | 'spine_neutral'
  | 'spanish_squat'
  | 'step_up'
  | 'side_plank'
  | 'calf_raise'
  | 'upper_neutral'
  | 'gym_machine';

export interface Exercise {
  id: string;
  name: string;
  shortName: string;
  environment: Environment;
  phaseLabel: string;
  targetZones: BodyZone[];
  isUnilateral: boolean;
  defaultSets: number;
  defaultRepsOrSec: number;
  mode: 'reps' | 'hold_sec';
  defaultRestSec: number;
  equipment: string;
  youtubeId: string;
  youtubeTitle: string;
  youtubeChannel: string;
  diagramType: DiagramType;
  executionCues: string[];
  avoidMistakes: string[];
  whyForYou: string;
  safeSubstituteId: string | null;
  isCustom?: boolean;
}

export interface RoutineExerciseItem {
  exerciseId: string;
  sets: number;
  repsOrSec: number;
  restSec: number;
  customNotes?: string;
}

export interface Routine {
  id: string;
  title: string;
  subtitle: string;
  environment: Environment;
  phaseOrder: number;
  estimatedMinutes: number;
  focusSummary: string;
  items: RoutineExerciseItem[];
}

export type CheckInStage = 'pre' | 'intra' | 'post';

export type CheckInAction = 'continue' | 'deload' | 'substitute' | 'stop';

export interface PainCheckIn {
  id: string;
  timestamp: string;
  stage: CheckInStage;
  globalFatigue: number; // 1..10
  rightKneePain: number; // 0..10
  lumbarPain: number; // 0..10
  rightHipFootPain: number; // 0..10
  leftLegFatigue: number; // 0..10
  rightUpperPain: number; // 0..10
  sharpPain: boolean;
  nerveRadiation: boolean;
  actionTaken: CheckInAction;
  notes?: string;
}

export type DiscomfortFlag = 'none' | 'mild_fatigue' | 'sharp_pain' | 'nerve_pull';

export interface SetLog {
  id: string;
  exerciseId: string;
  setNumber: number;
  completedAt: string;
  rightValue: number;
  leftValue?: number;
  rightRpe: number; // 1..10
  leftRpe?: number;
  discomfortFlag: DiscomfortFlag;
  substitutedFromId?: string;
}

export interface WorkoutSession {
  id: string;
  routineId: string;
  routineTitle: string;
  environment: Environment;
  startedAt: string;
  completedAt: string;
  deloadApplied: boolean;
  preCheckIn: PainCheckIn;
  intraCheckIns: PainCheckIn[];
  postCheckIn?: PainCheckIn;
  setLogs: SetLog[];
  symmetryScore: number | null; // 0..100 when unilateral sets exist
  rightDeficitPct: number | null;
  totalDurationSec: number;
}

export interface ActiveWorkoutDraft {
  sessionId: string;
  routineId: string;
  routineTitle: string;
  environment: Environment;
  startedAt: string;
  stage: 'pre_checkin' | 'running' | 'post_checkin' | 'summary';
  preCheckIn: PainCheckIn | null;
  intraCheckIns: PainCheckIn[];
  deloadApplied: boolean;
  currentExerciseIndex: number;
  currentSetNumber: number;
  activeItems: RoutineExerciseItem[];
  substitutedMap: Record<string, string>; // currentExerciseId -> originalExerciseId
  skippedExerciseIds: string[];
  setLogs: SetLog[];
  restEndsAt: number | null;
}

export interface GoogleSyncConfig {
  clientId: string;
  connectedEmail: string | null;
  accessToken: string | null;
  lastDriveBackupAt: string | null;
  lastHealthSyncAt: string | null;
  driveFileId: string | null;
}

export interface AppDatabase {
  version: number;
  routines: Routine[];
  customExercises: Exercise[];
  sessions: WorkoutSession[];
  activeDraft: ActiveWorkoutDraft | null;
  googleSyncConfig: GoogleSyncConfig;
  disclaimerAcceptedAt: string | null;
}

export interface PreCheckInEvaluation {
  action: 'continue' | 'deload' | 'stop';
  headline: string;
  message: string;
  warnings: string[];
  reduceSetsBy: number;
}

export interface IntraCheckInEvaluation {
  decision: 'continue' | 'substitute' | 'skip_exercise' | 'stop_exercise';
  headline: string;
  message: string;
  substituteExerciseId: string | null;
}

export interface SymmetrySummary {
  score: number | null;
  rightTotal: number;
  leftTotal: number;
  rightDeficitPct: number | null;
  leftCompensatoryRpeDiff: number | null;
  unilateralSetCount: number;
}

export interface GymReadinessResult {
  scorePct: number;
  isReady: boolean;
  qualifyingCasaSessions: number;
  requiredCasaSessions: number;
  avgPain: number | null;
  avgSymmetry: number | null;
  statusLabel: string;
  guidance: string;
}
