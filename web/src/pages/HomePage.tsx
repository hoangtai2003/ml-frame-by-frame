import { useEffect } from "react";
import { ResetProgress } from "../components/LessonList";
import { isComplete, useProgress } from "../engine/progress";
import { homeHref, stepHref } from "../engine/router";
import { lessons, SOURCE_URL } from "../lessons";
import type { Progress } from "../types";

/** Bước đang học dở để mời học tiếp (PROG-01); null khi chưa học hoặc đã học xong bài đó. */
function findResume(progress: Progress) {
  const lesson = lessons.find(({ id }) => id === progress.last?.lessonId);
  const index = lesson?.steps.findIndex(({ id }) => id === progress.last?.stepId) ?? -1;
  if (!lesson || index === -1) return null;
  if (isComplete(progress, lesson.id, lesson.steps.map((step) => step.id))) return null;
  return { lesson, number: index + 1, step: lesson.steps[index] };
}

/** Hình mở đầu: cùng những điểm đó, trước và sau khi được chia nhóm. */
function Hero() {
  const dots = [
    [16, 22, 0], [30, 14, 0], [38, 30, 0], [22, 38, 0],
    [84, 26, 1], [98, 16, 1], [104, 34, 1], [90, 42, 1],
    [44, 78, 2], [58, 68, 2], [66, 84, 2], [52, 92, 2],
  ];
  const shapes = [
    <circle r={5} fill="#257de0" />,
    <rect x={-4.5} y={-4.5} width={9} height={9} fill="#f47230" />,
    <path d="M0 -6L5.75 4H-5.75Z" fill="#00b894" />,
  ];
  return (
    <svg className="hero-art" viewBox="0 0 300 110" aria-hidden="true">
      {[0, 180].map((offset) => (
        <g key={offset} transform={`translate(${offset} 0)`}>
          <rect x={1} y={1} width={118} height={108} rx={10} fill="var(--surface)" stroke="var(--line)" />
          {dots.map(([x, y, group]) => (
            <g key={`${x}-${y}`} transform={`translate(${x} ${y})`}>
              {offset ? shapes[group] : <circle r={5} fill="var(--line-strong)" />}
            </g>
          ))}
        </g>
      ))}
      <path d="M134 55H164M154 45L164 55L154 65" fill="none" stroke="var(--ink)" strokeWidth={3} strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function HomePage() {
  const progress = useProgress();
  const resume = findResume(progress);

  useEffect(() => {
    document.title = "ML Frame by Frame";
  }, []);

  return (
    <main className="home">
      <header className="hero">
        <div>
          <p className="site-name">ML Frame by Frame</p>
          <h1>Xem machine learning chạy từng khung</h1>
          <p>
            Mỗi bài trả lời một câu hỏi bằng dữ liệu nhỏ. Bạn xem thuật toán làm từng việc, đoán
            trước kết quả, rồi tự đổi dữ liệu để thử.
          </p>
        </div>
        <Hero />
      </header>

      {resume && (
        <a className="resume" href={stepHref(resume.lesson.id, resume.number)}>
          <strong>Học tiếp: {resume.lesson.title}</strong>
          <span>
            Bước {resume.number}/{resume.lesson.steps.length}, {resume.step.shortTitle}
          </span>
        </a>
      )}

      <h2>Các bài</h2>
      <ol className="cards">
        {lessons.map(({ id, title, question, domain, steps }) => (
          <li key={id}>
            <a href={stepHref(id, 1)}>
              <h3>{title}</h3>
              <p>{question}</p>
              <p className="card-meta">
                <span>{domain}</span>
                <span>{steps.length} bước</span>
                {isComplete(progress, id, steps.map((step) => step.id)) && (
                  <span className="done">✓ Đã xong</span>
                )}
              </p>
            </a>
          </li>
        ))}
      </ol>
      <ResetProgress progress={progress} />

      <footer>
        <a href={SOURCE_URL}>Mã nguồn trên GitHub</a>
        <p>Tiến độ chỉ lưu trong trình duyệt của bạn. Trang không thu thập dữ liệu cá nhân.</p>
      </footer>
    </main>
  );
}

export function LessonNotFound({ lessonId }: { lessonId: string }) {
  useEffect(() => {
    document.title = "Không tìm thấy bài | ML Frame by Frame";
  }, []);
  return (
    <main className="home">
      <h1>Không tìm thấy bài “{lessonId}”</h1>
      <p>Địa chỉ có thể bị gõ sai, hoặc bài này chưa được công bố.</p>
      <a className="button button-primary" href={homeHref}>
        Về danh sách bài
      </a>
    </main>
  );
}
