/** Lời giảng và 9 bước của bài K-means, theo phần 3 của SRS. */
import type { KMeansConfig } from "../algorithms/kmeans";
import type { Lesson } from "../types";

const customers: KMeansConfig = {
  dataset: "customers",
  k: 3,
  initialCentroids: "dataset",
  standardize: true,
};
const askedCustomer: KMeansConfig = { ...customers, highlight: 19 };

/** Hai cách khoanh tay ở bước Vấn đề. Đám phía trên được khoanh như nhau trong cả hai cách. */
const upperLoop = { center: [6.8, 645], radius: [8.2, 340], tilt: -6 };
const handDrawn = {
  dataset: "customers",
  ways: [
    {
      name: "Cách 1: hai nhóm",
      loops: [upperLoop, { center: [24.5, 165], radius: [17.6, 147], tilt: 10 }],
    },
    {
      name: "Cách 2: ba nhóm",
      loops: [
        upperLoop,
        { center: [15.9, 195], radius: [8.7, 162], tilt: 8 },
        { center: [32.7, 111], radius: [9.4, 114], tilt: -6 },
      ],
    },
  ],
};

/** Tâm ban đầu đặt không khéo: hai tâm cùng nằm trong nhóm mua ít mà chi nhiều. */
export const poorStart = [
  [9, 785],
  [14, 240],
  [5, 590],
];

