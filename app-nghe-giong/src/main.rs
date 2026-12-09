#![cfg_attr(windows, windows_subsystem = "windows")]

mod audio;
mod pitch;

use std::sync::atomic::Ordering;
use std::collections::VecDeque;
use std::sync::Arc;

use eframe::egui;

const BUFFERS: [(u32, &str); 4] = [
    (32, "32 mẫu (trễ thấp nhất)"),
    (64, "64 mẫu (khuyên dùng)"),
    (128, "128 mẫu"),
    (256, "256 mẫu (an toàn nhất)"),
];

fn db_to_lin(db: f32) -> f32 {
    10f32.powf(db / 20.0)
}
fn lin_to_db(x: f32) -> f32 {
    20.0 * x.max(1e-6).log10()
}
/// Âm lượng 0..100 % -> dB. 0 % = tắt, 100 % = +12 dB.
fn vol_to_db(v: f32) -> Option<f32> {
    if v <= 0.5 {
        None
    } else {
        Some(-40.0 + v * 0.52)
    }
}

struct Settings {
    input: String,
    output: String,
    buffer: u32,
    volume: f32,     // 0..100
    ceiling_db: f32, // -30..-3
    reverb: f32,     // 0..100
    pan: u32,
}

impl Default for Settings {
    fn default() -> Self {
        Self {
            input: String::new(),
            output: String::new(),
            buffer: 64,
            volume: 60.0,
            ceiling_db: -12.0,
            reverb: 0.0,
            pan: 0,
        }
    }
}

fn settings_path() -> Option<std::path::PathBuf> {
    let base = if cfg!(target_os = "windows") {
        std::env::var_os("APPDATA").map(std::path::PathBuf::from)
    } else if cfg!(target_os = "macos") {
        std::env::var_os("HOME")
            .map(|h| std::path::PathBuf::from(h).join("Library/Application Support"))
    } else {
        std::env::var_os("HOME").map(|h| std::path::PathBuf::from(h).join(".config"))
    }?;
    Some(base.join("NgheGiong").join("cai-dat.txt"))
}

impl Settings {
    fn load() -> Self {
        let mut s = Self::default();
        let Some(p) = settings_path() else { return s };
        let Ok(txt) = std::fs::read_to_string(p) else { return s };
        for line in txt.lines() {
            let Some((k, v)) = line.split_once('=') else { continue };
            match k {
                "input" => s.input = v.to_string(),
                "output" => s.output = v.to_string(),
                "buffer" => s.buffer = v.parse().unwrap_or(s.buffer),
                "volume" => s.volume = v.parse().unwrap_or(s.volume),
                "ceiling_db" => s.ceiling_db = v.parse().unwrap_or(s.ceiling_db),
                "reverb" => s.reverb = v.parse().unwrap_or(s.reverb),
                "pan" => s.pan = v.parse().unwrap_or(s.pan),
                _ => {}
            }
        }
        s.ceiling_db = s.ceiling_db.clamp(-30.0, -3.0);
        s.volume = s.volume.clamp(0.0, 100.0);
        s
    }
    fn save(&self) {
        let Some(p) = settings_path() else { return };
        if let Some(d) = p.parent() {
            let _ = std::fs::create_dir_all(d);
        }
        let txt = format!(
            "input={}\noutput={}\nbuffer={}\nvolume={}\nceiling_db={}\nreverb={}\npan={}\n",
            self.input, self.output, self.buffer, self.volume, self.ceiling_db, self.reverb, self.pan
        );
        let _ = std::fs::write(p, txt);
    }
}

struct App {
    s: Settings,
    devices: audio::DeviceList,
    params: Arc<audio::Params>,
    running: Option<audio::Running>,
    status: String,
    error: Option<String>,
    // Cao độ
    yin: Option<pitch::Yin>,
    scratch: Vec<f32>,
    last_detect: f64,
    recent: VecDeque<f32>,               // vài giá trị midi gần nhất để lọc trung vị
    current: Option<(f32, f32)>,         // (Hz, midi đã lọc)
    history: VecDeque<(f64, Option<f32>)>, // (thời điểm, midi)
    view_center: f32,
}

