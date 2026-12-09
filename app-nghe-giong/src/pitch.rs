//! Dò cao độ bằng thuật toán YIN, chạy ở luồng giao diện (không ảnh hưởng độ trễ nghe).

pub struct Yin {
    sr: f32,
    win: usize,
    buf: Vec<f32>,
    diff: Vec<f32>,
}

impl Yin {
    pub fn new(sr: u32) -> Self {
        // Cửa sổ ~43 ms ở 48 kHz: đủ bắt giọng nam trầm (~70 Hz).
        let win = if sr > 60000 { 4096 } else { 2048 };
        Self { sr: sr as f32, win, buf: Vec::with_capacity(win * 2), diff: vec![0.0; win / 2] }
    }

    /// Nạp mẫu mới, giữ lại đúng một cửa sổ gần nhất.
    pub fn push(&mut self, xs: &[f32]) {
        self.buf.extend_from_slice(xs);
        if self.buf.len() > self.win {
            let cut = self.buf.len() - self.win;
            self.buf.drain(..cut);
        }
    }

    /// Trả về (tần số Hz, độ tin cậy 0..1) nếu nghe thấy một nốt rõ.
    pub fn detect(&mut self) -> Option<(f32, f32)> {
        if self.buf.len() < self.win {
            return None;
        }
        let x = &self.buf;
        let rms = (x.iter().map(|v| v * v).sum::<f32>() / x.len() as f32).sqrt();
        if rms < 0.004 {
            return None; // quá nhỏ, coi như im lặng
        }
        let half = self.win / 2;
        let min_tau = (self.sr / 1100.0) as usize; // cao nhất ~1100 Hz
        let max_tau = ((self.sr / 65.0) as usize).min(half - 1); // thấp nhất ~65 Hz
        // Hàm sai khác
        for tau in 1..=max_tau {
            let mut s = 0.0f32;
            for i in 0..half {
                let d = x[i] - x[i + tau];
                s += d * d;
            }
            self.diff[tau] = s;
        }
        // Chuẩn hoá tích luỹ
        self.diff[0] = 1.0;
        let mut run = 0.0f32;
        for tau in 1..=max_tau {
            run += self.diff[tau];
            self.diff[tau] = if run > 0.0 { self.diff[tau] * tau as f32 / run } else { 1.0 };
        }
        // Tìm điểm lõm đầu tiên dưới ngưỡng
        let thr = 0.15;
        let mut tau = min_tau.max(2);
        let mut found = None;
        while tau < max_tau {
            if self.diff[tau] < thr {
                while tau + 1 < max_tau && self.diff[tau + 1] < self.diff[tau] {
                    tau += 1;
                }
                found = Some(tau);
                break;
            }
            tau += 1;
        }
        let tau = found?;
        // Nội suy parabol cho chính xác hơn
        let (a, b, c) = (self.diff[tau - 1], self.diff[tau], self.diff[tau + 1]);
        let den = a + c - 2.0 * b;
        let t = if den.abs() > 1e-9 { tau as f32 + 0.5 * (a - c) / den } else { tau as f32 };
        let f = self.sr / t;
        Some((f, (1.0 - b).clamp(0.0, 1.0)))
    }
}

pub fn hz_to_midi(f: f32) -> f32 {
    69.0 + 12.0 * (f / 440.0).log2()
}

const SOLFEGE: [&str; 12] = [
    "Đô", "Đô#", "Rê", "Rê#", "Mi", "Fa", "Fa#", "Sol", "Sol#", "La", "La#", "Si",
];
const LETTER: [&str; 12] = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"];

/// Tên nốt kiểu Việt và kiểu chữ cái, ví dụ ("La", "A4").
pub fn note_name(midi: i32) -> (String, String) {
    let pc = midi.rem_euclid(12) as usize;
    let oct = midi.div_euclid(12) - 1;
    (SOLFEGE[pc].to_string(), format!("{}{}", LETTER[pc], oct))
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn nhan_dung_not() {
        for &(sr, f) in &[(48000u32, 110.0f32), (48000, 220.0), (44100, 261.63), (48000, 440.0), (48000, 880.0)] {
            let mut y = Yin::new(sr);
            let xs: Vec<f32> = (0..4096)
                .map(|i| {
                    let t = i as f32 / sr as f32;
                    let w = 2.0 * std::f32::consts::PI * f * t;
                    0.3 * w.sin() + 0.2 * (2.0 * w).sin() + 0.1 * (3.0 * w).sin()
                })
                .collect();
            y.push(&xs);
            let (hz, conf) = y.detect().expect("phai thay not");
            let cents = 1200.0 * (hz / f).log2();
            assert!(cents.abs() < 5.0, "{f} -> {hz} ({cents} cent)");
            assert!(conf > 0.8);
        }
        assert_eq!(note_name(69), ("La".to_string(), "A4".to_string()));
        assert_eq!(note_name(60).1, "C4");
    }
}
