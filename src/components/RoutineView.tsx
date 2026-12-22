import { useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Clock,
  Dumbbell,
  Edit3,
  Home,
  Play,
  Plus,
  RotateCcw,
  Trash2,
  Video,
  X,
} from 'lucide-react';
import { getExerciseById } from '../data/exercises';
import { extractYouTubeId } from '../services/storageService';
import type {
  BodyZone,
  Environment,
  Exercise,
  GymReadinessResult,
  Routine,
  RoutineExerciseItem,
} from '../types/rehab';

interface Props {
  routines: Routine[];
  exercises: Exercise[];
  customExercises: Exercise[];
  readiness: GymReadinessResult;
  environment: Environment;
  onChangeEnvironment: (env: Environment) => void;
  onStartRoutine: (routine: Routine) => void;
  onOpenExerciseGuide: (exercise: Exercise) => void;
  onUpdateRoutineItem: (routineId: string, index: number, patch: Partial<RoutineExerciseItem>) => void;
  onReorderRoutineItem: (routineId: string, from: number, to: number) => void;
  onRemoveRoutineItem: (routineId: string, index: number) => void;
  onAddExerciseToRoutine: (
    routineId: string,
    item: RoutineExerciseItem,
    customExercise?: Exercise
  ) => void;
  onResetRoutines: () => void;
  hasActiveDraft: boolean;
  onResumeDraft: () => void;
}

