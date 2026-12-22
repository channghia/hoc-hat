# Phim "Dây thanh không phải sợi dây". python render2.py day.blend thư_mục [--gpu --pct 67 --spp 28 --t 1,2 --tu 0 --den N]. Dùng chung khung sườn với ../3d-ha/render.py (đã chép phần cần vào render_goc.py)
import os, sys, math
exec(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'render_goc.py')).read())
S = [0.0, 8.3, 14.3, 24.3, 35.3, 46.3, 59.3]; HET = 72.0   # đầu mỗi cảnh, giây
NUA = list(O['nua'].children); NUAM = []
for o in NUA:   # vật liệu riêng cho nửa trước để làm mờ
    m_ = o.data.materials[0].copy(); o.data.materials[0] = m_; NUAM.append(m_); o.visible_shadow = o.visible_diffuse = False
GTM = O['nua_giap'].data.materials[0].node_tree.nodes['Principled BSDF'].inputs['Base Color']; GT0 = list(GTM.default_value); GT1 = list(bpy.data.materials['sun2'].node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value)
SZ, SX = sc.get('sz', 1.), sc.get('sx', 1.); DH = 2.56 * (1 - SZ); TAM = 1.05; XA = .75   # tỉ lệ đầu, tâm nhìn, khoảng cách máy quay
BO = {n: bpy.data.collections[n] for n in ('nguoi', 'thanhquan', 'ben', 'vi')}
for i in range(NH): O[f'hn{i}'].scale = (0, 0, 0)
CS = [o.name for o in BO['ben'].objects if o.data and getattr(o.data, 'shape_keys', None)]
NAPA, NAPC = [bpy.data.materials[k].node_tree.nodes['NAP'].inputs[1] for k in ('nap_ao', 'nap_co')]
LCO, LNM = [bpy.data.materials['niem'].node_tree.nodes[k].inputs[1] for k in ('LCO', 'LNM')]
rn = np.random.default_rng(9); hv = rn.uniform(0, 1, (60, 4))
def mo(x, a, b, c, d): return ss(x, a, b) * (1 - ss(x, c, d))
def quy(to, d, az, el, f): nhin((to[0] + d * math.sin(az) * math.cos(el), to[1] - d * math.cos(az) * math.cos(el), to[2] + d * math.sin(el)), to, f)
def nguoi2(t, m=0., V=.4, nham=0., bong=1., day=1., rung=0., mini=0., Gm=.6, Rm=0.):
    for n in CO: keys(n, V=V)
    keys('ao', B=0); HONG.default_value = 0; i = int(round(m * 8))
    for j in range(10): O[f'dau{j}'].hide_render = j != i
    O['mieng_dong'].hide_render = i > 0; O['luoi'].hide_render = i < 2; O['luoi'].location = (0, .1 - .72 * SX, 1.76 + (.58 - .195 * i / 9) * SZ)
    chop = max(max(0, 1 - abs(t - x) / .09) for x in (11.2, 66.5, 71.4)); z = .108 * (.5 + .5 * SX) * max(.09, (1 - nham) * (1 - chop))
    for n in 'TP': O['mat' + n].scale[2] = z; O['may' + n].location[2] = .03 * m - .015 * nham
    for n, r, sy, a in (('b2', .09, .4, 0), ('b1', .15, .4, .15), ('b0', .88, .10, .3)): k = ss(bong, a, a + .55) * (1 + .0 * t); k = max(k, .001); O[n].scale = (r * k, r * k * sy, r * k); O[n].hide_render = bong < .02
    sd = max(day * ss(bong, .7, 1), .001); O['soi'].scale = (sd, 1, sd)
    for n in ('day0', 'day1', 'chot0', 'chot1'): O[n].hide_render = sd < .01
    w = 2 * math.pi * 5.3 * t; keys('day0', R=rung * math.sin(w)); keys('day1', R=rung * math.sin(w * 1.13 + 1))
    q = max(mini * ss(bong, .7, 1), .001); O['mini'].scale = (.40 * q, .10, .40 * q); O['mini'].hide_render = q < .01; w = 2 * math.pi * 3 * t; keys('mini', G=Gm, R1=Rm * (.5 + .5 * math.sin(w)), R2=Rm * (.5 + .5 * math.sin(w - 1.2)))
