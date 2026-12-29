"""Tạo shared/data/customers.json: 60 khách tự tạo và tâm ban đầu cho K = 2..6.

Chạy từ thư mục python/:  python -m scripts.make_customers

File JSON là dữ liệu chuẩn của dự án. Chỉ chạy lại khi muốn đổi dữ liệu, sau đó phải
chạy lại scripts.export_expected.
"""

import json
import random
from itertools import combinations
from pathlib import Path

from algorithms.kmeans import run_kmeans, squared_distance

OUTPUT = Path(__file__).resolve().parents[2] / "shared" / "data" / "customers.json"

SEED = 2026
K_VALUES = range(2, 7)
CENTROID_TRIALS = 300
TARGET_ITERATIONS = 6  # đủ dài để thấy tâm dời, đủ ngắn để không nhàm
MIN_CENTROID_GAP = 0.7  # theo độ lệch chuẩn, để các tâm không chồng lên nhau trên hình

# (số khách, số lần mua, độ lệch, tiền mỗi lần, độ lệch); tiền tính bằng nghìn đồng
#
# Nhóm cuối đông và trải rộng, hai nhóm đầu nằm gần nhau. Nhờ vậy với K = 3, tâm ban đầu
# đặt không khéo sẽ tách đôi nhóm cuối và gộp hai nhóm đầu. Bài học cần tình huống này
# để cho thấy kết quả phụ thuộc tâm ban đầu.
GROUPS = [
    (18, 30, 4.5, 110, 35),  # ghé thường xuyên, mỗi lần mua ít
    (16, 17, 3.5, 220, 45),  # ở giữa
    (26, 6, 2.5, 680, 120),  # hiếm khi ghé, mỗi lần mua nhiều
]


def make_points(rng: random.Random) -> list[list[int]]:
    points: list[list[int]] = []
    for count, visits, visits_sd, spend, spend_sd in GROUPS:
        made = 0
        while made < count:
            point = [
                round(rng.gauss(visits, visits_sd)),
                5 * round(rng.gauss(spend, spend_sd) / 5),
            ]
            if point[0] >= 1 and point[1] >= 20 and point not in points:
                points.append(point)
                made += 1
    rng.shuffle(points)  # để thứ tự khách không lộ nhóm
    return points


def choose_centroids(points: list[list[int]], k: int, rng: random.Random) -> list[list[int]]:
    """Chọn k khách làm tâm ban đầu.

    Bỏ các lần thử có hai tâm quá gần nhau hoặc có nhóm trống. Trong các lần còn lại đạt
    tổng bình phương khoảng cách nhỏ nhất, lấy lần có số vòng gần TARGET_ITERATIONS nhất.
    """
    trials = []
    for _ in range(CENTROID_TRIALS):
        centroids = rng.sample(points, k)
        frames = run_kmeans(points, centroids, standardize=True).frames
        gap = min(squared_distance(a, b) for a, b in combinations(frames[0].centroids, 2)) ** 0.5
        if gap < MIN_CENTROID_GAP:
            continue
        if frames[-1].status == "converged" and not any(f.empty_clusters for f in frames):
            trials.append((frames[-1].inertia, frames[-1].iteration, centroids))
    best = min(t[0] for t in trials)
    good = [t for t in trials if t[0] <= best + 1e-9]
    return min(good, key=lambda t: abs(t[1] - TARGET_ITERATIONS))[2]


def main() -> None:
    rng = random.Random(SEED)
    points = make_points(rng)
    data = {
        "source": "Dữ liệu tự tạo bằng python/scripts/make_customers.py, không phải khách thật.",
        "attributes": [
            {"id": "visits", "label": "Số lần mua trong 12 tháng", "unit": "lần"},
            {"id": "spend", "label": "Số tiền trung bình mỗi lần", "unit": "nghìn đồng"},
        ],
        "points": points,
        "initialCentroids": {str(k): choose_centroids(points, k, rng) for k in K_VALUES},
    }
    OUTPUT.write_text(json.dumps(data, ensure_ascii=False) + "\n", encoding="utf-8", newline="\n")
    print(f"Đã ghi {OUTPUT}")


if __name__ == "__main__":
    main()
