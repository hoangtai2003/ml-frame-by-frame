---
name: lam-bai
description: Điều phối 5 agent thuat-toan, ve-hinh, loi-giang, giao-dien, kiem-tra của ML Frame by Frame. Dùng khi thêm bài học mới, hoặc khi sửa thuật toán, cảnh vẽ, lời giảng hay giao diện của trang.
argument-hint: "[tên bài mới, hoặc việc cần sửa]"
---

Việc cần làm: $ARGUMENTS

Phiên chính là người điều phối: chuẩn bị yêu cầu, giao việc, kiểm ranh giới và báo cho người dùng. Phiên
chính không tự viết phần việc của agent. Dự án yêu cầu dùng các agent này, nên không cần hỏi lại.

## Agent nào giữ phần nào

| Agent | Được ghi |
|---|---|
| `thuat-toan` | `python/`, `shared/`, `web/src/algorithms/` |
| `ve-hinh` | `web/src/scenes/` |
| `loi-giang` | `web/src/lessons/` |
| `giao-dien` | `web/src/` phần `components/`, `pages/`, `styles/`, `engine/`, `App.tsx`, `main.tsx`; `web/index.html`, `web/public/` |
| `kiem-tra` | `web/e2e/` |
| Phiên chính | phần còn lại: `web/src/types.ts`, `README.md`, file cấu hình, `.hop-dong/` |

`web/src/types.ts` là quy ước chung của mọi phần. Chỉ sửa khi người dùng đồng ý.

## Sửa một phần đã có

Giao cho đúng agent giữ phần đó, rồi cho `kiem-tra` kiểm lại. Nếu việc chạm nhiều phần, làm theo thứ tự
của bài mới và bỏ qua phần không liên quan. Đổi dữ liệu hoặc thuật toán thì luôn phải cho `loi-giang`
xem lại số liệu. Không cần file hợp đồng khi yêu cầu ghi gọn được trong lời giao việc.

## Thêm một bài mới

### 1. Chuẩn bị

- Chạy `git status`. Nếu còn thay đổi chưa commit, hỏi người dùng muốn commit trước không, vì bước kiểm
  ranh giới cần bắt đầu từ trạng thái sạch. Nếu `git` không có trong PATH, dùng
  `& "$env:LOCALAPPDATA\Programs\Git\cmd\git.exe"`.
- Đọc SRS bằng công cụ Claude Docs: https://claude.ai/artifact/Lp6SthVr28ysGgagJgb8Pe
- Mỗi bài phải có đặc tả riêng trong SRS như phần 3 và phần 10. Chưa có thì dừng ở đây và soạn đặc tả
  cùng người dùng. Không giao việc khi chưa có đặc tả.

### 2. Viết hợp đồng

Tạo `.hop-dong/<mã-bài>.md`. Agent không thấy cuộc trò chuyện và không đọc SRS, nên file này phải đủ để
làm việc:

- số `rev` của SRS lúc đọc;
- nguyên văn đặc tả của bài, gồm mọi mã yêu cầu và mã AT;
- các yêu cầu chung có liên quan ở phần 2, 5 và 9;
- kiểu `Config` và `Frame` của bài, thứ tự khung, đơn vị của từng giá trị;
- mã bài, vị trí trong danh sách, tên file sẽ tạo;
- bảng các bước: mã bước, khung bắt đầu, khung kết thúc, cấu hình cảnh;
- mỗi mã yêu cầu thuộc agent nào.

SRS là bản gốc. Nếu phát hiện SRS thiếu hoặc mâu thuẫn, hỏi người dùng rồi sửa SRS trước, sau đó mới sửa
hợp đồng.

### 3. Giao việc lần lượt

`thuat-toan` → `ve-hinh` → `loi-giang` → `kiem-tra`

Chạy từng agent một, vì phần sau cần phần trước đã đạt kiểm thử. Chỉ gọi `giao-dien` khi SRS yêu cầu đổi
phần dùng chung; theo NFR-12, thêm bài thì không đổi `engine/`, `components/`, `pages/`.

Lời giao việc nêu: đường dẫn hợp đồng, mã yêu cầu agent phải làm, và thông tin cần từ báo cáo trước.

Sau mỗi agent:

1. Xem `git diff --name-only` và `git ls-files --others --exclude-standard`. File nằm ngoài phần của
   agent là lỗi, phải xử lý trước khi đi tiếp.
2. Đọc báo cáo. Việc chưa xong hoặc cần agent khác làm thì xử lý ngay.
3. `git add` các file của agent đó, để lần sau `git diff` chỉ hiện thay đổi của agent kế tiếp. Không
   commit khi người dùng chưa yêu cầu.

### 4. Sửa lỗi

Gửi từng lỗi mà `kiem-tra` tìm thấy cho đúng agent giữ phần đó, kèm cách tái hiện. Sửa xong thì cho
`kiem-tra` kiểm lại. Sau hai lượt mà vẫn còn lỗi thì dừng và hỏi người dùng.

### 5. Kết thúc

Khi `kiem-tra` kết luận đạt: cập nhật `README.md`, xóa file hợp đồng, rồi báo cho người dùng kết quả kiểm
thử, các mã chưa kiểm được, và nhắc rằng cần một người biết ML đọc lại lời giảng trước khi công bố.
