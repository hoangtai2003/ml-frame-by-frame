import { stepHref } from "../engine/router";

/** Thanh các bước. Ba trạng thái khác nhau cả hình lẫn màu (UI-08). */
export function StepNav({
  lessonId,
  steps,
  current,
  visitedStepIds,
}: {
  lessonId: string;
  steps: { id: string; shortTitle: string }[];
  current: number; // tính từ 0
  visitedStepIds: string[];
}) {
  return (
    <nav className="step-nav" aria-label="Các bước của bài">
      <ol>
        {steps.map((step, index) => {
          const state =
            index === current ? "current" : visitedStepIds.includes(step.id) ? "visited" : "unseen";
          const spoken = { current: "đang xem", visited: "đã xem", unseen: "chưa xem" }[state];
          return (
            <li key={step.id} data-state={state}>
              <a
                href={stepHref(lessonId, index + 1)}
                aria-current={state === "current" ? "step" : undefined}
              >
                <span className="step-dot" aria-hidden="true">
                  {state === "visited" ? "✓" : index + 1}
                </span>
                <span className="visually-hidden">Bước {index + 1}: </span>
                <span className="step-name">{step.shortTitle}</span>
                <span className="visually-hidden">, {spoken}</span>
              </a>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
