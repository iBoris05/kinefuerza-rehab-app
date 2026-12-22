import { useEffect, useMemo, useState } from 'react';
import {
  Activity,
  CalendarDays,
  Compass,
  MessageSquare,
  PlayCircle,
  TrendingUp,
} from 'lucide-react';
import { AssistantView } from './components/AssistantView';
import { ActiveWorkoutView } from './components/ActiveWorkoutView';
import { CalendarPlanView } from './components/CalendarPlanView';
import { EvolutionView } from './components/EvolutionView';
import { RoutineView } from './components/RoutineView';
import { YouTubeGuideModal } from './components/YouTubeGuideModal';
import { getAllExercises, getExerciseById } from './data/exercises';
import {
  computeWeeklyAdherence,
  getDayPlan,
  toLocalDateKey,
} from './services/calendarEngine';
import { evaluateGymReadiness } from './services/checkInEngine';
import { saveBackupOneTap } from './services/googleSyncService';
import { syncRemindersWithOS } from './services/reminderService';
import {
  addExerciseToRoutine,
  loadDatabase,
  postponeTodayPlan,
  recordCompletedSession,
  removeExerciseFromRoutine,
  reorderRoutineItem,
  resetRoutinesToDefault,
  saveActiveDraft,
  saveDatabase,
  setCalendarDayOverride,
  swapExerciseInRoutine,
  switchTodayToMobility,
  updateAiCoachConfig,
  updateCalendarConfig,
  updateGoogleSyncConfig,
  updateReminderConfig,
  updateRoutineItem,
} from './services/storageService';
import type {
  ActiveWorkoutDraft,
  AppDatabase,
  CoachAction,
  Environment,
  Exercise,
  Routine,
  RoutineExerciseItem,
  WorkoutSession,
} from './types/rehab';

type Tab = 'plan' | 'rutinas' | 'entrenar' | 'evolucion' | 'asistente';

