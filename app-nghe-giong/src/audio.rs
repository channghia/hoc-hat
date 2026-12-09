//! Phần âm thanh: thu mic -> xử lý -> phát ra tai nghe, trễ thấp nhất có thể.

use std::sync::atomic::{AtomicBool, AtomicU32, Ordering};
use std::sync::Arc;

use cpal::traits::{DeviceTrait, HostTrait, StreamTrait};
use cpal::{BufferSize, FromSample, SizedSample, StreamConfig};

/// f32 lưu trong AtomicU32 để chia sẻ giữa giao diện và luồng âm thanh mà không cần khoá.
#[derive(Default)]
pub struct AtomicF32(AtomicU32);
impl AtomicF32 {
    pub fn new(v: f32) -> Self {
        Self(AtomicU32::new(v.to_bits()))
    }
    pub fn get(&self) -> f32 {
        f32::from_bits(self.0.load(Ordering::Relaxed))
    }
    pub fn set(&self, v: f32) {
        self.0.store(v.to_bits(), Ordering::Relaxed)
    }
}

/// Thông số giao diện chỉnh, luồng âm thanh đọc.
pub struct Params {
    pub gain: AtomicF32,         // hệ số khuếch đại tuyến tính
    pub ceiling: AtomicF32,      // trần an toàn (tuyến tính, 0..1)
    pub reverb: AtomicF32,       // độ vang 0..1
    pub muted: AtomicBool,
    pub pan_mode: AtomicU32,     // 0 = cả hai tai, 1 = chỉ tai trái, 2 = chỉ tai phải
    // Số đo gửi ngược lên giao diện
    pub in_peak: AtomicF32,
    pub out_peak: AtomicF32,
    pub limiting: AtomicF32,     // mức giảm của bộ giới hạn (0 = không giảm)
    pub in_dev_lat: AtomicF32,   // ms, từ lúc thu đến lúc callback
    pub out_dev_lat: AtomicF32,  // ms, từ callback đến lúc phát
    pub queue_ms: AtomicF32,     // ms chờ trong hàng đợi giữa vào và ra
    pub underruns: AtomicU32,
    pub error: std::sync::Mutex<Option<String>>,
}

impl Params {
    pub fn new() -> Arc<Self> {
        Arc::new(Self {
            gain: AtomicF32::new(0.5),
            ceiling: AtomicF32::new(0.5),
            reverb: AtomicF32::new(0.0),
            muted: AtomicBool::new(false),
            pan_mode: AtomicU32::new(0),
            in_peak: AtomicF32::new(0.0),
            out_peak: AtomicF32::new(0.0),
            limiting: AtomicF32::new(0.0),
            in_dev_lat: AtomicF32::new(0.0),
            out_dev_lat: AtomicF32::new(0.0),
            queue_ms: AtomicF32::new(0.0),
            underruns: AtomicU32::new(0),
            error: std::sync::Mutex::new(None),
        })
    }
}

pub struct DeviceList {
    pub inputs: Vec<String>,
    pub outputs: Vec<String>,
    pub default_in: Option<String>,
    pub default_out: Option<String>,
}

fn dev_name(d: &cpal::Device) -> String {
    d.description()
        .map(|x| x.name().to_string())
        .unwrap_or_else(|_| d.to_string())
}

pub fn list_devices() -> DeviceList {
    let host = cpal::default_host();
    let inputs = host
        .input_devices()
        .map(|it| it.map(|d| dev_name(&d)).collect())
        .unwrap_or_default();
    let outputs = host
        .output_devices()
        .map(|it| it.map(|d| dev_name(&d)).collect())
        .unwrap_or_default();
    DeviceList {
        inputs,
        outputs,
        default_in: host.default_input_device().map(|d| dev_name(&d)),
        default_out: host.default_output_device().map(|d| dev_name(&d)),
    }
}

fn find(input: bool, name: &str) -> Option<cpal::Device> {
    let host = cpal::default_host();
    let mut it: Box<dyn Iterator<Item = cpal::Device>> = if input {
        Box::new(host.input_devices().ok()?)
    } else {
        Box::new(host.output_devices().ok()?)
    };
    it.find(|d| dev_name(d) == name)
}

