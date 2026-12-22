import { describe, expect, it, vi } from 'vitest';
import { DEFAULT_ROUTINES, MOBILITY_ROUTINE_ID } from '../data/defaultRoutines';
import {
  addDaysToKey,
  buildMonthGrid,
  computeWeeklyAdherence,
  createDefaultCalendarConfig,
  getDayPlan,
  getRoadmapBlocks,
} from '../services/calendarEngine';
import {
  createDefaultReminderConfig,
  sendTestReminderNotification,
  syncRemindersWithOS,
  type ReminderBridgePlugin,
} from '../services/reminderService';
import type { PainCheckIn, WorkoutSession } from '../types/rehab';

const sampleCi: PainCheckIn = {
  id: 'ci1',
  timestamp: '2026-12-22T18:00:00Z',
  stage: 'pre',
  globalFatigue: 3,
  rightKneePain: 1,
  lumbarPain: 1,
  rightHipFootPain: 0,
  leftLegFatigue: 1,
  rightUpperPain: 0,
  sharpPain: false,
  nerveRadiation: false,
  actionTaken: 'continue',
};

describe('Multi-Week Calendar Engine', () => {
  it('progresses from Casa (Sem 1-4) into Puente Pre-Gym (Sem 5-6) and Gym+Casa (Sem 7+)', () => {
    const startKey = '2026-12-21'; // Monday
    const config = {
      ...createDefaultCalendarConfig(),
      startDate: startKey,
      trainingDays: [1, 3, 5, 6],
      trackMode: 'auto_progresivo' as const,
    };

    const week1Mon = getDayPlan(startKey, config, DEFAULT_ROUTINES, [], startKey);
    expect(week1Mon.weekNumber).toBe(1);
    expect(week1Mon.blockNumber).toBe(1);
    expect(week1Mon.routineId).toBe('casa_fase_1');

    const week3Mon = getDayPlan(addDaysToKey(startKey, 14), config, DEFAULT_ROUTINES, [], startKey);
    expect(week3Mon.weekNumber).toBe(3);
    expect(week3Mon.blockNumber).toBe(2);
    expect(week3Mon.routineId).toBe('casa_fase_2');

    const week5Fri = getDayPlan(addDaysToKey(startKey, 28 + 4), config, DEFAULT_ROUTINES, [], startKey);
    expect(week5Fri.weekNumber).toBe(5);
    expect(week5Fri.blockNumber).toBe(3);
    expect(week5Fri.routineId).toBe('gym_a_pierna');

    const week8Mon = getDayPlan(addDaysToKey(startKey, 49), config, DEFAULT_ROUTINES, [], startKey);
    expect(week8Mon.weekNumber).toBe(8);
    expect(week8Mon.blockNumber).toBe(4);
    expect(week8Mon.routine?.environment).toBe('gym');
  });

  it('assigns mobility days on non-training weekdays and respects solo_casa mode', () => {
    const startKey = '2026-12-21'; // Monday
    const config = {
      ...createDefaultCalendarConfig(),
      startDate: startKey,
      trainingDays: [1, 3, 5],
      includeMobilityDays: true,
      trackMode: 'solo_casa' as const,
    };

    const tue = getDayPlan(addDaysToKey(startKey, 1), config, DEFAULT_ROUTINES, [], startKey);
    expect(tue.type).toBe('mobility');
    expect(tue.routineId).toBe(MOBILITY_ROUTINE_ID);

    const sun = getDayPlan(addDaysToKey(startKey, 6), config, DEFAULT_ROUTINES, [], startKey);
    expect(sun.type).toBe('rest');

    const week8Fri = getDayPlan(addDaysToKey(startKey, 49 + 4), config, DEFAULT_ROUTINES, [], startKey);
    expect(week8Fri.routine?.environment).toBe('casa');
    expect(getRoadmapBlocks('solo_casa')).toHaveLength(4);
  });

  it('builds a 42-cell Monday-first month grid and computes weekly adherence', () => {
    const startKey = '2026-12-21';
    const config = {
      ...createDefaultCalendarConfig(),
      startDate: startKey,
      trainingDays: [1, 3, 5, 6],
    };
    const sessions: WorkoutSession[] = [
      {
        id: 's1',
        routineId: 'casa_fase_1',
        routineTitle: 'Casa 1',
        environment: 'casa',
        startedAt: '2026-12-21T18:00:00',
        completedAt: '2026-12-21T18:22:00',
        deloadApplied: false,
        preCheckIn: sampleCi,
        intraCheckIns: [],
        setLogs: [],
        symmetryScore: 90,
        rightDeficitPct: 10,
        totalDurationSec: 1320,
      },
    ];

    const cells = buildMonthGrid(2026, 11, config, DEFAULT_ROUTINES, sessions, startKey);
    expect(cells).toHaveLength(42);
    const adherence = computeWeeklyAdherence(startKey, config, DEFAULT_ROUTINES, sessions);
    expect(adherence.completedCount).toBe(1);
    expect(adherence.targetCount).toBe(4);
    expect(adherence.pct).toBe(25);
  });
});

describe('Reminder Service (Android native bridge)', () => {
  it('requests permission and schedules native Android workout + posture alarms', async () => {
    const bridge: ReminderBridgePlugin = {
      requestPermission: vi.fn().mockResolvedValue({ granted: true }),
      scheduleReminders: vi.fn().mockResolvedValue({
        scheduled: true,
        message: 'Recordatorios nativos programados en Android.',
      }),
      triggerTestNotification: vi.fn().mockResolvedValue({
        sent: true,
        message: 'Notificación de prueba enviada.',
      }),
    };

    const config = {
      ...createDefaultReminderConfig(),
      enabled: true,
      workoutTime: '19:00',
      daysOfWeek: [1, 3, 5],
      postureEnabled: true,
    };

    const res = await syncRemindersWithOS(config, bridge);
    expect(res.success).toBe(true);
    expect(res.permissionGranted).toBe(true);
    expect(bridge.scheduleReminders).toHaveBeenCalledWith({
      enabled: true,
      workoutTime: '19:00',
      daysCsv: '1,3,5',
      postureEnabled: true,
      postureTime: '11:30',
    });

    const testRes = await sendTestReminderNotification('Casa 1', bridge);
    expect(testRes.success).toBe(true);
    expect(bridge.triggerTestNotification).toHaveBeenCalledTimes(1);
  });
});
