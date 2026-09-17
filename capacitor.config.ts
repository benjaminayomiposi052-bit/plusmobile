import type { CapacitorConfig } from "@capacitor/cli";

const config: CapacitorConfig = {
  appId: "com.plusmobile.app",
  appName: "plusmobile",
  webDir: "dist",
  backgroundColor: "#0F172A",
  server: {
    url: "https://d42d06a6-ff69-422c-aaf5-a0e7c661ddb5.lovableproject.com?forceHideBadge=true",
    cleartext: true,
  },
  plugins: {
    SplashScreen: {
      launchShowDuration: 3000,
      launchAutoHide: true,
      backgroundColor: "#0F172A",
      splashFullScreen: true,
      splashImmersive: false,
      androidSplashResourceName: "splash",
      iosSplashResourceName: "Splash",
    },
  },
};

export default config;
