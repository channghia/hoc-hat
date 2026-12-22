# Dựng cảnh 3D bài "Ha" ngắt tiếng: nhân vật kiểu mô hình đồ chơi có ô cửa ngực + thanh quản nhìn từ trên. Ra ha3d.blend
# Trục: x ngang, -y là phía trước mặt, z lên. V=thể tích phổi (0 hết hơi..1 đầy), B=bụng trên nảy vào, G=thanh môn mở, R1/R2=mép dưới/trên dây thanh rung
import bpy, sys, numpy as np
from skimage.measure import marching_cubes
OUT = sys.argv[sys.argv.index('--') + 1] if '--' in sys.argv else sys.argv[1]
bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene
A = lambda *v: np.array(v, float)
# ---------- SDF ----------
def smin(a, b, k): h = np.maximum(k - np.abs(a - b), 0) / k; return np.minimum(a, b) - h * h * h * k / 6
def smax(a, b, k): return -smin(-a, -b, k)
def ell(p, c, r):
    q = p - A(*c); r = A(*r); k0 = np.linalg.norm(q / r, axis=-1); k1 = np.linalg.norm(q / r**2, axis=-1) + 1e-9
    return k0 * (k0 - 1) / k1
def cap(p, a, b, ra, rb=None):
    rb = ra if rb is None else rb; a, b = A(*a), A(*b); ba = b - a
    h = np.clip(((p - a) @ ba) / (ba @ ba), 0, 1); return np.linalg.norm(p - a - h[..., None] * ba, axis=-1) - (ra + (rb - ra) * h)
def box(p, c, h, r):
    q = np.abs(p - A(*c)) - (A(*h) - r); return np.linalg.norm(np.maximum(q, 0), axis=-1) + np.minimum(q.max(-1), 0) - r
def mesh_sdf(f, lo, hi, d):
    ax = [np.arange(lo[i], hi[i] + d, d) for i in range(3)]
    vol = np.stack([f(np.stack(np.meshgrid([x], ax[1], ax[2], indexing='ij'), -1))[0] for x in ax[0]]).astype(np.float32)
    v, fc, _, _ = marching_cubes(vol, 0, spacing=(d, d, d)); return v + A(*lo), fc[:, ::-1]
# ---------- Blender ----------
def mat(name, rgb=None, rough=.45, sss=0., attr=False, coat=0., emit=0., alpha=1.):
    m = bpy.data.materials.new(name); m.use_nodes = True; n = m.node_tree.nodes; b = n['Principled BSDF']
    if rgb: b.inputs['Base Color'].default_value = (*[(c / 255)**2.2 for c in rgb], 1)
    b.inputs['Roughness'].default_value = rough; b.inputs['Coat Weight'].default_value = coat; b.inputs['Coat Roughness'].default_value = .15
    b.inputs['Subsurface Weight'].default_value = sss; b.inputs['Subsurface Radius'].default_value = (.12, .05, .035); b.inputs['Subsurface Scale'].default_value = .6
    if attr:
        a = n.new('ShaderNodeVertexColor'); a.layer_name = 'mau'; m.node_tree.links.new(a.outputs['Color'], b.inputs['Base Color'])
    if emit: b.inputs['Emission Color'].default_value = b.inputs['Base Color'].default_value; b.inputs['Emission Strength'].default_value = emit
    return m
L = lambda r, g, b: A(r, g, b) / 255
def obj(name, v, f, m, col, colors=None, keys=None):
    me = bpy.data.meshes.new(name); me.from_pydata([], [], []) ; me.clear_geometry()
    me.from_pydata(np.asarray(v, float).tolist(), [], [tuple(int(k) for k in q) for q in f]); me.polygons.foreach_set('use_smooth', [True] * len(me.polygons)); me.update()
    if colors is not None:
        a = me.color_attributes.new('mau', 'FLOAT_COLOR', 'POINT'); c = np.ones((len(v), 4)); c[:, :3] = np.clip(colors, 0, 1)**2.2; a.data.foreach_set('color', c.ravel().astype(np.float32))
    me.materials.append(m); o = bpy.data.objects.new(name, me); col.objects.link(o)
    if keys:
        o.shape_key_add(name='goc')
        for k, w in keys.items():
            s = o.shape_key_add(name=k); s.slider_min = -2; s.slider_max = 2; s.data.foreach_set('co', np.asarray(w, np.float32).ravel()); s.value = 0
    return o
