'use strict';
// ============ KEJADIAN: pintu ayun yang terbuka saat orang lewat, dan petir saat hujan deras ============
window.buatKejadian = function (THREE, { scene, SUARA, KIOS, orang }) {
  const { PI, min, max, abs, exp, random } = Math, R = (a, b) => a + (b - a) * random(), V = (x, y, z) => new THREE.Vector3(x, y, z), tenang = matchMedia('(prefers-reduced-motion:reduce)').matches;
  // ------------------------------------------------------------ PINTU: dua daun kayu berkaca. Dinding depan toko memang tidak digambar supaya isinya kelihatan, jadi pintunya hanya muncul samar saat ada yang lewat
  const X = .15, Z = 2.40, L = .60, T = 2.02, bahan = (o, k) => { const m = new THREE.MeshStandardMaterial({ transparent: true, opacity: 0, roughness: .6, ...o }); m.userData.k = k; return m; };
  const kayu = bahan({ color: 0x8a5a34 }, .92), tua = bahan({ color: 0x5f3b22 }, .95), kaca = bahan({ color: 0xcfe6e8, roughness: .08, depthWrite: false }, .34), kuning = bahan({ color: 0xd9ab3c, metalness: .7, roughness: .3 }, 1), semua = [kayu, tua, kaca, kuning];
  const g = new THREE.Group(); g.position.set(X, 0, Z); g.visible = false; scene.add(g); const kotak = (ke, m, w, h, d, x, y, z = 0) => { const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); b.position.set(x, y, z); ke.add(b); return b; };
  for (const s of [-1, 1]) kotak(g, tua, .07, T + .06, .09, s * (L + .045), (T + .06) / 2); kotak(g, tua, L * 2 + .16, .08, .09, 0, T + .10);
  const daun = [-1, 1].map(s => { const d = new THREE.Group(), a = -s, w = L - .012; d.position.set(s * L, 0, 0); const x = m => a * (m * w + .004);
    for (const m of [.055, .945]) kotak(d, kayu, .066, T - .02, .042, x(m), .012 + (T - .02) / 2); for (const [y, h] of [[.10, .18], [.86, .09], [T - .06, .10]]) kotak(d, kayu, w * .89 - .067, h, .040, x(.5), y); kotak(d, tua, w * .89 - .068, .62, .020, x(.5), .50); kotak(d, kaca, w * .89 - .068, 1.0, .008, x(.5), 1.41); for (const z of [-.036, .036]) kotak(d, kuning, .018, .22, .022, x(.90), 1.02, z); g.add(d); return d; });
  let buka = 0, laju = 0, pudar = 0, dalam = false, arah = -1; const kenal = new WeakMap();
  function pintu(dt) {
    let dekat = 9, ke = 0; if (KIOS.ruang >= 1) for (const o of orang()) { if (!o || !o.g.visible) { continue; } const dx = abs(o.x - X), dz = o.z - Z, lalu = kenal.get(o); kenal.set(o, o.z); if (dx > 1.0 || abs(dz) > 1.7 || lalu === undefined) continue; const v = o.z - lalu; if (abs(v) < 1e-5 && abs(dz) > .7) continue; const mendekat = dz * v < 0 || abs(dz) < .75; if (mendekat && abs(dz) < dekat) { dekat = abs(dz); ke = v < 0 ? -1 : 1; } }
    const mau = dekat < 1.05; if (mau && !dalam) { dalam = true; if (buka < .15) arah = ke || -1; SUARA.pintu(); } else if (!mau && dalam && dekat > 1.2) { dalam = false; }
    const p = dekat < 1.7 || buka > .04 ? 1 : 0; pudar += (p - pudar) * (1 - exp(-dt * (p ? 9 : 4))); laju += ((dalam ? 1 : 0) - buka) * (dalam ? 60 : 26) * dt - laju * (dalam ? 11 : 6.2) * dt; const lama = buka; buka += laju * dt; if (!dalam && lama > .03 && buka <= .03 && laju < -.05) SUARA.pintuTutup();
    g.visible = pudar > .02; if (!g.visible) return; for (const m of semua) m.opacity = m.userData.k * pudar; const a = buka * 1.45 * -arah; daun[0].rotation.y = -a; daun[1].rotation.y = a;
  }
  // ------------------------------------------------------------ PETIR: kilat dua denyut, garis petir di belakang sungai, lalu guntur yang menyusul
  const N = 26, P = new Float32Array(N * 3 * 6 * 3), geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(P, 3)); const mb = new THREE.MeshBasicMaterial({ color: 0xf2f4ff, transparent: true, side: THREE.DoubleSide, depthWrite: false, toneMapped: false }), garis = new THREE.Mesh(geo, mb); garis.frustumCulled = false; garis.visible = false; scene.add(garis);
  const samping = V(.7071, 0, .7071); let hitung = R(3, 8), t = 9, kuat = 0;
  function sambar(pusat) {
    let n = 0; const seg = (a, b, w) => { if (n + 18 > P.length) return; const s = samping, q = [a, b, b, a, b, a], e = [-1, -1, 1, -1, 1, 1]; for (let i = 0; i < 6; i++) { P[n++] = q[i].x + s.x * w * e[i]; P[n++] = q[i].y; P[n++] = q[i].z + s.z * w * e[i]; } };
    const jauh = R(4.6, 6), sm = R(-2.4, 1.6), k = pusat.clone().add(V(.7071 * jauh, 0, -.7071 * jauh)).addScaledVector(samping, sm); let a = k.clone().setY(9).addScaledVector(samping, R(-1, 1)); for (let i = 1; i <= 22; i++) { const b = k.clone().setY(9 - i / 22 * 9.4).addScaledVector(samping, i > 21 ? 0 : R(-.34, .34)); seg(a, b, .030 - i * .0006); if (random() < .22 && i < 19) { let c = b, s = random() < .5 ? -1 : 1; for (let j = 0; j < 3; j++) { const d = c.clone().addScaledVector(samping, s * R(.12, .42)).setY(c.y - R(.2, .5)); seg(c, d, .012 - j * .003); c = d; } } a = b; }
    P.fill(0, n); geo.attributes.position.needsUpdate = true; geo.setDrawRange(0, n / 3);
  }
  function petir(dt, G, pusat) {
    const C = window.CUACA; if (C.hujan > .65 && (hitung -= dt) < 0) { hitung = R(11, 30); const dekat = random() < .5; kuat = (dekat ? 1 : .55) * (tenang ? .3 : 1); t = 0; if (dekat && G.state !== 'manual') { sambar(pusat); garis.visible = true; } SUARA.guntur(dekat ? R(.25, .6) : R(1.2, 2.4), dekat); }
    t += dt; const s = t < .9 ? exp(-t / .07) + (t > .17 ? .75 * exp(-(t - .17) / .13) : 0) : 0; C.kilat = G.state === 'manual' ? 0 : min(1, s) * kuat; if (garis.visible) { mb.opacity = min(1, s * 1.6); if (t > .55) garis.visible = false; }
  }
  return { tiap(dt, G, pusat) { pintu(dt); petir(dt, G, pusat); }, sambar() { hitung = -1; }, get buka() { return buka; } };
};
