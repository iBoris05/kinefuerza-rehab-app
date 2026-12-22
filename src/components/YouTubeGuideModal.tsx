import { useState } from 'react';
import { AlertTriangle, CheckCircle2, ExternalLink, PlayCircle, X } from 'lucide-react';
import { BODY_ZONE_LABELS, type Exercise } from '../types/rehab';
import { ExerciseDiagram } from './ExerciseDiagram';

interface Props {
  exercise: Exercise;
  onClose: () => void;
  onAskAssistant?: (question: string) => void;
}

export function YouTubeGuideModal({ exercise, onClose, onAskAssistant }: Props) {
  const [showEmbed, setShowEmbed] = useState(false);
  const watchUrl = `https://www.youtube.com/watch?v=${exercise.youtubeId}`;
  const embedUrl = `https://www.youtube-nocookie.com/embed/${exercise.youtubeId}?rel=0&modestbranding=1`;

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label={exercise.name}>
      <div className="modal-sheet">
        <div className="modal-header">
          <div className="stack-sm" style={{ flex: 1 }}>
            <span className="section-label">{exercise.phaseLabel}</span>
            <h2 className="serif-h2">{exercise.name}</h2>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginTop: 2 }}>
              {exercise.targetZones.map((zone) => (
                <span key={zone} className="badge badge-terracotta">
                  {BODY_ZONE_LABELS[zone]}
                </span>
              ))}
              {exercise.isUnilateral && <span className="badge">Unilateral</span>}
            </div>
          </div>
          <button className="icon-btn" onClick={onClose} aria-label="Cerrar guía">
            <X size={20} />
          </button>
        </div>

        <ExerciseDiagram
          type={exercise.diagramType}
          label={`Equipo: ${exercise.equipment}`}
        />

        {/* Video section */}
        <div className="stack-sm">
          <div className="row-between">
            <span className="section-label">Video investigado en YouTube</span>
            <span style={{ fontSize: 11.5, color: '#575d53', fontWeight: 600 }}>
              Canal: {exercise.youtubeChannel}
            </span>
          </div>

          {showEmbed ? (
            <div className="video-frame-wrap">
              <iframe
                src={embedUrl}
                title={exercise.youtubeTitle}
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                allowFullScreen
              />
            </div>
          ) : (
            <button
              className="btn btn-dark btn-block"
              onClick={() => setShowEmbed(true)}
            >
              <PlayCircle size={18} />
              Reproducir video aquí (requiere internet)
            </button>
          )}

          <a
            href={watchUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="btn btn-secondary btn-sm btn-block"
          >
            <ExternalLink size={15} />
            Abrir en la app de YouTube
          </a>
        </div>

        {/* Why for user */}
        <div className="card-sage stack-sm">
          <span style={{ fontSize: 12, fontWeight: 700, color: '#28664b' }}>
            Por qué está en tu plan
          </span>
          <p style={{ margin: 0, fontSize: 13.5 }}>{exercise.whyForYou}</p>
        </div>

        {/* Step-by-step execution */}
        <div className="stack-sm">
          <span className="section-label">Ejecución paso a paso</span>
          {exercise.executionCues.map((cue, idx) => (
            <div key={idx} className="row" style={{ alignItems: 'flex-start' }}>
              <CheckCircle2
                size={16}
                color="#28664b"
                style={{ flexShrink: 0, marginTop: 3 }}
              />
              <span style={{ fontSize: 13.5 }}>{cue}</span>
            </div>
          ))}
        </div>

        {/* Mistakes to avoid */}
        <div className="card-terracotta stack-sm">
          <span
            className="row"
            style={{ fontSize: 12, fontWeight: 700, color: '#a64320' }}
          >
            <AlertTriangle size={14} /> Qué evitar (tu perfil)
          </span>
          {exercise.avoidMistakes.map((mistake, idx) => (
            <p key={idx} style={{ margin: 0, fontSize: 13 }}>
              • {mistake}
            </p>
          ))}
        </div>

        <div className="row" style={{ gap: 8 }}>
          {onAskAssistant && (
            <button
              className="btn btn-secondary"
              style={{ flex: 1 }}
              onClick={() => {
                onClose();
                onAskAssistant(`Explícame cómo hacer ${exercise.shortName}`);
              }}
            >
              Preguntar al asistente
            </button>
          )}
          <button className="btn btn-primary" style={{ flex: 1 }} onClick={onClose}>
            Entendido
          </button>
        </div>
      </div>
    </div>
  );
}