impl App {
    fn new(cc: &eframe::CreationContext<'_>) -> Self {
        setup_fonts(&cc.egui_ctx);
        cc.egui_ctx.set_visuals(egui::Visuals::dark());
        let mut s = Settings::load();
        let devices = audio::list_devices();
        pick_default(&mut s.input, &devices.inputs, &devices.default_in);
        pick_default(&mut s.output, &devices.outputs, &devices.default_out);
        let app = Self {
            s,
            devices,
            params: audio::Params::new(),
            running: None,
            status: String::new(),
            error: None,
            yin: None,
            scratch: Vec::new(),
            last_detect: 0.0,
            recent: VecDeque::new(),
            current: None,
            history: VecDeque::new(),
            view_center: 60.0,
        };
        app.push_params();
        app
    }

    fn push_params(&self) {
        let p = &self.params;
        p.gain
            .set(vol_to_db(self.s.volume).map(db_to_lin).unwrap_or(0.0));
        p.ceiling.set(db_to_lin(self.s.ceiling_db));
        p.reverb.set(self.s.reverb / 100.0 * 0.5);
        p.pan_mode.store(self.s.pan, Ordering::Relaxed);
    }

    fn start(&mut self) {
        self.stop();
        self.error = None;
        if let Ok(mut g) = self.params.error.lock() {
            *g = None;
        }
        self.params.underruns.store(0, Ordering::Relaxed);
        match audio::start(&self.s.input, &self.s.output, self.s.buffer, self.params.clone()) {
            Ok(r) => {
                self.status = format!(
                    "{} Hz · bộ đệm {} · mic {} kênh · tai nghe {} kênh",
                    r.sample_rate,
                    r.buffer
                        .map(|b| format!("{b} mẫu"))
                        .unwrap_or_else(|| "mặc định của máy".into()),
                    r.in_channels,
                    r.out_channels
                );
                self.yin = Some(pitch::Yin::new(r.sample_rate));
                self.running = Some(r);
            }
            Err(e) => self.error = Some(e),
        }
        self.s.save();
    }

    fn stop(&mut self) {
        self.running = None;
        self.yin = None;
        self.current = None;
        self.recent.clear();
        self.params.in_peak.set(0.0);
        self.params.out_peak.set(0.0);
    }

    /// Lấy tiếng mic mới, dò cao độ khoảng 40 lần mỗi giây.
    fn analyse(&mut self, now: f64) {
        let (Some(r), Some(yin)) = (self.running.as_mut(), self.yin.as_mut()) else { return };
        let n = r.analysis.slots();
        if n > 0 {
            if let Ok(chunk) = r.analysis.read_chunk(n) {
                let (a, b) = chunk.as_slices();
                self.scratch.clear();
                self.scratch.extend_from_slice(a);
                self.scratch.extend_from_slice(b);
                chunk.commit_all();
                yin.push(&self.scratch);
            }
        }
        if now - self.last_detect < 0.025 {
            return;
        }
        self.last_detect = now;
        let det = yin.detect().filter(|(_, conf)| *conf > 0.8);
        match det {
            Some((hz, _)) => {
                let m = pitch::hz_to_midi(hz);
                self.recent.push_back(m);
                if self.recent.len() > 3 {
                    self.recent.pop_front();
                }
                let mut v: Vec<f32> = self.recent.iter().copied().collect();
                v.sort_by(|a, b| a.partial_cmp(b).unwrap());
                let med = v[v.len() / 2];
                self.current = Some((440.0 * 2f32.powf((med - 69.0) / 12.0), med));
                self.history.push_back((now, Some(med)));
            }
            None => {
                self.recent.clear();
                self.current = None;
                self.history.push_back((now, None));
            }
        }
        while self.history.front().is_some_and(|(t, _)| now - t > 10.0) {
            self.history.pop_front();
        }
    }

