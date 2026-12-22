import { useMemo, useState } from 'react';
import {
  Bell,
  CalendarDays,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Play,
  SkipForward,
  Sparkles,
} from 'lucide-react';
import {
  buildMonthGrid,
  computeWeeklyAdherence,
  formatLongDateEs,
  getDayPlan,
  getRoadmapBlocks,
  MONDAY_FIRST_DAYS,
  MONTH_NAMES_ES,
  toLocalDateKey,
  WEEKDAY_INITIAL,
} from '../services/calendarEngine';
import { sendTestReminderNotification, syncRemindersWithOS } from '../services/reminderService';
import type {
  CalendarConfig,
  CalendarDayOverride,
  CalendarTrackMode,
  ReminderConfig,
  Routine,
  WorkoutSession,
} from '../types/rehab';

interface Props {
  calendarConfig: CalendarConfig;
  reminderConfig: ReminderConfig;
  routines: Routine[];
  sessions: WorkoutSession[];
  onStartRoutine: (routine: Routine) => void;
  onUpdateCalendarConfig: (patch: Partial<CalendarConfig>) => void;
  onSetDayOverride: (dateKey: string, override: CalendarDayOverride | null) => void;
  onPostponeToday: (todayRoutineId: string | null) => void;
  onSwitchTodayMobility: () => void;
  onUpdateReminderConfig: (patch: Partial<ReminderConfig>) => void;
  onAskCoach: (prompt: string) => void;
}