def spline(P, n):   # Catmull-Rom qua các điểm
    P = np.asarray(P, float); Q = np.vstack([2 * P[0] - P[1], P, 2 * P[-1] - P[-2]]); out = []
    for i in range(1, len(Q) - 2):
        t = np.linspace(0, 1, n, endpoint=False)[:, None]; a, b, c, d = Q[i - 1:i + 3]
        out.append(.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t**2 + (3 * b - a - 3 * c + d) * t**3))
    return np.vstack(out + [P[-1:]])
def tube(C, r, k=14):
    C = np.asarray(C); n = len(C); T = np.gradient(C, axis=0); T /= np.linalg.norm(T, axis=1)[:, None]; r = np.broadcast_to(r, n).copy()
    U = np.cross(T, A(0.13, .2, 1.)); U /= np.linalg.norm(U, axis=1)[:, None]; W = np.cross(T, U); a = np.linspace(0, 2 * np.pi, k, endpoint=False)
    cc = np.vstack([C[0] - T[0] * r[0] * f for f in (.95, .6)] [::1] + [C] + [C[-1] + T[-1] * r[-1] * f for f in (.6, .95)])
    rr = np.concatenate([[r[0] * .3, r[0] * .8], r, [r[-1] * .8, r[-1] * .3]]); U = np.vstack([U[:1]] * 2 + [U] + [U[-1:]] * 2); W = np.vstack([W[:1]] * 2 + [W] + [W[-1:]] * 2)
    v = (cc[:, None] + rr[:, None, None] * (np.cos(a)[None, :, None] * U[:, None] + np.sin(a)[None, :, None] * W[:, None])).reshape(-1, 3); m = len(cc)
    f = [(i * k + j, i * k + (j + 1) % k, (i + 1) * k + (j + 1) % k, (i + 1) * k + j) for i in range(m - 1) for j in range(k)] + [tuple(range(k))[::-1], tuple(range((m - 1) * k, m * k))]
    return v, f
def coll(n): c = bpy.data.collections.new(n); sc.collection.children.link(c); return c
NG, TQ = coll('nguoi'), coll('thanhquan')
SKIN, SHIRT = L(250, 205, 165), L(150, 200, 228)
mSkin = mat('da', rough=.5, sss=.25, attr=True); mAo = mat('ao', rough=.7, attr=True)
mDen = mat('mat', (48, 30, 26), .18, coat=.6); mXuong = mat('xuong', rough=.4, sss=.1, attr=True)
mPhoi = mat('phoi', rough=.32, sss=.2, attr=True, coat=.3); mCo = mat('co', rough=.35, sss=.1, attr=True, coat=.3)
mTim = mat('tim', (214, 60, 62), .28, .15, coat=.4); mSun = mat('sun', (186, 214, 230), .3, .1, coat=.3)
mLuoi = mat('luoi', (232, 110, 120), .3, .2, coat=.4)
# ---------- đầu: 10 mức há miệng ----------
def head(p, m):
    d = smin(ell(p, (0, .05, 3.15), (.95, .98, 1.17)), ell(p, (0, -.13, 2.46 - .13 * m), (.70, .72, .70 + .03 * m)), .45)
    d = smin(d, smax(cap(p, (0, .14, 2.3), (0, .1, .8), .40, .46), 1.15 - p[..., 2], .03), .22)
    q = p.copy(); q[..., 0] = np.abs(q[..., 0])
    ear = smax(ell(q, (.96, .1, 2.92), (.13, .2, .29)), -ell(q, (1.08, -.02, 2.93), (.09, .11, .18)), .06)
    d = smin(d, ear, .07); d = smin(d, ell(p, (0, -.99, 2.80), (.075, .11, .10)), .09)
    d = smax(d, -box(p, (0, -.42, 1.42), (.21, .33, .30), .19), .06)       # ô cửa ở cổ
    if m > 0: d = smax(d, -mieng(p, m), .035)
    return d
