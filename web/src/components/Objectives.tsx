import type { Lesson } from "../types";

/** Mục "Bạn sẽ học". Dấu nghĩa là đã xem bước đó, không phải đã hiểu (UI-06). */
export function Objectives({
  objectives,
  visitedStepIds,
}: {
  objectives: Lesson["objectives"];
  visitedStepIds: string[];
}) {
  return (
    <section className="objectives" aria-labelledby="objectives-title">
      <h2 id="objectives-title">Bạn sẽ học</h2>
      <ul>
        {objectives.map(({ text, stepId }) => {
          const seen = visitedStepIds.includes(stepId);
          return (
            <li key={stepId} data-seen={seen}>
              <span className="check" aria-hidden="true">
                {seen ? "✓" : ""}
              </span>
              <span>
                {text}
                {seen && <span className="visually-hidden"> (đã xem)</span>}
              </span>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
