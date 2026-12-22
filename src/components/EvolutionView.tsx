import { useState } from 'react';
import {
  Activity,
  CloudUpload,
  Copy,
  Download,
  FileText,
  HardDriveDownload,
  HeartPulse,
  ShieldCheck,
  Upload,
} from 'lucide-react';
import { generatePhysioReport } from '../services/checkInEngine';
import {
  backupToGoogleDrive,
  restoreFromGoogleDrive,
  syncWorkoutToHealth,
} from '../services/googleSyncService';
import { exportDatabaseJson, importDatabaseJson } from '../services/storageService';
import type { AppDatabase, GymReadinessResult } from '../types/rehab';

interface Props {
  db: AppDatabase;
  readiness: GymReadinessResult;
  onUpdateGoogleConfig: (patch: Partial<AppDatabase['googleSyncConfig']>) => void;
  onRestoreDatabase: (nextDb: AppDatabase) => void;
}

export function EvolutionView({
  db,
  readiness,
  onUpdateGoogleConfig,
  onRestoreDatabase,
}: Props) {
  const [syncMessage, setSyncMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [showReport, setShowReport] = useState(false);
  const [showOAuthConfig, setShowOAuthConfig] = useState(false);
  const [tokenInput, setTokenInput] = useState(db.googleSyncConfig.accessToken ?? '');
  const [clientIdInput, setClientIdInput] = useState(db.googleSyncConfig.clientId ?? '');
  const [emailInput, setEmailInput] = useState(db.googleSyncConfig.connectedEmail ?? '');

  const recentSessions = [...db.sessions].slice(-7);
  const reportText = generatePhysioReport(db.sessions, readiness);

  const handleSaveGoogleConfig = () => {
    onUpdateGoogleConfig({
      clientId: clientIdInput.trim(),
      connectedEmail: emailInput.trim() || null,
      accessToken: tokenInput.trim() || null,
    });
    setSyncMessage('Credenciales locales actualizadas (no se suben a ningún servidor externo).');
    setShowOAuthConfig(false);
  };

  const handleBackupDrive = async () => {
    setBusy(true);
    const res = await backupToGoogleDrive(db, db.googleSyncConfig.accessToken ?? '');
    setSyncMessage(res.message);
    if (res.success) {
      onUpdateGoogleConfig({
        lastDriveBackupAt: res.timestamp,
        driveFileId: res.fileId ?? db.googleSyncConfig.driveFileId,
      });
    }
    setBusy(false);
  };

  const handleRestoreDrive = async () => {
    setBusy(true);
    const res = await restoreFromGoogleDrive(db.googleSyncConfig.accessToken ?? '');
    setSyncMessage(res.message);
    if (res.success && res.restoredDatabase) {
      onRestoreDatabase(res.restoredDatabase);
    }
    setBusy(false);
  };

  const handleHealthSync = async () => {
    const latest = db.sessions[db.sessions.length - 1];
    if (!latest) {
      setSyncMessage('Completa al menos una sesión antes de sincronizar con Health Connect.');
      return;
    }
    setBusy(true);
    const res = await syncWorkoutToHealth(latest, db.googleSyncConfig.accessToken);
    setSyncMessage(res.message);
    if (res.success) {
      onUpdateGoogleConfig({ lastHealthSyncAt: res.timestamp });
    }
    setBusy(false);
  };

  const handleExportLocal = () => {
    const json = exportDatabaseJson(db);
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `kinefuerza_respaldo_${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    setSyncMessage('Archivo JSON descargado en tu dispositivo.');
  };

  const handleImportFile = (file: File | undefined) => {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const nextDb = importDatabaseJson(String(reader.result ?? ''));
        onRestoreDatabase(nextDb);
        setSyncMessage(`Respaldo local restaurado (${nextDb.sessions.length} sesiones).`);
      } catch (err) {
        setSyncMessage(err instanceof Error ? err.message : 'Archivo inválido.');
      }
    };
    reader.readAsText(file);
  };

  const handleCopyReport = async () => {
    try {
      await navigator.clipboard.writeText(reportText);
      setSyncMessage('Informe copiado al portapapeles para enviar a tu fisio.');
    } catch {
      setSyncMessage('Selecciona el texto del informe manualmente para copiarlo.');
    }
  };

  return (
    <div className="stack-md">
      <div className="stack-sm">
        <span className="section-label">Evolución y respaldo</span>
        <h1 className="serif-h1">Tu progreso articular</h1>
        <p style={{ margin: 0, fontSize: 13.5, color: '#575d53' }}>
          Todo se guarda primero en tu teléfono para funcionar 100% sin conexión.
        </p>
      </div>

      {/* KPI summary */}
      <div className="kpi-grid">
        <div className="kpi-card">
          <span className="kpi-value">{db.sessions.length}</span>
          <span className="kpi-label">Sesiones</span>
        </div>
        <div className="kpi-card">
          <span className="kpi-value" style={{ color: '#28664b' }}>
            {readiness.avgSymmetry !== null ? `${readiness.avgSymmetry}%` : '—'}
          </span>
          <span className="kpi-label">Simetría R/L</span>
        </div>
        <div className="kpi-card">
          <span className="kpi-value" style={{ color: '#c4552d' }}>
            {readiness.avgPain !== null ? `${readiness.avgPain}/10` : '—'}
          </span>
          <span className="kpi-label">Dolor prom.</span>
        </div>
      </div>

      {/* SVG Pain & Fatigue Trend Chart */}
      <div className="card stack-sm">
        <div className="row-between">
          <span className="section-label">Tendencia de dolor y fatiga (últimas 7)</span>
          <Activity size={15} color="#575d53" />
        </div>
        {recentSessions.length === 0 ? (
          <p style={{ margin: 0, fontSize: 13, color: '#575d53' }}>
            Cuando completes sesiones verás aquí tu evolución de fatiga, rodilla derecha y lumbar.
          </p>
        ) : (
          <svg viewBox="0 0 320 110" width="100%" height="110" role="img" aria-label="Gráfico de tendencia">
            <line x1="24" y1="90" x2="306" y2="90" stroke="#ddd6c7" strokeWidth="1" />
            <line x1="24" y1="54" x2="306" y2="54" stroke="#eae4d7" strokeWidth="1" strokeDasharray="3 3" />
            <line x1="24" y1="18" x2="306" y2="18" stroke="#eae4d7" strokeWidth="1" strokeDasharray="3 3" />
            <text x="4" y="93" fontSize="9" fill="#6f756a">0</text>
            <text x="4" y="57" fontSize="9" fill="#6f756a">5</text>
            <text x="2" y="21" fontSize="9" fill="#6f756a">10</text>
            {recentSessions.map((s, idx) => {
              const step = recentSessions.length > 1 ? 260 / (recentSessions.length - 1) : 0;
              const x = 36 + idx * step;
              const ci = s.postCheckIn ?? s.preCheckIn;
              const fatY = 90 - (ci.globalFatigue / 10) * 72;
              const kneeY = 90 - (ci.rightKneePain / 10) * 72;
              return (
                <g key={s.id}>
                  <circle cx={x} cy={fatY} r="4.5" fill="#28664b" />
                  <circle cx={x} cy={kneeY} r="4" fill="#c4552d" />
                  <text x={x - 6} y="104" fontSize="8.5" fill="#575d53">
                    S{idx + 1}
                  </text>
                </g>
              );
            })}
          </svg>
        )}
        <div className="row" style={{ gap: 12, fontSize: 11.5, color: '#575d53' }}>
          <span className="row" style={{ gap: 4 }}>
            <span style={{ width: 8, height: 8, borderRadius: '50%', background: '#28664b' }} />
            Fatiga global
          </span>
          <span className="row" style={{ gap: 4 }}>
            <span style={{ width: 8, height: 8, borderRadius: '50%', background: '#c4552d' }} />
            Rodilla derecha
          </span>
        </div>
      </div>

      {/* Physio Report Generator */}
      <div className="card stack-sm">
        <div className="row-between">
          <div>
            <span className="section-label">Para valoración profesional</span>
            <h2 className="serif-h2">Informe para fisioterapeuta</h2>
          </div>
          <FileText size={18} color="#28664b" />
        </div>
        <div className="row" style={{ gap: 8 }}>
          <button
            className="btn btn-secondary btn-sm"
            style={{ flex: 1 }}
            onClick={() => setShowReport((v) => !v)}
          >
            {showReport ? 'Ocultar vista previa' : 'Ver resumen clínico'}
          </button>
          <button className="btn btn-dark btn-sm" onClick={handleCopyReport}>
            <Copy size={14} /> Copiar
          </button>
        </div>
        {showReport && (
          <pre
            className="mono"
            style={{
              margin: 0,
              padding: 10,
              background: '#f4f1ea',
              border: '1px solid #ddd6c7',
              borderRadius: 10,
              fontSize: 10.5,
              whiteSpace: 'pre-wrap',
              maxHeight: 220,
              overflowY: 'auto',
            }}
          >
            {reportText}
          </pre>
        )}
      </div>

      {/* Optional Google Account Sync (Drive & Health Connect / Google Fit) */}
      <div className="card stack-md">
        <div className="row-between">
          <div>
            <span className="section-label">Sincronización opcional</span>
            <h2 className="serif-h2">Google Drive y Health Connect</h2>
          </div>
          <span className="badge badge-sage">
            <ShieldCheck size={12} /> Local activo
          </span>
        </div>

        <p style={{ margin: 0, fontSize: 12.5, color: '#575d53' }}>
          No necesitas iniciar sesión para entrenar. Si deseas respaldar tu historial en Google Drive
          o enviar sesiones a Health Connect / Google Fit, configura tu Client ID OAuth (ver{' '}
          <span className="mono">GOOGLE_SETUP.md</span>).
        </p>

        {db.googleSyncConfig.connectedEmail && (
          <div className="card-sage" style={{ fontSize: 12.5 }}>
            Cuenta configurada: <strong>{db.googleSyncConfig.connectedEmail}</strong>
            {db.googleSyncConfig.lastDriveBackupAt && (
              <div>
                Último respaldo Drive:{' '}
                {new Date(db.googleSyncConfig.lastDriveBackupAt).toLocaleString('es-ES')}
              </div>
            )}
          </div>
        )}

        <div className="uni-grid">
          <button className="btn btn-secondary btn-sm" disabled={busy} onClick={handleBackupDrive}>
            <CloudUpload size={15} /> Respaldar Drive
          </button>
          <button className="btn btn-secondary btn-sm" disabled={busy} onClick={handleRestoreDrive}>
            <HardDriveDownload size={15} /> Restaurar Drive
          </button>
        </div>

        <button className="btn btn-dark btn-sm btn-block" disabled={busy} onClick={handleHealthSync}>
          <HeartPulse size={15} /> Sincronizar Health Connect / Google Fit
        </button>

        <button
          className="btn btn-ghost btn-sm btn-block"
          onClick={() => setShowOAuthConfig((v) => !v)}
        >
          {showOAuthConfig ? 'Ocultar configuración OAuth' : 'Configurar credenciales Google OAuth'}
        </button>

        {showOAuthConfig && (
          <div className="card-sand stack-sm">
            <input
              className="input"
              placeholder="Correo Google (etiqueta personal)"
              value={emailInput}
              onChange={(e) => setEmailInput(e.target.value)}
            />
            <input
              className="input mono"
              placeholder="OAuth Client ID de Google Cloud"
              value={clientIdInput}
              onChange={(e) => setClientIdInput(e.target.value)}
            />
            <input
              type="password"
              className="input mono"
              placeholder="Token OAuth de sesión (solo local)"
              value={tokenInput}
              onChange={(e) => setTokenInput(e.target.value)}
            />
            <button className="btn btn-primary btn-sm" onClick={handleSaveGoogleConfig}>
              Guardar en dispositivo
            </button>
          </div>
        )}

        <div style={{ borderTop: '1px solid #ddd6c7', paddingTop: 10 }} className="uni-grid">
          <button className="btn btn-ghost btn-sm" onClick={handleExportLocal}>
            <Download size={14} /> Exportar JSON
          </button>
          <label className="btn btn-ghost btn-sm" style={{ cursor: 'pointer' }}>
            <Upload size={14} /> Importar JSON
            <input
              type="file"
              accept="application/json"
              style={{ display: 'none' }}
              onChange={(e) => handleImportFile(e.target.files?.[0])}
            />
          </label>
        </div>

        {syncMessage && (
          <div className="card-terracotta" style={{ fontSize: 12.5 }}>
            {syncMessage}
          </div>
        )}
      </div>

      {/* Session history list */}
      <div className="card stack-sm">
        <span className="section-label">Historial reciente</span>
        {db.sessions.length === 0 ? (
          <p style={{ margin: 0, fontSize: 13, color: '#575d53' }}>
            Todavía no hay entrenamientos guardados.
          </p>
        ) : (
          [...db.sessions]
            .reverse()
            .slice(0, 8)
            .map((s) => (
              <div
                key={s.id}
                style={{
                  padding: '9px 0',
                  borderBottom: '1px solid #eae4d7',
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  gap: 8,
                }}
              >
                <div style={{ minWidth: 0 }}>
                  <div style={{ fontSize: 13.5, fontWeight: 600 }}>{s.routineTitle}</div>
                  <div className="mono" style={{ fontSize: 11.5, color: '#575d53' }}>
                    {new Date(s.completedAt).toLocaleDateString('es-ES')} · {s.environment.toUpperCase()} · {s.setLogs.length} series
                  </div>
                </div>
                <span className={s.symmetryScore !== null && s.symmetryScore >= 85 ? 'badge badge-sage' : 'badge'}>
                  {s.symmetryScore !== null ? `Sim ${s.symmetryScore}%` : 'Ok'}
                </span>
              </div>
            ))
        )}
      </div>
    </div>
  );
}