def mieng(p, m): return ell(p, (0, -.80, 2.36 - .07 * m), (.15 + .07 * m, .42, .02 + .15 * m))
for i in range(10):
    m = i / 9; v, f = mesh_sdf(lambda p: head(p, m), (-1.25, -1.25, .85), (1.25, 1.2, 4.45), .03)
    c = np.tile(SKIN, (len(v), 1)); bl = sum(np.exp(-(((v[:, 0] - s * .52) / .17)**2 + ((v[:, 2] - 2.58) / .11)**2)) for s in (1, -1)) * (v[:, 1] < -.3); c += (L(246, 150, 140) - c) * (bl * .55)[:, None]
    if m > 0: w = np.clip(1 - mieng(v, m) / .02, 0, 1) * (v[:, 1] > -.80); c += (L(120, 34, 40) - c) * w[:, None]
    w = np.clip(1 - (box(v, (0, -.42, 1.42), (.21, .33, .30), .19)) / .02, 0, 1) * (v[:, 1] > -.27); c += (L(236, 150, 140) - c) * w[:, None]
    obj(f'dau{i}', v, f, mSkin, NG, c)
def mat_da(x, z, m=0):
    y = np.linspace(-1.4, 0, 2801); d = head(np.stack([np.full_like(y, x), y, np.full_like(y, z)], -1), m); return y[np.argmax(d < 0)]
def ball(r=1., n=32):
    th, ph = np.linspace(0, np.pi, n), np.linspace(0, 2 * np.pi, 2 * n, endpoint=False); v = [(r * np.sin(a) * np.cos(b), r * np.sin(a) * np.sin(b), r * np.cos(a)) for a in th for b in ph]; k = 2 * n
    return A(*v).reshape(-1, 3), [(i * k + j, (i + 1) * k + j, (i + 1) * k + (j + 1) % k, i * k + (j + 1) % k) for i in range(n - 1) for j in range(k)]
bv, bf = ball()
for s, n in ((1, 'T'), (-1, 'P')):
    o = obj('mat' + n, bv, bf, mDen, NG); o.location = (s * .42, mat_da(s * .42, 2.98) + .015, 2.98); o.scale = (.068, .04, .108); o.rotation_euler = (0, 0, s * .42)
    P = [(s * x, mat_da(s * x, z) + .0, z) for x, z in ((.24, 3.27), (.33, 3.345), (.44, 3.365), (.55, 3.34), (.64, 3.27))]; v, f = tube(spline(P, 8), .022); obj('may' + n, v, f, mDen, NG)
P = [(x, mat_da(x, 2.36 + .12 * x * x / .04 * .22) + .004, 2.36 + .12 * x * x / .04 * .22) for x in np.linspace(-.19, .19, 9)]; v, f = tube(spline(P, 5), .017); obj('mieng_dong', v, f, mDen, NG)
o = obj('luoi', bv, bf, mLuoi, NG); o.scale = (.15, .22, .07)
# ---------- áo + tay ----------
AXT = A(.47, -.04, -.97); AXT /= np.linalg.norm(AXT)
LO = lambda p: ell(p, (0, .02, 1.50), (.56, .54, .42))
def ao_ngoai(p):
    q = p.copy(); q[..., 0] = np.abs(q[..., 0])
    d = box(p, (0, .04, -.55), (1.17 , .74, 1.35), .5)
    d = smin(d, cap(q, (.15, .1, .98), (1.12, .08, .62), .40, .40), .3)
    e = (q - A(1.62, .04, -.42)) @ AXT; t = smax(cap(q, (1.15, .08, .55), (1.62, .04, -.42), .40, .37), e - .02, .05)
    t = smax(t, -smax(cap(q, (1.4, .06, 0), (1.9, .02, -1), .29), -(e + .3), .03), .04)   # tay áo rỗng ở gấu
    return smin(d, t, .12)
