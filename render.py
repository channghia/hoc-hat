# Đặt tư thế theo thời gian và render từng khung. Chạy: python render.py ha3d.blend thư_mục [--gpu] [--t 1.2,3.4] [--pct 100] [--spp 48] [--tu 0 --den 780 --buoc 1]
import bpy, sys, os, math, argparse, numpy as np
from mathutils import Vector
p = argparse.ArgumentParser(); p.add_argument('blend'); p.add_argument('ra'); p.add_argument('--gpu', action='store_true'); p.add_argument('--t'); p.add_argument('--pct', type=int, default=100)
p.add_argument('--spp', type=int, default=48); p.add_argument('--tu', type=int, default=0); p.add_argument('--den', type=int, default=780); p.add_argument('--buoc', type=int, default=1); p.add_argument('--lech', type=int, default=0)
a = p.parse_args(sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else None); FPS = 24
bpy.ops.wm.open_mainfile(filepath=os.path.abspath(a.blend)); sc = bpy.context.scene; O = bpy.data.objects
sc.render.engine = 'CYCLES'; c = sc.cycles; c.samples = a.spp; c.use_adaptive_sampling = True; c.adaptive_threshold = .03; c.use_denoising = True; c.denoiser = 'OPENIMAGEDENOISE'
c.max_bounces = 5; c.diffuse_bounces = 3; c.glossy_bounces = 2; c.caustics_reflective = c.caustics_refractive = False; sc.render.use_persistent_data = True
if a.gpu:
    pr = bpy.context.preferences.addons['cycles'].preferences; pr.compute_device_type = 'METAL'; pr.get_devices()
    for d in pr.devices: d.use = d.type == 'METAL'
    c.device = 'GPU'
sc.render.resolution_x, sc.render.resolution_y, sc.render.resolution_percentage = 1080, 1920, a.pct
sc.view_settings.view_transform = 'Khronos PBR Neutral'; sc.view_settings.exposure = 0
sc.render.image_settings.file_format = 'JPEG'; sc.render.image_settings.quality = 95
ss = lambda x, a, b: (lambda u: u * u * (3 - 2 * u))(min(max((x - a) / (b - a), 0), 1))
NGUOI, TQ = bpy.data.collections['nguoi'], bpy.data.collections['thanhquan']; cam = O['cam']; cam.data.sensor_fit = 'VERTICAL'
HONG = bpy.data.materials['ao'].node_tree.nodes['HONG'].inputs[1]
rng = np.random.default_rng(5); NH = 26; hd = rng.normal(0, 1, (NH, 3)); hs = rng.uniform(.6, 1, NH)
NT = 70; tu0, ty, tx, tz = rng.uniform(0, 1, NT), rng.uniform(-.82, .45, NT), rng.uniform(-.8, .8, NT), rng.uniform(0, 6.28, NT)
# (bắt đầu, độ chậm) từng tiếng "ha"
HA = [(1.1 + .45 * i, 1) for i in range(5)] + [(25.0, 4), (26.7, 4)] + [(29.1 + .45 * i, 1) for i in range(5)]
def nguoi(t):
    m = B = 0; V = .15
    if t < 10.6: V = .15 + .85 * ss(t, .1, .95)
    elif t < 28: V = .8
    else: V = .3 + .7 * ss(t, 28.05, 28.95)
    grp = [h for h in HA if (h[0] < 10 and t < 10.6) or (10 < h[0] < 28 and 10.6 < t < 28) or (h[0] > 28 and t > 28)]
    for h, k in grp:
        u = (t - h) / k; V -= .10 * ss(u, .02, .24)
        m = max(m, ss(u, -.09, .03) * (1 - ss(u, .22, .36))); B = max(B, ss(u, -.01, .07) * (1 - ss(u, .12, .34)))
    if t < 10.6 and t > 3.6: V += .30 * (.5 - .5 * math.cos((t - 3.6) * 1.55))
    if t > 31.3: V += .3 * ss(t, 31.3, 32.4)
    return V, m, B
def Gt(t):
    G = .85 + .06 * math.sin(t * 1.3); G += (.34 - G) * ss(t, 13.7, 14.2); G += (0 - G) * ss(t, 17.2, 17.8); G += (.82 - G) * ss(t, 21.3, 21.9); return G
vr = lambda t: ss(t, 17.7, 18.0) * (1 - ss(t, 21.1, 21.4))
Qt = lambda t: ss(t, 13.8, 14.3) * (1 - ss(t, 17.1, 17.6)) + .30 * vr(t)
TT = np.arange(10, 25, .01); QI = np.cumsum([Qt(x) for x in TT]) * .01
def nhin(loc, to, fov): cam.location = loc; cam.rotation_euler = (Vector(to) - Vector(loc)).to_track_quat('-Z', 'Y').to_euler(); cam.data.angle = math.radians(fov)
def keys(n, **k):
    for q, v in k.items(): O[n].data.shape_keys.key_blocks[q].value = v
