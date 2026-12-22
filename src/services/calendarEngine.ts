import { MOBILITY_ROUTINE_ID } from '../data/defaultRoutines';
import type {
  CalendarConfig,
  CalendarTrackMode,
  Routine,
  WorkoutSession,
} from '../types/rehab';

export const WEEKDAY_SHORT = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'];
export const WEEKDAY_INITIAL = ['D', 'L', 'M', 'X', 'J', 'V', 'S'];
// Monday-first ordering for UI grids and weekday pickers
export const MONDAY_FIRST_DAYS = [1, 2, 3, 4, 5, 6, 0];

export const MONTH_NAMES_ES = [
  'Enero',
  'Febrero',
  'Marzo',
  'Abril',
  'Mayo',
  'Junio',
  'Julio',
  'Agosto',
  'Septiembre',
  'Octubre',
  'Noviembre',
  'Diciembre',
];

export interface RoadmapBlock {
  blockNumber: number;
  weeksLabel: string;
  title: string;
  description: string;
  environmentTag: string;
  minWeek: number;
  maxWeek: number | null;
}

export interface DayPlan {
  dateKey: string;
  weekNumber: number;
  blockNumber: number;
  blockTitle: string;
  type: 'routine' | 'mobility' | 'rest';
  routineId: string | null;
  routine: Routine | null;
  completedSession: WorkoutSession | null;
  isToday: boolean;
  isPast: boolean;
  isPostponed: boolean;
  isOverride: boolean;
  label: string;
  subtitle: string;
}

export interface WeeklyAdherence {
  weekNumber: number;
  completedCount: number;
  targetCount: number;
  mobilityCompletedCount: number;
  pct: number;
}