WIN = lambda p: ((np.abs(p[..., 0]) / .97)**2.6 + (np.abs(p[..., 2] + .13) / .90)**2.6)**(1 / 2.6) - 1
def ao(p):
    q = p.copy(); q[..., 0] = np.abs(q[..., 0]); d = ao_ngoai(p)
    d = smax(d, -LO(p), .05)
    cua = smax(np.maximum(d + .09, p[..., 1] - .38), WIN(p) * .9, .06); cua = np.minimum(cua, smax(smax(p[..., 1] + .3, ao_ngoai(p) - .3, .02), WIN(p) * .9, .02))
    return smax(d, -cua, .07)
v, f = mesh_sdf(ao, (-2.153, -.857, -2.004), (2.15, .95, 1.5), .03)
w = (np.clip((-ao_ngoai(v) - .03) / .03, 0, 1) * (WIN(v) < .06) * (v[:, 1] < .5) * (LO(v) > .03))[:, None]; c = SHIRT * (1 - w) + L(246, 214, 200) * w
fr = np.clip(-v[:, 1] / .5, 0, 1)
bg = np.exp(-(v[:, 0] / .62)**2 - ((v[:, 2] + 1.30) / .27)**2) * fr
kV = v.copy(); kV[:, 1] -= .10 * bg; nx = np.exp(-((v[:, 2] + .3) / .9)**2); kV[:, 0] += .035 * np.sign(v[:, 0]) * nx * np.clip(np.abs(v[:, 0]), 0, 1); kV[:, 1] -= .03 * nx * fr
kB = v.copy(); kB[:, 1] += .12 * bg
AO = obj('ao', v, f, mAo, NG, c, {'V': kV, 'B': kB})
a = AO.data.color_attributes.new('hong', 'FLOAT_COLOR', 'POINT'); h = np.ones((len(v), 4)); h[:, :3] = np.exp(-(v[:, 0] / .42)**2 - ((v[:, 2] + 1.32) / .17)**2)[:, None] * (v[:, 1:2] < -.3); a.data.foreach_set('color', h.ravel().astype(np.float32))
nt = mAo.node_tree; N = nt.nodes; pb = N['Principled BSDF']; va = N.new('ShaderNodeVertexColor'); va.layer_name = 'hong'; mu = N.new('ShaderNodeMath'); mu.operation = 'MULTIPLY'; mu.name = 'HONG'; mu.inputs[1].default_value = 0
mx = N.new('ShaderNodeMix'); mx.data_type = 'RGBA'; src = pb.inputs['Base Color'].links[0].from_socket; nt.links.new(va.outputs['Color'], mu.inputs[0]); nt.links.new(mu.outputs[0], mx.inputs['Factor']); nt.links.new(src, mx.inputs['A']); mx.inputs['B'].default_value = (.95, .12, .32, 1); nt.links.new(mx.outputs['Result'], pb.inputs['Base Color'])
v, f = mesh_sdf(lambda p: np.minimum(cap(p, (1.38, .06, .1), (1.88, .0, -1.12), .245, .20), smin(cap(p, (1.62, .03, -.5), (1.88, 0, -1.12), .235, .19), ell(p, (1.93, -.02, -1.34), (.2, .2, .26)), .12)), (1.0, -.4, -1.8), (2.3, .45, .45), .03)
for s in (1, -1): obj(f'tay{s}', v * A(s, 1, 1), f if s > 0 else f[:, ::-1], mSkin, NG, np.tile(SKIN, (len(v), 1)))
v, f = mesh_sdf(lambda p: smax(np.abs(LO(p)) - .06, np.abs(ao_ngoai(p)) - .055, .06), (-.75, -.75, .9), (.75, .8, 1.6), .015); obj('co_ao', v, f, mAo, NG, np.tile(SHIRT * .93, (len(v), 1)))
# ---------- lồng ngực ----------
no = lambda v, V=1: np.stack([v[:, 0] * (1 + .045 * V), v[:, 1] * (1 + .05 * V), v[:, 2] + .035 * V * np.clip((.9 - v[:, 2]), 0, 1)], -1)   # sườn nâng và mở khi hít
RX = [.60, .76, .86, .91, .93, .93, .91, .88, .80]
sup = {}
for i, rx in enumerate(RX):
    z = .60 - .185 * i; zs = .52 - .125 * i
    P = [(.98 * rx, .24, z + .10), (rx, .02, z + .04), (.95 * rx, -.25, z - .04), (.72 * rx, -.46, z - .11), (.48 * rx, -.55, z - .11)]
    if i < 7: P += [(max(.25 * rx, .16), -.585, (z - .1 + zs * 1.6) / 2.6 if i > 2 else (z + zs) / 2 - .02), (.09, -.60, zs)]
    else: j = sup[i - 1]; P[-1] = (.55 * rx, -.52, z - .06); P += [(.42 * rx, -.55, z + .06), tuple(j)]
    C = spline(P, 10); sup[i] = C[int(len(C) * .8)]
    for s in (1, -1):
        v, f = tube(C * A(s, 1, 1), .040); t = np.repeat(np.r_[0, 0, np.linspace(0, 1, len(C)), 1, 1], 14); g = np.clip((t - 4 / (len(P) - 1)) / .02 + .5, 0, 1)[:, None]
        obj(f'suon{i}{s}', v, f, mXuong, NG, L(244, 228, 200) * (1 - g) + L(188, 212, 232) * g, {'V': no(v)})
