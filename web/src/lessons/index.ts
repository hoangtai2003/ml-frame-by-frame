/**
 * Danh sách bài đã công bố, theo thứ tự học. Bài chưa làm xong thì không thêm vào đây
 * (NAV-02). Phần tóm tắt nằm ở đây để trang chủ không phải tải nội dung từng bài.
 */
import type { Lesson } from "../types";

export const SOURCE_URL = "https://github.com/hoangtai2003/ml-frame-by-frame";

export interface LessonEntry extends Pick<Lesson, "id" | "title" | "question" | "domain"> {
  steps: { id: string; shortTitle: string }[];
  load: () => Promise<Lesson>;
}

export const lessons: LessonEntry[] = [
  {
    id: "k-means",
    title: "K-means",
    question: "Khách hàng của cửa hàng chia thành những nhóm nào?",
    domain: "Bán lẻ",
    steps: [
      { id: "moi-khach-mot-diem", shortTitle: "Mở đầu" },
      { id: "chia-bang-mat", shortTitle: "Vấn đề" },
      { id: "doan-nhom", shortTitle: "Dự đoán" },
      { id: "gan-nhom", shortTitle: "Gán nhóm" },
      { id: "doi-tam", shortTitle: "Dời tâm" },
      { id: "lap-lai", shortTitle: "Lặp lại" },
      { id: "tu-thu", shortTitle: "Tự thử" },
      { id: "rut-mau-anh", shortTitle: "Rút màu" },
      { id: "tom-tat", shortTitle: "Tóm tắt" },
    ],
    load: () => import("./kmeans").then((module) => module.kmeansLesson),
  },
];
