import { defineConfig } from "@playwright/test";
export default defineConfig({
  timeout: 60000,
  projects: [
    { name: "chrome", use: { channel: "chrome" } },
    ...(["firefox", "webkit"] as const).map((browserName) => ({
      name: browserName,
      use: { browserName },
      testMatch: "**/demo.spec.ts",
      grep: /demo from import/,
    })),
  ],
});
