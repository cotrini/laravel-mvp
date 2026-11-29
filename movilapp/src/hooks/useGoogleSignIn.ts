import { useEffect, useState } from 'react';
import { Platform } from 'react-native';
import * as WebBrowser from 'expo-web-browser';
import * as Google from 'expo-auth-session/providers/google';

WebBrowser.maybeCompleteAuthSession();

export function useGoogleSignIn(loginWithGoogle: (idToken?: string) => Promise<void>) {
  const [request, response, promptAsync] = Google.useIdTokenAuthRequest({
    webClientId: process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID,
    iosClientId: process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID,
  });
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);

  useEffect(() => {
    if (response?.type === 'success') {
      loginWithGoogle(response.params.id_token).catch(() => undefined);
    } else if (response?.type === 'error') {
      setError(response.error?.message ?? 'No se pudo iniciar sesión con Google.');
    }
  }, [response, loginWithGoogle]);

  const signIn = async () => {
    setError(null);
    setIsLoading(true);
    try {
      if (Platform.OS === 'web') {
        await loginWithGoogle();
      } else if (!request) {
        setError('Falta configurar el cliente de Google para iOS.');
      } else {
        await promptAsync();
      }
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'No se pudo iniciar sesión con Google.');
    } finally {
      setIsLoading(false);
    }
  };

  return { signIn, isLoading, error, clearError: () => setError(null) };
}
