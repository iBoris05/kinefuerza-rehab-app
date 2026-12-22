import { useEffect, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  MessageSquare,
  Pause,
  Play,
  ShieldAlert,
  SkipForward,
  Timer,
  Video,
  X,
} from 'lucide-react';
import { getExerciseById } from '../data/exercises';
import {
  applyDeloadToItems,
  calculateSymmetrySummary,
  evaluateIntraCheckIn,
  evaluatePreCheckIn,
} from '../services/checkInEngine';
import type {
  ActiveWorkoutDraft,
  DiscomfortFlag,
  Exercise,
  PainCheckIn,
  SetLog,
  WorkoutSession,
} from '../types/rehab';
import { ExerciseDiagram } from './ExerciseDiagram';

interface Props {
  draft: ActiveWorkoutDraft;
  exercises: Exercise[];
  customExercises: Exercise[];
  onUpdateDraft: (next: ActiveWorkoutDraft) => void;
  onFinishSession: (session: WorkoutSession) => void;
  onCancelDraft: () => void;
  onOpenExerciseGuide: (exercise: Exercise) => void;
  onAskAssistant: (prompt: string) => void;
}

function makeCheckIn(
  stage: PainCheckIn['stage'],
  globalFatigue: number,
  rightKneePain: number,
  lumbarPain: number,
  rightHipFootPain: number,
  leftLegFatigue: number,
  rightUpperPain: number,
  sharpPain: boolean,
  nerveRadiation: boolean,
  actionTaken: PainCheckIn['actionTaken']
): PainCheckIn {
  return {
    id: `ci_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    timestamp: new Date().toISOString(),
    stage,
    globalFatigue,
    rightKneePain,
    lumbarPain,
    rightHipFootPain,
    leftLegFatigue,
    rightUpperPain,
    sharpPain,
    nerveRadiation,
    actionTaken,
  };
}

export function ActiveWorkoutView({
  draft,
  exercises,
  customExercises,
  onUpdateDraft,
  onFinishSession,
  onCancelDraft,
  onOpenExerciseGuide,
  onAskAssistant,
}: Props) {
  // Check-in form state (pre & post)
  const [globalFatigue, setGlobalFatigue] = useState(4);
  const [rightKneePain, setRightKneePain] = useState(1);
  const [lumbarPain, setLumbarPain] = useState(1);
  const [rightHipFootPain, setRightHipFootPain] = useState(1);
  const [leftLegFatigue, setLeftLegFatigue] = useState(2);
  const [rightUpperPain, setRightUpperPain] = useState(0);
  const [sharpPain, setSharpPain] = useState(false);
  const [nerveRadiation, setNerveRadiation] = useState(false);

  // Set logger state
  const currentItem = draft.activeItems[draft.currentExerciseIndex];
  const currentExercise = currentItem
    ? getExerciseById(currentItem.exerciseId, customExercises)
    : undefined;

  const [rightVal, setRightVal] = useState(currentItem?.repsOrSec ?? 10);
  const [leftVal, setLeftVal] = useState(currentItem?.repsOrSec ?? 10);
  const [rightRpe, setRightRpe] = useState(6);
  const [leftRpe, setLeftRpe] = useState(5);

  // Timers
  const [holdSecLeft, setHoldSecLeft] = useState(currentItem?.repsOrSec ?? 15);
  const [holdRunning, setHoldRunning] = useState(false);
  const [restSecLeft, setRestSecLeft] = useState(0);

  // Intra-set check-in modal
  const [showIntraModal, setShowIntraModal] = useState(false);
  const [intraPain, setIntraPain] = useState(3);
  const [intraSharp, setIntraSharp] = useState(false);
  const [intraNerve, setIntraNerve] = useState(false);

  // Sync defaults when moving to a new exercise
  useEffect(() => {
    if (currentItem) {
      setRightVal(currentItem.repsOrSec);
      setLeftVal(currentItem.repsOrSec);
      setHoldSecLeft(currentItem.repsOrSec);
      setHoldRunning(false);
    }
  }, [draft.currentExerciseIndex, currentItem?.exerciseId, currentItem?.repsOrSec]);

  // Hold timer countdown
  useEffect(() => {
    if (!holdRunning) return;
    if (holdSecLeft <= 0) {
      setHoldRunning(false);
      return;
    }
    const id = window.setInterval(() => {
      setHoldSecLeft((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => window.clearInterval(id);
  }, [holdRunning, holdSecLeft]);

  // Rest timer countdown from draft.restEndsAt
  useEffect(() => {
    if (!draft.restEndsAt) {
      setRestSecLeft(0);
      return;
    }
    const tick = () => {
      const remaining = Math.max(0, Math.ceil((draft.restEndsAt! - Date.now()) / 1000));
      setRestSecLeft(remaining);
      if (remaining === 0 && draft.restEndsAt !== null) {
        onUpdateDraft({ ...draft, restEndsAt: null });
      }
    };
    tick();
    const id = window.setInterval(tick, 500);
    return () => window.clearInterval(id);
  }, [draft.restEndsAt]);

  // PRE CHECK-IN STAGE
  if (draft.stage === 'pre_checkin') {
    const preview = makeCheckIn(
      'pre',
      globalFatigue,
      rightKneePain,
      lumbarPain,
      rightHipFootPain,
      leftLegFatigue,
      rightUpperPain,
      sharpPain,
      nerveRadiation,
      'continue'
    );
    const evaluation = evaluatePreCheckIn(preview);

    const handleConfirmPre = () => {
      const ci = { ...preview, actionTaken: evaluation.action };
      if (evaluation.action === 'stop') {
        const stoppedSession: WorkoutSession = {
          id: draft.sessionId,
          routineId: draft.routineId,
          routineTitle: `${draft.routineTitle} (Pausada por seguridad)`,
          environment: draft.environment,
          startedAt: draft.startedAt,
          completedAt: new Date().toISOString(),
          deloadApplied: true,
          preCheckIn: ci,
          intraCheckIns: [],
          postCheckIn: ci,
          setLogs: [],
          symmetryScore: null,
          rightDeficitPct: null,
          totalDurationSec: 60,
        };
        onFinishSession(stoppedSession);
        return;
      }

      if (evaluation.action === 'deload') {
        const { items, substitutedMap } = applyDeloadToItems(
          draft.activeItems,
          exercises,
          evaluation.reduceSetsBy,
          ci
        );
        onUpdateDraft({
          ...draft,
          stage: 'running',
          preCheckIn: ci,
          deloadApplied: true,
          activeItems: items,
          substitutedMap,
        });
      } else {
        onUpdateDraft({
          ...draft,
          stage: 'running',
          preCheckIn: ci,
          deloadApplied: false,
        });
      }
    };

    return (
      <div className="stack-md">
        <div className="row-between">
          <div>
            <span className="section-label">Check-in previo · 30 seg</span>
            <h1 className="serif-h1">{draft.routineTitle}</h1>
          </div>
          <button className="icon-btn" onClick={onCancelDraft} aria-label="Cancelar sesión">
            <X size={20} />
          </button>
        </div>

        <div className="card stack-md">
          <div className="range-row">
            <div className="range-header">
              <span>Fatiga general hoy</span>
              <span className="mono badge">{globalFatigue}/10</span>
            </div>
            <input
              type="range"
              min={1}
              max={10}
              value={globalFatigue}
              onChange={(e) => setGlobalFatigue(Number(e.target.value))}
            />
          </div>

          <div className="range-row">
            <div className="range-header">
              <span>Rodilla derecha</span>
              <span className="mono badge badge-terracotta">{rightKneePain}/10</span>
            </div>
            <input
              type="range"
              min={0}
              max={10}
              value={rightKneePain}
              onChange={(e) => setRightKneePain(Number(e.target.value))}
            />
          </div>

          <div className="range-row">
            <div className="range-header">
              <span>Zona lumbar / espalda baja</span>
              <span className="mono badge">{lumbarPain}/10</span>
            </div>
            <input
              type="range"
              min={0}
              max={10}
              value={lumbarPain}
              onChange={(e) => setLumbarPain(Number(e.target.value))}
            />
          </div>

          <div className="range-row">
            <div className="range-header">
              <span>Cadera o apoyo pie derecho</span>
              <span className="mono badge">{rightHipFootPain}/10</span>
            </div>
            <input
              type="range"
              min={0}
              max={10}
              value={rightHipFootPain}
              onChange={(e) => setRightHipFootPain(Number(e.target.value))}
            />
          </div>

          <div className="range-row">
            <div className="range-header">
              <span>Cansancio pierna izquierda (comp.)</span>
              <span className="mono badge">{leftLegFatigue}/10</span>
            </div>
            <input
              type="range"
              min={0}
              max={10}
              value={leftLegFatigue}
              onChange={(e) => setLeftLegFatigue(Number(e.target.value))}
            />
          </div>

          <div className="range-row">
            <div className="range-header">
              <span>Hombro o codo derecho</span>
              <span className="mono badge">{rightUpperPain}/10</span>
            </div>
            <input
              type="range"
              min={0}
              max={10}
              value={rightUpperPain}
              onChange={(e) => setRightUpperPain(Number(e.target.value))}
            />
          </div>

          <div className="uni-grid">
            <label
              className={sharpPain ? 'card-crimson row' : 'card-sand row'}
              style={{ cursor: 'pointer', fontSize: 12.5, fontWeight: 600 }}
            >
              <input
                type="checkbox"
                checked={sharpPain}
                onChange={(e) => setSharpPain(e.target.checked)}
              />
              Pinchazo agudo
            </label>
            <label
              className={nerveRadiation ? 'card-crimson row' : 'card-sand row'}
              style={{ cursor: 'pointer', fontSize: 12.5, fontWeight: 600 }}
            >
              <input
                type="checkbox"
                checked={nerveRadiation}
                onChange={(e) => setNerveRadiation(e.target.checked)}
              />
              Tirón nervioso
            </label>
          </div>
        </div>

        {/* Live safety evaluation */}
        <div
          className={
            evaluation.action === 'stop'
              ? 'card-crimson stack-sm'
              : evaluation.action === 'deload'
                ? 'card-ochre stack-sm'
                : 'card-sage stack-sm'
          }
        >
          <strong className="row" style={{ fontSize: 14 }}>
            <ShieldAlert size={17} /> {evaluation.headline}
          </strong>
          <p style={{ margin: 0, fontSize: 13 }}>{evaluation.message}</p>
          {evaluation.warnings.map((w, idx) => (
            <p key={idx} style={{ margin: 0, fontSize: 12.5, fontWeight: 500 }}>
              • {w}
            </p>
          ))}
        </div>

        <button
          className={`btn btn-block ${evaluation.action === 'stop' ? 'btn-danger' : 'btn-primary'}`}
          onClick={handleConfirmPre}
        >
          {evaluation.action === 'stop'
            ? 'Registrar alerta y descansar hoy'
            : evaluation.action === 'deload'
              ? 'Comenzar con descarga automática'
              : 'Comenzar entrenamiento guiado'}
        </button>
      </div>
    );
  }

  // POST CHECK-IN STAGE
  if (draft.stage === 'post_checkin') {
    const sym = calculateSymmetrySummary(draft.setLogs);

    const handleSavePost = () => {
      const postCi = makeCheckIn(
        'post',
        globalFatigue,
        rightKneePain,
        lumbarPain,
        rightHipFootPain,
        leftLegFatigue,
        rightUpperPain,
        sharpPain,
        nerveRadiation,
        'continue'
      );
      const startedMs = new Date(draft.startedAt).getTime();
      const totalDurationSec = Math.max(60, Math.round((Date.now() - startedMs) / 1000));

      const completed: WorkoutSession = {
        id: draft.sessionId,
        routineId: draft.routineId,
        routineTitle: draft.routineTitle,
        environment: draft.environment,
        startedAt: draft.startedAt,
        completedAt: new Date().toISOString(),
        deloadApplied: draft.deloadApplied,
        preCheckIn: draft.preCheckIn ?? postCi,
        intraCheckIns: draft.intraCheckIns,
        postCheckIn: postCi,
        setLogs: draft.setLogs,
        symmetryScore: sym.score,
        rightDeficitPct: sym.rightDeficitPct,
        totalDurationSec,
      };
      onFinishSession(completed);
    };

    return (
      <div className="stack-md">
        <div className="stack-sm">
          <span className="section-label">Cierre de sesión</span>
          <h1 className="serif-h1">¿Cómo respondió tu cuerpo?</h1>
        </div>

        <div className="kpi-grid">
          <div className="kpi-card">
            <span className="kpi-value">{draft.setLogs.length}</span>
            <span className="kpi-label">Series listas</span>
          </div>
          <div className="kpi-card">
            <span className="kpi-value" style={{ color: '#28664b' }}>
              {sym.score !== null ? `${sym.score}%` : '—'}
            </span>
            <span className="kpi-label">Simetría R/L</span>
          </div>
          <div className="kpi-card">
            <span className="kpi-value">{draft.intraCheckIns.length}</span>
            <span className="kpi-label">Alertas intra</span>
          </div>
        </div>

        <div className="card stack-md">
          <div className="range-row">
            <div className="range-header">
              <span>Fatiga al terminar</span>
              <span className="mono badge">{globalFatigue}/10</span>
            </div>
            <input
              type="range"
              min={1}
              max={10}
              value={globalFatigue}
              onChange={(e) => setGlobalFatigue(Number(e.target.value))}
            />
          </div>
          <div className="range-row">
            <div className="range-header">
              <span>Rodilla derecha post</span>
              <span className="mono badge badge-terracotta">{rightKneePain}/10</span>
            </div>
            <input
              type="range"
              min={0}
              max={10}
              value={rightKneePain}
              onChange={(e) => setRightKneePain(Number(e.target.value))}
            />
          </div>
          <div className="range-row">
            <div className="range-header">
              <span>Lumbar post</span>
              <span className="mono badge">{lumbarPain}/10</span>
            </div>
            <input
              type="range"
              min={0}
              max={10}
              value={lumbarPain}
              onChange={(e) => setLumbarPain(Number(e.target.value))}
            />
          </div>
          <div className="range-row">
            <div className="range-header">
              <span>Cansancio pierna izquierda post</span>
              <span className="mono badge">{leftLegFatigue}/10</span>
            </div>
            <input
              type="range"
              min={0}
              max={10}
              value={leftLegFatigue}
              onChange={(e) => setLeftLegFatigue(Number(e.target.value))}
            />
          </div>
        </div>

        <button className="btn btn-sage btn-block" onClick={handleSavePost}>
          <CheckCircle2 size={18} /> Guardar sesión en historial local
        </button>
      </div>
    );
  }

  // RUNNING STAGE
  if (!currentItem || !currentExercise) {
    return (
      <div className="card stack-sm">
        <h2 className="serif-h2">Sesión lista para cerrar</h2>
        <button
          className="btn btn-primary"
          onClick={() => onUpdateDraft({ ...draft, stage: 'post_checkin' })}
        >
          Ir al check-in final
        </button>
      </div>
    );
  }

  const totalExercises = draft.activeItems.length;
  const completedSetsForCurrent = draft.setLogs.filter(
    (s) => s.exerciseId === currentExercise.id
  ).length;
  const progressPct = Math.round(
    ((draft.currentExerciseIndex + completedSetsForCurrent / currentItem.sets) / totalExercises) *
      100
  );

  const advanceAfterExercise = (nextLogs: SetLog[], extraDraftPatch?: Partial<ActiveWorkoutDraft>) => {
    const nextExIndex = draft.currentExerciseIndex + 1;
    if (nextExIndex >= totalExercises) {
      onUpdateDraft({
        ...draft,
        ...extraDraftPatch,
        setLogs: nextLogs,
        restEndsAt: null,
        stage: 'post_checkin',
      });
    } else {
      onUpdateDraft({
        ...draft,
        ...extraDraftPatch,
        setLogs: nextLogs,
        currentExerciseIndex: nextExIndex,
        currentSetNumber: 1,
        restEndsAt: Date.now() + currentItem.restSec * 1000,
      });
    }
  };

  const handleCompleteSet = (flag: DiscomfortFlag = 'none') => {
    const newLog: SetLog = {
      id: `set_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      exerciseId: currentExercise.id,
      setNumber: draft.currentSetNumber,
      completedAt: new Date().toISOString(),
      rightValue: currentExercise.mode === 'hold_sec' ? rightVal : rightVal,
      leftValue: currentExercise.isUnilateral ? leftVal : undefined,
      rightRpe,
      leftRpe: currentExercise.isUnilateral ? leftRpe : undefined,
      discomfortFlag: flag,
      substitutedFromId: draft.substitutedMap[currentExercise.id],
    };

    const nextLogs = [...draft.setLogs, newLog];
    if (draft.currentSetNumber < currentItem.sets) {
      onUpdateDraft({
        ...draft,
        setLogs: nextLogs,
        currentSetNumber: draft.currentSetNumber + 1,
        restEndsAt: Date.now() + currentItem.restSec * 1000,
      });
    } else {
      advanceAfterExercise(nextLogs);
    }
  };

  const intraEval = evaluateIntraCheckIn(
    currentExercise,
    intraPain,
    intraSharp,
    intraNerve,
    exercises
  );

  const handleApplyIntraDecision = () => {
    const intraCi = makeCheckIn(
      'intra',
      draft.preCheckIn?.globalFatigue ?? 5,
      currentExercise.targetZones.includes('rodilla_der') ? intraPain : 0,
      currentExercise.targetZones.includes('lumbar') ? intraPain : 0,
      currentExercise.targetZones.includes('pie_der') || currentExercise.targetZones.includes('cadera_der')
        ? intraPain
        : 0,
      0,
      currentExercise.targetZones.includes('hombro_der') || currentExercise.targetZones.includes('codo_der')
        ? intraPain
        : 0,
      intraSharp,
      intraNerve,
      intraEval.decision === 'substitute'
        ? 'substitute'
        : intraEval.decision === 'stop_exercise' || intraEval.decision === 'skip_exercise'
          ? 'stop'
          : 'continue'
    );

    const nextIntra = [...draft.intraCheckIns, intraCi];
    setShowIntraModal(false);

    if (intraEval.decision === 'substitute' && intraEval.substituteExerciseId) {
      const subId = intraEval.substituteExerciseId;
      const updatedItems = draft.activeItems.map((it, idx) =>
        idx === draft.currentExerciseIndex ? { ...it, exerciseId: subId } : it
      );
      onUpdateDraft({
        ...draft,
        activeItems: updatedItems,
        intraCheckIns: nextIntra,
        substitutedMap: { ...draft.substitutedMap, [subId]: currentExercise.id },
        currentSetNumber: 1,
        restEndsAt: null,
      });
      return;
    }

    if (intraEval.decision === 'stop_exercise' || intraEval.decision === 'skip_exercise') {
      advanceAfterExercise(draft.setLogs, {
        intraCheckIns: nextIntra,
        skippedExerciseIds: [...draft.skippedExerciseIds, currentExercise.id],
      });
      return;
    }

    onUpdateDraft({ ...draft, intraCheckIns: nextIntra });
  };

  return (
    <div className="stack-md">
      {/* Header & progress */}
      <div className="stack-sm">
        <div className="row-between">
          <span className="section-label">
            Ejercicio {draft.currentExerciseIndex + 1} de {totalExercises} · Serie{' '}
            {draft.currentSetNumber} de {currentItem.sets}
          </span>
          <button
            className="btn btn-ghost btn-sm"
            style={{ minHeight: 32, padding: '2px 10px', fontSize: 12 }}
            onClick={() => onUpdateDraft({ ...draft, stage: 'post_checkin' })}
          >
            Terminar
          </button>
        </div>
        <div className="progress-track">
          <div className="progress-fill terracotta" style={{ width: `${progressPct}%` }} />
        </div>
        {draft.deloadApplied && (
          <span className="badge badge-ochre" style={{ alignSelf: 'flex-start' }}>
            Descarga automática activa (menos volumen hoy)
          </span>
        )}
      </div>

      {/* Rest timer overlay card */}
      {restSecLeft > 0 && (
        <div className="timer-box">
          <div className="row" style={{ fontSize: 12, opacity: 0.85 }}>
            <Timer size={15} /> Descanso entre series
          </div>
          <div className="timer-digits">{restSecLeft}s</div>
          <div className="row" style={{ gap: 8 }}>
            <button
              className="btn btn-secondary btn-sm"
              onClick={() =>
                onUpdateDraft({
                  ...draft,
                  restEndsAt: Math.max(Date.now(), (draft.restEndsAt ?? Date.now()) - 15000),
                })
              }
            >
              -15s
            </button>
            <button
              className="btn btn-secondary btn-sm"
              onClick={() =>
                onUpdateDraft({
                  ...draft,
                  restEndsAt: (draft.restEndsAt ?? Date.now()) + 15000,
                })
              }
            >
              +15s
            </button>
            <button
              className="btn btn-primary btn-sm"
              onClick={() => onUpdateDraft({ ...draft, restEndsAt: null })}
            >
              <SkipForward size={14} /> Saltar
            </button>
          </div>
        </div>
      )}

      {/* Active exercise card */}
      <article className="card stack-md">
        <div className="stack-sm">
          <div className="row-between">
            <span className="badge badge-sage">{currentExercise.phaseLabel}</span>
            {draft.substitutedMap[currentExercise.id] && (
              <span className="badge badge-ochre">Sustituto seguro</span>
            )}
          </div>
          <h1 className="serif-h2" style={{ fontSize: 26 }}>
            {currentExercise.name}
          </h1>
          <p style={{ margin: 0, fontSize: 13, color: '#575d53' }}>
            {currentExercise.executionCues[0]}
          </p>
        </div>

        <ExerciseDiagram
          type={currentExercise.diagramType}
          label={currentExercise.isUnilateral ? 'Empieza siempre por el LADO DERECHO' : 'Mantén fuerza simétrica en ambos lados'}
        />

        {/* Quick guide & assistant buttons */}
        <div className="row" style={{ gap: 8 }}>
          <button
            className="btn btn-secondary btn-sm"
            style={{ flex: 1 }}
            onClick={() => onOpenExerciseGuide(currentExercise)}
          >
            <Video size={15} color="#c4552d" /> Video YouTube y guía
          </button>
          <button
            className="btn btn-ghost btn-sm"
            onClick={() => onAskAssistant(`Explícame cómo hacer ${currentExercise.shortName}`)}
            aria-label="Preguntar al asistente"
          >
            <MessageSquare size={15} />
          </button>
        </div>

        {/* Hold timer for isometric exercises */}
        {currentExercise.mode === 'hold_sec' && (
          <div className="card-sand row-between">
            <div>
              <div style={{ fontSize: 11.5, color: '#575d53', fontWeight: 600 }}>
                Cronómetro de pausa
              </div>
              <div className="mono" style={{ fontSize: 28, fontWeight: 600 }}>
                {holdSecLeft}s
              </div>
            </div>
            <div className="row" style={{ gap: 6 }}>
              <button
                className="btn btn-dark btn-sm"
                onClick={() => setHoldRunning((r) => !r)}
              >
                {holdRunning ? <Pause size={15} /> : <Play size={15} />}
                {holdRunning ? 'Pausar' : 'Iniciar'}
              </button>
              <button
                className="btn btn-ghost btn-sm"
                onClick={() => {
                  setHoldRunning(false);
                  setHoldSecLeft(currentItem.repsOrSec);
                }}
              >
                Reiniciar
              </button>
            </div>
          </div>
        )}

        {/* Unilateral or Bilateral Set Logger */}
        {currentExercise.isUnilateral ? (
          <div className="uni-grid">
            <div className="uni-box right-focus">
              <div style={{ fontSize: 11.5, fontWeight: 700, color: '#a64320' }}>
                DERECHO (Prioridad)
              </div>
              <div className="stepper-row">
                <button
                  className="stepper-btn"
                  onClick={() => setRightVal((v) => Math.max(0, v - 1))}
                  aria-label="Disminuir lado derecho"
                >
                  −
                </button>
                <span className="mono" style={{ fontSize: 22, fontWeight: 600 }}>
                  {rightVal}
                  {currentExercise.mode === 'hold_sec' ? 's' : ''}
                </span>
                <button
                  className="stepper-btn"
                  onClick={() => setRightVal((v) => v + 1)}
                  aria-label="Aumentar lado derecho"
                >
                  +
                </button>
              </div>
              <div className="range-row" style={{ marginTop: 8 }}>
                <div className="row-between" style={{ fontSize: 11 }}>
                  <span>Esfuerzo</span>
                  <span className="mono">{rightRpe}/10</span>
                </div>
                <input
                  type="range"
                  min={1}
                  max={10}
                  value={rightRpe}
                  onChange={(e) => setRightRpe(Number(e.target.value))}
                />
              </div>
            </div>

            <div className="uni-box">
              <div style={{ fontSize: 11.5, fontWeight: 700, color: '#575d53' }}>
                IZQUIERDO (Control)
              </div>
              <div className="stepper-row">
                <button
                  className="stepper-btn"
                  onClick={() => setLeftVal((v) => Math.max(0, v - 1))}
                  aria-label="Disminuir lado izquierdo"
                >
                  −
                </button>
                <span className="mono" style={{ fontSize: 22, fontWeight: 600 }}>
                  {leftVal}
                  {currentExercise.mode === 'hold_sec' ? 's' : ''}
                </span>
                <button
                  className="stepper-btn"
                  onClick={() => setLeftVal((v) => v + 1)}
                  aria-label="Aumentar lado izquierdo"
                >
                  +
                </button>
              </div>
              <div className="range-row" style={{ marginTop: 8 }}>
                <div className="row-between" style={{ fontSize: 11 }}>
                  <span>Esfuerzo</span>
                  <span className="mono">{leftRpe}/10</span>
                </div>
                <input
                  type="range"
                  min={1}
                  max={10}
                  value={leftRpe}
                  onChange={(e) => setLeftRpe(Number(e.target.value))}
                />
              </div>
            </div>
          </div>
        ) : (
          <div className="uni-box">
            <div className="row-between">
              <span style={{ fontSize: 12.5, fontWeight: 700 }}>
                {currentExercise.mode === 'hold_sec' ? 'Segundos completados' : 'Repeticiones limpias'}
              </span>
              <span className="mono" style={{ fontSize: 12, color: '#575d53' }}>
                Objetivo: {currentItem.repsOrSec}
                {currentExercise.mode === 'hold_sec' ? 's' : ''}
              </span>
            </div>
            <div className="stepper-row">
              <button
                className="stepper-btn"
                onClick={() => setRightVal((v) => Math.max(1, v - 1))}
              >
                −
              </button>
              <span className="mono" style={{ fontSize: 26, fontWeight: 600 }}>
                {rightVal}
                {currentExercise.mode === 'hold_sec' ? 's' : ''}
              </span>
              <button className="stepper-btn" onClick={() => setRightVal((v) => v + 1)}>
                +
              </button>
            </div>
            <div className="range-row" style={{ marginTop: 8 }}>
              <div className="row-between" style={{ fontSize: 11.5 }}>
                <span>Esfuerzo percibido (RPE)</span>
                <span className="mono">{rightRpe}/10</span>
              </div>
              <input
                type="range"
                min={1}
                max={10}
                value={rightRpe}
                onChange={(e) => setRightRpe(Number(e.target.value))}
              />
            </div>
          </div>
        )}

        {/* Primary & safety actions */}
        <button className="btn btn-primary btn-block" onClick={() => handleCompleteSet('none')}>
          <CheckCircle2 size={18} />
          Completar serie {draft.currentSetNumber} de {currentItem.sets}
        </button>

        <button
          className="btn btn-ghost btn-block"
          style={{ borderColor: 'rgba(180, 46, 38, 0.35)', color: '#b42e26' }}
          onClick={() => {
            setIntraPain(3);
            setIntraSharp(false);
            setIntraNerve(false);
            setShowIntraModal(true);
          }}
        >
          <AlertTriangle size={16} /> ¿Molestia, pinchazo o tirón?
        </button>
      </article>

      {/* Intra-Set Safety Modal */}
      {showIntraModal && (
        <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label="Check-in de molestia">
          <div className="modal-sheet">
            <div className="modal-header">
              <div className="stack-sm">
                <span className="section-label">Protocolo de seguridad</span>
                <h2 className="serif-h2">¿Qué sientes en {currentExercise.shortName}?</h2>
              </div>
              <button className="icon-btn" onClick={() => setShowIntraModal(false)}>
                <X size={20} />
              </button>
            </div>

            <div className="range-row">
              <div className="range-header">
                <span>Nivel de molestia</span>
                <span className="mono badge badge-crimson">{intraPain}/10</span>
              </div>
              <input
                type="range"
                min={0}
                max={10}
                value={intraPain}
                onChange={(e) => setIntraPain(Number(e.target.value))}
              />
            </div>

            <div className="uni-grid">
              <label
                className={intraSharp ? 'card-crimson row' : 'card-sand row'}
                style={{ cursor: 'pointer', fontSize: 12.5, fontWeight: 600 }}
              >
                <input
                  type="checkbox"
                  checked={intraSharp}
                  onChange={(e) => setIntraSharp(e.target.checked)}
                />
                Pinchazo agudo
              </label>
              <label
                className={intraNerve ? 'card-crimson row' : 'card-sand row'}
                style={{ cursor: 'pointer', fontSize: 12.5, fontWeight: 600 }}
              >
                <input
                  type="checkbox"
                  checked={intraNerve}
                  onChange={(e) => setIntraNerve(e.target.checked)}
                />
                Tirón nervioso
              </label>
            </div>

            <div
              className={
                intraEval.decision === 'stop_exercise'
                  ? 'card-crimson stack-sm'
                  : intraEval.decision === 'substitute' || intraEval.decision === 'skip_exercise'
                    ? 'card-ochre stack-sm'
                    : 'card-sage stack-sm'
              }
            >
              <strong style={{ fontSize: 14 }}>{intraEval.headline}</strong>
              <p style={{ margin: 0, fontSize: 13 }}>{intraEval.message}</p>
            </div>

            <div className="row">
              <button
                className="btn btn-secondary"
                style={{ flex: 1 }}
                onClick={() => setShowIntraModal(false)}
              >
                Volver
              </button>
              <button
                className={`btn ${intraEval.decision === 'stop_exercise' ? 'btn-danger' : 'btn-primary'}`}
                style={{ flex: 1 }}
                onClick={handleApplyIntraDecision}
              >
                {intraEval.decision === 'substitute'
                  ? 'Usar sustituto'
                  : intraEval.decision === 'stop_exercise' || intraEval.decision === 'skip_exercise'
                    ? 'Detener / saltar'
                    : 'Seguir con cuidado'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
