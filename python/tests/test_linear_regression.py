"""Kiểm thử linear regression bản Python: AT-38, AT-40, AT-41 và các đặc điểm của dữ liệu."""

import json

import numpy as np
import pytest
from sklearn.linear_model import LinearRegression

from algorithms.linear_regression import Line, run_linear_regression
from scripts.export_expected import SHARED, build_linear_regression, load

TOLERANCE = 1e-6
DATASETS = {name: load(f"{name}.json") for name in ("apartments", "hot-tea")}
APARTMENTS = DATASETS["apartments"]["points"]


def run(name: str):
    data = DATASETS[name]
    return run_linear_regression(data["points"], Line(**data["initialLine"]))


@pytest.mark.parametrize("name", DATASETS)
def test_at38_matches_sklearn(name):
    x, y = np.array(DATASETS[name]["points"], dtype=float).T
    model = LinearRegression().fit(x[:, None], y)
    last = run(name)[-1]
    assert last.line.slope == pytest.approx(model.coef_[0], rel=0, abs=TOLERANCE)
    assert last.line.intercept == pytest.approx(model.intercept_, rel=0, abs=TOLERANCE)


@pytest.mark.parametrize("name", DATASETS)
def test_at40_error_never_increases_and_start_does_not_matter(name):
    points = DATASETS[name]["points"]
    wanted = run(name)[-1].line
    starts = [Line(20, 500), Line(-60, 9000), Line(0, 0), Line(500, -3000), wanted]
    for start in starts:
        frames = run_linear_regression(points, start)
        assert [f.phase for f in frames] == ["start", "shift", "rotate"]
        for before, after in zip(frames, frames[1:]):
            assert after.sse <= before.sse * (1 + 1e-9)
        assert frames[-1].line.slope == pytest.approx(wanted.slope, rel=0, abs=TOLERANCE)
        assert frames[-1].line.intercept == pytest.approx(wanted.intercept, rel=0, abs=TOLERANCE)


def test_shift_keeps_slope_and_both_moves_pass_through_mean():
    x, y = np.array(APARTMENTS, dtype=float).T
    start, shift, rotate = run("apartments")
    assert shift.line.slope == start.line.slope
    for frame in (shift, rotate):
        assert frame.line.at(x.mean()) == pytest.approx(y.mean())
        assert np.mean(frame.residuals) == pytest.approx(0, abs=1e-9)


def test_at41_same_x_keeps_slope():
    # 0,1 + 0,1 + 0,1 rồi chia 3 không ra đúng 0,1, nên dễ chia nhầm cho một số gần 0.
    frames = run_linear_regression([[0.1, 1], [0.1, 2], [0.1, 6]], Line(2, 0))
    assert all(f.same_x for f in frames)
    assert frames[2].line == frames[1].line
    assert frames[2].line.slope == 2
    assert frames[2].line.at(0.1) == pytest.approx(3)


@pytest.mark.parametrize(
    ("points", "line"),
    [
        ([], Line(0, 0)),
        ([[1, 2]], Line(0, 0)),
        ([[1, 2], [3]], Line(0, 0)),
        ([[1, 2], [3, float("nan")]], Line(0, 0)),
        ([[1, 2], [3, 4]], Line(float("inf"), 0)),
    ],
)
def test_at41_invalid_input_is_rejected(points, line):
    with pytest.raises(ValueError):
        run_linear_regression(points, line)


def test_apartments_support_the_lesson():
    areas = [area for area, _ in APARTMENTS]
    assert len(APARTMENTS) == 30
    assert all(35 <= area <= 110 and price > 0 for area, price in APARTMENTS)
    assert 70 not in areas
    assert areas.count(max(areas)) == 1  # căn được đánh dấu để kéo

    start, shift, rotate = run("apartments")
    assert all(residual > 0 for residual in start.residuals)
    assert shift.line.intercept > start.line.intercept

    marked = areas.index(max(areas))
    pulled = [[a, 1000 if i == marked else p] for i, (a, p) in enumerate(APARTMENTS)]
    slope = run_linear_regression(pulled, start.line)[-1].line.slope
    assert slope <= 0.85 * rotate.line.slope


def test_hot_tea_supports_the_lesson():
    points = DATASETS["hot-tea"]["points"]
    assert len(points) == 30
    assert all(12 <= temperature <= 34 and cups > 0 for temperature, cups in points)
    start, _, rotate = run("hot-tea")
    assert start.line.slope == 0
    assert rotate.line.slope < 0
    assert rotate.line.at(45) < 0


def test_expected_file_is_current():
    path = SHARED / "expected" / "linear-regression.json"
    assert json.loads(path.read_text(encoding="utf-8")) == build_linear_regression()