v, f = mesh_sdf(lambda p: smin(smin(box(p, (0, -.60, .52), (.15, .05, .15), .05), box(p, (0, -.61, .10), (.085, .045, .36), .045), .08), ell(p, (0, -.59, -.31), (.045, .035, .12)), .06), (-.25, -.75, -.5), (.25, -.45, .75), .015)
obj('uc', v, f, mXuong, NG, np.tile(L(244, 228, 200), (len(v), 1)), {'V': no(v)})
def hoanh(x, y, V):   # mặt trên cơ hoành: vòm; hít vào thì hạ
    r2 = np.clip((x / .90)**2 + ((y + .02) / .56)**2, 0, 1); top = -.30 - .30 * V; ed = -1.0 - .02 * V
    return ed + (top - ed) * (1 - r2)**.42 + (.055 * np.exp(-((x + .42) / .24)**2) + .03 * np.exp(-((x - .42) / .24)**2)) * (1 - r2)
r, th = np.meshgrid(np.sin(np.linspace(0, np.pi / 2, 50)), np.linspace(0, 2 * np.pi, 120, endpoint=False), indexing='ij'); X, Y = (.90 * r * np.cos(th)).ravel(), (.56 * r * np.sin(th) - .02).ravel()
dv = lambda V: np.stack([X * (1 + .045 * V), Y * (1 + .05 * V), hoanh(X, Y, V)], -1); F = [(i * 120 + j, (i + 1) * 120 + j, (i + 1) * 120 + (j + 1) % 120, i * 120 + (j + 1) % 120) for i in range(49) for j in range(120)]
rr = np.sqrt((X / .9)**2 + (Y / .56)**2); w = np.clip((rr - .45) / .25, 0, 1)[:, None]; soi = (.5 + .5 * np.sin(np.arctan2(Y / .56, X / .9) * 46))[:, None]
obj('hoanh', dv(0), F, mCo, NG, L(240, 190, 180) * (1 - w) + (L(214, 82, 78) * soi + L(196, 66, 66) * (1 - soi)) * w, {'V': dv(1)})
TIM = lambda p: smin(ell(p, (.20, -.33, .0), (.25, .19, .23)), ell(p, (.33, -.35, -.17), (.16, .15, .18)), .12)
for s, n in ((-1, 'P'), (1, 'T')):
    def lung(p):
        d = ell(p, (s * .44, -.08, -.02), (.385, .40, .80)); d = smax(d, (hoanh(p[..., 0], p[..., 1], 0) + .025 - p[..., 2]) * .6, .05)
        d = smax(d, .07 - s * p[..., 0], .06); g = p.copy(); g[..., 1] = np.maximum(g[..., 1], -.33); d = smax(d, -(TIM(g) - .03), .05)
        e = (p @ A(0, .55, .83)) + .27; d = d + .022 * np.exp(-(e / .016)**2)
        if s < 0: e = p[..., 2] - .12; d = d + .022 * np.exp(-(e / .016)**2) * (p[..., 1] < -.05)
        return d
    v, f = mesh_sdf(lung, (-.95 if s < 0 else 0, -.65, -1.05), (0 if s < 0 else .95, .45, .85), .02)
    y0 = hoanh(v[:, 0], v[:, 1], 0); k = np.clip((.75 - v[:, 2]) / np.maximum(.75 - y0, .2), 0, 1); w = no(v); w[:, 2] = v[:, 2] + k * (hoanh(v[:, 0], v[:, 1], 1) - y0) + .01
    c = L(244, 158, 164) * np.ones((len(v), 1)); obj('phoi' + n, v, f, mPhoi, NG, c, {'V': w})
