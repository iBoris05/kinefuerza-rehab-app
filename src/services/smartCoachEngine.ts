import { MOBILITY_ROUTINE_ID } from '../data/defaultRoutines';
import type {
  AiCoachConfig,
  BodyZone,
  CalendarConfig,
  CoachAction,
  CoachChatMessage,
  CoachMemory,
  Exercise,
  GymReadinessResult,
  PainCheckIn,
  Routine,
  WorkoutSession,
} from '../types/rehab';
import type { DayPlan, WeeklyAdherence } from './calendarEngine';

export interface SmartCoachContext {
  exercises: Exercise[];
  routines: Routine[];
  sessions: WorkoutSession[];
  activeExercise?: Exercise | null;
  latestCheckIn?: PainCheckIn | null;
  readiness: GymReadinessResult;
  todayPlan: DayPlan;
  weeklyAdherence: WeeklyAdherence;
  calendarConfig: CalendarConfig;
}

export interface SmartCoachResult {
  message: CoachChatMessage;
  nextMemory: CoachMemory;
}

export interface CoachTransport {
  fetch: (url: string, init?: RequestInit) => Promise<{
    ok: boolean;
    status: number;
    json: () => Promise<unknown>;
  }>;
}

export const QUICK_COACH_PROMPTS = [
  '¿Qué me toca hacer hoy y por qué?',
  'Hoy tengo la rodilla derecha en 5/10 al bajar escaleras',
  'No alcanzo a entrenar hoy, reacomoda mi semana',
  'Ármame 3 días por semana con recordatorio',
  'Analiza mi evolución y simetría',
  '¿Por qué me tira el nervio al agacharme?',
];

export function createInitialCoachMemory(): CoachMemory {
  return {
    lastZone: null,
    lastPainLevel: null,
    lastTopic: null,
    lastExerciseId: null,
  };
}

export function createWelcomeCoachMessage(): CoachChatMessage {
  return {
    id: 'coach_welcome',
    role: 'bot',
    tag: 'general',
    engine: 'local',
    timestamp: new Date().toISOString(),
    text:
      'Hola. Soy tu Coach de KineFuerza. Ahora leo tu calendario semanal, tus últimas sesiones, tu simetría R/L y tus molestias para darte respuestas concretas y botones para ajustar tu plan en un toque.\n\n' +
      'Modo local siempre activo (sin internet). Si además quieres conversar con IA abierta, puedes conectar una clave gratis de Gemini 2.5 Flash arriba en "Potenciar con Gemini".',
  };
}

export function createDefaultAiCoachConfig(): AiCoachConfig {
  return {
    geminiApiKey: '',
    preferGemini: false,
    model: 'gemini-2.5-flash',
    memory: createInitialCoachMemory(),
    chatHistory: [createWelcomeCoachMessage()],
  };
}

function normalize(input: string): string {
  return input
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim();
}

export interface ParsedIntent {
  painLevel: number | null;
  zone: BodyZone | null;
  sharpPain: boolean;
  nervePull: boolean;
  stairsContext: boolean;
  fatigueHigh: boolean;
  intent:
    | 'nerve_safety'
    | 'pain_adjust'
    | 'today_plan'
    | 'reschedule'
    | 'schedule_days'
    | 'progress_analysis'
    | 'left_comp'
    | 'foot_tripod'
    | 'upper_neutral'
    | 'gym_readiness'
    | 'exercise_info'
    | 'affirmative_followup'
    | 'general';
  requestedDaysCount: number | null;
  requestedTime: string | null;
}