pub struct Running {
    _input: cpal::Stream,
    _output: cpal::Stream,
    pub sample_rate: u32,
    pub buffer: Option<u32>, // None = thiết bị không cho đặt bộ đệm cố định
    pub in_channels: u16,
    pub out_channels: u16,
}

/// Mở luồng vào/ra. `buffer` là số khung mỗi lần xử lý (32, 64, 128...).
pub fn start(
    in_name: &str,
    out_name: &str,
    buffer: u32,
    params: Arc<Params>,
) -> Result<Running, String> {
    let in_dev = find(true, in_name).ok_or("Không tìm thấy micro đã chọn")?;
    let out_dev = find(false, out_name).ok_or("Không tìm thấy thiết bị nghe đã chọn")?;

    let in_def = in_dev
        .default_input_config()
        .map_err(|e| format!("Micro: {e}"))?;
    let out_def = out_dev
        .default_output_config()
        .map_err(|e| format!("Thiết bị nghe: {e}"))?;

    // Chọn tần số lấy mẫu chung. Ưu tiên tần số của micro nếu ngõ ra hỗ trợ.
    let sr = in_def.sample_rate();
    let out_supports = |rate: u32| {
        out_dev
            .supported_output_configs()
            .map(|mut it| it.any(|c| c.min_sample_rate() <= rate && rate <= c.max_sample_rate()))
            .unwrap_or(false)
    };
    let sr = if out_supports(sr) {
        sr
    } else {
        let o = out_def.sample_rate();
        let in_ok = in_dev
            .supported_input_configs()
            .map(|mut it| it.any(|c| c.min_sample_rate() <= o && o <= c.max_sample_rate()))
            .unwrap_or(false);
        if in_ok {
            o
        } else {
            return Err(format!(
                "Micro ({} Hz) và thiết bị nghe ({} Hz) không có tần số chung. Hãy chỉnh cùng tần số trong Audio MIDI Setup.",
                sr, o
            ));
        }
    };

    let in_ch = in_def.channels();
    let out_ch = out_def.channels();

    // Hàng đợi giữa luồng vào và luồng ra (mono). Đủ lớn để không tràn, nhưng
    // luồng ra luôn cắt bớt để giữ trễ thấp.
    let (prod, cons) = rtrb::RingBuffer::<f32>::new(sr as usize / 2);

    let mk = |b: Option<u32>, ch: u16| StreamConfig {
        channels: ch,
        sample_rate: sr,
        buffer_size: b.map(BufferSize::Fixed).unwrap_or(BufferSize::Default),
    };

    // Thử bộ đệm nhỏ trước, nếu thiết bị từ chối thì lùi dần, cuối cùng dùng mặc định.
    let mut tries: Vec<Option<u32>> = vec![];
    let mut b = buffer;
    while b <= 1024 {
        tries.push(Some(b));
        b *= 2;
    }
    tries.push(None);

    let mut last_err = String::new();
    let mut prod = Some(prod);
    let mut cons = Some(cons);
    for t in tries {
        let p = prod.take().unwrap();
        let c = cons.take().unwrap();
        // Ring buffer không clone được; nếu thất bại thì tạo lại.
        let input = build_input_any(&in_dev, in_def.sample_format(), mk(t, in_ch), p, params.clone());
        let input = match input {
            Ok(s) => s,
            Err(e) => {
                last_err = format!("Micro: {e}");
                let (p2, c2) = rtrb::RingBuffer::<f32>::new(sr as usize / 2);
                prod = Some(p2);
                cons = Some(c2);
                continue;
            }
        };
        let output = build_output_any(
            &out_dev,
            out_def.sample_format(),
            mk(t, out_ch),
            c,
            sr,
            t.unwrap_or(256),
            params.clone(),
        );
        let output = match output {
            Ok(s) => s,
            Err(e) => {
                last_err = format!("Thiết bị nghe: {e}");
                drop(input);
                let (p2, c2) = rtrb::RingBuffer::<f32>::new(sr as usize / 2);
                prod = Some(p2);
                cons = Some(c2);
                continue;
            }
        };
        input.play().map_err(|e| format!("Không chạy được micro: {e}"))?;
        output
            .play()
            .map_err(|e| format!("Không chạy được thiết bị nghe: {e}"))?;
        return Ok(Running {
            _input: input,
            _output: output,
            sample_rate: sr,
            buffer: t,
            in_channels: in_ch,
            out_channels: out_ch,
        });
    }
    Err(last_err)
}

