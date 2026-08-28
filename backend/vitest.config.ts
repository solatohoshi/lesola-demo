import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    include: ["src/**/*.test.ts"],
    exclude: ["dist/**", "node_modules/**"],
    // Integration tests return one-time links instead of contacting a real
    // sender, even when a developer has Resend credentials in backend/.env.
    env: {
      RESEND_API_KEY: "",
      EMAIL_FROM: ""
    },
    coverage: {
      provider: "v8",
      reporter: ["text", "json-summary"],
      thresholds: {
        statements: 50,
        branches: 30,
        functions: 40,
        lines: 50
      }
    }
  }
});