export function RoutineView({
  routines,
  exercises,
  customExercises,
  readiness,
  environment,
  onChangeEnvironment,
  onStartRoutine,
  onOpenExerciseGuide,
  onUpdateRoutineItem,
  onReorderRoutineItem,
  onRemoveRoutineItem,
  onAddExerciseToRoutine,
  onResetRoutines,
  hasActiveDraft,
  onResumeDraft,
}: Props) {
  const [editingRoutineId, setEditingRoutineId] = useState<string | null>(null);
  const [showAddForm, setShowAddForm] = useState(false);
  const [customName, setCustomName] = useState('');
  const [customSets, setCustomSets] = useState(3);
  const [customReps, setCustomReps] = useState(10);
  const [customMode, setCustomMode] = useState<'reps' | 'hold_sec'>('reps');
  const [customRest, setCustomRest] = useState(60);
  const [customYt, setCustomYt] = useState('');
  const [customCue, setCustomCue] = useState('');
  const [existingPickId, setExistingPickId] = useState('');

  const filtered = routines
    .filter((r) => r.environment === environment)
    .sort((a, b) => a.phaseOrder - b.phaseOrder);

  const editingRoutine = editingRoutineId
    ? routines.find((r) => r.id === editingRoutineId) ?? null
    : null;

  const handleAddCustom = () => {
    if (!editingRoutine) return;

    if (existingPickId) {
      const ex = getExerciseById(existingPickId, customExercises);
      if (ex) {
        onAddExerciseToRoutine(editingRoutine.id, {
          exerciseId: ex.id,
          sets: ex.defaultSets,
          repsOrSec: ex.defaultRepsOrSec,
          restSec: ex.defaultRestSec,
        });
      }
      setExistingPickId('');
      setShowAddForm(false);
      return;
    }

    if (!customName.trim()) return;
    const ytId = extractYouTubeId(customYt) ?? 'CU7Fn11YMTw';
    const newId = `custom_${Date.now()}`;
    const zones: BodyZone[] =
      editingRoutine.environment === 'casa' ? ['rodilla_der', 'lumbar'] : ['cadera_der'];

    const newExercise: Exercise = {
      id: newId,
      name: customName.trim(),
      shortName: customName.trim().slice(0, 22),
      environment: editingRoutine.environment,
      phaseLabel: 'Ejercicio propio / fisio',
      targetZones: zones,
      isUnilateral: false,
      defaultSets: customSets,
      defaultRepsOrSec: customReps,
      mode: customMode,
      defaultRestSec: customRest,
      equipment: 'Según indicación',
      youtubeId: ytId,
      youtubeTitle: customName.trim(),
      youtubeChannel: 'Enlace personalizado',
      diagramType: 'spine_neutral',
      executionCues: [
        customCue.trim() || 'Ejecuta el movimiento lento y sin dolor agudo.',
        'Mantén respiración fluida y columna neutra.',
      ],
      avoidMistakes: ['Detente si aparece pinchazo articular o tirón neural.'],
      whyForYou: 'Agregado manualmente a tu rutina personal.',
      safeSubstituteId: 'short_foot',
      isCustom: true,
    };

    onAddExerciseToRoutine(
      editingRoutine.id,
      {
        exerciseId: newId,
        sets: customSets,
        repsOrSec: customReps,
        restSec: customRest,
      },
      newExercise
    );
    setCustomName('');
    setCustomYt('');
    setCustomCue('');
    setShowAddForm(false);
  };

  return (
    <div className="stack-md">
      {/* Intro & safety reminder */}
      <div className="stack-sm">
        <span className="section-label">Plan conservador progresivo</span>
        <h1 className="serif-h1">
          {environment === 'casa' ? 'Recuperar base en casa' : 'Transición segura al gym'}
        </h1>
        <p style={{ margin: 0, fontSize: 13.5, color: '#575d53' }}>
          Prioridad lado derecho (rodilla, cadera y pie), columna neutra y cero fatiga innecesaria.
        </p>
      </div>

      {/* Resume draft banner */}
      {hasActiveDraft && (
        <div className="card-terracotta row-between">
          <div className="stack-sm" style={{ gap: 2 }}>
            <strong style={{ fontSize: 13.5, color: '#a64320' }}>
              Tienes una sesión en curso
            </strong>
            <span style={{ fontSize: 12, color: '#575d53' }}>
              Tus series se guardan automáticamente offline.
            </span>
          </div>
          <button className="btn btn-primary btn-sm" onClick={onResumeDraft}>
            Reanudar
          </button>
        </div>
      )}

      {/* Segmented Home / Gym Switcher */}
      <div className="segmented" role="tablist" aria-label="Entorno de entrenamiento">
        <button
          role="tab"
          aria-selected={environment === 'casa'}
          className={environment === 'casa' ? 'active' : ''}
          onClick={() => onChangeEnvironment('casa')}
        >
          <Home size={16} /> En Casa (Ahora)
        </button>
        <button
          role="tab"
          aria-selected={environment === 'gym'}
          className={environment === 'gym' ? 'active' : ''}
          onClick={() => onChangeEnvironment('gym')}
        >
          <Dumbbell size={16} /> Gym (Transición)
        </button>
      </div>

      {/* Gym readiness card */}
      <div className="card stack-sm">
        <div className="row-between">
          <span className="section-label">Preparación para el Gym</span>
          <span className="mono" style={{ fontSize: 13, fontWeight: 600, color: '#28664b' }}>
            {readiness.scorePct}%
          </span>
        </div>
        <div className="progress-track">
          <div className="progress-fill" style={{ width: `${readiness.scorePct}%` }} />
        </div>
        <div className="row-between" style={{ fontSize: 12.5, color: '#575d53' }}>
          <span>{readiness.statusLabel}</span>
          <span className="mono">
            {readiness.qualifyingCasaSessions}/{readiness.requiredCasaSessions} sesiones
          </span>
        </div>
        {environment === 'gym' && !readiness.isReady && (
          <div className="card-ochre" style={{ fontSize: 12.5, marginTop: 4 }}>
            Todavía puedes explorar las rutinas de Gym y ver sus videos; se recomienda empezar con
            cargas muy ligeras (RPE 5–6/10) cuando completes tu base en casa.
          </div>
        )}
      </div>

      {/* Routines list */}
      <div className="stack-md">
        {filtered.map((routine) => (
          <article key={routine.id} className="card stack-md">
            <div className="stack-sm">
              <div className="row-between">
                <span className="badge badge-sage">
                  {routine.environment === 'casa' ? `Fase ${routine.phaseOrder}` : `Sesión ${routine.phaseOrder === 1 ? 'A' : 'B'}`}
                </span>
                <span className="row" style={{ fontSize: 12, color: '#575d53', gap: 4 }}>
                  <Clock size={13} />
                  <span className="mono">{routine.estimatedMinutes} min</span> · {routine.items.length} ejerc.
                </span>
              </div>
              <h2 className="serif-h2">{routine.title}</h2>
              <p style={{ margin: 0, fontSize: 13.5, color: '#575d53' }}>{routine.subtitle}</p>
            </div>

            {/* Preview exercise list */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              {routine.items.map((item, idx) => {
                const ex = getExerciseById(item.exerciseId, customExercises);
                if (!ex) return null;
                return (
                  <button
                    key={`${routine.id}-${idx}-${item.exerciseId}`}
                    onClick={() => onOpenExerciseGuide(ex)}
                    style={{
                      appearance: 'none',
                      background: '#f4f1ea',
                      border: '1px solid #ddd6c7',
                      borderRadius: 10,
                      padding: '9px 11px',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: 8,
                      cursor: 'pointer',
                      textAlign: 'left',
                      color: '#181a17',
                    }}
                  >
                    <div style={{ minWidth: 0 }}>
                      <div
                        style={{
                          fontSize: 13.5,
                          fontWeight: 600,
                          overflow: 'hidden',
                          textOverflow: 'ellipsis',
                          whiteSpace: 'nowrap',
                        }}
                      >
                        {idx + 1}. {ex.shortName}
                      </div>
                      <div className="mono" style={{ fontSize: 11.5, color: '#575d53' }}>
                        {item.sets} × {item.repsOrSec}
                        {ex.mode === 'hold_sec' ? 's' : ' rep'} · descanso {item.restSec}s
                        {ex.isUnilateral ? ' · R/L' : ''}
                      </div>
                    </div>
                    <span
                      className="badge"
                      style={{ flexShrink: 0, background: '#fcfbf7', border: '1px solid #ddd6c7' }}
                    >
                      <Video size={12} color="#c4552d" /> Guía
                    </span>
                  </button>
                );
              })}
            </div>

            <div className="row" style={{ gap: 8 }}>
              <button
                className="btn btn-primary"
                style={{ flex: 1 }}
                onClick={() => onStartRoutine(routine)}
              >
                <Play size={16} /> Iniciar sesión
              </button>
              <button
                className="btn btn-secondary"
                onClick={() => {
                  setEditingRoutineId(routine.id);
                  setShowAddForm(false);
                }}
                aria-label={`Editar ${routine.title}`}
              >
                <Edit3 size={16} /> Editar
              </button>
            </div>
          </article>
        ))}
      </div>

      {/* Subtle medical disclaimer */}
      <div className="card-sand" style={{ fontSize: 12, color: '#575d53' }}>
        <strong>Nota de cuidado:</strong> KineFuerza es una herramienta de entrenamiento y registro
        personal; no sustituye diagnóstico ni terapia de un fisioterapeuta. Si hay dolor agudo o
        tirón nervioso, detente y consulta a un profesional.
      </div>

      {/* Routine Editor Modal */}
      {editingRoutine && (
        <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label="Editar rutina">
          <div className="modal-sheet">
            <div className="modal-header">
              <div className="stack-sm">
                <span className="section-label">Editor de rutina</span>
                <h2 className="serif-h2">{editingRoutine.title}</h2>
              </div>
              <button
                className="icon-btn"
                onClick={() => setEditingRoutineId(null)}
                aria-label="Cerrar editor"
              >
                <X size={20} />
              </button>
            </div>

            <div className="stack-sm">
              {editingRoutine.items.map((item, idx) => {
                const ex = getExerciseById(item.exerciseId, customExercises);
                if (!ex) return null;
                return (
                  <div key={`${item.exerciseId}-${idx}`} className="card" style={{ padding: 12 }}>
                    <div className="row-between" style={{ marginBottom: 8 }}>
                      <strong style={{ fontSize: 13.5 }}>{ex.shortName}</strong>
                      <div className="row" style={{ gap: 4 }}>
                        <button
                          className="icon-btn"
                          style={{ width: 32, height: 32 }}
                          disabled={idx === 0}
                          onClick={() => onReorderRoutineItem(editingRoutine.id, idx, idx - 1)}
                          aria-label="Subir ejercicio"
                        >
                          <ArrowUp size={14} />
                        </button>
                        <button
                          className="icon-btn"
                          style={{ width: 32, height: 32 }}
                          disabled={idx === editingRoutine.items.length - 1}
                          onClick={() => onReorderRoutineItem(editingRoutine.id, idx, idx + 1)}
                          aria-label="Bajar ejercicio"
                        >
                          <ArrowDown size={14} />
                        </button>
                        <button
                          className="icon-btn"
                          style={{ width: 32, height: 32, color: '#b42e26' }}
                          disabled={editingRoutine.items.length <= 1}
                          onClick={() => onRemoveRoutineItem(editingRoutine.id, idx)}
                          aria-label="Quitar ejercicio"
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                    </div>

                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 8 }}>
                      <label className="stack-sm" style={{ gap: 3, fontSize: 11.5 }}>
                        Series
                        <input
                          type="number"
                          min={1}
                          max={8}
                          className="input mono"
                          style={{ minHeight: 38, padding: '6px 8px' }}
                          value={item.sets}
                          onChange={(e) =>
                            onUpdateRoutineItem(editingRoutine.id, idx, {
                              sets: Number(e.target.value) || 1,
                            })
                          }
                        />
                      </label>
                      <label className="stack-sm" style={{ gap: 3, fontSize: 11.5 }}>
                        {ex.mode === 'hold_sec' ? 'Segundos' : 'Reps'}
                        <input
                          type="number"
                          min={1}
                          max={1800}
                          className="input mono"
                          style={{ minHeight: 38, padding: '6px 8px' }}
                          value={item.repsOrSec}
                          onChange={(e) =>
                            onUpdateRoutineItem(editingRoutine.id, idx, {
                              repsOrSec: Number(e.target.value) || 1,
                            })
                          }
                        />
                      </label>
                      <label className="stack-sm" style={{ gap: 3, fontSize: 11.5 }}>
                        Desc. (s)
                        <input
                          type="number"
                          min={10}
                          max={300}
                          className="input mono"
                          style={{ minHeight: 38, padding: '6px 8px' }}
                          value={item.restSec}
                          onChange={(e) =>
                            onUpdateRoutineItem(editingRoutine.id, idx, {
                              restSec: Number(e.target.value) || 30,
                            })
                          }
                        />
                      </label>
                    </div>
                  </div>
                );
              })}
            </div>

            {showAddForm ? (
              <div className="card-sand stack-sm">
                <span className="section-label">Añadir ejercicio existente o de fisio</span>
                <select
                  className="select"
                  value={existingPickId}
                  onChange={(e) => setExistingPickId(e.target.value)}
                >
                  <option value="">-- Crear nuevo ejercicio propio --</option>
                  {exercises.map((ex) => (
                    <option key={ex.id} value={ex.id}>
                      {ex.shortName} ({ex.phaseLabel})
                    </option>
                  ))}
                </select>

                {!existingPickId && (
                  <>
                    <input
                      className="input"
                      placeholder="Nombre del ejercicio (ej. Deslizamiento tibial)"
                      value={customName}
                      onChange={(e) => setCustomName(e.target.value)}
                    />
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 6 }}>
                      <input
                        type="number"
                        className="input mono"
                        value={customSets}
                        onChange={(e) => setCustomSets(Number(e.target.value) || 3)}
                        placeholder="Series"
                      />
                      <input
                        type="number"
                        className="input mono"
                        value={customReps}
                        onChange={(e) => setCustomReps(Number(e.target.value) || 10)}
                        placeholder="Reps/seg"
                      />
                      <select
                        className="select"
                        value={customMode}
                        onChange={(e) => setCustomMode(e.target.value as 'reps' | 'hold_sec')}
                      >
                        <option value="reps">Reps</option>
                        <option value="hold_sec">Seg</option>
                      </select>
                    </div>
                    <input
                      className="input"
                      placeholder="Nota de técnica"
                      value={customCue}
                      onChange={(e) => setCustomCue(e.target.value)}
                    />
                    <input
                      className="input"
                      placeholder="URL o ID de YouTube (opcional)"
                      value={customYt}
                      onChange={(e) => setCustomYt(e.target.value)}
                    />
                    <input
                      type="number"
                      className="input mono"
                      value={customRest}
                      onChange={(e) => setCustomRest(Number(e.target.value) || 60)}
                      placeholder="Descanso en segundos"
                    />
                  </>
                )}

                <div className="row">
                  <button className="btn btn-primary btn-sm" style={{ flex: 1 }} onClick={handleAddCustom}>
                    Agregar a rutina
                  </button>
                  <button className="btn btn-ghost btn-sm" onClick={() => setShowAddForm(false)}>
                    Cancelar
                  </button>
                </div>
              </div>
            ) : (
              <button className="btn btn-secondary btn-block" onClick={() => setShowAddForm(true)}>
                <Plus size={16} /> Añadir ejercicio o tarea de fisio
              </button>
            )}

            <div className="row" style={{ justifyContent: 'space-between' }}>
              <button
                className="btn btn-ghost btn-sm"
                onClick={() => {
                  onResetRoutines();
                }}
              >
                <RotateCcw size={14} /> Restaurar base
              </button>
              <button className="btn btn-dark btn-sm" onClick={() => setEditingRoutineId(null)}>
                Guardar cambios
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
