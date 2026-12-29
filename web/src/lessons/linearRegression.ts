/** Lời giảng và 9 bước của bài linear regression, theo phần 10 của SRS. */
import type { LineConfig } from "../algorithms/linearRegression";
import type { Lesson } from "../types";

const apartments: LineConfig = { dataset: "apartments", initialLine: "dataset" };
const hotTea: LineConfig = { dataset: "hot-tea", initialLine: "dataset" };
const ASKED_AREA = 70;
/** Căn rộng nhất, nằm ở rìa nên kéo nó thì đường đổi rõ. */
export const LARGEST_APARTMENT = 15;

export const linearRegressionLesson: Lesson = {
  id: "linear-regression",
  title: "Linear regression",
  question: "Căn hộ 70 m² thì giá khoảng bao nhiêu?",
  domain: "Nhà đất",
  notebookUrl:
    "https://github.com/hoangtai2003/ml-frame-by-frame/blob/main/python/notebooks/linear_regression.ipynb",
  objectives: [
    { text: "Đo một đường thẳng sai bao nhiêu so với dữ liệu", stepId: "do-sai-so" },
    { text: "Dịch đường qua điểm trung bình", stepId: "dich-duong" },
    { text: "Xoay đường tới độ dốc tốt nhất rồi dùng nó để dự đoán", stepId: "xoay-duong" },
    { text: "Thấy một điểm bất thường kéo lệch cả đường", stepId: "tu-thu" },
    { text: "Biết khi nào không nên tin đường thẳng", stepId: "tom-tat" },
  ],
  steps: [
    {
      id: "moi-can-mot-diem",
      role: "mo-dau",
      shortTitle: "Mở đầu",
      title: "Mỗi căn hộ là một điểm",
      body: [
        "Ta có 30 căn hộ đã bán. Với mỗi căn, ta biết hai điều: diện tích và giá.",
        "Trên đồ thị, mỗi căn là một điểm. Căn A rộng 36\u00a0m², giá 2.100 triệu đồng, nên điểm A nằm bên trái và dưới thấp. Căn C rộng 107\u00a0m², giá 5.150 triệu đồng, nên điểm C nằm bên phải và trên cao.",
        "Nhìn chung, căn rộng hơn thì đắt hơn, nhưng không phải lúc nào cũng vậy. Dữ liệu này do dự án tự tạo, không phải giá thật.",
      ],
      scene: {
        type: "homes",
        config: {
          dataset: "apartments",
          homes: [
            { index: 27, name: "A" },
            { index: 11, name: "B" },
            { index: 15, name: "C" },
          ],
        },
        from: 0,
        to: "last",
      },
    },
    {
      id: "doan-gia",
      role: "van-de",
      shortTitle: "Vấn đề",
      title: "Căn 70 m² chưa có trong dữ liệu",
      body: [
        "Bạn muốn bán căn 70\u00a0m². Trong 30 căn đã bán, không căn nào rộng đúng vậy. Ta biết chỗ của nó trên trục ngang, chưa biết điểm cao tới đâu.",
        "Hai căn gần giống nhất cùng 71\u00a0m²: D\u00a0giá 3.550 triệu đồng, E\u00a0giá 4.050 triệu đồng. Nên theo căn nào?",
        "Thay vì theo một hai căn, ta tìm đường thẳng đi giữa cả 30 căn rồi đọc giá trên đó. Cách này gọi là linear regression.",
      ],
      changes: [
        "Hình có căn 70\u00a0m² chưa có giá, cạnh hai căn đã bán D và E.",
        "Đồ thị vẫn là 30 căn ở bước trước, thêm vạch nét đứt ở 70\u00a0m² với dấu hỏi.",
      ],
      scene: {
        type: "asked-home",
        config: {
          dataset: "apartments",
          area: ASKED_AREA,
          neighbors: [
            { index: 3, name: "D" },
            { index: 14, name: "E" },
          ],
        },
        from: 0,
        to: "last",
      },
    },
    {
      id: "do-sai-so",
      role: "ky-thuat",
      shortTitle: "Đo sai số",
      title: "Đo một đường sai bao nhiêu",
      body: [
        "Đây là một đường đặt tạm. Với mỗi căn, sai số là giá thật trừ đi giá trên đường, tức là đoạn thẳng đứng nối điểm với đường.",
        "Máy bình phương từng sai số rồi cộng lại. Trên hình, mỗi bình phương là một ô vuông, nên tổng chính là diện tích của tất cả các ô.",
        "Vì sao phải bình phương? Vì sai số có thể dương hoặc âm, cộng thẳng thì chúng triệt tiêu nhau. Bình phương còn làm cho sai lệch lớn bị tính nặng hơn hẳn sai lệch nhỏ.",
        "Đường tốt nhất là đường có tổng này nhỏ nhất.",
      ],
      changes: [
        "Hình chỉ còn đồ thị, phóng to, có thêm một đường thẳng và sai số của từng căn.",
        "Tổng bình phương sai số đang rất lớn: 91.106.900.",
      ],
      scene: { type: "line", config: { ...apartments, showSquares: true }, from: 0, to: 0 },
    },
    {
      id: "doan-huong",
      role: "du-doan",
      shortTitle: "Dự đoán",
      title: "Máy sẽ dịch đường này đi đâu?",
      body: [
        "Đường thẳng có hai thứ để chỉnh: độ cao và độ dốc. Máy chỉnh độ cao trước.",
        "Máy giữ nguyên độ dốc và dịch cả đường tới chỗ có tổng bình phương sai số nhỏ nhất. Hãy đoán hướng dịch.",
      ],
      changes: ["Các ô vuông đã ẩn đi cho dễ nhìn."],
      scene: { type: "line", config: apartments, from: 0, to: 0 },
      prediction: {
        question: "Đường sẽ dịch theo hướng nào?",
        options: [
          {
            id: "len",
            label: "Dịch lên",
            explanation:
              "Cả 30 căn đều nằm phía trên đường, nên đường đang đoán giá quá thấp. Dịch lên thì sai số nhỏ lại.",
          },
          {
            id: "xuong",
            label: "Dịch xuống",
            explanation:
              "Cả 30 căn đều nằm phía trên đường. Dịch xuống thì mọi sai số đều dài thêm, nên máy dịch lên.",
          },
          {
            id: "giu-nguyen",
            label: "Giữ nguyên",
            explanation:
              "Cả 30 căn đều nằm phía trên đường, nên đường này chưa tốt. Dịch lên thì sai số nhỏ lại.",
          },
        ],
        correctId: "len",
      },
    },
    {
      id: "dich-duong",
      role: "ky-thuat",
      shortTitle: "Dịch đường",
      title: "Dịch đường qua điểm trung bình",
      body: [
        "Dấu cộng là điểm trung bình: diện tích trung bình và giá trung bình của 30 căn. Máy dịch đường lên cho tới khi đi qua đúng điểm này.",
        "Đó là chỗ tốt nhất khi chưa đổi độ dốc. Ở đó, sai số phía trên và phía dưới đường cân bằng nhau: cộng tất cả lại thì bằng 0.",
      ],
      changes: [
        "Đường đi lên, độ dốc vẫn là 20,0.",
        "Tổng bình phương sai số giảm từ 91.106.900 xuống 9.926.150.",
      ],
      scene: { type: "line", config: apartments, from: 0, to: 1 },
    },
    {
      id: "xoay-duong",
      role: "hieu-ra",
      shortTitle: "Xoay đường",
      title: "Xoay tới độ dốc tốt nhất",
      body: [
        "Đường vẫn còn thoải quá: căn nhỏ bị đoán cao, căn lớn bị đoán thấp. Máy xoay đường quanh điểm trung bình tới độ dốc có tổng nhỏ nhất. Độ dốc này tính được ngay bằng một công thức, không phải dò từng chút.",
        "Độ dốc 44,4 nghĩa là rộng thêm 1 m² thì giá tăng khoảng 44,4 triệu đồng.",
        "Giờ trả lời được câu hỏi: từ 70 m² đi lên đường rồi nhìn sang trục giá, ta đọc được khoảng 3.557 triệu đồng. Đây là ước tính. Giá thật có thể lệch vài trăm triệu, như các điểm vẫn nằm lệch khỏi đường.",
      ],
      changes: [
        "Độ dốc tăng từ 20,0 lên 44,4.",
        "Tổng bình phương sai số còn 3.076.470, không đường thẳng nào nhỏ hơn được.",
      ],
      scene: { type: "line", config: { ...apartments, predictAt: ASKED_AREA }, from: 1, to: 2 },
    },
    {
      id: "tu-thu",
      role: "tu-thu",
      shortTitle: "Tự thử",
      title: "Kéo đường, rồi kéo một căn hộ",
      body: [
        "Kéo lên hoặc xuống hai đầu của đường, hoặc căn hộ hình thoi, rồi thả ra. Máy tính lại ngay. Nếu dùng bàn phím, chọn bằng Tab, dời bằng phím mũi tên lên xuống rồi nhấn Enter.",
        "Thử đặt đường ban đầu ở chỗ khác hẳn. Đường cuối có đổi không?",
        "Thử kéo căn hình thoi xuống thật thấp. Chỉ một căn đổi giá, đường cuối thay đổi thế nào? Bật ô vuông để thấy vì sao.",
      ],
      changes: ["Bạn dời được đường ban đầu và căn hộ rộng nhất."],
      scene: {
        type: "line",
        config: {
          ...apartments,
          controls: { dragLine: true, dragPoint: LARGEST_APARTMENT, toggleSquares: true },
        } satisfies LineConfig,
        from: 0,
        to: "last",
      },
      tryIt: { rounds: false },
    },
    {
      id: "tra-nong",
      role: "bai-toan-khac",
      shortTitle: "Trà nóng",
      title: "Trời càng nóng, quán bán càng ít trà nóng",
      body: [
        "Một quán nước ghi lại 30 ngày: nhiệt độ ngoài trời và số cốc trà nóng bán được. Dữ liệu này cũng do dự án tự tạo.",
        "Thuật toán không đổi gì: vẫn dịch qua điểm trung bình rồi xoay. Lần này đường xoay xuống, nên độ dốc là số âm.",
        "Độ dốc -3,6 nghĩa là nóng thêm 1 °C thì quán bán ít đi khoảng 3,6 cốc.",
      ],
      changes: ["Mỗi điểm giờ là một ngày bán hàng, không phải căn hộ."],
      scene: { type: "line", config: hotTea, from: 0, to: "last" },
    },
    {
      id: "tom-tat",
      role: "tom-tat",
      shortTitle: "Tóm tắt",
      title: "Khi nào tin được đường thẳng",
      body: [
        "Linear regression tìm đường có tổng bình phương sai số nhỏ nhất: dịch qua điểm trung bình rồi xoay. Khác với K-means, bắt đầu từ đường nào thì kết quả cũng như nhau.",
        "Giới hạn 1: đừng đoán quá xa vùng dữ liệu. Quán chỉ có số liệu từ 12 đến 34 °C. Kéo đường tới 45 °C thì nó đoán -9 cốc, một con số vô lý.",
        "Giới hạn 2: một điểm bất thường có thể kéo lệch cả đường, vì sai lệch lớn bị bình phương lên. Bạn đã thấy điều này khi kéo căn hộ rộng nhất.",
        "Giới hạn 3: nếu quan hệ thật là đường cong thì đường thẳng mô tả sai, dù vẫn tính ra được.",
        "Đường thẳng chỉ cho thấy hai đại lượng thay đổi cùng nhau. Nó chưa chứng minh cái này gây ra cái kia.",
      ],
      changes: ["Trục ngang kéo dài tới quá 45 °C, xa hơn mọi ngày đã ghi."],
      scene: {
        type: "line",
        config: { ...hotTea, predictAt: 45, xMax: 46 },
        from: "last",
        to: "last",
      },
    },
  ],
};
