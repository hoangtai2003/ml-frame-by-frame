# ML Frame by Frame

Trang web tiếng Việt dạy machine learning bằng cách cho xem thuật toán chạy từng khung.

**Hiện có:** thuật toán K-means bằng Python và TypeScript, dữ liệu mẫu, kiểm thử,
notebook và trang web với bài K-means đủ 9 bước.

## Cấu trúc

| Thư mục | Nội dung |
|---|---|
| `shared/data/` | 60 khách tự tạo và ảnh 64 × 64 tự vẽ, kèm tâm ban đầu, đơn vị gốc |
| `shared/expected/` | Kết quả của bản Python, dùng để kiểm bản TypeScript |
| `python/` | Thuật toán gốc, script tạo dữ liệu, notebook, kiểm thử với scikit-learn |
| `web/` | Trang web: bản TypeScript của thuật toán, bộ phát khung, cảnh và kiểm thử |

## Xem trang

Từ thư mục `web/`:

```powershell
npm install
npm run dev
```

## Chạy kiểm thử

Python (PowerShell, từ thư mục `python/`):

```powershell
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
.\.venv\Scripts\python.exe -m pytest
```

TypeScript (từ thư mục `web/`):

```powershell
npm install
npm test
npm run typecheck
npm run e2e
```

`npm run e2e` mở trang bằng Chrome và Edge đã cài trên máy. Lệnh này dùng lại máy chủ dev ở cổng
5173 nếu đang chạy, nếu không thì tự bật.

## Khi sửa thuật toán

1. Sửa `python/algorithms/kmeans.py` và chạy `pytest`. Hai kiểm thử `test_expected_*`
   sẽ báo lỗi nếu kết quả đã thay đổi.
2. Nếu thay đổi là chủ ý, xuất lại kết quả từ thư mục `python/`:
   `.\.venv\Scripts\python.exe -m scripts.export_expected`
3. Sửa `web/src/algorithms/kmeans.ts` cho tới khi `npm test` đạt.

Hai bản phải cộng số theo cùng thứ tự. Vì vậy bản Python không dùng `sum()`, vốn tự bù
sai số làm tròn từ Python 3.12.
