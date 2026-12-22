import { describe, expect, it } from 'vitest';
import {
  addExerciseToRoutine,
  createInitialDatabase,
  exportDatabaseJson,
  extractYouTubeId,
  importDatabaseJson,
  loadDatabase,
  reorderRoutineItem,
  saveActiveDraft,
  saveDatabase,
  updateRoutineItem,
  type StorageAdapter,
} from '../services/storageService';
import type { ActiveWorkoutDraft, Exercise } from '../types/rehab';

function makeMemoryStorage(): StorageAdapter {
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

describe('Offline-first Persistence & Routine Editing', () => {
  it('edits sets/reps/rest, reorders exercises, and adds a custom physio exercise', () => {
    let db = createInitialDatabase();
    const casa1Idx = db.routines.findIndex((r) => r.id === 'casa_fase_1');
    db = updateRoutineItem(db, 'casa_fase_1', 0, { sets: 4, repsOrSec: 20, restSec: 60 });
    expect(db.routines[casa1Idx].items[0]).toMatchObject({ sets: 4, repsOrSec: 20, restSec: 60 });

    const originalSecond = db.routines[casa1Idx].items[1].exerciseId;
    db = reorderRoutineItem(db, 'casa_fase_1', 0, 1);
    expect(db.routines[casa1Idx].items[0].exerciseId).toBe(originalSecond);

    const custom: Exercise = {
      id: 'custom_physio_1',
      name: 'Movilidad de tobillo contra pared',
      shortName: 'Movilidad tobillo',
      environment: 'casa',
      phaseLabel: 'Fisio',
      targetZones: ['pie_der'],
      isUnilateral: true,
      defaultSets: 2,
      defaultRepsOrSec: 10,
      mode: 'reps',
      defaultRestSec: 30,
      equipment: 'Pared',
      youtubeId: 'D9qjQWqVIlI',
      youtubeTitle: 'Ankle Mobility',
      youtubeChannel: 'Custom',
      diagramType: 'foot_tripod',
      executionCues: ['Lleva la rodilla suave sobre el dedo gordo.'],
      avoidMistakes: ['No despegues el talón.'],
      whyForYou: 'Enviado por fisio.',
      safeSubstituteId: null,
      isCustom: true,
    };
    db = addExerciseToRoutine(
      db,
      'casa_fase_1',
      { exerciseId: custom.id, sets: 2, repsOrSec: 10, restSec: 30 },
      custom
    );
    expect(db.customExercises).toHaveLength(1);
    expect(db.routines[casa1Idx].items.some((i) => i.exerciseId === 'custom_physio_1')).toBe(true);
  });

  it('persists routines and in-progress workout draft across app restarts', () => {
    const storage = makeMemoryStorage();
    let db = createInitialDatabase();
    db = updateRoutineItem(db, 'gym_a_pierna', 1, { sets: 2, repsOrSec: 8, restSec: 120 });

    const draft: ActiveWorkoutDraft = {
      sessionId: 'sess_restart',
      routineId: 'casa_fase_1',
      routineTitle: 'Casa 1 · Base Articular y Pisada',
      environment: 'casa',
      startedAt: '2026-12-22T12:00:00Z',
      stage: 'running',
      preCheckIn: null,
      intraCheckIns: [],
      deloadApplied: false,
      currentExerciseIndex: 1,
      currentSetNumber: 2,
      activeItems: db.routines[0].items,
      substitutedMap: {},
      skippedExerciseIds: [],
      setLogs: [],
      restEndsAt: null,
    };
    db = saveActiveDraft(db, draft);
    saveDatabase(db, storage);

    const reloaded = loadDatabase(storage);
    expect(reloaded.routines.find((r) => r.id === 'gym_a_pierna')?.items[1].sets).toBe(2);
    expect(reloaded.activeDraft?.sessionId).toBe('sess_restart');
    expect(reloaded.activeDraft?.currentExerciseIndex).toBe(1);
  });

  it('strips OAuth access token and Gemini API key when exporting portable JSON backup', () => {
    const db = createInitialDatabase();
    db.googleSyncConfig.accessToken = 'secret-token-123';
    db.aiCoachConfig.geminiApiKey = 'AIza-secret-gemini';
    const json = exportDatabaseJson(db);
    expect(json).not.toContain('secret-token-123');
    expect(json).not.toContain('AIza-secret-gemini');
    const restored = importDatabaseJson(json);
    expect(restored.googleSyncConfig.accessToken).toBeNull();
    expect(restored.aiCoachConfig.geminiApiKey).toBe('');
  });

  it('extracts YouTube video IDs from watch, youtu.be, embed, and raw ID strings', () => {
    expect(extractYouTubeId('CU7Fn11YMTw')).toBe('CU7Fn11YMTw');
    expect(extractYouTubeId('https://www.youtube.com/watch?v=CU7Fn11YMTw&t=12s')).toBe('CU7Fn11YMTw');
    expect(extractYouTubeId('https://youtu.be/PhTDzR0TpZs')).toBe('PhTDzR0TpZs');
    expect(extractYouTubeId('https://www.youtube.com/embed/uaznTpRyrVQ')).toBe('uaznTpRyrVQ');
    expect(extractYouTubeId('invalid')).toBeNull();
  });
});
