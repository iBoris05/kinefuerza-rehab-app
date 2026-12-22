# Configuración de Google Drive y Health Connect / Google Fit

KineFuerza funciona **100% offline por defecto** sin requerir cuenta de Google. Todos tus entrenamientos, ediciones de rutinas, check-ins de dolor/fatiga y progreso se guardan en el almacenamiento local de tu teléfono Android.

Si deseas activar la sincronización opcional en la nube (respaldo en Google Drive y registro de sesiones en Health Connect / Google Fit), sigue estos pasos:

---

## 1. Crear proyecto en Google Cloud Console

1. Entra a [https://console.cloud.google.com/](https://console.cloud.google.com/) e inicia sesión con tu cuenta de Google.
2. Crea un proyecto nuevo (por ejemplo, `KineFuerza Personal`).
3. Ve a **APIs y servicios → Biblioteca** y habilita:
   - **Google Drive API** (para respaldo/restauración privada en `appDataFolder`).
   - **Fitness API** (opcional, si usas el respaldo REST además de Health Connect nativo).

## 2. Configurar pantalla de consentimiento OAuth

1. En **APIs y servicios → Pantalla de consentimiento de OAuth**, elige tipo **Externo**.
2. Agrega tu correo como **usuario de prueba** (Test User).
3. Añade los siguientes permisos (scopes):
   - `https://www.googleapis.com/auth/drive.appdata`
   - `https://www.googleapis.com/auth/fitness.activity.write` (opcional)

## 3. Obtener huella SHA-1 del APK en Windows

Desde PowerShell en tu PC:

```powershell
& "C:\Program Files\Android\Android Studio\jbr\bin\keytool.exe" -list -v `
  -keystore "$env:USERPROFILE\.android\debug.keystore" `
  -alias androiddebugkey -storepass android -keypass android
```

Copia el valor `SHA1` que aparece en pantalla.

## 4. Crear ID de cliente OAuth 2.0 (Android)

1. Ve a **APIs y servicios → Credenciales → Crear credenciales → ID de cliente OAuth**.
2. Tipo de aplicación: **Android**.
3. Nombre del paquete: `com.kinefuerza.rehab`
4. Huella digital SHA-1: pega el valor obtenido en el paso 3.
5. Copia el **Client ID** generado.

## 5. Activar en KineFuerza

1. Abre la app → pestaña **Evolución**.
2. En **Google Drive y Health Connect**, pulsa **Configurar credenciales Google OAuth**.
3. Ingresa tu correo (solo etiqueta local), tu `Client ID` y el token OAuth obtenido.
4. Pulsa **Guardar en dispositivo**.

> **Seguridad:** Tu token OAuth nunca se incluye en las exportaciones JSON locales ni se envía a servidores de terceros.

---

## 6. Health Connect en Android

El APK incluye un puente nativo (`HealthConnectBridge`) que detecta si **Health Connect** (`com.google.android.apps.healthdata`) está instalado en tu teléfono Android (nativo en Android 14+ o disponible gratis en Play Store para Android 10–13). Desde el botón **Sincronizar Health Connect / Google Fit** podrás vincular tus sesiones registradas.

---

## 7. Alternativa sin OAuth: Respaldo JSON manual

En **Evolución** tienes los botones **Exportar JSON** e **Importar JSON**, con los que puedes guardar un archivo en Google Drive manualmente o compartirlo con tu fisioterapeuta sin configurar Google Cloud.
