# Conexión con Google Drive, Health Connect y Gemini IA (v1.1.0)

## Opción 1 (Recomendada en el APK Android): 1 Toque, sin configurar nada

A partir de **v1.1.0**, ya **no necesitas** crear un proyecto en Google Cloud ni copiar tokens OAuth para usar tu cuenta de Google en el teléfono:

1. Abre **KineFuerza → Evolución**.
2. Pulsa **Elegir cuenta de Google del teléfono** (se abre el selector nativo de Android).
3. Pulsa **Guardar en Drive** y selecciona la carpeta de **Google Drive** en el selector del sistema.
4. Deja activado **Auto-respaldar al terminar cada rutina**: el archivo `kinefuerza_respaldo.json` se actualizará automáticamente al finalizar tus sesiones.
5. Para **Health Connect**, asegúrate de tenerlo activo (viene integrado en Android 14+ o gratis en Play Store en Android 10–13).

---

## Opción 2 (Opcional): Potenciar el Coach con Gemini 2.5 Flash

El Coach Local ya funciona 100% sin internet y conoce tu calendario y lesiones. Si además quieres conversación libre más avanzada:

1. Entra a [https://aistudio.google.com/apikey](https://aistudio.google.com/apikey) y crea una API key gratuita.
2. En **KineFuerza → Coach IA**, pulsa **Potenciar con Gemini**.
3. Pega tu clave y activa **Usar Gemini cuando haya internet**.

> **Privacidad:** Tu clave de Gemini se guarda solo en tu teléfono y **nunca** se incluye al exportar o respaldar JSON en Google Drive.

---

## Opción 3 (Avanzada): Web OAuth / Google Cloud Console

Solo necesaria si compilas para navegador web sin el puente nativo Android. En la pestaña **Evolución**, despliega **Opciones avanzadas (Web OAuth / Google Cloud)** y usa un token OAuth con el scope `https://www.googleapis.com/auth/drive.appdata`.