CO = [o.name for o in O if o.data and getattr(o.data, 'shape_keys', None) and 'V' in o.data.shape_keys.key_blocks]
def dat(t):
    than = not (10.5 <= t < 24.4); NGUOI.hide_render = not than; TQ.hide_render = than
    if than:
        V, m, B = nguoi(t)
        for n in CO: keys(n, V=V - (.10 * B if n != 'ao' else 0))
        keys('ao', B=B); HONG.default_value = .75 * B if t < 24 or t > 28 else .25 + .6 * B
        i = int(round(m * 8))
        for j in range(10): O[f'dau{j}'].hide_render = j != i
        O['mieng_dong'].hide_render = i > 0; O['luoi'].hide_render = i < 2; O['luoi'].location = (0, -.62, 2.36 - .07 * i / 9 - .02 - .125 * i / 9)
        nh = [2.2, 7.3, 30.9]; bl = min(abs(t - x) for x in nh); z = .108 * max(.08, min(1, bl / .09))
        for n in 'TP': O['mat' + n].scale[2] = z
        dy = .035 * m
        for n in 'TP': O['may' + n].location[2] = dy
        for i in range(NH):
            o = O[f'hn{i}']; s = 0
            for h, k in HA:
                u = (t - h) / k - .028 * (i % 6)
                if 0 < u < .30: w = u / .30; s = .042 * hs[i] * math.sin(math.pi * w)**.7; o.location = (hd[i][0] * .55 * w + .06 * hd[i][1], -.95 - 1.7 * w * hs[i], 2.31 + .34 * hd[i][2] * w + .03 * hd[i][0])
            o.scale = (s, s, s)
        if t < 10.6:
            az = math.radians(-30 + 44 * ss(t, 0, 8.6)); q = ss(t, 8.7, 10.5); d = 16 - 11.9 * q; to = Vector((0, 0, 1.02)).lerp(Vector((0, -.25, 1.45)), min(1, q * 1.15)); f = 34 - 8 * q; el = .10 + .0 * q; az *= 1 - .6 * q
        elif t < 28: u = (t - 24.4) / 3.6; az = math.radians(26 - 12 * u); d = 9.6 - .5 * u; to = Vector((0, -.2, -.42)); f = 32; el = .06
        else: az = math.radians(20 - 26 * ss(t, 27.8, 32.6)); d = 16; to = Vector((0, 0, 1.02)); f = 34; el = .10
        nhin((to[0] + d * math.sin(az) * math.cos(el), to[1] - d * math.cos(az) * math.cos(el), to[2] + d * math.sin(el)), to, f)
    else:
        G = Gt(t); v = vr(t); w = 2 * math.pi * 2.6 * t; keys('tq', G=G, R1=v * (.5 + .5 * math.sin(w)), R2=v * (.5 + .5 * math.sin(w - 1.2)))
        qi = float(np.interp(t, TT, QI)); k = min(1, Qt(t) * 1.6); e = .012 + .42 * G + .085 * v * (.5 + .5 * math.sin(w))
        BZ = [-5, -1.1, -.62, -.24, 0, .16, .27, .40, .56, .72, .86, 1.1, 1.5, 2.2, 5]; BW = [.64, .62, .46, e + .13, e, e, .60, .70, .62, .42 + .15 * G, .36 + .16 * G, .48, .66, .80, .86]
        for i in range(NT):
            u = (tu0[i] + qi * .42) % 1; z = -3.6 + 6.8 * u; rong = max(0, float(np.interp(z, BZ, BW)) - .055)
            x = tx[i] * rong + (.05 * math.sin(tz[i] + 6 * z) if z > .9 else 0); r = .050 * (.7 + .3 * hs[i % NH])
            s = r * k * (1 if i % 10 < 10 * (.35 + .65 * Qt(t)) else 0) * min(1, max(0, (rong + .055) / .06)); o = O[f'ht{i}']; o.location = (x, .06 + .16 * abs(ty[i]), z); o.scale = (s, s, s)
        u = (t - 10.5) / 13.9; d = 11.2 - 1.6 * ss(u, 0, .6); el = math.radians(7); az = math.radians(-16 + 30 * u); to = Vector((0, 0, .12))
        nhin((to[0] + d * math.cos(el) * math.sin(az), to[1] - d * math.cos(el) * math.cos(az), to[2] + d * math.sin(el)), to, 33)
os.makedirs(a.ra, exist_ok=True)
L = [(f't{float(x):05.2f}', float(x)) for x in a.t.split(',')] if a.t else [(f'{i:04d}', i / FPS) for i in range(a.tu + a.lech, a.den, a.buoc)]
for n, t in L:
    fp = os.path.abspath(os.path.join(a.ra, n + '.jpg'))
    if a.t is None and os.path.exists(fp): continue
    dat(t); sc.render.filepath = fp; bpy.ops.render.render(write_still=True); print('XONG', n, flush=True)
