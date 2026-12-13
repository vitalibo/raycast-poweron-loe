import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    include: ["tests/**/*.test.ts"],
    // Run under a non-Kyiv zone to prove the time math doesn't depend on the machine's zone.
    env: { TZ: "America/New_York" },
  },
});