export function analyzeUserMessage(query: string, memory: CoachMemory): ParsedIntent {
  const q = normalize(query);

  // Extract pain number (e.g. "en 5/10", "como un 6", "dolor 4")
  let painLevel: number | null = null;
  const slashMatch = q.match(/\b(10|[0-9])\s*\/\s*10\b/);
  const wordMatch = q.match(/\b(?:en|de|un|nivel|dolor)\s*(10|[0-9])\b/);
  if (slashMatch) painLevel = Number(slashMatch[1]);
  else if (wordMatch) painLevel = Number(wordMatch[1]);
  else if (q.includes('horrible') || q.includes('insoportable') || q.includes('muchisimo')) painLevel = 8;
  else if (q.includes('fuerte') || q.includes('bastante')) painLevel = 6;
  else if (q.includes('leve') || q.includes('poquito') || q.includes('poco')) painLevel = 3;

  // Detect body zone
  let zone: BodyZone | null = null;
  if (q.includes('nervio') || q.includes('ciatic') || q.includes('corriente') || q.includes('hormigueo')) {
    zone = 'nervio_ciatico_izq';
  } else if (q.includes('rodilla') || q.includes('rotula') || q.includes('menisco')) {
    zone = 'rodilla_der';
  } else if (q.includes('lumbar') || q.includes('espalda baja') || q.includes('escoliosis') || q.includes('cintura')) {
    zone = 'lumbar';
  } else if (q.includes('izquierda') || q.includes('compensa')) {
    zone = 'pierna_izq_comp';
  } else if (q.includes('pie') || q.includes('arco') || q.includes('pisada') || q.includes('tobillo') || q.includes('tripode')) {
    zone = 'pie_der';
  } else if (q.includes('cadera') || q.includes('gluteo')) {
    zone = 'cadera_der';
  } else if (q.includes('codo')) {
    zone = 'codo_der';
  } else if (q.includes('hombro') || q.includes('brazo')) {
    zone = 'hombro_der';
  }

  const sharpPain = q.includes('pinchazo') || q.includes('punz') || q.includes('agudo') || q.includes('clavo');
  const nervePull =
    q.includes('nervio') ||
    q.includes('ciatic') ||
    q.includes('tocar los pies') ||
    q.includes('tocar pies') ||
    q.includes('corriente') ||
    q.includes('hormigueo') ||
    q.includes('agacharme');
  const stairsContext = q.includes('escalera') || q.includes('bajar') || q.includes('subir');
  const fatigueHigh = q.includes('fatiga') || q.includes('agotado') || q.includes('cansado') || q.includes('sin energia');

  // Requested days/week (e.g. "3 dias", "4 días", "5 dias")
  const daysMatch = q.match(/\b([2-6])\s*dias?\b/);
  const requestedDaysCount = daysMatch ? Number(daysMatch[1]) : null;
  const timeMatch = q.match(/\b([01]?[0-9]|2[0-3]):([0-5][0-9])\b/);
  const requestedTime = timeMatch ? `${timeMatch[1].padStart(2, '0')}:${timeMatch[2]}` : null;

  let intent: ParsedIntent['intent'] = 'general';

  if (nervePull) intent = 'nerve_safety';
  else if (
    q.includes('no alcanzo') ||
    q.includes('no puedo hoy') ||
    q.includes('sin tiempo') ||
    q.includes('reacomoda') ||
    q.includes('manana') ||
    q.includes('posponer') ||
    q.includes('salto hoy')
  ) {
    intent = 'reschedule';
  } else if (requestedDaysCount !== null || q.includes('recordatorio') || q.includes('armame') || q.includes('cuantos dias')) {
    intent = 'schedule_days';
  } else if (
    q.includes('que me toca') ||
    q.includes('que toca hoy') ||
    q.includes('plan de hoy') ||
    q.includes('rutina de hoy') ||
    q.includes('que hago hoy')
  ) {
    intent = 'today_plan';
  } else if (
    q.includes('evolucion') ||
    q.includes('progreso') ||
    q.includes('analiza') ||
    q.includes('como voy') ||
    q.includes('historial') ||
    q.includes('resumen')
  ) {
    intent = 'progress_analysis';
  } else if (
    (q === 'si' || q.startsWith('si ') || q.includes('cambialo') || q.includes('hazlo') || q.includes('aplicalo')) &&
    memory.lastZone
  ) {
    intent = 'affirmative_followup';
  } else if (zone === 'pierna_izq_comp') {
    intent = 'left_comp';
  } else if (zone === 'rodilla_der' || zone === 'lumbar' || zone === 'cadera_der' || painLevel !== null || sharpPain) {
    intent = 'pain_adjust';
  } else if (zone === 'pie_der') {
    intent = 'foot_tripod';
  } else if (zone === 'hombro_der' || zone === 'codo_der' || q.includes('agarre')) {
    intent = 'upper_neutral';
  } else if (q.includes('gym') || q.includes('gimnasio') || q.includes('listo') || q.includes('avanzar')) {
    intent = 'gym_readiness';
  } else if (
    q.includes('este ejercicio') ||
    q.includes('como se hace') ||
    q.includes('explica') ||
    q.includes('video')
  ) {
    intent = 'exercise_info';
  }

  return {
    painLevel,
    zone,
    sharpPain,
    nervePull,
    stairsContext,
    fatigueHigh,
    intent,
    requestedDaysCount,
    requestedTime,
  };
}

