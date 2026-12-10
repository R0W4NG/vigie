import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'ch.vigie.app',
  appName: 'Vigie',
  webDir: 'dist',
  plugins: {
    LocalNotifications: {
      // Icône et couleur des notifications Android
      smallIcon: 'ic_stat_vigie',
      iconColor: '#2F6FED',
    },
  },
};

export default config;
