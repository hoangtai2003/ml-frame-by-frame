# ML Frame by Frame

Trang web tiếng Việt dạy machine learning bằng cách cho xem thuật toán chạy từng khung.

**Hiện có:** hai bài, linear regression và K-means, mỗi bài 9 bước. Mỗi thuật toán có bản Python,
bản TypeScript, dữ liệu mẫu, kiểm thử và notebook.

## Cấu trúc

| Thư mục | Nội dung |
|---|---|
| `shared/data/` | Dữ liệu tự tạo, đơn vị gốc: 30 căn hộ, 30 ngày bán trà nóng, 60 khách, ảnh 64 × 64 |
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

1. Sửa file trong `python/algorithms/` và chạy `pytest`. Các kiểm thử `test_expected_*` sẽ báo lỗi
   nếu kết quả đã thay đổi.
2. Nếu thay đổi là chủ ý, xuất lại kết quả từ thư mục `python/`:
   `.\.venv\Scripts\python.exe -m scripts.export_expected`
3. Sửa file cùng tên trong `web/src/algorithms/` cho tới khi `npm test` đạt.

Hai bản phải cộng số theo cùng thứ tự. Vì vậy bản Python không dùng `sum()`, vốn tự bù
sai số làm tròn từ Python 3.12.
