import type { CapacitorConfig } from "@capacitor/cli";

const config: CapacitorConfig = {
  appId: "online.himeet.app",
  appName: "HiMeet",
  webDir: "../chess-bet/web/out",
  // Origin WebView совпадает с сайтом: CORS API, thirdweb OAuth и состояние входа работают как в браузере.
  server: {
    hostname: "himeet.online",
    androidScheme: "https"
  },
  plugins: {
    SplashScreen: {
      launchShowDuration: 0
    }
  },
  android: {
    allowMixedContent: false
  }
};

export default config;
