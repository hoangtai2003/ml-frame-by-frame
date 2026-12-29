// Kiểm nội dung bài: cấu hình hợp lệ, và các con số trong lời giảng đúng với thuật toán.
import { describe, expect, it } from "vitest";
import { resolveFrame } from "../engine/timeline";
import apartments from "../../../shared/data/apartments.json";
import customers from "../../../shared/data/customers.json";
import hotTea from "../../../shared/data/hot-tea.json";
import { valueAt, type LineConfig, type LineFrame } from "../algorithms/linearRegression";
import { loadScenes } from "../scenes/registry";
import { lessons } from "./index";
import { kmeansLesson } from "./kmeans";
import { LARGEST_APARTMENT, linearRegressionLesson } from "./linearRegression";

describe.each(lessons)("bài $id", (entry) => {
  it("tóm tắt trong danh sách khớp nội dung bài", async () => {
    const lesson = await entry.load();
    const { id, title, question, domain } = lesson;
    expect({ id, title, question, domain }).toEqual({
      id: entry.id,
      title: entry.title,
      question: entry.question,
      domain: entry.domain,
    });
    expect(lesson.steps.map((s) => ({ id: s.id, shortTitle: s.shortTitle }))).toEqual(entry.steps);
    expect(new Set(entry.steps.map((s) => s.id)).size).toBe(entry.steps.length);
  });

  it("mọi bước dựng được cảnh và đoạn khung hợp lệ", async () => {
    const lesson = await entry.load();
    const scenes = await loadScenes(lesson);
    for (const { scene } of lesson.steps) {
      const module = scenes[scene.type];
      const frames = module.buildFrames(module.parseConfig(scene.config));
      const from = resolveFrame(scene.from, frames.length);
      expect(from).toBeLessThanOrEqual(resolveFrame(scene.to, frames.length));
      expect(module.metrics(module.parseConfig(scene.config), frames[from])).toHaveLength(3);
    }
  });

  it("có đủ phần bắt buộc: dự đoán, tự thử, bài toán khác, mục tiêu", async () => {
    const { steps, objectives } = await entry.load();
    expect(steps.some((s) => s.prediction)).toBe(true); // TRY-04
    expect(steps.some((s) => s.role === "tu-thu" && s.tryIt)).toBe(true); // TRY-01
    expect(steps.some((s) => s.role === "bai-toan-khac")).toBe(true); // TRY-06
    expect(objectives.length).toBeGreaterThanOrEqual(3); // UI-06
    expect(objectives.length).toBeLessThanOrEqual(5);
    for (const { stepId } of objectives) expect(steps.map((s) => s.id)).toContain(stepId);
    for (const { changes, prediction } of steps) {
      if (changes) expect([1, 2]).toContain(changes.length); // UI-07
      if (prediction) expect(prediction.options.map((o) => o.id)).toContain(prediction.correctId);
    }
  });
});

