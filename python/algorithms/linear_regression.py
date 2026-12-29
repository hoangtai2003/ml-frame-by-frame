"""Linear regression viết từ đầu, trả về ba khung của thuật toán (LR-01 đến LR-08 trong SRS).

Tìm đường thẳng y = slope * x + intercept có tổng bình phương sai số nhỏ nhất bằng hai
bước tính chính xác: dịch đường qua điểm trung bình, rồi xoay tới độ dốc tốt nhất. Mọi
số đều dùng đơn vị gốc.

web/src/algorithms/linearRegression.ts là bản dịch của file này. Hai bản phải cộng số
theo cùng thứ tự, nên ở đây dùng vòng lặp thay cho sum(), như trong kmeans.py.
"""

from __future__ import annotations

import math
from dataclasses import dataclass
from typing import Literal, Sequence

Phase = Literal["start", "shift", "rotate"]
Points = Sequence[Sequence[float]]


@dataclass(frozen=True)
class Line:
    slope: float
    intercept: float

    def at(self, x: float) -> float:
        return self.slope * x + self.intercept


@dataclass(frozen=True)
class Frame:
    phase: Phase
    line: Line
    residuals: list[float]  # y thật trừ y trên đường
    sse: float  # tổng bình phương sai số
    same_x: bool  # mọi điểm có cùng x nên không xoay được

    def to_json(self) -> dict:
        """Dạng JSON trùng tên trường với LineFrame bên TypeScript."""
        return {
            "phase": self.phase,
            "line": {"slope": self.line.slope, "intercept": self.line.intercept},
            "residuals": self.residuals,
            "sse": self.sse,
            "sameX": self.same_x,
        }


def mean_point(points: Points) -> tuple[float, float]:
    total_x = 0.0
    total_y = 0.0
    for x, y in points:
        total_x += x
        total_y += y
    return total_x / len(points), total_y / len(points)


def line_through(slope: float, x: float, y: float) -> Line:
    """Đường có độ dốc cho trước và đi qua một điểm (LR-03)."""
    return Line(slope, y - slope * x)


def best_slope(points: Points, mean_x: float, mean_y: float) -> float:
    """Độ dốc cho tổng bình phương sai số nhỏ nhất (LR-04). Cần ít nhất hai x khác nhau."""
    together = 0.0
    spread = 0.0
    for x, y in points:
        dx = x - mean_x
        together += dx * (y - mean_y)
        spread += dx * dx
    return together / spread


def run_linear_regression(points: Points, initial_line: Line) -> list[Frame]:
    """Trả về đúng ba khung: bắt đầu, dịch, xoay (LR-06)."""
    _validate(points, initial_line)
    # So trực tiếp các giá trị, vì sai số làm tròn có thể cho tổng (x - trung bình)² rất
    # nhỏ thay vì đúng bằng 0.
    same_x = all(p[0] == points[0][0] for p in points)
    mean_x, mean_y = mean_point(points)

    shifted = line_through(initial_line.slope, mean_x, mean_y)
    if same_x:
        rotated = shifted  # LR-05
    else:
        rotated = line_through(best_slope(points, mean_x, mean_y), mean_x, mean_y)

    return [
        _frame("start", initial_line, points, same_x),
        _frame("shift", shifted, points, same_x),
        _frame("rotate", rotated, points, same_x),
    ]


def _frame(phase: Phase, line: Line, points: Points, same_x: bool) -> Frame:
    residuals = [y - line.at(x) for x, y in points]
    sse = 0.0
    for residual in residuals:
        sse += residual * residual
    return Frame(phase, line, residuals, sse, same_x)


def _validate(points: Points, line: Line) -> None:
    if len(points) < 2:
        raise ValueError("Cần ít nhất hai điểm.")
    if any(len(p) != 2 for p in points):
        raise ValueError("Mỗi điểm phải có đúng hai số.")
    values = [line.slope, line.intercept, *(v for p in points for v in p)]
    if not all(math.isfinite(v) for v in values):
        raise ValueError("Mọi giá trị phải là số hữu hạn.")