v, f = mesh_sdf(TIM, (-.2, -.6, -.45), (.5, -.05, .3), .02); obj('tim', v, f, mTim, NG)
v, f = tube(spline([(.10, -.28, .1), (.08, -.30, .34), (.16, -.22, .44), (.25, -.08, .36)], 10), .06); obj('dmc', v, f, mTim, NG)
KQY = lambda z: np.interp(z, [.9, 1.0, 1.28, 1.36], [-.04, -.06, -.18, -.20])
# khí quản + sụn giáp trong ô cửa cổ
v, f = tube(np.stack([np.zeros(60), KQY(np.linspace(1.95, .45, 60)), np.linspace(1.95, .45, 60)], -1), .088); obj('kq', v, f, mPhoi, NG, np.tile(L(240, 160, 160), (len(v), 1)))
for i in range(11):
    a = np.linspace(-np.pi * 1.12, np.pi * .12, 24); v, f = tube(np.stack([.095 * np.cos(a), KQY(1.29 - .072 * i) + .095 * np.sin(a), np.full(24, 1.29 - .072 * i)], -1), .023, 10); obj(f'vong{i}', v, f, mSun, NG)
def giap(p):   # sụn giáp: hai tấm gặp nhau phía trước, khuyết chữ V
    q = p.copy(); q[..., 0] = np.abs(q[..., 0]); n = A(.80, -.60, 0); d = np.abs((q - A(0, -.34, 0)) @ n) - .03; d = smax(d, box(p, (0, -.24, 1.475), (.17, .14, .125), .03), .02)
    return smax(d, -(ell(p, (0, -.34, 1.62), (.05, .12, .09))), .02)
v, f = mesh_sdf(giap, (-.22, -.42, 1.3), (.22, -.05, 1.65), .006); obj('giap', v, f, mSun, NG)
# bệ
mBe = mat('be', (250, 240, 222), .5); th = np.linspace(0, 2 * np.pi, 120, endpoint=False); pr = [(0, -1.88), (2.0, -1.88), (2.07, -1.91), (2.10, -1.98), (2.10, -2.2), (0, -2.2)]
v = np.array([(a * np.cos(t), .62 * a * np.sin(t), z) for a, z in pr for t in th]); f = [(i * 120 + j, (i + 1) * 120 + j, (i + 1) * 120 + (j + 1) % 120, i * 120 + (j + 1) % 120) for i in range(5) for j in range(120)]; o = obj('be', v, f, mBe, NG)
# ---------- thanh quản nhìn từ trên (+y = trước) ----------
nph = 480; ph = np.linspace(0, 2 * np.pi, nph, endpoint=False); cs, sn = np.cos(ph), np.sin(ph)
def mep(G, dx=0.):   # đường mép dây thanh; s=0 ở mép trước, s≈0,65 mỏm thanh, s=1 mép sau
    ye = np.sign(sn) * np.abs(sn)**.55 * 1.0; ye = np.where(np.abs(cs) < .02, np.sign(sn), ye); s = (1 - ye) / 2
    e = np.where(s < .65, s / .65, 1 - .55 * (np.clip(s - .65, 0, 1) / .35)**2); hinh = np.sin(np.pi * np.clip(s / .68, 0, 1))
    x = (.004 + .50 * G * e * np.clip(np.abs(cs) / .12, 0, 1)**.5 + dx * hinh) * np.sign(cs) * np.clip(np.abs(cs) / .02, 0, 1); return np.stack([x, ye], -1), s
