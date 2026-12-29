/**
 * Hook PreToolUse: mỗi agent chỉ được ghi trong phần của mình, theo bảng "Trách nhiệm từng phần"
 * ở phần 8 của SRS. Đường dẫn kết thúc bằng "/" là cả thư mục.
 *
 * Hook chỉ thấy các công cụ ghi file, không thấy lệnh shell. Skill lam-bai kiểm lại bằng git.
 */
import path from "node:path";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const OWNED = {
  "thuat-toan": ["python/", "shared/", "web/src/algorithms/"],
  "ve-hinh": ["web/src/scenes/"],
  "loi-giang": ["web/src/lessons/"],
  "giao-dien": [
    "web/src/components/",
    "web/src/pages/",
    "web/src/styles/",
    "web/src/engine/",
    "web/src/App.tsx",
    "web/src/main.tsx",
    "web/index.html",
    "web/public/",
  ],
  "kiem-tra": ["web/e2e/"],
};

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");

// Mã 2 là chặn. Mọi mã lỗi khác thì công cụ vẫn chạy, nên lỗi nào cũng phải thoát bằng 2.
function block(message) {
  console.error(message);
  process.exit(2);
}

try {
  const agent = process.argv[2];
  const owned = OWNED[agent];
  if (!owned) block(`Hook chưa biết agent "${agent}".`);

  const { tool_input: input, cwd } = JSON.parse(readFileSync(0, "utf8"));
  const target = input.file_path ?? input.notebook_path;
  if (!target) block("Hook không tìm thấy đường dẫn file cần ghi.");

  const file = path.relative(ROOT, path.resolve(cwd ?? ROOT, target)).replaceAll("\\", "/");
  // Windows không phân biệt hoa thường trong đường dẫn.
  const allowed = owned.some((entry) =>
    entry.endsWith("/")
      ? file.toLowerCase().startsWith(entry.toLowerCase())
      : file.toLowerCase() === entry.toLowerCase(),
  );
  if (!allowed) {
    block(
      `Agent ${agent} không được ghi "${file}". Chỉ được ghi: ${owned.join(", ")}. ` +
        "Đừng tìm đường vòng. Ghi việc cần sửa vào báo cáo để phiên chính giao đúng agent.",
    );
  }
} catch (error) {
  block(`Hook giới hạn file bị lỗi: ${error.message}`);
}
