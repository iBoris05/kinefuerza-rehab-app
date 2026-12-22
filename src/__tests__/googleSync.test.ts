import { describe, expect, it, vi } from 'vitest';
import { createInitialDatabase } from '../services/storageService';
import {
  backupToGoogleDrive,
  connectGoogleOneTap,
  restoreBackupOneTap,
  restoreFromGoogleDrive,
  saveBackupOneTap,
  syncWorkoutToHealth,
  type SyncHttpResponse,
  type SyncTransport,
} from '../services/googleSyncService';
import type { PainCheckIn, WorkoutSession } from '../types/rehab';

function makeJsonResponse(data: unknown, ok = true, status = 200): SyncHttpResponse {
  return {
    ok,
    status,
    json: async () => data,
    text: async () => JSON.stringify(data),
  };
}

const sampleCheckIn: PainCheckIn = {
  id: 'ci_1',
  timestamp: '2026-12-22T10:00:00Z',
  stage: 'pre',
  globalFatigue: 4,
  rightKneePain: 1,
  lumbarPain: 1,
  rightHipFootPain: 1,
  leftLegFatigue: 2,
  rightUpperPain: 0,
  sharpPain: false,
  nerveRadiation: false,
  actionTaken: 'continue',
};

const sampleSession: WorkoutSession = {
  id: 'sess_sync_1',
  routineId: 'casa_fase_1',
  routineTitle: 'Casa 1 · Base Articular y Pisada',
  environment: 'casa',
  startedAt: '2026-12-22T10:00:00Z',
  completedAt: '2026-12-22T10:22:00Z',
  deloadApplied: false,
  preCheckIn: sampleCheckIn,
  intraCheckIns: [],
  postCheckIn: { ...sampleCheckIn, stage: 'post' },
  setLogs: [],
  symmetryScore: 92,
  rightDeficitPct: 8,
  totalDurationSec: 1320,
};

describe('Google Drive & Health Connect / Google Fit Sync (mocked transports)', () => {
  it('stays gracefully offline when no OAuth token is configured', async () => {
    const db = createInitialDatabase();
    const res = await backupToGoogleDrive(db, '');
    expect(res.success).toBe(false);
    expect(res.message.toLowerCase()).toContain('local');
  });

  it('creates a new Google Drive appDataFolder backup when none exists', async () => {
    const db = createInitialDatabase();
    db.sessions = [sampleSession];
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(makeJsonResponse({ files: [] }))
      .mockResolvedValueOnce(makeJsonResponse({ id: 'drive_file_001', name: 'kinefuerza_rehab_backup.json' }));

    const transport: SyncTransport = { fetch: fetchMock };
    const res = await backupToGoogleDrive(db, 'mock-oauth-token', transport);

    expect(res.success).toBe(true);
    expect(res.fileId).toBe('drive_file_001');
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(fetchMock.mock.calls[1][0]).toContain('upload/drive/v3/files?uploadType=multipart');
  });

  it('restores routines and sessions from mocked Google Drive backup', async () => {
    const db = createInitialDatabase();
    db.sessions = [sampleSession];

    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(makeJsonResponse({ files: [{ id: 'drive_file_001' }] }))
      .mockResolvedValueOnce(makeJsonResponse(db));

    const res = await restoreFromGoogleDrive('mock-oauth-token', { fetch: fetchMock });
    expect(res.success).toBe(true);
    expect(res.restoredDatabase?.sessions).toHaveLength(1);
    expect(res.restoredDatabase?.sessions[0].symmetryScore).toBe(92);
  });

  it('prefers native Android Health Connect bridge when available', async () => {
    const writeWorkoutSession = vi.fn().mockResolvedValue({
      synced: true,
      channel: 'health_connect',
      message: 'Registrado en Health Connect.',
    });
    const transport: SyncTransport = {
      fetch: vi.fn(),
      healthBridge: {
        isAvailable: vi.fn().mockResolvedValue({ available: true, packageName: 'com.google.android.apps.healthdata' }),
        writeWorkoutSession,
      },
    };

    const res = await syncWorkoutToHealth(sampleSession, null, transport);
    expect(res.success).toBe(true);
    expect(res.channel).toBe('health_connect');
    expect(writeWorkoutSession).toHaveBeenCalledTimes(1);
  });

  it('falls back to Google Fit REST Sessions API when Health Connect bridge is unavailable', async () => {
    const fetchMock = vi.fn().mockResolvedValue(makeJsonResponse({ id: sampleSession.id }));
    const res = await syncWorkoutToHealth(sampleSession, 'mock-oauth-token', { fetch: fetchMock });

    expect(res.success).toBe(true);
    expect(res.channel).toBe('google_fit_rest');
    expect(fetchMock.mock.calls[0][0]).toContain('fitness/v1/users/me/sessions/sess_sync_1');
  });

  it('connects Google account and saves/restores Drive backup in 1 tap via native Android bridge', async () => {
    const db = createInitialDatabase();
    db.sessions = [sampleSession];
    const nativeSyncBridge = {
      pickGoogleAccount: vi.fn().mockResolvedValue({ connected: true, email: 'boris@gmail.com' }),
      saveBackupToDrive: vi.fn().mockResolvedValue({
        success: true,
        autoSaved: true,
        uri: 'content://com.google.android.apps.docs.storage/document/123',
        message: 'Respaldo actualizado automáticamente en Google Drive.',
      }),
      openBackupFromDrive: vi.fn().mockResolvedValue({
        success: true,
        json: JSON.stringify(db),
        uri: 'content://com.google.android.apps.docs.storage/document/123',
        message: 'Leído desde Drive.',
      }),
    };

    const transport: SyncTransport = { fetch: vi.fn(), nativeSyncBridge };
    const acc = await connectGoogleOneTap(transport);
    expect(acc.connected).toBe(true);
    expect(acc.email).toBe('boris@gmail.com');

    const saveRes = await saveBackupOneTap(db, false, transport);
    expect(saveRes.success).toBe(true);
    expect(saveRes.autoSaved).toBe(true);

    const restoreRes = await restoreBackupOneTap(db, transport);
    expect(restoreRes.success).toBe(true);
    expect(restoreRes.restoredDatabase?.sessions).toHaveLength(1);
  });
});