RINGS = [(-1, -4.5), (-1, -2.4), (-1, -1.3), (-.55, -.62), (-.12, -.26), (0, -.10), (0, 0), (.10, .05), (.26, .03), (.40, -.06), (.50, -.10), (.55, .04), (.50, .24), (.60, .36), (.78, .46), (.98, .92), (1.08, 1.0), (1.22, .82), (1.5, .15), (1.9, .1), (2.6, .9), (4.5, 2.6)]
el = np.stack([1.12 * cs, 1.42 * sn - .05], -1); tr = np.stack([.62 * cs, .62 * sn - .12], -1)
def tq(G, d1=0., d2=0.):
    R = []
    for i, (l, z) in enumerate(RINGS):
        E, s = mep(G, d1 if i in (4, 5) else d2 if i in (6, 7) else 0.)
        xy = E * (1 + l) - tr * l if l < 0 else E * max(1 - l, 0) + el * l
        zz = np.full(nph, z)
        if .9 < l < 1.3: zz += .35 * np.clip(sn, 0, 1)**2
        R.append(np.column_stack([xy, zz]))
    R = np.stack(R); t = np.linspace(0, len(RINGS) - 1, (len(RINGS) - 1) * 9 + 1); i = np.minimum(t.astype(int), len(RINGS) - 2); u = (t - i)[:, None, None]
    a, b, c, d = R[np.maximum(i - 1, 0)], R[i], R[i + 1], R[np.minimum(i + 2, len(R) - 1)]
    v = .5 * (2 * b + (c - a) * u + (2 * a - 5 * b + 4 * c - d) * u**2 + (3 * b - a - 3 * c + d) * u**3)
    v[..., 2] += (.05 * np.sin(v[..., 2] * 16)) * 0
    m = (v[..., 2] < -1.0); v[..., :2] = np.where(m[..., None], (v[..., :2] - A(0, -.12)) * (1 + .06 * np.sin(v[..., 2:3] * 17)) + A(0, -.12), v[..., :2])
    xa = .24 + .30 * G; hi = np.clip((t - 13) / 2, 0, 1)[:, None]
    for q in (1, -1): v[..., 2] += hi * (.62 * np.exp(-((v[..., 0] - q * xa)**2 + (v[..., 1] + 1.36)**2) / .04) + .25 * np.exp(-((v[..., 0] - q * (xa + .42))**2 + (v[..., 1] + 1.08)**2) / .035))
    return v.reshape(-1, 3), t, s
v0, t, s = tq(0.); T, S = np.meshgrid(t, s, indexing='ij'); T, S = T.ravel(), S.ravel(); n = len(t)
Fq = [(i * nph + j, i * nph + (j + 1) % nph, (i + 1) * nph + (j + 1) % nph, (i + 1) * nph + j) for i in range(n - 1) for j in range(nph)]
hong = L(236, 134, 134); c = np.tile(hong, (len(T), 1)); w = (np.clip((T - 3.2) / 1.2, 0, 1) * np.clip((9.3 - T) / 1.2, 0, 1) * np.clip((.74 - S) / .10, 0, 1))[:, None]; c = c * (1 - w) + L(252, 243, 232) * w
w = np.clip((3.5 - T) / 2, 0, 1)[:, None]; c = c * (1 - w) + L(150, 50, 60) * w; w = np.clip((T - 13.5) / 2, 0, 1)[:, None]; c = c * (1 - w) + L(242, 156, 150) * w; w = np.clip((T - 15.5) / 3, 0, 1)[:, None]; c = c * (1 - w) + L(186, 84, 92) * w
mNiem = mat('niem', rough=.24, sss=.22, attr=True, coat=.5)
obj('tq', v0, Fq, mNiem, TQ, c, {'G': tq(1.)[0], 'R1': tq(0., .036, 0.)[0], 'R2': tq(0., 0., .036)[0]})
def nap(p):   # nắp thanh quản: phiến cong hình lá
    b = np.clip((p[..., 2] - .75) / 1.05, 0, 1); yy = 1.52 + .34 * b - .55 * p[..., 0]**2 * b - .12 * np.sin(np.pi * b)
    return smax(np.abs(p[..., 1] - yy) * .85 - .055, (np.sqrt((p[..., 0] / .62)**2 + ((p[..., 2] - 1.12) / .72)**2 + 1e-9) - 1) * .6, .09)
