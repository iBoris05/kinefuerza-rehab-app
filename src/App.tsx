import { useEffect, useMemo, useState } from 'react';
import {
  Activity,
  Compass,
  MessageSquare,
  PlayCircle,
  TrendingUp,
} from 'lucide-react';
import { AssistantView } from './components/AssistantView';
import { ActiveWorkoutView } from './components/ActiveWorkoutView';
import { EvolutionView } from './components/EvolutionView';
import { RoutineView } from './components/RoutineView';
import { YouTubeGuideModal } from './components/YouTubeGuideModal';
import { getAllExercises, getExerciseById } from './data/exercises';
import { evaluateGymReadiness } from './services/checkInEngine';
import {
  addExerciseToRoutine,
  loadDatabase,
  recordCompletedSession,
  removeExerciseFromRoutine,
  reorderRoutineItem,
  resetRoutinesToDefault,
  saveActiveDraft,
  saveDatabase,
  updateGoogleSyncConfig,
  updateRoutineItem,
} from './services/storageService';
import type {
  ActiveWorkoutDraft,
  AppDatabase,
  Environment,
  Exercise,
  Routine,
  RoutineExerciseItem,
  WorkoutSession,
} from './types/rehab';

type Tab = 'rutinas' | 'entrenar' | 'evolucion' | 'asistente';

export function App() {
  const [db, setDb] = useState<AppDatabase>(() => loadDatabase());
  const [tab, setTab] = useState<Tab>('rutinas');
  const [environment, setEnvironment] = useState<Environment>('casa');
  const [guideExercise, setGuideExercise] = useState<Exercise | null>(null);
  const [assistantPrompt, setAssistantPrompt] = useState<string | null>(null);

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
    setDb((prev) => recordCompletedSession(prev, session));
    setTab('evolucion');
  };

  const handleAskAssistant = (prompt: string) => {
    setAssistantPrompt(prompt);
    setTab('asistente');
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

  return (
    <div className="app-shell">
      <header className="top-header">
        <div className="brand-group">
          <div className="brand-mark" aria-hidden="true">
            <Activity size={18} />
          </div>
          <div>
            <p className="brand-title">KineFuerza</p>
            <div className="brand-subtitle">Bitácora de recuperación y fuerza</div>
          </div>
        </div>
        <div className="status-pill" title="Historial guardado localmente en el dispositivo">
          <span className={`status-dot ${db.googleSyncConfig.connectedEmail ? '' : 'ochre'}`} />
          {db.googleSyncConfig.connectedEmail ? 'Google + Local' : 'Modo Local'}
        </div>
      </header>

      <main className="main-content">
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
                setTab('rutinas');
              }}
              onOpenExerciseGuide={setGuideExercise}
              onAskAssistant={handleAskAssistant}
            />
          ) : (
            <div className="card stack-md" style={{ textAlign: 'center', padding: '28px 18px' }}>
              <PlayCircle size={40} color="#c4552d" style={{ margin: '0 auto' }} />
              <h1 className="serif-h2">Sin sesión activa</h1>
              <p style={{ margin: 0, fontSize: 13.5, color: '#575d53' }}>
                Elige una rutina de Casa o Gym para iniciar tu check-in previo y entrenar serie por
                serie.
              </p>
              <button className="btn btn-primary btn-block" onClick={() => setTab('rutinas')}>
                Ir a Rutinas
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
              activeExercise,
              latestCheckIn,
              readiness,
            }}
            initialPrompt={assistantPrompt}
            onConsumeInitialPrompt={() => setAssistantPrompt(null)}
            onOpenExerciseGuide={setGuideExercise}
          />
        )}
      </main>

      <nav className="bottom-nav" aria-label="Navegación principal">
        <button
          className={`nav-item ${tab === 'rutinas' ? 'active' : ''}`}
          onClick={() => setTab('rutinas')}
        >
          <Compass size={20} />
          Rutinas
        </button>
        <button
          className={`nav-item ${tab === 'entrenar' ? 'active' : ''}`}
          onClick={() => setTab('entrenar')}
        >
          {db.activeDraft && <span className="nav-dot" />}
          <PlayCircle size={20} />
          Entrenar
        </button>
        <button
          className={`nav-item ${tab === 'evolucion' ? 'active' : ''}`}
          onClick={() => setTab('evolucion')}
        >
          <TrendingUp size={20} />
          Evolución
        </button>
        <button
          className={`nav-item ${tab === 'asistente' ? 'active' : ''}`}
          onClick={() => setTab('asistente')}
        >
          <MessageSquare size={20} />
          Asistente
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
