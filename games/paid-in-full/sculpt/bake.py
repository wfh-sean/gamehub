# Cleans up the traced light and packs it for the browser.
import sys, json, numpy as np, cv2, os
tmp, art = sys.argv[1:3]; m = json.load(open(tmp + 'meta.json')); W, H, nT, nv = m['w'], m['h'], m['nT'], m['nv']; nx, ny, nz = m['air']['n']
o = np.fromfile(tmp + 'out.bin', np.float32).reshape(-1, 4); put = np.fromfile(tmp + 'put.bin', np.int32); im = np.zeros((H * W, 3), np.float32); ok = np.zeros(H * W, np.float32); im[put] = o[:nT, :3]; ok[put] = o[:nT, 3]; im = im.reshape(H, W, 3); ok = ok.reshape(H, W); out = np.zeros_like(im)
for x, y, w, h in m['charts']:
    a = im[y:y + h, x:x + w].copy(); k = ok[y:y + h, x:x + w]
    for _ in range(24):
        if k.min() > 0 or k.max() == 0: break
        b = cv2.blur(k, (3, 3), borderType=cv2.BORDER_REPLICATE); c = cv2.blur(a * k[..., None], (3, 3), borderType=cv2.BORDER_REPLICATE); c = c.reshape(a.shape); f = (k == 0) & (b > 0); a[f] = c[f] / b[f][:, None]; k = np.where(f, 1, k).astype(np.float32)
    if min(w, h) > 5:
        L = a.max(2).astype(np.float32); md = cv2.medianBlur(L, 5); f = L > md * 1.35 + .01; a[f] *= (md[f] / L[f])[:, None]
    if min(w, h) > 4: a = np.exp(cv2.bilateralFilter(np.log(a + 1e-3).astype(np.float32), 5, .16, 1.6, borderType=cv2.BORDER_REPLICATE)) - 1e-3
    out[y:y + h, x:x + w] = a
use = np.concatenate([o[:nT, :3], o[nT:nT + nv, :3]]); M = float(np.percentile(use, 99.9) * 1.08); rng = np.random.default_rng(1)
enc = lambda a: np.clip(np.sqrt(np.clip(a / M, 0, 1)) * 255 + rng.uniform(0, 1, a.shape), 0, 255).astype(np.uint8)
lm = enc(out); cv2.imwrite(art + 'lm-' + m['name'] + '.webp', lm[:, :, ::-1], [cv2.IMWRITE_WEBP_QUALITY, 93]); v = o[nT:nT + nv]; vv = np.dstack([enc(v[:, :3])[None], np.full((1, nv, 1), 255, np.uint8)])[0]
p = o[nT + nv:]; n3 = nx * ny * nz; q = p[:, :3].reshape(6, nz, ny, nx, 3).copy(); g = p[:, 3].reshape(6, nz, ny, nx)
good = g.min(0) > 0
for _ in range(8):
    if good.all(): break
    bad = np.argwhere(~good); new = good.copy()
    for z, y, x in bad:
        N = [(z + a, y + b, x + c) for a, b, c in ((1, 0, 0), (-1, 0, 0), (0, 1, 0), (0, -1, 0), (0, 0, 1), (0, 0, -1)) if 0 <= z + a < nz and 0 <= y + b < ny and 0 <= x + c < nx and good[z + a, y + b, x + c]]
        if N: q[:, z, y, x] = np.mean([q[:, a, b, c] for a, b, c in N], 0); new[z, y, x] = True
    good = new
pr = np.dstack([enc(q.reshape(-1, 3))[None], np.full((1, 6 * n3, 1), 255, np.uint8)])[0]; head = json.dumps({'w': W, 'h': H, 'M': M, 'nv': nv, 'air': m['air']}).encode(); head += b' ' * (-(len(head) + 4) % 4)
l = q.mean((0, 4)); dark = l < np.median(l) * .12
print('air samples', n3, 'dark', int(dark.sum()), np.argwhere(dark)[:6].tolist())
open(art + 'pr-' + m['name'] + '.bin', 'wb').write(len(head).to_bytes(4, 'little') + head + pr.tobytes() + vv.tobytes()); print('brightest', round(M, 2), 'average', out[out > 0].mean().round(3), 'files', os.path.getsize(art + 'lm-' + m['name'] + '.webp'), os.path.getsize(art + 'pr-' + m['name'] + '.bin'))
cv2.imwrite('/home/claude/pif/shots/lm-' + m['name'] + '.jpg', lm[:, :, ::-1])
