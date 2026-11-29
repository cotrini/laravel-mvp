# Iniciar la app móvil

## 1. Backend Laravel

Laravel debe escuchar en todas las interfaces para que el celular lo alcance:

```bash
cd ..\backend
php artisan serve --host=0.0.0.0 --port=8001
```

## 2. Configuración de la app

`movilapp/.env.local` debe usar la IP de tu PC en la red local, no `localhost`
(en el celular, `localhost` apunta al propio teléfono):

```
EXPO_PUBLIC_API_URL=http://192.168.1.5:8001/api/v1
```

Si cambia la IP (`ipconfig`, buscar IPv4 de la red Wi-Fi), actualiza esta línea.

Comprueba que el backend responde en esa IP antes de abrir la app (debe devolver `200`):

```powershell
curl.exe -s -o NUL -w "%{http_code}" "http://192.168.1.5:8001/api/v1/properties?per_page=1"
```

Si devuelve `000`, el servidor sigue escuchando solo en `127.0.0.1`: vuelve a iniciarlo con el comando del paso 1.

## 3. Inicio de sesión

- **Correo y contraseña (cuentas de la base de datos):** la app usa `POST /api/v1/auth/login` y
  `POST /api/v1/auth/register` (Laravel Sanctum). El token se guarda en el dispositivo. El
  registro pide nombre, correo, celular colombiano y contraseña (mínimo 8), igual que la web.
  La cuenta debe verificar su correo (enlace que llega por SMTP) antes de iniciar sesión.
- **Google:** utiliza Firebase Auth; el backend recibe el ID token en `/auth/firebase`.

### Google en Android

El inicio de sesión usa Google Sign-In nativo y **no funciona en Expo Go**. Se necesita
una development build instalada en el dispositivo y Google Play Services.

1. En Firebase Authentication, habilita el proveedor Google.
2. En Firebase, registra la app Android con el paquete `com.colombiasincomision.app`
   y la huella SHA-1 del certificado con el que se firma la build. Para la build local
   de depuración, ejecuta desde `movilapp`:

   ```powershell
   keytool -list -v -keystore android\app\debug.keystore -alias androiddebugkey -storepass android
   ```

   Agrega el SHA-1 en la configuración de la app Android de Firebase. Las builds de
   distribución o Google Play pueden usar certificados distintos y necesitan sus
   propias huellas.
3. En `.env.local`, configura `EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID` con el ID OAuth
   **web** del mismo proyecto Firebase. Se utiliza para solicitar el ID token; el ID
   Android y una URL de redirección web no lo sustituyen.
4. Con Android Studio, Android SDK y un JDK compatible instalados, conecta un
   dispositivo o inicia un emulador y ejecuta:

   ```powershell
   npx expo run:android
   ```

   Esto compila e instala la app nativa. Después inicia el servidor con
   `npx expo start` y abre la development build instalada, no Expo Go.
   Si cambia el esquema de enlaces de `app.json` o el código nativo, vuelve a
   compilar e instalar la build.

Después de actualizar el backend, ejecuta la migración de tokens: `php artisan migrate`.

## 4. Expo

```bash
cd movilapp
npx expo start --clear
```

- **Development build (Android):** abre la app instalada. El teléfono debe estar en la misma red Wi-Fi.
- **Expo Go:** permite otras funciones, pero no el inicio de sesión con Google en Android.
- **Web:** presiona `w`.

## Verificación

- `npx tsc --noEmit` sin errores.
- `npx expo export --platform android --output-dir .export-check` compila el bundle.
  Borra `.export-check` después.
