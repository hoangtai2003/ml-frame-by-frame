import type { Metric } from "../types";

/** Các ô chỉ số trên cảnh (UI-04). */
export function MetricBar({ metrics }: { metrics: Metric[] }) {
  return (
    <dl className="metrics">
      {metrics.map(({ id, label, value }) => (
        <div key={id} data-metric={id}>
          <dt>{label}</dt>
          <dd>{value}</dd>
        </div>
      ))}
    </dl>
  );
}
