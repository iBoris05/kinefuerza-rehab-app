import type { Exercise, GymReadinessResult, PainCheckIn, Routine } from '../types/rehab';

export interface AssistantContext {
  exercises: Exercise[];
  routines: Routine[];
  activeExercise?: Exercise | null;
  latestCheckIn?: PainCheckIn | null;
  readiness: GymReadinessResult;
}

export interface AssistantReply {
  text: string;
  tag: 'seguridad' | 'sustitucion' | 'tecnica' | 'progresion' | 'general';
  suggestedExerciseId?: string;
}

function normalize(input: string): string {
  return input
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim();
}

export const QUICK_ASSISTANT_PROMPTS = [
  '¿Por qué me tira el nervio al bajar?',
  'Me molesta la rodilla derecha hoy',
  'Se me cansa la pierna izquierda',
  '¿Ya estoy listo para el Gym?',
  '¿Cómo apoyo bien el pie derecho?',
  'Consejos para hombro y codo derecho',
];

export function askOfflineAssistant(query: string, ctx: AssistantContext): AssistantReply {
  const q = normalize(query);

  // 1. Nerve / sciatic / touching toes / lumbar flexion red-flag rule (highest priority)
  if (
    q.includes('nervio') ||
    q.includes('ciatic') ||
    q.includes('tocar los pies') ||
    q.includes('tocar pies') ||
    q.includes('corriente') ||
    q.includes('hormigueo') ||
    q.includes('escoliosis') ||
    q.includes('lumbar') ||
    q.includes('espalda baja')
  ) {
    return {
      tag: 'seguridad',
      text:
        'Alerta de protección neural y lumbar: por tu antecedente de tirón nervioso en la pierna izquierda al agacharte, evita por completo estiramientos donde curves la espalda hacia adelante (como intentar tocar tus pies).\n\n' +
        'Qué hacer en su lugar:\n' +
        '• Prioriza columna neutra y estabilidad anti-movimiento: Bird-Dog estilo McGill, Puente de Glúteo y Plancha Lateral sobre rodillas.\n' +
        '• Si aparece corriente, adormecimiento o dolor que baja por la pierna hoy: detén el entrenamiento con carga y agenda valoración con un fisioterapeuta o médico.',
      suggestedExerciseId: 'bird_dog',
    };
  }

  // 2. Right knee pain / injury / substitution
  if (
    q.includes('rodilla') ||
    q.includes('rotula') ||
    q.includes('pinchazo') ||
    q.includes('menisco') ||
    q.includes('sentadilla')
  ) {
    const active = ctx.activeExercise;
    const sub = active?.safeSubstituteId
      ? ctx.exercises.find((e) => e.id === active.safeSubstituteId)
      : ctx.exercises.find((e) => e.id === 'tke');

    const painNote =
      ctx.latestCheckIn && ctx.latestCheckIn.rightKneePain >= 5
        ? `Tu último check-in marcó ${ctx.latestCheckIn.rightKneePain}/10 en la rodilla derecha. `
        : '';

    return {
      tag: 'sustitucion',
      text:
        `${painNote}Para cuidar tu rodilla derecha (lesión previa no tratada):\n` +
        '• Regla del semáforo: 0–3/10 sin pinchazo = continuar con control; 4–6/10 = bajar rango y series; >=7/10 o pinchazo agudo = detener.\n' +
        `• Sustitución recomendada hoy: ${sub ? sub.name : 'Extensión Terminal de Rodilla con Banda (TKE)'} — activa el cuádriceps con mucha menor compresión articular.\n` +
        '• Vigila que la rodilla nunca colapse hacia adentro; apoya firme el trípode del pie derecho.',
      suggestedExerciseId: sub?.id ?? 'tke',
    };
  }

  // 3. Left leg compensatory fatigue / asymmetry
  if (
    q.includes('izquierda') ||
    q.includes('compensa') ||
    q.includes('asimetria') ||
    q.includes('desbalance')
  ) {
    return {
      tag: 'tecnica',
      text:
        'Es muy común que la pierna izquierda se canse más porque lleva años compensando la lesión de tu lado derecho.\n\n' +
        'Cómo corregirlo en la app:\n' +
        '• En ejercicios unilaterales (Trípode, TKE, Almeja, Step-Up bajo), empieza SIEMPRE por el lado derecho.\n' +
        '• Registra cuántas repeticiones limpias hace la derecha y haz exactamente el mismo número con la izquierda, aunque la izquierda sienta que podría hacer más.\n' +
        '• Usa el botón "¿Molestia o tirón?" y el indicador de Simetría en Evolución para acercarte al 85–95%.',
      suggestedExerciseId: 'step_up',
    };
  }

  // 4. Right foot placement / tripod / arch
  if (
    q.includes('pie') ||
    q.includes('arco') ||
    q.includes('pisada') ||
    q.includes('tobillo') ||
    q.includes('tripode')
  ) {
    return {
      tag: 'tecnica',
      text:
        'El apoyo del pie derecho es la base de toda la cadena (tobillo → rodilla → cadera → lumbar):\n' +
        '• Imagina 3 tornillos en el suelo: talón, base del dedo gordo y base del dedo pequeño.\n' +
        '• Eleva sutilmente el arco sin encoger ni clavar los dedos en garra.\n' +
        '• Antes de hacer TKE, Step-Up o Prensa en el Gym, activa 10 segundos este apoyo con el pie derecho descalzo o calzado firme.',
      suggestedExerciseId: 'short_foot',
    };
  }

  // 5. Right shoulder / elbow mild history
  if (
    q.includes('hombro') ||
    q.includes('codo') ||
    q.includes('brazo') ||
    q.includes('agarre') ||
    q.includes('torso')
  ) {
    return {
      tag: 'tecnica',
      text:
        'Para tus molestias leves previas en hombro y codo derechos:\n' +
        '• Usa siempre agarre neutro (palmas enfrentadas) en remos y press con mancuernas.\n' +
        '• Mantén los codos cerca de los costados (35–45° del torso), nunca abiertos a 90°.\n' +
        '• Calienta primero con Band Pull-Apart o Face Pull ligero y evita llegar al fallo muscular.',
      suggestedExerciseId: 'band_pull_apart',
    };
  }

  // 6. Home vs Gym transition / readiness
  if (
    q.includes('gym') ||
    q.includes('gimnasio') ||
    q.includes('listo') ||
    q.includes('avanzar') ||
    q.includes('fase') ||
    q.includes('casa')
  ) {
    const r = ctx.readiness;
    return {
      tag: 'progresion',
      text:
        `Estado actual de transición Casa → Gym: ${r.scorePct}% (${r.statusLabel}).\n` +
        `• Sesiones sólidas en Casa: ${r.qualifyingCasaSessions}/${r.requiredCasaSessions} (dolor <= 3/10, sin tirón neural y simetría >= 85%).\n` +
        `• Recomendación: ${r.guidance}\n` +
        '• Cuando vayas al Gym, arranca con Gym A (bici + prensa rango corto + curl sentado) y Gym B (polea agarre neutro + press neutro + Pallof).',
      suggestedExerciseId: r.isReady ? 'leg_press' : 'short_foot',
    };
  }

  // 7. Fatigue / tired / rest day
  if (
    q.includes('fatiga') ||
    q.includes('cansado') ||
    q.includes('sueño') ||
    q.includes('descanso') ||
    q.includes('dolor')
  ) {
    return {
      tag: 'progresion',
      text:
        'Tu objetivo principal es dejar de acumular fatiga y ganar control articular. Si hoy te sientes muy cansado (fatiga >= 8/10):\n' +
        '• Activa la descarga automática en el Check-in Pre-Entreno (baja 1 serie por ejercicio).\n' +
        '• Haz solo Casa 1 (Trípode + TKE + Puente de Glúteo + Bird-Dog) a esfuerzo suave (RPE 5–6/10).\n' +
        '• Más vale 15 minutos sin irritar la rodilla ni la lumbar que forzar una sesión agotadora.',
      suggestedExerciseId: 'glute_bridge',
    };
  }

  // 8. Matching a specific exercise name mentioned by the user
  const matchedEx = ctx.exercises.find(
    (e) =>
      q.includes(normalize(e.shortName)) ||
      q.includes(normalize(e.name.split('(')[0])) ||
      q.includes(normalize(e.id.replace(/_/g, ' ')))
  );
  if (matchedEx) {
    return {
      tag: 'tecnica',
      text:
        `${matchedEx.name} (${matchedEx.phaseLabel}):\n` +
        `• Por qué encaja contigo: ${matchedEx.whyForYou}\n` +
        `• Clave #1: ${matchedEx.executionCues[0]}\n` +
        `• Evita: ${matchedEx.avoidMistakes[0]}\n` +
        `• Video incluido en la guía visual: ${matchedEx.youtubeChannel}.`,
      suggestedExerciseId: matchedEx.id,
    };
  }

  // 9. Explain active exercise if user asks "este ejercicio" / "como se hace"
  if (
    ctx.activeExercise &&
    (q.includes('este') || q.includes('como se hace') || q.includes('ayuda') || q.includes('explica'))
  ) {
    const ex = ctx.activeExercise;
    return {
      tag: 'tecnica',
      text:
        `Estás en "${ex.name}":\n` +
        ex.executionCues.map((c) => `• ${c}`).join('\n') +
        `\n\nEvita: ${ex.avoidMistakes[0]}`,
      suggestedExerciseId: ex.id,
    };
  }

  // 10. Friendly offline fallback
  return {
    tag: 'general',
    text:
      'Soy tu asistente local offline (sin APIs externas). Puedo ayudarte con:\n' +
      '• Dolor o sustitución para tu rodilla derecha.\n' +
      '• Cuidados lumbares y por qué evitar tocar los pies (tensión neural).\n' +
      '• Fatiga compensatoria en la pierna izquierda y apoyo del pie derecho.\n' +
      '• Cuándo pasar de Casa a Gym y ajustes para codo/hombro derecho.\n\n' +
      'Recuerda: esta guía apoya tu entrenamiento diario y no reemplaza una evaluación fisioterapéutica.',
  };
}