    fn pitch_panel(&mut self, ui: &mut egui::Ui, now: f64) {
        // Nốt hiện tại + lệch cent
        ui.horizontal(|ui| {
            let (big, small, cents) = match self.current {
                Some((hz, m)) => {
                    let n = m.round() as i32;
                    let (vn, en) = pitch::note_name(n);
                    (vn, format!("{en} · {hz:.1} Hz"), Some(((m - n as f32) * 100.0).round()))
                }
                None => ("—".to_string(), if self.running.is_some() { "Hát một nốt…".into() } else { "Bật app để xem cao độ".into() }, None),
            };
            ui.vertical(|ui| {
                ui.set_width(170.0);
                ui.label(egui::RichText::new(big).size(44.0).strong());
                ui.label(small);
            });
            ui.vertical(|ui| {
                ui.add_space(14.0);
                let (rect, _) = ui.allocate_exact_size(egui::vec2(260.0, 22.0), egui::Sense::hover());
                let p = ui.painter();
                p.rect_filled(rect, 4.0, egui::Color32::from_gray(40));
                let mid = rect.center().x;
                let ok = rect.width() * 0.15; // ±15 cent là vùng chuẩn
                p.rect_filled(
                    egui::Rect::from_min_max(egui::pos2(mid - ok, rect.top()), egui::pos2(mid + ok, rect.bottom())),
                    4.0,
                    egui::Color32::from_rgb(40, 80, 55),
                );
                p.line_segment([egui::pos2(mid, rect.top()), egui::pos2(mid, rect.bottom())], egui::Stroke::new(1.0, egui::Color32::GRAY));
                if let Some(c) = cents {
                    let x = mid + rect.width() / 2.0 * (c / 50.0).clamp(-1.0, 1.0);
                    p.circle_filled(egui::pos2(x, rect.center().y), 8.0, cents_color(c));
                }
                let txt = match cents {
                    Some(c) if c.abs() <= 15.0 => format!("Chuẩn ({c:+.0} cent)"),
                    Some(c) if c > 0.0 => format!("Cao {c:.0} cent"),
                    Some(c) => format!("Thấp {:.0} cent", -c),
                    None => "thấp ← lệch → cao".into(),
                };
                ui.label(txt);
            });
        });

        // Đồ thị cao độ 10 giây gần nhất
        let voiced: Vec<f32> = self.history.iter().rev().take(40).filter_map(|(_, m)| *m).collect();
        if !voiced.is_empty() {
            let avg = voiced.iter().sum::<f32>() / voiced.len() as f32;
            self.view_center += (avg - self.view_center) * 0.05;
        }
        let span = 14.0f32;
        let lo = self.view_center - span / 2.0;
        let width = ui.available_width().max(300.0);
        let (rect, _) = ui.allocate_exact_size(egui::vec2(width, 260.0), egui::Sense::hover());
        let p = ui.painter_at(rect);
        p.rect_filled(rect, 4.0, egui::Color32::from_gray(22));
        let y_of = |m: f32| rect.bottom() - (m - lo) / span * rect.height();
        let label_w = 62.0;
        for n in (lo.floor() as i32)..=((lo + span).ceil() as i32) {
            let y = y_of(n as f32);
            if y < rect.top() || y > rect.bottom() {
                continue;
            }
            let (vn, en) = pitch::note_name(n);
            let natural = !en.contains('#');
            p.line_segment(
                [egui::pos2(rect.left() + label_w, y), egui::pos2(rect.right(), y)],
                egui::Stroke::new(1.0, egui::Color32::from_gray(if natural { 60 } else { 36 })),
            );
            if natural {
                p.text(
                    egui::pos2(rect.left() + 4.0, y),
                    egui::Align2::LEFT_CENTER,
                    format!("{vn} {en}"),
                    egui::FontId::proportional(12.0),
                    egui::Color32::from_gray(150),
                );
            }
        }
        let x_of = |t: f64| rect.right() - ((now - t) / 10.0) as f32 * (rect.width() - label_w);
        let mut prev: Option<(f64, f32)> = None;
        for &(t, m) in &self.history {
            if let Some(m) = m {
                let c = (m - m.round()) * 100.0;
                let pt = egui::pos2(x_of(t), y_of(m));
                if let Some((pt0, m0)) = prev {
                    if t - pt0 < 0.1 && (m - m0).abs() < 3.0 {
                        p.line_segment([egui::pos2(x_of(pt0), y_of(m0)), pt], egui::Stroke::new(3.0, cents_color(c)));
                    }
                }
                prev = Some((t, m));
            } else {
                prev = None;
            }
        }
    }

