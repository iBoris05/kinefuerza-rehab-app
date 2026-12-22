import { describe, expect, it } from 'vitest';
import { PRELOADED_EXERCISES } from '../data/exercises';
import { DEFAULT_ROUTINES } from '../data/defaultRoutines';
import {
  applyDeloadToItems,
  calculateSymmetrySummary,
  evaluateGymReadiness,
  evaluateIntraCheckIn,
  evaluatePreCheckIn,
  generatePhysioReport,
} from '../services/checkInEngine';
import type { PainCheckIn, SetLog, WorkoutSession } from '../types/rehab';

const baseCheckIn: PainCheckIn = {
  id: 'ci_base',
  timestamp: '2026-12-22T10:00:00.000Z',
  stage: 'pre',
  globalFatigue: 4,
  rightKneePain: 1,
  lumbarPain: 1,
  rightHipFootPain: 1,
  leftLegFatigue: 2,
  rightUpperPain: 0,
  sharpPain: false,
  nerveRadiation: false,
  actionTaken: 'continue',
};

describe('Preloaded Exercise Library & Routines integrity', () => {
  it('contains 20 exercises with valid 11-char YouTube IDs and execution cues', () => {
    expect(PRELOADED_EXERCISES.length).toBe(20);
    const ids = new Set(PRELOADED_EXERCISES.map((e) => e.id));

    for (const ex of PRELOADED_EXERCISES) {
      expect(ex.youtubeId).toMatch(/^[a-zA-Z0-9_-]{11}$/);
      expect(ex.youtubeChannel.length).toBeGreaterThan(0);
      expect(ex.executionCues.length).toBeGreaterThanOrEqual(2);
      expect(ex.avoidMistakes.length).toBeGreaterThanOrEqual(1);
      if (ex.safeSubstituteId) {
        expect(ids.has(ex.safeSubstituteId)).toBe(true);
      }
    }
  });

  it('includes both Home (casa) and Gym routines referencing existing exercises', () => {
    const casa = DEFAULT_ROUTINES.filter((r) => r.environment === 'casa');
    const gym = DEFAULT_ROUTINES.filter((r) => r.environment === 'gym');
    expect(casa.length).toBeGreaterThanOrEqual(3);
    expect(gym.length).toBeGreaterThanOrEqual(2);

    const ids = new Set(PRELOADED_EXERCISES.map((e) => e.id));
    for (const routine of DEFAULT_ROUTINES) {
      for (const item of routine.items) {
        expect(ids.has(item.exerciseId)).toBe(true);
      }
    }
  });
});

describe('Pain & Fatigue Check-in Safety Engine', () => {
  it('returns continue when pain and fatigue are low', () => {
    const res = evaluatePreCheckIn(baseCheckIn);
    expect(res.action).toBe('continue');
    expect(res.reduceSetsBy).toBe(0);
  });

  it('stops training and warns against forward flexion when nerve radiation is reported', () => {
    const res = evaluatePreCheckIn({
      ...baseCheckIn,
      nerveRadiation: true,
      lumbarPain: 5,
    });
    expect(res.action).toBe('stop');
    expect(res.warnings.join(' ').toLowerCase()).toContain('tocar los pies');
  });

  it('triggers automatic deload and safe knee substitution at moderate knee pain', () => {
    const checkIn: PainCheckIn = {
      ...baseCheckIn,
      globalFatigue: 8,
      rightKneePain: 5,
    };
    const res = evaluatePreCheckIn(checkIn);
    expect(res.action).toBe('deload');
    expect(res.reduceSetsBy).toBe(1);

    const casaFase2 = DEFAULT_ROUTINES.find((r) => r.id === 'casa_fase_2')!;
    const { items, substitutedMap } = applyDeloadToItems(
      casaFase2.items,
      PRELOADED_EXERCISES,
      res.reduceSetsBy,
      checkIn
    );
    expect(items.some((i) => i.exerciseId === 'tke')).toBe(true);
    expect(substitutedMap.tke).toBeDefined();
  });

  it('substitutes sharp pain exercise intra-workout and stops on nerve pull', () => {
    const spanishSquat = PRELOADED_EXERCISES.find((e) => e.id === 'spanish_squat')!;
    const subRes = evaluateIntraCheckIn(spanishSquat, 4, true, false, PRELOADED_EXERCISES);
    expect(subRes.decision).toBe('substitute');
    expect(subRes.substituteExerciseId).toBe('tke');

    const stopRes = evaluateIntraCheckIn(spanishSquat, 3, false, true, PRELOADED_EXERCISES);
    expect(stopRes.decision).toBe('stop_exercise');
  });

  it('computes unilateral right-vs-left symmetry and left compensatory RPE difference', () => {
    const logs: SetLog[] = [
      {
        id: 's1',
        exerciseId: 'step_up',
        setNumber: 1,
        completedAt: '2026-12-22T10:10:00Z',
        rightValue: 8,
        leftValue: 10,
        rightRpe: 8,
        leftRpe: 6,
        discomfortFlag: 'none',
      },
    ];
    const sym = calculateSymmetrySummary(logs);
    expect(sym.score).toBe(80);
    expect(sym.rightDeficitPct).toBe(20);
    expect(sym.leftCompensatoryRpeDiff).toBe(-2);
  });

  it('evaluates Gym Readiness after 6 qualifying Home sessions and builds physio report', () => {
    const sessions: WorkoutSession[] = Array.from({ length: 6 }).map((_, i) => ({
      id: `sess_${i}`,
      routineId: 'casa_fase_1',
      routineTitle: 'Casa 1 · Base Articular y Pisada',
      environment: 'casa',
      startedAt: '2026-12-01T10:00:00Z',
      completedAt: '2026-12-01T10:25:00Z',
      deloadApplied: false,
      preCheckIn: baseCheckIn,
      intraCheckIns: [],
      postCheckIn: { ...baseCheckIn, stage: 'post', rightKneePain: 2, lumbarPain: 1 },
      setLogs: [],
      symmetryScore: 90,
      rightDeficitPct: 10,
      totalDurationSec: 1500,
    }));

    const readiness = evaluateGymReadiness(sessions);
    expect(readiness.isReady).toBe(true);
    expect(readiness.scorePct).toBe(100);

    const report = generatePhysioReport(sessions, readiness);
    expect(report).toContain('INFORME DE EVOLUCIÓN');
    expect(report).toContain('NO sustituye valoración');
  });
});
