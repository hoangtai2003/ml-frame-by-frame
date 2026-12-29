"""Tạo shared/data/sample-image.json: ảnh 64 x 64 tự vẽ và tâm ban đầu cho K = 2..8.

Chạy từ thư mục python/:  python -m scripts.make_image

Ảnh là cảnh hoàng hôn trên biển: trời chuyển màu, mặt trời, núi, biển và thuyền.
"""

import json
import math
from collections import Counter
from pathlib import Path

from algorithms.kmeans import squared_distance

OUTPUT = Path(__file__).resolve().parents[2] / "shared" / "data" / "sample-image.json"

SIZE = 64
HORIZON = 40
K_VALUES = range(2, 9)

SKY_TOP, SKY_BOTTOM = (52, 58, 120), (250, 170, 110)
SEA_TOP, SEA_BOTTOM = (60, 120, 150), (16, 44, 84)
SUN, SUN_GLINT = (255, 232, 150), (246, 196, 130)
FAR_HILL, NEAR_HILL = (120, 84, 124), (62, 52, 86)
SAIL, HULL = (246, 242, 232), (120, 50, 40)


def mix(a, b, t: float) -> list[int]:
    return [round(x + (y - x) * t) for x, y in zip(a, b)]


def pixel(x: int, y: int) -> list[int]:
    if 43 <= y <= 53 and 14 <= x <= 14 + (y - 43) * 0.8:
        return list(SAIL)
    if 54 <= y <= 56 and 10 + (y - 54) <= x <= 25 - (y - 54):
        return list(HULL)

    if y >= HORIZON:
        if abs(x - 42) <= 2 + (y - HORIZON) * 0.25 and (y + x // 5) % 3 == 0:
            return list(SUN_GLINT)
        return mix(SEA_TOP, SEA_BOTTOM, (y - HORIZON) / (SIZE - 1 - HORIZON))

    if y >= 34 - 7 * math.sin((x + 6) / 13):
        return list(NEAR_HILL)
    if y >= 29 - 5 * math.sin(x / 9 + 1):
        return list(FAR_HILL)
    if (x - 42) ** 2 + (y - 17) ** 2 <= 49:
        return list(SUN)
    return mix(SKY_TOP, SKY_BOTTOM, y / (HORIZON - 1))


def choose_centroids(points: list[list[int]], k_max: int) -> list[list[int]]:
    """Bắt đầu từ màu xuất hiện nhiều nhất, mỗi lần thêm màu xa các màu đã chọn nhất."""
    counts = Counter(tuple(p) for p in points)
    colors = sorted(counts)
    chosen = [max(colors, key=lambda c: counts[c])]
    while len(chosen) < k_max:
        chosen.append(max(colors, key=lambda c: min(squared_distance(c, s) for s in chosen)))
    return [list(c) for c in chosen]


def main() -> None:
    points = [pixel(x, y) for y in range(SIZE) for x in range(SIZE)]
    centroids = choose_centroids(points, max(K_VALUES))
    data = {
        "source": "Ảnh tự vẽ bằng python/scripts/make_image.py.",
        "width": SIZE,
        "height": SIZE,
        "points": points,  # RGB 0..255, từng hàng từ trái sang phải, trên xuống dưới
        "initialCentroids": {str(k): centroids[:k] for k in K_VALUES},
    }
    text = json.dumps(data, ensure_ascii=False, separators=(",", ":"))
    OUTPUT.write_text(text + "\n", encoding="utf-8", newline="\n")
    print(f"Đã ghi {OUTPUT}")


if __name__ == "__main__":
    main()
