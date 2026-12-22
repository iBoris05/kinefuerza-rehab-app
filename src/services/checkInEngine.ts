import type {
  Exercise,
  GymReadinessResult,
  IntraCheckInEvaluation,
  PainCheckIn,
  PreCheckInEvaluation,
  RoutineExerciseItem,
  SetLog,
  SymmetrySummary,
  WorkoutSession,
} from '../types/rehab';

export function evaluatePreCheckIn(checkIn: PainCheckIn): PreCheckInEvaluation {
  const maxJointPain = Math.max(
    checkIn.rightKneePain,
    checkIn.lumbarPain,
    checkIn.rightHipFootPain,
    checkIn.rightUpperPain
  );

  const warnings: string[] = [];

  if (checkIn.nerveRadiation) {
    warnings.push(
      'Evita estrictamente estiramientos de flexión lumbar (agacharte a tocar los pies).'
    );
  }
  if (checkIn.leftLegFatigue >= 6) {
    warnings.push(
      'Fatiga alta en pierna izquierda: prioriza ejercicios bilaterales o descarga el lado derecho antes de igualar.'
    );
  }
  if (checkIn.rightKneePain >= 5) {
    warnings.push(
      'Rodilla derecha sensible hoy: usa rango corto sin dolor (sin sentadillas profundas ni rebotes).'
    );
  }
  if (checkIn.rightUpperPain >= 4) {
    warnings.push(
      'Antecedente en codo/hombro derecho activo: usa agarre neutro estricto y carga ligera.'
    );
  }

  if (checkIn.nerveRadiation || maxJointPain >= 7 || (checkIn.sharpPain && maxJointPain >= 5)) {
    return {
      action: 'stop',
      headline: 'Priorizar calma y descarga hoy',
      message: checkIn.nerveRadiation
        ? 'Reportaste tirón o irradiación neural. Se recomienda detener ejercicios de carga hoy, evitar flexionar la columna al frente y consultar a un fisioterapeuta si el síntoma persiste.'
        : 'El dolor articular supera el umbral seguro (7/10 o pinchazo agudo). Hoy no conviene entrenar con carga: descansa la zona y registra la evolución.',
      warnings,
      reduceSetsBy: 99,
    };
  }

  if (checkIn.globalFatigue >= 8 || maxJointPain >= 4 || checkIn.leftLegFatigue >= 7) {
    return {
      action: 'deload',
      headline: 'Sesión adaptada (Descarga automática)',
      message:
        'Se reducirá 1 serie por ejercicio (mínimo 1 serie) y se sustituirán ejercicios de mayor demanda de rodilla o columna si es necesario.',
      warnings,
      reduceSetsBy: 1,
    };
  }

  return {
    action: 'continue',
    headline: 'Listo para entrenar con control',
    message:
      'Tus valores están dentro del rango verde (0–3/10). Respeta las pausas, el apoyo en trípode y para de inmediato ante cualquier pinchazo.',
    warnings,
    reduceSetsBy: 0,
  };
}

export function applyDeloadToItems(
  items: RoutineExerciseItem[],
  exercises: Exercise[],
  reduceSetsBy: number,
  preCheckIn: PainCheckIn
): { items: RoutineExerciseItem[]; substitutedMap: Record<string, string> } {
  const substitutedMap: Record<string, string> = {};
  const byId = Object.fromEntries(exercises.map((e) => [e.id, e]));

  const nextItems = items.map((item) => {
    let targetId = item.exerciseId;
    const ex = byId[targetId];
    if (
      ex &&
      ex.safeSubstituteId &&
      ((preCheckIn.rightKneePain >= 5 && ex.targetZones.includes('rodilla_der') && ex.id !== 'tke' && ex.id !== 'short_foot') ||
        (preCheckIn.lumbarPain >= 5 && ex.targetZones.includes('lumbar') && ex.id !== 'bird_dog' && ex.id !== 'glute_bridge'))
    ) {
      substitutedMap[ex.safeSubstituteId] = ex.id;
      targetId = ex.safeSubstituteId;
    }

    return {
      ...item,
      exerciseId: targetId,
      sets: Math.max(1, item.sets - reduceSetsBy),
    };
  });

  return { items: nextItems, substitutedMap };
}