describe("số liệu trong lời giảng K-means", async () => {
  const scenes = await loadScenes(kmeansLesson);
  const step = (id: string) => kmeansLesson.steps.find((s) => s.id === id)!;
  const framesOf = (id: string) => {
    const { type, config } = step(id).scene;
    return scenes[type].buildFrames(scenes[type].parseConfig(config));
  };
  const totalOf = (id: string, index: number) => {
    const { type, config } = step(id).scene;
    return scenes[type].metrics(config, framesOf(id).at(index)!)[2].value;
  };
  const sizes = (labels: number[]) => [0, 1, 2].map((c) => labels.filter((l) => l === c).length);
  const text = (id: string) => [...step(id).body, ...(step(id).changes ?? [])].join(" ");

  it("ba khách ở bước Mở đầu đúng với dữ liệu", () => {
    const { points } = customers;
    const { people } = step("moi-khach-mot-diem").scene.config as {
      people: { index: number; name: string }[];
    };
    expect(people.map(({ index, name }) => [name, ...points[index]])).toEqual([
      ["A", 4, 720],
      ["B", 18, 205],
      ["C", 31, 65],
    ]);
    const [a, , c] = people.map(({ index }) => points[index]);
    const opening = text("moi-khach-mot-diem");
    expect(opening).toContain(`có ${points.length} khách`);
    expect(opening).toContain(`Khách A chỉ mua ${a[0]} lần nhưng mỗi lần chi tới ${a[1]} nghìn đồng`);
    expect(opening).toContain(`Khách C ngược lại: mua ${c[0]} lần, mỗi lần chỉ ${c[1]} nghìn đồng`);
    // "bên trái và trên cao", "bên phải và dưới thấp": so với giữa khoảng dữ liệu của mỗi trục
    const [middleVisits, middleSpend] = [0, 1].map((axis) => {
      const values = points.map((point) => point[axis]);
      return (Math.min(...values) + Math.max(...values)) / 2;
    });
    expect(a[0]).toBeLessThan(middleVisits);
    expect(a[1]).toBeGreaterThan(middleSpend);
    expect(c[0]).toBeGreaterThan(middleVisits);
    expect(c[1]).toBeLessThan(middleSpend);
  });

  it("bước Vấn đề: hai cách khoanh giống nhau ở phía trên, khác nhau ở phía dưới", () => {
    const { points } = customers;
    const { scene } = step("chia-bang-mat");
    expect(scene).toMatchObject({ type: "owner", from: 0, to: "last" });
    const { dataset, ways } = scene.config as {
      dataset: string;
      ways: {
        name: string;
        loops: { center: number[]; radius: number[]; tilt: number }[];
      }[];
    };
    const opening = step("moi-khach-mot-diem").scene.config as { dataset: string };
    expect(dataset).toBe(opening.dataset);

    // Khách trong từng vòng, tính thẳng từ bầu dục và dữ liệu, không dùng hàm của cảnh.
    const std = [0, 1].map((axis) => {
      const values = points.map((point) => point[axis]);
      const mean = values.reduce((sum, value) => sum + value) / values.length;
      return Math.sqrt(values.reduce((sum, value) => sum + (value - mean) ** 2, 0) / values.length);
    });
    const inLoop = ({ center, radius, tilt }: (typeof ways)[0]["loops"][0]) =>
      points.filter((point) => {
        const [dx, dy] = [0, 1].map((axis) => (point[axis] - center[axis]) / std[axis]);
        const turn = (tilt * Math.PI) / 180;
        const along = (dx * Math.cos(turn) - dy * Math.sin(turn)) / (radius[0] / std[0]);
        const across = (dx * Math.sin(turn) + dy * Math.cos(turn)) / (radius[1] / std[1]);
        return along ** 2 + across ** 2 < 1;
      });
    const [first, second] = ways.map(({ loops }) => loops.map(inLoop));

    const upper = points.filter(([, spend]) => spend >= 380);
    const lower = points.filter(([, spend]) => spend < 380);
    const lowerLeft = lower.filter(([visits]) => visits <= 22);
    const lowerRight = lower.filter(([visits]) => visits >= 25);
    expect(first).toEqual([upper, lower]); // "cách 1 gộp làm một nhóm"
    expect(second).toEqual([upper, lowerLeft, lowerRight]); // "cách 2 tách làm hai"
    expect(first.map((group) => group.length)).toEqual([26, 34]);
    expect(second.map((group) => group.length)).toEqual([26, 18, 16]);
    expect(ways[0].loops[0]).toEqual(ways[1].loops[0]); // "phía trên, hai cách giống nhau"
    expect(ways.map(({ name }) => name)).toEqual(["Cách 1: hai nhóm", "Cách 2: ba nhóm"]);
    expect(text("chia-bang-mat")).toContain(`Vẫn là ${points.length} khách`);
  });

  it("bước Dự đoán trở lại một đồ thị, đủ 60 khách và ba tâm cụm", () => {
    const { type, config } = step("doan-nhom").scene;
    const [start] = framesOf("doan-nhom");
    expect(type).toBe("scatter");
    expect(config).toMatchObject({ dataset: "customers", k: 3 });
    expect(config).not.toHaveProperty("hideCentroids");
    expect(start.centroids).toHaveLength(3);
    expect(start.labels).toHaveLength(customers.points.length);
    expect(text("doan-nhom")).toContain(`vẫn là ${start.labels.length} khách`);
    expect(text("doan-nhom")).toContain(`từ 1 đến ${start.centroids.length}`);
  });

  it("câu dự đoán có đáp án đúng", () => {
    const { prediction, scene } = step("doan-nhom");
    const { highlight } = scene.config as { highlight: number };
    expect(String(framesOf("doan-nhom")[1].labels[highlight] + 1)).toBe(prediction!.correctId);
  });

  it("cỡ nhóm và tổng ở từng bước", () => {
    const frames = framesOf("gan-nhom");
    expect(text("gan-nhom")).toContain(`nhóm 2 có tới ${sizes(frames[1].labels)[1]} khách`);
    expect(text("gan-nhom")).toContain(totalOf("gan-nhom", 1));
    expect(text("doi-tam")).toContain(`từ ${totalOf("doi-tam", 1)} xuống ${totalOf("doi-tam", 2)}`);
    const [a, b, c] = sizes(frames.at(-1)!.labels);
    expect(text("lap-lai")).toContain(`${a}, ${b} và ${c} khách`);
    expect(text("lap-lai")).toContain(`còn ${totalOf("lap-lai", -1)}`);
    expect(text("lap-lai")).toContain(`Ở vòng ${frames.at(-1)!.iteration},`);
  });

  it("tâm đặt không khéo cho kết quả kém như bước Tóm tắt nói", () => {
    expect(framesOf("tom-tat").at(-1)!.status).toBe("converged");
    expect(text("tom-tat")).toContain(
      `tổng là ${totalOf("tom-tat", -1)} thay vì ${totalOf("lap-lai", -1)}`,
    );
  });
});