export function toLocalDateKey(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function parseLocalDateKey(dateKey: string): Date {
  const [y, m, d] = dateKey.split('-').map((n) => Number(n));
  return new Date(y, (m || 1) - 1, d || 1, 12, 0, 0, 0);
}

export function addDaysToKey(dateKey: string, deltaDays: number): string {
  const d = parseLocalDateKey(dateKey);
  d.setDate(d.getDate() + deltaDays);
  return toLocalDateKey(d);
}

export function diffDays(fromKey: string, toKey: string): number {
  const a = parseLocalDateKey(fromKey);
  const b = parseLocalDateKey(toKey);
  const ms = b.getTime() - a.getTime();
  return Math.round(ms / 86_400_000);
}

export function formatLongDateEs(dateKey: string): string {
  const d = parseLocalDateKey(dateKey);
  const weekday = ['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado'][
    d.getDay()
  ];
  return `${weekday} ${d.getDate()} de ${MONTH_NAMES_ES[d.getMonth()].toLowerCase()}`;
}

export function createDefaultCalendarConfig(today: Date = new Date()): CalendarConfig {
  return {
    startDate: toLocalDateKey(today),
    trainingDays: [1, 3, 5, 6], // Lun, Mié, Vie, Sáb
    includeMobilityDays: true,
    trackMode: 'auto_progresivo',
    dayOverrides: {},
  };
}

export function getRoadmapBlocks(trackMode: CalendarTrackMode): RoadmapBlock[] {
  if (trackMode === 'solo_casa') {
    return [
      {
        blockNumber: 1,
        weeksLabel: 'Sem 1–2',
        title: 'Despertar articular y pisada',
        description: 'Base suave en casa: trípode podal, TKE, glúteo y columna neutra.',
        environmentTag: 'Casa',
        minWeek: 1,
        maxWeek: 2,
      },
      {
        blockNumber: 2,
        weeksLabel: 'Sem 3–4',
        title: 'Estabilidad unilateral',
        description: 'Reduce la compensación izquierda y consolida fuerza sin impacto.',
        environmentTag: 'Casa',
        minWeek: 3,
        maxWeek: 4,
      },
      {
        blockNumber: 3,
        weeksLabel: 'Sem 5–6',
        title: 'Torso protegido y resistencia',
        description: 'Mayor volumen controlado en casa cuidando codo y hombro derecho.',
        environmentTag: 'Casa',
        minWeek: 5,
        maxWeek: 6,
      },
      {
        blockNumber: 4,
        weeksLabel: 'Sem 7+',
        title: 'Mantenimiento y fuerza en casa',
        description: 'Rotación continua sostenible a largo plazo (meses).',
        environmentTag: 'Casa',
        minWeek: 7,
        maxWeek: null,
      },
    ];
  }

  return [
    {
      blockNumber: 1,
      weeksLabel: 'Sem 1–2',
      title: 'Despertar articular y pisada',
      description: 'Base suave en casa para reactivar rodilla derecha y proteger lumbar.',
      environmentTag: 'Casa',
      minWeek: 1,
      maxWeek: 2,
    },
    {
      blockNumber: 2,
      weeksLabel: 'Sem 3–4',
      title: 'Estabilidad unilateral',
      description: 'Control derecho vs izquierdo y fuerza de cuádriceps sin impacto.',
      environmentTag: 'Casa',
      minWeek: 3,
      maxWeek: 4,
    },
    {
      blockNumber: 3,
      weeksLabel: 'Sem 5–6',
      title: 'Puente pre-gym',
      description: 'Introduce Gym A (espalda apoyada) combinado con sesiones en casa.',
      environmentTag: 'Casa + Gym',
      minWeek: 5,
      maxWeek: 6,
    },
    {
      blockNumber: 4,
      weeksLabel: 'Sem 7+',
      title: 'Fuerza segura continua',
      description: 'Alterna Gym A/B con soporte unilateral en casa mes tras mes.',
      environmentTag: 'Gym + Casa',
      minWeek: 7,
      maxWeek: null,
    },
  ];
}

function getBlockInfo(
  weekNumber: number,
  trackMode: CalendarTrackMode
): { blockNumber: number; blockTitle: string; cycle: string[] } {
  const effectiveWeek = trackMode === 'transicion_gym' ? Math.max(5, weekNumber + 4) : weekNumber;

  if (effectiveWeek <= 2) {
    return {
      blockNumber: 1,
      blockTitle: 'Bloque 1 · Despertar articular y pisada',
      cycle: ['casa_fase_1', 'casa_fase_1', 'casa_fase_3', 'casa_fase_1'],
    };
  }
  if (effectiveWeek <= 4) {
    return {
      blockNumber: 2,
      blockTitle: 'Bloque 2 · Estabilidad unilateral',
      cycle: ['casa_fase_2', 'casa_fase_3', 'casa_fase_2', 'casa_fase_1'],
    };
  }
  if (effectiveWeek <= 6) {
    if (trackMode === 'solo_casa') {
      return {
        blockNumber: 3,
        blockTitle: 'Bloque 3 · Torso protegido y resistencia',
        cycle: ['casa_fase_2', 'casa_fase_3', 'casa_fase_2', 'casa_fase_3'],
      };
    }
    return {
      blockNumber: 3,
      blockTitle: 'Bloque 3 · Puente pre-gym',
      cycle: ['casa_fase_2', 'casa_fase_3', 'gym_a_pierna', 'casa_fase_1'],
    };
  }

  if (trackMode === 'solo_casa') {
    return {
      blockNumber: 4,
      blockTitle: 'Bloque 4 · Mantenimiento en casa',
      cycle: ['casa_fase_2', 'casa_fase_3', 'casa_fase_1', 'casa_fase_2'],
    };
  }

  // Alternate lead Gym A / Gym B across odd/even weeks for balanced multi-month progress
  const isOdd = weekNumber % 2 === 1;
  return {
    blockNumber: 4,
    blockTitle: 'Bloque 4 · Fuerza segura continua',
    cycle: isOdd
      ? ['gym_a_pierna', 'gym_b_torso', 'casa_fase_2', 'gym_a_pierna']
      : ['gym_b_torso', 'gym_a_pierna', 'casa_fase_2', 'gym_b_torso'],
  };
}

function findSessionForDate(dateKey: string, sessions: WorkoutSession[]): WorkoutSession | null {
  const matches = sessions.filter((s) => toLocalDateKey(new Date(s.completedAt)) === dateKey);
  if (matches.length === 0) return null;
  return matches[matches.length - 1];
}

export function getDayPlan(
  dateKey: string,
  config: CalendarConfig,
  routines: Routine[],
  sessions: WorkoutSession[],
  todayKey: string = toLocalDateKey(new Date())
): DayPlan {
  const daysSinceStart = diffDays(config.startDate, dateKey);
  const weekNumber = daysSinceStart >= 0 ? Math.floor(daysSinceStart / 7) + 1 : 1;
  const { blockNumber, blockTitle, cycle } = getBlockInfo(weekNumber, config.trackMode);
  const dayOfWeek = parseLocalDateKey(dateKey).getDay();
  const completedSession = findSessionForDate(dateKey, sessions);
  const isToday = dateKey === todayKey;
  const isPast = dateKey < todayKey;
  const byId = Object.fromEntries(routines.map((r) => [r.id, r]));

  const override = config.dayOverrides[dateKey];
  if (override) {
    if (override.type === 'rest' || override.type === 'postponed') {
      return {
        dateKey,
        weekNumber,
        blockNumber,
        blockTitle,
        type: 'rest',
        routineId: null,
        routine: null,
        completedSession,
        isToday,
        isPast,
        isPostponed: override.type === 'postponed',
        isOverride: true,
        label: override.type === 'postponed' ? 'Reprogramado para mañana' : 'Descanso elegido',
        subtitle: override.note ?? 'Escucha a tu cuerpo; retoma con suavidad en tu próxima sesión.',
      };
    }

    if (override.type === 'mobility') {
      const mob = byId[MOBILITY_ROUTINE_ID] ?? routines[0] ?? null;
      return {
        dateKey,
        weekNumber,
        blockNumber,
        blockTitle,
        type: 'mobility',
        routineId: mob?.id ?? null,
        routine: mob,
        completedSession,
        isToday,
        isPast,
        isPostponed: false,
        isOverride: true,
        label: mob?.title ?? 'Movilidad y Descompresión · 10 min',
        subtitle: override.note ?? 'Sesión corta de alivio lumbar, pisada y circulación sin carga.',
      };
    }

    if (override.type === 'routine' && override.routineId && byId[override.routineId]) {
      const r = byId[override.routineId];
      return {
        dateKey,
        weekNumber,
        blockNumber,
        blockTitle,
        type: 'routine',
        routineId: r.id,
        routine: r,
        completedSession,
        isToday,
        isPast,
        isPostponed: false,
        isOverride: true,
        label: r.title,
        subtitle: override.note ?? r.subtitle,
      };
    }
  }

  // Days strictly before startDate show rest unless a session was logged
  if (daysSinceStart < 0 && !completedSession) {
    return {
      dateKey,
      weekNumber: 1,
      blockNumber: 1,
      blockTitle,
      type: 'rest',
      routineId: null,
      routine: null,
      completedSession: null,
      isToday,
      isPast,
      isPostponed: false,
      isOverride: false,
      label: 'Antes del inicio del plan',
      subtitle: 'Puedes cambiar tu día de inicio o iniciar cualquier rutina libremente.',
    };
  }

  // Sort user's training days Monday-first to map slot index deterministically
  const orderedTrainingDays = MONDAY_FIRST_DAYS.filter((d) => config.trainingDays.includes(d));
  const slotIndex = orderedTrainingDays.indexOf(dayOfWeek);

  if (slotIndex >= 0) {
    const routineId = cycle[slotIndex % cycle.length];
    const r = byId[routineId] ?? routines.find((x) => x.id !== MOBILITY_ROUTINE_ID) ?? routines[0] ?? null;
    return {
      dateKey,
      weekNumber,
      blockNumber,
      blockTitle,
      type: 'routine',
      routineId: r?.id ?? null,
      routine: r,
      completedSession,
      isToday,
      isPast,
      isPostponed: false,
      isOverride: false,
      label: r?.title ?? 'Entrenamiento guiado',
      subtitle: r?.subtitle ?? 'Sesión principal progresiva.',
    };
  }

  // Non-training day: mobility on active weekdays (not Sunday) if enabled
  if (config.includeMobilityDays && dayOfWeek !== 0) {
    const mob = byId[MOBILITY_ROUTINE_ID] ?? null;
    return {
      dateKey,
      weekNumber,
      blockNumber,
      blockTitle,
      type: 'mobility',
      routineId: mob?.id ?? null,
      routine: mob,
      completedSession,
      isToday,
      isPast,
      isPostponed: false,
      isOverride: false,
      label: 'Movilidad suave · 10 min',
      subtitle: 'Activa pisada, glúteo y columna neutra sin generar fatiga.',
    };
  }

  return {
    dateKey,
    weekNumber,
    blockNumber,
    blockTitle,
    type: 'rest',
    routineId: null,
    routine: null,
    completedSession,
    isToday,
    isPast,
    isPostponed: false,
    isOverride: false,
    label: 'Descanso y recuperación',
    subtitle: 'Camina suave si te apetece y evita permanecer sentado mucho tiempo seguido.',
  };
}

export interface MonthCell {
  dateKey: string;
  dayOfMonth: number;
  inCurrentMonth: boolean;
  plan: DayPlan;
}

export function buildMonthGrid(
  year: number,
  month: number, // 0..11
  config: CalendarConfig,
  routines: Routine[],
  sessions: WorkoutSession[],
  todayKey: string = toLocalDateKey(new Date())
): MonthCell[] {
  const firstDay = new Date(year, month, 1, 12, 0, 0, 0);
  // Convert JS weekday (0=Sun..6=Sat) to Monday-first offset (0=Mon..6=Sun)
  const startOffset = (firstDay.getDay() + 6) % 7;
  const gridStart = new Date(year, month, 1 - startOffset, 12, 0, 0, 0);

  const cells: MonthCell[] = [];
  for (let i = 0; i < 42; i++) {
    const d = new Date(gridStart);
    d.setDate(gridStart.getDate() + i);
    const dateKey = toLocalDateKey(d);
    cells.push({
      dateKey,
      dayOfMonth: d.getDate(),
      inCurrentMonth: d.getMonth() === month,
      plan: getDayPlan(dateKey, config, routines, sessions, todayKey),
    });
  }
  return cells;
}

export function computeWeeklyAdherence(
  referenceDateKey: string,
  config: CalendarConfig,
  routines: Routine[],
  sessions: WorkoutSession[]
): WeeklyAdherence {
  const ref = parseLocalDateKey(referenceDateKey);
  const mondayOffset = (ref.getDay() + 6) % 7;
  const mondayKey = addDaysToKey(referenceDateKey, -mondayOffset);

  let completedCount = 0;
  let mobilityCompletedCount = 0;
  let targetCount = Math.max(1, config.trainingDays.length);

  for (let i = 0; i < 7; i++) {
    const k = addDaysToKey(mondayKey, i);
    const s = findSessionForDate(k, sessions);
    if (s) {
      if (s.routineId === MOBILITY_ROUTINE_ID) {
        mobilityCompletedCount += 1;
      } else {
        completedCount += 1;
      }
    }
  }

  const todayPlan = getDayPlan(referenceDateKey, config, routines, sessions, referenceDateKey);
  return {
    weekNumber: todayPlan.weekNumber,
    completedCount,
    targetCount,
    mobilityCompletedCount,
    pct: Math.min(100, Math.round((completedCount / targetCount) * 100)),
  };
}