export function evaluateIntraCheckIn(
  exercise: Exercise,
  painLevel: number,
  sharpPain: boolean,
  nerveRadiation: boolean,
  exercises: Exercise[]
): IntraCheckInEvaluation {
  if (nerveRadiation || painLevel >= 7) {
    return {
      decision: 'stop_exercise',
      headline: 'Detener ejercicio de inmediato',
      message: nerveRadiation
        ? 'Se detectó tensión o tirón neural. Corta este movimiento ahora mismo, mantén columna neutra (nada de tocar los pies) y pasa a reposo o al siguiente ejercicio sin carga lumbar.'
        : 'Dolor alto (>= 7/10). Por seguridad se detiene este ejercicio para no agravar la articulación.',
      substituteExerciseId: null,
    };
  }

  if (sharpPain || painLevel >= 4) {
    const sub = exercise.safeSubstituteId
      ? exercises.find((e) => e.id === exercise.safeSubstituteId)
      : undefined;

    if (sub) {
      return {
        decision: 'substitute',
        headline: `Cambiar a variante segura: ${sub.shortName}`,
        message: sharpPain
          ? `Ante pinchazo en "${exercise.shortName}", reemplázalo por "${sub.name}" para seguir activando sin irritar la articulación.`
          : `Dolor moderado (${painLevel}/10). Se recomienda cambiar "${exercise.shortName}" por "${sub.name}" y mantener rango cómodo.`,
        substituteExerciseId: sub.id,
      };
    }

    return {
      decision: 'skip_exercise',
      headline: 'Saltar este ejercicio por hoy',
      message: `No hay sustituto más suave configurado para "${exercise.shortName}". Pasa al siguiente ejercicio sin molestia.`,
      substituteExerciseId: null,
    };
  }

  return {
    decision: 'continue',
    headline: 'Puedes continuar con atención',
    message:
      'Molestia leve (<= 3/10) sin pinchazo ni tirón neural. Reduce velocidad, controla la técnica y vigila que no aumente en la siguiente serie.',
    substituteExerciseId: null,
  };
}

export function calculateSymmetrySummary(setLogs: SetLog[]): SymmetrySummary {
  const unilateral = setLogs.filter(
    (log) => typeof log.leftValue === 'number' && log.leftValue >= 0 && log.rightValue >= 0
  );

  if (unilateral.length === 0) {
    return {
      score: null,
      rightTotal: 0,
      leftTotal: 0,
      rightDeficitPct: null,
      leftCompensatoryRpeDiff: null,
      unilateralSetCount: 0,
    };
  }

  let rightTotal = 0;
  let leftTotal = 0;
  let rpeDiffSum = 0;
  let rpeDiffCount = 0;

  for (const log of unilateral) {
    rightTotal += log.rightValue;
    leftTotal += log.leftValue ?? 0;
    if (typeof log.leftRpe === 'number') {
      rpeDiffSum += log.leftRpe - log.rightRpe;
      rpeDiffCount += 1;
    }
  }

  const maxSide = Math.max(rightTotal, leftTotal);
  const minSide = Math.min(rightTotal, leftTotal);
  const score = maxSide > 0 ? Math.round((minSide / maxSide) * 100) : 100;
  const rightDeficitPct =
    leftTotal > 0 ? Math.round(((leftTotal - rightTotal) / leftTotal) * 100) : 0;

  return {
    score,
    rightTotal,
    leftTotal,
    rightDeficitPct,
    leftCompensatoryRpeDiff:
      rpeDiffCount > 0 ? Number((rpeDiffSum / rpeDiffCount).toFixed(1)) : null,
    unilateralSetCount: unilateral.length,
  };
}

