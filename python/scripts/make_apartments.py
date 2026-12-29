"""Tạo shared/data/apartments.json: 30 căn hộ tự tạo và đường ban đầu.

Chạy từ thư mục python/:  python -m scripts.make_apartments

File JSON là dữ liệu chuẩn của dự án. Chỉ chạy lại khi muốn đổi dữ liệu, sau đó phải
chạy lại scripts.export_expected và pytest, vì bài học dựa vào vài đặc điểm của dữ liệu.
"""

import json
import random
from pathlib import Path

OUTPUT = Path(__file__).resolve().parents[2] / "shared" / "data" / "apartments.json"

SEED = 2029
COUNT = 30
ASKED_AREA = 70  # bài học hỏi giá của căn này, nên dữ liệu không được có sẵn


def make_points(rng: random.Random) -> list[list[int]]:
    points: list[list[int]] = []
    while len(points) < COUNT:
        area = rng.randint(35, 110)
        price = 50 * round((400 + 45 * area + rng.gauss(0, 350)) / 50)
        if area != ASKED_AREA and [area, price] not in points:
            points.append([area, price])
    return points


def main() -> None:
    data = {
        "source": "Dữ liệu tự tạo bằng python/scripts/make_apartments.py, không phải giá thật.",
        "attributes": [
            {"id": "area", "label": "Diện tích", "unit": "m²"},
            {"id": "price", "label": "Giá", "unit": "triệu đồng"},
        ],
        "points": make_points(random.Random(SEED)),
        # Nằm thấp hơn hẳn các điểm, để thấy rõ đường được dịch lên.
        "initialLine": {"slope": 20, "intercept": 500},
    }
    OUTPUT.write_text(json.dumps(data, ensure_ascii=False) + "\n", encoding="utf-8", newline="\n")
    print(f"Đã ghi {OUTPUT}")


if __name__ == "__main__":
    main()