    fn refresh(&mut self) {
        self.devices = audio::list_devices();
        pick_default(&mut self.s.input, &self.devices.inputs, &self.devices.default_in);
        pick_default(&mut self.s.output, &self.devices.outputs, &self.devices.default_out);
    }
}

fn pick_default(cur: &mut String, list: &[String], def: &Option<String>) {
    if list.iter().any(|x| x == cur) {
        return;
    }
    // Ưu tiên thiết bị USB (tai nghe liền mic) nếu có.
    if let Some(u) = list.iter().find(|x| x.to_lowercase().contains("usb")) {
        *cur = u.clone();
    } else if let Some(d) = def {
        *cur = d.clone();
    } else if let Some(f) = list.first() {
        *cur = f.clone();
    }
}

fn setup_fonts(ctx: &egui::Context) {
    // Font hệ thống có đủ dấu tiếng Việt.
    let candidates = [
        "/System/Library/Fonts/Supplemental/Arial.ttf",
        "/Library/Fonts/Arial Unicode.ttf",
        "/System/Library/Fonts/Supplemental/Arial Unicode.ttf",
        "C:\\Windows\\Fonts\\segoeui.ttf",
        "C:\\Windows\\Fonts\\arial.ttf",
        "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf",
    ];
    for c in candidates {
        if let Ok(bytes) = std::fs::read(c) {
            let mut fonts = egui::FontDefinitions::default();
            fonts
                .font_data
                .insert("he-thong".into(), Arc::new(egui::FontData::from_owned(bytes)));
            fonts
                .families
                .entry(egui::FontFamily::Proportional)
                .or_default()
                .insert(0, "he-thong".into());
            ctx.set_fonts(fonts);
            break;
        }
    }
    let mut style = (*ctx.global_style()).clone();
    for (_, f) in style.text_styles.iter_mut() {
        f.size *= 1.15;
    }
    ctx.set_global_style(style);
}

fn cents_color(c: f32) -> egui::Color32 {
    let a = c.abs();
    if a <= 15.0 {
        egui::Color32::from_rgb(80, 210, 120)
    } else if a <= 30.0 {
        egui::Color32::from_rgb(230, 190, 60)
    } else {
        egui::Color32::from_rgb(235, 90, 70)
    }
}

fn meter(ui: &mut egui::Ui, label: &str, peak: f32, ceiling: Option<f32>) {
    let db = lin_to_db(peak);
    let frac = ((db + 60.0) / 60.0).clamp(0.0, 1.0);
    ui.horizontal(|ui| {
        ui.add_sized([90.0, 18.0], egui::Label::new(label));
        let (rect, _) = ui.allocate_exact_size(egui::vec2(260.0, 14.0), egui::Sense::hover());
        let p = ui.painter();
        p.rect_filled(rect, 3.0, egui::Color32::from_gray(40));
        let color = if db > -3.0 {
            egui::Color32::from_rgb(230, 70, 60)
        } else if db > -12.0 {
            egui::Color32::from_rgb(230, 190, 60)
        } else {
            egui::Color32::from_rgb(80, 200, 120)
        };
        let mut r = rect;
        r.set_width(rect.width() * frac);
        p.rect_filled(r, 3.0, color);
        if let Some(c) = ceiling {
            let x = rect.left() + rect.width() * ((c + 60.0) / 60.0).clamp(0.0, 1.0);
            p.line_segment(
                [egui::pos2(x, rect.top() - 2.0), egui::pos2(x, rect.bottom() + 2.0)],
                egui::Stroke::new(2.0, egui::Color32::WHITE),
            );
        }
        ui.label(if peak < 1e-5 { "—".to_string() } else { format!("{db:.0} dB") });
    });
}