fn report_err(params: &Arc<Params>) -> impl FnMut(cpal::Error) + Send + 'static {
    let p = params.clone();
    move |e| {
        if let Ok(mut g) = p.error.lock() {
            *g = Some(e.to_string());
        }
    }
}

macro_rules! dispatch {
    ($fmt:expr, $f:ident, $($args:expr),*) => {
        match $fmt {
            cpal::SampleFormat::F32 => $f::<f32>($($args),*),
            cpal::SampleFormat::I16 => $f::<i16>($($args),*),
            cpal::SampleFormat::I32 => $f::<i32>($($args),*),
            cpal::SampleFormat::U16 => $f::<u16>($($args),*),
            cpal::SampleFormat::F64 => $f::<f64>($($args),*),
            cpal::SampleFormat::I8 => $f::<i8>($($args),*),
            cpal::SampleFormat::U8 => $f::<u8>($($args),*),
            other => Err(format!("Định dạng mẫu {other:?} chưa hỗ trợ")),
        }
    };
}

fn build_input_any(
    dev: &cpal::Device,
    fmt: cpal::SampleFormat,
    cfg: StreamConfig,
    prod: rtrb::Producer<f32>,
    params: Arc<Params>,
) -> Result<cpal::Stream, String> {
    dispatch!(fmt, build_input, dev, cfg, prod, params)
}

fn build_output_any(
    dev: &cpal::Device,
    fmt: cpal::SampleFormat,
    cfg: StreamConfig,
    cons: rtrb::Consumer<f32>,
    sr: u32,
    block: u32,
    params: Arc<Params>,
) -> Result<cpal::Stream, String> {
    dispatch!(fmt, build_output, dev, cfg, cons, sr, block, params)
}

fn build_input<T>(
    dev: &cpal::Device,
    cfg: StreamConfig,
    mut prod: rtrb::Producer<f32>,
    params: Arc<Params>,
) -> Result<cpal::Stream, String>
where
    T: SizedSample,
    f32: FromSample<T>,
{
    let ch = cfg.channels as usize;
    let p = params.clone();
    let mut peak_hold = 0.0f32;
    dev.build_input_stream::<T, _, _>(
        cfg,
        move |data: &[T], info| {
            let ts = info.timestamp();
            if let Some(d) = ts.callback.checked_duration_since(ts.capture) {
                p.in_dev_lat.set(d.as_secs_f32() * 1000.0);
            }
            let mut pk = 0.0f32;
            for frame in data.chunks(ch) {
                // Trộn về mono: lấy kênh có tiếng (mic USB thường chỉ 1 kênh).
                let mut s = 0.0f32;
                for x in frame {
                    s += cpal::Sample::to_sample::<f32>(*x);
                }
                s /= ch as f32;
                if ch > 1 {
                    // Nếu chỉ một kênh có tín hiệu, trung bình sẽ nhỏ đi một nửa; bù lại.
                    s *= (ch as f32).sqrt();
                }
                pk = pk.max(s.abs());
                let _ = prod.push(s);
            }
            peak_hold = (peak_hold * 0.9).max(pk);
            p.in_peak.set(peak_hold);
        },
        report_err(&params),
        None,
    )
    .map_err(|e| e.to_string())
}

/// Vang nhẹ kiểu Freeverb rút gọn (không làm tăng độ trễ của tiếng gốc).
struct Reverb {
    combs: Vec<(Vec<f32>, usize, f32)>,
    alls: Vec<(Vec<f32>, usize)>,
}
impl Reverb {
    fn new(sr: u32) -> Self {
        let k = sr as f32 / 44100.0;
        let combs = [1116, 1188, 1277, 1356]
            .iter()
            .map(|&n| (vec![0.0; ((n as f32) * k) as usize], 0usize, 0.0f32))
            .collect();
        let alls = [556, 441]
            .iter()
            .map(|&n| (vec![0.0; ((n as f32) * k) as usize], 0usize))
            .collect();
        Self { combs, alls }
    }
    fn process(&mut self, x: f32) -> f32 {
        let mut out = 0.0;
        for (buf, i, lp) in self.combs.iter_mut() {
            let y = buf[*i];
            *lp = y * 0.8 + *lp * 0.2; // giảm treble
            buf[*i] = x * 0.015 + *lp * 0.8;
            *i = (*i + 1) % buf.len();
            out += y;
        }
        for (buf, i) in self.alls.iter_mut() {
            let b = buf[*i];
            buf[*i] = out + b * 0.5;
            out = b - out;
            *i = (*i + 1) % buf.len();
        }
        out
    }
}

