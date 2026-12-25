import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.gomacascade.app',
  appName: 'GOMACASCADE',
  webDir: 'dist',
  // Pas de server.url: l'application utilise les fichiers locaux (dist).
  // Pour tester avec le serveur de développement, utilisez: npx cap run android --livereload --external
  plugins: {
    SplashScreen: {
      launchShowDuration: 2000,
      backgroundColor: '#ffffff',
      showSpinner: false,
    },
    PushNotifications: {
      presentationOptions: ['badge', 'sound', 'alert'],
    },
  },
  android: {
    allowMixedContent: true,
  },
  ios: {
    contentInset: 'automatic',
  },
};

export default config;
