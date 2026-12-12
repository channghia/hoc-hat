# Mẫu giọng cho trang Luyện cảm âm (cam-am.html)

Mỗi file là một nốt ngân thẳng (straight tone) 5 giây, đã chỉnh về đúng 0 cent (A4 = 440 Hz),
nối vòng bằng equal-power crossfade, PCM 16-bit 44.1 kHz. Tên file là nốt gốc.

| Bộ | Loại giọng | Nốt |
|---|---|---|
| vocalset-m6 | baritone | C3 C4 F4 |
| vocalset-m5 | baritone | C3 C4 F4 |
| vocalset-m1 | baritone | C3 C4 E4 F4 |
| vocalset-m10 | bass-baritone | C4 F4 |
| vocalset-m4 | bass | C3 C4 F4 |
| vocalset-m8 | bass | C3 C4 F4 |

Nguồn: VocalSet (Wilkins, Seetharaman, Wahl, Pardo, ISMIR 2018), bản "long straight",
https://zenodo.org/records/1442513, giấy phép CC BY 4.0 (xem LICENSE-vocalset.txt).
Đã thay đổi: cắt đoạn ổn định nhất, dịch cao độ về 0 cent, nối vòng, chuẩn hóa âm lượng.
Tạo bằng script tao-mau-giong.py (librosa.pyin + soxr + equal-power crossfade).
