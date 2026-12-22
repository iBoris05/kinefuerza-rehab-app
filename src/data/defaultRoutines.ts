import type { Routine } from '../types/rehab';

export const MOBILITY_ROUTINE_ID = 'casa_movilidad_10m';

export const DEFAULT_ROUTINES: Routine[] = [
  {
    id: MOBILITY_ROUTINE_ID,
    title: 'Movilidad y Descompresión · 10 min',
    subtitle: 'Recuperación activa suave para días intermedios o de mucha fatiga.',
    environment: 'casa',
    phaseOrder: 0,
    estimatedMinutes: 10,
    focusSummary: 'Cero impacto articular y cero flexión lumbar agresiva.',
    items: [
      { exerciseId: 'short_foot', sets: 2, repsOrSec: 15, restSec: 30 },
      { exerciseId: 'glute_bridge', sets: 2, repsOrSec: 10, restSec: 40 },
      { exerciseId: 'bird_dog', sets: 2, repsOrSec: 6, restSec: 40 },
      { exerciseId: 'band_pull_apart', sets: 2, repsOrSec: 12, restSec: 30 },
    ],
  },
  {
    id: 'casa_fase_1',
    title: 'Casa 1 · Base Articular y Pisada',
    subtitle: 'Activa arco derecho, rodilla sin impacto, glúteo y columna neutra.',
    environment: 'casa',
    phaseOrder: 1,
    estimatedMinutes: 22,
    focusSummary: 'Prioriza calidad sobre fatiga. Ideal para empezar 3–4 días/semana.',
    items: [
      { exerciseId: 'short_foot', sets: 3, repsOrSec: 15, restSec: 40 },
      { exerciseId: 'tke', sets: 3, repsOrSec: 12, restSec: 50 },
      { exerciseId: 'glute_bridge', sets: 3, repsOrSec: 10, restSec: 55 },
      { exerciseId: 'clamshell', sets: 3, repsOrSec: 12, restSec: 45 },
      { exerciseId: 'bird_dog', sets: 3, repsOrSec: 8, restSec: 50 },
    ],
  },
  {
    id: 'casa_fase_2',
    title: 'Casa 2 · Control Unilateral',
    subtitle: 'Reduce la compensación izquierda y fortalece cuádriceps/gemelo derecho.',
    environment: 'casa',
    phaseOrder: 2,
    estimatedMinutes: 26,
    focusSummary: 'Avanza aquí cuando completes Casa 1 con dolor <= 3/10.',
    items: [
      { exerciseId: 'short_foot', sets: 2, repsOrSec: 15, restSec: 35 },
      { exerciseId: 'spanish_squat', sets: 3, repsOrSec: 25, restSec: 75 },
      { exerciseId: 'step_up', sets: 3, repsOrSec: 8, restSec: 65 },
      { exerciseId: 'side_plank', sets: 3, repsOrSec: 18, restSec: 50 },
      { exerciseId: 'calf_raise', sets: 3, repsOrSec: 12, restSec: 45 },
    ],
  },
  {
    id: 'casa_fase_3',
    title: 'Casa 3 · Torso y Pre-Gym',
    subtitle: 'Agarre neutro para hombro/codo derecho y core anti-extensión.',
    environment: 'casa',
    phaseOrder: 3,
    estimatedMinutes: 20,
    focusSummary: 'Alterna con Fase 1 o 2 para preparar la vuelta al gimnasio.',
    items: [
      { exerciseId: 'band_pull_apart', sets: 3, repsOrSec: 15, restSec: 40 },
      { exerciseId: 'band_row', sets: 3, repsOrSec: 12, restSec: 55 },
      { exerciseId: 'dead_bug', sets: 3, repsOrSec: 8, restSec: 50 },
      { exerciseId: 'glute_bridge', sets: 2, repsOrSec: 12, restSec: 50 },
    ],
  },
  {
    id: 'gym_a_pierna',
    title: 'Gym A · Pierna y Cadera Guiada',
    subtitle: 'Máquinas con respaldo que protegen tu lumbar y dosifican la rodilla.',
    environment: 'gym',
    phaseOrder: 1,
    estimatedMinutes: 34,
    focusSummary: 'Empieza con cargas ligeras (RPE 6/10) y rango sin dolor.',
    items: [
      { exerciseId: 'stationary_bike', sets: 1, repsOrSec: 480, restSec: 60 },
      { exerciseId: 'leg_press', sets: 3, repsOrSec: 10, restSec: 90 },
      { exerciseId: 'leg_curl', sets: 3, repsOrSec: 12, restSec: 75 },
      { exerciseId: 'hip_abduction', sets: 3, repsOrSec: 14, restSec: 60 },
      { exerciseId: 'calf_raise', sets: 3, repsOrSec: 12, restSec: 45 },
    ],
  },
  {
    id: 'gym_b_torso',
    title: 'Gym B · Torso Estable y Core',
    subtitle: 'Agarre neutro para cuidar codo/hombro derecho y estabilidad lumbar.',
    environment: 'gym',
    phaseOrder: 2,
    estimatedMinutes: 30,
    focusSummary: 'Complementa Gym A con tracción escapular y anti-rotación.',
    items: [
      { exerciseId: 'cable_row', sets: 3, repsOrSec: 12, restSec: 75 },
      { exerciseId: 'neutral_db_press', sets: 3, repsOrSec: 10, restSec: 80 },
      { exerciseId: 'face_pull', sets: 3, repsOrSec: 15, restSec: 55 },
      { exerciseId: 'pallof_press', sets: 3, repsOrSec: 10, restSec: 55 },
    ],
  },
];

export function cloneDefaultRoutines(): Routine[] {
  return DEFAULT_ROUTINES.map((r) => ({
    ...r,
    items: r.items.map((item) => ({ ...item })),
  }));
}
