# Ghép các khung ảnh thành mp4 bằng chính Blender (máy không cần ffmpeg): blender -b -P ghep.py -- thư_mục_khung ra.mp4
import bpy, sys, os
d, out = [os.path.abspath(x) for x in (sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else sys.argv[1:])]
bpy.ops.wm.read_factory_settings(use_empty=True); sc = bpy.context.scene; F = sorted(f for f in os.listdir(d) if f[0].isdigit() and f.endswith('.jpg'))
r = sc.render; r.resolution_x, r.resolution_y, r.resolution_percentage, r.fps = 1080, 1920, 100, 24   # đặt cỡ phim trước rồi mới thêm ảnh để ảnh 67% được phóng kín khung
st = sc.sequence_editor_create().strips.new_image('k', os.path.join(d, F[0]), 1, 1, fit_method='FIT')
for f in F[1:]: st.elements.append(f)
st.frame_final_duration = len(F); im = st.elements[0]
sc.frame_start, sc.frame_end = 1, len(F)
sc.view_settings.view_transform = 'Standard'; r.image_settings.media_type = 'VIDEO'; r.image_settings.file_format = 'FFMPEG'
r.ffmpeg.format = 'MPEG4'; r.ffmpeg.codec = 'H264'; r.ffmpeg.constant_rate_factor = 'HIGH'; r.filepath = out; bpy.ops.render.render(animation=True); print('OK', len(F), out)
