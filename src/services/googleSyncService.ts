import type { AppDatabase, WorkoutSession } from '../types/rehab';
import { exportDatabaseJson, importDatabaseJson } from './storageService';

export const DRIVE_BACKUP_FILENAME = 'kinefuerza_rehab_backup.json';

export interface SyncHttpResponse {
  ok: boolean;
  status: number;
  text: () => Promise<string>;
  json: () => Promise<unknown>;
}

export interface HealthConnectBridge {
  isAvailable: () => Promise<{ available: boolean; packageName: string }>;
  writeWorkoutSession: (payload: {
    sessionId: string;
    title: string;
    startTimeMillis: number;
    endTimeMillis: number;
    notes: string;
  }) => Promise<{ synced: boolean; channel: string; message: string }>;
  openSettings?: () => Promise<void>;
}

export interface SyncTransport {
  fetch: (url: string, init?: RequestInit) => Promise<SyncHttpResponse>;
  healthBridge?: HealthConnectBridge;
}

export interface DriveSyncResult {
  success: boolean;
  fileId?: string;
  timestamp: string;
  message: string;
  restoredDatabase?: AppDatabase;
}

export interface HealthSyncResult {
  success: boolean;
  channel: 'health_connect' | 'google_fit_rest' | 'local_pending';
  timestamp: string;
  message: string;
  syncedCount: number;
}

function getDefaultTransport(): SyncTransport {
  const cap = (globalThis as unknown as {
    Capacitor?: { Plugins?: { HealthConnectBridge?: HealthConnectBridge } };
  }).Capacitor;

  return {
    fetch: (url, init) => fetch(url, init) as Promise<SyncHttpResponse>,
    healthBridge: cap?.Plugins?.HealthConnectBridge,
  };
}

export async function backupToGoogleDrive(
  db: AppDatabase,
  accessToken: string,
  transport: SyncTransport = getDefaultTransport()
): Promise<DriveSyncResult> {
  const now = new Date().toISOString();
  if (!accessToken.trim()) {
    return {
      success: false,
      timestamp: now,
      message:
        'Sin sesión de Google activa. Tus datos siguen guardados localmente y puedes conectar OAuth cuando quieras.',
    };
  }

  try {
    const headers = { Authorization: `Bearer ${accessToken.trim()}` };

    // 1. Check if backup file already exists in Drive appDataFolder
    const searchUrl =
      `https://www.googleapis.com/drive/v3/files?spaces=appDataFolder&q=` +
      encodeURIComponent(`name='${DRIVE_BACKUP_FILENAME}' and trashed=false`) +
      `&fields=files(id,name,modifiedTime)`;
    const searchRes = await transport.fetch(searchUrl, { method: 'GET', headers });
    if (!searchRes.ok) {
      return {
        success: false,
        timestamp: now,
        message: `Google Drive respondió ${searchRes.status}. Revisa tu token OAuth o permisos de drive.appdata.`,
      };
    }

    const searchData = (await searchRes.json()) as { files?: Array<{ id: string }> };
    const existingId = searchData.files?.[0]?.id ?? db.googleSyncConfig.driveFileId;
    const jsonPayload = exportDatabaseJson(db);

    if (existingId) {
      const updateRes = await transport.fetch(
        `https://www.googleapis.com/upload/drive/v3/files/${encodeURIComponent(existingId)}?uploadType=media`,
        {
          method: 'PATCH',
          headers: {
            ...headers,
            'Content-Type': 'application/json; charset=UTF-8',
          },
          body: jsonPayload,
        }
      );
      if (!updateRes.ok) {
        return {
          success: false,
          timestamp: now,
          message: `Error al actualizar el respaldo en Drive (${updateRes.status}).`,
        };
      }
      return {
        success: true,
        fileId: existingId,
        timestamp: now,
        message: 'Respaldo actualizado en Google Drive correctamente.',
      };
    }

    // Create new multipart file inside appDataFolder
    const boundary = 'kinefuerza_drive_boundary_v1';
    const metadata = JSON.stringify({
      name: DRIVE_BACKUP_FILENAME,
      parents: ['appDataFolder'],
      mimeType: 'application/json',
    });
    const body =
      `--${boundary}\r\n` +
      `Content-Type: application/json; charset=UTF-8\r\n\r\n` +
      `${metadata}\r\n` +
      `--${boundary}\r\n` +
      `Content-Type: application/json; charset=UTF-8\r\n\r\n` +
      `${jsonPayload}\r\n` +
      `--${boundary}--`;

    const createRes = await transport.fetch(
      'https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id,name',
      {
        method: 'POST',
        headers: {
          ...headers,
          'Content-Type': `multipart/related; boundary=${boundary}`,
        },
        body,
      }
    );

    if (!createRes.ok) {
      return {
        success: false,
        timestamp: now,
        message: `No se pudo crear el respaldo en Drive (${createRes.status}).`,
      };
    }

    const created = (await createRes.json()) as { id?: string };
    return {
      success: true,
      fileId: created.id,
      timestamp: now,
      message: 'Nuevo respaldo guardado en Google Drive (appDataFolder).',
    };
  } catch {
    return {
      success: false,
      timestamp: now,
      message: 'Sin conexión a internet. Tu historial local está seguro en el teléfono.',
    };
  }
}

