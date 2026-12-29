import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

export default defineConfig({
  base: "./", // trang tĩnh, đặt ở thư mục con nào cũng chạy
  plugins: [react()],
  // Dữ liệu dùng chung nằm ở ../shared, ngoài thư mục web/.
  server: { fs: { allow: [".", "../shared"] } },
});
