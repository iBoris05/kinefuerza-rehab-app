import { cloneDefaultRoutines } from '../data/defaultRoutines';
import type {
  ActiveWorkoutDraft,
  AppDatabase,
  Exercise,
  GoogleSyncConfig,
  Routine,
  RoutineExerciseItem,
  WorkoutSession,
} from '../types/rehab';

export const STORAGE_KEY = 'kinefuerza_rehab_db_v1';
export const DB_VERSION = 1;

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
    },
    disclaimerAcceptedAt: null,
  };
}

export function loadDatabase(storage: StorageAdapter = getDefaultStorage()): AppDatabase {
  try {
    const raw = storage.getItem(STORAGE_KEY);
    if (!raw) return createInitialDatabase();
    const parsed = JSON.parse(raw) as Partial<AppDatabase>;
    if (!parsed || typeof parsed !== 'object') return createInitialDatabase();

    return {
      version: DB_VERSION,
      routines:
        Array.isArray(parsed.routines) && parsed.routines.length > 0
          ? parsed.routines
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

export function updateRoutineMeta(
  db: AppDatabase,
  routineId: string,
  patch: Partial<Pick<Routine, 'title' | 'subtitle' | 'focusSummary'>>
): AppDatabase {
  return {
    ...db,
    routines: db.routines.map((r) => (r.id === routineId ? { ...r, ...patch } : r)),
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

export function exportDatabaseJson(db: AppDatabase): string {
  // Never export raw accessToken in portable JSON backups
  const sanitized: AppDatabase = {
    ...db,
    googleSyncConfig: {
      ...db.googleSyncConfig,
      accessToken: null,
    },
  };
  return JSON.stringify(sanitized, null, 2);
}

export function importDatabaseJson(json: string): AppDatabase {
  const parsed = JSON.parse(json) as Partial<AppDatabase>;
  if (!parsed || typeof parsed !== 'object' || !Array.isArray(parsed.routines)) {
    throw new Error('El archivo de respaldo no tiene un formato válido de KineFuerza.');
  }
  return {
    version: DB_VERSION,
    routines: parsed.routines,
    customExercises: Array.isArray(parsed.customExercises) ? parsed.customExercises : [],
    sessions: Array.isArray(parsed.sessions) ? parsed.sessions : [],
    activeDraft: parsed.activeDraft ?? null,
    googleSyncConfig: {
      clientId: parsed.googleSyncConfig?.clientId ?? '',
      connectedEmail: parsed.googleSyncConfig?.connectedEmail ?? null,
      accessToken: null,
      lastDriveBackupAt: parsed.googleSyncConfig?.lastDriveBackupAt ?? null,
      lastHealthSyncAt: parsed.googleSyncConfig?.lastHealthSyncAt ?? null,
      driveFileId: parsed.googleSyncConfig?.driveFileId ?? null,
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
