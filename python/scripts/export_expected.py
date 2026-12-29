"""Xuất kết quả của bản Python vào shared/expected/ để bản TypeScript so theo.

Chạy từ thư mục python/:  python -m scripts.export_expected
"""

import json
from pathlib import Path

from algorithms.kmeans import run_kmeans
from algorithms.linear_regression import Line, run_linear_regression

SHARED = Path(__file__).resolve().parents[2] / "shared"

# Các tình huống mà dữ liệu khách hàng không chạm tới.
EDGE_CASES = [
    {
        "name": "Điểm cách đều hai tâm (AT-03)",
        "points": [[0, 0], [1, 0], [2, 0]],
        "initialCentroids": [[0, 0], [2, 0]],
        "standardize": False,
        "maxIterations": 50,
    },
    {
        "name": "Một tâm rất xa nên nhóm trống (AT-04)",
        "points": [[1, 1], [2, 1], [8, 9], [9, 9]],
        "initialCentroids": [[1, 1], [9, 9], [1000, 1000]],
        "standardize": True,
        "maxIterations": 50,
    },
    {
        "name": "Dừng vì chạm giới hạn 1 vòng (AT-29)",
        "points": [[1, 1], [2, 1], [8, 9], [9, 9]],
        "initialCentroids": [[1, 1], [2, 1]],
        "standardize": True,
        "maxIterations": 1,
    },
    {
        "name": "Một thuộc tính không đổi nên độ lệch chuẩn bằng 0",
        "points": [[1, 0.1], [2, 0.1], [9, 0.1]],
        "initialCentroids": [[1, 0.1], [9, 0.1]],
        "standardize": True,
        "maxIterations": 50,
    },
]

LINE_EDGE_CASES = [
    {
        "name": "Mọi điểm có cùng x (AT-41)",
        "points": [[0.1, 1], [0.1, 2], [0.1, 6]],
        "initialLine": {"slope": 2, "intercept": 0},
    },
    {
        "name": "Hai điểm nên đường đi qua cả hai",
        "points": [[1, 1], [3, 5]],
        "initialLine": {"slope": -4, "intercept": 10},
    },
    {
        "name": "Đường ban đầu đã tốt nhất",
        "points": [[0, 1], [1, 3], [2, 5]],
        "initialLine": {"slope": 2, "intercept": 1},
    },
]


def load(name: str) -> dict:
    return json.loads((SHARED / "data" / name).read_text(encoding="utf-8"))


def run_json(points, centroids, *, standardize: bool, max_iterations: int = 50) -> dict:
    result = run_kmeans(
        points, centroids, standardize=standardize, max_iterations=max_iterations
    )
    return {
        "scaling": {"mean": result.scaling.mean, "std": result.scaling.std},
        "frames": [f.to_json() for f in result.frames],
    }


def build_customers() -> dict:
    data = load("customers.json")
    return {
        "customers": {
            k: run_json(data["points"], centroids, standardize=True)
            for k, centroids in data["initialCentroids"].items()
        },
        "edgeCases": [
            {
                **case,
                **run_json(
                    case["points"],
                    case["initialCentroids"],
                    standardize=case["standardize"],
                    max_iterations=case["maxIterations"],
                ),
            }
            for case in EDGE_CASES
        ],
    }


def build_image() -> dict:
    """Chỉ giữ khung cuối, vì mỗi khung có nhãn của 4096 điểm ảnh."""
    data = load("sample-image.json")
    runs = {}
    for k, centroids in data["initialCentroids"].items():
        frames = run_json(data["points"], centroids, standardize=False)["frames"]
        runs[k] = {"frameCount": len(frames), "lastFrame": frames[-1]}
    return runs


def run_line_json(data: dict) -> list[dict]:
    frames = run_linear_regression(data["points"], Line(**data["initialLine"]))
    return [f.to_json() for f in frames]


def build_linear_regression() -> dict:
    return {
        "datasets": {
            name: run_line_json(load(f"{name}.json")) for name in ("apartments", "hot-tea")
        },
        "edgeCases": [{**case, "frames": run_line_json(case)} for case in LINE_EDGE_CASES],
    }


def write(name: str, data: dict) -> None:
    path = SHARED / "expected" / name
    text = json.dumps(data, ensure_ascii=False, separators=(",", ":"))
    path.write_text(text + "\n", encoding="utf-8", newline="\n")
    print(f"Đã ghi {path}")


if __name__ == "__main__":
    write("kmeans.json", build_customers())
    write("kmeans-image.json", build_image())
    write("linear-regression.json", build_linear_regression())