function findSwappableExerciseInToday(
  ctx: SmartCoachContext,
  targetZone: BodyZone
): { from: Exercise; to: Exercise; routineId: string } | null {
  const routine = ctx.todayPlan.routine;
  if (!routine) return null;
  const byId = Object.fromEntries(ctx.exercises.map((e) => [e.id, e]));

  for (const item of routine.items) {
    const ex = byId[item.exerciseId];
    if (ex && ex.targetZones.includes(targetZone) && ex.safeSubstituteId) {
      const sub = byId[ex.safeSubstituteId];
      if (sub) return { from: ex, to: sub, routineId: routine.id };
    }
  }
  return null;
}

export function askSmartLocalCoach(
  query: string,
  ctx: SmartCoachContext,
  memory: CoachMemory
): SmartCoachResult {
  const parsed = analyzeUserMessage(query, memory);
  const now = new Date().toISOString();
  const effectiveZone = parsed.zone ?? (parsed.painLevel !== null ? memory.lastZone : null) ?? 'rodilla_der';
  const effectivePain = parsed.painLevel ?? memory.lastPainLevel;
  const nextMemory: CoachMemory = {
    lastZone: parsed.zone ?? memory.lastZone,
    lastPainLevel: parsed.painLevel ?? memory.lastPainLevel,
    lastTopic: parsed.intent,
    lastExerciseId: ctx.activeExercise?.id ?? memory.lastExerciseId,
  };

  const makeReply = (
    text: string,
    tag: CoachChatMessage['tag'],
    actions: CoachAction[] = []
  ): SmartCoachResult => ({
    message: {
      id: `bot_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      role: 'bot',
      text,
      tag,
      engine: 'local',
      actions: actions.length > 0 ? actions : undefined,
      timestamp: now,
    },
    nextMemory,
  });

  // 1. Nerve / sciatic red-flag protocol
  if (parsed.intent === 'nerve_safety') {
    const actions: CoachAction[] = [
      { type: 'switch_today_mobility', label: 'Cambiar hoy a Movilidad 10m' },
      { type: 'open_exercise_guide', exerciseId: 'bird_dog', label: 'Ver Bird-Dog McGill' },
    ];
    return makeReply(
      'Alerta de protección neural y lumbar: por tu antecedente de tirón nervioso en la pierna izquierda al agacharte, evita por completo flexiones de tronco hacia adelante (como tocar los pies).\n\n' +
        'Plan seguro hoy:\n' +
        '• Prioriza columna neutra y anti-movimiento: Bird-Dog McGill y Puente de Glúteo.\n' +
        '• Si sientes corriente, hormigueo o dolor bajando por la pierna: detén la carga hoy y consulta a un fisioterapeuta.\n' +
        '• Puedo cambiar tu plan de hoy a una descarga de 10 minutos sin flexión lumbar.',
      'seguridad',
      actions
    );
  }

  // 2. Today's calendar plan explanation
  if (parsed.intent === 'today_plan') {
    const p = ctx.todayPlan;
    const w = ctx.weeklyAdherence;
    if (p.completedSession) {
      return makeReply(
        `¡Ya completaste tu sesión de hoy (${p.completedSession.routineTitle})!\n\n` +
          `• Semana ${p.weekNumber} · ${p.blockTitle}\n` +
          `• Avance semanal: ${w.completedCount}/${w.targetCount} sesiones principales (${w.pct}%).\n` +
          '• Mañana sigue tu calendario normal; descansa, hidrátate y evita pasar muchas horas sentado sin pausas.',
        'calendario'
      );
    }

    if (p.type === 'rest') {
      return makeReply(
        `Hoy te toca descanso y recuperación (${p.blockTitle}, Semana ${p.weekNumber}).\n\n` +
          `• Llevas ${w.completedCount}/${w.targetCount} entrenamientos principales esta semana.\n` +
          '• Si te sientes con energía y sin dolor, puedes hacer 10 minutos suaves de movilidad para soltar cadera y zona lumbar.',
        'calendario',
        [
          {
            type: 'start_routine',
            routineId: MOBILITY_ROUTINE_ID,
            label: 'Hacer Movilidad 10m',
          },
        ]
      );
    }

    const r = p.routine;
    return makeReply(
      `Hoy (Semana ${p.weekNumber} · ${p.blockTitle}) te toca:\n` +
        `• **${p.label}** (${r ? `${r.estimatedMinutes} min, ${r.items.length} ejercicios` : 'guiada'})\n` +
        `• Por qué hoy: ${p.subtitle}\n` +
        `• Avance semanal: ${w.completedCount}/${w.targetCount} sesiones principales.\n\n` +
        'Si estás muy cansado o sin tiempo, puedo pasarla a mañana o bajarla a Movilidad 10m.',
      'calendario',
      r
        ? [
            { type: 'start_routine', routineId: r.id, label: `Empezar ${r.environment === 'gym' ? 'Gym' : 'Casa'}` },
            { type: 'switch_today_mobility', label: 'Cambiar a Movilidad 10m' },
            { type: 'postpone_today', label: 'Pasar a mañana' },
          ]
        : []
    );
  }

  // 3. Reschedule / no time today
  if (parsed.intent === 'reschedule') {
    return makeReply(
      `No pasa nada, la constancia gana a la perfección. En tu Semana ${ctx.todayPlan.weekNumber} llevas ${ctx.weeklyAdherence.completedCount}/${ctx.weeklyAdherence.targetCount} sesiones.\n\n` +
        'Te doy dos salidas inteligentes para no perder el hilo:\n' +
        '• **Pasar a mañana:** mueve la rutina principal al siguiente día libre.\n' +
        '• **Movilidad 10 min:** mantienes el hábito hoy con cero fatiga para tu rodilla y lumbar.',
      'calendario',
      [
        { type: 'postpone_today', label: 'Pasar hoy a mañana' },
        { type: 'switch_today_mobility', label: 'Cambiar hoy a Movilidad 10m' },
      ]
    );
  }

  // 4. Customize training days / reminders
  if (parsed.intent === 'schedule_days') {
    const count = parsed.requestedDaysCount ?? 3;
    const presetDays =
      count === 2
        ? [1, 4]
        : count === 3
          ? [1, 3, 5]
          : count === 4
            ? [1, 3, 5, 6]
            : [1, 2, 4, 5, 6];
    const labelsMap = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'];
    const daysLabel = presetDays.map((d) => labelsMap[d]).join(', ');
    const time = parsed.requestedTime ?? '18:30';

    const actions: CoachAction[] = [
      {
        type: 'set_training_days',
        days: presetDays,
        label: `Aplicar ${presetDays.length} días (${daysLabel})`,
      },
      {
        type: 'enable_reminders',
        time,
        label: `Activar recordatorio ${time}`,
      },
    ];

    return makeReply(
      `Buenísima idea. Para cuidar tu rodilla derecha y reducir fatiga, ${presetDays.length} días semanales con días de descarga entre medio es ideal.\n\n` +
        `• Distribución recomendada: **${daysLabel}**\n` +
        `• Recordatorio sugerido: **${time}**\n` +
        'Toca los botones de abajo para aplicarlo directo en tu calendario y notificaciones:',
      'calendario',
      actions
    );
  }

  // 5. Real progress & evolution analysis from sessions
  if (parsed.intent === 'progress_analysis') {
    const count = ctx.sessions.length;
    if (count === 0) {
      return makeReply(
        `Aún no hay sesiones completadas para analizar tendencias, pero tu calendario ya está listo en la Semana ${ctx.todayPlan.weekNumber}.\n\n` +
          'Cuando registres tus primeras 2 o 3 sesiones, podré comparar tu dolor de rodilla derecha, tu fatiga y tu simetría R/L real.',
        'progresion',
        ctx.todayPlan.routineId
          ? [{ type: 'start_routine', routineId: ctx.todayPlan.routineId, label: 'Iniciar primera sesión' }]
          : []
      );
    }

    const first = ctx.sessions[0];
    const last = ctx.sessions[count - 1];
    const firstPain = (first.postCheckIn ?? first.preCheckIn).rightKneePain;
    const lastPain = (last.postCheckIn ?? last.preCheckIn).rightKneePain;
    const painDelta = lastPain - firstPain;
    const deloads = ctx.sessions.filter((s) => s.deloadApplied).length;

    const trendLine =
      painDelta < 0
        ? `Tu dolor de rodilla derecha bajó ${Math.abs(painDelta)} punto(s) desde tu primera sesión (${firstPain} → ${lastPain}/10). ¡Muy buena señal!`
        : painDelta > 0
          ? `Tu dolor de rodilla derecha subió ligeramente (${firstPain} → ${lastPain}/10). Conviene mantener rangos cortos y priorizar Casa 1 esta semana.`
          : `Tu rodilla derecha se mantiene estable en ${lastPain}/10.`;

    return makeReply(
      `Análisis de tu historial (${count} sesiones totales):\n\n` +
        `• **Evolución rodilla:** ${trendLine}\n` +
        `• **Simetría R/L promedio:** ${ctx.readiness.avgSymmetry !== null ? `${ctx.readiness.avgSymmetry}%` : 'Pendiente de sets unilaterales'}\n` +
        `• **Transición Casa → Gym:** ${ctx.readiness.scorePct}% (${ctx.readiness.statusLabel})\n` +
        `• **Sesiones con descarga automática:** ${deloads}\n` +
        `• **Esta semana:** ${ctx.weeklyAdherence.completedCount}/${ctx.weeklyAdherence.targetCount} sesiones.`,
      'progresion'
    );
  }

  // 6. Pain / injury adaptation + stateful follow-up
  if (parsed.intent === 'pain_adjust' || parsed.intent === 'affirmative_followup') {
    const sev = effectivePain ?? (parsed.sharpPain ? 6 : 4);
    const swap = findSwappableExerciseInToday(ctx, effectiveZone);
    const actions: CoachAction[] = [];

    if (sev >= 7 || (parsed.sharpPain && sev >= 5)) {
      actions.push({ type: 'switch_today_mobility', label: 'Cambiar hoy a Movilidad 10m' });
      actions.push({ type: 'postpone_today', label: 'Pasar rutina a mañana' });
      return makeReply(
        `Dolor reportado en rango rojo (${sev}/10${parsed.stairsContext ? ' al bajar escaleras' : ''}) — zona: ${effectiveZone.replace(/_/g, ' ')}.\n\n` +
          '• **Recomendación directa:** pausa las cargas de hoy sobre esa articulación y aplica descarga.\n' +
          '• Si hay hinchazón, bloqueo o pinchazo que no cede en reposo, agenda valoración con un fisioterapeuta.',
        'seguridad',
        actions
      );
    }

    if (swap) {
      actions.push({
        type: 'swap_exercise_in_routine',
        routineId: swap.routineId,
        fromExerciseId: swap.from.id,
        toExerciseId: swap.to.id,
        label: `Cambiar ${swap.from.shortName} → ${swap.to.shortName}`,
      });
    }
    actions.push({ type: 'switch_today_mobility', label: 'Bajar hoy a Movilidad 10m' });
    actions.push({ type: 'open_exercise_guide', exerciseId: swap?.to.id ?? 'tke', label: 'Ver técnica segura' });

    const stairsTip = parsed.stairsContext
      ? 'Al bajar escaleras, baja lento apoyando todo el trípode del pie derecho y evita que la rodilla se meta hacia adentro.\n'
      : '';

    return makeReply(
      `Entendido: molestia moderada (${sev}/10) en ${effectiveZone === 'rodilla_der' ? 'rodilla derecha' : effectiveZone.replace(/_/g, ' ')}.\n` +
        stairsTip +
        (swap
          ? `\nEn tu rutina de hoy detecté **${swap.from.shortName}**, que puede irritar esa zona. Te sugiero cambiarlo por **${swap.to.shortName}** en un toque aquí abajo:`
          : '\nConviene acortar el rango de movimiento, hacer 1 serie menos y mantener el esfuerzo en RPE 5–6/10.'),
      'sustitucion',
      actions
    );
  }

  // 7. Left leg compensation
  if (parsed.intent === 'left_comp') {
    return makeReply(
      'La fatiga en tu pierna izquierda es compensación directa de proteger la derecha:\n' +
        '• En ejercicios unilaterales, **empieza SIEMPRE por el lado derecho**.\n' +
        '• Iguala las repeticiones con la izquierda (no hagas extras aunque pueda más).\n' +
        `• Tu simetría promedio actual: ${ctx.readiness.avgSymmetry !== null ? `${ctx.readiness.avgSymmetry}%` : 'aún sin datos suficientes'}.`,
      'tecnica',
      [{ type: 'open_exercise_guide', exerciseId: 'step_up', label: 'Ver Step-Up bajo' }]
    );
  }

  // 8. Foot tripod
  if (parsed.intent === 'foot_tripod') {
    return makeReply(
      'Apoyo correcto del pie derecho (trípode):\n' +
        '• Siente 3 puntos firmes: talón, base del dedo gordo y base del quinto dedo.\n' +
        '• Eleva sutilmente el arco interno sin doblar los dedos en garra.\n' +
        '• Este control mejora la alineación hacia tu rodilla derecha, cadera y lumbar.',
      'tecnica',
      [{ type: 'open_exercise_guide', exerciseId: 'short_foot', label: 'Ver video Short Foot' }]
    );
  }

  // 9. Shoulder & elbow neutral grip
  if (parsed.intent === 'upper_neutral') {
    return makeReply(
      'Protección para tus antecedentes leves en codo y hombro derecho:\n' +
        '• Prioriza agarre neutro (palmas enfrentadas) en remos y press.\n' +
        '• Mantén los codos a 35–45° del torso, nunca abiertos a 90°.\n' +
        '• Evita llegar al fallo y calienta con Band Pull-Apart.',
      'tecnica',
      [{ type: 'open_exercise_guide', exerciseId: 'band_pull_apart', label: 'Ver Band Pull-Apart' }]
    );
  }

  // 10. Gym readiness
  if (parsed.intent === 'gym_readiness') {
    const r = ctx.readiness;
    return makeReply(
      `Preparación Casa → Gym: **${r.scorePct}%** (${r.statusLabel}).\n` +
        `• Sesiones sólidas en Casa: ${r.qualifyingCasaSessions}/${r.requiredCasaSessions} (dolor <= 3/10 y simetría >= 85%).\n` +
        `• Consejo: ${r.guidance}`,
      'progresion',
      [
        {
          type: 'start_routine',
          routineId: r.isReady ? 'gym_a_pierna' : 'casa_fase_1',
          label: r.isReady ? 'Probar Gym A' : 'Reforzar Casa 1',
        },
      ]
    );
  }

  // 11. Active or named exercise guide
  const matchedEx =
    ctx.exercises.find(
      (e) =>
        normalize(query).includes(normalize(e.shortName)) ||
        normalize(query).includes(normalize(e.name.split('(')[0]))
    ) ?? ctx.activeExercise;

  if (matchedEx && (parsed.intent === 'exercise_info' || normalize(query).includes(normalize(matchedEx.shortName)))) {
    return makeReply(
      `**${matchedEx.name}** (${matchedEx.phaseLabel}):\n` +
        `• Por qué encaja contigo: ${matchedEx.whyForYou}\n` +
        `• Técnica clave: ${matchedEx.executionCues[0]}\n` +
        `• Evita: ${matchedEx.avoidMistakes[0]}`,
      'tecnica',
      [{ type: 'open_exercise_guide', exerciseId: matchedEx.id, label: `Ver guía y video` }]
    );
  }

  // 12. Smart context-aware fallback
  return makeReply(
    `Ahora estás en **Semana ${ctx.todayPlan.weekNumber}** (${ctx.todayPlan.label}). Puedo ayudarte con:\n` +
      '• Decirte qué te toca hoy y por qué.\n' +
      '• Sustituir un ejercicio si te molesta la rodilla (dime del 0 al 10).\n' +
      '• Reacomodar tu día a mañana o bajar a Movilidad 10m.\n' +
      '• Armar una semana de 2, 3, 4 o 5 días con recordatorios.\n' +
      '• Analizar tu evolución real y simetría R/L.\n\n' +
      'Tip: Si quieres conversación abierta estilo ChatGPT, toca **"Potenciar con Gemini"** arriba (usa una clave gratis de Google AI Studio).',
    'general',
    ctx.todayPlan.routineId
      ? [{ type: 'start_routine', routineId: ctx.todayPlan.routineId, label: 'Ver rutina de hoy' }]
      : []
  );
}

function buildGeminiSystemPrompt(ctx: SmartCoachContext): string {
  const recentSummary = ctx.sessions.slice(-5).map((s) => {
    const ci = s.postCheckIn ?? s.preCheckIn;
    return {
      date: s.completedAt.slice(0, 10),
      routine: s.routineTitle,
      fatigue: ci.globalFatigue,
      rightKneePain: ci.rightKneePain,
      lumbarPain: ci.lumbarPain,
      symmetry: s.symmetryScore,
      deload: s.deloadApplied,
    };
  });

  return [
    'Eres KineFuerza Coach, un asistente personal experto en entrenamiento conservador y biomecánica en español neutro/cercano.',
    'Perfil del usuario:',
    '- Lesión de rodilla derecha (~3 años, manejo incompleto).',
    '- Problemas biomecánicos lado derecho: rodilla, cadera, apoyo de pie (arco/trípode); molestias leves pasadas en codo y hombro derecho.',
    '- Zona lumbar sensible / posible escoliosis leve; fatiga compensatoria en pierna izquierda.',
    '- Antecedente de tirón nervioso en la pierna izquierda al flexionar el tronco para tocar los pies (PROHIBIR estiramientos de flexión lumbar agresiva).',
    'Regla de seguridad: nunca sustituyes diagnóstico de fisioterapeuta; ante dolor agudo >=7/10 o irradiación nerviosa indica detener carga y consultar profesional.',
    `Contexto vivo del usuario: Semana ${ctx.todayPlan.weekNumber} (${ctx.todayPlan.blockTitle}). Plan de hoy: ${ctx.todayPlan.label} (id: ${ctx.todayPlan.routineId ?? 'ninguno'}). Adherencia semanal: ${ctx.weeklyAdherence.completedCount}/${ctx.weeklyAdherence.targetCount}. Preparación Gym: ${ctx.readiness.scorePct}%.`,
    `Últimas sesiones: ${JSON.stringify(recentSummary)}.`,
    'Responde SIEMPRE en JSON estricto con este esquema:',
    '{"reply":"texto conciso y práctico en español con viñetas si ayuda","tag":"seguridad|sustitucion|tecnica|progresion|calendario|general","actionType":"none|switch_today_mobility|postpone_today|start_today|open_exercise","exerciseId":""}',
  ].join('\n');
}

export async function askCoach(
  query: string,
  ctx: SmartCoachContext,
  aiConfig: AiCoachConfig,
  transport: CoachTransport = { fetch: (u, i) => fetch(u, i) }
): Promise<SmartCoachResult> {
  const localFallback = askSmartLocalCoach(query, ctx, aiConfig.memory);

  if (!aiConfig.preferGemini || !aiConfig.geminiApiKey.trim()) {
    return localFallback;
  }

  const model = aiConfig.model || 'gemini-2.5-flash';
  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
    model
  )}:generateContent?key=${encodeURIComponent(aiConfig.geminiApiKey.trim())}`;

  const historyTurns = aiConfig.chatHistory.slice(-8).map((m) => ({
    role: m.role === 'user' ? 'user' : 'model',
    parts: [{ text: m.text }],
  }));

  try {
    const res = await transport.fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        system_instruction: { parts: [{ text: buildGeminiSystemPrompt(ctx) }] },
        contents: [...historyTurns, { role: 'user', parts: [{ text: query }] }],
        generationConfig: {
          temperature: 0.4,
          responseMimeType: 'application/json',
        },
      }),
    });

    if (!res.ok) {
      return {
        ...localFallback,
        message: {
          ...localFallback.message,
          text: `${localFallback.message.text}\n\n_(No se pudo conectar con Gemini HTTP ${res.status}; respondí en modo local.)_`,
        },
      };
    }

    const data = (await res.json()) as {
      candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
    };
    const rawText = data.candidates?.[0]?.content?.parts?.[0]?.text ?? '';
    if (!rawText) return localFallback;

    let replyText = rawText;
    let tag: CoachChatMessage['tag'] = 'ia_gemini';
    const actions: CoachAction[] = [];

    try {
      const parsed = JSON.parse(rawText) as {
        reply?: string;
        tag?: CoachChatMessage['tag'];
        actionType?: string;
        exerciseId?: string;
      };
      if (parsed.reply) replyText = parsed.reply;
      if (parsed.tag) tag = parsed.tag;
      if (parsed.actionType === 'switch_today_mobility') {
        actions.push({ type: 'switch_today_mobility', label: 'Cambiar hoy a Movilidad 10m' });
      } else if (parsed.actionType === 'postpone_today') {
        actions.push({ type: 'postpone_today', label: 'Pasar hoy a mañana' });
      } else if (parsed.actionType === 'start_today' && ctx.todayPlan.routineId) {
        actions.push({
          type: 'start_routine',
          routineId: ctx.todayPlan.routineId,
          label: 'Iniciar rutina de hoy',
        });
      } else if (parsed.actionType === 'open_exercise' && parsed.exerciseId) {
        const exists = ctx.exercises.some((e) => e.id === parsed.exerciseId);
        if (exists) {
          actions.push({
            type: 'open_exercise_guide',
            exerciseId: parsed.exerciseId,
            label: 'Ver guía y video',
          });
        }
      }
    } catch {
      // Plain text response fallback
    }

    return {
      nextMemory: localFallback.nextMemory,
      message: {
        id: `gem_${Date.now()}`,
        role: 'bot',
        text: replyText,
        tag,
        engine: 'gemini',
        actions: actions.length > 0 ? actions : undefined,
        timestamp: new Date().toISOString(),
      },
    };
  } catch {
    return {
      ...localFallback,
      message: {
        ...localFallback.message,
        text: `${localFallback.message.text}\n\n_(Sin internet para Gemini; respondí al instante con tu Coach local.)_`,
      },
    };
  }
}
