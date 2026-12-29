"""K-means viết từ đầu, trả về mọi khung của thuật toán (KM-01 đến KM-08 trong SRS).

Đầu vào dùng đơn vị gốc, khung đi ra dùng đơn vị tính toán. Hàm run_kmeans là nơi
duy nhất đổi đơn vị.

web/src/algorithms/kmeans.ts là bản dịch của file này. Hai bản phải cộng số theo cùng
thứ tự, nên ở đây dùng vòng lặp thay cho sum(): từ Python 3.12, sum() tự bù sai số
làm tròn, còn JavaScript thì không.
"""

from __future__ import annotations

import math
from dataclasses import dataclass
from typing import Literal, Sequence

Point = list[float]
Phase = Literal["start", "assign", "move"]
Status = Literal["running", "converged", "limit"]

UNASSIGNED = -1
DEFAULT_MAX_ITERATIONS = 50


@dataclass(frozen=True)
class Scaling:
    """Cách đổi đơn vị: tính toán = (gốc - mean) / std."""

    mean: list[float]
    std: list[float]


@dataclass(frozen=True)
class Frame:
    iteration: int
    phase: Phase
    centroids: list[Point]
    labels: list[int]
    inertia: float | None
    empty_clusters: list[int]
    status: Status

    def to_json(self) -> dict:
        """Dạng JSON trùng tên trường với KMeansFrame bên TypeScript."""
        return {
            "iteration": self.iteration,
            "phase": self.phase,
            "centroids": self.centroids,
            "labels": self.labels,
            "inertia": self.inertia,
            "emptyClusters": self.empty_clusters,
            "status": self.status,
        }


@dataclass(frozen=True)
class KMeansResult:
    scaling: Scaling
    frames: list[Frame]


def fit_scaling(points: Sequence[Sequence[float]]) -> Scaling:
    """Trung bình và độ lệch chuẩn (chia cho n) của từng thuộc tính (KM-01)."""
    n = len(points)
    mean: list[float] = []
    std: list[float] = []
    for d in range(len(points[0])):
        total = 0.0
        for p in points:
            total += p[d]
        m = total / n

        squares = 0.0
        for p in points:
            diff = p[d] - m
            squares += diff * diff

        # So trực tiếp các giá trị, vì sai số làm tròn có thể cho độ lệch chuẩn
        # rất nhỏ thay vì đúng bằng 0.
        constant = all(p[d] == points[0][d] for p in points)
        mean.append(m)
        std.append(1.0 if constant else math.sqrt(squares / n))
    return Scaling(mean, std)


def identity_scaling(dimensions: int) -> Scaling:
    return Scaling([0.0] * dimensions, [1.0] * dimensions)


def to_scaled(point: Sequence[float], scaling: Scaling) -> Point:
    return [(x - m) / s for x, m, s in zip(point, scaling.mean, scaling.std)]


def to_original(point: Sequence[float], scaling: Scaling) -> Point:
    return [x * s + m for x, m, s in zip(point, scaling.mean, scaling.std)]


def squared_distance(a: Sequence[float], b: Sequence[float]) -> float:
    total = 0.0
    for x, y in zip(a, b):
        diff = x - y
        total += diff * diff
    return total


def assign_labels(points: list[Point], centroids: list[Point]) -> list[int]:
    """Tâm gần nhất của từng điểm; cách đều thì lấy số thứ tự nhỏ hơn (KM-02, KM-03)."""
    labels = []
    for p in points:
        best = 0
        best_distance = squared_distance(p, centroids[0])
        for c in range(1, len(centroids)):
            distance = squared_distance(p, centroids[c])
            if distance < best_distance:
                best = c
                best_distance = distance
        labels.append(best)
    return labels


def move_centroids(
    points: list[Point], labels: list[int], centroids: list[Point]
) -> list[Point]:
    """Trung bình của từng nhóm; nhóm trống giữ nguyên tâm (KM-04, KM-06)."""
    dimensions = len(points[0])
    totals = [[0.0] * dimensions for _ in centroids]
    counts = [0] * len(centroids)
    for p, label in zip(points, labels):
        counts[label] += 1
        for d in range(dimensions):
            totals[label][d] += p[d]
    return [
        [t / counts[c] for t in totals[c]] if counts[c] else list(centroids[c])
        for c in range(len(centroids))
    ]


def compute_inertia(
    points: list[Point], labels: list[int], centroids: list[Point]
) -> float:
    """Tổng bình phương khoảng cách từ mỗi điểm tới tâm nhóm của nó (KM-08)."""
    total = 0.0
    for p, label in zip(points, labels):
        total += squared_distance(p, centroids[label])
    return total


def find_empty_clusters(labels: list[int], k: int) -> list[int]:
    used = set(labels)
    return [c for c in range(k) if c not in used]


def run_kmeans(
    points: Sequence[Sequence[float]],
    initial_centroids: Sequence[Sequence[float]],
    *,
    standardize: bool,
    max_iterations: int = DEFAULT_MAX_ITERATIONS,
) -> KMeansResult:
    """Chạy K-means và trả về mọi khung theo thứ tự (KM-05, KM-07)."""
    _validate(points, initial_centroids, max_iterations)

    scaling = fit_scaling(points) if standardize else identity_scaling(len(points[0]))
    data = [to_scaled(p, scaling) for p in points]
    centroids = [to_scaled(c, scaling) for c in initial_centroids]
    k = len(centroids)

    labels = [UNASSIGNED] * len(data)
    frames = [Frame(0, "start", centroids, labels, None, [], "running")]

    for iteration in range(1, max_iterations + 1):
        previous = labels
        labels = assign_labels(data, centroids)
        empty = find_empty_clusters(labels, k)
        # Ở vòng 1, previous toàn -1 nên không bao giờ bằng labels.
        converged = labels == previous
        frames.append(
            Frame(
                iteration,
                "assign",
                centroids,
                labels,
                compute_inertia(data, labels, centroids),
                empty,
                "converged" if converged else "running",
            )
        )
        if converged:
            break

        centroids = move_centroids(data, labels, centroids)
        frames.append(
            Frame(
                iteration,
                "move",
                centroids,
                labels,
                compute_inertia(data, labels, centroids),
                empty,
                "limit" if iteration == max_iterations else "running",
            )
        )

    return KMeansResult(scaling, frames)


def _validate(
    points: Sequence[Sequence[float]],
    centroids: Sequence[Sequence[float]],
    max_iterations: int,
) -> None:
    if not points or not points[0]:
        raise ValueError("Cần ít nhất một điểm có ít nhất một thuộc tính.")
    if not centroids:
        raise ValueError("Cần ít nhất một tâm ban đầu.")
    dimensions = len(points[0])
    for row in (*points, *centroids):
        if len(row) != dimensions:
            raise ValueError("Mọi điểm và tâm phải có cùng số thuộc tính.")
        if not all(math.isfinite(x) for x in row):
            raise ValueError("Mọi giá trị phải là số hữu hạn.")
    if not isinstance(max_iterations, int) or max_iterations < 1:
        raise ValueError("Số vòng lặp tối đa phải là số nguyên từ 1 trở lên.")
