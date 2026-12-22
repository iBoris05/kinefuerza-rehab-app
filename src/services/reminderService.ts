import type { ReminderConfig } from '../types/rehab';

export interface ReminderBridgePlugin {
  requestPermission: () => Promise<{ granted: boolean }>;
  scheduleReminders: (payload: {
    enabled: boolean;
    workoutTime: string;
    daysCsv: string;
    postureEnabled: boolean;
    postureTime: string;
  }) => Promise<{ scheduled: boolean; message: string }>;
  triggerTestNotification: (payload: {
    title: string;
    body: string;
  }) => Promise<{ sent: boolean; message: string }>;
}

export interface ReminderResult {
  success: boolean;
  permissionGranted: boolean;
  message: string;
}

function getNativeBridge(): ReminderBridgePlugin | undefined {
  const cap = (globalThis as unknown as {
    Capacitor?: { Plugins?: { ReminderBridge?: ReminderBridgePlugin } };
  }).Capacitor;
  return cap?.Plugins?.ReminderBridge;
}

export function createDefaultReminderConfig(): ReminderConfig {
  return {
    enabled: false,
    workoutTime: '18:30',
    daysOfWeek: [1, 3, 5, 6],
    postureEnabled: false,
    postureTime: '11:30',
    permissionGranted: false,
  };
}

export async function requestReminderPermission(
  bridge: ReminderBridgePlugin | undefined = getNativeBridge()
): Promise<boolean> {
  if (bridge) {
    try {
      const res = await bridge.requestPermission();
      return Boolean(res.granted);
    } catch {
      return false;
    }
  }

  if (typeof Notification !== 'undefined' && typeof Notification.requestPermission === 'function') {
    const res = await Notification.requestPermission();
    return res === 'granted';
  }

  return true;
}

export async function syncRemindersWithOS(
  config: ReminderConfig,
  bridge: ReminderBridgePlugin | undefined = getNativeBridge()
): Promise<ReminderResult> {
  if (bridge) {
    try {
      const granted =
        config.enabled || config.postureEnabled ? await requestReminderPermission(bridge) : true;
      if (!granted) {
        return {
          success: false,
          permissionGranted: false,
          message:
            'Permiso de notificaciones denegado en Android. Actívalo en Ajustes → Apps → KineFuerza.',
        };
      }
      const res = await bridge.scheduleReminders({
        enabled: config.enabled,
        workoutTime: config.workoutTime,
        daysCsv: config.daysOfWeek.join(','),
        postureEnabled: config.postureEnabled,
        postureTime: config.postureTime,
      });
      return {
        success: res.scheduled,
        permissionGranted: true,
        message: res.message,
      };
    } catch {
      return {
        success: false,
        permissionGranted: false,
        message: 'No se pudo programar el recordatorio nativo en este dispositivo.',
      };
    }
  }

  // Browser / offline fallback
  return {
    success: true,
    permissionGranted: config.enabled || config.postureEnabled,
    message: config.enabled
      ? `Horario guardado (${config.workoutTime}). Al instalar el APK en Android se activará la alarma nativa diaria.`
      : 'Recordatorios desactivados.',
  };
}

export async function sendTestReminderNotification(
  todayPlanLabel: string,
  bridge: ReminderBridgePlugin | undefined = getNativeBridge()
): Promise<ReminderResult> {
  const title = 'KineFuerza · Momento de cuidar tu cuerpo';
  const body = `Hoy en tu plan: ${todayPlanLabel}.`;

  if (bridge) {
    try {
      const granted = await requestReminderPermission(bridge);
      if (!granted) {
        return {
          success: false,
          permissionGranted: false,
          message: 'Permite las notificaciones en Android para ver el aviso de prueba.',
        };
      }
      const res = await bridge.triggerTestNotification({ title, body });
      return {
        success: res.sent,
        permissionGranted: true,
        message: res.message,
      };
    } catch {
      return {
        success: false,
        permissionGranted: false,
        message: 'No se pudo enviar la notificación de prueba.',
      };
    }
  }

  if (typeof Notification !== 'undefined') {
    try {
      if (Notification.permission === 'default') {
        await Notification.requestPermission();
      }
      if (Notification.permission === 'granted') {
        new Notification(title, { body });
        return {
          success: true,
          permissionGranted: true,
          message: 'Notificación de prueba enviada al navegador.',
        };
      }
    } catch {
      // Ignore browser notification restrictions
    }
  }

  return {
    success: true,
    permissionGranted: false,
    message: `Vista previa: "${title} — ${body}"`,
  };
}
