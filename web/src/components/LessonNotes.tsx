import { stepHref } from "../engine/router";
import type { Lesson, StepRole } from "../types";
import { Prediction } from "./Prediction";

const ROLE_LABELS: Record<StepRole, string> = {
  "mo-dau": "Mở đầu",
  "van-de": "Vấn đề",
  "du-doan": "Dự đoán",
  "ky-thuat": "Kỹ thuật",
  "hieu-ra": "Hiểu ra",
  "tu-thu": "Tự thử",
  "bai-toan-khac": "Bài toán khác",
  "tom-tat": "Tóm tắt",
};

/** Lời giảng của bước đang xem, câu dự đoán và khối "Có gì thay đổi". */
export function LessonNotes({
  lesson,
  current,
  answers,
  onAnswer,
}: {
  lesson: Lesson;
  current: number; // tính từ 0
  answers: Record<string, string>;
  onAnswer: (stepId: string, optionId: string) => void;
}) {
  const step = lesson.steps[current];
  // Bước Tóm tắt nhắc lại các câu đã bỏ qua (TRY-05).
  const skipped =
    step.role === "tom-tat"
      ? lesson.steps.flatMap(({ id, prediction, title }, index) =>
          prediction && !answers[id] ? [{ title, number: index + 1 }] : [],
        )
      : [];

  return (
    <section className="notes" aria-labelledby="step-title">
      <p className="step-position" aria-live="polite">
        Bước {current + 1}/{lesson.steps.length}
        <span className="role">{ROLE_LABELS[step.role]}</span>
      </p>
      <h2 id="step-title">{step.title}</h2>
      {step.body.map((paragraph) => (
        <p key={paragraph}>{paragraph}</p>
      ))}
      {step.prediction && (
        <Prediction
          prediction={step.prediction}
          answer={answers[step.id]}
          onAnswer={(optionId) => onAnswer(step.id, optionId)}
        />
      )}
      {skipped.map(({ title, number }) => (
        <aside key={number} className="skipped">
          <p>Bạn đã bỏ qua câu dự đoán “{title}”</p>
          <a className="button" href={stepHref(lesson.id, number)}>
            Quay lại câu hỏi
          </a>
        </aside>
      ))}
      {step.changes && step.changes.length > 0 && (
        <section className="changes" aria-labelledby="changes-title">
          <h3 id="changes-title">Có gì thay đổi</h3>
          <ul>
            {step.changes.map((change) => (
              <li key={change}>{change}</li>
            ))}
          </ul>
        </section>
      )}
    </section>
  );
}
