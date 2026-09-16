import type { CapacitorConfig } from "@capacitor/cli";

const config: CapacitorConfig = {
  appId: "com.plusmobile.app",
  appName: "plusmobile",
  webDir: "dist",
  server: {
    url: "https://d42d06a6-ff69-422c-aaf5-a0e7c661ddb5.lovableproject.com?forceHideBadge=true",
    cleartext: true,
  },
};

export default config;
