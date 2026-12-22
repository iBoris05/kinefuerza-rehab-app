import { describe, expect, it, vi } from 'vitest';
import { DEFAULT_ROUTINES } from '../data/defaultRoutines';
import { PRELOADED_EXERCISES } from '../data/exercises';
import {
  computeWeeklyAdherence,
  createDefaultCalendarConfig,
  getDayPlan,
} from '../services/calendarEngine';
import { evaluateGymReadiness } from '../services/checkInEngine';
import {
  askCoach,
  askSmartLocalCoach,
  createDefaultAiCoachConfig,
  createInitialCoachMemory,
  type SmartCoachContext,
} from '../services/smartCoachEngine';

function makeContext(startDate = '2026-12-21'): SmartCoachContext {
  const calendarConfig = {
    ...createDefaultCalendarConfig(),
    startDate,
    trainingDays: [1, 3, 5, 6],
  };
  return {
    exercises: PRELOADED_EXERCISES,
    routines: DEFAULT_ROUTINES,
    sessions: [],
    activeExercise: null,
    latestCheckIn: null,
    readiness: evaluateGymReadiness([]),
    todayPlan: getDayPlan(startDate, calendarConfig, DEFAULT_ROUTINES, [], startDate),
    weeklyAdherence: computeWeeklyAdherence(startDate, calendarConfig, DEFAULT_ROUTINES, []),
    calendarConfig,
  };
}

describe('Smart Coach Engine (Stateful Local + Optional Gemini 2.5)', () => {
  it('answers today plan with executable start/mobility/postpone actions', () => {
    const res = askSmartLocalCoach('¿Qué me toca hacer hoy y por qué?', makeContext(), createInitialCoachMemory());
    expect(res.message.tag).toBe('calendario');
    expect(res.message.text).toContain('Casa 1');
    expect(res.message.actions?.some((a) => a.type === 'start_routine')).toBe(true);
    expect(res.message.actions?.some((a) => a.type === 'postpone_today')).toBe(true);
  });

  it('extracts pain severity and keeps multi-turn memory for follow-ups', () => {
    const ctx = makeContext();
    const first = askSmartLocalCoach('Hoy tengo la rodilla derecha en 5/10 al bajar escaleras', ctx, createInitialCoachMemory());
    expect(first.nextMemory.lastZone).toBe('rodilla_der');
    expect(first.nextMemory.lastPainLevel).toBe(5);
    expect(first.message.text.toLowerCase()).toContain('escaleras');
    expect(first.message.actions?.some((a) => a.type === 'swap_exercise_in_routine')).toBe(true);

    const followUp = askSmartLocalCoach('sí, cámbialo', ctx, first.nextMemory);
    expect(followUp.message.tag).toBe('sustitucion');
    expect(followUp.message.text).toContain('5/10');
  });

  it('generates schedule and reminder actions when asked for 3 days per week', () => {
    const res = askSmartLocalCoach(
      'Ármame 3 días por semana con recordatorio a las 19:15',
      makeContext(),
      createInitialCoachMemory()
    );
    expect(res.message.tag).toBe('calendario');
    expect(res.message.actions?.some((a) => a.type === 'set_training_days' && a.days.length === 3)).toBe(true);
    expect(res.message.actions?.some((a) => a.type === 'enable_reminders' && a.time === '19:15')).toBe(true);
  });

  it('uses mocked Gemini 2.5 Flash JSON response when enabled and falls back cleanly when offline', async () => {
    const ctx = makeContext();
    const aiConfig = {
      ...createDefaultAiCoachConfig(),
      geminiApiKey: 'AIzaTestKey',
      preferGemini: true,
    };

    const mockFetch = vi.fn().mockResolvedValueOnce({
      ok: true,
      status: 200,
      json: async () => ({
        candidates: [
          {
            content: {
              parts: [
                {
                  text: JSON.stringify({
                    reply: 'Hoy te conviene bajar el volumen y cuidar tu rodilla derecha.',
                    tag: 'sustitucion',
                    actionType: 'switch_today_mobility',
                  }),
                },
              ],
            },
          },
        ],
      }),
    });

    const onlineRes = await askCoach('Me molesta la rodilla', ctx, aiConfig, { fetch: mockFetch });
    expect(onlineRes.message.engine).toBe('gemini');
    expect(onlineRes.message.text).toContain('cuidar tu rodilla derecha');
    expect(onlineRes.message.actions?.[0].type).toBe('switch_today_mobility');

    // Offline error fallback
    const offlineRes = await askCoach('Me duele la rodilla', ctx, aiConfig, {
      fetch: vi.fn().mockRejectedValueOnce(new Error('Network down')),
    });
    expect(offlineRes.message.engine).toBe('local');
    expect(offlineRes.message.text).toContain('Sin internet para Gemini');
  });
});