export async function restoreFromGoogleDrive(
  accessToken: string,
  transport: SyncTransport = getDefaultTransport()
): Promise<DriveSyncResult> {
  const now = new Date().toISOString();
  if (!accessToken.trim()) {
    return {
      success: false,
      timestamp: now,
      message: 'Conecta tu cuenta de Google antes de restaurar desde Drive.',
    };
  }

  try {
    const headers = { Authorization: `Bearer ${accessToken.trim()}` };
    const searchUrl =
      `https://www.googleapis.com/drive/v3/files?spaces=appDataFolder&q=` +
      encodeURIComponent(`name='${DRIVE_BACKUP_FILENAME}' and trashed=false`) +
      `&fields=files(id,name,modifiedTime)`;
    const searchRes = await transport.fetch(searchUrl, { method: 'GET', headers });
    if (!searchRes.ok) {
      return {
        success: false,
        timestamp: now,
        message: `No se pudo consultar Google Drive (${searchRes.status}).`,
      };
    }

    const searchData = (await searchRes.json()) as { files?: Array<{ id: string }> };
    const fileId = searchData.files?.[0]?.id;
    if (!fileId) {
      return {
        success: false,
        timestamp: now,
        message: 'Aún no existe un respaldo previo en Google Drive.',
      };
    }

    const dlRes = await transport.fetch(
      `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(fileId)}?alt=media`,
      { method: 'GET', headers }
    );
    if (!dlRes.ok) {
      return {
        success: false,
        timestamp: now,
        message: `Error al descargar respaldo de Drive (${dlRes.status}).`,
      };
    }

    const rawText = await dlRes.text();
    const restoredDatabase = importDatabaseJson(rawText);
    return {
      success: true,
      fileId,
      timestamp: now,
      message: `Respaldo restaurado: ${restoredDatabase.sessions.length} sesiones y ${restoredDatabase.routines.length} rutinas.`,
      restoredDatabase,
    };
  } catch (err) {
    return {
      success: false,
      timestamp: now,
      message:
        err instanceof Error
          ? err.message
          : 'No fue posible conectar con Google Drive en este momento.',
    };
  }
}

export async function syncWorkoutToHealth(
  session: WorkoutSession,
  accessToken: string | null,
  transport: SyncTransport = getDefaultTransport()
): Promise<HealthSyncResult> {
  const now = new Date().toISOString();
  const startTimeMillis = new Date(session.startedAt).getTime();
  const endTimeMillis = Math.max(
    startTimeMillis + 60_000,
    new Date(session.completedAt).getTime()
  );

  // 1. Prefer native Android Health Connect bridge when inside the APK
  if (transport.healthBridge) {
    try {
      const avail = await transport.healthBridge.isAvailable();
      if (avail.available) {
        const res = await transport.healthBridge.writeWorkoutSession({
          sessionId: session.id,
          title: `KineFuerza · ${session.routineTitle}`,
          startTimeMillis,
          endTimeMillis,
          notes: `Ambiente: ${session.environment} | Simetría: ${session.symmetryScore ?? 'N/A'}%`,
        });
        if (res.synced) {
          return {
            success: true,
            channel: 'health_connect',
            timestamp: now,
            message: res.message,
            syncedCount: 1,
          };
        }
      }
    } catch {
      // Fall through to Google Fit REST if token is available
    }
  }

  // 2. Fallback to Google Fit REST Sessions API when OAuth token is provided
  if (accessToken && accessToken.trim()) {
    try {
      const endpoint = `https://www.googleapis.com/fitness/v1/users/me/sessions/${encodeURIComponent(session.id)}`;
      const payload = {
        id: session.id,
        name: `KineFuerza · ${session.routineTitle}`,
        description: `Entrenamiento guiado (${session.environment}). Simetría: ${session.symmetryScore ?? 'N/A'}%.`,
        startTimeMillis,
        endTimeMillis,
        activityType: 80, // Strength training
        application: {
          name: 'KineFuerza',
          version: '1.0.0',
        },
      };
      const res = await transport.fetch(endpoint, {
        method: 'PUT',
        headers: {
          Authorization: `Bearer ${accessToken.trim()}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(payload),
      });

      if (res.ok) {
        return {
          success: true,
          channel: 'google_fit_rest',
          timestamp: now,
          message: 'Sesión sincronizada con Google Fit / Health API.',
          syncedCount: 1,
        };
      }

      return {
        success: false,
        channel: 'local_pending',
        timestamp: now,
        message: `Google Fit respondió ${res.status}. Revisa tus credenciales OAuth en GOOGLE_SETUP.md.`,
        syncedCount: 0,
      };
    } catch {
      return {
        success: false,
        channel: 'local_pending',
        timestamp: now,
        message: 'Sin conexión. La sesión quedó guardada localmente para sincronizar luego.',
        syncedCount: 0,
      };
    }
  }

  return {
    success: false,
    channel: 'local_pending',
    timestamp: now,
    message:
      'Guardado localmente. Para sincronizar con Google Fit / Health Connect, configura tu cuenta Google o abre Health Connect en Android.',
    syncedCount: 0,
  };
}