v, f = mesh_sdf(nap, (-.8, .9, .3), (.8, 2.2, 2.0), .02); obj('nap', v, f, mNiem, TQ, np.tile(L(248, 186, 170), (len(v), 1)))
obj('day', *(lambda q: (q[0] * A(.8, .8, .01) + A(0, -.12, -4.3), q[1]))(ball(1, 16)), mat('toi', (50, 14, 20), .9), TQ)
# ---------- hạt hơi ----------
mHoi = mat('hoi', (120, 196, 240), .15, coat=.5, emit=.35); rng = np.random.default_rng(3); bv2, bf2 = ball(1, 12); me = None
for n_, col, k in (('hn', NG, 26), ('ht', TQ, 70)):
    for i in range(k):
        if me is None: o = obj(f'{n_}{i}', bv2, bf2, mHoi, col); me = o.data
        else: o = bpy.data.objects.new(f'{n_}{i}', me); col.objects.link(o)
        o.scale = (0, 0, 0)
# ---------- ánh sáng, phông, máy quay ----------
W = bpy.data.worlds.new('w'); sc.world = W; W.use_nodes = True; W.node_tree.nodes['Background'].inputs[0].default_value = (1, .955, .89, 1); W.node_tree.nodes['Background'].inputs[1].default_value = .55
def den(n, loc, to, sz, e, rgb, col):
    l = bpy.data.lights.new(n, 'AREA'); l.size = sz; l.energy = e; l.color = rgb; o = bpy.data.objects.new(n, l); col.objects.link(o); o.location = loc
    from mathutils import Vector; o.rotation_euler = (Vector(to) - Vector(loc)).to_track_quat('-Z', 'Y').to_euler(); return o
den('chinh', (-4.5, -6.5, 7), (0, 0, .8), 3.2, 620, (1, .95, .88), NG); den('phu', (6, -5, 2.5), (0, 0, .5), 4, 190, (.85, .93, 1), NG); den('vien', (3, 3.5, 6.5), (0, 0, 2), 2.5, 420, (1, .9, .8), NG); den('ruot', (0, -7, .3), (0, 0, 0), 1.6, 90, (1, .95, .92), NG)
den('t1', (-3, -2.5, 6), (0, 0, 0), 1.8, 260, (1, .95, .9), TQ); den('t2', (3.5, 2, 5), (0, 0, 0), 2, 110, (.85, .92, 1), TQ); den('t3', (0, -.8, 7), (0, -.1, -1), .7, 90, (1, .97, .95), TQ)
mP = mat('phong', (250, 238, 214), .9); yy = [(-18, -2.2), (9, -2.2)] + [(9 + 4 * np.sin(q), -2.2 + 4 * (1 - np.cos(q))) for q in np.linspace(.1, np.pi / 2, 14)] + [(13, 26)]
v = [(x, y, z) for y, z in yy for x in (-40, 40)]; obj('phong', v, [(2 * i, 2 * i + 1, 2 * i + 3, 2 * i + 2) for i in range(len(yy) - 1)], mP, NG)
cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam')); sc.collection.objects.link(cam); sc.camera = cam
bpy.ops.wm.save_as_mainfile(filepath=OUT, compress=True); print('OK', OUT)
