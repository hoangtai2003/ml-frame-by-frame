import { defineConfig } from "@playwright/test";

const PORT = 5173; // cổng mặc định của Vite, nên dùng lại được máy chủ dev đang mở

// Dùng Chrome và Edge đã cài trên máy, nên không phải tải thêm trình duyệt.
export default defineConfig({
  testDir: "e2e",
  fullyParallel: true,
  expect: { timeout: 10_000 }, // một bước phát tối đa 8 giây (PLAY-08)
  use: {
    baseURL: `http://localhost:${PORT}/`,
    viewport: { width: 1440, height: 900 },
    trace: "retain-on-failure",
  },
  projects: [
    { name: "chrome", use: { channel: "chrome" } },
    { name: "edge", use: { channel: "msedge" } },
  ],
  webServer: {
    command: `npm run dev -- --port ${PORT} --strictPort`,
    port: PORT,
    reuseExistingServer: true,
  },
});