def tq2(t, G, v, Q, qi, u, w=0.):
    keys('tq', G=G, R1=v * (.5 + .5 * math.sin(w)), R2=v * (.5 + .5 * math.sin(w - 1.2))); k = min(1, Q * 1.6); e = .012 + .42 * G + .085 * v * (.5 + .5 * math.sin(w))
    BZ = [-5, -1.1, -.62, -.24, 0, .16, .27, .40, .56, .72, .86, 1.1, 1.5, 2.2, 5]; BW = [.64, .62, .46, e + .13, e, e, .60, .70, .62, .42 + .15 * G, .36 + .16 * G, .48, .66, .80, .86]
    for i in range(NT):
        uu = (tu0[i] + qi * .42) % 1; z = -3.6 + 6.8 * uu; rg = max(0, float(np.interp(z, BZ, BW)) - .055); s = .050 * (.7 + .3 * hs[i % NH]) * k * (1 if i % 10 < 6 else 0) * min(1, max(0, (rg + .055) / .06))
        o = O[f'ht{i}']; o.location = (tx[i] * rg, .06 + .16 * abs(ty[i]), z); o.scale = (s, s, s)
    mo_ = 1 - ss(t, 15.0, 16.7); an = mo_ < .004   # nửa TRƯỚC mờ dần, lộ mặt cắt bên trong
    for o in NUA: o.hide_render = an
    for m_ in NUAM: m_.node_tree.nodes['Principled BSDF'].inputs['Alpha'].default_value = mo_
    GTM.default_value = [a_ + (b_ - a_) * ss(t, 14.7, 15.8) for a_, b_ in zip(GT0, GT1)]   # sụn giáp đổi dần từ trắng (hình trong cổ) sang xanh (màu mặt cắt)
    ng = mo(t, 14.5, 15.5, 16.3, 17.6); az0 = -14 + 26 * u; az0 = az0 * ss(t, 14.6, 17.6) if t < 17.6 else az0
    quy(Vector((0, 0, .12)), 10.4 - 1.0 * ss(u, .3, 1) + .6 * ng, math.radians(az0 + 30 * ng), math.radians(7 + 4 * ng), 33)
