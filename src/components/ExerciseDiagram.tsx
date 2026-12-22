import type { DiagramType } from '../types/rehab';

interface Props {
  type: DiagramType;
  label?: string;
}

export function ExerciseDiagram({ type, label }: Props) {
  return (
    <div
      style={{
        background: '#efeae0',
        border: '1px solid #ddd6c7',
        borderRadius: 12,
        padding: '10px 12px',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        gap: 6,
      }}
    >
      <svg
        viewBox="0 0 260 118"
        width="100%"
        height="108"
        role="img"
        aria-label={label ?? 'Guía biomecánica del ejercicio'}
      >
        <defs>
          <pattern id="kf-grid" width="20" height="20" patternUnits="userSpaceOnUse">
            <path d="M 20 0 L 0 0 0 20" fill="none" stroke="#e2dbcd" strokeWidth="0.8" />
          </pattern>
        </defs>
        <rect x="0" y="0" width="260" height="118" rx="8" fill="url(#kf-grid)" />

        {/* Baseline floor */}
        <line x1="20" y1="98" x2="240" y2="98" stroke="#c5bcae" strokeWidth="2" />

        {type === 'foot_tripod' && (
          <g>
            {/* Foot silhouette */}
            <path
              d="M52 84 C50 64, 72 52, 110 56 C145 60, 178 48, 206 60 C216 66, 212 88, 195 92 L62 94 Z"
              fill="#fcfbf7"
              stroke="#181a17"
              strokeWidth="2.2"
            />
            {/* Arch curve highlighted in sage */}
            <path
              d="M88 92 Q132 68 176 90"
              fill="none"
              stroke="#28664b"
              strokeWidth="2.5"
              strokeDasharray="5 3"
            />
            {/* 3 tripod points */}
            <circle cx="72" cy="90" r="6" fill="#c4552d" />
            <circle cx="182" cy="87" r="6" fill="#c4552d" />
            <circle cx="198" cy="78" r="5" fill="#c4552d" />
            <text x="64" y="42" fontSize="10" fill="#181a17" fontWeight="600">
              Trípode: talón + 1.º y 5.º metatarso
            </text>
            <text x="108" y="69" fontSize="9.5" fill="#28664b" fontWeight="700">
              Arco activo
            </text>
          </g>
        )}

        {type === 'knee_tke' && (
          <g>
            {/* Anchor post */}
            <rect x="34" y="24" width="12" height="74" rx="3" fill="#575d53" />
            {/* Resistance band */}
            <line x1="46" y1="62" x2="148" y2="62" stroke="#c4552d" strokeWidth="4" strokeLinecap="round" />
            {/* Leg silhouette */}
            <line x1="158" y1="18" x2="148" y2="62" stroke="#181a17" strokeWidth="10" strokeLinecap="round" />
            <line x1="148" y1="62" x2="156" y2="96" stroke="#181a17" strokeWidth="9" strokeLinecap="round" />
            {/* Foot */}
            <line x1="154" y1="96" x2="178" y2="96" stroke="#181a17" strokeWidth="6" strokeLinecap="round" />
            {/* Knee focus ring */}
            <circle cx="148" cy="62" r="10" fill="none" stroke="#c4552d" strokeWidth="2.4" />
            <path d="M164 62 L182 62" stroke="#28664b" strokeWidth="2.2" markerEnd="url(#arrow)" />
            <text x="58" y="54" fontSize="9.5" fill="#c4552d" fontWeight="700">
              Banda detrás
            </text>
            <text x="164" y="45" fontSize="9.5" fill="#28664b" fontWeight="700">
              Extensión 2s
            </text>
          </g>
        )}

        {type === 'glute_bridge' && (
          <g>
            {/* Body triangle */}
            <line x1="60" y1="94" x2="132" y2="54" stroke="#181a17" strokeWidth="9" strokeLinecap="round" />
            <line x1="132" y1="54" x2="188" y2="68" stroke="#181a17" strokeWidth="8" strokeLinecap="round" />
            <line x1="188" y1="68" x2="196" y2="95" stroke="#181a17" strokeWidth="8" strokeLinecap="round" />
            <circle cx="48" cy="90" r="8" fill="#fcfbf7" stroke="#181a17" strokeWidth="2" />
            {/* Neutral line */}
            <line x1="62" y1="92" x2="188" y2="66" stroke="#28664b" strokeWidth="2" strokeDasharray="4 3" />
            {/* Hip focus */}
            <circle cx="132" cy="54" r="9" fill="none" stroke="#c4552d" strokeWidth="2.4" />
            <text x="98" y="36" fontSize="10" fill="#28664b" fontWeight="700">
              Columna neutra · Pausa 3s
            </text>
          </g>
        )}

        {type === 'clamshell' && (
          <g>
            <circle cx="58" cy="64" r="8" fill="#fcfbf7" stroke="#181a17" strokeWidth="2" />
            <line x1="66" y1="68" x2="128" y2="72" stroke="#181a17" strokeWidth="9" strokeLinecap="round" />
            {/* Bottom bent leg */}
            <line x1="128" y1="72" x2="168" y2="86" stroke="#575d53" strokeWidth="7" strokeLinecap="round" />
            <line x1="168" y1="86" x2="198" y2="76" stroke="#575d53" strokeWidth="6" strokeLinecap="round" />
            {/* Top opening knee */}
            <line x1="128" y1="72" x2="166" y2="46" stroke="#181a17" strokeWidth="8" strokeLinecap="round" />
            <line x1="166" y1="46" x2="198" y2="76" stroke="#181a17" strokeWidth="7" strokeLinecap="round" />
            <circle cx="128" cy="72" r="9" fill="none" stroke="#c4552d" strokeWidth="2.4" />
            <text x="112" y="30" fontSize="10" fill="#c4552d" fontWeight="700">
              Glúteo medio (sin rotar pelvis)
            </text>
          </g>
        )}

        {type === 'spine_neutral' && (
          <g>
            {/* Torso */}
            <line x1="92" y1="54" x2="166" y2="54" stroke="#181a17" strokeWidth="9" strokeLinecap="round" />
            <circle cx="78" cy="50" r="8" fill="#fcfbf7" stroke="#181a17" strokeWidth="2" />
            {/* Support arm & knee */}
            <line x1="96" y1="56" x2="96" y2="95" stroke="#575d53" strokeWidth="6" strokeLinecap="round" />
            <line x1="164" y1="56" x2="164" y2="95" stroke="#575d53" strokeWidth="6" strokeLinecap="round" />
            {/* Extended opposite limbs */}
            <line x1="90" y1="52" x2="36" y2="48" stroke="#c4552d" strokeWidth="6" strokeLinecap="round" />
            <line x1="168" y1="54" x2="222" y2="54" stroke="#c4552d" strokeWidth="6" strokeLinecap="round" />
            {/* Neutral green line */}
            <line x1="88" y1="43" x2="174" y2="43" stroke="#28664b" strokeWidth="2.5" strokeDasharray="5 3" />
            <text x="90" y="32" fontSize="10" fill="#28664b" fontWeight="700">
              Espalda plana · cero flexión lumbar
            </text>
          </g>
        )}

        {(type === 'spanish_squat' || type === 'step_up') && (
          <g>
            {type === 'step_up' && (
              <rect x="118" y="78" width="64" height="20" rx="2" fill="#d9d1c1" stroke="#575d53" strokeWidth="1.5" />
            )}
            {type === 'spanish_squat' && (
              <>
                <rect x="42" y="26" width="10" height="72" rx="2" fill="#575d53" />
                <line x1="52" y1="68" x2="132" y2="68" stroke="#c4552d" strokeWidth="4" />
              </>
            )}
            <circle cx={type === 'step_up' ? 148 : 168} cy="24" r="8" fill="#fcfbf7" stroke="#181a17" strokeWidth="2" />
            <line
              x1={type === 'step_up' ? 148 : 168}
              y1="32"
              x2={type === 'step_up' ? 146 : 160}
              y2="58"
              stroke="#181a17"
              strokeWidth="8"
              strokeLinecap="round"
            />
            <line
              x1={type === 'step_up' ? 146 : 160}
              y1="58"
              x2={type === 'step_up' ? 132 : 132}
              y2="68"
              stroke="#181a17"
              strokeWidth="7"
              strokeLinecap="round"
            />
            <line
              x1="132"
              y1="68"
              x2="134"
              y2={type === 'step_up' ? 78 : 96}
              stroke="#181a17"
              strokeWidth="7"
              strokeLinecap="round"
            />
            <circle cx="132" cy="68" r="8" fill="none" stroke="#c4552d" strokeWidth="2.4" />
            <text x="68" y="34" fontSize="9.8" fill="#28664b" fontWeight="700">
              {type === 'step_up' ? 'Bajada lenta 3s · escalón bajo' : 'Espinilla vertical · 45–60°'}
            </text>
          </g>
        )}

        {(type === 'side_plank' || type === 'calf_raise' || type === 'upper_neutral' || type === 'gym_machine') && (
          <g>
            {type === 'side_plank' && (
              <>
                <circle cx="72" cy="48" r="8" fill="#fcfbf7" stroke="#181a17" strokeWidth="2" />
                <line x1="80" y1="54" x2="184" y2="74" stroke="#181a17" strokeWidth="9" strokeLinecap="round" />
                <line x1="90" y1="58" x2="90" y2="95" stroke="#c4552d" strokeWidth="6" strokeLinecap="round" />
                <line x1="184" y1="74" x2="184" y2="95" stroke="#575d53" strokeWidth="6" strokeLinecap="round" />
                <line x1="78" y1="45" x2="186" y2="66" stroke="#28664b" strokeWidth="2" strokeDasharray="4 3" />
                <text x="108" y="38" fontSize="10" fill="#28664b" fontWeight="700">
                  Codo bajo hombro · cadera alta
                </text>
              </>
            )}
            {type === 'calf_raise' && (
              <>
                <line x1="70" y1="22" x2="70" y2="96" stroke="#c5bcae" strokeWidth="4" />
                <circle cx="136" cy="24" r="8" fill="#fcfbf7" stroke="#181a17" strokeWidth="2" />
                <line x1="136" y1="32" x2="136" y2="64" stroke="#181a17" strokeWidth="8" strokeLinecap="round" />
                <line x1="136" y1="64" x2="136" y2="88" stroke="#181a17" strokeWidth="7" strokeLinecap="round" />
                <line x1="126" y1="84" x2="152" y2="96" stroke="#c4552d" strokeWidth="6" strokeLinecap="round" />
                <circle cx="144" cy="94" r="5" fill="#c4552d" />
                <text x="86" y="54" fontSize="9.8" fill="#28664b" fontWeight="700">
                  Apoyo dedo gordo
                </text>
              </>
            )}
            {type === 'upper_neutral' && (
              <>
                <circle cx="130" cy="28" r="8" fill="#fcfbf7" stroke="#181a17" strokeWidth="2" />
                <line x1="130" y1="36" x2="130" y2="76" stroke="#181a17" strokeWidth="10" strokeLinecap="round" />
                <line x1="100" y1="48" x2="160" y2="48" stroke="#c4552d" strokeWidth="6" strokeLinecap="round" />
                <line x1="80" y1="48" x2="180" y2="48" stroke="#28664b" strokeWidth="2" strokeDasharray="4 3" />
                <circle cx="104" cy="48" r="6" fill="none" stroke="#c4552d" strokeWidth="2.2" />
                <text x="72" y="88" fontSize="10" fill="#28664b" fontWeight="700">
                  Agarre neutro · codos 35–45° · escápulas atrás
                </text>
              </>
            )}
            {type === 'gym_machine' && (
              <>
                <rect x="64" y="34" width="12" height="54" rx="4" fill="#575d53" />
                <rect x="64" y="80" width="56" height="10" rx="3" fill="#575d53" />
                <rect x="176" y="36" width="10" height="44" rx="3" fill="#c4552d" transform="rotate(-12 176 36)" />
                <circle cx="88" cy="36" r="8" fill="#fcfbf7" stroke="#181a17" strokeWidth="2" />
                <line x1="88" y1="44" x2="90" y2="76" stroke="#181a17" strokeWidth="9" strokeLinecap="round" />
                <line x1="90" y1="76" x2="136" y2="66" stroke="#181a17" strokeWidth="7" strokeLinecap="round" />
                <line x1="136" y1="66" x2="176" y2="58" stroke="#181a17" strokeWidth="7" strokeLinecap="round" />
                <text x="98" y="30" fontSize="9.8" fill="#28664b" fontWeight="700">
                  Respaldo firme · rango controlado
                </text>
              </>
            )}
          </g>
        )}
      </svg>
      {label && (
        <span style={{ fontSize: 11.5, color: '#575d53', fontWeight: 500 }}>{label}</span>
      )}
    </div>
  );
}
