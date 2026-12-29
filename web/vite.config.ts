import react from "@vitejs/plugin-react";
import { defineConfig } from "vitest/config";

export default defineConfig({
  base: "./", // trang tĩnh, đặt ở thư mục con nào cũng chạy
  plugins: [react()],
  test: { include: ["src/**/*.test.{ts,tsx}"] },
  // Dữ liệu dùng chung nằm ở ../shared, ngoài thư mục web/.
  server: { fs: { allow: [".", "../shared"] } },
});