export function CalendarPlanView({
  calendarConfig,
  reminderConfig,
  routines,
  sessions,
  onStartRoutine,
  onUpdateCalendarConfig,
  onSetDayOverride,
  onPostponeToday,
  onSwitchTodayMobility,
  onUpdateReminderConfig,
  onAskCoach,
}: Props) {
  const today = useMemo(() => new Date(), []);
  const todayKey = toLocalDateKey(today);
  const [viewYear, setViewYear] = useState(today.getFullYear());
  const [viewMonth, setViewMonth] = useState(today.getMonth());
  const [selectedKey, setSelectedKey] = useState(todayKey);
  const [showConfig, setShowConfig] = useState(false);
  const [reminderMsg, setReminderMsg] = useState<string | null>(null);

  const todayPlan = useMemo(
    () => getDayPlan(todayKey, calendarConfig, routines, sessions, todayKey),
    [todayKey, calendarConfig, routines, sessions]
  );

  const selectedPlan = useMemo(
    () => getDayPlan(selectedKey, calendarConfig, routines, sessions, todayKey),
    [selectedKey, calendarConfig, routines, sessions, todayKey]
  );

  const adherence = useMemo(
    () => computeWeeklyAdherence(todayKey, calendarConfig, routines, sessions),
    [todayKey, calendarConfig, routines, sessions]
  );

  const monthCells = useMemo(
    () => buildMonthGrid(viewYear, viewMonth, calendarConfig, routines, sessions, todayKey),
    [viewYear, viewMonth, calendarConfig, routines, sessions, todayKey]
  );

  const roadmap = useMemo(
    () => getRoadmapBlocks(calendarConfig.trackMode),
    [calendarConfig.trackMode]
  );

  const prevMonth = () => {
    if (viewMonth === 0) {
      setViewYear((y) => y - 1);
      setViewMonth(11);
    } else {
      setViewMonth((m) => m - 1);
    }
  };

  const nextMonth = () => {
    if (viewMonth === 11) {
      setViewYear((y) => y + 1);
      setViewMonth(0);
    } else {
      setViewMonth((m) => m + 1);
    }
  };

  const toggleTrainingDay = (day: number) => {
    const exists = calendarConfig.trainingDays.includes(day);
    if (exists && calendarConfig.trainingDays.length <= 1) return;
    const nextDays = exists
      ? calendarConfig.trainingDays.filter((d) => d !== day)
      : [...calendarConfig.trainingDays, day];
    onUpdateCalendarConfig({ trainingDays: nextDays });
    const nextRem = { ...reminderConfig, daysOfWeek: nextDays };
    onUpdateReminderConfig({ daysOfWeek: nextDays });
    if (nextRem.enabled || nextRem.postureEnabled) {
      void syncRemindersWithOS(nextRem);
    }
  };

  const handleSaveReminders = async (patch: Partial<ReminderConfig>) => {
    const merged: ReminderConfig = {
      ...reminderConfig,
      ...patch,
      daysOfWeek: calendarConfig.trainingDays,
    };
    onUpdateReminderConfig(patch);
    const res = await syncRemindersWithOS(merged);
    onUpdateReminderConfig({ permissionGranted: res.permissionGranted });
    setReminderMsg(res.message);
  };

  const handleTestReminder = async () => {
    const res = await sendTestReminderNotification(todayPlan.label);
    setReminderMsg(res.message);
  };

  const handleStartToday = () => {
    if (todayPlan.routine) {
      onStartRoutine(todayPlan.routine);
    } else {
      const mob = routines.find((r) => r.id === 'casa_movilidad_10m') ?? routines[0];
      if (mob) onStartRoutine(mob);
    }
  };

  return (
    <div className="stack-md">
      {/* Header */}
      <div className="stack-sm">
        <div className="row-between">
          <span className="section-label">
            Semana {todayPlan.weekNumber} · Bloque {todayPlan.blockNumber}
          </span>
          <span className="badge badge-sage mono">
            {adherence.completedCount}/{adherence.targetCount} esta sem.
          </span>
        </div>
        <h1 className="serif-h1" style={{ textTransform: 'capitalize' }}>
          {formatLongDateEs(todayKey)}
        </h1>
      </div>

      {/* Hero "Plan de Hoy" card */}
      <section className="card stack-md">
        <div className="stack-sm">
          <div className="row-between">
            <span
              className={`badge ${
                todayPlan.completedSession
                  ? 'badge-sage'
                  : todayPlan.type === 'mobility'
                    ? 'badge-ochre'
                    : todayPlan.type === 'rest'
                      ? ''
                      : todayPlan.routine?.environment === 'gym'
                        ? ''
                        : 'badge-terracotta'
              }`}
            >
              {todayPlan.completedSession
                ? 'Completado hoy'
                : todayPlan.type === 'mobility'
                  ? 'Movilidad activa'
                  : todayPlan.type === 'rest'
                    ? 'Día de recuperación'
                    : todayPlan.routine?.environment === 'gym'
                      ? 'Sesión Gym'
                      : 'Sesión Casa'}
            </span>
            {todayPlan.routine && (
              <span className="row mono" style={{ fontSize: 12, color: '#575d53', gap: 4 }}>
                <Clock size={13} /> {todayPlan.routine.estimatedMinutes} min
              </span>
            )}
          </div>

          <h2 className="serif-h2" style={{ fontSize: 25 }}>
            {todayPlan.completedSession ? todayPlan.completedSession.routineTitle : todayPlan.label}
          </h2>
          <p style={{ margin: 0, fontSize: 13.5, color: '#575d53' }}>{todayPlan.subtitle}</p>
        </div>

        {/* Weekly progress bar */}
        <div className="stack-sm" style={{ gap: 4 }}>
          <div className="row-between" style={{ fontSize: 11.5, color: '#575d53' }}>
            <span>Meta semanal ({calendarConfig.trainingDays.length} días)</span>
            <span className="mono">{adherence.pct}%</span>
          </div>
          <div className="progress-track">
            <div className="progress-fill" style={{ width: `${adherence.pct}%` }} />
          </div>
        </div>

        {todayPlan.completedSession ? (
          <div className="card-sage row" style={{ fontSize: 13 }}>
            <CheckCircle2 size={18} color="#28664b" />
            <span>
              Buen trabajo hoy. Simetría:{' '}
              <strong className="mono">
                {todayPlan.completedSession.symmetryScore !== null
                  ? `${todayPlan.completedSession.symmetryScore}%`
                  : 'registrada'}
              </strong>
            </span>
          </div>
        ) : (
          <div className="stack-sm">
            <button className="btn btn-primary btn-block" onClick={handleStartToday}>
              <Play size={16} />
              {todayPlan.type === 'rest' ? 'Hacer Movilidad 10m opcional' : 'Entrenar hoy'}
            </button>
            {todayPlan.type === 'routine' && (
              <div className="uni-grid">
                <button className="btn btn-secondary btn-sm" onClick={onSwitchTodayMobility}>
                  <Sparkles size={14} /> Movilidad 10m
                </button>
                <button
                  className="btn btn-ghost btn-sm"
                  onClick={() => onPostponeToday(todayPlan.routineId)}
                >
                  <SkipForward size={14} /> Pasar a mañana
                </button>
              </div>
            )}
          </div>
        )}
      </section>

      {/* Interactive Monthly Calendar */}
      <section className="card stack-sm">
        <div className="row-between">
          <div className="row" style={{ gap: 6 }}>
            <CalendarDays size={16} color="#c4552d" />
            <h2 className="serif-h2" style={{ fontSize: 21 }}>
              {MONTH_NAMES_ES[viewMonth]} {viewYear}
            </h2>
          </div>
          <div className="row" style={{ gap: 4 }}>
            <button className="icon-btn" style={{ width: 34, height: 34 }} onClick={prevMonth} aria-label="Mes anterior">
              <ChevronLeft size={16} />
            </button>
            <button className="icon-btn" style={{ width: 34, height: 34 }} onClick={nextMonth} aria-label="Mes siguiente">
              <ChevronRight size={16} />
            </button>
          </div>
        </div>

        <div className="cal-weekdays">
          {MONDAY_FIRST_DAYS.map((d) => (
            <span key={d}>{WEEKDAY_INITIAL[d]}</span>
          ))}
        </div>

        <div className="cal-grid">
          {monthCells.map((cell) => {
            const p = cell.plan;
            const isSelected = cell.dateKey === selectedKey;
            const dotClass = p.completedSession
              ? 'done'
              : p.type === 'mobility'
                ? 'mobility'
                : p.type === 'routine'
                  ? p.routine?.environment === 'gym'
                    ? 'gym'
                    : 'casa'
                  : '';

            return (
              <button
                key={cell.dateKey}
                className={`cal-cell ${cell.inCurrentMonth ? '' : 'outside'} ${
                  p.isToday ? 'today' : ''
                } ${isSelected ? 'selected' : ''}`}
                onClick={() => setSelectedKey(cell.dateKey)}
                aria-label={`${cell.dateKey} ${p.label}`}
              >
                <span>{cell.dayOfMonth}</span>
                <span className="cal-dot-row">
                  {dotClass && <span className={`cal-dot ${dotClass}`} />}
                </span>
              </button>
            );
          })}
        </div>

        {/* Legend */}
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, fontSize: 11, color: '#575d53', paddingTop: 4 }}>
          <span className="row" style={{ gap: 4 }}>
            <span className="cal-dot casa" /> Casa
          </span>
          <span className="row" style={{ gap: 4 }}>
            <span className="cal-dot gym" /> Gym
          </span>
          <span className="row" style={{ gap: 4 }}>
            <span className="cal-dot mobility" /> Movilidad
          </span>
          <span className="row" style={{ gap: 4 }}>
            <span className="cal-dot done" /> Completado
          </span>
        </div>

        {/* Selected day detail panel */}
        <div className="card-sand stack-sm" style={{ marginTop: 4 }}>
          <div className="row-between">
            <strong style={{ fontSize: 13, textTransform: 'capitalize' }}>
              {formatLongDateEs(selectedKey)}
            </strong>
            <span className="mono" style={{ fontSize: 11, color: '#575d53' }}>
              Sem {selectedPlan.weekNumber}
            </span>
          </div>
          <div style={{ fontSize: 13.5, fontWeight: 600 }}>
            {selectedPlan.completedSession
              ? `Hecho: ${selectedPlan.completedSession.routineTitle}`
              : selectedPlan.label}
          </div>
          <p style={{ margin: 0, fontSize: 12.5, color: '#575d53' }}>{selectedPlan.subtitle}</p>
          <div className="row" style={{ flexWrap: 'wrap', gap: 6, marginTop: 2 }}>
            {selectedPlan.routine && !selectedPlan.completedSession && (
              <button
                className="btn btn-primary btn-sm"
                onClick={() => onStartRoutine(selectedPlan.routine!)}
              >
                Iniciar
              </button>
            )}
            <button
              className="btn btn-secondary btn-sm"
              onClick={() =>
                onSetDayOverride(selectedKey, {
                  type: 'mobility',
                  note: 'Movilidad elegida para este día.',
                })
              }
            >
              Movilidad
            </button>
            <button
              className="btn btn-ghost btn-sm"
              onClick={() =>
                onSetDayOverride(selectedKey, {
                  type: 'rest',
                  note: 'Descanso marcado manualmente.',
                })
              }
            >
              Descanso
            </button>
            {selectedPlan.isOverride && (
              <button
                className="btn btn-ghost btn-sm"
                onClick={() => onSetDayOverride(selectedKey, null)}
              >
                Automático
              </button>
            )}
          </div>
        </div>
      </section>

      {/* Reminders card */}
      <section className="card stack-sm">
        <div className="row-between">
          <div className="row" style={{ gap: 6 }}>
            <Bell size={16} color="#c4552d" />
            <h2 className="serif-h2" style={{ fontSize: 21 }}>
              Recordatorios diarios
            </h2>
          </div>
          <span className={`badge ${reminderConfig.enabled ? 'badge-sage' : ''}`}>
            {reminderConfig.enabled ? 'Activos' : 'Apagados'}
          </span>
        </div>

        <div className="toggle-row">
          <div className="stack-sm" style={{ gap: 2 }}>
            <strong style={{ fontSize: 13 }}>Entrenamiento en tus días</strong>
            <span className="mono" style={{ fontSize: 11.5, color: '#575d53' }}>
              Hora: {reminderConfig.workoutTime}
            </span>
          </div>
          <div className="row" style={{ gap: 8 }}>
            <input
              type="time"
              className="input mono"
              style={{ width: 98, minHeight: 36, padding: '4px 6px', fontSize: 13 }}
              value={reminderConfig.workoutTime}
              onChange={(e) => void handleSaveReminders({ workoutTime: e.target.value })}
              aria-label="Hora recordatorio entrenamiento"
            />
            <input
              type="checkbox"
              checked={reminderConfig.enabled}
              onChange={(e) => void handleSaveReminders({ enabled: e.target.checked })}
              aria-label="Activar recordatorio de entrenamiento"
              style={{ width: 20, height: 20, accentColor: '#c4552d' }}
            />
          </div>
        </div>

        <div className="toggle-row">
          <div className="stack-sm" style={{ gap: 2 }}>
            <strong style={{ fontSize: 13 }}>Pausa lumbar / pie derecho</strong>
            <span className="mono" style={{ fontSize: 11.5, color: '#575d53' }}>
              Diario: {reminderConfig.postureTime}
            </span>
          </div>
          <div className="row" style={{ gap: 8 }}>
            <input
              type="time"
              className="input mono"
              style={{ width: 98, minHeight: 36, padding: '4px 6px', fontSize: 13 }}
              value={reminderConfig.postureTime}
              onChange={(e) => void handleSaveReminders({ postureTime: e.target.value })}
              aria-label="Hora recordatorio pausa lumbar"
            />
            <input
              type="checkbox"
              checked={reminderConfig.postureEnabled}
              onChange={(e) => void handleSaveReminders({ postureEnabled: e.target.checked })}
              aria-label="Activar pausa lumbar"
              style={{ width: 20, height: 20, accentColor: '#28664b' }}
            />
          </div>
        </div>

        <button className="btn btn-secondary btn-sm btn-block" onClick={() => void handleTestReminder()}>
          <Bell size={14} /> Probar notificación ahora
        </button>

        {reminderMsg && (
          <div className="card-sage" style={{ fontSize: 12 }}>
            {reminderMsg}
          </div>
        )}
      </section>

      {/* Multi-week roadmap & schedule customization */}
      <section className="card stack-sm">
        <div className="row-between">
          <div>
            <span className="section-label">Planificación por semanas</span>
            <h2 className="serif-h2" style={{ fontSize: 21 }}>
              Ruta de 8+ semanas
            </h2>
          </div>
          <button className="btn btn-ghost btn-sm" onClick={() => setShowConfig((v) => !v)}>
            {showConfig ? 'Cerrar' : 'Ajustar días'}
          </button>
        </div>

        {showConfig && (
          <div className="card-sand stack-sm">
            <span style={{ fontSize: 12, fontWeight: 600 }}>¿Qué días prefieres entrenar?</span>
            <div className="day-pills">
              {MONDAY_FIRST_DAYS.map((d) => {
                const active = calendarConfig.trainingDays.includes(d);
                return (
                  <button
                    key={d}
                    className={`day-pill ${active ? 'active' : ''}`}
                    onClick={() => toggleTrainingDay(d)}
                  >
                    {WEEKDAY_INITIAL[d]}
                  </button>
                );
              })}
            </div>

            <label className="stack-sm" style={{ gap: 4, fontSize: 12, fontWeight: 600 }}>
              Modo del programa
              <select
                className="select"
                value={calendarConfig.trackMode}
                onChange={(e) =>
                  onUpdateCalendarConfig({ trackMode: e.target.value as CalendarTrackMode })
                }
              >
                <option value="auto_progresivo">Progresivo Casa → Gym (Recomendado)</option>
                <option value="solo_casa">Solo en Casa (largo plazo)</option>
                <option value="transicion_gym">Enfoque Gym + soporte Casa</option>
              </select>
            </label>

            <label className="row" style={{ fontSize: 12.5, fontWeight: 500, cursor: 'pointer' }}>
              <input
                type="checkbox"
                checked={calendarConfig.includeMobilityDays}
                onChange={(e) =>
                  onUpdateCalendarConfig({ includeMobilityDays: e.target.checked })
                }
              />
              Incluir días cortos de Movilidad (10m) entre semana
            </label>
          </div>
        )}

        <div className="stack-sm">
          {roadmap.map((block) => {
            const isCurrent = todayPlan.blockNumber === block.blockNumber;
            const isDone = todayPlan.blockNumber > block.blockNumber;
            return (
              <div
                key={block.blockNumber}
                className={`roadmap-item ${isCurrent ? 'current' : isDone ? 'done' : ''}`}
              >
                <div className="row-between">
                  <strong style={{ fontSize: 13 }}>
                    {block.weeksLabel} · {block.title}
                  </strong>
                  <span className={`badge ${isCurrent ? 'badge-terracotta' : isDone ? 'badge-sage' : ''}`}>
                    {isCurrent ? 'Actual' : block.environmentTag}
                  </span>
                </div>
                <span style={{ fontSize: 12, color: '#575d53' }}>{block.description}</span>
              </div>
            );
          })}
        </div>

        <button
          className="btn btn-secondary btn-sm btn-block"
          onClick={() => onAskCoach('¿Qué me toca hacer hoy y por qué?')}
        >
          Preguntar al Coach sobre mi semana
        </button>
      </section>
    </div>
  );
}
