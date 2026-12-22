import { describe, expect, it } from 'vitest';
import { PRELOADED_EXERCISES } from '../data/exercises';
import { DEFAULT_ROUTINES } from '../data/defaultRoutines';
import { askOfflineAssistant, type AssistantContext } from '../services/assistantEngine';
import { evaluateGymReadiness } from '../services/checkInEngine';

const ctx: AssistantContext = {
  exercises: PRELOADED_EXERCISES,
  routines: DEFAULT_ROUTINES,
  activeExercise: PRELOADED_EXERCISES.find((e) => e.id === 'spanish_squat'),
  latestCheckIn: null,
  readiness: evaluateGymReadiness([]),
};

describe('Offline Rule-Based Assistant (zero API keys)', () => {
  it('warns against touching toes on sciatic/nerve questions and suggests Bird-Dog', () => {
    const reply = askOfflineAssistant('Siento tirón en el nervio al intentar tocar los pies', ctx);
    expect(reply.tag).toBe('seguridad');
    expect(reply.suggestedExerciseId).toBe('bird_dog');
    expect(reply.text.toLowerCase()).toContain('tocar');
  });

  it('recommends safe substitute (TKE) for right knee pain', () => {
    const reply = askOfflineAssistant('Me molesta la rodilla derecha hoy', ctx);
    expect(reply.tag).toBe('sustitucion');
    expect(reply.suggestedExerciseId).toBe('tke');
    expect(reply.text).toContain('TKE');
  });

  it('explains left leg compensatory fatigue and starting with right side', () => {
    const reply = askOfflineAssistant('Por qué se me cansa la pierna izquierda?', ctx);
    expect(reply.tag).toBe('tecnica');
    expect(reply.text.toLowerCase()).toContain('derecho');
  });

  it('reports Home to Gym readiness status accurately', () => {
    const reply = askOfflineAssistant('¿Ya estoy listo para ir al gym?', ctx);
    expect(reply.tag).toBe('progresion');
    expect(reply.text).toContain('0/6');
  });

  it('explains the currently active exercise when asked directly', () => {
    const reply = askOfflineAssistant('Cómo se hace este ejercicio?', ctx);
    expect(reply.tag).toBe('tecnica');
    expect(reply.suggestedExerciseId).toBe('spanish_squat');
  });
});