fn build_output<T>(
    dev: &cpal::Device,
    cfg: StreamConfig,
    mut cons: rtrb::Consumer<f32>,
    sr: u32,
    block: u32,
    params: Arc<Params>,
) -> Result<cpal::Stream, String>
where
    T: SizedSample + FromSample<f32>,
{
    let ch = cfg.channels as usize;
    let p = params.clone();
    let mut gain_s = 0.0f32; // âm lượng làm mượt, bắt đầu từ 0 để không giật tai
    let mut lim_gain = 1.0f32;
    let release = (-1.0 / (0.15 * sr as f32)).exp(); // nhả 150 ms
    let mut reverb = Reverb::new(sr);
    let mut out_hold = 0.0f32;
    // Mức đệm tối đa cho phép trong hàng đợi: 2 khối + 1 ms dự phòng.
    let max_queue = (block as usize) * 2 + (sr as usize / 1000);
    let mut primed = false;
    dev.build_output_stream::<T, _, _>(
        cfg,
        move |data: &mut [T], info| {
            let ts = info.timestamp();
            if let Some(d) = ts.playback.checked_duration_since(ts.callback) {
                p.out_dev_lat.set(d.as_secs_f32() * 1000.0);
            }
            let frames = data.len() / ch;
            // Giữ trễ thấp: nếu hàng đợi dồn lại (do hai thiết bị lệch nhịp) thì bỏ bớt mẫu cũ.
            let avail = cons.slots();
            let keep = max_queue.max(frames);
            if avail > keep + frames {
                let drop_n = avail - keep;
                if let Ok(chunk) = cons.read_chunk(drop_n) {
                    chunk.commit_all();
                }
            }
            if !primed && cons.slots() >= frames {
                primed = true;
            }
            p.queue_ms
                .set(cons.slots().saturating_sub(frames) as f32 * 1000.0 / sr as f32);

            let target = if p.muted.load(Ordering::Relaxed) { 0.0 } else { p.gain.get() };
            let ceiling = p.ceiling.get().clamp(0.01, 1.0);
            let wet = p.reverb.get();
            let pan = p.pan_mode.load(Ordering::Relaxed);
            let mut pk = 0.0f32;
            let mut min_lim = 1.0f32;
            let mut under = false;
            for frame in data.chunks_mut(ch) {
                let x = if primed {
                    match cons.pop() {
                        Ok(v) => v,
                        Err(_) => {
                            under = true;
                            0.0
                        }
                    }
                } else {
                    0.0
                };
                gain_s += (target - gain_s) * 0.002;
                let mut y = x * gain_s;
                if wet > 0.0005 {
                    y += reverb.process(y) * wet * 2.0;
                }
                // Bộ giới hạn đỉnh: phản ứng tức thì, nhả từ từ.
                let a = y.abs();
                let need = if a * lim_gain > ceiling { ceiling / a } else { 1.0 };
                if need < lim_gain {
                    lim_gain = need;
                } else {
                    lim_gain = 1.0 - (1.0 - lim_gain) * release;
                }
                y *= lim_gain;
                // Chốt chặn cuối cùng: không bao giờ vượt trần.
                y = y.clamp(-ceiling, ceiling);
                min_lim = min_lim.min(lim_gain);
                pk = pk.max(y.abs());
                for (c, s) in frame.iter_mut().enumerate() {
                    let v = match (pan, c) {
                        (1, c) if c % 2 == 1 => 0.0,
                        (2, c) if c % 2 == 0 && ch > 1 => 0.0,
                        _ => y,
                    };
                    *s = T::from_sample(v);
                }
            }
            if under {
                p.underruns.fetch_add(1, Ordering::Relaxed);
                primed = false;
            }
            out_hold = (out_hold * 0.9).max(pk);
            p.out_peak.set(out_hold);
            p.limiting.set(1.0 - min_lim);
            let _ = frames;
        },
        report_err(&params),
        None,
    )
    .map_err(|e| e.to_string())
}