def dat2(t):
    c = sum(t >= x for x in S) - 1; col = {0: 'nguoi', 1: 'nguoi', 2: 'thanhquan', 3: 'thanhquan', 4: 'ben', 5: 'vi', 6: 'nguoi'}[c]
    for n, k in BO.items(): k.hide_render = n != col
    NAPC.default_value = .94 * ss(t, 10.7, 12.6) if t < 30 else .94; NAPA.default_value = 0   # chỉ da cổ trong suốt dần; áo luôn kín
    if c < 2:
        nguoi2(t, V=.35 + .25 * math.sin(t * 1.2), nham=mo(t, .5, .9, 8.6, 8.9), bong=ss(t, 2.2, 3.4) * (1 - ss(t, 11.0, 11.7)), day=ss(t, 4.0, 4.7) * (1 - ss(t, 10.2, 11.3)), rung=mo(t, 5.2, 5.8, 9.6, 10.4))
        q = ss(t, 10.9, 14.2); az = math.radians(-10 + 14 * ss(t, 0, 12)) * (1 - .6 * q); O['bong'].rotation_euler = (0, 0, az)
        quy(Vector((0, 0, TAM)).lerp(Vector((0, -.25, 1.45)), q), 16 * XA - (16 * XA - 4.1) * q, az, .07, 34 - 8 * q)
    elif c == 2:
        LCO.default_value = .85 * mo(t, 17.6, 18.1, 19.3, 19.9); LNM.default_value = .9 * mo(t, 19.5, 20.0, 21.4, 22.0)
        G = .45 + .4 * ss(t, 21.0, 21.6) - .85 * ss(t, 22.1, 22.7) + .5 * ss(t, 23.2, 23.8); tq2(t, G, 0, 0, 0, (t - S[2]) / (S[4] - S[2]))
    elif c == 3:
        LCO.default_value = LNM.default_value = 0; G = .02 + .48 * (1 - ss(t, 24.6, 25.6)); q = ss(t, 26.2, 26.8)
        w = -math.pi / 2 + math.pi * (ss(t, 27.3, 28.2) + ss(t, 28.9, 29.7)) + 2 * math.pi * 2.6 * max(0, t - 30.5)   # một nhịp thật chậm theo lời, rồi rung liên tục
        tq2(t, G, 1.25 * ss(t, 25.6, 26.4), .5 * q, max(0, t - 26.2) * .5, (t - S[2]) / (S[4] - S[2]), w)
    elif c == 4:
        k = .55 * ss(t, 39.2, 40.8) + .45 * ss(t, 41.2, 43.2); f = 2.2 + 2.4 * k; ph = 2 * math.pi * 2.2 * (t - 35) + (2 * math.pi * 2.4 * max(0, t - 39.3) * k)
        for n in CS: keys(n, S=k)
        for s_ in (1, -1): keys(f'nepb{s_}', R=(.5 + .5 * math.sin(ph)) * (1 - .45 * k))
        x_ = ss(t, 35.6, 37.4); y_ = ss(t, 44.9, 46.4); D_ = (6.95 + 2.65 * x_) * (2.3 / 9.6)**y_; W_ = (D_ - 9.6) / (2.3 - 9.6) if y_ > 0 else 0
        quy(Vector((0, -.02, .66 - .54 * x_)).lerp(Vector((-.07, -.27, .70)), W_), D_, math.radians((-68 - 3 * math.sin((t - 35) * .25)) * x_ - 12 * y_), math.radians(7 + 9 * x_ - 10 * y_), 30)   # xoay sang bên; cuối cảnh tiến sát nếp đang căng
    elif c == 5:
        u = (t - S[5]) / (S[6] - S[5]); x = 2.2 * math.sin(2 * math.pi * (t - 46.3) / 6.0); O['vio'].rotation_euler = (0, 0, -.10); b = 1 - ss(t, 55.2, 56.4)
        O['vi_keo'].location = (x, .22, .80); O['vi_keo'].scale = (max(b, .001),) * 3
        for n in ('canvi', 'longvi', 'goc'): O[n].hide_render = b < .02
        for i in range(4): keys(f'dv{i}', R=(1 if i == 2 else .12) * ss(t, 47.3, 48.8) * math.sin(2 * math.pi * 7.3 * t))
        h = ss(t, 55.3, 56.4)
        for i in range(60):
            uu = (hv[i][0] + (t - 55) * .28) % 1; o = O[f'hv{i}']; s = .075 * h * (.6 + .4 * hv[i][3]) * min(1, 4 * uu * (1 - uu) * 1.6); o.location = (-3.0 + 6.0 * uu, .30 + .32 * (hv[i][1] - .5) + .18 * math.sin(6 * uu + 6 * hv[i][2]), .92 + .35 * hv[i][2]); o.scale = (s, s, s)
        quy(Vector((-.12 + .12 * u, .95, .2)), 12.6 - .6 * u, math.radians(-6 + 12 * u), math.radians(58), 36)
        e = ss(t, 46.75, 49.0)
        if e < 1:   # mở cảnh: sát một dây đàn đang nằm ngang đúng chỗ của nếp, rồi lùi và xoay ra cả cây đàn
            bpy.context.view_layer.update(); M = O['vio'].matrix_world; p0 = M @ Vector((.045, 1.35, .69)); X0 = (M.to_3x3() @ Vector((0, 1, 0))).normalized(); Z0 = Vector((0, 0, 1)); Y0 = Z0.cross(X0)
            from mathutils import Matrix
            q0 = Matrix((X0, Y0, Z0)).transposed().to_quaternion(); q1 = cam.rotation_euler.to_quaternion(); d1 = 12.6 - .6 * u; t1 = cam.location - q1 @ Vector((0, 0, d1)); d = .62 * (d1 / .62)**e; w = (d - .62) / (d1 - .62); qq = q0.slerp(q1, e); cam.location = p0.lerp(t1, w) + qq @ Vector((0, 0, d)); cam.rotation_euler = qq.to_euler()
    else:
        a = mo(t, 69.3, 69.45, 70.8, 71.0); nguoi2(t, m=.75 * a, V=.35 + .5 * mo(t, 68.6, 69.2, 69.4, 71.0), nham=1 - ss(t, 60.2, 60.5), bong=ss(t, 59.6, 60.6), day=0, mini=ss(t, 60.4, 61.2), Gm=.7 * (1 - mo(t, 69.1, 69.35, 71.0, 71.3)), Rm=a)
        az = math.radians(4 - 8 * ss(t, 59, 73)); O['bong'].rotation_euler = (0, 0, az); quy(Vector((0, 0, TAM)), 15.4 * XA + .7 * ss(t, 59, 73), az, .07, 34)
if __name__ == '__main__':
    os.makedirs(a.ra, exist_ok=True); N_ = min(a.den, int(HET * FPS))
    L = [(f't{float(x):05.2f}', float(x)) for x in a.t.split(',')] if a.t else [(f'{i:04d}', i / FPS) for i in range(a.tu + a.lech, N_, a.buoc)]
    for n, t in L:
        fp = os.path.abspath(os.path.join(a.ra, n + '.jpg'))
        if a.t is None and os.path.exists(fp): continue
        dat2(t); sc.render.filepath = fp; bpy.ops.render.render(write_still=True); print('XONG', n, flush=True)
