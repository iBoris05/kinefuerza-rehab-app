# KineFuerza v1.1.0 · Entrenamiento y Recuperación (Android APK)

Aplicación personal **offline-first** en español diseñada para reducir la fatiga, mejorar el control articular del lado derecho (rodilla, cadera, apoyo del pie, hombro y codo leve), proteger la zona lumbar (sin flexiones agresivas que irriten el nervio) y acompañarte **semana a semana** en tu transición **En Casa → Gym**.

> **Aviso importante:** Esta aplicación es una guía y bitácora de entrenamiento seguro; **no sustituye diagnóstico ni tratamiento de un fisioterapeuta**.

## Novedades en v1.1.0

- **Calendario multi-semana (8+ semanas) y Plan de Hoy:** organiza automáticamente tus días (`Bloques 1–4`), alterna sesiones de fuerza y **Movilidad 10 min**, permite **Pasar hoy a mañana** o elegir tus días de entrenamiento (`L M X J V S D`).
- **Recordatorios nativos en Android:** alarmas semanales de entrenamiento y pausa diaria lumbar/pie derecho con soporte tras reiniciar el teléfono (`ReminderBridge`, sin necesidad de permisos exactos complejos).
- **Google en 1 toque (sin tokens ni Google Cloud):** selector nativo de cuenta de Google del teléfono y respaldo/auto-respaldo directo hacia Google Drive (`NativeSyncBridge`).
- **Coach IA inteligente (Local + Gemini 2.5 Flash opcional):** lee tu calendario, historial de sesiones y molestias con memoria multi-turno, ofrece **botones de acción directa** (cambiar ejercicios, posponer el día, activar recordatorios) y permite conectar opcionalmente una API key gratuita de Google AI Studio.

## Comandos de desarrollo

```bash
npm install
npm test
npm run build
npx cap sync android
```

## Compilar APK localmente en Windows

```powershell
$env:JAVA_HOME = "C:\Program Files\Android\Android Studio\jbr"
$env:ANDROID_HOME = "$env:LOCALAPPDATA\Android\Sdk"
cd android
.\gradlew.bat assembleDebug
```
