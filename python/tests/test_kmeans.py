"""Kiểm thử bản Python: AT-01, AT-03, AT-04, AT-05, AT-29, AT-31."""

import json
import random
from pathlib import Path

import numpy as np
import pytest
from sklearn.cluster import KMeans

from algorithms.kmeans import run_kmeans, squared_distance, to_original, to_scaled
from scripts.export_expected import build_customers, build_image

SHARED = Path(__file__).resolve().parents[2] / "shared"
CUSTOMERS = json.loads((SHARED / "data" / "customers.json").read_text(encoding="utf-8"))
IMAGE = json.loads((SHARED / "data" / "sample-image.json").read_text(encoding="utf-8"))
TOLERANCE = 1e-6


def customers_run(k: int, **options):
    return run_kmeans(
        CUSTOMERS["points"], CUSTOMERS["initialCentroids"][str(k)], standardize=True, **options
    )


def assert_matches_sklearn(points, frames, k: int):
    """So với scikit-learn trên dữ liệu đã ở đơn vị tính toán."""
    last = frames[-1]
    assert last.status == "converged"
    assert not any(f.empty_clusters for f in frames), "SRS: không so khi có nhóm trống"
    model = KMeans(
        n_clusters=k,
        init=np.array(frames[0].centroids),
        n_init=1,
        algorithm="lloyd",
        tol=0,
    ).fit(np.array(points, dtype=float))
    assert model.labels_.tolist() == last.labels
    np.testing.assert_allclose(model.cluster_centers_, last.centroids, rtol=0, atol=TOLERANCE)
    assert model.inertia_ == pytest.approx(last.inertia, rel=TOLERANCE)


def test_customers_data():
    points = CUSTOMERS["points"]
    assert len(points) == 60
    assert len({tuple(p) for p in points}) == 60
    assert all(visits >= 1 and spend > 0 for visits, spend in points)
    assert [int(k) for k in CUSTOMERS["initialCentroids"]] == [2, 3, 4, 5, 6]


def test_customers_can_show_dependence_on_initial_centroids():
    """Bài học cần dữ liệu mà tâm ban đầu khác nhau dẫn tới cách chia khác hẳn."""
    points = CUSTOMERS["points"]
    rng = random.Random(1)
    totals = [
        run_kmeans(points, rng.sample(points, 3), standardize=True).frames[-1].inertia
        for _ in range(100)
    ]
    best = customers_run(3).frames[-1].inertia
    assert best == pytest.approx(min(totals))
    assert sum(t > 1.5 * best for t in totals) >= 20


def test_image_data():
    points = IMAGE["points"]
    assert len(points) == IMAGE["width"] * IMAGE["height"] <= 64 * 64
    assert all(isinstance(v, int) and 0 <= v <= 255 for p in points for v in p)
    colors = {tuple(p) for p in points}
    assert [int(k) for k in IMAGE["initialCentroids"]] == list(range(2, 9))
    for k, centroids in IMAGE["initialCentroids"].items():
        chosen = {tuple(c) for c in centroids}
        assert len(chosen) == int(k)
        assert chosen <= colors


@pytest.mark.parametrize("k", range(2, 7))
def test_at01_customers_match_sklearn(k):
    result = customers_run(k)
    scaled = [to_scaled(p, result.scaling) for p in CUSTOMERS["points"]]
    np.testing.assert_allclose(np.mean(scaled, axis=0), 0, atol=1e-12)
    np.testing.assert_allclose(np.std(scaled, axis=0), 1, atol=1e-12)
    assert_matches_sklearn(scaled, result.frames, k)


def test_at03_tie_goes_to_lower_index():
    points, left, right = [[0, 0], [1, 0], [2, 0]], [0, 0], [2, 0]
    for centroids in ([left, right], [right, left]):
        first_assign = run_kmeans(points, centroids, standardize=False).frames[1]
        assert first_assign.labels[1] == 0


def test_at04_empty_cluster_keeps_centroid():
    centroids = [*CUSTOMERS["initialCentroids"]["2"], [10_000, 100_000]]
    frames = run_kmeans(CUSTOMERS["points"], centroids, standardize=True).frames
    assert frames[0].empty_clusters == []
    assert all(f.empty_clusters == [2] for f in frames[1:])
    assert all(f.centroids[2] == frames[0].centroids[2] for f in frames)
    assert frames[-1].status == "converged"


@pytest.mark.parametrize("k", range(2, 7))
def test_at05_inertia_never_increases(k):
    frames = customers_run(k).frames
    assert frames[0].inertia is None
    values = [f.inertia for f in frames[1:]]
    assert all(b <= a + 1e-9 for a, b in zip(values, values[1:]))


@pytest.mark.parametrize("k", range(2, 7))
def test_at29_frame_order_and_status(k):
    frames = customers_run(k).frames
    last = frames[-1]
    assert (last.phase, last.status) == ("assign", "converged")
    assert last.labels == frames[-2].labels
    assert all(f.status == "running" for f in frames[:-1])

    expected = [(0, "start")]
    for i in range(1, last.iteration):
        expected += [(i, "assign"), (i, "move")]
    expected.append((last.iteration, "assign"))
    assert [(f.iteration, f.phase) for f in frames] == expected

    limited = customers_run(k, max_iterations=1).frames
    assert [(f.iteration, f.phase, f.status) for f in limited] == [
        (0, "start", "running"),
        (1, "assign", "running"),
        (1, "move", "limit"),
    ]


def test_at31_centroid_on_customer_in_original_units():
    customer = CUSTOMERS["points"][7]
    result = run_kmeans(
        CUSTOMERS["points"], [customer, CUSTOMERS["points"][0]], standardize=True
    )
    centroid = result.frames[0].centroids[0]
    assert squared_distance(to_scaled(customer, result.scaling), centroid) == 0
    assert to_original(centroid, result.scaling) == pytest.approx(customer)


def test_constant_attribute_has_std_one():
    result = run_kmeans([[1, 0.1], [2, 0.1], [9, 0.1]], [[1, 0.1]], standardize=True)
    assert result.scaling.std[1] == 1


@pytest.mark.parametrize(
    ("points", "centroids", "max_iterations"),
    [
        ([], [[0, 0]], 50),
        ([[0, 0]], [], 50),
        ([[0, 0]], [[0]], 50),
        ([[0, float("nan")]], [[0, 0]], 50),
        ([[0, 0]], [[0, 0]], 0),
    ],
)
def test_invalid_input_is_rejected(points, centroids, max_iterations):
    with pytest.raises(ValueError):
        run_kmeans(points, centroids, standardize=False, max_iterations=max_iterations)


def test_expected_customers_file_is_current():
    saved = json.loads((SHARED / "expected" / "kmeans.json").read_text(encoding="utf-8"))
    assert saved == build_customers()


def test_expected_image_file_is_current():
    saved = json.loads((SHARED / "expected" / "kmeans-image.json").read_text(encoding="utf-8"))
    assert saved == build_image()