export const kmeansLesson: Lesson = {
  id: "k-means",
  title: "K-means",
  question: "Khách hàng của cửa hàng chia thành những nhóm nào?",
  domain: "Bán lẻ",
  notebookUrl:
    "https://github.com/hoangtai2003/ml-frame-by-frame/blob/main/python/notebooks/kmeans.ipynb",
  objectives: [
    { text: "Đọc dữ liệu khách hàng như các điểm trên hình", stepId: "moi-khach-mot-diem" },
    { text: "Gán mỗi điểm vào tâm gần nhất", stepId: "gan-nhom" },
    { text: "Dời tâm về trung bình của nhóm", stepId: "doi-tam" },
    { text: "Biết khi nào thuật toán dừng", stepId: "lap-lai" },
    { text: "Nêu hai giới hạn của K-means", stepId: "tom-tat" },
  ],
  steps: [
    {
      id: "moi-khach-mot-diem",
      role: "mo-dau",
      shortTitle: "Mở đầu",
      title: "Mỗi khách là một điểm",
      body: [
        "Một cửa hàng có 60 khách. Với mỗi khách, cửa hàng biết hai điều: số lần mua trong 12 tháng và số tiền trung bình mỗi lần.",
        "Trên đồ thị, mỗi khách là một điểm. Khách A chỉ mua 4 lần nhưng mỗi lần chi tới 720 nghìn đồng, nên điểm A nằm bên trái và trên cao. Khách C ngược lại: mua 31 lần, mỗi lần chỉ 65 nghìn đồng, nên điểm C nằm bên phải và dưới thấp.",
        "Dữ liệu này do dự án tự tạo, không phải khách thật.",
      ],
      scene: {
        type: "shop",
        config: {
          dataset: "customers",
          people: [
            { index: 34, name: "A" },
            { index: 21, name: "B" },
            { index: 6, name: "C" },
          ],
        },
        from: 0,
        to: "last",
      },
    },
    {
      id: "chia-bang-mat",
      role: "van-de",
      shortTitle: "Vấn đề",
      title: "Chia bằng mắt thì mỗi người một kiểu",
      body: [
        "Chủ cửa hàng phân vân giữa hai cách chia nhóm khách để chăm sóc cho hợp.",
        "Phía trên, hai cách giống nhau. Phía dưới, cách 1 gộp làm một nhóm, cách 2 tách làm hai.",
        "Nhìn bằng mắt, cách nào cũng có lý. Cần một quy tắc rõ ràng để máy làm được, ai làm lại cũng theo đúng từng bước. K-means là quy tắc như vậy, còn số nhóm do ta chọn.",
      ],
      changes: [
        "Vẫn là 60 khách ở bước trước, giờ vẽ trên cả hai đồ thị.",
        "Mỗi đồ thị được khoanh tay theo một cách.",
      ],
      scene: { type: "owner", config: handDrawn, from: 0, to: "last" },
    },
    {
      id: "doan-nhom",
      role: "du-doan",
      shortTitle: "Dự đoán",
      title: "Khách này sẽ vào nhóm nào?",
      body: [
        "Ta chọn trước số nhóm, gọi là K. Ở đây K\u00a0=\u00a03, nên có ba tâm cụm. Tâm cụm là điểm đại diện cho một nhóm.",
        "Quy tắc đầu tiên: mỗi khách vào nhóm của tâm gần mình nhất. Hãy đoán cho khách có vòng nét đứt.",
      ],
      changes: [
        "Trở lại một đồ thị, vẫn là 60 khách, không còn vòng khoanh tay.",
        "Có thêm ba tâm cụm, đánh số từ 1 đến 3.",
      ],
      scene: { type: "scatter", config: askedCustomer, from: 0, to: 0 },
      prediction: {
        question: "Khách có vòng nét đứt sẽ vào nhóm của tâm nào?",
        options: [
          {
            id: "1",
            label: "Tâm 1",
            explanation:
              "Tâm 1 cũng ở gần và có nhiều khách quanh nó, nhưng quy tắc chỉ xét khoảng cách. Tâm 3 gần khách này hơn.",
          },
          {
            id: "2",
            label: "Tâm 2",
            explanation: "Tâm 2 xa khách này nhất trong ba tâm. Tâm gần nhất là tâm 3.",
          },
          {
            id: "3",
            label: "Tâm 3",
            explanation: "Trong ba tâm, tâm 3 gần khách này nhất, nên khách vào nhóm 3.",
          },
        ],
        correctId: "3",
      },
    },
    {
      id: "gan-nhom",
      role: "ky-thuat",
      shortTitle: "Gán nhóm",
      title: "Gán vào tâm gần nhất",
      body: [
        "Máy đo khoảng cách từ từng khách tới cả ba tâm, rồi xếp khách vào nhóm của tâm gần nhất. Nếu hai tâm cách đều thì lấy tâm có số nhỏ hơn.",
        "Số lần mua và số tiền khác đơn vị nên không so thẳng được. Trước khi đo, máy đưa cả hai về cùng một thang, gọi là chuẩn hóa. Hình cũng vẽ theo thang đó, nên điểm bạn thấy gần hơn đúng là điểm máy tính ra gần hơn.",
        "Lúc này nhóm 2 có tới 44 khách, vì tâm 1 và tâm 3 đều nằm ở góc dưới bên phải.",
      ],
      changes: [
        "Mỗi khách mang màu và hình của nhóm mình.",
        "Tổng bình phương khoảng cách có giá trị đầu tiên: 120,0.",
      ],
      scene: { type: "scatter", config: askedCustomer, from: 0, to: 1 },
    },
    {
      id: "doi-tam",
      role: "ky-thuat",
      shortTitle: "Dời tâm",
      title: "Dời tâm về trung bình",
      body: [
        "Mỗi tâm chuyển tới vị trí trung bình của các khách trong nhóm mình. Ở bước này chưa có khách nào đổi nhóm.",
        "Tổng bình phương khoảng cách cho biết khách nằm gần tâm của mình tới đâu. Số này càng nhỏ thì các nhóm càng gọn.",
      ],
      changes: [
        "Ba tâm về giữa nhóm của mình.",
        "Tổng bình phương khoảng cách giảm từ 120,0 xuống 53,7.",
      ],
      scene: { type: "scatter", config: customers, from: 1, to: 2 },
    },
    {
      id: "lap-lai",
      role: "hieu-ra",
      shortTitle: "Lặp lại",
      title: "Lặp tới khi không ai đổi nhóm",
      body: [
        "Tâm đã dời nên có khách giờ gần một tâm khác hơn. Máy gán lại, rồi lại dời tâm.",
        "Cả thuật toán chỉ có hai việc lặp đi lặp lại: gán nhóm và dời tâm.",
        "Ở vòng 6, gán xong mà không khách nào đổi nhóm, nên máy dừng.",
      ],
      changes: [
        "Ba nhóm cuối cùng có 18, 26 và 16 khách.",
        "Tổng bình phương khoảng cách giảm tiếp, còn 12,5.",
      ],
      scene: { type: "scatter", config: customers, from: 2, to: "last" },
    },
    {
      id: "tu-thu",
      role: "tu-thu",
      shortTitle: "Tự thử",
      title: "Đổi K và tâm ban đầu",
      body: [
        "Đổi số nhóm K, hoặc kéo một tâm tới chỗ khác rồi thả ra. Máy tính lại ngay. Nếu dùng bàn phím, chọn một tâm bằng Tab, dời bằng phím mũi tên rồi nhấn Enter.",
        "Thử kéo tâm 1 và tâm 3 lên đám khách phía trên. Kết quả cuối có còn như cũ không?",
        "Thử tăng K lên 6. Tổng nhỏ đi, nhưng sáu nhóm có giúp cửa hàng hơn ba nhóm không?",
      ],
      changes: ["Bạn dời được tâm và đổi được K."],
      scene: {
        type: "scatter",
        config: { ...customers, controls: { k: { min: 2, max: 6 }, dragCentroids: true } },
        from: 0,
        to: "last",
      },
      tryIt: { rounds: true },
    },
    {
      id: "rut-mau-anh",
      role: "bai-toan-khac",
      shortTitle: "Rút màu",
      title: "Rút ảnh nhiều màu còn vài màu",
      body: [
        "Mỗi điểm ảnh có ba số: đỏ, lục, lam. Vậy điểm ảnh cũng là một điểm dữ liệu như khách hàng, chỉ khác là có ba số thay vì hai.",
        "K-means gom các màu gần giống nhau thành K nhóm, rồi tô mỗi điểm ảnh bằng màu ở tâm của nhóm. Đổi K để xem ảnh cần bao nhiêu màu thì còn nhận ra được.",
        "Ba số đều nằm trong khoảng từ 0 đến 255, nên lần này không cần chuẩn hóa.",
      ],
      changes: ["Điểm dữ liệu giờ là màu của điểm ảnh, không phải khách hàng."],
      scene: {
        type: "pixel",
        config: {
          dataset: "sample-image",
          k: 4,
          initialCentroids: "dataset",
          standardize: false,
          controls: { k: { min: 2, max: 8 } },
        } satisfies KMeansConfig,
        from: 0,
        to: "last",
      },
      tryIt: { rounds: false },
    },
    {
      id: "tom-tat",
      role: "tom-tat",
      shortTitle: "Tóm tắt",
      title: "Khi nào hợp, khi nào chia sai",
      body: [
        "Giới hạn 1: kết quả phụ thuộc tâm ban đầu. Hình này vẫn là 60 khách và K\u00a0=\u00a03, chỉ khác chỗ đặt tâm lúc đầu. Đám khách phía trên bị tách đôi, hai đám phía dưới bị gộp lại. Máy vẫn dừng bình thường, nhưng tổng là 23,1 thay vì 12,5. Vì vậy người ta thường chạy nhiều lần rồi giữ lần có tổng nhỏ nhất.",
        "Giới hạn 2: K-means không tự biết K nào là đúng. Tăng K thì tổng thường giảm, nên tổng nhỏ hơn chưa chắc là cách chia có ích hơn. Bạn phải chọn K theo mục đích.",
        "K-means hợp khi các nhóm gọn, tròn và cỡ gần bằng nhau. Nó dễ chia sai khi nhóm dài, cong, cỡ chênh lệch nhiều, hoặc có vài điểm nằm rất xa phần còn lại.",
      ],
      changes: ["Trở lại dữ liệu khách hàng, với tâm ban đầu đặt không khéo."],
      scene: {
        type: "scatter",
        config: { ...customers, initialCentroids: poorStart },
        from: "last",
        to: "last",
      },
    },
  ],
};
