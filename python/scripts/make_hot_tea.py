"""Tạo shared/data/hot-tea.json: 30 ngày bán trà nóng tự tạo và đường ban đầu.

Chạy từ thư mục python/:  python -m scripts.make_hot_tea

File JSON là dữ liệu chuẩn của dự án. Chỉ chạy lại khi muốn đổi dữ liệu, sau đó phải
chạy lại scripts.export_expected và pytest, vì bài học dựa vào vài đặc điểm của dữ liệu.
"""

import json
import random
from pathlib import Path

OUTPUT = Path(__file__).resolve().parents[2] / "shared" / "data" / "hot-tea.json"

SEED = 2026
COUNT = 30


def make_points(rng: random.Random) -> list[list[int]]:
    points: list[list[int]] = []
    while len(points) < COUNT:
        temperature = rng.randint(12, 34)
        point = [temperature, round(150 - 3.5 * temperature + rng.gauss(0, 8))]
        if point not in points:
            points.append(point)
    return points


def main() -> None:
    data = {
        "source": "Dữ liệu tự tạo bằng python/scripts/make_hot_tea.py, không phải quán thật.",
        "attributes": [
            {"id": "temperature", "label": "Nhiệt độ ngoài trời", "unit": "°C"},
            {"id": "cups", "label": "Trà nóng bán trong ngày", "unit": "cốc"},
        ],
        "points": make_points(random.Random(SEED)),
        "initialLine": {"slope": 0, "intercept": 40},
    }
    OUTPUT.write_text(json.dumps(data, ensure_ascii=False) + "\n", encoding="utf-8", newline="\n")
    print(f"Đã ghi {OUTPUT}")


if __name__ == "__main__":
    main()
