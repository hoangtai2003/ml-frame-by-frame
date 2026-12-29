import { useState } from "react";
import { isComplete, progressStore } from "../engine/progress";
import { stepHref } from "../engine/router";
import type { LessonEntry } from "../lessons";
import type { Progress } from "../types";
import { Button } from "./Button";

/** Danh sách bài bên trái: bài đang mở, bài đã xong, số bài đã xong (UI-02). */
export function LessonList({
  lessons,
  currentId,
  progress,
}: {
  lessons: LessonEntry[];
  currentId?: string;
  progress: Progress;
}) {
  const done = lessons.map((lesson) =>
    isComplete(progress, lesson.id, lesson.steps.map((step) => step.id)),
  );
  return (
    <nav className="lesson-list" aria-label="Các bài">
      <h2>Các bài</h2>
      <ol>
        {lessons.map(({ id, title }, index) => (
          <li key={id} data-done={done[index]}>
            <a href={stepHref(id, 1)} aria-current={id === currentId ? "page" : undefined}>
              {title}
              {done[index] && <span className="done">✓ Đã xong</span>}
            </a>
          </li>
        ))}
      </ol>
      <p className="done-count">
        Đã xong {done.filter(Boolean).length}/{lessons.length}
      </p>
      <ResetProgress progress={progress} />
    </nav>
  );
}

/** Xóa toàn bộ tiến độ, có bước xác nhận (PROG-03). Ẩn khi chưa có gì để xóa. */
export function ResetProgress({ progress }: { progress: Progress }) {
  const [asking, setAsking] = useState(false);
  if (progress.last === null) return null;
  if (!asking) {
    return (
      <Button className="button-quiet" onClick={() => setAsking(true)}>
        Xóa tiến độ
      </Button>
    );
  }
  return (
    <div className="confirm" role="group" aria-label="Xác nhận xóa tiến độ">
      <p>Xóa toàn bộ tiến độ và câu trả lời? Không lấy lại được.</p>
      <Button autoFocus onClick={() => setAsking(false)}>
        Giữ lại
      </Button>
      <Button
        className="button-danger"
        onClick={() => {
          progressStore.reset();
          setAsking(false);
        }}
      >
        Xóa hết
      </Button>
    </div>
  );
}
