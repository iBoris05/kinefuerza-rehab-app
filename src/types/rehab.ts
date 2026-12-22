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

export type CalendarTrackMode = 'auto_progresivo' | 'solo_casa' | 'transicion_gym';

export interface CalendarDayOverride {
  type: 'routine' | 'mobility' | 'rest' | 'postponed';
  routineId?: string;
  note?: string;
}

export interface CalendarConfig {
  startDate: string; // YYYY-MM-DD local
  trainingDays: number[]; // 0=Dom..6=Sáb
  includeMobilityDays: boolean;
  trackMode: CalendarTrackMode;
  dayOverrides: Record<string, CalendarDayOverride>;
}

export interface ReminderConfig {
  enabled: boolean;
  workoutTime: string; // "HH:mm"
  daysOfWeek: number[]; // 0=Dom..6=Sáb
  postureEnabled: boolean;
  postureTime: string; // "HH:mm"
  permissionGranted: boolean;
}

export type CoachAction =
  | { type: 'start_routine'; routineId: string; label: string }
  | { type: 'switch_today_mobility'; label: string }
  | { type: 'postpone_today'; label: string }
  | {
      type: 'swap_exercise_in_routine';
      routineId: string;
      fromExerciseId: string;
      toExerciseId: string;
      label: string;
    }
  | { type: 'set_training_days'; days: number[]; label: string }
  | { type: 'open_exercise_guide'; exerciseId: string; label: string }
  | { type: 'enable_reminders'; time: string; label: string };

export interface CoachChatMessage {
  id: string;
  role: 'bot' | 'user';
  text: string;
  tag?:
    | 'seguridad'
    | 'sustitucion'
    | 'tecnica'
    | 'progresion'
    | 'calendario'
    | 'ia_gemini'
    | 'general';
  engine?: 'local' | 'gemini';
  actions?: CoachAction[];
  timestamp: string;
}

export interface CoachMemory {
  lastZone: BodyZone | null;
  lastPainLevel: number | null;
  lastTopic: string | null;
  lastExerciseId: string | null;
}

export interface AiCoachConfig {
  geminiApiKey: string;
  preferGemini: boolean;
  model: string;
  memory: CoachMemory;
  chatHistory: CoachChatMessage[];
}

export interface GoogleSyncConfig {
  clientId: string;
  connectedEmail: string | null;
  accessToken: string | null;
  lastDriveBackupAt: string | null;
  lastHealthSyncAt: string | null;
  driveFileId: string | null;
  nativeDriveLinked: boolean;
  nativeDriveUri: string | null;
  autoBackupDrive: boolean;
  authMethod: 'none' | 'android_native' | 'oauth_web';
}

export interface AppDatabase {
  version: number;
  routines: Routine[];
  customExercises: Exercise[];
  sessions: WorkoutSession[];
  activeDraft: ActiveWorkoutDraft | null;
  googleSyncConfig: GoogleSyncConfig;
  calendarConfig: CalendarConfig;
  reminderConfig: ReminderConfig;
  aiCoachConfig: AiCoachConfig;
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
