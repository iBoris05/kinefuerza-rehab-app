import { cloneDefaultRoutines } from '../data/defaultRoutines';
import { addDaysToKey, createDefaultCalendarConfig, toLocalDateKey } from './calendarEngine';
import { createDefaultReminderConfig } from './reminderService';
import { createDefaultAiCoachConfig } from './smartCoachEngine';
import type {
  ActiveWorkoutDraft,
  AiCoachConfig,
  AppDatabase,
  CalendarConfig,
  CalendarDayOverride,
  Exercise,
  GoogleSyncConfig,
  ReminderConfig,
  Routine,
  RoutineExerciseItem,
  WorkoutSession,
} from '../types/rehab';

export const STORAGE_KEY = 'kinefuerza_rehab_db_v1';
export const DB_VERSION = 2;

export interface StorageAdapter {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

function getDefaultStorage(): StorageAdapter {
  if (typeof window !== 'undefined' && window.localStorage) {
    return window.localStorage;
  }
  const map = new Map<string, string>();
  return {
    getItem: (k) => map.get(k) ?? null,
    setItem: (k, v) => {
      map.set(k, v);
    },
    removeItem: (k) => {
      map.delete(k);
    },
  };
}

function ensureDefaultRoutinesPresent(routines: Routine[]): Routine[] {
  const defaults = cloneDefaultRoutines();
  const existingIds = new Set(routines.map((r) => r.id));
  const missing = defaults.filter((d) => !existingIds.has(d.id));
  return [...missing, ...routines];
}

export function createInitialDatabase(): AppDatabase {
  return {
    version: DB_VERSION,
    routines: cloneDefaultRoutines(),
    customExercises: [],
    sessions: [],
    activeDraft: null,
    googleSyncConfig: {
      clientId: '',
      connectedEmail: null,
      accessToken: null,
      lastDriveBackupAt: null,
      lastHealthSyncAt: null,
      driveFileId: null,
      nativeDriveLinked: false,
      nativeDriveUri: null,
      autoBackupDrive: true,
      authMethod: 'none',
    },
    calendarConfig: createDefaultCalendarConfig(),
    reminderConfig: createDefaultReminderConfig(),
    aiCoachConfig: createDefaultAiCoachConfig(),
    disclaimerAcceptedAt: null,
  };
}

export function loadDatabase(storage: StorageAdapter = getDefaultStorage()): AppDatabase {
  try {
    const raw = storage.getItem(STORAGE_KEY);
    if (!raw) return createInitialDatabase();
    const parsed = JSON.parse(raw) as Partial<AppDatabase>;
    if (!parsed || typeof parsed !== 'object') return createInitialDatabase();

    const defaultCal = createDefaultCalendarConfig();
    const defaultRem = createDefaultReminderConfig();
    const defaultCoach = createDefaultAiCoachConfig();

    return {
      version: DB_VERSION,
      routines:
        Array.isArray(parsed.routines) && parsed.routines.length > 0
          ? ensureDefaultRoutinesPresent(parsed.routines)
          : cloneDefaultRoutines(),
      customExercises: Array.isArray(parsed.customExercises) ? parsed.customExercises : [],
      sessions: Array.isArray(parsed.sessions) ? parsed.sessions : [],
      activeDraft: parsed.activeDraft ?? null,
      googleSyncConfig: {
        clientId: parsed.googleSyncConfig?.clientId ?? '',
        connectedEmail: parsed.googleSyncConfig?.connectedEmail ?? null,
        accessToken: parsed.googleSyncConfig?.accessToken ?? null,
        lastDriveBackupAt: parsed.googleSyncConfig?.lastDriveBackupAt ?? null,
        lastHealthSyncAt: parsed.googleSyncConfig?.lastHealthSyncAt ?? null,
        driveFileId: parsed.googleSyncConfig?.driveFileId ?? null,
        nativeDriveLinked: Boolean(parsed.googleSyncConfig?.nativeDriveLinked),
        nativeDriveUri: parsed.googleSyncConfig?.nativeDriveUri ?? null,
        autoBackupDrive: parsed.googleSyncConfig?.autoBackupDrive ?? true,
        authMethod: parsed.googleSyncConfig?.authMethod ?? 'none',
      },
      calendarConfig: {
        startDate: parsed.calendarConfig?.startDate ?? defaultCal.startDate,
        trainingDays:
          Array.isArray(parsed.calendarConfig?.trainingDays) &&
          parsed.calendarConfig.trainingDays.length > 0
            ? parsed.calendarConfig.trainingDays
            : defaultCal.trainingDays,
        includeMobilityDays: parsed.calendarConfig?.includeMobilityDays ?? true,
        trackMode: parsed.calendarConfig?.trackMode ?? 'auto_progresivo',
        dayOverrides: parsed.calendarConfig?.dayOverrides ?? {},
      },
      reminderConfig: {
        enabled: parsed.reminderConfig?.enabled ?? defaultRem.enabled,
        workoutTime: parsed.reminderConfig?.workoutTime ?? defaultRem.workoutTime,
        daysOfWeek:
          Array.isArray(parsed.reminderConfig?.daysOfWeek) &&
          parsed.reminderConfig.daysOfWeek.length > 0
            ? parsed.reminderConfig.daysOfWeek
            : defaultRem.daysOfWeek,
        postureEnabled: parsed.reminderConfig?.postureEnabled ?? defaultRem.postureEnabled,
        postureTime: parsed.reminderConfig?.postureTime ?? defaultRem.postureTime,
        permissionGranted: parsed.reminderConfig?.permissionGranted ?? false,
      },
      aiCoachConfig: {
        geminiApiKey: parsed.aiCoachConfig?.geminiApiKey ?? '',
        preferGemini: Boolean(parsed.aiCoachConfig?.preferGemini),
        model: parsed.aiCoachConfig?.model ?? 'gemini-2.5-flash',
        memory: parsed.aiCoachConfig?.memory ?? defaultCoach.memory,
        chatHistory:
          Array.isArray(parsed.aiCoachConfig?.chatHistory) &&
          parsed.aiCoachConfig.chatHistory.length > 0
            ? parsed.aiCoachConfig.chatHistory
            : defaultCoach.chatHistory,
      },
      disclaimerAcceptedAt: parsed.disclaimerAcceptedAt ?? null,
    };
  } catch {
    return createInitialDatabase();
  }
}

export function saveDatabase(
  db: AppDatabase,
  storage: StorageAdapter = getDefaultStorage()
): void {
  storage.setItem(STORAGE_KEY, JSON.stringify(db));
}

export function updateRoutineItem(
  db: AppDatabase,
  routineId: string,
  itemIndex: number,
  patch: Partial<RoutineExerciseItem>
): AppDatabase {
  return {
    ...db,
    routines: db.routines.map((routine) => {
      if (routine.id !== routineId) return routine;
      const items = routine.items.map((item, idx) =>
        idx === itemIndex
          ? {
              ...item,
              ...patch,
              sets: Math.max(1, Math.min(8, patch.sets ?? item.sets)),
              repsOrSec: Math.max(1, Math.min(1800, patch.repsOrSec ?? item.repsOrSec)),
              restSec: Math.max(10, Math.min(300, patch.restSec ?? item.restSec)),
            }
          : item
      );
      return { ...routine, items };
    }),
  };
}

export function swapExerciseInRoutine(
  db: AppDatabase,
  routineId: string,
  fromExerciseId: string,
  toExerciseId: string
): AppDatabase {
  return {
    ...db,
    routines: db.routines.map((routine) => {
      if (routine.id !== routineId) return routine;
      return {
        ...routine,
        items: routine.items.map((it) =>
          it.exerciseId === fromExerciseId ? { ...it, exerciseId: toExerciseId } : it
        ),
      };
    }),
  };
}

export function reorderRoutineItem(
  db: AppDatabase,
  routineId: string,
  fromIndex: number,
  toIndex: number
): AppDatabase {
  return {
    ...db,
    routines: db.routines.map((routine) => {
      if (routine.id !== routineId) return routine;
      if (
        fromIndex < 0 ||
        toIndex < 0 ||
        fromIndex >= routine.items.length ||
        toIndex >= routine.items.length
      ) {
        return routine;
      }
      const next = [...routine.items];
      const [moved] = next.splice(fromIndex, 1);
      next.splice(toIndex, 0, moved);
      return { ...routine, items: next };
    }),
  };
}

export function addExerciseToRoutine(
  db: AppDatabase,
  routineId: string,
  item: RoutineExerciseItem,
  newCustomExercise?: Exercise
): AppDatabase {
  const customExercises = newCustomExercise
    ? [...db.customExercises.filter((e) => e.id !== newCustomExercise.id), newCustomExercise]
    : db.customExercises;

  return {
    ...db,
    customExercises,
    routines: db.routines.map((r) =>
      r.id === routineId ? { ...r, items: [...r.items, item] } : r
    ),
  };
}

export function removeExerciseFromRoutine(
  db: AppDatabase,
  routineId: string,
  itemIndex: number
): AppDatabase {
  return {
    ...db,
    routines: db.routines.map((r) => {
      if (r.id !== routineId || r.items.length <= 1) return r;
      return { ...r, items: r.items.filter((_, idx) => idx !== itemIndex) };
    }),
  };
}

export function resetRoutinesToDefault(db: AppDatabase): AppDatabase {
  return {
    ...db,
    routines: cloneDefaultRoutines(),
  };
}

export function saveActiveDraft(db: AppDatabase, draft: ActiveWorkoutDraft | null): AppDatabase {
  return {
    ...db,
    activeDraft: draft,
  };
}

export function recordCompletedSession(db: AppDatabase, session: WorkoutSession): AppDatabase {
  return {
    ...db,
    sessions: [...db.sessions, session],
    activeDraft: null,
  };
}

export function updateGoogleSyncConfig(
  db: AppDatabase,
  patch: Partial<GoogleSyncConfig>
): AppDatabase {
  return {
    ...db,
    googleSyncConfig: {
      ...db.googleSyncConfig,
      ...patch,
    },
  };
}

export function updateCalendarConfig(
  db: AppDatabase,
  patch: Partial<CalendarConfig>
): AppDatabase {
  return {
    ...db,
    calendarConfig: {
      ...db.calendarConfig,
      ...patch,
    },
  };
}

export function setCalendarDayOverride(
  db: AppDatabase,
  dateKey: string,
  override: CalendarDayOverride | null
): AppDatabase {
  const next = { ...db.calendarConfig.dayOverrides };
  if (override === null) {
    delete next[dateKey];
  } else {
    next[dateKey] = override;
  }
  return {
    ...db,
    calendarConfig: {
      ...db.calendarConfig,
      dayOverrides: next,
    },
  };
}

export function postponeTodayPlan(
  db: AppDatabase,
  todayRoutineId: string | null,
  todayKey: string = toLocalDateKey(new Date())
): AppDatabase {
  const tomorrowKey = addDaysToKey(todayKey, 1);
  const nextOverrides = { ...db.calendarConfig.dayOverrides };
  nextOverrides[todayKey] = {
    type: 'postponed',
    note: 'Movida a mañana sin perder tu progreso semanal.',
  };
  if (todayRoutineId) {
    nextOverrides[tomorrowKey] = {
      type: 'routine',
      routineId: todayRoutineId,
      note: 'Reprogramada desde ayer.',
    };
  }
  return {
    ...db,
    calendarConfig: {
      ...db.calendarConfig,
      dayOverrides: nextOverrides,
    },
  };
}

export function switchTodayToMobility(
  db: AppDatabase,
  todayKey: string = toLocalDateKey(new Date())
): AppDatabase {
  return setCalendarDayOverride(db, todayKey, {
    type: 'mobility',
    note: 'Descarga suave elegida para cuidar rodilla y lumbar hoy.',
  });
}

export function updateReminderConfig(
  db: AppDatabase,
  patch: Partial<ReminderConfig>
): AppDatabase {
  return {
    ...db,
    reminderConfig: {
      ...db.reminderConfig,
      ...patch,
    },
  };
}

export function updateAiCoachConfig(
  db: AppDatabase,
  patch: Partial<AiCoachConfig>
): AppDatabase {
  return {
    ...db,
    aiCoachConfig: {
      ...db.aiCoachConfig,
      ...patch,
    },
  };
}

export function exportDatabaseJson(db: AppDatabase): string {
  // Never export raw accessToken or Gemini API key in portable JSON backups
  const sanitized: AppDatabase = {
    ...db,
    googleSyncConfig: {
      ...db.googleSyncConfig,
      accessToken: null,
    },
    aiCoachConfig: {
      ...db.aiCoachConfig,
      geminiApiKey: '',
    },
  };
  return JSON.stringify(sanitized, null, 2);
}

export function importDatabaseJson(json: string): AppDatabase {
  const parsed = JSON.parse(json) as Partial<AppDatabase>;
  if (!parsed || typeof parsed !== 'object' || !Array.isArray(parsed.routines)) {
    throw new Error('El archivo de respaldo no tiene un formato válido de KineFuerza.');
  }
  const base = createInitialDatabase();
  return {
    version: DB_VERSION,
    routines: ensureDefaultRoutinesPresent(parsed.routines),
    customExercises: Array.isArray(parsed.customExercises) ? parsed.customExercises : [],
    sessions: Array.isArray(parsed.sessions) ? parsed.sessions : [],
    activeDraft: parsed.activeDraft ?? null,
    googleSyncConfig: {
      ...base.googleSyncConfig,
      ...parsed.googleSyncConfig,
      accessToken: null,
    },
    calendarConfig: {
      ...base.calendarConfig,
      ...parsed.calendarConfig,
    },
    reminderConfig: {
      ...base.reminderConfig,
      ...parsed.reminderConfig,
    },
    aiCoachConfig: {
      ...base.aiCoachConfig,
      ...parsed.aiCoachConfig,
      geminiApiKey: '',
    },
    disclaimerAcceptedAt: parsed.disclaimerAcceptedAt ?? null,
  };
}

export function extractYouTubeId(input: string): string | null {
  const trimmed = input.trim();
  if (/^[a-zA-Z0-9_-]{11}$/.test(trimmed)) return trimmed;
  const watchMatch = trimmed.match(/[?&]v=([a-zA-Z0-9_-]{11})/);
  if (watchMatch) return watchMatch[1];
  const shortMatch = trimmed.match(/youtu\.be\/([a-zA-Z0-9_-]{11})/);
  if (shortMatch) return shortMatch[1];
  const embedMatch = trimmed.match(/embed\/([a-zA-Z0-9_-]{11})/);
  if (embedMatch) return embedMatch[1];
  return null;
}
