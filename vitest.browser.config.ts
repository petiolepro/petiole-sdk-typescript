import { playwright } from "@vitest/browser-playwright";
import { defineConfig } from "vitest/config";

// The tests that hold a browser to what Node does: applyColorCorrection on
// the platform's vectors, with a real ImageData, in headless Chromium. A
// linked file is served where the link is, not where it points.
export default defineConfig({
  resolve: { preserveSymlinks: true },
  test: {
    include: ["test/color.test.ts"],
    browser: {
      enabled: true,
      headless: true,
      provider: playwright(),
      instances: [{ browser: "chromium" }],
    },
  },
});