export function App() {
  const [db, setDb] = useState<AppDatabase>(() => loadDatabase());
  const [tab, setTab] = useState<Tab>('plan');
  const [environment, setEnvironment] = useState<Environment>('casa');
  const [guideExercise, setGuideExercise] = useState<Exercise | null>(null);
  const [assistantPrompt, setAssistantPrompt] = useState<string | null>(null);

  const todayKey = useMemo(() => toLocalDateKey(new Date()), []);

  // Persist every state change offline-first immediately
  useEffect(() => {
    saveDatabase(db);
  }, [db]);

  // Reset scroll to top on tab or workout stage transitions
  useEffect(() => {
    if (typeof window !== 'undefined' && typeof window.scrollTo === 'function') {
      window.scrollTo(0, 0);
    }
  }, [tab, db.activeDraft?.stage, db.activeDraft?.currentExerciseIndex]);

  const allExercises = useMemo(
    () => getAllExercises(db.customExercises),
    [db.customExercises]
  );

  const readiness = useMemo(
    () => evaluateGymReadiness(db.sessions),
    [db.sessions]
  );

  const todayPlan = useMemo(
    () => getDayPlan(todayKey, db.calendarConfig, db.routines, db.sessions, todayKey),
    [todayKey, db.calendarConfig, db.routines, db.sessions]
  );

  const weeklyAdherence = useMemo(
    () => computeWeeklyAdherence(todayKey, db.calendarConfig, db.routines, db.sessions),
    [todayKey, db.calendarConfig, db.routines, db.sessions]
  );

  const activeExercise = useMemo(() => {
    if (!db.activeDraft) return null;
    const item = db.activeDraft.activeItems[db.activeDraft.currentExerciseIndex];
    return item ? getExerciseById(item.exerciseId, db.customExercises) ?? null : null;
  }, [db.activeDraft, db.customExercises]);

  const latestCheckIn = useMemo(() => {
    if (db.activeDraft?.preCheckIn) return db.activeDraft.preCheckIn;
    const last = db.sessions[db.sessions.length - 1];
    return last?.postCheckIn ?? last?.preCheckIn ?? null;
  }, [db.activeDraft, db.sessions]);

  const handleStartRoutine = (routine: Routine) => {
    const draft: ActiveWorkoutDraft = {
      sessionId: `sess_${Date.now()}`,
      routineId: routine.id,
      routineTitle: routine.title,
      environment: routine.environment,
      startedAt: new Date().toISOString(),
      stage: 'pre_checkin',
      preCheckIn: null,
      intraCheckIns: [],
      deloadApplied: false,
      currentExerciseIndex: 0,
      currentSetNumber: 1,
      activeItems: routine.items.map((it) => ({ ...it })),
      substitutedMap: {},
      skippedExerciseIds: [],
      setLogs: [],
      restEndsAt: null,
    };
    setDb((prev) => saveActiveDraft(prev, draft));
    setTab('entrenar');
  };

  const handleFinishSession = (session: WorkoutSession) => {
    setDb((prev) => {
      const next = recordCompletedSession(prev, session);
      // Silent auto-backup to linked Google Drive document when enabled
      if (next.googleSyncConfig.autoBackupDrive && next.googleSyncConfig.nativeDriveLinked) {
        void saveBackupOneTap(next, false).then((res) => {
          if (res.success) {
            setDb((curr) =>
              updateGoogleSyncConfig(curr, { lastDriveBackupAt: res.timestamp })
            );
          }
        });
      }
      return next;
    });
    setTab('evolucion');
  };

  const handleAskAssistant = (prompt: string) => {
    setAssistantPrompt(prompt);
    setTab('asistente');
  };

  const handleExecuteCoachAction = (action: CoachAction) => {
    if (action.type === 'start_routine') {
      const routine = db.routines.find((r) => r.id === action.routineId);
      if (routine) handleStartRoutine(routine);
      return;
    }
    if (action.type === 'switch_today_mobility') {
      setDb((prev) => switchTodayToMobility(prev, todayKey));
      setTab('plan');
      return;
    }
    if (action.type === 'postpone_today') {
      setDb((prev) => postponeTodayPlan(prev, todayPlan.routineId, todayKey));
      setTab('plan');
      return;
    }
    if (action.type === 'swap_exercise_in_routine') {
      setDb((prev) =>
        swapExerciseInRoutine(prev, action.routineId, action.fromExerciseId, action.toExerciseId)
      );
      return;
    }
    if (action.type === 'set_training_days') {
      setDb((prev) => {
        const nextCal = updateCalendarConfig(prev, { trainingDays: action.days });
        return updateReminderConfig(nextCal, { daysOfWeek: action.days });
      });
      return;
    }
    if (action.type === 'open_exercise_guide') {
      const ex = getExerciseById(action.exerciseId, db.customExercises);
      if (ex) setGuideExercise(ex);
      return;
    }
    if (action.type === 'enable_reminders') {
      const nextRem = {
        ...db.reminderConfig,
        enabled: true,
        workoutTime: action.time,
        daysOfWeek: db.calendarConfig.trainingDays,
      };
      setDb((prev) => updateReminderConfig(prev, nextRem));
      void syncRemindersWithOS(nextRem);
    }
  };

  const handleUpdateRoutineItem = (
    routineId: string,
    idx: number,
    patch: Partial<RoutineExerciseItem>
  ) => {
    setDb((prev) => updateRoutineItem(prev, routineId, idx, patch));
  };

  const handleReorderRoutineItem = (routineId: string, from: number, to: number) => {
    setDb((prev) => reorderRoutineItem(prev, routineId, from, to));
  };

  const handleRemoveRoutineItem = (routineId: string, idx: number) => {
    setDb((prev) => removeExerciseFromRoutine(prev, routineId, idx));
  };

  const handleAddExerciseToRoutine = (
    routineId: string,
    item: RoutineExerciseItem,
    customExercise?: Exercise
  ) => {
    setDb((prev) => addExerciseToRoutine(prev, routineId, item, customExercise));
  };

  const geminiActive = Boolean(db.aiCoachConfig.preferGemini && db.aiCoachConfig.geminiApiKey.trim());

  return (
    <div className="app-shell">
      <header className="top-header">
        <div className="brand-group">
          <div className="brand-mark" aria-hidden="true">
            <Activity size={18} />
          </div>
          <div>
            <p className="brand-title">KineFuerza</p>
            <div className="brand-subtitle">Plan diario · Sem {todayPlan.weekNumber}</div>
          </div>
        </div>
        <div className="status-pill" title="Historial guardado localmente en el dispositivo">
          <span className={`status-dot ${db.googleSyncConfig.connectedEmail ? '' : 'ochre'}`} />
          {db.googleSyncConfig.connectedEmail ? 'Google + Local' : 'Modo Local'}
        </div>
      </header>

      <main className="main-content">
        {tab === 'plan' && (
          <CalendarPlanView
            calendarConfig={db.calendarConfig}
            reminderConfig={db.reminderConfig}
            routines={db.routines}
            sessions={db.sessions}
            onStartRoutine={handleStartRoutine}
            onUpdateCalendarConfig={(patch) => setDb((prev) => updateCalendarConfig(prev, patch))}
            onSetDayOverride={(dateKey, ov) =>
              setDb((prev) => setCalendarDayOverride(prev, dateKey, ov))
            }
            onPostponeToday={(routineId) =>
              setDb((prev) => postponeTodayPlan(prev, routineId, todayKey))
            }
            onSwitchTodayMobility={() => setDb((prev) => switchTodayToMobility(prev, todayKey))}
            onUpdateReminderConfig={(patch) => setDb((prev) => updateReminderConfig(prev, patch))}
            onAskCoach={handleAskAssistant}
          />
        )}

        {tab === 'rutinas' && (
          <RoutineView
            routines={db.routines}
            exercises={allExercises}
            customExercises={db.customExercises}
            readiness={readiness}
            environment={environment}
            onChangeEnvironment={setEnvironment}
            onStartRoutine={handleStartRoutine}
            onOpenExerciseGuide={setGuideExercise}
            onUpdateRoutineItem={handleUpdateRoutineItem}
            onReorderRoutineItem={handleReorderRoutineItem}
            onRemoveRoutineItem={handleRemoveRoutineItem}
            onAddExerciseToRoutine={handleAddExerciseToRoutine}
            onResetRoutines={() => setDb((prev) => resetRoutinesToDefault(prev))}
            hasActiveDraft={Boolean(db.activeDraft)}
            onResumeDraft={() => setTab('entrenar')}
          />
        )}

        {tab === 'entrenar' &&
          (db.activeDraft ? (
            <ActiveWorkoutView
              draft={db.activeDraft}
              exercises={allExercises}
              customExercises={db.customExercises}
              onUpdateDraft={(next) => setDb((prev) => saveActiveDraft(prev, next))}
              onFinishSession={handleFinishSession}
              onCancelDraft={() => {
                setDb((prev) => saveActiveDraft(prev, null));
                setTab('plan');
              }}
              onOpenExerciseGuide={setGuideExercise}
              onAskAssistant={handleAskAssistant}
            />
          ) : (
            <div className="card stack-md" style={{ textAlign: 'center', padding: '28px 18px' }}>
              <PlayCircle size={40} color="#c4552d" style={{ margin: '0 auto' }} />
              <h1 className="serif-h2">Sin sesión activa</h1>
              <p style={{ margin: 0, fontSize: 13.5, color: '#575d53' }}>
                Inicia la rutina de hoy desde tu Plan o elige una de Casa o Gym en Rutinas.
              </p>
              <button className="btn btn-primary btn-block" onClick={() => setTab('plan')}>
                Ver Plan de Hoy
              </button>
            </div>
          ))}

        {tab === 'evolucion' && (
          <EvolutionView
            db={db}
            readiness={readiness}
            onUpdateGoogleConfig={(patch) => setDb((prev) => updateGoogleSyncConfig(prev, patch))}
            onRestoreDatabase={(nextDb) => setDb(nextDb)}
          />
        )}

        {tab === 'asistente' && (
          <AssistantView
            context={{
              exercises: allExercises,
              routines: db.routines,
              sessions: db.sessions,
              activeExercise,
              latestCheckIn,
              readiness,
              todayPlan,
              weeklyAdherence,
              calendarConfig: db.calendarConfig,
            }}
            aiConfig={db.aiCoachConfig}
            initialPrompt={assistantPrompt}
            onConsumeInitialPrompt={() => setAssistantPrompt(null)}
            onUpdateAiConfig={(patch) => setDb((prev) => updateAiCoachConfig(prev, patch))}
            onExecuteAction={handleExecuteCoachAction}
          />
        )}
      </main>

      <nav className="bottom-nav" aria-label="Navegación principal">
        <button
          className={`nav-item ${tab === 'plan' ? 'active' : ''}`}
          onClick={() => setTab('plan')}
        >
          <CalendarDays size={19} />
          Plan
        </button>
        <button
          className={`nav-item ${tab === 'rutinas' ? 'active' : ''}`}
          onClick={() => setTab('rutinas')}
        >
          <Compass size={19} />
          Rutinas
        </button>
        <button
          className={`nav-item ${tab === 'entrenar' ? 'active' : ''}`}
          onClick={() => setTab('entrenar')}
        >
          {db.activeDraft && <span className="nav-dot" />}
          <PlayCircle size={19} />
          Entrenar
        </button>
        <button
          className={`nav-item ${tab === 'evolucion' ? 'active' : ''}`}
          onClick={() => setTab('evolucion')}
        >
          <TrendingUp size={19} />
          Evolución
        </button>
        <button
          className={`nav-item ${tab === 'asistente' ? 'active' : ''}`}
          onClick={() => setTab('asistente')}
        >
          {geminiActive && <span className="nav-dot" />}
          <MessageSquare size={19} />
          Coach IA
        </button>
      </nav>

      {guideExercise && (
        <YouTubeGuideModal
          exercise={guideExercise}
          onClose={() => setGuideExercise(null)}
          onAskAssistant={handleAskAssistant}
        />
      )}
    </div>
  );
}

export default App;
