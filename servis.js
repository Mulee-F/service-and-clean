'use strict';
// ============ LANGKAH SERVIS GANTI LCD ============
// Satuan di sini 1 = 10 cm, koordinat alas servis: x ke kanan, y ke atas, z ke arah pemain. Titik tengah HP ada di HPX.
// pas = tantangan bar: lebar = lebar daerah hijau (0..1), tempo = detik garis bergerak dari ujung ke ujung. Hapus pas untuk langkah tanpa tantangan.
// Setiap langkah: alat yang dipakai, lama (detik saat manual), auto (detik saat otomatis, jumlah semuanya 60), dan gerak(p) dengan p dari 0 ke 1.
// gerak(p) selalu menghitung posisi dari p, bukan menambah sedikit demi sedikit, jadi langkah yang sama dipakai manual maupun otomatis.
// N = model HP, N2 = model elektronik, GS = mesin gosok dari gosok.js. Hasil: { hp, baterai, port, air, konsol, laptop, layar }, satu paket per jenis servis.
// baterai, port, dan air ada di hplain.js. pakai(kerja, kotor) menambahkan langkah mengelap bodi kalau barangnya kotor.
window.buatServis = function (THREE, N, N2, GS) {
  const { sin, cos, PI, min, max, abs } = Math, V = (x, y, z) => new THREE.Vector3(x, y, z);
  const j = (p, a, b) => min(1, max(0, (p - a) / (b - a))), h = t => t * t * (3 - 2 * t), s = (p, a, b) => h(j(p, a, b)), campur = (a, b, t) => a + (b - a) * t;
  const HPX = V(0, .026, .1), hp = new THREE.Group(), meja = new THREE.Group(), alasHP = new THREE.Group(); let PUSAT = HPX; const ambil = n => { const o = N.getObjectByName(n); if (!o) throw new Error('Bagian tidak ada: ' + n); return o; };
  hp.position.copy(HPX); meja.add(hp, alasHP, GS.grup);
  const B = {}; for (const n of ['Rangka', 'Pelat', 'BautPelat_1', 'BautPelat_2', 'BautPelat_3', 'BautBawah_1', 'BautBawah_2', 'Konektor_LCD', 'Konektor_Baterai', 'LemLama', 'SealBaru']) { B[n] = ambil('HP_' + n); hp.add(B[n]); }
  alasHP.add(ambil('Alas')); const taruh = (n, x, y, z, rx = 0, ry = 0, rz = 0) => { const o = ambil(n); o.position.set(x, y, z); o.rotation.set(rx, ry, rz); alasHP.add(o); return o; };
  const baki = taruh('Baki_LCD', 1.85, .026, 0), kotakLCD = taruh('Kotak_LCD', 1.55, .026, -1.33, 0, -.2, 0); taruh('Botol_Alkohol', 1.05, .026, -1.36);

  // --- LCD: grup bersumbu di engsel kiri. sudut 0 = tertutup, TERBUKA = rebah di kiri, punggungnya menghadap ke atas
  const ENG = V(-.345, .0845, 0), TERBUKA = PI + .085, BAKI = V(1.85 - HPX.x + ENG.x, .044, -HPX.z);
  function buatLCD(nama) { const e = new THREE.Group(), kaca = ambil(nama), nyala = ambil(nama + '_Nyala'); for (const o of [kaca, nyala]) { o.position.set(-ENG.x, 0, 0); e.add(o); } hp.add(e); return { e, nyala }; }
  const lama = buatLCD('HP_LCDLama'), baru = buatLCD('HP_LCDBaru'), film = ambil('HP_Film'); film.position.x -= ENG.x; baru.e.add(film);
  const plugBaru = B.Konektor_LCD.clone(true); hp.add(plugBaru);
  // kabel pita layar: dihitung ulang tiap gerakan, dari punggung LCD ke konektornya
  const oranye = new THREE.MeshStandardMaterial({ color: 0xa85a20, roughness: .5, side: THREE.DoubleSide });
  function buatPita() { const g = new THREE.BufferGeometry(), n = 14, i = []; g.setAttribute('position', new THREE.BufferAttribute(new Float32Array((n + 1) * 6), 3)); for (let k = 0; k < n; k++) i.push(k * 2, k * 2 + 1, k * 2 + 2, k * 2 + 1, k * 2 + 3, k * 2 + 2); g.setIndex(i); const m = new THREE.Mesh(g, oranye); m.frustumCulled = false; m.castShadow = true; hp.add(m); return m; }
  const pitaLama = buatPita(), pitaBaru = buatPita(), q1 = V(), q2 = V();
  function aturPita(m, lcd, plug, ada) {
    m.visible = ada; if (!ada) return; lcd.e.updateMatrix(); q1.set(-.285 - ENG.x, -.003, .195).applyMatrix4(lcd.e.matrix); q2.copy(plug.position); q2.x -= .028; q2.y += .003;
    const a = m.geometry.attributes.position, d = q1.distanceTo(q2), naik = min(.10, .02 + d * .35);
    for (let k = 0; k <= 14; k++) { const t = k / 14, u = 1 - t, x = campur(q1.x, q2.x, t), y = u * u * u * q1.y + 3 * u * u * t * (q1.y + naik) + 3 * u * t * t * (q2.y + naik) + t * t * t * q2.y, z = campur(q1.z, q2.z, t); a.setXYZ(k * 2, x, y, z - .022); a.setXYZ(k * 2 + 1, x, y, z + .022); }
    a.needsUpdate = true; m.geometry.computeVertexNormals();
  }

  // --- alat: titik (0,0,0) = ujung kerja, badan alat ke arah +y
  const alat = {}; const daftar = (k, nama, n, x, y, z, rx, rz, gagang) => { const o = N.getObjectByName(n) || N2.getObjectByName(n), a = { kunci: k, nama, o, rumah: { p: V(x, y, z), q: new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, 0, rz)) }, p: V(x, y, z), q: new THREE.Quaternion(), mau: V(x, y, z), mauQ: new THREE.Quaternion(), gagang, ikut: 9 }; meja.add(o); a.q.copy(a.rumah.q); a.mauQ.copy(a.rumah.q); alat[k] = a; };
  daftar('bintang', 'Obeng bintang', 'Alat_ObengBintang', .66, .075, .72, -PI / 2, 0, .78); daftar('plus', 'Obeng plus', 'Alat_ObengPlus', .82, .075, .72, -PI / 2, 0, .78);
  daftar('cungkil', 'Pencungkil', 'Alat_Pencungkil', .97, .05, .72, -PI / 2, 0, .62); daftar('pinset', 'Pinset', 'Alat_Pinset', 1.14, .062, .72, -PI / 2, 0, .60);
  daftar('blower', 'Blower udara panas', 'Alat_Blower', .56, .108, 1.33, 0, -PI / 2, .62); daftar('suction', 'Suction cup', 'Alat_Suction', .12, .027, -1.33, 0, 0, .24);
  daftar('plektrum', 'Plektrum', 'Alat_Plektrum', -.40, .034, -1.27, -PI / 2, 0, .10); daftar('kain', 'Kain dan alkohol', 'Alat_Kain', .60, .027, -1.33, 0, 0, .07);
  daftar('kuas', 'Kuas', 'Alat_Kuas', 1.55, .08, .9, -PI / 2, 0, .8); daftar('peniup', 'Peniup debu', 'Alat_Peniup', 1.9, .25, .9, -PI / 2, 0, .7); daftar('spatula', 'Spatula pasta', 'Alat_Spatula', 1.5, .06, .9, -PI / 2, 0, .6); daftar('suntik', 'Suntikan pasta', 'Alat_Suntik', 1.7, .09, .9, -PI / 2, 0, .5);
  const eu = new THREE.Euler(), sorot = (k, x, y, z, rx = 0, rz = 0, putar = 0) => { const a = alat[k]; a.mau.set(x + PUSAT.x, y + PUSAT.y, z + PUSAT.z); a.mauQ.setFromEuler(eu.set(rx, 0, rz)); if (putar) a.mauQ.multiply(new THREE.Quaternion().setFromAxisAngle(V(0, 1, 0), putar)); };
  const sorotQ = (k, p, q) => { const a = alat[k]; a.mau.copy(p).add(PUSAT); a.mauQ.copy(q); };
  const pulang = k => { const a = alat[k]; a.mau.copy(a.rumah.p); a.mauQ.copy(a.rumah.q); };

  // --- udara panas: lingkaran cahaya lembut di bawah moncong
  const kv = document.createElement('canvas'); kv.width = kv.height = 64; const c2 = kv.getContext('2d'), gr = c2.createRadialGradient(32, 32, 2, 32, 32, 32); gr.addColorStop(0, 'rgba(255,120,30,.85)'); gr.addColorStop(1, 'rgba(255,60,0,0)'); c2.fillStyle = gr; c2.fillRect(0, 0, 64, 64);
  const panas = new THREE.Mesh(new THREE.PlaneGeometry(.42, .42), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(kv), transparent: true, depthWrite: false })); panas.rotation.x = -PI / 2; hp.add(panas);

  // --- keadaan awal tiap bagian, untuk pelanggan berikutnya
  const asal = new Map(); for (const o of [...Object.values(B), plugBaru, film]) asal.set(o, { p: o.position.clone(), r: o.rotation.clone() });
  const wadah = (i, k) => V(-1.98 + i * .36 - HPX.x + (k % 2 - .5) * .10, .012, -1.33 - HPX.z + (k > 1 ? .07 : -.03));      // cekungan baut di alas
  const pindah = (o, dari, ke, t, tinggi = .35) => { o.position.lerpVectors(dari, ke, t); o.position.y += sin(PI * t) * tinggi; };
  const bahan = o => { let m = null; o.traverse(x => { if (x.isMesh) m = m || x.material; }); return m; }, layarBaru = bahan(baru.nyala), _ = 0; 
  const lcdDi = (l, x, y, z, a) => { l.e.position.set(x, y, z); l.e.rotation.set(0, 0, a); };
  const bahanLama = bahan(lama.nyala), terangLama = bahanLama ? bahanLama.emissiveIntensity : 1; let padamHP = false;
  // tombol daya di sisi kanan ditahan: layarnya berkedip lalu gelap. n = layar yang sedang terpasang, m = bahannya
  const matikanHP = (n, m, dasar) => ({ judul: 'Matikan HP', sasaran: 'Klik tombol daya di sisi kanan', titik: V(.38, .1, -.26), gerak: p => { padamHP = p >= .62; n.visible = !padamHP; if (m) m.emissiveIntensity = dasar * (p < .25 ? 1 : p < .62 ? .55 - .45 * j(p, .25, .62) : 1); } });
  const LAMA = V(-1.79 - HPX.x + .345, .024, -HPX.z);
  function ulang() { padamHP = false; if (bahanLama) bahanLama.emissiveIntensity = terangLama;
    for (const [o, a] of asal) { o.position.copy(a.p); o.rotation.copy(a.r); o.visible = true; } B.SealBaru.visible = plugBaru.visible = panas.visible = false; LEM.kotori();
    lcdDi(lama, ENG.x, ENG.y, 0, 0); lcdDi(baru, BAKI.x, BAKI.y, BAKI.z, 0); lama.nyala.visible = true; baru.nyala.visible = false; lama.e.visible = baru.e.visible = true; pitaLama.visible = pitaBaru.visible = false; for (const k in alat) pulang(k); layarBaru.emissiveIntensity = 1;
  }
  // jalur keliling tepi layar, t 0..1, mulai dari bawah tengah berlawanan arah jarum jam
  const keliling = (t, m = 0) => { const X = .335 - m, Z = .735 - m, L = [[0, Z], [X, Z], [X, -Z], [-X, -Z], [-X, Z], [0, Z]], d = L.slice(1).map((q, i) => Math.hypot(q[0] - L[i][0], q[1] - L[i][1])), tot = d.reduce((a, b) => a + b); let r = (t % 1) * tot, i = 0; while (i < 4 && r > d[i]) r -= d[i++]; r /= d[i]; return [campur(L[i][0], L[i + 1][0], r), campur(L[i][1], L[i + 1][1], r)]; };
  const BP = [B.BautPelat_1, B.BautPelat_2, B.BautPelat_3], BB = [B.BautBawah_1, B.BautBawah_2];

  function bautBawah(p, pasang) { if (window.CATAT) CATAT.push({ p, n: 2, span: i => [i * .5, i * .5 + .5], balik: pasang, u: [.22, .66], titik: i => asal.get(BB[i]).p.clone().add(V(0, 0, .02)) });                                          // dua baut di sisi bawah, sumbunya mendatar ke arah pemain
    BB.forEach((b, i) => { const a0 = asal.get(b).p, q = j(p, i * .5, i * .5 + .5), t = pasang ? 1 - q : q, u = h(j(t, .22, .66)), v = h(j(t, .70, 1)), luar = a0.clone(); luar.z += .11;
      if (v > 0) { pindah(b, luar, wadah(0, i), v); b.rotation.set(-PI / 2 * v, 0, i * 1.7 * v); } else { b.position.copy(a0); b.position.z += .11 * u; b.rotation.set(0, 0, u * 22); }
      if (q > 0 && q < 1) sorot('bintang', a0.x, a0.y, a0.z + .012 + .11 * u + (t < .22 ? .22 * (1 - t / .22) : 0) + v * .25, PI / 2 - .10, 0, u * 22); });
  }
  function bautPelat(p, pasang) { if (window.CATAT) CATAT.push({ p, n: 3, span: i => [i * .27, i * .27 + .27], balik: pasang, u: [.22, .66], titik: i => asal.get(BP[i]).p.clone().add(V(0, .015, 0)) });
    BP.forEach((b, i) => { const a0 = asal.get(b).p, q = j(p, i * .27, i * .27 + .27), t = pasang ? 1 - q : q, u = h(j(t, .22, .66)), v = h(j(t, .70, 1)), luar = a0.clone(); luar.y += .09;
      if (v > 0) pindah(b, luar, wadah(1, i), v); else { b.position.copy(a0); b.position.y += .09 * u; } b.rotation.set(0, u * 20, 0);
      if (q > 0 && q < 1) sorot('plus', a0.x, a0.y + .012 + .09 * u + (t < .22 ? .22 * (1 - t / .22) : 0) + v * .25, a0.z, .20, -.24, u * 20); });
  }
  const pelatPindah = t => { const a = asal.get(B.Pelat).p; pindah(B.Pelat, a, wadah(2, 0).add(V(.05, .012, .03)), t, .45); B.Pelat.rotation.y = t * .5; };
  const cabut = (o, t, lcd) => { const a = asal.get(o); o.position.copy(a.p); if (lcd) { o.position.y += .035 * t; o.position.x -= .02 * t; o.rotation.z = .25 * t; } else o.rotation.z = -.34 * t; };

  // --- menggosok: alat mengikuti titik x, z di bidang lapis kotorannya
  const mq = new THREE.Matrix4(), qa = new THREE.Quaternion(), qb = new THREE.Quaternion(), va = V(), vb = V(), SIKAP = { kain: [0, 0, 0], kuas: [.42, -.38, 0], peniup: [1.02, -.52, .16], spatula: [.95, -.25, .004] };
  function poseGosok(g, x, z, ax = 0, az = 0) {
    const a = alat[g.alat], L = g.lap, [rx, rz, naik] = SIKAP[g.alat]; L.acuan.updateWorldMatrix(true, false); mq.copy(meja.matrixWorld).invert().multiply(L.acuan.matrixWorld); a.mau.set(x, g.y + L.arah * naik, z).applyMatrix4(mq); mq.decompose(va, qa, vb); if (L.arah < 0) qa.multiply(qb.setFromAxisAngle(va.set(0, 0, 1), PI));
    a.mauQ.copy(qa).multiply(qb.setFromEuler(eu.set(rx + az * .5, 0, rz - ax * .5))); if (g.alat === 'peniup') a.o.scale.set(1 - .12 * abs(sin(GS.detak * 9)), 1, 1 - .12 * abs(sin(GS.detak * 9))); else a.o.scale.setScalar(g.skala || 1);
  }
  const LEM = new GS.Lapis({ meshes: [B.LemLama], acuan: hp, kotak: [-.36, .36, -.76, .76], jenis: 'lem', r: .085, basah: true, lintasan: t => keliling(t, .006) }), GOSOK_LEM = { lap: LEM, alat: 'kain', y: .086, skala: .5, ajak: 'Gosok sisa lem di sekeliling rangka', selesai: () => { B.LemLama.visible = false; B.SealBaru.visible = true; } };
  const LANGKAH = [
    { judul: 'Buka 2 baut bawah', pas: { ukur: 'Tekanan obeng', rusak: 'Kepala baut aus', lebar: 0.24, tempo: 1.35 }, alat: 'bintang', sasaran: 'Klik baut di sisi bawah HP', titik: V(0, .08, .78), el: 36, dekat: [0, .75, .20], lama: 3.6, auto: 6, gerak: p => bautBawah(p, false) },
    { judul: 'Panaskan tepi layar', pas: { ukur: 'Suhu blower', rusak: 'Kepanasan, komponen dalam kena', lebar: 0.22, tempo: 1.3 }, alat: 'blower', sasaran: 'Klik tepi layar untuk melunakkan lem', titik: V(.3, .1, .5), lama: 3.6, auto: 6, gerak: p => { const [x, z] = keliling(p); sorot('blower', x, .33, z, .30, -.38); panas.visible = p > .02 && p < .98; panas.position.set(x, .108, z); panas.material.opacity = min(1, j(p, 0, .1) * 1.4) * (1 - j(p, .9, 1)) * (.8 + .2 * sin(p * 90)); } },
    { judul: 'Angkat sedikit layarnya', pas: { ukur: 'Kuat tarikan', rusak: 'Ditarik terlalu keras', lebar: 0.22, tempo: 1.2 }, alat: 'suction', sasaran: 'Klik layar untuk menempelkan suction cup', titik: V(.12, .1, .35), lama: 2.4, auto: 4, gerak: p => { const t = s(p, 0, .3), a = .085 * s(p, .5, .85), lepas = s(p, .9, 1); lama.e.rotation.z = a; const x = .13, y = ENG.y + .017 + sin(a) * (x - ENG.x); sorot('suction', x, campur(y + .45, y, t) + lepas * .4, .36, 0, a); alat.suction.o.scale.y = 1 - .22 * sin(PI * j(p, .3, .5)); } },
    { judul: 'Lepaskan lem, buka layar', bawa: p => p > .64 && [lama.e, [.69, 0, .42], [.36, 0, .76]], pas: { ukur: 'Dalamnya plektrum', rusak: 'Terlalu dalam, kabel tergores', lebar: 0.2, tempo: 1.2 }, alat: 'plektrum', sasaran: 'Klik celah layar untuk menyelipkan plektrum', titik: V(.35, .1, .2), lama: 3.6, auto: 5, gerak: p => { const q = j(p, 0, .62), [x, z] = q < .28 ? [campur(-.25, .33, q / .28), .745] : q < .8 ? [.352, campur(.72, -.72, (q - .28) / .52)] : [campur(.33, -.2, (q - .8) / .2), -.745]; const kn = q >= .28 && q < .8; sorot('plektrum', x, .100, z, kn ? 0 : (q < .28 ? 1 : -1) * 1.15, kn ? -1.15 : 0); if (p > .62) { alat.plektrum.mau.y += .5 * s(p, .62, .8); alat.plektrum.mau.x += .3 * s(p, .62, .8); } lama.e.rotation.z = campur(.085, TERBUKA, s(p, .64, 1)); aturPita(pitaLama, lama, B.Konektor_LCD, lama.e.rotation.z > .2); } },
    { judul: 'Buka pelat pelindung', pas: { ukur: 'Tekanan obeng', rusak: 'Baut pelat dol', lebar: 0.19, tempo: 1.1 }, alat: 'plus', sasaran: 'Klik 3 baut kecil di pelat logam', titik: V(-.2, .09, .2), dekat: [-.12, .12, .125], lama: 4.2, auto: 6, gerak: p => { bautPelat(j(p, 0, .82), false); if (p > .82) sorot('plus', campur(-.197, wadah(2, 0).x, s(p, .84, 1)), .14 + sin(PI * s(p, .84, 1)) * .45, campur(.195, wadah(2, 0).z, s(p, .84, 1)), .2, -.24); pelatPindah(s(p, .84, 1)); } },
    { judul: 'Cabut konektor baterai dan layar', pas: { ukur: 'Kuat cungkilan', rusak: 'Soket konektor retak', lebar: 0.18, tempo: 1.05 }, alat: 'cungkil', satu: [[0, .5, V(-.150, .09, .218)], [.5, 1, V(-.245, .09, .218)]], sasaran: 'Klik konektor di papan sirkuit', titik: V(-.2, .08, .2), dekat: [-.12, .14, .115], lama: 2.6, auto: 4, gerak: p => { const a = s(p, .22, .42), b = s(p, .70, .90), k = p < .5; sorot('cungkil', k ? -.150 : -.245, .070 + (k ? a : b) * .02 + .2 * (1 - s(p, k ? 0 : .5, k ? .2 : .68)), k ? .218 : .218, .55, k ? -.15 : .15); cabut(B.Konektor_Baterai, a); cabut(B.Konektor_LCD, b, true); lama.nyala.visible = a < .6 && !padamHP; aturPita(pitaLama, lama, B.Konektor_LCD, true); } },
    { judul: 'Pindahkan LCD lama', bawa: () => [lama.e, [.02, 0, .15], [.69, 0, .15]], alat: null, sasaran: 'Klik LCD lama yang retak', titik: V(-.75, .08, 0), di: 'lama', lama: 1.8, auto: 3, gerak: p => { const t = s(p, 0, 1), d = ENG.clone(), k = LAMA; lama.e.position.lerpVectors(d, V(k.x, .020, k.z), t); lama.e.position.y += sin(PI * t) * .28; lama.e.rotation.z = campur(TERBUKA, PI, t); const a = asal.get(B.Konektor_LCD).p; B.Konektor_LCD.position.set(a.x - .02 + (k.x - d.x) * t, a.y + .035 - .02 * t + sin(PI * t) * .28, a.z + (k.z - d.z) * t); aturPita(pitaLama, lama, B.Konektor_LCD, true); } },
    { judul: 'Bersihkan sisa lem', alat: 'kain', gosok: GOSOK_LEM, sasaran: 'Klik tepi rangka HP', titik: V(.3, .1, .4), lama: 3.0, auto: 5, gerak: p => { const [x, z] = LEM.otomatis(p); poseGosok(GOSOK_LEM, x, z); B.LemLama.visible = p < 1; B.SealBaru.visible = p >= 1; } },
    { judul: 'Pasang LCD baru', bawa: p => p < .55 && [baru.e, [.02, 0, .15], [.69, 0, .15]], pas: { ukur: 'Tekanan konektor', rusak: 'Pin konektor bengkok', lebar: 0.17, tempo: 1.0 }, alat: null, pakai: 'pinset', satu: [[.55, .78, V(-.245, .09, .195)], [.78, 1, V(-.150, .09, .195)]], sasaran: 'Klik LCD baru di baki', titik: V(1.85, .1, -.1), di: 'baru', lama: 4.0, auto: 6, gerak: p => { const t = s(p, 0, .55); baru.e.position.lerpVectors(BAKI, ENG, t); baru.e.position.y += sin(PI * t) * .75; baru.e.rotation.z = TERBUKA * s(p, .10, .55); plugBaru.visible = p > .52; const b = 1 - s(p, .60, .74), c = 1 - s(p, .82, .96); cabut(plugBaru, b, true); cabut(B.Konektor_Baterai, c); aturPita(pitaBaru, baru, plugBaru, p > .52); const k = p < .78; if (p > .5) sorot('pinset', k ? -.245 : -.150, .074 + (k ? b : c) * .03 + (p < .6 ? .3 * (1 - j(p, .5, .6)) : 0), .195, .45, k ? .1 : -.15); if (p > .97 || p < .5) pulang('pinset'); } },
    { judul: 'Pasang lagi pelatnya', pas: { ukur: 'Kencangnya baut', rusak: 'Terlalu kencang, papan sirkuit retak', lebar: 0.16, tempo: 0.95 }, alat: 'plus', sasaran: 'Klik dudukan pelat di papan sirkuit', titik: V(-.2, .09, .2), dekat: [-.12, .12, .125], lama: 4.0, auto: 5, gerak: p => { pelatPindah(1 - s(p, 0, .18)); if (p < .18) sorot('plus', campur(wadah(2, 0).x, -.197, s(p, 0, .18)), .14 + sin(PI * s(p, 0, .18)) * .45, campur(wadah(2, 0).z, .195, s(p, 0, .18)), .2, -.24); else bautPelat(j(p, .18, 1), true); aturPita(pitaBaru, baru, plugBaru, true); } },
    { judul: 'Tutup layar, kencangkan baut', bawa: p => p < .34 && [baru.e, [.69, 0, .42], [.36, 0, .76]], pas: { ukur: 'Kencangnya baut', rusak: 'Terlalu kencang, layar tertekan', lebar: 0.16, tempo: 0.95 }, alat: 'bintang', sasaran: 'Klik HP untuk menutup layarnya', titik: V(0, .1, .3), el: 40, dekat: [0, .45, .24], lama: 4.4, auto: 6, gerak: p => { const a = TERBUKA * (1 - s(p, 0, .30)); baru.e.rotation.z = a; baru.e.position.y = ENG.y; aturPita(pitaBaru, baru, plugBaru, a > .2); if (p < .34) sorot('bintang', .1, .3, 1.15, PI / 2 - .2, 0); else bautBawah(j(p, .34, 1), true); } },
    { judul: 'Nyalakan dan uji layar', tekan: true, alat: null, sasaran: 'Klik tombol daya di sisi kanan', titik: V(.38, .1, -.26), lama: 3.4, auto: 4, gerak: p => { const l = s(p, 0, .34); film.position.y = asal.get(film).p.y + l * .5; film.rotation.x = -l * 1.5; film.position.z = asal.get(film).p.z - l * .4; film.visible = p < .34; baru.nyala.visible = p > .42; layarBaru.emissiveIntensity = p < .66 ? .25 + .25 * (Math.floor(p * 26) % 2) : s(p, .66, .85) * 1.05; } },
  ];
  // akhir tiap langkah: pastikan tepat di posisi selesai
  let KINI = null; const selesaikan = i => { const L = KINI.LANGKAH[i]; if (L.gosok) { L.gosok.lap.bersihkan(); if (L.gosok.selesai) L.gosok.selesai(); } else L.gerak(1); const k = L.alat || L.pakai; if (k) { pulang(k); alat[k].o.scale.setScalar(1); } panas.visible = false; };
  const vL = V();
  function perbarui(dt, aktif, lembut) {                                          // alat menyusul posisi yang diminta, jadi perpindahannya selalu halus
    for (const k in alat) { const a = alat[k]; if (a.tahan && lembut) { a.o.position.copy(a.p); a.o.quaternion.copy(a.q); a.ikut = 4; continue; } const jauh = a.p.distanceTo(a.mau); a.ikut += ((aktif === k ? (lembut && jauh > .30 ? 7 : 40) : lembut ? 6 : 8) - a.ikut) * min(1, dt * (lembut ? 7 : 3)); const t = 1 - Math.exp(-dt * a.ikut), d = a.p.distanceTo(a.mau); if (lembut) { const jr = a.p.distanceTo(a.mau), lk = min(jr * (1 - Math.exp(-a.ikut * dt)), (a.kec = min(15, (a.kec || 0) + 70 * dt)) * dt); if (jr > 1e-6) a.p.addScaledVector(vL.copy(a.mau).sub(a.p), lk / jr); a.kec = lk / dt; } else a.p.lerp(a.mau, t);      /* saat dipegang tangan, laju alat dibatasi dan bertambah perlahan */ if (lembut) { const sd = a.q.angleTo(a.mauQ); a.kecQ = min(6.5, (a.kecQ || 0) + 40 * dt); const lk = min(sd * t, a.kecQ * dt); if (sd > 1e-4) a.q.slerp(a.mauQ, lk / sd); a.kecQ = lk / dt; } else a.q.slerp(a.mauQ, t); a.o.position.copy(a.p); if (aktif !== k && d > .3) a.o.position.y += min(.25, d * .2); a.o.quaternion.copy(a.q); }
  }
  // --- asap kecil saat HP rusak total
  const ka = document.createElement('canvas'); ka.width = ka.height = 64; const c3 = ka.getContext('2d'), g3 = c3.createRadialGradient(32, 32, 2, 32, 32, 32); g3.addColorStop(0, 'rgba(70,68,66,.75)'); g3.addColorStop(1, 'rgba(70,68,66,0)'); c3.fillStyle = g3; c3.fillRect(0, 0, 64, 64);
  const tAsap = new THREE.CanvasTexture(ka), kepul = [...Array(12)].map((_, i) => { const o = new THREE.Sprite(new THREE.SpriteMaterial({ map: tAsap, transparent: true, depthWrite: false })); o.visible = false; hp.add(o); return o; });
  const asap = p => kepul.forEach((o, i) => { const t = p * 1.7 - i * .06; o.visible = t > 0 && t < 1; o.position.set(-.18 + sin(i * 2.4) * .16 + t * .25, .12 + t * .5, .05 + cos(i * 1.7) * .22 - t * .5); o.scale.setScalar(.12 + t * .5); o.material.opacity = sin(PI * min(1, max(0, t))) * .8; });
  const goyang = p => { const a = (1 - p) * .035; hp.position.set(HPX.x + sin(p * 60) * a, HPX.y, HPX.z + cos(p * 47) * a * .6); if (p >= 1) hp.position.copy(HPX); };
  const TATA_HP = {}; for (const k in alat) if (!['kuas', 'peniup', 'spatula', 'suntik'].includes(k)) TATA_HP[k] = { p: alat[k].rumah.p.clone(), q: alat[k].rumah.q.clone() };
  // pakai(kerja): menampilkan perangkat, alas, dan alat yang dibutuhkan servis itu saja
  const M = { THREE, N2, GS, meja, alat, sorot, sorotQ, pulang, poseGosok, panas, j, h, s, campur, V, keAlas: v => v.clone().sub(PUSAT), pakai(K, kotor = null) {
    KINI = K; GS.aktif(baru.e, K.kunci !== 'hp'); baki.visible = K.kunci === 'hp' || !!K.baki; kotakLCD.visible = K.kunci === 'hp'; HL.alasPort.visible = !!K.penyangga; HL.selotip.visible = !!K.baki; for (const x of Object.values(KERJA)) x.hp.visible = x.hp === K.hp; if (K.hp !== hp) hp.visible = false; PUSAT = K.HPX; alasHP.visible = K.hp === hp; M.alasBesar.visible = !alasHP.visible;
    for (const k in alat) { const t = K.tata[k], a = alat[k]; a.o.visible = !!t; a.o.scale.setScalar(1); if (t) { a.rumah.p.copy(t.p); a.rumah.q.copy(t.q); } pulang(k); a.p.copy(a.rumah.p); a.q.copy(a.rumah.q); } K.ulang(); K.inti = K.inti || K.LANGKAH; const lapBodi = K.bersihBodi && K.bersihBodi(kotor); K.LANGKAH = lapBodi ? [lapBodi, ...K.inti] : K.inti;
    let tot = 0; for (const l of K.LANGKAH) { l.auto0 = l.auto0 || l.auto; tot += l.auto0; } for (const l of K.LANGKAH) l.auto = l.auto0 * 60 / tot;       // servis auto selalu 60 detik
  } };
  const HL = buatHPLain(M, { hp, B, lama, baru, film, plugBaru, pitaBaru, aturPita, bautBawah, bautPelat, pelatPindah, cabut, keliling, LEM, GOSOK_LEM, matikanHP, ENG, TERBUKA, HPX, asal, wadah, layarBaru, asap, goyang, TATA_HP, ulang, pasangDi: lcdDi });
  const KERJA = { ...HL.KERJA, hp: { daya: matikanHP(lama.nyala, bahanLama, terangLama), kunci: 'hp', nama: 'Ganti LCD HP', benda: 'HP', bersihBodi: HL.siapkanBodi, asap, goyang, meja, hp, HPX, alat, LANGKAH, ulang() { ulang(); HL.normal(); }, selesaikan, perbarui, sorot, pulang, lama, baru, poseGosok, tata: TATA_HP, bagian: { hp: B.Rangka, lama: lama.e, baru: baru.e }, mati: () => { padamHP = true; lama.nyala.visible = baru.nyala.visible = false; }, tampilBawa: (m, jadi) => { lama.e.visible = m || !jadi; baru.e.visible = m || jadi; }, tangan: (L, p) => { const l = L.di === 'lama' ? lama : L.di === 'baru' && p < .6 ? baru : null; return l && [l.e.localToWorld(V(.35, 0, .6)).add(V(.03, .035, .03)), l.e.localToWorld(V(.2, 0, .2)).add(V(-.02, .05, .02))]; } } };
  Object.assign(KERJA, buatElektronik(M)); for (const k in KERJA) { KERJA[k].perbarui = perbarui; if (KERJA[k].hp === hp) KERJA[k].selesaikan = selesaikan; } HL.lapisAwal(); M.siapkanLapis(); return { meja, KERJA, KOTOR: HL.KOTOR, pakai: M.pakai };
};
