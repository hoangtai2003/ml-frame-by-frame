import type { Step } from "../types";
import { Button } from "./Button";

/** Câu dự đoán. Chọn lại được bao nhiêu lần cũng được, và không chặn nút Tiếp (TRY-04, 05). */
export function Prediction({
  prediction,
  answer,
  onAnswer,
}: {
  prediction: NonNullable<Step["prediction"]>;
  answer: string | undefined;
  onAnswer: (optionId: string) => void;
}) {
  const { question, options, correctId } = prediction;
  const chosen = options.find((option) => option.id === answer);
  const correct = chosen?.id === correctId;

  return (
    <section className="prediction" aria-label="Câu dự đoán">
      <h3 id="prediction-question">{question}</h3>
      <div role="group" aria-labelledby="prediction-question" data-owns-keys="">
        {options.map((option) => (
          <Button
            key={option.id}
            aria-pressed={option === chosen}
            onClick={() => onAnswer(option.id)}
          >
            {option.label}
          </Button>
        ))}
      </div>
      <div role="status">
        {chosen && (
          <p className={correct ? "result result-correct" : "result result-wrong"}>
            <strong>{correct ? "✓ Đúng." : "✗ Chưa đúng."}</strong> {chosen.explanation}
          </p>
        )}
      </div>
    </section>
  );
}
