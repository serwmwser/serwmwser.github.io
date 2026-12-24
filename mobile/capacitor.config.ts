import type { CapacitorConfig } from "@capacitor/cli";

const config: CapacitorConfig = {
  appId: "online.himeet.app",
  appName: "HiMeet",
  webDir: "../chess-bet/web/out",
  bundledWebRuntime: false,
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
