'use strict';
// ============ MERAPIKAN MODEL TOKO: menggeser atau mengecilkan benda yang saling menembus. Dijalankan sekali, sebelum dinding dan kursi dipisah ============
window.rapikan = function (THREE, toko) {
  const V = (x, y, z) => new THREE.Vector3(x, y, z), kecil = (x, y, z, s, dx = 0, dy = 0, dz = 0) => p => p.set(x + (p.x - x) * s + dx, y + (p.y - y) * s + dy, z + (p.z - z) * s + dz), geser = (x, y, z) => p => { p.x += x; p.y += y; p.z += z; }, di = (x0, x1, y0, y1, z0, z1) => (a, b) => a.x > x0 && b.x < x1 && a.y > y0 && b.y < y1 && a.z > z0 && b.z < z1;
  const ATURAN = [
    // tanaman lantai di sebelah sofa: tidak lagi menembus sandaran, daun rendahnya menekuk di depan lengan sofa
    [/Foliage/, di(-2.4, -1.3, .30, 1.3, -.5, .4), p => { kecil(-2.06, .4, -.13, .92, .02, 0, -.02)(p); if (p.y < .64 && p.z > .150) p.z = .150 - (p.z - .150) * .1; }],
    // tanaman dan gelas pensil di meja kasir dijauhkan
    [/Foliage|PotCeramic/, di(-1.9, -1.25, 1.04, 1.45, -1.1, -.45), geser(-.06, 0, .03)], [/PropAtlas/, di(-1.62, -1.48, 1.10, 1.2, -.85, -.71), geser(-.06, 0, .03)], [/PropAtlas|BrushedSteel/, di(-1.38, -1.25, 1.04, 1.30, -.96, -.84), geser(.045, 0, 0)],
    // tablet kasir mundur ke kanan, supaya barang besar muat di titik serah terima
    [/BlackMatte|PropAtlas/, di(-.54, -.26, 1.045, 1.30, -.67, -.53), geser(.16, 0, -.27)],
    // tanaman di bak cuci: menjauh dari keran dan dinding
    [/Foliage|PotCeramic/, di(1.75, 2.45, .85, 1.35, -2.4, -1.75), kecil(2.09, .90, -2.08, .74, .02, 0, -.02)],
    // tanaman kecil di rak pajangan: muat di dalam kotaknya
    [/Foliage/, di(1.90, 2.40, 1.78, 2.06, .55, 1.10), kecil(2.15, 1.83, .84, .78, 0, 0, .010)], [/Foliage/, di(1.90, 2.40, .80, 1.10, .15, .70), kecil(2.15, .85, .45, .78)], [/Foliage/, di(1.90, 2.40, 1.30, 1.58, -.45, .10), kecil(2.15, 1.35, -.16, .78, 0, 0, .014)],
    // tanaman gantung di atas rak: sulurnya merebah di papan lalu turun di depan rak
    [/PotCeramic/, di(2.0, 2.3, 2.18, 2.40, 1.05, 1.32), geser(-.05, 0, 0)], [/Foliage/, (a, b) => a.y > 2.28 && b.y < 2.7 && a.x > 1.8 && b.x < 2.5 && a.z > .7 && b.z < 1.6, p => { p.x = 2.07 + (p.x - 2.12) * .78; p.z = 1.2 + (p.z - 1.2) * .78; }], [/Foliage/, (a, b) => b.y > 2.34 && b.y < 2.45 && a.x > 1.6 && b.x < 2.3 && a.z > .6 && b.z < 1.75, p => { p.x -= .05; if (p.x > 1.945) p.y = Math.max(p.y, 2.232 + (p.y - 2.13) * .10); }]];
  toko.updateMatrixWorld(true); toko.getObjectByName('Toko').traverse(o => {
    if (!o.isMesh) return; const L = ATURAN.filter(a => a[0].test(o.material.name)); if (!L.length) return; const A = o.geometry.attributes.position, n = A.count, ix = o.geometry.index.array, W = [], par = new Int32Array(n).map((_, i) => i), cari = i => { while (par[i] !== i) i = par[i] = par[par[i]]; return i; }, sama = new Map(), inv = o.matrixWorld.clone().invert();
    for (let i = 0; i < n; i++) { const p = V().fromBufferAttribute(A, i).applyMatrix4(o.matrixWorld), k = Math.round(p.x * 5000) + ',' + Math.round(p.y * 5000) + ',' + Math.round(p.z * 5000); W.push(p); if (sama.has(k)) par[cari(i)] = cari(sama.get(k)); else sama.set(k, i); } for (let t = 0; t < ix.length; t += 3) { par[cari(ix[t + 1])] = cari(ix[t]); par[cari(ix[t + 2])] = cari(ix[t]); }
    const bagian = new Map(); W.forEach((p, i) => { const k = cari(i); let b = bagian.get(k); if (!b) bagian.set(k, b = { a: p.clone(), b: p.clone(), i: [] }); b.a.min(p); b.b.max(p); b.i.push(i); });
    for (const b of bagian.values()) { const r = L.find(a => a[1](b.a, b.b)); if (r) for (const i of b.i) { const p = W[i]; r[2](p); p.applyMatrix4(inv); A.setXYZ(i, p.x, p.y, p.z); } } A.needsUpdate = true; o.geometry.computeBoundingSphere(); o.geometry.computeBoundingBox();
  });
};
