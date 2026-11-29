import { useState } from 'react';
import Constants, { ExecutionEnvironment } from 'expo-constants';

export function useGoogleSignIn(loginWithGoogle: (idToken?: string) => Promise<void>) {
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);

  const signIn = async () => {
    setError(null);
    setIsLoading(true);
    try {
      if (Constants.executionEnvironment === ExecutionEnvironment.StoreClient) {
        throw new Error('Google requiere una development build; no funciona en Expo Go.');
      }
      const webClientId = process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID;
      if (!webClientId) {
        throw new Error('Falta EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID en la configuración.');
      }

      const { GoogleSignin, isSuccessResponse }: typeof import('@react-native-google-signin/google-signin') =
        require('@react-native-google-signin/google-signin');
      GoogleSignin.configure({ webClientId });
      if (!(await GoogleSignin.hasPlayServices({ showPlayServicesUpdateDialog: true }))) {
        throw new Error('Google Play Services no está disponible en este dispositivo.');
      }
      const response = await GoogleSignin.signIn();
      if (!isSuccessResponse(response)) return;
      if (!response.data.idToken) {
        throw new Error('Google no devolvió un ID token. Revisa el cliente OAuth web.');
      }
      await loginWithGoogle(response.data.idToken);
    } catch (caught) {
      if (caught instanceof Error && 'code' in caught && caught.code === '10') {
        setError('Error de configuración de Google: revisa el paquete, la huella SHA-1 y el cliente OAuth web.');
      } else {
        setError(caught instanceof Error ? caught.message : 'No se pudo iniciar sesión con Google.');
      }
    } finally {
      setIsLoading(false);
    }
  };

  return { signIn, isLoading, error, clearError: () => setError(null) };
}