export function evaluateGymReadiness(sessions: WorkoutSession[]): GymReadinessResult {
  const requiredCasaSessions = 6;
  const casaSessions = sessions.filter((s) => s.environment === 'casa');

  const qualifying = casaSessions.filter((s) => {
    const postPain = s.postCheckIn
      ? Math.max(
          s.postCheckIn.rightKneePain,
          s.postCheckIn.lumbarPain,
          s.postCheckIn.rightHipFootPain
        )
      : Math.max(
          s.preCheckIn.rightKneePain,
          s.preCheckIn.lumbarPain,
          s.preCheckIn.rightHipFootPain
        );
    const hasNerve = Boolean(s.preCheckIn.nerveRadiation || s.postCheckIn?.nerveRadiation);
    const symOk = s.symmetryScore === null || s.symmetryScore >= 85;
    return postPain <= 3 && !hasNerve && symOk;
  });

  const painValues = casaSessions.map((s) => {
    const ci = s.postCheckIn ?? s.preCheckIn;
    return Math.max(ci.rightKneePain, ci.lumbarPain, ci.rightHipFootPain);
  });
  const symValues = casaSessions
    .map((s) => s.symmetryScore)
    .filter((v): v is number => v !== null);

  const avgPain =
    painValues.length > 0
      ? Number((painValues.reduce((a, b) => a + b, 0) / painValues.length).toFixed(1))
      : null;
  const avgSymmetry =
    symValues.length > 0
      ? Math.round(symValues.reduce((a, b) => a + b, 0) / symValues.length)
      : null;

  const scorePct = Math.min(100, Math.round((qualifying.length / requiredCasaSessions) * 100));
  const isReady = qualifying.length >= requiredCasaSessions;

  let statusLabel = 'Construyendo base en casa';
  let guidance =
    'Completa al menos 6 sesiones en Casa con dolor <= 3/10 y simetría >= 85% antes de exigir más carga en Gym.';

  if (isReady) {
    statusLabel = 'Listo para transición gradual a Gym';
    guidance =
      'Ya cumpliste la base de seguridad. Puedes iniciar Gym A/B con cargas ligeras (RPE 6/10) y respaldo lumbar.';
  } else if (scorePct >= 50) {
    statusLabel = 'Buen avance hacia el Gym';
    guidance = `Llevas ${qualifying.length} de ${requiredCasaSessions} sesiones sólidas en Casa. Mantén el foco en el lado derecho y la columna neutra.`;
  }

  return {
    scorePct,
    isReady,
    qualifyingCasaSessions: qualifying.length,
    requiredCasaSessions,
    avgPain,
    avgSymmetry,
    statusLabel,
    guidance,
  };
}

export function generatePhysioReport(
  sessions: WorkoutSession[],
  readiness: GymReadinessResult
): string {
  const recent = sessions.slice(-10).reverse();
  const lines: string[] = [
    '====================================================',
    'INFORME DE EVOLUCIÓN — KINEFUERZA (BITÁCORA PERSONAL)',
    '====================================================',
    'Aviso: Este registro es una ayuda de entrenamiento seguro y NO sustituye valoración ni diagnóstico fisioterapéutico.',
    '',
    'PERFIL BIOMECÁNICO REGISTRADO:',
    '- Lesión previa: Rodilla derecha (~3 años, manejo incompleto).',
    '- Cadena derecha: Rodilla, cadera, apoyo de pie derecho; antecedentes leves en codo y hombro derecho.',
    '- Columna/Compensación: Molestia lumbar, posible escoliosis leve, fatiga compensatoria pierna izquierda y episodio previo de tirón neural al flexionar el tronco.',
    '',
    `RESUMEN GENERAL: ${sessions.length} sesiones totales`,
    `Estado transición Casa -> Gym: ${readiness.statusLabel} (${readiness.scorePct}%)`,
    `Dolor máximo promedio (Casa): ${readiness.avgPain !== null ? `${readiness.avgPain}/10` : 'Sin datos'}`,
    `Simetría derecha/izquierda promedio: ${readiness.avgSymmetry !== null ? `${readiness.avgSymmetry}%` : 'Sin datos'}`,
    '',
    'ÚLTIMAS SESIONES:',
  ];

  if (recent.length === 0) {
    lines.push('- Aún no hay sesiones completadas.');
  } else {
    for (const s of recent) {
      const dateStr = new Date(s.completedAt).toLocaleDateString('es-ES');
      const ci = s.postCheckIn ?? s.preCheckIn;
      const flags: string[] = [];
      if (s.deloadApplied) flags.push('descarga');
      if (s.preCheckIn.nerveRadiation || s.postCheckIn?.nerveRadiation) flags.push('ALERTA NERVIO');
      if (s.preCheckIn.sharpPain || s.postCheckIn?.sharpPain) flags.push('pinchazo');
      lines.push(
        `- ${dateStr} | ${s.routineTitle} (${s.environment.toUpperCase()}) | Fatiga ${ci.globalFatigue}/10 | Rodilla der. ${ci.rightKneePain}/10 | Lumbar ${ci.lumbarPain}/10 | Pierna izq. ${ci.leftLegFatigue}/10 | Simetría ${s.symmetryScore !== null ? `${s.symmetryScore}%` : 'N/A'}${flags.length ? ` | [${flags.join(', ')}]` : ''}`
      );
    }
  }

  return lines.join('\n');
}
