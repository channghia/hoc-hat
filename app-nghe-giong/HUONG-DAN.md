# Nghe giọng: hướng dẫn cài và dùng

App nhỏ đưa giọng hát từ micro vào tai nghe gần như tức thì (mục tiêu dưới 10 ms), để hát mà không bị "vọng". Phần chấm điểm vẫn dùng trang web học hát như cũ.

## Cài trên Mac

1. Tải `NgheGiong-mac.zip`, bấm đúp để giải nén, được **Nghe giọng.app**.
2. Kéo **Nghe giọng.app** vào thư mục **Applications** (Ứng dụng).
3. Lần đầu mở: bấm đúp, macOS sẽ báo không mở được vì app chưa đăng ký với Apple. Bấm **Xong**.
4. Mở **Cài đặt hệ thống → Quyền riêng tư & Bảo mật**, kéo xuống dưới, bấm **Vẫn mở** cạnh dòng "Nghe giọng", nhập mật khẩu máy.
   - Cách nhanh hơn: mở Terminal, dán lệnh sau rồi Enter:
     `xattr -dr com.apple.quarantine "/Applications/Nghe giọng.app"`
5. Khi app hỏi quyền dùng micro, bấm **Cho phép**.

## Cài trên Windows

1. Tải `NgheGiong-windows.zip`, giải nén, được `nghe-giong.exe`.
2. Bấm đúp để chạy. Nếu Windows hiện "Windows protected your PC", bấm **More info → Run anyway**.
3. Windows thường trễ hơn Mac (khoảng 15 đến 30 ms) vì đi qua bộ trộn âm thanh của hệ thống.

## Dùng

1. Cắm tai nghe USB (ví dụ AB17X USB Audio). App tự chọn thiết bị USB.
2. **Micro** và **Tai nghe**: chọn đúng tai nghe của bạn. Bấm **Làm mới** nếu vừa cắm.
3. Bấm **▶ Bật nghe giọng**. Hát thử, kéo **Âm lượng** cho vừa tai.
4. **Giới hạn an toàn** (mặc định −12 dBFS): tiếng trong tai không bao giờ to hơn mức này, kể cả khi va vào mic. Nếu thấy quá nhỏ mới nâng lên.
5. **Vang**: thêm chút vang cho dễ hát, không làm chậm tiếng.
6. **Bộ đệm**: 64 mẫu là hợp lý. Nghe lụp bụp thì chọn 128. Muốn nhanh hơn nữa thì thử 32.
7. Phím **M** để tắt/mở tiếng nhanh.
8. Dòng **Độ trễ ước tính** cho biết tổng thời gian (thu + chờ + phát).

**Quan trọng:** khi dùng app, hãy **tắt "Nghe giọng" trên trang web** học hát để không nghe giọng mình hai lần. Chỉ dùng với tai nghe, không dùng loa ngoài (sẽ hú).

## Gặp lỗi

- Không có tiếng, đồng hồ "Mic" đứng yên: vào Cài đặt hệ thống → Quyền riêng tư & Bảo mật → Micro, bật cho **Nghe giọng**, rồi mở lại app.
- Báo "không có tần số chung": mở **Audio MIDI Setup** (Thiết lập Âm thanh MIDI), đặt micro và tai nghe cùng 48 000 Hz.
- Rút tai nghe ra khi đang chạy: cắm lại, bấm **Làm mới** rồi **Bật** lại.

Mã nguồn: thư mục `app-nghe-giong` trong repo hoc-hat.
