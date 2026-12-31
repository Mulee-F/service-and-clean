// DINDING YANG NAIK-TURUN: dinding di antara kamera dan ruangan turun ke lantai, supaya isi toko terlihat dari semua arah.
// Model toko digabung per bahan, jadi di sini segitiganya dipilah lagi: struktur dinding dan barang yang menempel di dinding ikut sisinya.
window.buatDinding = function (THREE, toko, irisan, kotak) {
  const SISI = { kiri: [-1, 0], kanan: [1, 0], belakang: [0, -1], depan: [0, 1] }, grup = {}, STRUKTUR = /^M_(Plaster|Cladding|SteelCharcoal)$/;
  for (const n of ['kiri', 'kanan', 'belakang', 'depan', 'pBK', 'pBN', 'pDK', 'pDN']) { grup[n] = new THREE.Group(); grup[n].name = 'Dinding_' + n; }     // p.. = tiang sudut
  const t = new THREE.Vector3(), perabot = kotak.filter(k => /^(Rack|Display|Base|Service|Sofa|Planter)/.test(k.nama));
  const sisiStruktur = (x0, x1, y0, y1, z0, z1) => {
    if (y1 < .021) return null; const X = x0 > 2.34 ? 1 : x1 < -2.34 ? -1 : 0, Z = z0 > 2.34 ? 1 : z1 < -2.34 ? -1 : 0;
    if (X && Z) return 'p' + (Z < 0 ? 'B' : 'D') + (X < 0 ? 'K' : 'N'); return X ? (X < 0 ? 'kiri' : 'kanan') : Z ? (Z < 0 ? 'belakang' : 'depan') : null;
  };
  const sisiBarang = (x0, x1, y0, y1, z0, z1, luar) => {
    const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2; if (cz > 2.62) return luar ? 'depan' : null;                     // tanaman di luar
    if (cz > 2.3 && y1 - y0 > 0 && luar) return 'depan'; if (y0 < 1.3 && !(luar && cx < -2.28)) { return luar && Math.abs(cx) > 2.3 ? (cx < 0 ? 'kiri' : 'kanan') : null; }
    if (!luar && perabot.some(k => y0 < 2.25 && cx > k.x0 - .03 && cx < k.x1 + .03 && cz > k.z0 - .03 && cz < k.z1 + .03 && /^(Rack|Display|Planter)/.test(k.nama))) return null;
    if (y0 > 2.5 && Math.abs(cx) < 2.2 && Math.abs(cz) < 2.2) return 'buang';
    const d = { kiri: x0 + 2.35, kanan: 2.35 - x1, belakang: z0 + 2.35, depan: 2.35 - z1 }; const n = d.belakang < .30 ? 'belakang' : Object.keys(d).sort((a, b) => d[a] - d[b])[0]; return d[n] < .30 ? n : luar ? 'buang' : null;
  };
  toko.updateMatrixWorld(true);
  for (const induk of ['Toko', 'Luar']) { const luar = induk === 'Luar', akar = toko.getObjectByName(induk), daftar = []; akar.traverse(o => { if (o.isMesh) daftar.push(o); });
    for (const o of daftar) {
      const g = o.geometry, P = g.attributes.position, nV = P.count, I = g.index ? g.index.array : Uint32Array.from({ length: nV }, (_, i) => i), W = new Float32Array(nV * 3), nm = o.material.name;
      for (let i = 0; i < nV; i++) { t.fromBufferAttribute(P, i).applyMatrix4(o.matrixWorld); W[i * 3] = t.x; W[i * 3 + 1] = t.y; W[i * 3 + 2] = t.z; }
      const nT = I.length / 3, tujuan = new Array(nT).fill(null), struktur = STRUKTUR.test(nm);
      if (struktur) for (let k = 0; k < nT; k++) { let a = [9, -9, 9, -9, 9, -9]; for (let c = 0; c < 3; c++) for (let s = 0; s < 3; s++) { const w = W[I[k * 3 + c] * 3 + s]; a[s * 2] = Math.min(a[s * 2], w); a[s * 2 + 1] = Math.max(a[s * 2 + 1], w); }
        tujuan[k] = sisiStruktur(...a) || (luar ? 'buang' : null); }
      else {                                                                 // satu barang = segitiga yang saling bersambung
        const p = new Int32Array(nV), cari = i => { while (p[i] !== i) i = p[i] = p[p[i]]; return i; }, peta = new Map(); for (let i = 0; i < nV; i++) { const h = Math.round(W[i * 3] * 2000) + ',' + Math.round(W[i * 3 + 1] * 2000) + ',' + Math.round(W[i * 3 + 2] * 2000), q = peta.get(h); if (q === undefined) { peta.set(h, i); p[i] = i; } else p[i] = q; }
        for (let k = 0; k < nT; k++) { const a = cari(I[k * 3]); p[cari(I[k * 3 + 1])] = a; p[cari(I[k * 3 + 2])] = a; }
        const kt = new Map(); for (let i = 0; i < nV; i++) { const r = cari(i); let b = kt.get(r); if (!b) kt.set(r, b = [9, -9, 9, -9, 9, -9]); for (let s = 0; s < 3; s++) { b[s * 2] = Math.min(b[s * 2], W[i * 3 + s]); b[s * 2 + 1] = Math.max(b[s * 2 + 1], W[i * 3 + s]); } }
        for (const b of kt.values()) b.sisi = sisiBarang(...b, luar); for (let k = 0; k < nT; k++) tujuan[k] = kt.get(cari(I[k * 3])).sisi;
      }
      const pilah = {}; for (let k = 0; k < nT; k++) (pilah[tujuan[k]] || (pilah[tujuan[k]] = [])).push(I[k * 3], I[k * 3 + 1], I[k * 3 + 2]); if (!luar && Object.keys(pilah).length === 1 && pilah.null) continue;
      for (const n in pilah) { if (n === 'null' || n === 'buang') continue; const h = new THREE.BufferGeometry(); for (const a in g.attributes) h.setAttribute(a, g.attributes[a]); h.setIndex(new THREE.BufferAttribute(nV > 65535 ? new Uint32Array(pilah[n]) : new Uint16Array(pilah[n]), 1));
        const m = new THREE.Mesh(h, o.material); o.matrixWorld.decompose(m.position, m.quaternion, m.scale); m.castShadow = o.castShadow && !luar; m.receiveShadow = true; m.renderOrder = o.renderOrder; grup[n].add(m); }      // dinding kiri dan depan tidak menghalangi cahaya matahari
      if (!luar) { const h = new THREE.BufferGeometry(); for (const a in g.attributes) h.setAttribute(a, g.attributes[a]); h.setIndex(new THREE.BufferAttribute(new Uint32Array(pilah.null || []), 1)); o.geometry = h; if (!pilah.null) o.visible = false; }
    }
  }
  const besi = irisan, kaki = {}, bk = (n, x0, x1, z0, z1, y = .1) => { const m = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0, y, z1 - z0), besi); m.position.set((x0 + x1) / 2, y / 2, (z0 + z1) / 2); m.castShadow = m.receiveShadow = true; (kaki[n] || (kaki[n] = new THREE.Group())).add(m); };
  bk('kiri', -2.5, -2.35, -2.35, 2.35); bk('kanan', 2.35, 2.5, -2.35, 2.35); bk('belakang', -2.35, 2.35, -2.5, -2.35); bk('depan', -2.35, -.86, 2.35, 2.5); bk('depan', 1.15, 2.35, 2.35, 2.5); for (const [n, x, z] of [['pBK', -1, -1], ['pBN', 1, -1], ['pDK', -1, 1], ['pDN', 1, 1]]) bk(n, x * 2.425 - .075, x * 2.425 + .075, z * 2.425 - .075, z * 2.425 + .075);
  // papan punggung lemari: di model asli terbuka karena menempel ke dinding, jadi hanya dipasang saat dindingnya turun
  const bahan = {}; toko.traverse(o => { if (o.isMesh) bahan[o.material.name] = o.material; }); const papan = (n, x0, x1, y0, y1, z0, z1, m) => { const q = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0), bahan[m] || besi); q.position.set((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2); q.castShadow = q.receiveShadow = true; kaki[n].add(q); };
  papan('belakang', -1.55, 2.35, .0, .862, -2.349, -2.337, 'M_CabinetGrey'); papan('belakang', -1.55, 2.35, .858, .971, -2.354, -2.3505, 'M_WorktopGrey'); papan('kanan', 2.3505, 2.354, .858, .901, -2.354, -1.74, 'M_WorktopGrey'); papan('belakang', -2.33, -1.63, .06, 2.02, -2.349, -2.337, 'M_BlackMatte'); papan('kanan', 2.337, 2.349, .0, 2.17, -.354, .654, 'M_WoodOak'); papan('kanan', 2.337, 2.349, .0, 2.17, .654, 1.654, 'M_WoodOak');
  const tutup = new THREE.Mesh(new THREE.BoxGeometry(.16, 3.402, .16), besi); tutup.position.set(-2.425, 1.701, -2.425); tutup.castShadow = tutup.receiveShadow = true; grup.pBK.add(tutup);
  const wadah = new THREE.Group(), turun = { kiri: 1, kanan: 0, belakang: 0, depan: 1, pBK: 0, pBN: 0, pDK: 1, pDN: 0 }, mau = { ...turun }, TIANG = { pBK: ['belakang', 'kiri'], pBN: ['belakang', 'kanan'], pDK: ['depan', 'kiri'], pDN: ['depan', 'kanan'] };
  for (const n in grup) { wadah.add(grup[n], kaki[n]); }
  const pasang = () => { for (const n in grup) { const p = turun[n], e = p * p * (3 - 2 * p); grup[n].position.y = -3.6 * e; grup[n].visible = p < 1; kaki[n].visible = p > 0; } }; pasang();
  // dipanggil tiap gambar; x, z = arah datar dari toko ke kamera. Mengembalikan true selama ada dinding yang bergerak
  return { wadah, turun, grup, perbarui(x, z, dt) {
    let gerak = false; for (const n in SISI) { const d = x * SISI[n][0] + z * SISI[n][1]; if (d > .1) mau[n] = 1; else if (d < -.1) mau[n] = 0; } for (const n in TIANG) mau[n] = Math.min(...TIANG[n].map(s => mau[s]));
    for (const n in turun) if (turun[n] !== mau[n]) { gerak = true; const s = dt / .45; turun[n] = mau[n] > turun[n] ? Math.min(1, turun[n] + s) : Math.max(0, turun[n] - s); } if (gerak) pasang(); return gerak;
  } };
};
