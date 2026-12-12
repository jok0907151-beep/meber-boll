const config = {
  appId: "com.klongrianfc.app",
  appName: "คลองเรียน เอฟซี",
  webDir: "out",
  server: {
    url: process.env.CAPACITOR_SERVER_URL || "https://klongrian-fc.vercel.app",
    cleartext: false,
  },
  ios: {
    contentInset: "automatic",
  },
};

export default config;
