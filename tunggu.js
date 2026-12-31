// PELANGGAN MENUNGGU: tiap orang memilih kursi kosong secara acak, lalu membaca koran, main HP, atau memangku barangnya kalau masih antre.
// Hanya satu pelanggan yang berjalan pada satu waktu (lihat giliranJalan), jadi mereka tidak pernah saling menembus.
window.buatTunggu = function (THREE, { scene, toko, jeda, sampai, animasi, GQ, renderer, dekap, rintangan, LOKET, PINTU }) {
  const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), { sin, cos, PI, min, max } = Math, halus = t => t * t * (3 - 2 * t);
  // ------------------------------------------------------------ kursi bar dipisah dari model toko supaya bisa ditarik
  function pisah(x0, x1, z0, z1, y1, y0 = -.01, bahan = null) {
    const g = new THREE.Group(), t = V(); toko.updateMatrixWorld(true); toko.getObjectByName('Toko').traverse(o => {
      if (!o.isMesh || (bahan ? !bahan.test(o.material.name) : /Rug|FloorTile/.test(o.material.name)) || !o.geometry.index || !o.geometry.index.count) return; const G = o.geometry, P = G.attributes.position, I = G.index.array, sisa = [], ambil = [], dalam = new Uint8Array(P.count); for (let i = 0; i < P.count; i++) { t.fromBufferAttribute(P, i).applyMatrix4(o.matrixWorld); dalam[i] = t.x > x0 && t.x < x1 && t.z > z0 && t.z < z1 && t.y < y1 && t.y > y0 ? 1 : 0; }
      for (let k = 0; k < I.length; k += 3) (dalam[I[k]] && dalam[I[k + 1]] && dalam[I[k + 2]] ? ambil : sisa).push(I[k], I[k + 1], I[k + 2]); if (!ambil.length) return;
      const baru = ix => { const h = new THREE.BufferGeometry(); for (const a in G.attributes) h.setAttribute(a, G.attributes[a]); h.setIndex(new THREE.BufferAttribute(new Uint32Array(ix), 1)); return h; }, m = new THREE.Mesh(baru(ambil), o.material); o.matrixWorld.decompose(m.position, m.quaternion, m.scale); m.castShadow = m.receiveShadow = true; g.add(m); o.geometry = baru(sisa);
    }); scene.add(g); return g;
  }
  const MEJA = [.15, .12]; const mejaTamu = pisah(-1.12, -.32, .75, 1.55, 1.1, -.05); mejaTamu.position.set(MEJA[0], 0, MEJA[1]);       // meja tamu digeser sedikit supaya ada jalan di depan sofa
  pisah(.474, 1.02, -.97, -.625, 1.5, 1.045, /BlackMatte|PropAtlas|BrushedSteel/).removeFromParent();       // komputer kedua di meja kasir dihilangkan: tempatnya dipakai menerima barang dari pelanggan di kursi bar
  const bar = [[.10, -.34, 'Ka'], [.82, 1.26, 'Ki']].map(([x, sisi, tangan], n) => ({ jenis: 'bar', x, sisi, tangan, nama: `BarStool_0${n + 1}_01`, g: pisah(x - .26, x + .26, -.40, .16, 1.0, -.05) }));
  const TARIK = .30, sofa = [[.605, [.20, .80]], [1.15, null], [1.695, [1.50, 2.03]]].map(([z, b]) => ({ jenis: 'sofa', z, bantal: b && pisah(-2.32, -1.60, b[0], b[1], .97, .44, /FabricCream/) })), tempat = sofa.concat(bar), antreDiri = [.30, .92, 1.54, 2.16].map((z, i) => ({ jenis: 'diri', x: -1.18, z, nama: 'Diri_' + i })); let adaKursi = true;      // antreDiri = tempat berdiri selama toko belum punya kursi tunggu
  // ------------------------------------------------------------ koran: dua halaman terbuka dan satu halaman yang bisa dibalik
  const LB = .285, TG = .40, acak = (n => () => (n = (n * 16807) % 2147483647) / 2147483647)(7);
  const kertas = depan => { const k = document.createElement('canvas'); k.width = 512; k.height = 720; const c = k.getContext('2d'); c.fillStyle = '#e9e3d3'; c.fillRect(0, 0, 512, 720); c.fillStyle = '#2b2926';
    let y = 34; if (depan) { c.font = '700 60px Georgia, serif'; c.textAlign = 'center'; c.fillText('KABAR PAGI', 256, 76); c.fillRect(28, 94, 456, 4); c.fillRect(28, 102, 456, 1.5); c.font = '700 33px Georgia, serif'; c.fillText('Toko servis baru', 256, 146); c.fillText('ramai pelanggan', 256, 184); y = 206; } else { c.fillRect(28, 26, 456, 3); c.fillRect(28, 44, 300, 20); c.fillRect(28, 72, 220, 20); y = 112; }
    const gx = depan ? 28 : 262, gw = depan ? 456 : 222, gh = 176, L = c.createLinearGradient(0, y, 0, y + gh); L.addColorStop(0, '#a9a69c'); L.addColorStop(1, '#6f6c65'); c.fillStyle = L; c.fillRect(gx, y, gw, gh); c.fillStyle = '#4c4a45'; c.beginPath(); c.moveTo(gx, y + gh); for (let i = 0; i <= 8; i++) c.lineTo(gx + gw * i / 8, y + gh * (.45 + .4 * acak())); c.lineTo(gx + gw, y + gh); c.fill();
    c.fillStyle = '#5d5a53'; for (let q = 0; q < 4; q++) { const x = 28 + q * 117; for (let b = depan || q > 1 ? y + gh + 16 : y; b < 690; b += 9) { if (acak() < .05) { b += 8; continue; } c.fillRect(x, b, acak() < .16 ? 50 : 101 + acak() * 4, 3.6); } }
    const t = new THREE.CanvasTexture(k); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return new THREE.MeshStandardMaterial({ map: t, roughness: .92 }); };
  const muka = kertas(true), isi = kertas(false), isi2 = kertas(false), balikUV = g => { const u = g.attributes.uv; for (let i = 0; i < u.count; i++) u.setX(i, 1 - u.getX(i)); return g; };
  function lembar(arah, dalam, luar) {                                       // arah -1 = halaman di sisi -x. Poros di lipatan tengah; kertas sedikit melengkung
    const p = new THREE.Group(), f = (z, m, dlm) => { const g = new THREE.PlaneGeometry(LB, TG, 10, 1), q = g.attributes.position; for (let i = 0; i < q.count; i++) { const u = (q.getX(i) * arah + LB / 2) / LB; q.setZ(i, -.020 * sin(PI * u) * (1 - u * .4) + z); } if (!dlm) { const ix = g.index.array; for (let i = 0; i < ix.length; i += 3) { const a = ix[i]; ix[i] = ix[i + 1]; ix[i + 1] = a; } balikUV(g); } g.computeVertexNormals(); g.translate(arah * LB / 2, 0, 0); const o = new THREE.Mesh(g, m); o.castShadow = o.receiveShadow = true; p.add(o); };
    f(.0006, dalam, true); f(-.0006, luar, false); return p;
  }
  // z+ koran menghadap ke pembaca
  function buatKoran() { const g = new THREE.Group(), a = lembar(-1, isi, muka), b = lembar(1, isi2, isi), c = lembar(1, isi, isi2); g.add(a, b, c); c.visible = false; return { g, a, b, c, buka: 0, balik: -1, lagi: 5, atur() { const s = .22 + (1 - this.buka) * 1.33; a.rotation.y = s; b.rotation.y = -s; } }; }
  // ------------------------------------------------------------ HP untuk main game, bentuknya sama arah dengan HP servis: panjang di z, layar di +y
  const layarK = document.createElement('canvas'); layarK.width = 144; layarK.height = 312; const lc = layarK.getContext('2d'), layarT = new THREE.CanvasTexture(layarK); layarT.colorSpace = THREE.SRGBColorSpace; const W = ['#f2b84b', '#5fbf7a', '#4c8fd6', '#e0694f', '#9a78d0'], petak = Array.from({ length: 77 }, () => acak() * 5 | 0);
  const gambarHP = () => { lc.fillStyle = '#152033'; lc.fillRect(0, 0, 144, 312); lc.fillStyle = '#eef3ff'; lc.font = '700 20px system-ui'; lc.fillText(String(1200 + (skor * 30)), 12, 34); petak.forEach((w, i) => { lc.fillStyle = W[w]; lc.beginPath(); lc.roundRect(9 + i % 7 * 18.2, 56 + (i / 7 | 0) * 22, 15.5, 18, 4); lc.fill(); }); layarT.needsUpdate = true; }; let skor = 0;
  function buatHP() { const g = new THREE.Group(), b = new THREE.Mesh(new THREE.BoxGeometry(.072, .0085, .150), new THREE.MeshStandardMaterial({ color: 0x23262c, roughness: .35, metalness: .4 })), l = new THREE.Mesh(new THREE.PlaneGeometry(.066, .143), new THREE.MeshStandardMaterial({ color: 0x000000, emissive: 0xffffff, emissiveMap: layarT, emissiveIntensity: .85, roughness: .2 })); l.rotation.x = -PI / 2; l.position.y = .0046; b.castShadow = true; g.add(b, l); return g; }
  gambarHP(); const kolam = { koran: [], hp: [] }, ambil = (n, f) => kolam[n].pop() || f(), simpan = (n, o) => { (o.g || o).removeFromParent(); kolam[n].push(o); };

  // ------------------------------------------------------------ giliran berjalan
  let sibuk = false, pintu = 0, mendesak = 0; const luar = new Set(), sisiLuar = C => C.x < .15 ? -1 : 1;
  // Dari trotoar ia menyerong ke pintu. Kalau jalannya kosong, langsung masuk tanpa berhenti; kalau belum, menunggu di samping pintu, tidak menghalangi yang keluar.
  const giliranJalan = async C => {
    C.masuk = []; if (C.z > 3.2) { const s = sisiLuar(C), n = [...luar].filter(o => sisiLuar(o) === s).length; luar.add(C); const x = .15 + s * (1.25 + .55 * n), z = 3.75, bisa = () => !sibuk && !pintu && !mendesak; C.ke(x, z, Math.atan2(.15 - x, 2.3 - z), [], C.z > 4.15 ? [[.15 + s * 2.35, s < 0 ? 4.30 : 4.95]] : []);      /* ke kanan di jalur dekat toko, ke kiri di jalur dekat jalan */ await sampai(() => bisa() && Math.abs(C.x - .15) < 3.3 && (sibuk = true)); C.masuk = [...(C.z > 4.15 && Math.abs(C.x - .15) > 1.75 ? [[.15 + s * 1.7, s < 0 ? 4.30 : 4.95]] : []), [.15 + s * .30, 2.85]]; luar.delete(C); }
    else await sampai(() => !sibuk && (sibuk = true));
    let sudah = false; return () => { if (!sudah) { sudah = true; sibuk = false; } };
  }, masuk = C => { const m = C.masuk || []; C.masuk = []; return m; };
  // ------------------------------------------------------------ yang sedang duduk. C.nanti = { t: tempat, akt: 'koran' | 'hp' | 'barang', fase, alat }
  const isi_ = new Set(), p1 = V(), p2 = V();
  const geser = async (b, dari, ke, C) => { const w = () => { C.mau[b.tangan] = { g: V(b.x + (b.sisi < b.x ? -.10 : .10), .915, .055 + b.g.position.z), a: V(0, 1, 0), tipe: 'raih' }; }; if (C.nanti.akt !== 'barang') { w(); C.mauCondong = .22; await jeda(.5); } await animasi(.7, t => { b.g.position.z = dari + (ke - dari) * halus(t); if (C.nanti.akt !== 'barang') w(); renderer.shadowMap.needsUpdate = true; }); C.mau[b.tangan] = null; C.mauCondong = 0; rintangan(b.nama, ke); };
  const paha = (C, s) => { const a = C.b['Paha_' + s].getWorldPosition(p1), b = C.b['Betis_' + s].getWorldPosition(p2); return { g: V().lerpVectors(a, b, .66).add(V(0, .075 * C.k, 0)), a: V(0, 1, 0), tipe: 'telapak' }; };
  const saku = C => ({ g: C.b.Badan.localToWorld(V(-.24, -.20, .02).multiplyScalar(C.k)), a: V(0, 1, 0), tipe: 'raih' });
  const lorong = (z, utara) => { const u = utara ? min(.42, z - .45) : max(1.92, z + .36), a = utara ? -1 : 1; return [[-1.10, u], [-1.12, z + a * .16], [-1.25, z]]; };       // jalan di antara sofa dan meja tamu, masuk dari sisi kasir (utara) atau sisi pintu
  // lewat sisi yang tidak melangkahi kaki orang lain yang sedang duduk; kalau perlu memutari meja tamu
  const arahLorong = (C, z, dariKasir) => { const ada = f => sofa.some(t => t.oleh && t.oleh !== C && f(t.z)), utara = dariKasir ? !ada(q => q < z) : ada(q => q > z); return { utara, putar: utara === dariKasir ? [] : [[.02, 1.25]] }; };
  let loket = null;                                                        // yang sedang berdiri di kasir: kursi bar kiri tidak dipilih orang lain dulu, supaya tidak menyenggolnya
  const pilih = (utamaSofa, C) => {
    if (!adaKursi && api.pilih === null) { const b = bar.filter(t => !t.oleh && !(t === bar[0] && loket && loket !== C)), d = antreDiri.filter(t => !t.oleh); const l = utamaSofa ? (d.length ? d : b) : (b.length ? b : d); if (l.length) return utamaSofa ? l[0] : l[Math.random() * l.length | 0]; }
    const k = tempat.filter(t => !t.oleh && !(t === bar[0] && loket && loket !== C)), s = k.filter(t => t.jenis === 'sofa'), b = k.filter(t => t.jenis === 'bar'), l = b.length && Math.random() < (utamaSofa ? .5 : .7) ? b : utamaSofa && s.length ? s : k; return api.pilih !== null && !tempat[api.pilih].oleh ? tempat[api.pilih] : l[Math.random() * l.length | 0]; };
  // berjalan ke kursi, duduk, lalu melakukan kegiatannya
  async function duduki(C, akt, barang = null, utamaSofa = false) {
    let siap; const d = C.nanti = { akt, barang, fase: 'jalan', ketuk: Math.random() * 5, siap: new Promise(ok => { siap = ok; }) }; const lepas = await giliranJalan(C), t = d.t = pilih(utamaSofa, C); t.oleh = C; if (loket === C) loket = null; isi_.add(C); C.mauTunduk = C.mauCondong = 0;
    if (t.jenis === 'diri') { d.ke = true; await C.ke(t.x, t.z, Math.atan2(-.6 - t.x, -1.3 - t.z), [], [...masuk(C), [-.45, t.z]]); d.ke = false; lepas(); if (d.batal) return; if (akt === 'barang') { d.fase = 'pangku'; siap(); return; } await kegiatan(C, d, akt); siap(); return; }
    if (t.jenis === 'sofa') { const lr = arahLorong(C, t.z, C.z < .6 && !C.masuk.length), [a, ...l] = lorong(t.z, lr.utara); d.ke = true; await C.ke(...a, PI / 2, l, [...masuk(C), ...lr.putar]); d.ke = false; if (d.batal) return lepas(); d.fase = 'duduk'; await C.duduk({ x: Math.max(-1.86, -1.415 - C.kakiL[0]), z: t.z, y: .455, naik: 0, maju: .05, rebah: akt === 'barang' ? .12 : .20 }); }
    else { d.ke = true; await C.ke(t.sisi, .36, PI, [], masuk(C)); d.ke = false; if (d.batal) return lepas(); await geser(t, 0, TARIK, C); await C.langkah(t.sisi, -.13, PI); await C.langkah(t.x, -.17, PI); d.fase = 'duduk'; await C.duduk({ x: t.x, z: -.115 + TARIK, y: .752, naik: .235, maju: .02, rebah: .02 }); }
    lepas(); if (akt === 'barang') { d.fase = 'pangku'; siap(); return; } await kegiatan(C, d, akt); siap();
  }
  // mengeluarkan koran atau HP sambil duduk
  async function kegiatan(C, d, akt) {
    const k = C.k; d.akt = akt; d.fase = 'ambil'; await jeda(.35); C.mau.Ka = saku(C); await jeda(.55);
    if (akt === 'hp') { const hp = d.alat = ambil('hp', buatHP); C.b.Tangan_Ka.add(hp); hp.position.copy(C.genggam); hp.quaternion.copy(GQ); C.bawa = { Ka: { g: V(-.055, -.055, .290).multiplyScalar(k), a: V(.10, .74, -.66), tipe: 'hp', siku: V(-.35, -.45, -.80) } }; C.mau.Ka = null; C.mauTunduk = .52; await jeda(.6); d.fase = 'main'; }
    else { const o = d.alat = ambil('koran', buatKoran); C.b.Badan.add(o.g); o.buka = 0; o.balik = -1; o.c.visible = false; o.lagi = 4 + Math.random() * 6; letakKoran(C, 0); C.mau.Ka = null; C.mauTunduk = .34; await animasi(1.0, u => { o.buka = halus(max(0, (u - .25) / .75)); letakKoran(C, halus(u)); }); d.fase = 'baca'; }
  }
  // koran dipegang di tepi luar kedua halaman; ibu jari di sisi pembaca, jari lain di belakang kertas
  function letakKoran(C, u) {
    const k = C.k, koran = C.nanti.alat, g = koran.g; g.scale.setScalar(k * (.55 + .45 * u)); g.position.set(-.16 * (1 - u), -.17 * (1 - u) + .015 * u, .20 + .165 * u).multiplyScalar(k); g.rotation.set(.62 + .015 * sin(C.waktu * .7), PI, 0)      /* sisi atas menjauh dari pembaca, jadi halaman yang dibaca menghadap ke wajahnya */; koran.atur(); g.updateMatrix(); if (u < .3) { C.bawa = null; return; }
    const f = (p, e) => { p.updateMatrix(); const m = p.matrix.clone().premultiply(g.matrix), w = V(e * (LB - .006), -TG * .20, 0).applyMatrix4(m), n = V(0, 0, 1).transformDirection(m), s = V(e, -.55, .15).transformDirection(m); return { g: w, a: n, siku: s, tipe: 'tepi', kunci: u >= 1 }; }; const A = f(koran.a, -1), B = f(koran.b, 1); C.bawa = A.g.x < B.g.x ? { Ka: A, Ki: B } : { Ka: B, Ki: A };
  }
  // menyimpan koran atau HP, berdiri, lalu berjalan ke meja kasir. saatBerdiri dipanggil begitu ia tegak, sebelum melangkah
  async function simpanDulu(C, d) {
    await d.siap; d.fase = 'simpan'; C.mauTunduk = .1;
    if (d.akt === 'hp') { C.bawa = null; C.mau.Ka = saku(C); await jeda(.5); simpan('hp', d.alat); } else if (d.akt === 'koran') { const o = d.alat; o.balik = -1; o.c.visible = false; await animasi(.75, u => { o.buka = 1 - halus(min(1, u * 1.4)); letakKoran(C, 1 - halus(u)); }); simpan('koran', o); }
    d.alat = null; if (d.akt !== 'barang') C.mau.Ka = C.bawa = null;
  }
  // --- pelanggan di kursi bar dilayani sambil tetap duduk. fase 'hadap' = tangan di paha, 'serah' = tangan dipakai game.js
  async function berhenti(C) { const d = C.nanti; await simpanDulu(C, d); d.fase = 'hadap'; C.mauTunduk = .10; }
  async function lanjut(C, akt) { const d = C.nanti; let siap; d.siap = new Promise(ok => { siap = ok; }); d.barang = null; C.mauCondong = 0; await kegiatan(C, d, akt); siap(); }
  async function turun(C) {                                                  // turun dari kursi bar lalu merapikannya
    const d = C.nanti, t = d.t; d.fase = 'bangun'; C.mauCondong = 0; await C.bangun(); if (d.akt !== 'barang') C.mau.Ka = C.mau.Ki = null; d.fase = 'jalan'; C.mauTunduk = 0; await C.langkah(t.sisi, -.13, PI); await C.langkah(t.sisi, .33, PI); await geser(t, TARIK, 0, C); t.oleh = null; isi_.delete(C);
  }
  async function keKasir(C, saatBerdiri, LOKET_ = LOKET) {      // berdiri dulu, baru menunggu jalannya kosong; didahulukan dari yang baru masuk
    const LOKET = LOKET_, d = C.nanti; mendesak++; await simpanDulu(C, d); const t = d.t; d.fase = 'bangun'; await C.bangun(); if (d.akt !== 'barang') C.mau.Ka = C.mau.Ki = null; const lepas = await giliranJalan(C); mendesak--; loket = C; sampai(() => Math.hypot(C.x - LOKET[0], C.z - LOKET[1]) < .75).then(lepas); d.fase = 'jalan'; C.mauTunduk = 0; if (saatBerdiri) await saatBerdiri();
    if (t.jenis === 'sofa') { const lr = arahLorong(C, t.z, true), l = lorong(t.z, lr.utara).reverse(); await C.ke(...LOKET, PI, [], [...l.slice(1), ...lr.putar]); } else if (t.jenis === 'diri') await C.ke(...LOKET, PI, [], [[-.60, Math.max(.45, t.z)]].slice(LOKET[0] < -.9 ? 1 : 0)); else { await C.langkah(t.sisi, -.13, PI); await C.langkah(t.sisi, .33, PI); await geser(t, TARIK, 0, C); await C.ke(...LOKET, PI); }
    C.mauTunduk = .12; t.oleh = null; isi_.delete(C); lepas();
  }
  // berdiri dari tempat duduk untuk langsung keluar toko. Hasil: titik-titik jalan sampai lepas dari kursinya
  async function berdiri(C) { const d = C.nanti; await simpanDulu(C, d); const t = d.t; d.fase = 'bangun'; let l = []; if (t.jenis !== 'diri') await C.bangun(); C.mau.Ka = C.mau.Ki = null; d.fase = 'jalan'; C.mauTunduk = 0; if (t.jenis === 'sofa') { const lr = arahLorong(C, t.z, false); l = [...lorong(t.z, lr.utara).reverse().slice(1), ...lr.putar]; } else if (t.jenis === 'diri') l = [[-.45, t.z]]; else { await C.langkah(t.sisi, -.13, PI); await C.langkah(t.sisi, .33, PI); await geser(t, TARIK, 0, C); } t.oleh = null; isi_.delete(C); return l; }
  async function langsung(C) { const lepas = await giliranJalan(C); loket = C; await C.ke(...LOKET, PI, [], masuk(C)); lepas(); }
  async function pulang(C, habis, gerak, giliran) { const [lepas] = await Promise.all([giliran || giliranKurir(), gerak]);      // menunggu yang keluar sebelumnya melewati pintu
     if (C.dd > 0) await turun(C); if (loket === C) loket = null; const ada = [...luar].map(sisiLuar), s = ada.length ? -ada[0] : Math.random() < .5 ? -1 : 1, p = (pintu++, C.ke(.15 + s * .12, 2.75, null, [[.15 + s * 1.5, s > 0 ? 4.10 : 4.70], [.15 + s * 2.9, s > 0 ? 4.30 : 4.95], [s * 13, s > 0 ? 4.30 : 4.95]])).then(habis); sampai(() => C.z > 3.75 || !C.g.visible).then(() => { pintu--; });      /* keluar menyerong ke sisi yang tidak ada orang menunggu */  await sampai(() => C.z > 1.95 || !C.rute.length); lepas(); return { p }; }       // selesai begitu ia sudah jauh dari meja kasir
  // terlalu lama tidak dilayani: menyimpan koran atau HP, berdiri, lalu pulang membawa barangnya
  async function tinggalkan(C, habis) {
    const d = C.nanti; let lepas = null; await simpanDulu(C, d); const tm = d.t; if (tm.jenis === 'diri') { lepas = await giliranKurir(); d.fase = 'jalan'; if (d.akt !== 'barang') C.mau.Ka = C.mau.Ki = null; C.mauTunduk = 0; await C.ke(.22, 2.05, 0, [], [[-.45, tm.z]]); tm.oleh = null; isi_.delete(C); } else if (tm.jenis === 'sofa') { lepas = await giliranKurir(); d.fase = 'bangun'; await C.bangun(); if (d.akt !== 'barang') C.mau.Ka = C.mau.Ki = null; d.fase = 'jalan'; C.mauTunduk = 0; const lr = arahLorong(C, tm.z, false), l = lorong(tm.z, lr.utara).reverse(); await C.ke(.22, 2.05, 0, [], [...l.slice(1), ...lr.putar]); tm.oleh = null; isi_.delete(C); } return pulang(C, habis, null, lepas);
  }
  // ditolak: kalau masih berjalan ke tempat duduk, langsung berbalik ke pintu; kalau sudah duduk, berdiri dulu
  async function tolakPulang(C, habis) {
    await sampai(() => C.nanti && C.nanti.t); const d = C.nanti; if (!d.ke) { await d.siap; return tinggalkan(C, habis); }
    d.batal = true; d.t.oleh = null; isi_.delete(C); const putar = C.langkah(C.x, C.z, Math.atan2(.22 - C.x, 2.75 - C.z)); return pulang(C, habis, putar);
  }
  function perbarui(dt) {
    for (const t of sofa) if (t.bantal) { const s = 1 - .55 * (t.oleh ? halus(t.oleh.dd) : 0); if (t.bantal.scale.x !== s) { t.bantal.scale.x = s; t.bantal.position.x = -2.13 * (1 - s); } }        // bantal tertekan punggung
    for (const C of isi_) kerjakan(C, C.nanti, dt);
    if ((tik -= dt) < 0) { tik = .55; if ([...isi_].some(C => C.nanti.fase === 'main')) { skor++; for (let i = 0; i < 4; i++) petak[acak() * 77 | 0] = acak() * 5 | 0; gambarHP(); } }
  }
  let tik = 0;
  function kerjakan(C, D, dt) {
    if (D.akt === 'barang') { const u = halus(C.dd); if (D.barang && u !== D.u) { D.u = u; D.barang.luar.position.set(0, -.13 + .055 * u, .335 - .03 * u); dekap(C, D.barang); } if (D.fase === 'pangku') C.mauTunduk = .12 + .16 * max(0, sin(C.waktu * .31)); return; }
    if (D.fase === 'hadap') { C.mau.Ka = paha(C, 'Ka'); C.mau.Ki = paha(C, 'Ki'); return; } if (D.fase === 'serah') return;
    if (D.fase === 'duduk' || D.fase === 'bangun') { if (C.dd > .15 && C.dd < 1) { C.mau.Ka = paha(C, 'Ka'); C.mau.Ki = paha(C, 'Ki'); } else if (C.dd <= .15) C.mau.Ka = C.mau.Ki = null; return; }
    if (D.fase === 'ambil' || D.fase === 'simpan') { C.mau.Ki = D.akt === 'hp' ? paha(C, 'Ki') : null; return; }
    if (D.fase === 'baca') {
      const koran = D.alat; if (koran.balik < 0 && (koran.lagi -= dt) < 0) { koran.balik = 0; koran.c.visible = true; } if (koran.balik >= 0) { koran.balik = min(1, koran.balik + dt / 1.1); const s = koran.b.rotation.y; koran.c.rotation.y = s - (PI + 2 * s) * halus(koran.balik); if (koran.balik >= 1) { koran.balik = -1; koran.c.visible = false; koran.lagi = 7 + Math.random() * 9; } }
      letakKoran(C, 1); C.mauTunduk = .34 + .05 * sin(C.waktu * .35);
    }
    if (D.fase === 'main') {                                                 // telunjuk kiri mengetuk dan menggeser layar
      D.ketuk += dt; const hp = D.alat, T = D.ketuk % 1.3, turun = T < .75 ? max(0, sin(T / .75 * PI * 3)) : 0, x = .016 * sin(D.ketuk * 1.7), z = .030 * sin(D.ketuk * 1.1); hp.updateWorldMatrix(true, false); C.mau.Ki = { g: hp.localToWorld(V(x, .006 + .022 * (1 - turun), z)), a: V(0, 1, 0).transformDirection(hp.matrixWorld), tipe: 'tunjuk' }; C.mauTunduk = .52 + .03 * sin(C.waktu * .8);
    }
  }
  // kursi tunggu baru dibeli: yang sedang berdiri pindah duduk satu per satu
  async function pindahDuduk(C) {
    const d = C.nanti; if (!d || !d.t || d.t.jenis !== 'diri' || d.pindah) return; d.pindah = true; await d.siap; const akt = d.akt, tutup = simpanDulu(C, d); let siap; d.siap = new Promise(ok => { siap = ok; }); await tutup; const lepas = await giliranJalan(C), t = adaKursi && sofa.find(q => !q.oleh);
    if (t) { d.t.oleh = null; d.t = t; t.oleh = C; d.fase = 'jalan'; C.mauTunduk = 0; const lr = arahLorong(C, t.z, false), [a, ...l] = lorong(t.z, lr.utara); await C.ke(...a, PI / 2, l, []); d.fase = 'duduk'; await C.duduk({ x: Math.max(-1.86, -1.415 - C.kakiL[0]), z: t.z, y: .455, naik: 0, maju: .05, rebah: akt === 'barang' ? .12 : .20 }); }
    lepas(); if (akt === 'barang') d.fase = 'pangku'; else await kegiatan(C, d, akt); d.pindah = false; siap();
  }
  let mejaAda = true; const aturKursi = (kursi, meja) => { if (meja !== mejaAda) { mejaAda = meja; rintangan('Coffee_Table_01', meja ? 0 : 50); } if (kursi !== adaKursi) { adaKursi = kursi; for (const n of ['Sofa_3Seat_01', 'Sofa_3Seat_02']) rintangan(n, kursi ? 0 : 50); if (kursi) for (const C of [...isi_]) pindahDuduk(C).catch(console.error); } };
  const giliranKurir = async () => { await sampai(() => !sibuk && !pintu && (sibuk = true)); let s = false; return () => { if (!s) { s = true; sibuk = false; } }; };
  const api = { aturKursi, menungguDiri: () => antreDiri.filter(t => t.oleh && ['baca', 'main', 'pangku'].includes(t.oleh.nanti.fase)).map(t => t.oleh), adaDuduk: () => sofa.some(t => t.oleh), kursiBar: bar.map(b => b.g), mejaTamu, tolakPulang, tinggalkan, giliranKurir, berhenti, lanjut, duduki, berdiri, keKasir, langsung, pulang, perbarui, saku, tempat, pilih: null }; return api;      // pilih (0-4) untuk mencoba kursi tertentu
};
