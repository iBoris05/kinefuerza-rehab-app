# KineFuerza · Entrenamiento y Recuperación (Android APK)

Aplicación personal offline-first en español diseñada para reducir la fatiga, mejorar el control articular del lado derecho (rodilla, cadera, apoyo del pie, hombro y codo leve), proteger la zona lumbar (sin flexiones agresivas que irriten el nervio) y preparar la transición gradual **En Casa → Gym**.

> **Aviso importante:** Esta aplicación es una guía y bitácora de entrenamiento seguro; **no sustituye diagnóstico ni tratamiento de un fisioterapeuta**.

## Funciones principales

- **Rutinas progresivas editables (Casa y Gym):** 5 programas base (`Casa 1–3` y `Gym A–B`) con 20 ejercicios y videos reales verificados de YouTube + diagramas biomecánicos SVG.
- **Entrenamiento guiado serie por serie:** cronómetro para pausas isométricas, temporizador automático de descanso (`-15s`, `+15s`, `Saltar`), y registro unilateral **Lado Derecho (Prioridad)** vs **Lado Izquierdo (Control de compensación)**.
- **Check-ins de dolor y fatiga (pre / intra / post):** regla del semáforo con descarga automática de volumen, sustitución segura ante pinchazo agudo y alerta inmediata ante tirón neural.
- **Evolución e informe para fisioterapeuta:** métricas de simetría R/L, indicador de preparación Casa → Gym y resumen clínico copiable.
- **Asistente offline sin API keys:** reglas deterministas sobre tus ejercicios, rutinas y check-ins.
- **Offline-first + Google opcional:** persistencia local completa más integración opcional con Google Drive (`appDataFolder`) y Health Connect / Google Fit (ver [`GOOGLE_SETUP.md`](./GOOGLE_SETUP.md)).

## Comandos de desarrollo

```bash
npm install
npm test
npm run build
npx cap sync android
```

## Compilar el APK localmente en Windows

```powershell
$env:JAVA_HOME = "C:\Program Files\Android\Android Studio\jbr"
$env:ANDROID_HOME = "$env:LOCALAPPDATA\Android\Sdk"
cd android
.\gradlew.bat assembleDebug
```

El APK generado queda en `android/app/build/outputs/apk/debug/app-debug.apk` (copiado a `KineFuerza-Android.apk`).
