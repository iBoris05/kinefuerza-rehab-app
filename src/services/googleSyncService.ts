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

export interface NativeSyncBridge {
  pickGoogleAccount: () => Promise<{ connected: boolean; email: string | null; message?: string }>;
  saveBackupToDrive: (payload: {
    json: string;
    forcePicker: boolean;
  }) => Promise<{
    success: boolean;
    autoSaved?: boolean;
    uri?: string;
    message: string;
  }>;
  openBackupFromDrive: () => Promise<{
    success: boolean;
    json?: string;
    uri?: string;
    message: string;
  }>;
  unlinkAccount?: () => Promise<{ unlinked: boolean }>;
}

export interface SyncTransport {
  fetch: (url: string, init?: RequestInit) => Promise<SyncHttpResponse>;
  healthBridge?: HealthConnectBridge;
  nativeSyncBridge?: NativeSyncBridge;
}

export interface DriveSyncResult {
  success: boolean;
  fileId?: string;
  uri?: string;
  autoSaved?: boolean;
  timestamp: string;
  message: string;
  restoredDatabase?: AppDatabase;
}

export interface OneTapAccountResult {
  connected: boolean;
  email: string | null;
  authMethod: 'android_native' | 'oauth_web' | 'none';
  message: string;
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
    Capacitor?: {
      Plugins?: {
        HealthConnectBridge?: HealthConnectBridge;
        NativeSyncBridge?: NativeSyncBridge;
      };
    };
  }).Capacitor;

  return {
    fetch: (url, init) => fetch(url, init) as Promise<SyncHttpResponse>,
    healthBridge: cap?.Plugins?.HealthConnectBridge,
    nativeSyncBridge: cap?.Plugins?.NativeSyncBridge,
  };
}

export async function connectGoogleOneTap(
  transport: SyncTransport = getDefaultTransport()
): Promise<OneTapAccountResult> {
  if (transport.nativeSyncBridge) {
    try {
      const res = await transport.nativeSyncBridge.pickGoogleAccount();
      if (res.connected && res.email) {
        return {
          connected: true,
          email: res.email,
          authMethod: 'android_native',
          message: `Cuenta vinculada: ${res.email}. Ya puedes guardar y restaurar en Google Drive con 1 toque.`,
        };
      }
      return {
        connected: false,
        email: null,
        authMethod: 'none',
        message: res.message ?? 'Selección de cuenta cancelada.',
      };
    } catch {
      return {
        connected: false,
        email: null,
        authMethod: 'none',
        message: 'No se pudo abrir el selector de cuentas de Android.',
      };
    }
  }

  return {
    connected: false,
    email: null,
    authMethod: 'none',
    message:
      'En el APK de Android se abre automáticamente el selector de cuentas de Google de tu teléfono. En web puedes escribir tu correo etiqueta abajo o usar respaldo JSON.',
  };
}

export async function saveBackupOneTap(
  db: AppDatabase,
  forcePicker = false,
  transport: SyncTransport = getDefaultTransport()
): Promise<DriveSyncResult> {
  const now = new Date().toISOString();

  // 1. Native Android 1-tap Google Drive Document Provider (no OAuth token needed!)
  if (transport.nativeSyncBridge) {
    try {
      const json = exportDatabaseJson(db);
      const res = await transport.nativeSyncBridge.saveBackupToDrive({ json, forcePicker });
      return {
        success: res.success,
        uri: res.uri,
        autoSaved: res.autoSaved,
        timestamp: now,
        message: res.message,
      };
    } catch {
      return {
        success: false,
        timestamp: now,
        message: 'No se pudo guardar en Google Drive ahora. Tu historial local sigue intacto.',
      };
    }
  }

  // 2. If Web OAuth token exists, use Google Drive v3 REST API
  if (db.googleSyncConfig.accessToken?.trim()) {
    return backupToGoogleDrive(db, db.googleSyncConfig.accessToken, transport);
  }

  // 3. Browser fallback: download JSON file cleanly
  return {
    success: false,
    timestamp: now,
    message:
      'En el APK de Android este botón abre Google Drive directo. En el navegador usa "Exportar JSON" para guardarlo.',
  };
}

export async function restoreBackupOneTap(
  db: AppDatabase,
  transport: SyncTransport = getDefaultTransport()
): Promise<DriveSyncResult> {
  const now = new Date().toISOString();

  if (transport.nativeSyncBridge) {
    try {
      const res = await transport.nativeSyncBridge.openBackupFromDrive();
      if (!res.success || !res.json) {
        return {
          success: false,
          timestamp: now,
          message: res.message || 'No se seleccionó ningún archivo de respaldo.',
        };
      }
      const restoredDatabase = importDatabaseJson(res.json);
      return {
        success: true,
        uri: res.uri,
        timestamp: now,
        message: `Respaldo restaurado desde Google Drive (${restoredDatabase.sessions.length} sesiones).`,
        restoredDatabase,
      };
    } catch (err) {
      return {
        success: false,
        timestamp: now,
        message:
          err instanceof Error
            ? err.message
            : 'El archivo seleccionado no es un respaldo válido de KineFuerza.',
      };
    }
  }

  if (db.googleSyncConfig.accessToken?.trim()) {
    return restoreFromGoogleDrive(db.googleSyncConfig.accessToken, transport);
  }

  return {
    success: false,
    timestamp: now,
    message:
      'En el APK de Android este botón abre Google Drive directo. En el navegador usa "Importar JSON".',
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

  if (accessToken && accessToken.trim()) {
    try {
      const endpoint = `https://www.googleapis.com/fitness/v1/users/me/sessions/${encodeURIComponent(session.id)}`;
      const payload = {
        id: session.id,
        name: `KineFuerza · ${session.routineTitle}`,
        description: `Entrenamiento guiado (${session.environment}). Simetría: ${session.symmetryScore ?? 'N/A'}%.`,
        startTimeMillis,
        endTimeMillis,
        activityType: 80,
        application: {
          name: 'KineFuerza',
          version: '1.1.0',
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
      'Guardado localmente. Para sincronizar con Health Connect, instálalo desde Play Store y toca este botón.',
    syncedCount: 0,
  };
}