describe("số liệu trong lời giảng linear regression", async () => {
  const { line } = await loadScenes(linearRegressionLesson);
  const step = (id: string) => linearRegressionLesson.steps.find((s) => s.id === id)!;
  const configOf = (id: string) => line.parseConfig(step(id).scene.config) as LineConfig;
  const framesOf = (id: string) => line.buildFrames(configOf(id)) as LineFrame[];
  const text = (id: string) => [...step(id).body, ...(step(id).changes ?? [])].join(" ");
  const format = (value: number, digits = 0) =>
    new Intl.NumberFormat("vi-VN", {
      minimumFractionDigits: digits,
      maximumFractionDigits: digits,
    }).format(value);
  const [start, shift, rotate] = framesOf("dich-duong");

  it("ba căn ở bước Mở đầu đúng với dữ liệu", () => {
    const { points } = apartments;
    const { scene } = step("moi-can-mot-diem");
    expect(scene).toMatchObject({ type: "homes", from: 0, to: "last" });
    const { homes } = scene.config as { homes: { index: number; name: string }[] };
    expect(homes.map(({ index, name }) => [name, ...points[index]])).toEqual([
      ["A", 36, 2100],
      ["B", 65, 3400],
      ["C", 107, 5150],
    ]);
    const [a, , c] = homes.map(({ index }) => points[index]);
    const opening = text("moi-can-mot-diem");
    expect(opening).toContain(`có ${points.length} căn hộ đã bán`);
    expect(opening).toContain(
      `Căn A rộng ${a[0]}\u00a0m², giá ${format(a[1])} triệu đồng, nên điểm A nằm bên trái và dưới thấp`,
    );
    expect(opening).toContain(
      `Căn C rộng ${c[0]}\u00a0m², giá ${format(c[1])} triệu đồng, nên điểm C nằm bên phải và trên cao`,
    );
    expect(opening).toContain("do dự án tự tạo, không phải giá thật");
    // "bên trái và dưới thấp", "bên phải và trên cao": so với giữa khoảng dữ liệu của mỗi trục
    for (const axis of [0, 1]) {
      const values = points.map((point) => point[axis]);
      const middle = (Math.min(...values) + Math.max(...values)) / 2;
      expect(a[axis]).toBeLessThan(middle);
      expect(c[axis]).toBeGreaterThan(middle);
    }
  });

  it("nhìn chung căn rộng hơn thì đắt hơn, nhưng không phải lúc nào cũng vậy", () => {
    const { points } = apartments;
    // Mọi cặp có căn thứ nhất rộng hơn căn thứ hai.
    const pairs = points.flatMap((wide) =>
      points.filter((small) => wide[0] > small[0]).map((small) => [wide[1], small[1]]),
    );
    const pricier = pairs.filter(([wide, small]) => wide > small).length;
    const cheaper = pairs.filter(([wide, small]) => wide < small).length;
    expect(pricier / pairs.length).toBeGreaterThan(0.85);
    expect(cheaper).toBeGreaterThan(0);
  });

  it("bước Vấn đề: không căn nào rộng 70 m², D và E là hai căn gần nhất mà giá khác nhau", () => {
    const { points } = apartments;
    const { scene } = step("doan-gia");
    expect(scene).toMatchObject({ type: "asked-home", from: 0, to: "last" });
    const { dataset, area, neighbors } = scene.config as {
      dataset: string;
      area: number;
      neighbors: { index: number; name: string }[];
    };
    expect(area).toBe(70);
    expect(points.some(([other]) => other === area)).toBe(false);
    expect(neighbors.map(({ index, name }) => [name, ...points[index]])).toEqual([
      ["D", 71, 3550],
      ["E", 71, 4050],
    ]);

    // "Hai căn gần giống nhất": mọi căn khác đều lệch diện tích nhiều hơn hẳn.
    const gap = (index: number) => Math.abs(points[index][0] - area);
    const named = neighbors.map(({ index }) => index);
    const others = points.map((_, index) => index).filter((index) => !named.includes(index));
    expect(others).toHaveLength(points.length - 2);
    expect(Math.min(...others.map(gap))).toBeGreaterThan(Math.max(...named.map(gap)));

    const [d, e] = named.map((index) => points[index]);
    const problem = text("doan-gia");
    expect(problem).toContain(`bán căn ${area}\u00a0m². Trong ${points.length} căn đã bán, không căn nào`);
    expect(problem).toContain(
      `Hai căn gần giống nhất cùng ${d[0]}\u00a0m²: D\u00a0giá ${format(d[1])} triệu đồng, E\u00a0giá ${format(e[1])} triệu đồng`,
    );
    expect(problem).toContain(`đi giữa cả ${points.length} căn`);

    // "Đồ thị vẫn là 30 căn ở bước trước"
    const opening = step("moi-can-mot-diem").scene.config as { dataset: string };
    expect(dataset).toBe(opening.dataset);
    expect(problem).toContain(`Đồ thị vẫn là ${points.length} căn ở bước trước`);
    expect(problem).toContain(`vạch nét đứt ở ${area}\u00a0m²`);
  });

  it("bước Đo sai số chỉ còn đồ thị, có đường thẳng và sai số của đủ 30 căn", () => {
    const { type, config } = step("do-sai-so").scene;
    expect(type).toBe("line");
    expect(config).toMatchObject({ dataset: "apartments", showSquares: true });
    expect(config).not.toHaveProperty("hideLine");
    expect(framesOf("do-sai-so")[0].residuals).toHaveLength(apartments.points.length);
  });

  it("ba bước đầu: số và m² không bị ngắt sang hai dòng", () => {
    for (const { id } of linearRegressionLesson.steps.slice(0, 3)) {
      expect(text(id)).not.toMatch(/\d m²/);
    }
  });

  it("câu dự đoán có đáp án đúng", () => {
    expect(shift.line.intercept).toBeGreaterThan(start.line.intercept);
    expect(step("doan-huong").prediction!.correctId).toBe("len");
    expect(start.residuals.every((residual) => residual > 0)).toBe(true); // "cả 30 căn nằm trên"
    expect(start.residuals).toHaveLength(30);
  });

  it("tổng, độ dốc và giá ở từng bước", () => {
    expect(text("do-sai-so")).toContain(`rất lớn: ${format(start.sse)}.`);
    expect(text("dich-duong")).toContain(`từ ${format(start.sse)} xuống ${format(shift.sse)}`);
    expect(text("dich-duong")).toContain(`độ dốc vẫn là ${format(shift.line.slope, 1)}`);
    expect(text("xoay-duong")).toContain(`còn ${format(rotate.sse)}`);
    expect(text("xoay-duong")).toContain(
      `từ ${format(start.line.slope, 1)} lên ${format(rotate.line.slope, 1)}`,
    );
    expect(text("xoay-duong")).toContain(`khoảng ${format(valueAt(rotate.line, 70))} triệu đồng`);
    // "căn nhỏ bị đoán cao, căn lớn bị đoán thấp" sau khi dịch
    const average = (keep: (area: number) => boolean) => {
      const chosen = shift.residuals.filter((_, i) => keep(apartments.points[i][0]));
      return chosen.reduce((a, b) => a + b) / chosen.length;
    };
    expect(average((area) => area < 60)).toBeLessThan(0);
    expect(average((area) => area > 85)).toBeGreaterThan(0);
  });

  it("căn kéo được là căn rộng nhất, kéo xuống 1.000 triệu thì độ dốc giảm ít nhất 15%", () => {
    const areas = apartments.points.map(([area]) => area);
    expect(areas[LARGEST_APARTMENT]).toBe(Math.max(...areas));
    const movedPoint = { index: LARGEST_APARTMENT, y: 1000 };
    const pulled = line.buildFrames({ ...configOf("tu-thu"), movedPoint }) as LineFrame[];
    expect(pulled[2].line.slope).toBeLessThanOrEqual(0.85 * rotate.line.slope);
  });

  it("trà nóng: độ dốc âm và số cốc vô lý ở 45 °C", () => {
    const { line: tea } = framesOf("tom-tat")[2];
    expect(text("tra-nong")).toContain(`Độ dốc ${format(tea.slope, 1)} `);
    expect(text("tra-nong")).toContain(`khoảng ${format(-tea.slope, 1)} cốc`);
    expect(text("tom-tat")).toContain(`45 °C thì nó đoán ${format(valueAt(tea, 45))} cốc`);
    const days = hotTea.points.map(([temperature]) => temperature);
    expect(text("tom-tat")).toContain(`từ ${Math.min(...days)} đến ${Math.max(...days)} °C`);
  });
});