impl eframe::App for App {
    fn ui(&mut self, ui: &mut egui::Ui, _frame: &mut eframe::Frame) {
        let ctx = ui.ctx().clone();
        // Phím M = tắt/mở tiếng nhanh
        if ctx.input(|i| i.key_pressed(egui::Key::M)) && !ctx.egui_wants_keyboard_input() {
            let m = !self.params.muted.load(Ordering::Relaxed);
            self.params.muted.store(m, Ordering::Relaxed);
        }
        if let Some(e) = self.params.error.lock().ok().and_then(|mut g| g.take()) {
            self.error = Some(format!("Thiết bị báo lỗi: {e}. Hãy bấm Làm mới rồi Bật lại."));
        }

        let now = ctx.input(|i| i.time);
        self.analyse(now);
        egui::CentralPanel::default().show(ui, |ui| {
          egui::ScrollArea::vertical().show(ui, |ui| {
            ui.heading("🎧 Nghe giọng");
            ui.label("Nghe giọng mình qua tai nghe gần như tức thì. Chỉ dùng với tai nghe, không dùng loa ngoài.");
            ui.add_space(8.0);
            self.pitch_panel(ui, now);
            ui.add_space(8.0);
            ui.separator();

            let running = self.running.is_some();
            let mut changed_dev = false;
            egui::Grid::new("dev").num_columns(2).spacing([10.0, 8.0]).show(ui, |ui| {
                ui.label("Micro");
                egui::ComboBox::from_id_salt("in")
                    .width(300.0)
                    .selected_text(&self.s.input)
                    .show_ui(ui, |ui| {
                        for d in &self.devices.inputs {
                            changed_dev |= ui
                                .selectable_value(&mut self.s.input, d.clone(), d)
                                .changed();
                        }
                    });
                ui.end_row();
                ui.label("Tai nghe");
                egui::ComboBox::from_id_salt("out")
                    .width(300.0)
                    .selected_text(&self.s.output)
                    .show_ui(ui, |ui| {
                        for d in &self.devices.outputs {
                            changed_dev |= ui
                                .selectable_value(&mut self.s.output, d.clone(), d)
                                .changed();
                        }
                    });
                ui.end_row();
                ui.label("Bộ đệm");
                let cur = BUFFERS
                    .iter()
                    .find(|b| b.0 == self.s.buffer)
                    .map(|b| b.1)
                    .unwrap_or("64 mẫu");
                egui::ComboBox::from_id_salt("buf")
                    .width(300.0)
                    .selected_text(cur)
                    .show_ui(ui, |ui| {
                        for (v, t) in BUFFERS {
                            changed_dev |= ui.selectable_value(&mut self.s.buffer, v, t).changed();
                        }
                    });
                ui.end_row();
            });
            if changed_dev && running {
                self.start();
            }

            ui.add_space(6.0);
            ui.horizontal(|ui| {
                let txt = if running { "⏹ Tắt" } else { "▶ Bật nghe giọng" };
                if ui
                    .add_sized([180.0, 34.0], egui::Button::new(egui::RichText::new(txt).strong()))
                    .clicked()
                {
                    if running {
                        self.stop();
                    } else {
                        self.start();
                    }
                }
                if ui.add_sized([100.0, 34.0], egui::Button::new("🔄 Làm mới")).clicked() {
                    self.refresh();
                }
                let muted = self.params.muted.load(Ordering::Relaxed);
                if ui
                    .add_sized(
                        [110.0, 34.0],
                        egui::Button::new(if muted { "🔇 Đang tắt tiếng" } else { "🔈 Tắt tiếng" })
                            .selected(muted),
                    )
                    .on_hover_text("Phím M cũng tắt/mở tiếng")
                    .clicked()
                {
                    self.params.muted.store(!muted, Ordering::Relaxed);
                }
            });

            ui.add_space(10.0);
            ui.separator();
            let mut ch = false;
            egui::Grid::new("knobs").num_columns(2).spacing([10.0, 10.0]).show(ui, |ui| {
                ui.label("Âm lượng");
                ch |= ui
                    .add(
                        egui::Slider::new(&mut self.s.volume, 0.0..=100.0)
                            .custom_formatter(|v, _| match vol_to_db(v as f32) {
                                None => "tắt".into(),
                                Some(db) => format!("{:.0}%  ({:+.0} dB)", v, db),
                            }),
                    )
                    .changed();
                ui.end_row();
                ui.label("Giới hạn an toàn");
                ch |= ui
                    .add(
                        egui::Slider::new(&mut self.s.ceiling_db, -30.0..=-3.0)
                            .step_by(1.0)
                            .suffix(" dBFS"),
                    )
                    .on_hover_text("Tiếng trong tai không bao giờ to hơn mức này, kể cả khi hét hay va chạm mic.")
                    .changed();
                ui.end_row();
                ui.label("Vang");
                ch |= ui
                    .add(egui::Slider::new(&mut self.s.reverb, 0.0..=100.0).suffix(" %"))
                    .on_hover_text("Thêm chút vang cho dễ hát. Không làm tăng độ trễ.")
                    .changed();
                ui.end_row();
                ui.label("Nghe ở");
                ui.horizontal(|ui| {
                    ch |= ui.radio_value(&mut self.s.pan, 0, "Hai tai").changed();
                    ch |= ui.radio_value(&mut self.s.pan, 1, "Tai trái").changed();
                    ch |= ui.radio_value(&mut self.s.pan, 2, "Tai phải").changed();
                });
                ui.end_row();
            });
            if ch {
                self.push_params();
                self.s.save();
            }

            ui.add_space(8.0);
            ui.separator();
            let p = &self.params;
            meter(ui, "Mic", p.in_peak.get(), None);
            meter(ui, "Vào tai", p.out_peak.get(), Some(self.s.ceiling_db));
            let lim = p.limiting.get();
            if running && lim > 0.1 {
                ui.colored_label(
                    egui::Color32::from_rgb(230, 190, 60),
                    format!("Bộ giới hạn đang hạ tiếng {:.0} dB để bảo vệ tai", -lin_to_db(1.0 - lim)),
                );
            }

            if running {
                let a = p.in_dev_lat.get();
                let q = p.queue_ms.get();
                let b = p.out_dev_lat.get();
                ui.add_space(6.0);
                ui.label(
                    egui::RichText::new(format!("Độ trễ ước tính: {:.1} ms", a + q + b)).strong(),
                );
                ui.small(format!("thu {:.1} ms + chờ {:.1} ms + phát {:.1} ms", a, q, b));
                ui.small(&self.status);
                let u = p.underruns.load(Ordering::Relaxed);
                if u > 20 {
                    ui.colored_label(
                        egui::Color32::from_rgb(230, 120, 60),
                        "Nghe thấy lụp bụp? Chọn bộ đệm lớn hơn một nấc.",
                    );
                }
            }
            if let Some(e) = &self.error {
                ui.add_space(6.0);
                ui.colored_label(egui::Color32::from_rgb(240, 90, 80), e);
                if e.contains("ermission") || e.contains("quyền") {
                    ui.label("Vào Cài đặt hệ thống → Quyền riêng tư & Bảo mật → Micro, bật cho Nghe giọng.");
                }
            }
            ui.add_space(8.0);
            ui.small("Khi dùng app này, hãy tắt \"Nghe giọng\" trên trang web học hát để không nghe hai lần.");
          });
        });
        if self.running.is_some() {
            ctx.request_repaint_after(std::time::Duration::from_millis(25));
        }
    }

    fn on_exit(&mut self) {
        self.s.save();
        self.stop();
    }
}

fn main() -> eframe::Result {
    let options = eframe::NativeOptions {
        viewport: egui::ViewportBuilder::default()
            .with_inner_size([600.0, 900.0])
            .with_min_inner_size([460.0, 520.0])
            .with_title("Nghe giọng"),
        ..Default::default()
    };
    eframe::run_native("Nghe giọng", options, Box::new(|cc| Ok(Box::new(App::new(cc)))))
}
