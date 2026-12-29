// Kiểu dữ liệu dùng chung, theo phần 4 của SRS. Kiểu riêng của K-means nằm cạnh thuật toán.
import type { ComponentType } from "react";

// ----- Bài học -----
export type StepRole =
  | "mo-dau" | "van-de" | "du-doan" | "ky-thuat"
  | "hieu-ra" | "tu-thu" | "bai-toan-khac" | "tom-tat";

export interface Lesson {
  id: string; // dùng trong địa chỉ, không đổi sau khi công bố
  title: string;
  question: string;
  domain: string; // ví dụ "Bán lẻ"
  notebookUrl: string;
  objectives: { text: string; stepId: string }[]; // mục "Bạn sẽ học"
  steps: Step[];
}

export interface Step {
  id: string; // không đổi sau khi công bố, vì tiến độ lưu theo mã này
  role: StepRole;
  shortTitle: string; // trên thanh bước và nút Tiếp
  title: string;
  body: string[]; // mỗi phần tử là một đoạn
  changes?: string[]; // khối "Có gì thay đổi"
  scene: SceneSpec;
  tryIt?: { rounds: boolean }; // có dải điều khiển; rounds: có nút Vòng trước, Vòng sau
  prediction?: {
    question: string;
    options: { id: string; label: string; explanation: string }[];
    correctId: string;
  };
}

// ----- Cảnh, dùng chung cho mọi thuật toán -----
export type FrameRef = number | "last";

export interface SceneSpec {
  type: string; // khóa trong registry
  config: unknown; // từng loại cảnh tự kiểm tra
  from: FrameRef;
  to: FrameRef;
}

export interface Metric {
  id: string;
  label: string;
  value: string;
}

export interface SceneModule<Config, Frame> {
  parseConfig(raw: unknown): Config; // báo lỗi nếu cấu hình sai
  buildFrames(config: Config): Frame[];
  metrics(config: Config, frame: Frame): Metric[];
  roundOf(frame: Frame): number; // 0 là khung bắt đầu; không giảm từ khung đầu tới khung cuối
  Scene: ComponentType<{
    config: Config;
    from: Frame;
    to: Frame;
    t: number; // 0 đến 1, giữa hai khung liền nhau
    onEditStart?: () => void; // trình phát dừng và về khung 0
    onConfigChange?: (next: Config) => void; // chỉ có ở bước có dải điều khiển
  }>;
  /** Phần riêng của cảnh trong dải điều khiển, ví dụ bộ chọn K. */
  Controls?: ComponentType<{ config: Config; onConfigChange: (next: Config) => void }>;
}

// ----- Tiến độ -----
export interface Progress {
  version: 1;
  last: { lessonId: string; stepId: string } | null;
  lessons: Record<
    string,
    {
      visitedStepIds: string[];
      answers: Record<string, string>; // stepId -> lựa chọn; thiếu là đã bỏ qua
    }
  >;
}
