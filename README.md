# Bể Thủy Sinh

Game bể cá thủy sinh chơi trên trình duyệt, một người, không server. Save lưu trong IndexedDB.

```
npm install
npm run dev      # chạy game: http://localhost:5173
npm test         # unit test cho mô phỏng
npm run build    # bản build tĩnh vào dist/
```

## Cấu trúc
- `src/sim/` — mô phỏng TypeScript thuần (không React): `rules.ts` (mọi hằng số), `species.ts`, `state.ts`, `sim.ts` (step/advanceTo/hành động), `save.ts` (xuất/nhập JSON có `version`).
  Thêm: `feeding.ts` (rắc hạt / cá đớp hạt / hạt chạm đáy / cá đáy mổ thức ăn thừa), `starter.ts` (game mới có sẵn cá).
- `src/storage.ts` — IndexedDB.
- `src/scene/` — cảnh PixiJS: `looks.ts` (thiết kế 22 loài, vẽ thủ tục), `paint.ts` (bộ vẽ canvas → texture),
  `FishActor.ts` (MeshRope uốn thân, vây, mang, miệng), `Aquarium.ts` (hành vi, hạt thức ăn, cây, bong bóng, tia nắng).
- `src/App.tsx`, `src/ui/` — giao diện React tối giản đè lên cảnh.

## Thời gian
Lưu `lastTick`. Khi mở: bù thời gian vắng mặt theo bước 1 phút (tối đa 72 giờ, phần dư bỏ qua). Khi đang mở: mỗi 10 giây tiến theo thời gian thực.

## Cho ăn
Bật nút cho ăn rồi bấm lên nước: mỗi lần bấm dùng 1 lần trong hộp, rắc 2 hạt/con (tối thiểu 4), tổng bằng đúng một lần `feed()`.
Cá chỉ tăng no khi đớp được hạt; hạt chạm đáy thành thức ăn thừa. Cá đáy (Trạng Nguyên, Rồng Biển Nhỏ, Chuồn Gurnard, Mực Nang) mổ thức ăn thừa.

## Tiền, đẻ con, mở khóa (`src/sim/breeding.ts`, `feeding.ts`)
- Cho ăn ra tiền: 1 xu cho mỗi 30 điểm no cá thật sự ăn được (cả hạt cá đáy mổ), phần lẻ được cộng dồn.
- Đẻ con: mỗi cặp 2 con trưởng thành cùng loài, no ≥ 50, nước sạch ≥ 70, bể còn chỗ → trung bình 1,5 giờ đẻ 1 cá con
  (tính cả lúc tắt máy, ngẫu nhiên theo `rngSeed` nên catch-up luôn ra cùng kết quả).
- Hạng cá con: Thường / Thuần chủng / Xịn, bán ×1 / ×2 / ×5. Tỉ lệ theo hạng tốt nhất của bố mẹ:
  Thường 85/12/3 %, Thuần chủng 60/32/8 %, Xịn 40/40/20 %.
- Bỏ cấp: 5 loài mở sẵn, các loài khác trả xu một lần để mở khóa (150 → 2000 xu).
- Save lên version 2; save v1 tự chuyển (bỏ `level`, mở sẵn các loài đang có trong bể).

## Bán cá con, đột biến màu
- Thời gian lớn đã giảm 8 lần (3–12 giờ), cá bán được ở mọi giai đoạn: cá bột 30%, cá con 60%, trưởng thành 100% giá.
- Đột biến (`src/sim/breeding.ts`): cá con mới đẻ có 1% ra Bạch tạng / Vàng kim / Đen huyền / Lam ngọc, bán ×8.
  Bố hoặc mẹ đột biến → con 25% thừa hưởng; cả hai cùng màu → 50%. Cặp đột biến được ưu tiên ghép trước.

## Ốc, rêu hại, rêu trang trí (`src/sim/algae.ts`)
- Rêu hại mọc 0,5%/giờ, nước bẩn (< 70) thêm tới 4%/giờ; trên 60% thì cá lớn chậm còn 75%.
  Chà kính −40% (hồi 30 phút), thay nước −10%.
- Ốc Táo Vàng, Ốc Nerite Ngựa Vằn, Ốc Sừng (0,5 chỗ): bò khắp cát và kính, gặm rêu (1,5 / 3 / 2 %/giờ, ăn rêu cũng no),
  đói thì nhặt hạt thức ăn thừa. Tôm cũng gặm rêu chút ít.
- Rêu Java (40 xu) và Rêu Minifiss (60 xu): tối đa 6 khóm (3 trên đá, 3 trên cát), lớn khi nước sạch, lớn đầy thì lọc nước nhẹ
  và bấm vào để tỉa (+12 / +20 xu, rêu còn 40%).
- Cá quay đầu bằng thân 3D: đầu ngoặt về phía người xem trước, từng đốt thân xoay theo (uốn hình chữ C), phần đã quay hiện mặt bên kia; quẫy đuôi cũng là xoay ngang thật (`src/scene/FishActor.ts`).
- Save lên version 3 (tự chuyển từ v1/v2).

## Tôm, trai ngọc, cá nóc, cá ngựa
- Tôm Anh Đào, Tôm Ong Pha Lê: cá đáy, ăn thức ăn thừa, 0.5 chỗ mỗi con.
- Trai Ngọc (`src/sim/pearls.ts`): không đói, mỗi con trưởng thành lọc +0.3 độ sạch/giờ. Nước sạch ≥ 70 thì 6 giờ kết 1 viên ngọc;
  bấm vào trai (hoặc nút "Thu ngọc" ở bảng Bán) để thu: Thường 40 / Đẹp 120 / Hoàn hảo 400 xu, trai hạng cao dễ ra ngọc đẹp.
- Cá nóc (Lùn, Valentini, Chấm Sao): bấm vào thì phồng lên vài giây.
- Cá ngựa (Vàng, Gai): bơi thẳng đứng, đuôi cuộn về phía bụng, vây lưng quạt nhanh.
- Khi chạy `npm run dev`, bảng ⚙ có nút "+500 xu (dev)" (không có trong bản build).

## Quy ước tự chọn (spec chưa nói rõ)
- 20 loài mới: chỉ số (giá, thời gian lớn, cỡ, sức chứa, giá mở khóa) do mình đặt. Sửa trong `src/sim/species.ts`.
- Mỗi lần cho ăn: +60 no cho mỗi con (tối đa 100); phần không ăn hết chìm xuống đáy.
- Độ sạch giảm 0.1 + 0.08×điểm sức chứa + 20×phần thức ăn thừa mỗi giờ; thức ăn thừa phân hủy 0.5 phần/giờ (một phần tan hết trong ~2 giờ, tổng cộng trừ ~20 độ sạch). Hạt dưới đáy mờ dần rồi biến mất theo đó.
- Hút sỏi miễn phí, dọn hết thức ăn thừa, hồi 60 phút. Thay nước lấy đi 30% thức ăn thừa.
- Lớn: no > 30 và sạch ≥ 70 → tốc độ đầy đủ; no > 30 nhưng nước bẩn → 50%; đói (≤ 30) → dừng.
- Giai đoạn: cá bột < 1/3, cá con < 2/3, trưởng thành ≥ 2/3 (bán được); đạt kích thước tối đa ở 100%.
- Sức khỏe (hiển thị thôi): +2/giờ khi đủ điều kiện (×1.5 cho Đèn Lam nếu ≥ 5 con), −1/giờ khi không, không xuống dưới 10.
