// Giai đoạn 2: hiện thẳng cảnh K-means, chạy từ khung đầu tới khung cuối.
// Giai đoạn 3 thay file này bằng trang chủ, trang bài học và bộ định tuyến.
import { shownFrame, useTimeline } from "./engine/timeline";
import { scatterScene } from "./scenes/ScatterScene";

const { Scene, buildFrames, metrics, parseConfig } = scatterScene;

const config = parseConfig({
  dataset: "customers",
  k: 3,
  initialCentroids: "dataset",
  standardize: true,
});
const frames = buildFrames(config);

export function App() {
  const { timeline, state } = useTimeline(frames, 0, "last");
  const shown = shownFrame(state);

  return (
    <main
      style={{ maxWidth: 720, margin: "0 auto", padding: 16, font: "16px/1.5 system-ui, sans-serif", color: "#191919" }}
    >
      <h1 style={{ fontSize: 22 }}>K-means: khách hàng chia thành những nhóm nào?</h1>
      <dl style={{ display: "flex", flexWrap: "wrap", gap: "8px 24px", margin: "0 0 12px" }}>
        {metrics(config, frames[shown]).map(({ id, label, value }) => (
          <div key={id}>
            <dt style={{ fontSize: 13, color: "#666666" }}>{label}</dt>
            <dd style={{ margin: 0, fontWeight: 700, fontVariantNumeric: "tabular-nums" }}>{value}</dd>
          </div>
        ))}
      </dl>
      <Scene config={config} from={frames[state.from]} to={frames[state.to]} t={state.t} />
      <p style={{ display: "flex", alignItems: "center", gap: 8 }}>
        <button type="button" onClick={() => timeline.replay()}>
          Phát lại
        </button>
        <button
          type="button"
          disabled={!state.playing && shown === frames.length - 1}
          onClick={() => (state.playing ? timeline.pause() : timeline.play())}
        >
          {state.playing ? "Dừng" : "Chạy tiếp"}
        </button>
        <span>
          Khung {shown}/{frames.length - 1}
        </span>
      </p>
    </main>
  );
}
