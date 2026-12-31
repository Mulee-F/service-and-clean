'use strict';
const { THREE, GLTF } = window.SAR3D, $ = id => document.getElementById(id);
const HP = matchMedia('(pointer:coarse)').matches;

// ============ 1. MESIN GAMBAR ============
const renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' });
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = .92;
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.shadowMap.autoUpdate = false;                       // toko diam: bayangan cukup digambar saat ada yang bergerak
document.body.prepend(renderer.domElement);
const scene = new THREE.Scene(), kamera = new THREE.OrthographicCamera(-1, 1, 1, -1, 6, 46);        // jarak dekat-jauh dibuat rapat supaya bayangan sudut teliti
// Kamera ORTOGRAFIK: tanpa perspektif, benda jauh dan dekat sama besar. TINGGI = berapa meter dunia yang muat dari atas ke bawah layar.
const ISO = 35.264, D = Math.PI / 180, ARAH = new THREE.Vector3();
const K = { lebar: 1.28, fokus: new THREE.Vector3(0, 1.5, 0), tinggi: 7.9, az: -45, el: ISO };          // az = arah samping, el = kemiringan menunduk (derajat)
function aturKamera() { ARAH.set(Math.sin(K.az * D) * Math.cos(K.el * D), Math.sin(K.el * D), Math.cos(K.az * D) * Math.cos(K.el * D)); const a = innerWidth / innerHeight, t = Math.max(K.tinggi, K.tinggi * K.lebar / a); kamera.top = t / 2; kamera.bottom = -t / 2; kamera.left = -t * a / 2; kamera.right = t * a / 2; const luas = t > 1.6; kamera.near = luas ? 4 : 6; kamera.far = luas ? 82 : 46; kamera.position.copy(K.fokus).addScaledVector(ARAH, luas ? 38 : 20);      // saat toko terlihat utuh, jarak pandang mencakup sungai sampai seberang jalan
  kamera.lookAt(K.fokus); kamera.updateProjectionMatrix(); kamera.updateMatrixWorld(); }
const efek = buatEfek(THREE, renderer, { sampel: HP ? 8 : 14 }), RAPAT = HP ? 1.25 : 1;
let kerapatan = Math.min(Math.max(devicePixelRatio, 1.5), 2);                    // titik gambar per piksel layar; turun sendiri kalau perangkatnya berat, tapi MSAA 4x tetap menyala
function ukur() { renderer.setPixelRatio(kerapatan); renderer.setSize(innerWidth, innerHeight); aturKamera(); }
addEventListener('resize', ukur); ukur();

// ============ 2. CAHAYA ============  (lampu di Blender tidak ikut ke GLB, jadi dibuat di sini)
scene.background = new THREE.Color(0xc4bbae);
{ // pantulan lingkungan sederhana, supaya baja dan kaca tidak hitam
  const s = new THREE.Scene(), k = (w, h, d, x, y, z, c, e) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(e), side: THREE.BackSide })); m.position.set(x, y, z); s.add(m); };
  k(10, 6, 10, 0, 0, 0, 0xcfc4b6, .55); k(4, .2, 4, 0, 2.7, 0, 0xfff0dc, 5); k(6, 3, .2, 0, 0, 4.7, 0xe9f0ff, 2);
  const p = new THREE.PMREMGenerator(renderer); scene.environment = p.fromScene(s, .03).texture; scene.environmentIntensity = .46; p.dispose();
}
const matahari = new THREE.DirectionalLight(0xfff0dc, 1.75); matahari.position.set(-5.5, 8, 3.2); matahari.target.position.set(0, .6, 0); scene.add(matahari, matahari.target); const lampuToko = { matahari, scene, renderer, titik: [], sekitar: 1 };
matahari.castShadow = true; matahari.shadow.mapSize.set(2048, 2048); matahari.shadow.bias = -.0005; matahari.shadow.normalBias = .02; matahari.shadow.radius = 5;
Object.assign(matahari.shadow.camera, { left: -5.2, right: 5.2, top: 5, bottom: -5, near: 1, far: 22 });
for (const [x, y, z, i] of [[-.2, 2.3, -1.5, 2.4], [1.75, 1.6, .7, 1.8], [-.3, .9, -.2, .7]]) { const l = new THREE.PointLight(0xffc88a, i, 4, 1.8); l.position.set(x, y, z); l.userData.dasar = i / .8; scene.add(l); lampuToko.titik.push(l); }
const tanah = new THREE.Mesh(new THREE.CircleGeometry(60, 48), new THREE.MeshStandardMaterial({ color: 0x9d9386, roughness: .95 })); tanah.rotation.x = -Math.PI / 2; tanah.position.y = -1.6; scene.add(tanah);

// ============ 3. MEMUAT MODEL ============  (cara SAR Patrol: GLB dalam berkas .js, jadi jalan juga tanpa server)
const muatSkrip = src => new Promise((ok, gagal) => { const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = () => gagal(new Error('Berkas tidak ditemukan: ' + src)); document.head.append(s); });
async function muatGLB(nama) {
  await muatSkrip(`assets/m_${nama}.js`);
  const b = Uint8Array.from(atob(window.__GLB[nama]), c => c.charCodeAt(0)); delete window.__GLB[nama];
  const cib = window.createImageBitmap; window.createImageBitmap = undefined;     // gambar dibaca lewat <img>, supaya jalan juga di halaman yang membatasi fetch
  try { const muat = new GLTF().parseAsync(b.buffer, ''); const a = (await muat).scene; rapatkanModel(nama, a); return a; } finally { window.createImageBitmap = cib; }
}

// ============ TOKO, MEJA SERVIS, DAN ORANG ============
const irisan = new THREE.Group(), adegan = { pelanggan: [] }; let S, GS, BENGKEL, TUNGGU, KOPI, KIOS, KEJADIAN, TEMUAN;      // S = servis yang sedang dikerjakan (hp, konsol, laptop, atau layar), GS = mesin gosok
async function siapkan() {
  const [toko, benda, tubuh, listrik] = await Promise.all([muatGLB(HP ? 'toko_lo' : 'toko'), muatGLB('servis'), muatGLB(USAHA.D.pemain && USAHA.D.pemain.jk === 'p' ? 'teknisi_p' : 'teknisi'), muatGLB('elektronik'), siapkanPelanggan(0)]); scene.add(toko); rapikan(THREE, toko);
  toko.getObjectByName('Door_Sliding').visible = false; adegan.halangan = ['Magnifier_Lamp', 'Plant_Worktop'].map(n => toko.getObjectByName(n));
  for (const r of [toko, benda, listrik]) r.traverse(o => { if (!o.isMesh) return; const m = o.material; if (m.alphaTest) m.alphaToCoverage = true; if (m.name === 'M_WorktopGrey') m.roughness = 1.7; o.castShadow = !m.transparent; o.receiveShadow = true; for (const t of [m.map, m.normalMap, m.emissiveMap]) if (t) t.anisotropy = 8; if (m.name === 'M_Glass') m.depthWrite = false; if (m.name === 'M_EmissiveWarm') m.emissiveIntensity = 2.5; });
  const besi = new THREE.MeshStandardMaterial({ color: 0x2b2c2f, roughness: .55, metalness: .3 }), b = (x0, x1, y1, z0, z1) => { const m = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0, y1, z1 - z0), besi); m.position.set((x0 + x1) / 2, y1 / 2, (z0 + z1) / 2); m.castShadow = m.receiveShadow = true; irisan.add(m); };
  b(-.86, 1.15, .02, 2.35, 2.5); b(-2.334, -2.325, 1.119, -1.8985, -1.1015); irisan.children[0].scale.z = .98; scene.add(irisan);
  adegan.dinding = buatDinding(THREE, toko, besi, TABRAKAN); toko.getObjectByName('Luar').visible = false; scene.add(adegan.dinding.wadah);
  TUNGGU = buatTunggu(THREE, { scene, toko, jeda, sampai, animasi, GQ, renderer, dekap, LOKET, PINTU, rintangan(nama, geser) { const k = kotak.find(q => q.nama === nama); k.g0 = k.g0 ?? k.z0; k.t0 = k.t0 ?? k.z1; k.z0 = k.g0 + geser; k.z1 = k.t0 + geser; petakan(); } });
  await muatSkrip('assets/m_lingkungan.js'); adegan.lingkungan = await buatLingkungan(THREE, { scene, renderer, toko, dinding: adegan.dinding.grup, ringan: HP, sinar: new THREE.Vector3(-5.5, 7.4, 3.2).normalize() });
  GS = buatGosok(THREE); BENGKEL = buatServis(THREE, benda, listrik, GS); S = BENGKEL.KERJA.hp; BENGKEL.pakai(S); S.meja.scale.setScalar(.1); S.meja.position.copy(ALAS); scene.add(S.meja); S.meja.updateMatrixWorld(true);
  // salinan barang besar yang dipangku pelanggan saat antre, dan yang dibawa pulang. Barang aslinya hanya satu dan sedang ada di meja servis
  { const salin = new Map(), polos = m => { if (!salin.has(m)) salin.set(m, m.clone()); return salin.get(m); }; for (const k of Object.keys(BENGKEL.KERJA)) { const K = BENGKEL.KERJA[k]; BENGKEL.pakai(K); K.tampilBawa(false, false); const h = K.hp.clone(true); h.visible = true; h.position.set(0, 0, 0); h.quaternion.identity(); h.traverse(o => { if (o.isMesh) o.material = Array.isArray(o.material) ? o.material.map(polos) : polos(o.material); }); if (K.besar) CONTOH[k] = { h, pegangan: K.pegangan }; else CONTOH_K[k] = h; } BENGKEL.pakai(S); }
  adegan.hias = buatHias(THREE, { scene, toko, renderer }); KOPI = buatKopi(THREE, { scene, renderer, jeda, animasi, sampai });
  buatJalanan(THREE, { scene, Orang, ORANG, muatGLB, sampai, jeda, ringan: HP, sinar: new THREE.Vector3(-5.5, 7.4, 3.2).normalize(), bahan: adegan.lingkungan.bahan, GQ, SUARA, pelanggan: () => adegan.pelanggan, teknisi: () => adegan.teknisi, tunggu: () => TUNGGU, bebas: o => !adegan.pelanggan.some(p => USAHA.mirip(p.no, o)) && !USAHA.segera(o), tenang: () => !G.bar && !G.gosok });
  buatKhusus(THREE, { scene, dinding: adegan.dinding });
  TEMUAN = buatTemuan(THREE, { scene, kamera, SUARA }); KIOS = buatKios(THREE, { scene, toko, dinding: adegan.dinding, renderer, contoh: CONTOH, SUARA, jeda, animasi });
  adegan.teknisi = new Orang(tubuh, { langkah: .9 });
  buatRupa(THREE, { scene, toko, dinding: adegan.dinding, TUNGGU, KIOS, hias: adegan.hias, renderer, meja: S.meja, SUARA, jeda, animasi, sampai, besi, irisan });
}
const ALAS = new THREE.Vector3(.62, .9005, -2.02), KASIR = [-.60, -1.30], LOKET = [-.60, -.13], PINTU = [.35, 3.5], CONTOH = {}, CONTOH_K = {}, LOKET2 = -1.02, KERJA = [.62, -1.54], TARUH = new THREE.Vector3(-.60, 1.0505, -.66);

const kotak = TABRAKAN.filter(k => !/^(Door_Sliding|Waste_Bin)/.test(k.nama)).map(k => /^Coffee_Table/.test(k.nama) ? { ...k, x0: k.x0 + .15, x1: k.x1 + .15, z0: k.z0 + .12, z1: k.z1 + .12 } : { ...k });      // meja tamu digeser di tunggu.js
const padat = (x, z, r = .2) => kotak.some(k => x > k.x0 - r && x < k.x1 + r && z > k.z0 - r && z < k.z1 + r) || Math.abs(x) > 4.5 || z > 5 || z < -2.4 || (z < 2.3 && Math.abs(x) > 2.4);
// peta kotak-kotak 10 cm: dari tempat pemain menyebar sampai semua lantai yang bisa dicapai, lalu diambil yang terdekat dengan tujuan
const PETAK = .1, NX = 91, NZ = 76, X0 = -4.5, Z0 = -2.5, bebas = new Uint8Array(NX * NZ), petakan = () => { for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) bebas[j * NX + i] = padat(X0 + i * PETAK, Z0 + j * PETAK, 0.2 + .015) ? 0 : 1; }; petakan();
const lurus = (a, b) => { const n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / .05); for (let k = 0; k <= n; k++) if (padat(a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n, 0.2 + .01)) return false; return true; };
function cariRute(P, tx, tz) {
  const bobot = new Float32Array(NX * NZ).fill(Infinity), dari = new Int32Array(NX * NZ).fill(-1), sel = (x, z) => THREE.MathUtils.clamp(Math.round((z - Z0) / PETAK), 0, NZ - 1) * NX + THREE.MathUtils.clamp(Math.round((x - X0) / PETAK), 0, NX - 1);
  let awal = sel(P.x, P.z); if (!bebas[awal]) { let d = 9; for (let q = 0; q < bebas.length; q++) if (bebas[q]) { const e = Math.hypot(X0 + q % NX * PETAK - P.x, Z0 + (q / NX | 0) * PETAK - P.z); if (e < d) { d = e; awal = q; } } }
  bobot[awal] = 0; let akhir = awal, dekat = Infinity;
  const q = [awal]; for (let h = 0; h < q.length; h++) { const c = q[h], i = c % NX, j = c / NX | 0, d = Math.hypot(X0 + i * PETAK - tx, Z0 + j * PETAK - tz); if (d < dekat - 1e-6) { dekat = d; akhir = c; }
    for (const [di, dj, w] of [[1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1], [1, 1, 1.41], [1, -1, 1.41], [-1, 1, 1.41], [-1, -1, 1.41]]) { const a = i + di, b = j + dj, n = b * NX + a; if (a < 0 || b < 0 || a >= NX || b >= NZ || !bebas[n] || (di && dj && (!bebas[j * NX + a] || !bebas[b * NX + i]))) continue; if (bobot[c] + w < bobot[n] - 1e-4) { bobot[n] = bobot[c] + w; dari[n] = c; q.push(n); } } }
  const t = []; for (let c = akhir; c !== -1; c = dari[c]) t.unshift([X0 + c % NX * PETAK, Z0 + (c / NX | 0) * PETAK]);
  const rute = []; let a = [P.x, P.z], k = 0; while (k < t.length - 1) { let m = t.length - 1; while (m > k + 1 && !lurus(a, t[m])) m--; a = t[m]; rute.push(a); k = m; } return rute;                    // buang belokan yang tidak perlu
}

// ============ ORANG: rangka, jalan, dan tangannya ada di orang.js ============
const v = () => new THREE.Vector3(), t1 = v(), t2 = v(), t3 = v(), t4 = v(), QA = new THREE.Quaternion(), QB = new THREE.Quaternion();

// ============ PENUNGGU: supaya alur cerita bisa ditulis berurutan dengan await ============
let jam = 0; const antrean = [];
const sampai = syarat => new Promise(ok => antrean.push({ syarat, ok })), jeda = d => { const t = jam + d; return sampai(() => jam >= t); };
const animasi = (d, f) => { const t = jam; return sampai(() => { const p = Math.min(1, (jam - t) / d); f(p); return p >= 1; }); };
const Orang = buatOrang(THREE, { scene, renderer, cariRute: (P, x, z) => cariRute(P, x, z), sampai, padat: (x, z, r) => padat(x, z, r) });
const pilihan = (nama, isi, ...tombol) => new Promise(ok => {           // kartu percakapan dengan satu atau dua tombol
  const k = $('kartu'); k.children[0].textContent = nama; k.children[1].textContent = CERITA.sapaan(isi); k.children[2].replaceChildren(...tombol.map(([t, kecil], i) => { const b = document.createElement('button'); b.textContent = t; if (i) b.className = 'dua'; if (kecil) { const s = document.createElement('small'); s.textContent = kecil; b.append(s); } b.onclick = () => { k.hidden = true; ok(i); }; return b; })); UI.kartu(TARIF, kasusKe(G.i)); k.hidden = false;
});
const berita = (kecil, judul, isi = '', bilah = 0) => { $('hud').hidden = !judul; $('tKecil').textContent = kecil; $('tJudul').textContent = judul || ''; $('tIsi').textContent = isi; $('uang').textContent = rupiah(G.uang); $('uang').className = G.uang < 0 ? 'minus' : ''; $('rusak').hidden = G.state !== 'manual'; [...$('rusak').children[1].children].forEach((o, i) => { o.className = i < G.rusak ? 'kena' : ''; }); $('rusak').setAttribute('aria-label', `Rusak ${G.rusak} dari ${BATAS}`); $('bilah').firstChild.style.width = bilah * 100 + '%'; };

// ============ ALUR TOKO ============
// m = berkas modelnya (assets/m_oXX.js). langkah: 1 = langkah biasa, lebih kecil untuk rok dan sarung. belakang: tangan kiri di balik punggung saat berdiri.
const ORANG = [
  { m: 'o01', nama: 'Bang Jaka', minta: 'Mas, HP saya jatuh dari motor. Padahal buat narik ojek. Bisa ganti LCD?', puas: 'Mantap, bisa narik lagi. Makasih, Mas!', kecewa: 'Yah, saya jadi nggak bisa narik hari ini. Ya sudah, saya terima.' },
  { m: 'o02', nama: 'Bu Yati', minta: 'Mas, HP saya kejatuhan panci. Layarnya retak begini. Bisa dibetulkan?', puas: 'Wah, bening lagi. Terima kasih ya, Mas!', kecewa: 'Aduh, kok malah mati, Mas? Ya sudah, saya terima gantinya.', langkah: .72, laju: 1.35 },
  { m: 'o03', nama: 'Reza', minta: 'Permisi, Mas. Layar HP kerja saya bergaris. Bisa ganti LCD sekarang?', puas: 'Pas, sebelum rapat. Terima kasih, Mas!', kecewa: 'Waduh, itu HP kantor. Baik, saya terima ganti ruginya.' },
  { m: 'o04', nama: 'Nabila', minta: 'Kak, LCD HP aku bocor. Catatan kuliahku di situ semua. Bisa diganti?', puas: 'Yey, catatanku aman. Makasih, Kak!', kecewa: 'Yah, catatanku... Ya sudah, Kak, aku terima.' },
  { m: 'o05', nama: 'Pak Togar', minta: 'Selamat siang. HP saya terinduk kursi waktu pesta adat. Bisa diganti layarnya?', puas: 'Bah, seperti baru! Terima kasih, Mas.', kecewa: 'Bah, mati dia. Tak apa, saya terima ganti ruginya.', laju: 1.25 },
  { m: 'o06', nama: 'Pak Bagus', minta: 'Lapor, Mas. Layar HP saya pecah waktu patroli. Bisa ganti LCD?', puas: 'Siap, aman terkendali. Terima kasih!', kecewa: 'Waduh, laporan jaga saya di situ. Baik, saya terima.' },
  { m: 'o07', nama: 'Bu Sri', minta: 'Mas, HP Ibu jatuh di warung. Pelanggan susah pesan. Bisa ganti LCD?', puas: 'Alhamdulillah, bisa terima pesanan lagi. Makasih, Mas!', kecewa: 'Aduh, pesanan Ibu bagaimana ini. Ya sudah, Ibu terima.', langkah: .8, laju: 1.35 },
  { m: 'o08', nama: 'Andi', minta: 'Paket! Eh, bukan, saya mau servis. LCD saya retak, bisa diganti?', puas: 'Cepat juga, kayak kiriman kilat. Makasih, Mas!', kecewa: 'Yah, alamat paket saya di situ semua. Oke, saya terima.', laju: 1.75 },
  { m: 'o09', nama: 'Sinta', minta: 'Kak, layar HP aku mati separuh. Bisa ganti LCD sebelum aku masuk kerja?', puas: 'Keren, masih sempat. Makasih, Kak!', kecewa: 'Yah, HP-ku. Ya sudah, aku terima ganti ruginya, Kak.' },
  { m: 'o10', nama: 'Pak Hendra', minta: 'Permisi, layar HP saya retak. Saya mau ganti LCD.', puas: 'Alhamdulillah, normal lagi. Terima kasih banyak.', kecewa: 'Waduh, rusak ya? Baik, saya terima ganti ruginya.', laju: 1.3 },
  { m: 'o11', nama: 'Bang Udin', minta: 'Bang, HP saya kelindas ban waktu markirin mobil. Masih bisa diganti layarnya?', puas: 'Terus, terus... op! Mantap, Bang, makasih!', kecewa: 'Yah, tamat dah. Ya sudah, Bang, saya terima.' },
  { m: 'o12', nama: 'Bu Ratna', minta: 'Mas, HP saya jatuh di kelas. Layarnya retak dan bergaris. Bisa ganti LCD?', puas: 'Wah, layarnya jernih lagi. Nilainya seratus, Mas!', kecewa: 'Aduh, nilai murid saya di situ. Ya sudah, saya terima gantinya.', langkah: .5, laju: 1.15 },
  { m: 'o13', nama: 'Dimas', minta: 'Bang, LCD saya bocor, sudah susah dipakai. Bisa diganti sekarang?', puas: 'Mantap, seperti baru. Makasih, Bang!', kecewa: 'Yah, HP saya mati total, Bang. Untung diganti.' },
  { m: 'o14', nama: 'Kakek Karta', minta: 'Nak, HP Kakek layarnya garis-garis. Mau telepon cucu tidak kelihatan.', puas: 'Nah, cucu Kakek kelihatan lagi. Terima kasih, Nak.', kecewa: 'Tidak apa-apa, Nak. Kakek terima. Lain kali hati-hati, ya.', langkah: .42, laju: .85, belakang: true },
  { m: 'o15', nama: 'Bang Rudi', minta: 'Bro, HP ketimpa kunci pas di bengkel. Kalau motor saya bisa, kalau HP nyerah. Ganti LCD, ya?', puas: 'Rapi kerjanya. Kalau motor rusak, ke bengkel saya!', kecewa: 'Hehe, saya juga pernah begitu. Oke, saya terima.' },
  { m: 'o16', nama: 'Bu Clara', minta: 'Halo, layar HP saya retak dan saya ada presentasi. Bisa ganti LCD hari ini?', puas: 'Profesional sekali. Terima kasih!', kecewa: 'Aduh, bahan presentasi saya. Baik, saya terima ganti ruginya.' },
  { m: 'o17', nama: 'Pak Joko', minta: 'Mas, HP saya kedudukan. Ya, sama saya sendiri. Bisa ganti layarnya?', puas: 'Hahaha, mulus lagi. Makasih, Mas!', kecewa: 'Walah, dua kali apes. Ya sudah, saya terima.', laju: 1.2 },
  { m: 'o18', nama: 'Kirana', minta: 'Kak, layar HP-ku retak. Kelihatannya estetik sih, tapi susah dipakai. Ganti LCD, ya.', puas: 'Bagus banget. Makasih, Kak.', kecewa: 'Hmm. Foto-fotoku... Ya sudah, aku terima.', laju: 1.4 },
  { m: 'o19', nama: 'Mang Asep', minta: 'Kang, HP saya jatuh ke adukan semen. Layarnya pecah. Masih bisa ganti LCD?', puas: 'Kokoh lagi, Kang. Hatur nuhun!', kecewa: 'Aduh, roboh juga. Teu nanaon, Kang, saya terima.' },
  { m: 'o20', nama: 'Bu Lilis', minta: 'Mas, HP saya terbang waktu senam. Lagunya jalan, layarnya mati. Bisa ganti LCD?', puas: 'Asyik, bisa senam lagi! Makasih, Mas!', kecewa: 'Aduh, jadi lemas saya. Ya sudah, saya terima, Mas.' }];
// ucapan untuk servis selain ganti LCD HP. Urutannya sama dengan ORANG. sapa = panggilan orang itu ke teknisi
// selama belum ada kursi tunggu, tiap hari ada satu pelanggan antre yang menanyakannya. Waktu berhenti selama mereka mengobrol
let jedaTanya = 0; const TANYA = [['Ini nggak ada kursinya, ya, {s}?', 'Iya, belum ada. Tokonya baru buka lagi, uangnya masih dikumpulkan.', 'Oh, begitu. Ya sudah, saya berdiri saja. Semangat, {s}!'], ['Masih belum ada kursi, {s}? Kaki saya sudah protes ini.', 'Maaf, ya. Kalau hari ini ramai, besok saya beli kursinya.', 'Saya doakan ramai, kalau begitu. Biar cepat bisa duduk.'], ['Antrenya berdiri lagi, ya, {s}?', 'Sebentar lagi giliranmu. Kursinya masih saya tabung.', 'Aman. Hitung-hitung olahraga.'], ['{s}, kalau ada bangku bekas juga nggak apa-apa, lho.', 'Benar juga. Nanti saya cari yang murah.', 'Nah, yang penting bisa duduk.']];
function tanyaKursi(dt) {
  if (G.state !== 'kasir' || !G.lowong || G.pilih || G.tutup || USAHA.D.rupa.kursi !== 'kosong' || USAHA.D.tanyaKursi === USAHA.D.hari || !$('kartu').hidden || !$('panel').hidden || PONSEL.terbuka) { jedaTanya = 0; return; } const C = TUNGGU.menungguDiri()[0]; if (!C) { jedaTanya = 0; return; } if ((jedaTanya += dt) < 1.5) return;
  jedaTanya = 0; const D = USAHA.D, n = (D.nTanya || 0) % TANYA.length, [a, b, c] = TANYA[D.nTanya ? n || 1 : 0], s = SAPA[C.no]; D.tanyaKursi = D.hari; D.nTanya = (D.nTanya || 0) + 1; C.bicara(); CERITA.obrolan([[C.no, a.replaceAll('{s}', s)], ['a', b], [C.no, c.replaceAll('{s}', s)]]).then(() => { USAHA.simpan(); }).catch(console.error);
}
const SAPA = ['Mas', 'Mas', 'Mas', 'Kak', 'Mas', 'Mas', 'Mas', 'Mas', 'Kak', 'Mas', 'Bang', 'Mas', 'Bang', 'Nak', 'Bro', 'Mas', 'Mas', 'Kak', 'Kang', 'Mas'];
const MINTA = {
  konsol: ['Mas, konsol game di pangkalan suaranya kayak motor mau turun mesin. Bisa dibersihkan?', 'Mas, konsol anak saya panas sekali, kipasnya berisik. Tolong dibersihkan, ya.', 'Mas, konsol saya mati sendiri kalau main lama. Sepertinya penuh debu.', 'Kak, konsol di kosan bunyinya kayak pengering rambut. Bisa dibersihkan?', 'Selamat siang. Konsol cucu saya berdebu sekali. Tolong dibersihkan, Mas.', 'Lapor, Mas. Konsol di pos jaga kepanasan. Mohon dibersihkan.', 'Mas, konsol di warung Ibu kena asap gorengan. Bisa dibersihkan dalamnya?', 'Paketnya konsol game, Mas, punya sendiri. Kipasnya berisik, minta dibersihkan.', 'Kak, konsolku panas banget. Dua tahun belum pernah dibuka. Bisa dibersihkan?', 'Permisi, konsol anak saya sering mati sendiri. Bisa dibersihkan dalamnya?', 'Bang, konsol saya taruh dekat parkiran. Debunya, waduh. Bersihkan, ya!', 'Mas, konsol ini dipakai lomba di sekolah. Kipasnya bising. Bisa dibersihkan?', 'Bang, konsol gua lemot kalau panas. Tolong bersihin sama ganti pastanya.', 'Nak, konsol cucu Kakek bunyinya keras. Bisa dibersihkan?', 'Bro, motor saya bisa bongkar, konsol nggak berani. Bersihkan sampai kipasnya, ya.', 'Halo, konsol di ruang tunggu kantor saya kepanasan. Bisa dibersihkan hari ini?', 'Mas, konsol saya kemasukan remah kerupuk. Jangan tanya siapa yang makan.', 'Kak, konsolku berdebu tebal. Sayang, padahal warnanya bagus. Bersihkan, ya.', 'Kang, konsol di mes proyek penuh debu semen. Masih bisa dibersihkan?', 'Mas, konsol buat senam di rumah suka mati sendiri. Bisa dibersihkan?'],
  laptop: ['Mas, laptop anak saya panas, keyboard-nya penuh remah. Bisa dibersihkan?', 'Mas, laptop saya kena tepung waktu bikin kue. Bisa dibersihkan luar dalam?', 'Mas, laptop kerja saya kipasnya meraung waktu rapat. Tolong dibersihkan.', 'Kak, laptopku panas banget, isinya remah biskuit semua. Bisa dibersihkan?', 'Mas, laptop saya panas sekali, bisa buat goreng telur. Tolong dibersihkan.', 'Lapor, laptop kantor lambat dan berdebu. Mohon dibersihkan, Mas.', 'Mas, laptop kasir warung lengket kena minyak. Bisa dibersihkan?', 'Mas, laptop saya ikut keliling di jalan tiap hari. Debunya parah. Bersihkan, ya.', 'Kak, laptopku mati kalau dipangku lama. Kayaknya kipasnya kotor.', 'Permisi, laptop saya panas dan berisik. Bisa dibersihkan dan diganti pastanya?', 'Bang, laptop bekas dari teman, kotornya minta ampun. Bersihkan, dong.', 'Mas, laptop saya penuh debu kapur dari kelas. Bisa dibersihkan?', 'Bang, laptop gua panas kalau render. Bersihin sama ganti pasta, ya.', 'Nak, laptop Kakek hangat sekali di bawah. Itu wajar? Tolong dibersihkan.', 'Bro, laptop bengkel kena oli dikit. Oke, banyak. Bisa dibersihkan?', 'Halo, laptop saya berisik waktu presentasi. Bisa dibersihkan hari ini?', 'Mas, di keyboard saya ada sisa nasi uduk. Dibersihkan saja, jangan dimakan.', 'Kak, layar laptopku penuh sidik jari dan kipasnya berdebu. Bersihkan, ya.', 'Kang, laptop proyek isinya pasir semua. Bisa dibersihkan?', 'Mas, laptop saya ketumpahan bedak. Bisa dibersihkan luar dalam?'],
  layar: ['Mas, laptop anak saya kejepit jok motor. Layarnya retak. Bisa diganti?', 'Mas, laptop saya kejatuhan talenan. Layarnya pecah. Bisa ganti?', 'Mas, layar laptop kantor bergaris. Besok saya presentasi. Bisa diganti?', 'Kak, laptopku ketutup waktu ada pulpen di keyboard. Layarnya retak, huhu.', 'Selamat siang. Laptop saya jatuh waktu naik travel. Bisa diganti layarnya?', 'Lapor, layar laptop pos retak kena pentungan. Tidak sengaja. Bisa diganti?', 'Mas, layar laptop warung pecah kesenggol galon. Bisa diganti?', 'Mas, yang ini paketnya saya sendiri yang jatuhkan. Ganti layar laptop, ya.', 'Kak, layar laptopku bocor warna ungu. Bisa diganti?', 'Permisi, layar laptop saya retak ditindih buku. Bisa diganti?', 'Bang, laptop saya taruh di kap mobil, mobilnya jalan. Ganti layar, Bang.', 'Mas, layar laptop saya retak kena bola murid. Bisa diganti?', 'Bang, layar laptop gua pecah, kalah main terus kepukul. Bisa diganti?', 'Nak, layar laptop Kakek banyak garis warna-warni. Bukan hiasan, kan?', 'Bro, laptop bengkel ketimpa dongkrak. Untung cuma layarnya. Ganti, ya.', 'Halo, layar laptop saya retak dan ada klien sore ini. Bisa diganti?', 'Mas, laptop saya kedudukan juga. Iya, sama saya lagi. Ganti layar, ya.', 'Kak, layar laptopku retak. Desainku jadi kelihatan abstrak. Bisa diganti?', 'Kang, laptop proyek jatuh dari perancah. Layarnya pecah. Bisa diganti?', 'Mas, laptop saya kena barbel waktu senam. Layarnya pecah. Bisa diganti?'] };
const PUAS = { konsol: ['Wah, sekarang suaranya halus. Terima kasih, {s}!', 'Kinclong luar dalam. Makasih, {s}!', 'Sudah dingin dan senyap. Mantap, {s}!'], laptop: ['Bersih sekali, seperti baru beli. Terima kasih, {s}!', 'Sudah tidak panas lagi. Makasih, {s}!', 'Wah, tombolnya sampai mengilap. Terima kasih, {s}!'], layar: ['Layarnya terang lagi. Terima kasih banyak, {s}!', 'Rapi, tidak kelihatan bekas dibuka. Makasih, {s}!', 'Jernih sekali. Mantap, {s}!'] };
const KECEWA = ['Aduh, kok malah mati, {s}? Ya sudah, saya terima ganti ruginya.', 'Waduh, rusak ya, {s}? Baik, saya terima gantinya.', 'Yah, {s}. Ya sudah, yang penting diganti.'];
const UCAP = {                                                        // {aku} = kata ganti orangnya, {s} = panggilannya ke teknisi
  hp: { keluh: ['layar HP {aku} retak', 'LCD HP {aku} bergaris warna-warni', 'layar HP {aku} hitam separuh', 'layar HP {aku} pecah, jempol {aku} jadi korban'], minta: ['Bisa ganti LCD?', 'Tolong ganti layarnya, ya.'] },
  baterai: { keluh: ['HP {aku} cepat sekali habis baterainya', 'HP {aku} suka mati di angka empat puluh persen', 'layar HP {aku} terangkat, sepertinya baterainya kembung', 'HP {aku} harus dicas tiga kali sehari', 'HP {aku} panas dan badannya menggembung'], minta: ['Bisa ganti baterai?', 'Tolong ganti baterainya, ya.'], puas: ['Layarnya sudah rata dan tidak panas lagi. Terima kasih, {s}!', 'Akhirnya tidak perlu bawa kabel ke mana-mana. Makasih, {s}!', 'Baterainya awet lagi. Mantap, {s}!'] },
  port: { keluh: ['HP {aku} mau dicas kalau kabelnya dimiringkan saja', 'kabel cas HP {aku} longgar terus', 'HP {aku} dicas semalaman cuma naik dua persen', 'HP {aku} tidak mau dicas, padahal kabelnya baru', 'colokan HP {aku} sepertinya kemasukan serat kantong'], minta: ['Bisa dibersihkan?', 'Tolong dicek, ya.'], puas: ['Sekali colok langsung ngisi. Terima kasih, {s}!', 'Ternyata cuma serat kantong, ya? Makasih, {s}!', 'Kabelnya sekarang bunyi klik. Mantap, {s}!'] },
  air: { keluh: ['HP {aku} kecebur bak mandi', 'HP {aku} kehujanan di jalan', 'HP {aku} ikut tercuci di saku celana', 'HP {aku} ketumpahan es teh', 'HP {aku} jatuh ke selokan'], minta: ['Masih bisa diselamatkan?', 'Tolong dikeringkan, ya.'], puas: ['Selamat! Foto-fotonya masih ada. Terima kasih, {s}!', 'Kering dan menyala lagi. Hebat, {s}!', 'Tidak jadi beli baru. Makasih banyak, {s}!'] },
  konsol: { keluh: ['kipas konsol {aku} berisik sekali', 'konsol {aku} mati sendiri kalau main lama', 'konsol {aku} panas, kipasnya kayak mau terbang'], minta: ['Bisa dibersihkan?', 'Tolong dibersihkan, ya.'] },
  laptop: { keluh: ['laptop {aku} panas sekali di bawahnya', 'kipas laptop {aku} meraung terus', 'laptop {aku} jadi lambat dan kotor'], minta: ['Bisa dibersihkan luar dalam?', 'Tolong dibersihkan, ya.'] },
  kipasDebu: { keluh: ['kipas angin {aku} anginnya pelan sekali', 'kipas angin {aku} debunya sudah setebal selimut', 'kipas angin {aku} malah menyemburkan debu', 'kipas angin {aku} bikin satu rumah bersin'], minta: ['Bisa dibersihkan?', 'Tolong dibersihkan, ya.'], puas: ['Anginnya kencang lagi. Terima kasih, {s}!', 'Kinclong, tidak bikin bersin lagi. Makasih, {s}!', 'Wah, sejuk! Mantap, {s}!'] },
  kipasMacet: { keluh: ['kipas angin {aku} cuma mendengung, tidak mau berputar', 'kipas angin {aku} harus didorong tangan dulu baru jalan', 'kipas angin {aku} macet dan bau gosong'], minta: ['Bisa diperbaiki?', 'Tolong dilihat, ya.'], puas: ['Sekali pencet langsung berputar. Terima kasih, {s}!', 'Tidak perlu didorong lagi. Makasih, {s}!', 'Halus sekali putarannya. Mantap, {s}!'] },
  radioKresek: { keluh: ['radio tua {aku} suaranya kresek-kresek', 'radio {aku} kresek setiap volumenya diputar', 'radio peninggalan orang tua {aku} suaranya hilang timbul'], minta: ['Bisa diperbaiki?', 'Tolong dibetulkan, ya.'], puas: ['Jernih seperti dulu. Terima kasih, {s}!', 'Bisa dengar dangdut pagi lagi. Makasih, {s}!', 'Suaranya bulat sekali. Mantap, {s}!'] },
  radioMati: { keluh: ['radio tua {aku} mati total', 'radio {aku} lama di gudang, sekarang tidak mau nyala', 'radio {aku} mati, baterainya sampai bocor di dalam'], minta: ['Masih bisa dihidupkan?', 'Tolong dihidupkan lagi, ya.'], puas: ['Hidup lagi! Terima kasih banyak, {s}!', 'Kenangan {aku} selamat. Makasih, {s}!', 'Wah, siarannya masuk. Hebat, {s}!'] },
  tombolKeras: { keluh: ['tombol HP jadul {aku} keras sekali', 'HP tombol {aku} harus dipencet pakai tenaga dalam', 'angka lima di HP tombol {aku} tidak mau masuk', 'HP tombol {aku} lengket kena teh manis'], minta: ['Bisa diperbaiki?', 'Tolong dibersihkan, ya.'], puas: ['Empuk lagi tombolnya. Terima kasih, {s}!', 'SMS-an jadi lancar. Makasih, {s}!', 'Sekali pencet langsung masuk. Mantap, {s}!'] },
  tombolLayar: { keluh: ['layar HP tombol {aku} bergaris', 'HP jadul {aku} layarnya hitam separuh', 'HP tombol {aku} masih bunyi, tapi layarnya tidak terbaca'], minta: ['Bisa ganti layarnya?', 'Tolong diganti, ya.'], puas: ['Kelihatan lagi angkanya. Terima kasih, {s}!', 'HP jadul memang tidak ada matinya. Makasih, {s}!', 'Jelas sekali. Mantap, {s}!'] },
  printerMacet: { keluh: ['printer {aku} kertasnya nyangkut terus', 'printer {aku} menelan kertas dan tidak mau mengeluarkannya', 'printer {aku} bunyi krek-krek lalu macet'], minta: ['Bisa diperbaiki?', 'Tolong dibetulkan, ya.'], puas: ['Lancar, kertasnya tidak dimakan lagi. Terima kasih, {s}!', 'Bisa cetak lagi hari ini. Makasih, {s}!', 'Halus jalannya. Mantap, {s}!'] },
  printerBuram: { keluh: ['hasil cetak printer {aku} bergaris-garis', 'printer {aku} mencetak samar, padahal tintanya masih ada', 'warna merah di printer {aku} jadi hijau semua'], minta: ['Bisa dibersihkan?', 'Tolong diperbaiki, ya.'], puas: ['Tajam sekali hasilnya. Terima kasih, {s}!', 'Warnanya kembali benar. Makasih, {s}!', 'Fotonya jadi bagus. Mantap, {s}!'] },
  layar: { keluh: ['layar laptop {aku} retak', 'layar laptop {aku} bergaris', 'layar laptop {aku} bocor warna ungu'], minta: ['Bisa ganti layarnya?', 'Tolong diganti, ya.'] } };
const BUKA_ = { 4: 'Selamat siang. ', 5: 'Lapor, Mas. ', 9: 'Permisi. ', 15: 'Halo. ' }, AKU = { 3: 'aku', 6: 'Ibu', 8: 'aku', 12: 'gua', 13: 'Kakek', 17: 'aku' };          // nomor = urutan di ORANG
const NODA = { debu: 'Maaf, debunya tebal.', lumpur: 'Maaf, kena lumpur juga.', semen: 'Ada debu semennya juga.', tepung: 'Maaf, kena tepung juga.', minyak: 'Maaf, kena minyak juga.', kopi: 'Kena kopi juga sedikit.' };
const SUKA = { 0: 'lumpur', 1: 'tepung', 6: 'minyak', 14: 'minyak', 18: 'semen', 10: 'lumpur', 3: 'kopi', 12: 'kopi' };       // kotoran yang sering menempel di barang orang itu
const TINGKAT = { ringan: ['Kotor ringan', 0, .75, 1.5], sedang: ['Kotor sedang', 25000, .9, 1], parah: ['Kotor parah', 60000, 1, .7] };       // nama, tambahan bayaran, tebal kotoran, mudahnya digosok
const acakDari = l => l[Math.random() * l.length | 0], BARANG = { hp: 'hp', baterai: 'hp', port: 'hp', air: 'hp', konsol: 'konsol', laptop: 'laptop', layar: 'laptop', kipasDebu: 'kipas', kipasMacet: 'kipas', radioKresek: 'radio', radioMati: 'radio', tombolKeras: 'tombol', tombolLayar: 'tombol', printerMacet: 'printer', printerBuram: 'printer' };

// ============ PENGACAK: tiap pelanggan = orang + barang + kerusakan + tingkat kotor ============
// Semua jenis servis muncul dulu sebelum berulang. Barang yang sama sebisa mungkin tidak berurutan, dan orang yang kembali membawa masalah lain.
const daftarKasus = [], kantong = [], terakhir = new Map();
function kasusKe(i) {
  if (i === -1) return G.titip;                                             // titipan yang dikerjakan tanpa pemiliknya
  while (daftarKasus.length <= i) {
    const n = daftarKasus.length, o = ORANG.indexOf(siapa(n)), lalu = daftarKasus[n - 1], mau = n < 2 || Math.random() > .25, kelas = k => SKILL.bisa(k) === mau, boleh = k => !(LANSIA.has(o) && BARANG[k] === 'laptop'); if (!kantong.some(k => kelas(k) && boleh(k))) kantong.push(...Object.keys(BARANG).filter(k => kelas(k) || (boleh(k) && !kantong.some(boleh))));      // sekitar 1 dari 4 orang membawa barang yang belum bisa dikerjakan
    const saring = (...f) => { let l = [...kantong]; for (const g of f) { const m = l.filter(g); if (m.length) l = m; } return l; };
    const gar = USAHA.garansiDi.get(n), kunci = gar || acakDari(saring(boleh, kelas, k => n > 2 || ['port', 'baterai', 'tombolKeras'].includes(k), k => Math.random() < .5 || (USAHA.D.tolak[k] || 0) > 0, k => !lalu || k !== lalu.kunci, k => !lalu || BARANG[k] !== BARANG[lalu.kunci], k => k !== terakhir.get(o), k => BARANG[k] === 'hp' || kantong.filter(x => BARANG[x] === 'hp').length < 3 || n < 3));
    if (!gar) { kantong.splice(kantong.indexOf(kunci), 1); if (SKILL.bisa(kunci) && USAHA.D.tolak[kunci] > 0) USAHA.D.tolak[kunci]--; } terakhir.set(o, kunci); const q = Math.random(), bisaKotor = !['air', 'layar', 'kipasMacet', 'radioMati', 'tombolKeras', 'tombolLayar', 'printerBuram'].includes(kunci), hp = BARANG[kunci] === 'hp', tingkat = !bisaKotor ? null : q < (n < 2 ? .6 : .34) ? 'ringan' : q < .75 || n < 2 ? 'sedang' : 'parah';
    let noda = tingkat && tingkat !== 'ringan' ? (SUKA[o] && Math.random() < .6 ? SUKA[o] : acakDari(['debu', 'debu', 'lumpur', 'minyak', 'kopi', 'tepung'])) : null; if (noda && !hp && ['minyak', 'kopi'].includes(noda)) noda = 'debu';
    daftarKasus.push(USAHA.lengkapi({ kunci, orang: o, tingkat, noda, tambah: tingkat ? TINGKAT[tingkat][1] : 0, acak: [Math.random(), Math.random(), Math.random(), Math.random()] }, n));
  }
  return daftarKasus[i];
}
const LANSIA = new Set([4, 13]);                                          // Pak Togar dan Kakek Karta: tidak pernah membawa laptop
const keterangan = k => k.tingkat ? TINGKAT[k.tingkat][0] + (k.noda && k.noda !== 'debu' ? ', kena ' + BENGKEL.KOTOR[k.noda][0] : '') : 'Menuju meja servis';
const tarifKasus = k => { const t = HARGA[k.kunci]; return USAHA.tarif({ ...t, sendiri: t.sendiri + k.tambah, auto: t.auto + k.tambah * .45 }, k); };
function ucapan(i) {
  const c = kasusKe(i), n = c.orang, o = ORANG[n], k = c.kunci, u = UCAP[k], [a, b, d, e] = c.acak, ambil = (l, x) => l[x * l.length | 0], isi = t => t.replaceAll('{aku}', AKU[n] || 'saya').replaceAll('{s}', SAPA[n]);
  const khas = k === 'hp' ? o.minta : MINTA[k] && MINTA[k][n], buka = BUKA_[n] || SAPA[n] + ', ', keluh = isi(ambil(u.keluh, a)), rangkai = buka + (buka.endsWith('. ') ? keluh[0].toUpperCase() + keluh.slice(1) : keluh) + '. ' + (c.noda ? NODA[c.noda] + ' ' : '') + ambil(u.minta, b);
  return { ...o, minta: USAHA.minta(c, AKU[n] || 'saya', SAPA[n]) || (khas && !c.noda && d < .6 ? khas : rangkai), puas: k === 'hp' ? o.puas : isi(ambil(u.puas || PUAS[k], e)), kecewa: BARANG[k] === 'hp' && k === 'hp' ? o.kecewa : isi(ambil(KECEWA, e)) };
}
function gantiKerja(c) {
  const k = c.kunci, [, , tebal, mudah] = TINGKAT[c.tingkat || 'sedang']; S.meja.add(S.hp); S.hp.position.copy(S.HPX); S.hp.quaternion.identity(); S.hp.scale.setScalar(1); S = BENGKEL.KERJA[k]; S.meja.add(S.hp); S.hp.position.copy(S.HPX); S.hp.quaternion.identity(); S.hp.scale.setScalar(1); S.hp.visible = true; G.langkah = -1; G.mudah = mudah;
  G.sisipan = null; BENGKEL.pakai(S, BARANG[k] === 'hp' ? c.noda : null); if (c.diag) S.mati(); if (S.lapis) for (const l of S.lapis) if (l.jenis === 'debu') { l.warna0 = l.warna0 || l.warna; GS.atur(l, c.noda && c.noda !== 'debu' ? BENGKEL.KOTOR[c.noda][1] : l.warna0, tebal); }
}
// urutan datang diacak; semua orang kebagian dulu sebelum ada yang datang lagi. Model diambil satu per satu supaya toko cepat terbuka.
const giliran = [], muatan = new Map();
const siapa = i => { while (giliran.length <= i) { const k = ORANG.map((_, n) => n).filter(n => n !== 7); for (let n = k.length - 1; n > 0; n--) { const m = Math.random() * (n + 1) | 0; [k[n], k[m]] = [k[m], k[n]]; } const baru = giliran.slice(-5); giliran.push(...k.filter(n => !baru.includes(n)), ...k.filter(n => baru.includes(n))); } USAHA.atur(giliran, i); return ORANG[giliran[i]]; };
const siapkanPelanggan = i => { if (!muatan.has(i)) muatan.set(i, muatGLB(siapa(i).m).catch(e => { muatan.delete(i); throw e; })); return muatan.get(i); };
async function panggil(i) { const o = siapa(i), C = new Orang(await siapkanPelanggan(i), o); muatan.delete(i); C.g.visible = false; adegan.pelanggan.push(C); return C; }
const HARGA = {                                                       // bonus = tanpa kerusakan, bersih = tiap langkah menggosok yang sampai 100%
  hp: { sendiri: 350000, bonus: 50000, bersih: 20000, auto: 160000, gantiRugi: 800000 }, baterai: { sendiri: 250000, bonus: 50000, bersih: 20000, auto: 115000, gantiRugi: 800000 },
  port: { sendiri: 100000, bonus: 25000, bersih: 15000, auto: 45000, gantiRugi: 500000 }, air: { sendiri: 400000, bonus: 75000, bersih: 20000, auto: 180000, gantiRugi: 800000 },
  konsol: { sendiri: 300000, bonus: 50000, bersih: 20000, auto: 135000, gantiRugi: 900000 }, laptop: { sendiri: 300000, bonus: 50000, bersih: 20000, auto: 135000, gantiRugi: 900000 }, layar: { sendiri: 500000, bonus: 75000, bersih: 20000, auto: 225000, gantiRugi: 1000000 },
  kipasDebu: { sendiri: 125000, bonus: 25000, bersih: 10000, auto: 55000, gantiRugi: 350000 }, kipasMacet: { sendiri: 150000, bonus: 30000, bersih: 15000, auto: 70000, gantiRugi: 350000 }, radioKresek: { sendiri: 120000, bonus: 25000, bersih: 15000, auto: 55000, gantiRugi: 400000 }, radioMati: { sendiri: 160000, bonus: 30000, bersih: 15000, auto: 70000, gantiRugi: 400000 },
  tombolKeras: { sendiri: 75000, bonus: 20000, bersih: 10000, auto: 35000, gantiRugi: 250000 }, tombolLayar: { sendiri: 110000, bonus: 25000, bersih: 10000, auto: 50000, gantiRugi: 250000 }, printerMacet: { sendiri: 225000, bonus: 40000, bersih: 15000, auto: 100000, gantiRugi: 900000 }, printerBuram: { sendiri: 275000, bonus: 45000, bersih: 15000, auto: 125000, gantiRugi: 900000 } };
let TARIF = HARGA.hp; const BATAS = 3;       // BATAS = berapa kali rusak sampai servis gagal
const rupiah = n => (n < 0 ? '-' : '') + 'Rp' + Math.abs(n).toLocaleString('id-ID');
const G = { state: 'menu', uang: 1000000, rusak: 0, bar: null, gosok: null, bonus: 0, mudah: 1, beres: 0, i: 0, langkah: -1, p: 0, tunggu: null, cepat: 1 };
const dunia = (x, y, z) => S.meja.localToWorld(new THREE.Vector3(x, y, z));
function pindahHP(induk) { S.tampilBawa(induk === S.meja, G.terpasang); induk.attach(S.hp); return { p: S.hp.position.clone(), q: S.hp.quaternion.clone() }; }
const gerakHP = (d, p, q, lompat = 0) => { const a = S.hp.position.clone(), b = S.hp.quaternion.clone(); return animasi(d, t => { t = t * t * (3 - 2 * t); S.hp.position.lerpVectors(a, p, t); S.hp.position.y += Math.sin(Math.PI * t) * lompat; S.hp.quaternion.slerpQuaternions(b, q, t); renderer.shadowMap.needsUpdate = true; }); };
const rot = (x, y, z) => new THREE.Quaternion().setFromEuler(new THREE.Euler(x, y, z));
// barang kecil (HP, amplop) tergeletak di telapak kanan, ibu jari di atasnya
const GQ = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(new THREE.Vector3(0, 0, 1), new THREE.Vector3(1, 0, 0), new THREE.Vector3(0, 1, 0)));
const bawaKecil = o => { o.bawa = { Ka: { g: new THREE.Vector3(-.10, -.03, .27).multiplyScalar(o.k), a: new THREE.Vector3(.18, .80, -.52), tipe: 'hp', siku: new THREE.Vector3(-.25, -.28, -.95) } }; };
function pegang(o) { pindahHP(o.b.Tangan_Ka); bawaKecil(o); return gerakHP(.22, o.genggam, GQ); }
// barang besar dibawa dua tangan di depan badan
const PEGANG_ = [-.06, .25];      // telapak menadah datar di bawah barang (1 = 10 cm). o.tadah 0 = tangan di samping barang, dipakai saat barangnya di atas meja
const ujung = (o, k, B = S) => { const p = B.pegangan, t = o.tadah ?? 1, G_ = PEGANG_, w = B.hp.localToWorld(new THREE.Vector3(k * (p[0] * .97 + G_[0] * t + .55 * (1 - t)), ((p[3] || 0) - G_[1]) * t + Math.max(.32, p[1]) * (1 - t), p[2])); return { w, x: o.b.Badan.worldToLocal(w.clone()).x }; };
function tanganIkut(o, B = S) { B.hp.updateWorldMatrix(true, false); const a = ujung(o, 1, B), b = ujung(o, -1, B), [ka, ki] = a.x < b.x ? [a, b] : [b, a]; const n = new THREE.Vector3(0, 1, 0).transformDirection(B.hp.matrixWorld), c = B.hp.getWorldPosition(v()), f = w => ({ g: w, a: n, tipe: 'tepi', jari: 'telapak', siku: w.clone().sub(c).setY(0).normalize().multiplyScalar(.75).add(o.g.getWorldDirection(v()).multiplyScalar(-1)).setY(-.35), kunci: true }); o.mau.Ka = f(ka.w); o.mau.Ki = f(ki.w); }
const DEKAP = [new THREE.Vector3(0, -.13, .335), rot(0, Math.PI, 0)];
const gerakBesar = (o, d, p, q, lompat) => { const g = gerakHP(d, p, q, lompat); let jalan = true; sampai(() => { if (jalan) tanganIkut(o); return !jalan; }); return g.then(() => { jalan = false; }); };
const ATAS_ = new THREE.Vector3(0, 1, 0);
async function ambilBarang(o, geser) {                                    // mengambil dari meja
  if (!S.besar) { o.mau.Ka = { g: S.hp.getWorldPosition(v()).add(t1.set(0, .012, 0)), a: ATAS_, tipe: 'raih' }; await jeda(.6); await pegang(o); o.mau.Ka = o.mau.Ki = null; return; }
  o.mauCondong = .30; o.tadah = 0; tanganIkut(o); await jeda(.6); pindahHP(o.b.Badan); o.mauCondong = 0; animasi(.32, t => { o.tadah = t * t * (3 - 2 * t); }); await gerakBesar(o, .55, DEKAP[0], DEKAP[1]); o.tadah = 1; dekap(o);
}
function dekap(o, brg = S) { brg.hp.updateWorldMatrix(true, false); tanganIkut(o, brg); const B = o.b.Badan, q = B.getWorldQuaternion(new THREE.Quaternion()).invert(), l = c => ({ g: B.worldToLocal(c.g.clone()), a: c.a.clone().applyQuaternion(q), siku: c.siku.clone().applyQuaternion(q), tipe: 'tepi', jari: 'telapak', kunci: true }); o.bawa = { Ka: l(o.mau.Ka), Ki: l(o.mau.Ki) }; o.mau.Ka = o.mau.Ki = null; }
async function taruhBarang(o, geser, induk, p, q, d) {                       // meletakkan ke meja
  if (!S.besar) { const w = () => ({ g: S.hp.getWorldPosition(v()).add(new THREE.Vector3(0, .014, 0)), a: ATAS_, tipe: 'raih' }); o.mauCondong = Math.max(o.mauCondong, .16); await jeda(.15); pindahHP(induk); o.bawa = null; const g = gerakHP(d + .25, p, q); let jalan = true; sampai(() => { if (jalan) o.mau.Ka = w(); return !jalan; }); await g; jalan = false; o.mau.Ka = null; return; }
  o.mauCondong = .30; await jeda(.3); pindahHP(induk); o.bawa = null; animasi(d + .22, t => { o.tadah = 1 - THREE.MathUtils.smoothstep(t, .45, 1); }); await gerakBesar(o, d + .25, p, q); o.mau.Ka = o.mau.Ki = null; o.tadah = 1;
}

// ============ KEDATANGAN DAN ANTREAN ============
const ANTRE = { maks: 3, pertama: [6, 15], jeda: [14, 52] }, antre = [];       // maks = yang menunggu giliran di dalam toko; jeda = detik di antara dua kedatangan, diacak
// ke mana tiap orang melihat: teknisi ke pelanggan di depannya atau ke barang yang dikerjakan, pelanggan ke teknisi saat di kasir
const diLoket = C => C === G.diBar || C.g.visible && !C.rute.length && C.dd <= 0 && Math.hypot(C.x - (C.titik || LOKET[0]), C.z - LOKET[1]) < .35, muka_ = v(), muka2 = v();
function aturPandangan() {
  const T = adegan.teknisi, C = G.tamu && diLoket(G.tamu) ? G.tamu : adegan.pelanggan.find(diLoket), kepala = (o, ke) => o.b.Kepala.getWorldPosition(ke).setY(ke.y + .09 * o.k), barang = S.hp.visible && S.hp.parent === scene; for (const p of adegan.pelanggan) p.tatap = p === C && T.g.visible ? (T.z > -1.6 && T.hadap === 0 ? (barang && Math.sin(jam * .9) > .75 ? TARUH : kepala(T, muka_)) : null) : null;
  T.tatap = G.state === 'kopi' ? null : G.state === 'auto' && TG.k ? S.alat[TG.k].o.getWorldPosition(muka2) : !T.rute.length && T.z > -1.6 ? (C ? (barang && Math.sin(jam * .7 + 1) > .55 ? TARUH : kepala(C, muka2)) : adegan.pelanggan.find(p => p.g.visible && p.z > .6 && p.z < 4 && p.rute.length) ? kepala(adegan.pelanggan.find(p => p.g.visible && p.z > .6 && p.z < 4 && p.rute.length), muka2) : null) : null;
}
const barangBawaan = (C, k) => { const c = CONTOH[k], hp = c.h.clone(true), luar = new THREE.Group(); luar.scale.setScalar(.1); luar.add(hp); C.b.Badan.add(luar); luar.position.copy(DEKAP[0]); luar.quaternion.copy(DEKAP[1]); return { hp, luar, pegangan: c.pegangan }; };
async function kedatangan() {
  const tenang = () => !G.bar && !G.gosok;                                      // memuat orang baru bisa tersendat sebentar, jadi tidak dilakukan saat pemain sedang mengepas bar atau menggosok
  for (let i = 0; ; i++) {
    await sampai(() => antre.length < ANTRE.maks && tenang() && USAHA.terima()); let C; try { C = await panggil(i); } catch (e) { console.error(e); await jeda(5); continue; } const kasus = kasusKe(i), A = { i, C, kasus, langsung: false }; const sisi = Math.random() < .5 ? -1 : 1; C.taruh(sisi * (i ? 13 : 8), sisi < 0 ? 4.30 : 4.95, -sisi * Math.PI / 2); C.gerak(.001); C.no = kasus.orang; antre.push(A);      // datang dari kiri atau kanan lewat trotoar
    if (!A.langsung) { const k = kasus.kunci, besar = !!CONTOH[k] && !kasus.ambil, barang = besar ? barangBawaan(C, k) : null; A.barang = barang; if (barang) dekap(C, barang); C.g.visible = true; TUNGGU.duduki(C, besar ? 'barang' : 'koran', barang, true); }
    const [a, b] = i ? ANTRE.jeda : ANTRE.pertama; await jeda((a + Math.random() * (b - a) * .5) * (i ? USAHA.laku() : 1)); await sampai(tenang); siapkanPelanggan(i + 1).catch(() => {}); await jeda(Math.random() * (b - a) * .5 * (i ? USAHA.laku() : 1));
  }
}
const pasangBarang = C => { S.hp.visible = true; if (S.besar) { pindahHP(C.b.Badan); S.hp.position.copy(DEKAP[0]); S.hp.quaternion.copy(DEKAP[1]); dekap(C); } else { pindahHP(C.b.Tangan_Ka); S.hp.position.copy(C.genggam); S.hp.quaternion.copy(GQ); bawaKecil(C); } };
// Barang di tangan pelanggan diganti salinannya saat itu juga, jadi meja dan teknisinya langsung bebas untuk orang berikutnya. Hasil: gerakan yang boleh berjalan di latar
function bawaPulang(C) {
  if (S.besar) { pindahHP(S.meja); S.hp.visible = false; if (C.dd > 0) return pangku(C); barangBawaan(C, S.kunci === 'layar' ? 'laptop' : S.kunci); return Promise.resolve(); }
  const b = salinKe(C, S.hp); pindahHP(S.meja); S.hp.visible = false; C.bawa = null; C.mau.Ka = TUNGGU.saku(C); return jeda(.5).then(() => { b.removeFromParent(); C.mau.Ka = null; });
}
const salinKe = (C, o) => { const b = o.clone(true); b.visible = true; C.b.Tangan_Ka.add(b); return b; };
const kesal = async ({ C, kasus }) => { USAHA.kesal(kasus); C.bicara(); await jeda(.8); await TUNGGU.tinggalkan(C, () => { C.g.visible = false; adegan.pelanggan = adegan.pelanggan.filter(x => x !== C); C.buang(); }); };
const lenyap = C => () => { C.g.visible = false; adegan.pelanggan = adegan.pelanggan.filter(x => x !== C); C.buang(); };
const pergi = (C, gerak) => { if (G.tamu === C) G.tamu = null; TUNGGU.pulang(C, lenyap(C), gerak).catch(console.error); };      // tidak ditunggu: teknisi boleh melayani yang lain selagi ia berjalan keluar
// ucapan terima kasih di kasir. Mengetuk pelanggan berikutnya menutupnya, jadi tidak perlu menekan dua kali
async function ucapTerima(nama, teks) { let usai = false; const m = jam; G.ucap = true; sampai(() => { if (!usai && jam - m > 1 && (G.pilih || G.mauTitip)) { const b = $('kartu').querySelector('button'); if (b) b.click(); } return usai; }); await pilihan(nama, teks, ['Sama-sama']); usai = true; G.ucap = false; }

// --- tempat serah terima: di depan kasir, atau di depan kursi bar kalau pelanggannya sedang duduk di sana
const LOKASI = { taruh: TARUH.clone(), kasir: [...KASIR] };
function aturLokasi(C) { const t = C && C.nanti && C.nanti.t, bar = !!t && t.jenis === 'bar'; G.diBar = bar ? C : null; if (bar) { TARUH.set(t.x, LOKASI.taruh.y, S.besar ? -.60 : -.57); KASIR[0] = t.x; } else { TARUH.copy(LOKASI.taruh); KASIR[0] = TARUH.x = C && C.titik || LOKASI.kasir[0]; } return bar; }      // titik = tempat berdiri di kasir (ada dua, supaya yang berikutnya tidak menunggu yang lama pergi)
async function kembalikan(C) { C.titik = 0; await sampai(() => C.nanti.t); return aturLokasi(C) ? TUNGGU.berhenti(C) : TUNGGU.keKasir(C); }      // yang di kursi bar tetap duduk, yang di sofa datang ke kasir
async function pangku(C) {                                                   // barang besar yang sudah selesai ditaruh di pangkuan sebelum turun dari kursi
  const b = barangBawaan(C, S.kunci === 'layar' ? 'laptop' : S.kunci), d = C.nanti; dekap(C, b); await animasi(.35, u => { b.luar.position.set(0, -.13 + .055 * u, .335 - .03 * u); dekap(C, b); }); d.akt = 'barang'; d.barang = b; d.u = 1; d.fase = 'pangku';
}

// tombol besar di bawah layar untuk hal yang dilakukan pemain sendiri; jalan sendiri kalau dibiarkan 12 detik
async function aksi(kata, ikon = 'kopi') { const b = $('aksi'); let sudah = false; b.textContent = kata; UI.tombol(b, ikon, 'kuning'); b.onclick = () => { sudah = true; }; b.hidden = false; const m = jam; await sampai(() => sudah || jam - m > 12); b.hidden = true; }
// teknisi yang lelah: bahu turun, kepala menunduk, kadang menguap atau mengusap dahi
const LEMAS = { t: 4, u: 9, sudah: false };
function lelahKah(dt) {
  const T = adegan.teknisi, e = USAHA.D.energi, diam = G.state === 'kasir' && G.lowong && !T.rute.length && !antre.length && !T.geser; if (e >= 45) LEMAS.sudah = false; else if (!LEMAS.sudah && !G.tutup && G.state === 'kasir') { LEMAS.sudah = true; USAHA.kabar(USAHA.ikonK('kopi'), 'Energi tinggal ' + Math.floor(e), 'Kamu mulai lelah. Ketuk mesin kopi atau tombol kopi.'); }
  if (!diam || e >= 45) { if (LEMAS.jalan) { LEMAS.jalan = false; T.mau.Ka = null; T.mauCondong = T.mauTunduk = 0; } return; } LEMAS.jalan = true; const b = 1 - e / 45; LEMAS.u += dt; T.mauCondong = .06 + .16 * b + .02 * Math.sin(jam * 1.1); T.mauTunduk = .16 + .30 * b;
  if ((LEMAS.t -= dt) < 0) { LEMAS.t = 6 + Math.random() * 5; LEMAS.u = 0; SUARA.nguap(); } if (LEMAS.u < 1.9) { const m = T.b.Kepala.localToWorld(new THREE.Vector3(-.01, LEMAS.u % 2 < 9 ? .02 : .1, .125).multiplyScalar(T.k)); T.mau.Ka = { g: m, a: ATAS_, tipe: 'telapak' }; T.mauTunduk = -.18; } else if (T.mau.Ka) T.mau.Ka = null;
}
// malam: kios dikunci, pulang ke rumah, lalu berangkat lagi besok paginya
// tombol besar yang menunggu pemain, tanpa batas waktu. Kartu, panel, dan handphone menyembunyikannya sebentar
function tawarkan(kata, ikon, warna) { const b = $('aksi'), o = { sudah: false, tutup() { o.usai = true; b.hidden = true; } }; b.textContent = kata; UI.tombol(b, ikon, warna); b.onclick = () => { SUARA.klik(); o.sudah = true; }; sampai(() => { if (!o.usai) b.hidden = !$('kartu').hidden || !$('panel').hidden || PONSEL.terbuka || G.state !== 'santai'; return o.usai; }); return o; }
const kurirJalan = () => USAHA.tibaKurir().length || JALANAN.kurir.tahap && JALANAN.kurir.tahap !== 'pulang';
async function bukaKios() {
  const T = adegan.teknisi, D = USAHA.D; G.tutup = true; G.state = 'luar'; berita('', ''); await KIOS.datang(T, KASIR); await CERITA.pagi(); if (D.jam < USAHA.BUKA) await santaiPagi(); G.tutup = false; if (D.hari === 1) USAHA.kabar(USAHA.ikonK('ok'), 'Toko buka lagi', `Layani minimal ${USAHA.TARGET} pelanggan sampai jam 17.00.`); if (D.listrik === 1) USAHA.kabar(USAHA.ikonK('petir2'), 'Token listrik tinggal hari ini', 'Isi lewat handphone supaya besok tidak padam.');
}
// jam 06.00 sampai 08.00: toko belum menerima pelanggan. Waktunya mengecek stok, belanja, atau mengerjakan titipan
async function santaiPagi() {
  const T = adegan.teknisi, D = USAHA.D, habis = Object.keys(USAHA.STOK).filter(k => !USAHA.jumlah(k)); G.santai = 'pagi'; G.tutup = false; G.lowong = true; G.state = 'santai'; T.hadap = 0;
  USAHA.kabar(USAHA.ikonK('suku'), habis.length ? 'Ada stok yang habis' : 'Stok masih ada semua', habis.length ? `${habis.map(k => USAHA.STOK[k].nama).join(', ')}. Pesan sekarang supaya tiba sebelum buka.` : 'Cek jumlahnya di handphone sebelum toko buka.');
  const b = tawarkan('Buka toko', 'toko', ''); for (;;) { await sampai(() => { if (G.state === 'santai') berita('Persiapan pagi', 'Buka jam 08.00', ''); return b.sudah || D.jam >= USAHA.BUKA || G.mauTitip; }); if (!b.sudah && D.jam < USAHA.BUKA && G.mauTitip) { const t = G.mauTitip; G.mauTitip = null; if (USAHA.bisaTitip(t)) { await kerjakanTitipan(t); await keKasirT(); } G.state = 'santai'; G.lowong = true; G.tamu = null; continue; } break; }
  b.tutup(); PONSEL.tutup(); G.lowong = false; if (D.jam < USAHA.BUKA) { berita('Persiapan pagi', 'Membuka toko', ''); let lalu = 0; const n = USAHA.BUKA - D.jam; await animasi(2.4, t => { const e = t * t * (3 - 2 * t); USAHA.majuJam(Math.max(0, Math.min((e - lalu) * n, USAHA.BUKA - D.jam))); lalu = e; }); D.jam = Math.max(D.jam, USAHA.BUKA); }
  G.santai = ''; G.state = 'kasir'; SUARA.bel(); berita('', '');
}
// sesudah semua pelanggan pulang: rekap hari ini, lalu pulang atau duduk dulu sambil belanja lewat handphone
async function santaiMalam() {
  const T = adegan.teknisi; G.santai = 'malam'; G.state = 'santai'; G.lowong = true; aturLokasi(null); if (await USAHA.malam() !== 'duduk') return;
  USAHA.kabar(USAHA.ikonK('truk'), 'Belanja dengan tenang', 'Barang yang belum tiba malam ini sudah ada di toko besok pagi.'); const b = tawarkan('Pulang ke rumah', 'toko', '');
  for (;;) {
    G.state = 'santai'; G.lowong = true; G.tamu = null; let duduk = false; TUNGGU.pilih = 4; const p = TUNGGU.duduki(T, 'hp').then(() => { duduk = true; }); await sampai(() => T.nanti && T.nanti.t); TUNGGU.pilih = null; await sampai(() => { if (G.state === 'santai') berita('Toko tutup', duduk ? 'Istirahat sebentar' : 'Cari tempat duduk', ''); return duduk && (b.sudah || G.mauTitip); });
    await p; G.lowong = false; const t = !b.sudah && G.mauTitip; G.mauTitip = null; let l = null; if (t) await TUNGGU.keKasir(T, null); else { b.tutup(); berita('', ''); l = await TUNGGU.berdiri(T); } T.nanti = null; T.mauTunduk = T.mauCondong = 0; T.mau.Ka = T.mau.Ki = T.bawa = null; if (!t) return l; if (USAHA.bisaTitip(t)) await kerjakanTitipan(t);
  }
}
async function pulangKost() {
  const T = adegan.teknisi, n = $('gelap'); await sampai(() => !adegan.pelanggan.some(p => p.g.visible && p.z < 3.4)); const jalanK = await santaiMalam(); PONSEL.tutup(); const sejak = jam; if (kurirJalan()) berita('Toko tutup', 'Menunggu kurir', 'Barangnya sebentar lagi sampai'); await sampai(() => jam - sejak > 45 || !kurirJalan()); berita('', ''); USAHA.akhirHari(); G.santai = ''; G.lowong = false; G.tutup = true; G.state = 'luar';
  { const D = USAHA.D, a = D.jam; animasi(7, t => { D.jam = a + (Math.max(a, 1138) - a) * t; }); } await KIOS.pulang(T, jalanK || []); n.firstChild.textContent = 'Pulang ke rumah'; n.lastChild.textContent = KALENDER.lengkap(USAHA.D.hari); n.className = 'gelap'; SUARA.malam(); await jeda(2.6); T.taruh(6.4, 4.95, -Math.PI / 2); USAHA.pagi(); await jeda(.4); n.className = ''; await bukaKios();
}
// --- minum kopi: berjalan ke pojok kopi, menyeduh, lalu tiga tegukan yang mengisi energi
async function ngopi(gratis) {
  const T = adegan.teknisi; G.mauKopi = false; T.mau.Ka = T.mau.Ki = T.bawa = null; T.mauCondong = T.mauTunduk = 0; if (G.state !== 'jalan') G.state = 'jalan'; await T.ke(...KOPI.TEMPAT, KOPI.HADAP); G.state = 'kopi'; USAHA.seduh(gratis); await KOPI.minum(T, USAHA.teguk, SUARA, aksi);
}
async function istirahat() {
  const T = adegan.teknisi, sampaiJam = USAHA.mulaiRehat(); G.lowong = false; const kata = () => berita('Istirahat siang', 'Tutup sebentar', `Buka lagi jam ${sampaiJam}`); kata(); aturLokasi(null); G.state = 'kasir'; T.ke(...KASIR, 0); for (let selesai = false; !selesai;) { await sampai(() => G.mauKopi || (selesai = USAHA.selesaiRehat())); if (!selesai) { await ngopi(); G.state = 'kasir'; kata(); await T.ke(...KASIR, 0); } } berita('', '');
}

// --- mengerjakan barang di meja. C = pemiliknya yang menunggu, atau null untuk titipan. Hasil: { bayar } | { gagal } | { titip } | { batal }
async function tanyaCara(C, kasus) {
  const upah = n => kasus.garansi ? 'klaim garansi' : 'dibayar ' + rupiah(n), b = USAHA.beban(S), cukup = USAHA.cukup(S), e = Math.floor(USAHA.D.energi);
  const cara = await pilihan(S.nama, `${kasus.tambah ? `${keterangan(kasus)}, bayaran sudah ditambah. ` : ''}${C ? `Pelanggan menunggu paling lama ${USAHA.menit(b[3])}.` : 'Ini titipan, jadi tidak ada yang menunggu.'}${SKILL.auto(S.kunci) ? '' : ` Servis auto terbuka di ${SKILL.BIDANG[SKILL.SYARAT[S.kunci][0]][0]} level 3.`}`, ['Servis sendiri', `Ada tantangan, energi ${b[0]}, ${upah(TARIF.sendiri)}`], ...(!SKILL.auto(S.kunci) ? [] : cukup ? [['Servis auto', `${b[2]} detik, energi ${b[1]}, ${upah(TARIF.auto)}`]] : [['Minum kopi dulu', `Energi tinggal ${e}, auto butuh ${b[1]}`]])); return { cara, cukup };
}
// suku cadang dan cara mengerjakan dipilih pemain, boleh selagi teknisinya masih berjalan
const persiapan = async (C, kasus) => { const siap = await USAHA.sebelum(kasus, S, pilihan, !!C); return siap ? { siap } : { siap: '', ...await tanyaCara(C, kasus) }; };
async function kerjakan(C, kasus, nama, awal) {
  const T = adegan.teknisi, foto0 = foto(), p = await (awal || persiapan(C, kasus)); if (p.siap) return { [p.siap]: true };
    let { cara, cukup } = p; const isiDulu = async () => { berita('Isi energi', 'Minum kopi'); await ngopi(); G.state = 'jalan'; await T.ke(...KERJA, Math.PI); G.state = 'meja'; berita('', ''); T.mauCondong = .40; T.mauTunduk = .42; T.mau.Ka = tumpu(1); T.mau.Ki = tumpu(-1); await jeda(.3); };
    for (;;) { if (G.mauKopi) await isiDulu(); if (!cara || cukup) break; if (!USAHA.cukup(S)) await isiDulu(); ({ cara, cukup } = await tanyaCara(C, kasus)); }      // energi kurang untuk auto: minum kopi dulu, barangnya menunggu di meja
    let hasil = { berhasil: true, bersih: false }; if (cara) await servisAuto(kasus); else hasil = await servisSendiri(kasus); USAHA.rampung();
    if (!hasil.berhasil) return { gagal: true }; SKILL.tambah(S.kunci, cara ? 1 : 3);
    const mulus = hasil.bersih ? TARIF.bonus : 0; const bayar = (cara ? TARIF.auto : TARIF.sendiri + mulus + G.bonus) + USAHA.kini.ekstra; const rinci = [mulus && `Tanpa kerusakan +${rupiah(mulus)}.`, G.bonus && `Bersih total +${rupiah(G.bonus)}.`].filter(Boolean).join(' ');
    UI.nota = { auto: !!cara, dasar: cara ? TARIF.auto : TARIF.sendiri, mulus: cara ? 0 : mulus, bersih: cara ? 0 : G.bonus, bayar, waktu: USAHA.sabar && `${USAHA.menit(USAHA.sabar.t)} dari ${USAHA.menit(USAHA.sabar.batas)}${{ cepat: ', cepat', telat: ', telat', pas: '' }[USAHA.waktu()]}`, bintang: USAHA.bintang({ auto: !!cara, rusak: G.rusak, garansi: kasus.garansi }), lain: USAHA.kini.baris, foto: foto0 && [foto0, foto()] }; G.state = 'meja'; G.langkah = -1; G.terpasang = true; berita('', ''); T.g.visible = true; const balik = C && kembalikan(C); await pilihan('Servis selesai', `${{ hp: 'LCD baru terpasang dan layarnya normal.', baterai: 'Baterai baru terpasang dan layarnya rata lagi.', port: 'Port cas bersih dan HP mengisi daya dengan normal.', air: 'HP sudah kering, bebas karat, dan menyala normal.', konsol: 'Konsol bersih, dingin, dan senyap.', laptop: 'Laptop bersih luar dalam dan tidak panas lagi.', layar: 'Layar baru terpasang dan gambarnya normal.', kipasDebu: 'Kipas bersih dan anginnya kencang lagi.', kipasMacet: 'Kipas berputar lancar tanpa suara.', radioKresek: 'Suara radio jernih, tidak kresek lagi.', radioMati: 'Radio menyala dan siarannya masuk.', tombolKeras: 'Semua tombol empuk dan berfungsi.', tombolLayar: 'Layar baru terpasang dan terbaca jelas.', printerMacet: 'Kertas masuk lancar dan hasil cetaknya rapi.', printerBuram: 'Hasil cetak tajam, tidak bergaris lagi.' }[S.kunci]} ${rinci}`, [C ? 'Antar ke ' + nama : 'Simpan di rak']); panggilBerikut();
    return { bayar, balik };
}
// titipan: dikerjakan saat toko lengang dan suku cadangnya sudah ada
async function kerjakanTitipan(t) {
  if (!t) return; const T = adegan.teknisi, kasus = t.kasus; G.lowong = false; G.titip = kasus; G.i = -1; gantiKerja(kasus); TARIF = tarifKasus(kasus); G.rusak = G.bonus = 0; G.gagal = G.terpasang = false; S.asap(1); const nama = ORANG[kasus.orang].nama; berita('', '');
  G.state = 'jalan'; berita('Titipan ' + nama, S.nama); aturLokasi(null); await T.ke(...KERJA, Math.PI); G.state = 'meja'; T.mauCondong = .40; T.mauTunduk = .42; T.mau.Ka = tumpu(1); T.mau.Ki = tumpu(-1); berita('', ''); if (S.siap) await animasi(.8, S.siap); await jeda(.2);
  const h = await kerjakan(null, kasus, nama); if (h.batal) { /* tetap di catatan titipan */ } else if (h.gagal) { G.gagal = true; T.g.visible = true; await pilihan('Servis gagal', `${S.benda} rusak ${BATAS} kali dan mati total. Toko harus ganti rugi ${rupiah(TARIF.gantiRugi)}.`, ['Bayar ganti rugi']); G.uang -= TARIF.gantiRugi; USAHA.rugi(TARIF.gantiRugi); USAHA.bintang({ gagal: true }); USAHA.hasilTitip(t, { gagal: true, bayar: 0, benda: S.nama }); } else USAHA.hasilTitip(t, { bayar: h.bayar, benda: S.nama });
  if (S.tutupLagi && h.bayar !== undefined) await animasi(.7, S.tutupLagi); S.hp.visible = false; G.gagal = false; T.g.visible = true; T.mau.Ka = T.mau.Ki = null; T.mauCondong = T.mauTunduk = 0; berita('', '');
}
const kardus = new THREE.Group(); { const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'); x.fillStyle = '#c99a63'; x.fillRect(0, 0, 128, 128); x.fillStyle = '#e9d5ad'; x.fillRect(52, 0, 24, 128); x.fillStyle = '#fff8ea'; x.fillRect(10, 74, 66, 40); x.fillStyle = '#2a2420'; x.font = '800 15px Baloo,sans-serif'; x.fillText('TITIPAN', 15, 92); x.fillRect(15, 99, 48, 3); x.fillRect(15, 106, 36, 3); const m = new THREE.CanvasTexture(c); m.colorSpace = THREE.SRGBColorSpace; const s = new THREE.MeshStandardMaterial({ color: 0xc99a63, roughness: .85 }), k = new THREE.Mesh(new THREE.BoxGeometry(.15, .075, .19), [s, s, new THREE.MeshStandardMaterial({ map: m, roughness: .85 }), s, s, s]); k.position.y = .0375; k.castShadow = k.receiveShadow = true; kardus.add(k); kardus.visible = false; scene.add(kardus); }
async function serahTitipan(C, kasus, nama, minta, puas, datang) {      // datang = pelanggannya sampai di kasir; teknisi mengambil kardusnya selagi ia berjalan
  const T = adegan.teknisi, t = kasus.ambil, h = t.hasil; S.hp.visible = false; berita('', ''); C.bicara(); await pilihan(nama, minta, [h && !h.gagal ? 'Sudah, sebentar ya' : 'Mohon maaf']); panggilBerikut(); T.angguk();
  G.state = 'jalan'; berita('Titipan ' + nama, S.nama); await T.ke(...KERJA, Math.PI); T.mau.Ka = dunia(0, .5, .5); T.mauCondong = .3; await jeda(.55); T.mau.Ka = null; T.mauCondong = 0; T.b.Tangan_Ka.add(kardus); kardus.position.copy(T.genggam); kardus.quaternion.copy(GQ); bawaKecil(T); kardus.visible = true; await T.ke(...KASIR, 0); G.state = 'kasir';
  T.mau.Ka = TARUH.clone().add(new THREE.Vector3(-.03, .08, -.05)); T.mauCondong = .3; await jeda(.6); T.bawa = null; scene.add(kardus); kardus.position.copy(TARUH).setY(TARUH.y + .002); kardus.rotation.set(0, 0, 0); T.mau.Ka = null; T.mauCondong = 0; renderer.shadowMap.needsUpdate = true; SUARA.klik();
  await datang; C.mau.Ka = TARUH.clone().add(new THREE.Vector3(.05, .08, .06)); await jeda(.6); { const b = salinKe(C, kardus); b.position.copy(C.genggam); b.quaternion.copy(GQ); } kardus.visible = false; bawaKecil(C); C.mau.Ka = null; berita('', ''); USAHA.ambilTitip(t); let bayar = h ? h.bayar : 0; C.bicara();
  if (h && !h.gagal) { if (kasus.kebun !== undefined && !kasus.garansi && bayar) bayar = await USAHA.bayarKebun(kasus, bayar, pilihan, nama, AKU[kasus.orang] || 'saya', SAPA[kasus.orang]); const tip = USAHA.lunas(kasus, S, bayar), kisah = USAHA.cerita(kasus); G.beres++; G.uang += bayar + tip; if (bayar) SUARA.uang(); berita(tip ? `Termasuk tip ${rupiah(tip)}` : 'Pembayaran diterima', bayar ? '+' + rupiah(bayar + tip) : 'Selesai'); C.angguk(); await ucapTerima(nama, puas + (kisah ? ' ' + kisah : '')); T.angguk(); }
  else await pilihan(nama, h ? ucapan(G.i).kecewa : `Yah, belum jadi, ya. Saya bawa pulang saja, ${SAPA[kasus.orang]}.`, ['Mohon maaf']);
  USAHA.ulas(kasus.orang, S.nama); berita('', '');
}
// ditolak lewat kartu kecil di atas layar, boleh sejak orangnya baru masuk dan boleh sambil servis sendiri: teknisi tidak perlu meninggalkan pekerjaannya
function tolakAntre(a) {
  const i = antre.indexOf(a); if (i < 0 || a.maju) return; antre.splice(i, 1); if (G.pilih === a) G.pilih = null; USAHA.tolak(a.kasus); const T = adegan.teknisi; if (G.state === 'kasir' || G.state === 'santai') { T.bicara(); T.angguk(); } a.C.angguk(); TUNGGU.tolakPulang(a.C, lenyap(a.C)).catch(console.error);
}
// barang yang belum bisa dikerjakan: ditolak baik-baik dari meja kasir, orangnya langsung pulang tanpa memberi bintang
async function belumBisa({ C, kasus }, nama, minta) {
  const T = adegan.teknisi; berita('', ''); C.bicara(); await pilihan(nama, minta, ['Maaf, belum bisa', SKILL.syarat(kasus.kunci)]); T.bicara(); T.angguk(); USAHA.tolak(kasus); G.tamu = null;
  (async () => { await sampai(() => C.nanti && C.nanti.t && (C.dd >= 1 || C.nanti.t.jenis === 'diri' && ['baca', 'main', 'pangku'].includes(C.nanti.fase))); C.angguk(); await jeda(.7); await TUNGGU.tinggalkan(C, lenyap(C)); })().catch(console.error);
}
// --- pelanggan berikutnya maju lebih dulu: berdiri, membawa barangnya ke kasir, dan menaruhnya sendiri. Barangnya masih salinan, karena meja servis dan teknisinya masih dipakai pelanggan sebelumnya
const bendaKecil = (C, k) => { const luar = new THREE.Group(); luar.scale.setScalar(.1); luar.add(CONTOH_K[k].clone(true)); C.b.Tangan_Ka.add(luar); luar.position.copy(C.genggam); luar.quaternion.copy(GQ); return { luar }; };
async function taruhSalinan(C, b, p) {
  const o = b.luar, q1 = rot(0, Math.PI, 0); if (b.pegangan) { C.mauCondong = .30; await jeda(.3); } else { C.mauCondong = Math.max(C.mauCondong, .16); await jeda(.15); } scene.attach(o); C.bawa = null; const a = o.position.clone(), q0 = o.quaternion.clone();
  await animasi(.7, u => { const t = u * u * (3 - 2 * u); o.position.lerpVectors(a, p, t); o.quaternion.slerpQuaternions(q0, q1, t); renderer.shadowMap.needsUpdate = true; if (b.pegangan) { C.tadah = 1 - THREE.MathUtils.smoothstep(u, .45, 1); tanganIkut(C, b); } else C.mau.Ka = { g: o.getWorldPosition(v()).add(new THREE.Vector3(0, .014, 0)), a: ATAS_, tipe: 'raih' }; }); C.mau.Ka = C.mau.Ki = null; C.tadah = 1; C.mauCondong = 0;
}
function dekati(A) {
  const { C, kasus } = A, M = { benda: null }; const dekatL = p => p !== C && p.g.visible && p.z < 1.2 && (Math.hypot(p.x - LOKET[0], p.z - LOKET[1]) < .75 || p === G.tamu); C.titik = adegan.pelanggan.some(dekatL) && !adegan.pelanggan.some(p => p !== C && p.g.visible && Math.hypot(p.x - LOKET2, p.z - LOKET[1]) < .35) ? LOKET2 : 0;
  M.datang = (async () => {
    await sampai(() => C.nanti && C.nanti.t); const d = C.nanti, bar = d.t.jenis === 'bar', k = kasus.kunci, titik = [C.titik || LOKET[0], LOKET[1]]; if (bar) C.titik = 0;
    const p = new THREE.Vector3(bar ? d.t.x : titik[0], LOKASI.taruh.y, bar ? (CONTOH[k] ? -.60 : -.57) : LOKASI.taruh.z), keluarkan = async () => { C.mau.Ka = TUNGGU.saku(C); await jeda(.45); M.benda = bendaKecil(C, k); bawaKecil(C); C.mau.Ka = null; };
    if (bar) { await TUNGGU.berhenti(C); d.fase = 'serah'; if (kasus.ambil) { C.mau.Ki = null; return; } if (A.barang) { d.akt = 'kosong'; d.barang = null; M.benda = A.barang; dekap(C, A.barang); } else { C.mau.Ki = null; await keluarkan(); } }
    else { await TUNGGU.keKasir(C, async () => { if (kasus.ambil) return; if (A.barang) M.benda = A.barang; else await keluarkan(); }, titik); if (kasus.ambil) return; }
    C.mauTunduk = .12; await taruhSalinan(C, M.benda, p); if (bar) d.fase = 'hadap';
  })(); M.datang.catch(console.error); return M;
}
// dipanggil begitu pemain menekan tombol untuk mengantar barang: yang dipilih pemain, atau yang paling lama menunggu
function panggilBerikut() {
  if (G.maju || G.mauKopi || G.mauTitip || G.tutup || USAHA.mati() || USAHA.waktunyaRehat()) return; const siap = a => antre.includes(a) && a.masuk && (a.kasus.ambil || SKILL.bisa(a.kasus.kunci)) && a.C.nanti && a.C.nanti.t && (a.C.dd > .9 && !['bangun', 'jalan', 'simpan'].includes(a.C.nanti.fase) || a.C.nanti.t.jenis === 'diri' && ['baca', 'main', 'pangku'].includes(a.C.nanti.fase));
  const A = G.pilih ? siap(G.pilih) && G.pilih : antre.find(siap); if (!A) return; if (G.pilih === A) G.pilih = null; G.maju = A; A.maju = dekati(A);
}
// barang asli menggantikan salinan yang sudah tergeletak di kasir
function tukarSalinan(M) { M.benda.luar.removeFromParent(); S.hp.visible = true; pindahHP(scene); S.hp.position.copy(TARUH); S.hp.quaternion.copy(rot(0, Math.PI, 0)); renderer.shadowMap.needsUpdate = true; }
// teknisi menuju meja kasir kalau belum di sana. Ikon antrean sudah bisa dipilih selagi ia berjalan
const keKasirT = () => { const T = adegan.teknisi; return Math.hypot(T.x - KASIR[0], T.z - KASIR[1]) > .12 ? T.ke(...KASIR, 0) : (T.hadap = 0, Promise.resolve()); };
async function alur() {
  const T = adegan.teknisi, dekatTaruh = (x, z) => TARUH.clone().add(new THREE.Vector3(x, .06, z)); await bukaKios(); kedatangan();
  for (;;) {
    if (USAHA.mati()) { G.state = 'kasir'; G.lowong = false; SUARA.padam(); berita('Listrik padam', 'Isi token listrik', 'Beli lewat handphone di kanan layar'); await sampai(() => !USAHA.mati()); berita('Listrik menyala', 'Siap melayani'); await jeda(1); berita('', ''); }
    G.state = 'kasir'; T.mauCondong = T.mauTunduk = 0; T.mau.Ka = T.mau.Ki = T.bawa = null; G.lowong = true; const ajak = () => { const n = antre.filter(a => a.masuk).length; berita(n ? 'Pilih pelanggan' : KALENDER.tulis(USAHA.D.hari), n ? `${n} orang menunggu` : USAHA.buka() || antre.length ? 'Menunggu pelanggan' : 'Toko tutup', n ? 'Ketuk ikon antrean yang mau dilayani' : ''); }; G.tamu = null; if (!G.pilih && !G.maju) { aturLokasi(null); keKasirT(); } await sampai(() => { if (G.maju) return true; ajak(); if (G.pilih && !antre.includes(G.pilih)) G.pilih = null; return G.pilih || G.mauTitip || (!antre.length && !USAHA.buka()) || G.mauKopi || USAHA.waktunyaRehat() || USAHA.mati(); }); if (USAHA.mati()) continue; if (USAHA.waktunyaRehat() && !G.maju) { await istirahat(); continue; } if (G.mauKopi && !G.maju) { G.lowong = false; berita('Isi energi', 'Minum kopi'); await ngopi(); aturLokasi(null); G.state = 'jalan'; await T.ke(...KASIR, 0); berita('', ''); continue; }
    if (G.mauTitip && !G.maju) { const t = G.mauTitip; G.mauTitip = null; if (USAHA.bisaTitip(t)) await kerjakanTitipan(t); continue; }
    if (!antre.length) { berita(KALENDER.tulis(USAHA.D.hari), 'Toko tutup'); await jeda(1.6); berita('', ''); await pulangKost(); continue; } G.lowong = false;
    const A = G.maju || G.pilih; if (G.pilih === A) G.pilih = null; G.maju = null; antre.splice(antre.indexOf(A), 1); const { C, kasus } = A; G.i = A.i; if (!USAHA.buka() && !A.langsung && !kasus.garansi) kasus.diskon = true; gantiKerja(kasus); TARIF = tarifKasus(kasus); const { nama, minta, puas } = ucapan(G.i); S.hp.visible = false; S.asap(1); G.rusak = G.bonus = 0; G.gagal = G.terpasang = false;
    berita('Giliran berikutnya', nama, kasus.ambil ? 'Mengambil titipan' : antre.length ? `Masih menunggu: ${antre.length} orang` : ''); T.bicara();
    if (!kasus.ambil && !SKILL.bisa(kasus.kunci)) { G.tamu = C; await belumBisa(A, nama, minta); continue; }
    // pelanggan mendekat dan menaruh barangnya, sementara percakapannya sudah bisa dijawab
    const M = A.maju || dekati(A); G.tamu = C; await sampai(() => C.nanti.t); aturLokasi(C);
    if (kasus.ambil) { await serahTitipan(C, kasus, nama, minta, puas, M.datang); pergi(C); continue; }
    keKasirT(); const datang = M.datang.then(() => tukarSalinan(M));
    C.bicara(); await pilihan(nama, minta + (kasus.diskon ? ' Sudah lewat jam tutup, jadi diskon setengah harga, kan?' : ''), ['Oke, saya kerjakan']); T.angguk();
    let putus = ''; const awal = USAHA.samar(kasus) ? null : persiapan(C, kasus); if (awal) awal.then(p => { putus = p.siap; });      // HP yang mati harus dites dulu di meja servis; yang lain sudah bisa dipilih suku cadang dan caranya
    berita('Pelanggan: ' + nama, USAHA.samar(kasus) ? 'HP mati, perlu dicek' : S.nama, 'Mengambil barang di kasir'); await datang; await keKasirT(); T.mauTunduk = .35;
    if (putus === 'batal') {                                                // batal sebelum barangnya diangkat: pelanggan mengambilnya lagi dari kasir
      USAHA.lepas(); if (G.diBar === C) { C.nanti.fase = 'serah'; C.nanti.akt = 'kosong'; C.mau.Ki = null; } berita('', ''); T.mauTunduk = 0; const ambil = ambilBarang(C, dekatTaruh(.05, .06)); C.bicara(); await pilihan(nama, `Ya sudah, ${SAPA[kasus.orang]}. Saya cari di tempat lain dulu.`, ['Mohon maaf']); USAHA.ulas(kasus.orang, S.nama); await ambil; pergi(C, bawaPulang(C)); continue;
    }
    if (putus === 'titip') {                                                // dititip: pelanggan langsung pulang, teknisi menyimpan barangnya di rak
      T.mauCondong = .22; await ambilBarang(T, dekatTaruh(-.03, -.04)); T.mauCondong = T.mauTunduk = 0; if (G.diBar === C) { C.nanti.fase = 'serah'; C.nanti.akt = 'kosong'; C.mau.Ki = null; } USAHA.titipkan(kasus); C.angguk(); T.angguk(); USAHA.kabar(USAHA.ikonK('suku'), 'Titipan ' + nama, 'Tercatat di handphone. Kerjakan begitu suku cadangnya ada.'); pergi(C);
      G.state = 'jalan'; berita('Dititipkan', S.nama, 'Barangnya disimpan di rak'); await T.ke(...KERJA, Math.PI); await taruhBarang(T, dunia(.15, .7, .4), S.meja, S.HPX, rot(0, 0, 0), .3); S.hp.visible = false; berita('', ''); continue;
    }
    T.mauCondong = .22; await ambilBarang(T, dekatTaruh(-.03, -.04)); if (!putus) USAHA.titip(C, S); T.mauCondong = T.mauTunduk = 0; await jeda(.1); if (C.nanti && C.nanti.t && G.diBar === C) TUNGGU.lanjut(C, S.besar ? USAHA.suka(kasus.orang) : 'koran'); else TUNGGU.duduki(C, S.besar ? USAHA.suka(kasus.orang) : 'koran'); G.diBar = null;       // HP-nya sedang diservis? Berarti baca koran
    G.state = 'jalan'; berita('Pelanggan: ' + nama, USAHA.samar(kasus) ? 'HP mati, perlu dicek' : S.nama, kasus.garansi ? 'Klaim garansi' : keterangan(kasus)); await T.ke(...KERJA, Math.PI); G.state = 'meja'; T.mauCondong = .40; T.mauTunduk = .42;
    await taruhBarang(T, dunia(.15, .7, .4), S.meja, S.HPX, rot(0, 0, 0), .5); T.mauCondong = .40; T.mau.Ka = tumpu(1); T.mau.Ki = tumpu(-1); berita('', ''); if (S.siap) await animasi(.8, S.siap); await jeda(.2);
    const h = await kerjakan(C, kasus, nama, awal); let bayar = h.bayar || 0;
    if (h.gagal) { await gagal(C, nama); pergi(C); continue; }
    if (h.batal || h.titip) panggilBerikut();
    if (h.titip) { USAHA.titipkan(kasus); S.hp.visible = false; T.mau.Ka = T.mau.Ki = null; T.mauCondong = T.mauTunduk = 0; USAHA.kabar(USAHA.ikonK('suku'), 'Titipan ' + nama, 'Tercatat di handphone. Kerjakan begitu suku cadangnya ada.'); C.bicara(); C.angguk(); TUNGGU.tinggalkan(C, lenyap(C)).catch(console.error); continue; }
    const balik = h.balik || kembalikan(C); if (S.tutupLagi) await animasi(.7, S.tutupLagi); await ambilBarang(T, dunia(.1, .7, .35)); T.mau.Ka = T.mau.Ki = null; T.mauCondong = T.mauTunduk = 0; G.state = 'jalan'; await jeda(.3); await T.ke(...KASIR, 0); G.state = 'kasir';
    T.mauCondong = .2; await taruhBarang(T, dekatTaruh(-.03, -.05), scene, TARUH, rot(0, Math.PI, 0), .4); T.mauCondong = 0;
    await balik; if (G.diBar === C) { C.nanti.fase = 'serah'; C.nanti.akt = 'kosong'; C.mau.Ki = null; } const ambil = ambilBarang(C, dekatTaruh(.05, .06)); if (h.batal) { USAHA.lepas(); C.bicara(); await pilihan(nama, `Ya sudah, ${SAPA[kasus.orang]}. Saya cari di tempat lain dulu.`, ['Mohon maaf']); USAHA.ulas(kasus.orang, S.nama); await ambil; pergi(C, bawaPulang(C)); continue; }
    if (kasus.kebun !== undefined && !kasus.garansi && bayar) { berita('', ''); C.bicara(); bayar = await USAHA.bayarKebun(kasus, bayar, pilihan, nama, AKU[kasus.orang] || 'saya', SAPA[kasus.orang]); } const tip = USAHA.lunas(kasus, S, bayar), kisah = USAHA.cerita(kasus); G.beres++; G.uang += bayar + tip; if (bayar) SUARA.uang(); berita(kasus.garansi ? 'Klaim garansi' : tip ? `Termasuk tip ${rupiah(tip)}` : 'Pembayaran diterima', bayar ? '+' + rupiah(bayar + tip) : kasus.kebun !== undefined && !kasus.garansi ? 'Dibayar hasil kebun' : 'Selesai'); C.bicara(); C.angguk(); await ucapTerima(nama, puas + (kisah ? ' ' + kisah : '')); T.angguk(); USAHA.ulas(kasus.orang, S.nama); berita('', '');
    await ambil; pergi(C, bawaPulang(C));
  }
}

// --- servis gagal: toko membayar ganti rugi, diantar dalam amplop
const amplop = new THREE.Group(); { const k = new THREE.Mesh(new THREE.BoxGeometry(.115, .010, .165), new THREE.MeshStandardMaterial({ color: 0xe9dcc3, roughness: .8 })), t = new THREE.Mesh(new THREE.BoxGeometry(.030, .0112, .1665), new THREE.MeshStandardMaterial({ color: 0xe0701c, roughness: .7 })); k.castShadow = t.castShadow = true; amplop.add(k, t); amplop.visible = false; scene.add(amplop); }
async function gagal(C, nama) {      // amplopnya disalin ke tangan pelanggan
  const T = adegan.teknisi; G.gagal = true; G.state = 'meja'; G.langkah = -1; T.g.visible = true; berita('', ''); T.mauTunduk = .6; await pilihan('Servis gagal', `${S.benda} rusak ${BATAS} kali dan mati total. Toko harus ganti rugi ${rupiah(TARIF.gantiRugi)}.`, ['Bayar ganti rugi']); const balik = kembalikan(C); panggilBerikut();
  USAHA.kiniTelat(); USAHA.bintang({ gagal: true }); USAHA.rugi(TARIF.gantiRugi); G.uang -= TARIF.gantiRugi; T.b.Tangan_Ka.add(amplop); amplop.position.copy(T.genggam); amplop.quaternion.copy(GQ); bawaKecil(T); amplop.visible = true; T.mau.Ka = T.mau.Ki = null; T.mauCondong = T.mauTunduk = 0; G.state = 'jalan'; berita('Ganti rugi', '-' + rupiah(TARIF.gantiRugi)); await jeda(.4); await T.ke(...KASIR, 0); G.state = 'kasir';
  T.mau.Ka = TARUH.clone().add(new THREE.Vector3(-.03, .06, -.05)); T.mauCondong = .3; T.mauTunduk = .3; await jeda(.6); T.bawa = null; scene.add(amplop); amplop.position.copy(TARUH).setY(TARUH.y + .006); amplop.rotation.set(0, 0, 0); T.mau.Ka = null; T.mauCondong = 0; renderer.shadowMap.needsUpdate = true;
  await balik; if (G.diBar === C) { C.nanti.fase = 'serah'; C.nanti.akt = 'kosong'; C.mau.Ki = null; } C.mau.Ka = TARUH.clone().add(new THREE.Vector3(.05, .06, .06)); await jeda(.6); { const b = salinKe(C, amplop); b.position.copy(C.genggam); b.quaternion.copy(GQ); amplop.visible = false; } bawaKecil(C); C.bicara(); C.mau.Ka = null; T.mauTunduk = .25; berita('', ''); await pilihan(nama, ucapan(G.i).kecewa, ['Mohon maaf']); USAHA.ulas(kasusKe(G.i).orang, S.nama);
}

// --- tantangan bar: garis bolak-balik, ketuk untuk menghentikannya. Hasil: 'pas', 'kurang', atau 'rusak'
const TIPIS = { kurang: .82, rusak: .58, min: .06 };                       // sisa lebar hijau setelah menyentuh oranye / merah, dan batas tertipisnya
function aturZona(g0, g1) { $('zKurang').style.width = g0 * 100 + '%'; $('zPas').style.width = (g1 - g0) * 100 + '%'; $('zRusak').style.width = (1 - g1) * 100 + '%'; $('zPas').textContent = g1 - g0 < .11 ? '' : 'Pas'; }
function menipis(z, h) { const l = Math.max(TIPIS.min, z.lebar * USAHA.menipis(TIPIS[h])); z.lebar = l; aturZona(z.tengah - l / 2, z.tengah + l / 2); }
function tantangan(L, z) {
  const u = L.pas, g0 = z.tengah - z.lebar / 2, g1 = g0 + z.lebar, b = $('bar'); $('barUkur').textContent = u.ukur; $('barPesan').textContent = 'Ketuk saat garisnya di hijau'; b.className = '';
  aturZona(g0, g1); b.hidden = false; const mulai = jam;
  return new Promise(ok => { G.bar = { x: 0, g0, g1, siap: false, hentikan() { if (!this.siap) return; const x = this.x, h = x < g0 ? 'kurang' : x <= g1 ? 'pas' : 'rusak'; G.bar = null; b.className = h; ok(h); }, maju() { const t = (jam - mulai) / (u.tempo * USAHA.tempo()); this.siap = jam - mulai > .4; this.x = 1 - Math.abs(1 - t % 2); $('garis').style.left = this.x * 100 + '%'; } }; });
}
const kilat = () => { const k = $('kilat'); k.className = ''; void k.offsetWidth; k.className = 'nyala'; };

// --- servis auto: langkah yang sama diputar sendiri, tangan teknisi mengikuti alatnya
// barang yang masih menyala dimatikan dulu sebelum disentuh. Yang datang sudah mati (kena air, radio mati, HP mati yang didiagnosis) langsung dikerjakan
const LK = () => G.sisipan || S.LANGKAH[G.langkah];                     // langkah yang sedang tampil: sisipan (mematikan barang) atau langkah servisnya
async function matikanDulu(kasus, auto) {
  const d = S.daya; if (!d || (kasus && kasus.diag)) return; G.p = 0; G.sisipan = { alat: null, tekan: true, ...d, mulai: jam }; berita('Sebelum diservis', d.judul, auto ? '' : d.sasaran); if (auto) await jeda(1.0); else await klik({ jenis: 'hp' });
  berita('Sebelum diservis', d.judul); SUARA.klik(); G.sisipan.hidup = null; G.jalan = !auto; const m = jam; let bunyi = false; await sampai(() => { const p = Math.min(1, (jam - m) / 1.3); G.p = p; d.gerak(p); if (p > .4 && !bunyi) { bunyi = true; SUARA.matiAlat(); } return p >= 1; }); G.jalan = false; await jeda(.3); G.sisipan = null; G.p = 0;
}
async function servisAuto(kasus) {
  G.state = 'auto'; Object.assign(TG, { k: null, fase: '', t: 0 }); const T = adegan.teknisi, [, daya, detik] = USAHA.beban(S), N = S.LANGKAH.length, target = detik * (USAHA.lelah() ? 1.3 : 1);
  await matikanDulu(kasus, true); let lama = S.LANGKAH.map(l => l.auto / 60 * target); { const pendek = 2.5, kurang = lama.filter(d => d < pendek), k = (target - kurang.length * pendek) / lama.reduce((a, d) => a + (d < pendek ? 0 : d), 0); lama = lama.map(d => d < pendek ? pendek : Math.max(pendek, d * k)); } const tot = lama.reduce((a, d) => a + d, 0); let lewat = 0; await jeda(.4);      // lamanya tergantung barang; teknisi yang lelah bekerja 30% lebih lambat
  for (let i = 0; i < S.LANGKAH.length; i++) {
    const L = S.LANGKAH[i], d = lama[i]; G.langkah = i; const mulai = jam; let mulaiB = false; if (L.alat) SUARA.ambilAlat(L.alat);
    await sampai(() => { const t = jam - mulai, p = Math.min(1, Math.max(0, (t - .72) / (d - .92))); if (t > .15) L.gerak(p); if (t > .72 && !mulaiB) { mulaiB = true; SUARA.kerja(L, S.kunci, d - 1); } if (t < .15 && L.alat) S.sorot(L.alat, L.titik.x, L.titik.y + .5, L.titik.z, .3, -.3); G.p = p; const sisa = Math.ceil(tot - lewat - Math.min(t, d)); berita(`Auto, ${sisa} detik lagi`, L.judul, '', (lewat + Math.min(t, d)) / tot); return t >= d; });
    S.selesaikan(i); lewat += d; USAHA.kuras(daya / N);
  }
  G.langkah = S.LANGKAH.length; await sampai(() => !TG.k); for (const k in S.alat) S.alat[k].tahan = false; T.mau.Ka = tumpu(1); T.mau.Ki = tumpu(-1); await jeda(.5);
}
// cara memegang tiap alat: y = titik pegangan di badan alat, tipe = sikap tangan (lihat PEGANG di orang.js), tebal = jari-jari gagang tambahan (meter)
const CARA = { bintang: [.74, 'genggam'], plus: [.74, 'genggam'], cungkil: [.46, 'pena'], pinset: [.62, 'pena'], blower: [.62, 'genggam', .003], suction: [.24, 'cubit'], plektrum: [.13, 'cubit'], kain: [.075, 'telapak'], kuas: [.80, 'genggam'], peniup: [.70, 'besar'], spatula: [.55, 'pena'], suntik: [.45, 'genggam', .002] };
const TG = { k: null, fase: '', t: 0 }, tumpu = e => ({ g: dunia(S.HPX.x + e * (S.besar ? 1.72 : .78), .03, S.besar ? 1.15 : .80), a: ATAS_, tipe: 'telapak' });      // tumpu = tangan bertumpu di samping barang
const pakaiAlat = (k, o = {}) => { const a = S.alat[k], [y, tipe, tebal] = CARA[k]; a.o.updateWorldMatrix(true, false); return { g: a.o.localToWorld(new THREE.Vector3(0, y, 0)), a: new THREE.Vector3(0, 1, 0).transformDirection(a.o.matrixWorld), tipe, tebal, ...o }; };
function alatAuto(dt) {                                                // alat diam di alas sampai tangan benar-benar menggenggamnya
  const mau = k => { const a = S.alat[k]; return a.o.visible && a.mau.distanceTo(a.rumah.p) > .04; }, L = LK(); TG.t += dt;
  if (!TG.k) { const k = L && L.alat && mau(L.alat) ? L.alat : Object.keys(S.alat).find(mau); if (k) Object.assign(TG, { k, fase: 'raih', t: 0 }); }
  for (const k in S.alat) S.alat[k].tahan = mau(k) && !(k === TG.k && TG.fase === 'pegang'); if (!TG.k) return; const a = S.alat[TG.k];
  if (TG.fase === 'raih' && ((TG.t > .26 && jarakTangan() < .022) || TG.t > .62)) Object.assign(TG, { fase: 'tutup', t: 0 }); else if (TG.fase === 'tutup' && TG.t > .16) Object.assign(TG, { fase: 'pegang', t: 0 });
  else if (TG.fase === 'pegang' && !mau(TG.k) && a.p.distanceTo(a.rumah.p) < .05) Object.assign(TG, { fase: 'lepas', t: 0 }); else if (TG.fase === 'lepas') { if (mau(TG.k)) Object.assign(TG, { fase: 'pegang', t: 0 }); else if (TG.t > .14) TG.k = null; }
}
const jarakTangan = () => { const T = adegan.teknisi, c = pakaiAlat(TG.k); return T.b.Tangan_Ka.getWorldPosition(t2).distanceTo(c.g) - .085 * T.k; };
function sisiBenda([o, a, b, tipe]) {                                         // dua tangan di dua sisi benda yang sedang diangkat
  o.updateWorldMatrix(true, false); const T = adegan.teknisi, f = p => o.localToWorld(new THREE.Vector3(...p)), A = f(a), B = f(b), c = A.clone().add(B).multiplyScalar(.5), n = new THREE.Vector3(0, 1, 0).transformDirection(o.matrixWorld); if (n.y < 0) n.negate(); const h = w => tipe ? { g: w, a: ATAS_, tipe, kunci: true } : ({ g: w, a: n, tipe: 'tepi', siku: w.clone().sub(c).setY(0).normalize().multiplyScalar(.8).add(new THREE.Vector3(0, -.15, 1)), kunci: true });
  return T.b.Badan.worldToLocal(A.clone()).x < T.b.Badan.worldToLocal(B.clone()).x ? [h(A), h(B)] : [h(B), h(A)];
}
function tanganKerja() {                                               // dipanggil tiap gambar saat servis auto, setelah alatnya bergerak
  const T = adegan.teknisi, L = LK(), benda = L && L.bawa && L.bawa(G.p); let ka = null, ki = null;
  if (benda) [ka, ki] = sisiBenda(benda); else if (L && L.tekan && G.p < .8) { const [x, y, z] = L.titik; ka = { g: dunia(L.titik.x + S.HPX.x, L.titik.y + S.HPX.y - .02 + .35 * Math.max(0, 1 - G.p * 6) + .3 * Math.max(0, G.p * 5 - 1.6), L.titik.z + S.HPX.z), a: new THREE.Vector3(.1, .8, .35), tipe: 'tunjuk' }; }
  if (TG.k) { const buka = TG.fase === 'raih' || TG.fase === 'lepas', putar = ['plus', 'bintang'].includes(TG.k) && TG.fase === 'pegang' ? .42 * Math.sin(jam * 8.5) : 0; ka = pakaiAlat(TG.k, { kunci: !buka, jari: buka ? (CARA[TG.k][1] === 'telapak' ? 'telapak' : 'siap') : undefined, putar });
    if (TG.fase === 'raih') { const a = S.alat[TG.k], y = CARA[TG.k][0], n = new THREE.Vector3(0, 1, 0).applyQuaternion(a.mauQ); ka.kelak = { g: S.meja.localToWorld(a.mau.clone().addScaledVector(n, y)), a: n, baru: TG.t < .03 }; } }      // jari terbuka saat meraih, menutup saat memegang; memutar obeng dengan pergelangan
  T.mau.Ka = ka || tumpu(1); T.mau.Ki = ki || tumpu(-1); T.mauCondong = .40 + Math.sin(jam * .9) * .02; T.mauTunduk = .40 + Math.sin(jam * .6) * .04;
}

// --- servis sendiri: ambil alat yang ditunjuk, lalu klik bagian HP
async function sampaiPas(L, tulis) {                                    // diulang sampai pas. false = barangnya rusak total
  const w = USAHA.lebar(L.alat, L.pas.lebar), z = { lebar: w, tengah: Math.min(.46 + Math.random() * .16 + w / 2, .90 - w / 2) };      // tiap langkah mulai lagi dengan hijau selebar aslinya
  for (;;) {
    const h = await tantangan(L, z); if (h !== 'pas') menipis(z, h); SUARA[h](); if (h === 'pas') { $('barPesan').textContent = 'Pas'; await jeda(.45); break; }
    if (h === 'kurang') { $('barPesan').textContent = 'Kurang. Hijau menipis'; await animasi(.8, p => L.gerak(.03 + Math.sin(Math.PI * p) * .10)); continue; }
    G.rusak++; kilat(); $('barPesan').textContent = `${L.pas.rusak}. Rusak ${G.rusak} dari ${BATAS}`; tulis(); await animasi(.6, S.goyang);
    if (G.rusak >= BATAS) { await rusakTotal(L); return false; }
    await jeda(.7);
  }
  $('bar').hidden = true; return true;
}
// --- obeng: tiap baut diklik, lalu diputar tiga kali lewat tantangan melingkar. Tiga kali meleset di baut yang sama = dol
const CEPAT = [1, 1, 1, .70, .63, .57];                                  // lama satu putaran jarum menurut level skill barangnya: mulai level 3 makin cepat
const OBENG = ['plus', 'bintang'], TANPA_BAR = ['cungkil', 'pinset'];
function kenaliBaut(L) {                                                 // mencari baut yang digerakkan langkah ini dan rentang gerakannya, dengan mencoba gerak(p) tanpa digambar
  const C = []; window.CATAT = []; for (let k = 0; k <= 100; k++) { CATAT.length = 0; L.gerak(k / 100); const c = CATAT[0]; if (c && c.p > 0 && c.p < 1) C.push([k / 100, c.p, c]); } window.CATAT = null; L.gerak(0); if (C.length < 2) return null;
  const [x0, y0, c] = C[0], [x1, y1] = C[C.length - 1], m = (x1 - x0) / (y1 - y0), a = x0 - y0 * m, luar = q => Math.min(1, Math.max(0, a + q * m));
  return Array.from({ length: c.n }, (_, i) => { const [s0, s1] = c.span(i), u = c.balik ? [1 - c.u[1], 1 - c.u[0]] : c.u, d = s1 - s0; return { dari: luar(s0), ke: luar(s1), r0: luar(s0 + d * u[0]), r1: luar(s0 + d * u[1]), titik: () => { window.CATAT = []; L.gerak(G.p); const t = CATAT[0].titik(i); window.CATAT = null; return t; } }; });
}
const diBarang = t => dunia(t.x + S.HPX.x, t.y + S.HPX.y, t.z + S.HPX.z);
function lingkaran(z, titik) {                                            // satu putaran jarum; ketuk di mana saja. Hasil: true kalau kena hijau
  $('pHijau').style.strokeDasharray = `${z.lebar * 1000} 1000`; $('pHijau').style.strokeDashoffset = -z.g0 * 1000; $('putaran').hidden = false; $('putaran').className = ''; const mulai = jam, x0 = z.x;
  return new Promise(ok => { G.bar = { x: x0, g0: z.g0, g1: z.g0 + z.lebar, siap: false, hentikan() { if (!this.siap) return; const h = this.x >= this.g0 && this.x <= this.g1; z.x = this.x; G.bar = null; ok(h); }, maju() { this.siap = jam - mulai > .22; this.x = (x0 + (jam - mulai) / z.periode) % 1; $('pJarum').style.transform = `rotate(${this.x * 360}deg)`; tempatLingkaran(titik); } }; });
}
function tempatLingkaran(t) { const [x, y] = diLayar(diBarang(t)), r = innerWidth < 700 || innerHeight < 480 ? 84 : 104, atas = innerHeight < 480 ? r : r + 96; $('putaran').style.transform = `translate(${THREE.MathUtils.clamp(x, r, innerWidth - r)}px,${THREE.MathUtils.clamp(y, atas, innerHeight - r - 54)}px)`; }
const hijauBaru = z => { for (let k = 0; k < 60; k++) { z.g0 = .02 + Math.random() * (.96 - z.lebar); const jauh = (z.g0 - z.x + 1) % 1; if (jauh > .26 && jauh < .80) return; } };
async function putarBaut(L, b, no, dari, tulis) {
  const t = b.titik(), z = { x: Math.random(), lebar: Math.min(.42, USAHA.lebar(L.alat, L.pas.lebar) * 1.15), periode: L.pas.tempo * 1.35 * USAHA.tempo() * CEPAT[SKILL.dari(S.kunci)] }; let kena = 0, meleset = 0; const titik = [...$('pTitik').children], kata = k => { $('pKata').textContent = k; }, isi = () => titik.forEach((o, i) => { o.className = i < kena ? 'isi' : ''; }); isi(); kata(`Baut ${no} dari ${dari}`);
  while (kena < 3) {
    hijauBaru(z); if (await lingkaran(z, t)) { kena++; isi(); $('putaran').className = 'pas'; SUARA.putaran(kena); kata(kena < 3 ? `Putaran ${kena} dari 3` : 'Bautnya lepas'.replace('lepas', b.pasang ? 'kencang' : 'lepas')); await jalankan(L, b.r0 + (b.r1 - b.r0) * (kena - 1) / 3, b.r0 + (b.r1 - b.r0) * kena / 3, .30, t); if (kena === 3) SUARA.lepas(); continue; }
    meleset++; $('putaran').className = 'luput'; if (meleset < 3) { SUARA.slip(); z.lebar = Math.max(.09, z.lebar * USAHA.menipis(.88)); kata(`Meleset ${meleset} dari 3`); const p = G.p; await animasi(.42, q => { L.gerak(Math.max(b.r0, p - Math.sin(Math.PI * q) * (b.r1 - b.r0) * .10)); tempatLingkaran(t); }); continue; }
    G.rusak++; G.uang -= 5000; USAHA.D.cat.keluar += 5000; USAHA.kas('rugi', -5000); SUARA.dol(); kilat(); $('putaran').className = 'dol'; kata(`Baut dol! Rusak ${G.rusak} dari ${BATAS}`); tulis('Diganti baut baru, Rp5.000'); await animasi(.6, S.goyang); await jeda(.75);
    if (G.rusak >= BATAS) { $('putaran').hidden = true; await rusakTotal(L); return false; } await jalankan(L, G.p, b.r1, .45, t); break;
  }
  $('putaran').hidden = true; return true;
}
// menjalankan gerak langkah dari p = a sampai b dalam d detik
async function jalankan(L, a, b, d, t) { const m = jam; await sampai(() => { const q = d > 0 ? Math.min(1, (jam - m) / d) : 1; G.p = a + (b - a) * q; L.gerak(G.p); if (t) tempatLingkaran(t); if (!t) { const N = S.LANGKAH.length; $('bilah').firstChild.style.width = (G.langkah + G.p) / N * 100 + '%'; } return q >= 1; }); }
async function rusakTotal(L) { S.mati(); if (L.alat) S.pulang(L.alat); await animasi(2.4, S.asap); $('bar').hidden = true; G.jalan = false; G.pegang = null; }
// satu per satu: tiap baut, klip, konektor, atau baterai diklik sendiri. Hasil: false kalau barangnya rusak total
async function satuSatu(L, tulis) {
  const baut = OBENG.includes(L.alat) && kenaliBaut(L), bagian = [...(baut || []).map(b => ({ ...b, baut: true, pasang: /pasang|tutup|kencang|tegak/i.test(L.judul) })), ...((baut ? L.akhir : L.satu) || []).map(([dari, ke, t]) => ({ dari, ke, titik: typeof t === 'function' ? t : () => t }))], n = bagian.length, laju = d => Math.max(.12, L.lama * 1.05 * d); G.p = 0;
  if (bagian[0].dari > .05 || L.di) { tulis(L.sasaran); await klik({ jenis: L.di || 'hp' }); G.jalan = true; tulis(''); } else { G.jalan = true; if (L.alat && !baut) L.gerak(0); }
  for (let i = 0; i < n; i++) {
    const b = bagian[i], [no, dari] = b.baut ? [i + 1, baut.length] : [i + 1 - (baut ? baut.length : 0), n - (baut ? baut.length : 0)]; if (b.dari > G.p) await jalankan(L, G.p, b.dari, laju(b.dari - G.p)); await jeda(.05);
    tulis(b.baut ? `Klik baut ${no} dari ${dari}` : dari > 1 ? `Klik bagian ${no} dari ${dari}` : L.sasaran); const t = b.titik(); await klik({ jenis: 'titik', t }); tulis('');
    if (b.baut) { await jalankan(L, b.dari, b.r0, .32); if (!await putarBaut(L, b, no, dari, tulis)) return false; await jalankan(L, b.r1, b.ke, Math.max(.32, laju(b.ke - b.r1))); if (!b.pasang) SUARA.jatuhBaut(); } else { await jalankan(L, G.p, b.ke, Math.max(.45, laju(b.ke - G.p))); SUARA.cabut(); }
  }
  if (G.p < 1) { if (1 - G.p > .1) SUARA.kerja({ judul: L.judul }, S.kunci, laju(1 - G.p)); await jalankan(L, G.p, 1, laju(1 - G.p)); } return true;
}
async function servisSendiri(kasus) {
  G.state = 'manual'; adegan.teknisi.mau.Ka = adegan.teknisi.mau.Ki = null; await jeda(.9); adegan.teknisi.g.visible = false; const N = S.LANGKAH.length, temuan = USAHA.temuan(S, kasus); G.rusak = 0; await matikanDulu(kasus);
  for (let i = 0; i < N; i++) {
    if (temuan && i === temuan.langkah) { const u = ucapan(G.i); berita('Temuan', temuan.judul, '', i / N); G.langkah = i; TEMUAN.muncul(temuan.jenis); await jeda(2.3); const aman = await USAHA.tawarkan(temuan, pilihan, u.nama, SAPA[kasus.orang], L => { berita('Perbaikan tambahan', temuan.judul, '', i / N); return sampaiPas(L, () => berita('Perbaikan tambahan', temuan.judul, '', i / N)).then(async ok => { if (ok) { SUARA.bersih(); await TEMUAN.baik(1.6); await jeda(.5); } return ok; }); }); TEMUAN.hilang(); if (!aman) return { berhasil: false }; await jeda(.3); }
    if (i) USAHA.kuras(USAHA.beban(S)[0] / N); const L = S.LANGKAH[i]; G.langkah = i; const tulis = isi => berita(`Langkah ${i + 1} dari ${N}`, L.judul, isi, i / N);
    if (L.alat) { tulis('Ambil ' + S.alat[L.alat].nama.toLowerCase()); await klik({ jenis: 'alat', k: L.alat }); SUARA.ambilAlat(L.alat); S.sorot(L.alat, L.titik.x + (L.alat === 'bintang' ? .35 : .5), L.titik.y + .45, L.titik.z + (L.alat === 'bintang' ? .55 : .2), L.alat === 'bintang' ? 1.1 : .35, -.4); G.pegang = L.alat; }
    if (OBENG.includes(L.alat) || L.satu) { G.satu = true; const jadi = await satuSatu(L, tulis); G.satu = false; if (!jadi) return { berhasil: false }; S.selesaikan(i); G.jalan = false; G.pegang = null; await jeda(.25); continue; }
    tulis(L.sasaran); await klik({ jenis: L.di || 'hp' }); G.jalan = true; tulis(''); if (!L.pas) SUARA.kerja(L, S.kunci, L.lama); if (L.gosok) { await gosokSendiri(L.gosok, () => tulis('')); S.selesaikan(i); G.jalan = false; G.pegang = null; await jeda(.25); continue; }
    if (L.pas && !TANPA_BAR.includes(L.alat)) { if (L.alat) L.gerak(.03); await jeda(.45); if (!await sampaiPas(L, () => tulis(''))) return { berhasil: false }; }
    const mulai = jam; if (L.pas) SUARA.kerja(L, S.kunci, L.lama);
    await sampai(() => { const p = Math.min(1, (jam - mulai) / L.lama); L.gerak(p); G.p = p; berita(`Langkah ${i + 1} dari ${N}`, L.judul, '', (i + p) / N); return p >= 1; });
    if (TANPA_BAR.includes(L.alat)) SUARA.cabut(); S.selesaikan(i); G.jalan = false; G.pegang = null; await jeda(.25);
  }
  USAHA.kuras(USAHA.beban(S)[0] / N); await jeda(1.2); return { berhasil: true, bersih: G.rusak === 0 };
}
// --- menggosok sendiri: mouse cukup digerakkan, di HP geser jari. Tidak bisa gagal; 100% dapat bonus
async function gosokSendiri(g, tulis) {
  const l = g.lap, kata = g.balik ? 'rata' : 'bersih', n = $('gosok'); if (g.awal) { g.awal(0); await animasi(2.0, g.awal); } $('gKata').textContent = g.ajak; $('gLanjut').hidden = true; n.className = ''; n.hidden = false; document.body.classList.add('ringkas'); let lanjut = false, lihat = -1; $('gLanjut').onclick = () => { lanjut = true; };
  G.gosok = { g, x: null, z: null, laju: 0, ax: 0, az: 0 }; const [x0, x1, z0, z1] = l.kotak; S.poseGosok(g, (x0 + x1) / 2, (z0 + z1) / 2);
  const benda3 = x => { const h = new Set(); for (const m of x.meshes) m.traverse(o => { if (o.isMesh) h.add(o); }); return h; }, ini = benda3(l), lain = GS.semua.some(x => x !== l && x.ada.value && !x.tamat && x.kotor > 0 && x.jenis !== 'pasta_baru' && [...benda3(x)].some(o => ini.has(o))), awalG = jam; $('gLain').textContent = lain ? 'Noda jenis lain dibersihkan di langkah berikutnya' : '';
  let sisa = -1, maju = jam;                                                // persen naik hanya dari petak yang benar-benar bersih; 100% hanya kalau tidak ada kotoran tersisa
  await sampai(() => { const p = l.persen >= 1 ? 100 : Math.floor(100 * (1 - (1 - l.persen) ** .6));      /* sisa sedikit pun menahan angkanya: satu bekas sapuan kain = sekitar 92% */
     if (l.kotor !== sisa) { sisa = l.kotor; maju = jam; } if (p !== lihat || sisa < 60) { lihat = p; $('gPersen').textContent = `${p}% ${kata}`; $('gBilah').firstChild.style.width = p + '%'; if (p >= 85) $('gKata').textContent = sisa < 60 ? `Masih ada ${sisa} titik ${g.balik ? 'belum rata' : 'kotor'}` : g.ajak; if (p >= 88 && $('gLanjut').hidden) $('gLanjut').hidden = false; } l.kedip.value += ((jam - awalG < 1.5 && !g.balik && p < 5 ? .65 * Math.sin(Math.PI * (jam - awalG) / 1.5) : jam - maju > 5 && p >= 60 && !g.balik ? .4 + .35 * Math.sin(jam * 5) : 0) - l.kedip.value) * .15; return p >= 100 || lanjut; });      // titik yang tersisa baru disorot kalau pemain 5 detik tidak menemukannya
  const total = l.persen >= 1; G.gosok = null; l.kedip.value = 0; SUARA.gosok(0, g.alat); l.bersihkan();
  if (total) { G.bonus += TARIF.bersih; SUARA.bersih(); n.className = 'penuh'; $('gPersen').textContent = g.balik ? 'Rata sempurna' : 'Bersih total'; $('gKata').textContent = TARIF.bersih ? `Bonus +${rupiah(TARIF.bersih)}` : g.ajak; $('gLanjut').hidden = true; tulis(); const t = []; for (let k = 0; k < 400 && t.length < 22; k++) { const i = Math.random() * l.sah.length | 0; if (l.sah[i]) t.push(S.meja.worldToLocal(l.acuan.localToWorld(new THREE.Vector3(x0 + (i % l.w + .5) / l.w * (x1 - x0), g.y + .02 * l.arah, z0 + ((i / l.w | 0) + .5) / l.h * (z1 - z0))))); } GS.kilauan(t); await jeda(1.1); }
  n.hidden = true; document.body.classList.remove('ringkas');
}
const lipat = a => Math.min(1.35, Math.sqrt(USAHA.sapu(a)));      // alat yang lebih bagus menyapu lebih lebar
const bidang = new THREE.Plane(), sinar = new THREE.Ray();
function arahkan(e) {                                                  // dari titik di layar ke titik di bidang yang digosok
  const q = G.gosok; if (!q || e.target !== renderer.domElement) return; const l = q.g.lap, sentuh = e.pointerType === 'touch', y = e.clientY - (sentuh ? 44 : 0); l.acuan.updateWorldMatrix(true, false);
  sinar.origin.set(e.clientX / innerWidth * 2 - 1, 1 - y / innerHeight * 2, -1).unproject(kamera); sinar.direction.copy(ARAH).negate(); bidang.setFromNormalAndCoplanarPoint(t1.set(0, 1, 0).transformDirection(l.acuan.matrixWorld), t2.set(0, q.g.y, 0).applyMatrix4(l.acuan.matrixWorld)); if (!sinar.intersectPlane(bidang, t3)) return;
  l.acuan.worldToLocal(t3); const [x0, x1, z0, z1] = l.kotak, m = l.r * .6, x = THREE.MathUtils.clamp(t3.x, x0 - m, x1 + m), z = THREE.MathUtils.clamp(t3.z, z0 - m, z1 + m), baru = q.x === null || e.type === 'pointerdown', dx = baru ? 0 : x - q.x, dz = baru ? 0 : z - q.z, d = Math.hypot(dx, dz);
  const angkat = l.garis(baru ? x : q.x, baru ? z : q.z, x, z, l.r * lipat(q.g.alat), (q.g.alat === 'peniup' ? 70 : 105) * G.mudah * USAHA.sapu(q.g.alat), l.basah); q.x = x; q.z = z; q.laju = Math.min(1, q.laju + d / l.r * .5); if (d) { q.ax += (dx / d - q.ax) * .35; q.az += (dz / d - q.az) * .35; }
  if (angkat > 1 && l.jenis === 'debu') debuTerbang(q, x, z, dx, dz, angkat);
}
function debuTerbang(q, x, z, dx, dz, n) { const l = q.g.lap, p = S.meja.worldToLocal(l.acuan.localToWorld(new THREE.Vector3(x, q.g.y + .03 * l.arah, z))), d = Math.hypot(dx, dz) || 1, a = q.g.alat === 'peniup'; GS.terbang(p, dx / d * .8, dz / d * .8, Math.min(a ? 5 : 3, 1 + (n / 14 | 0)), a ? 1.5 : q.g.alat === 'kain' ? .35 : .8, l.warna); }
function majuGosok(dt) {
  const q = G.gosok; if (!q) return; q.laju *= Math.exp(-dt * 7); q.ax *= Math.exp(-dt * 5); q.az *= Math.exp(-dt * 5); SUARA.gosok(q.laju, q.g.alat); if (q.x === null) return; S.poseGosok(q.g, q.x, q.z, q.ax, q.az);
  if (q.g.alat === 'peniup' && (!HP || q.tekan)) { const n = q.g.lap.cap(q.x, q.z, q.g.lap.r * lipat('peniup'), 420 * dt * USAHA.sapu('peniup')); if (n > 1.5) debuTerbang(q, q.x, q.z, Math.sin(jam * 9), .6, n); q.laju = Math.max(q.laju, .35 + .3 * Math.abs(Math.sin(jam * 9))); }
}
for (const n of ['pointerdown', 'pointermove']) addEventListener(n, e => { if (n === 'pointerdown' && G.gosok) G.gosok.tekan = true; arahkan(e); }); for (const n of ['pointerup', 'pointercancel']) addEventListener(n, () => { if (G.gosok) G.gosok.tekan = false; });
// --- ikon alat: tinggal diketuk, kameranya tidak perlu mundur ke alas. Gambarnya potret model alat yang sama
let alatTampil = null, alatUntuk = null; const wadahAlat = $('alat');
function ikonAlat(k) {
  if (k && alatUntuk !== S) { alatUntuk = S; alatTampil = null; const urut = [...new Set(S.LANGKAH.map(l => l.alat).filter(Boolean))]; for (const a in S.alat) if (S.alat[a].o.visible && !urut.includes(a)) urut.push(a); wadahAlat.replaceChildren(...urut.map(a => { const b = document.createElement('button'), g = new Image(); g.src = `assets/al_${a}.webp`; g.alt = ''; b.append(g); b.dataset.k = a; b.setAttribute('aria-label', S.alat[a].nama); b.title = S.alat[a].nama; b.onclick = () => pilihAlat(a, b); return b; })); }
  if (alatTampil === k) return; alatTampil = k; wadahAlat.hidden = !k; for (const b of wadahAlat.children) b.className = b.dataset.k === k ? 'ini' : '';
}
function pilihAlat(a, b) {
  const w = G.tunggu; if (!w || w.jenis !== 'alat') return; if (a === w.k) { SUARA.klik(); G.tunggu = null; pesan = 0; $('petunjuk').textContent = ''; w.ok(); return; }
  SUARA.kurang(); b.classList.remove('salah'); void b.offsetWidth; b.classList.add('salah'); const r = b.getBoundingClientRect(); C0.x = r.left + r.width / 2; C0.y = r.top - 12; beriTahu(`Belum perlu ${S.alat[a].nama.toLowerCase()}. Ambil ${S.alat[w.k].nama.toLowerCase()}`);
}
const klik = mau => new Promise(ok => { G.tunggu = { ...mau, ok }; });
const kotak3 = new THREE.Box3(), diLayar = t => { t4.copy(t).project(kamera); return [(t4.x + 1) / 2 * innerWidth, (1 - t4.y) / 2 * innerHeight]; };
function bingkai(o, lega = 0) { kotak3.setFromObject(o); let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9; for (let i = 0; i < 8; i++) { const [x, y] = diLayar(t2.set(i & 1 ? kotak3.max.x : kotak3.min.x, i & 2 ? kotak3.max.y : kotak3.min.y, i & 4 ? kotak3.max.z : kotak3.min.z)); x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); } const l = HP ? 12 : 6; return { x0: x0 - l, x1: x1 + l, y0: y0 - l, y1: y1 + l, luas: (x1 - x0) * (y1 - y0) }; }
function benda(x, y) {                                                 // benda apa yang ada di bawah kursor
  const d = q => x > q.x0 && x < q.x1 && y > q.y0 && y < q.y1; let hasil = null, luas = 1e12; const coba = (o, isi) => { const q = bingkai(o); if (d(q) && q.luas < luas) { luas = q.luas; hasil = isi; } };
  for (const k in S.alat) if (k !== G.pegang && S.alat[k].o.visible) coba(S.alat[k].o, { jenis: 'alat', k }); for (const k in S.bagian) if (S.bagian[k].visible) coba(S.bagian[k], { jenis: k }); return hasil;
}
const C0 = { x: -99, y: -99 }; let pesan = 0;
const dekatTitik = (w, r) => { const [x, y] = diLayar(diBarang(w.t)); return Math.hypot(C0.x - x, C0.y - y) < r; };
function beriTahu(t) { $('petunjuk').textContent = t; Object.assign($('petunjuk').style, { left: THREE.MathUtils.clamp(C0.x, 150, innerWidth - 150) + 'px', top: Math.max(C0.y, 76) + 'px' }); pesan = performance.now() + 1700; }
function cocok(b) { const w = G.tunggu; if (!b || !w) return false; if (w.jenis === 'alat') return b.jenis === 'alat' && b.k === w.k; return b.jenis === w.jenis || ((S.besar || S.longgar) && w.jenis === 'hp' && b.jenis !== 'alat') || (w.jenis === 'hp' && (b.jenis === 'lama' || b.jenis === 'baru')); }
renderer.domElement.addEventListener('pointerdown', e => {
  C0.x = e.clientX; C0.y = e.clientY; if (G.state !== 'manual' || !G.tunggu) return; const w = G.tunggu; if (w.jenis === 'titik') { if (dekatTitik(w, e.pointerType === 'touch' ? 56 : 40)) { SUARA.klik(); G.tunggu = null; $('petunjuk').textContent = ''; pesan = 0; w.ok(); } else beriTahu('Klik yang dilingkari'); return; } let b = benda(C0.x, C0.y); if (HP && !cocok(b)) { const o = w.jenis === 'alat' ? S.alat[w.k].o : w.jenis === 'hp' ? S.hp : S.bagian[w.jenis], q = bingkai(o, 1); if (C0.x > q.x0 && C0.x < q.x1 && C0.y > q.y0 && C0.y < q.y1) b = w; }      // layar sentuh: yang diminta didahulukan
  if (cocok(b)) { SUARA.klik(); G.tunggu = null; $('petunjuk').textContent = ''; pesan = 0; w.ok(); return; }
  if (!b) return; const L = LK(); beriTahu(b.jenis === 'alat' ? (w.jenis === 'alat' ? `Belum perlu ${S.alat[b.k].nama.toLowerCase()}. Ambil ${S.alat[w.k].nama.toLowerCase()}` : L.sasaran) : w.jenis === 'alat' ? `Ambil ${S.alat[w.k].nama.toLowerCase()} dulu` : L.sasaran);      // salah klik: hanya diberi tahu
});
renderer.domElement.addEventListener('click', e => { if (['kasir', 'santai', 'auto', 'jalan', 'meja'].includes(G.state)) { const p = diLayar(KOPI.pusat.clone()); if (Math.hypot(e.clientX - p[0], e.clientY - p[1]) < 30) { SUARA.klik(); USAHA.mintaKopi(); } const q = diLayar(t3.set(-2.155, 1.24, -1.628)); if (Math.hypot(e.clientX - q[0], e.clientY - q[1]) < 30 && adegan.hias.isi.akuarium.visible) USAHA.makanIkan() && adegan.hias.pakan(); } });      // mesin kopi dan akuarium juga bisa diklik
addEventListener('pointerdown', () => { if (G.bar) G.bar.hentikan(); });         // saat bar tampil, ketuk di mana saja
addEventListener('pointermove', e => { C0.x = e.clientX; C0.y = e.clientY; });

// ============ PENUNJUK: lingkaran berdenyut di bawah benda yang harus diklik ============
const cincin = new THREE.Mesh(new THREE.RingGeometry(.88, 1, 48), new THREE.MeshBasicMaterial({ color: 0xff7a1a, transparent: true, depthTest: false })); cincin.rotation.x = -Math.PI / 2; cincin.renderOrder = 5; cincin.visible = false; scene.add(cincin);
function penunjuk() {
  const w = G.state === 'manual' && G.tunggu, L = LK(), alat = !!w && w.jenis === 'alat'; ikonAlat(alat ? w.k : ''); cincin.visible = !!w && !alat; $('panah').hidden = !w || alat; if (performance.now() > pesan) { const b = w && !HP && w.jenis !== 'titik' && benda(C0.x, C0.y); $('petunjuk').textContent = b && b.jenis === 'alat' ? S.alat[b.k].nama : ''; if (b && b.jenis === 'alat') Object.assign($('petunjuk').style, { left: C0.x + 'px', top: Math.max(C0.y, 76) + 'px' }); renderer.domElement.style.cursor = (w && w.jenis === 'titik' ? dekatTitik(w, 40) : cocok(b)) ? 'pointer' : ''; } if (!w) return;
  let p, r; if (w.jenis === 'alat') { const o = S.alat[w.k].o; kotak3.setFromObject(o); p = kotak3.getCenter(v()); r = .026; } else if (w.jenis === 'titik') { p = diBarang(w.t); r = (kamera.top - kamera.bottom) * .034; } else { p = dunia(L.titik.x + (L.di === 'baru' && !S.besar ? 0 : S.HPX.x), L.titik.y + .03, L.titik.z + (L.di === 'baru' && !S.besar ? 0 : S.HPX.z)); r = S.besar ? .018 : .013; }
  const d = 1 + Math.sin(performance.now() / 200) * .13; cincin.position.copy(p); cincin.scale.setScalar(r * d); const [x, y] = diLayar(p.setZ(p.z - r * 1.1)); Object.assign($('panah').style, { left: x + 'px', top: y - 4 + Math.sin(performance.now() / 180) * 4 + 'px' });
}

// ============ KAMERA ============  az, el dalam derajat; tinggi = meter yang muat di layar
const TOKO = [.1, 1.15, -.65, 5.4, -45, ISO, 1.1];       // satu pandangan untuk seluruh toko; hanya servis sendiri yang mendekat ke meja
const SUDUT = { get beres() { return innerWidth < innerHeight ? [.75, .55, .0, 6.3, -45, ISO, 1.1] : [.75, 1.0, .0, 5.7, -45, ISO, 1.1]; }, set beres(x) { Object.defineProperty(this, 'beres', { value: x, writable: true, configurable: true }); }, menu: [0, 1.5, 0, 7.9, -45, ISO, 1.28], luar: [.5, 1.35, 1.0, 6.4, -45, ISO, 1.05], kasir: TOKO, santai: TOKO, jalan: TOKO, meja: TOKO, auto: TOKO, kopi: [-1.75, 1.15, -1.15, 3.3, -45, ISO, 1.28], manual: [.62, .90, -2.028, .40, 0, 66, 1.28], dekat: [.60, .90, -2.018, .25, 0, 62, 1.28] };
const tuju = v(); let bayang = '', adeganLalu = '', lamaPetunjuk = 0;
const PANDANG = buatPandang(THREE, renderer.domElement, K, () => G.state !== 'manual' && G.state !== 'menu', TOKO), putarKe = (a, b) => ((b - a + 540) % 360 + 360) % 360 - 180;      // putarKe = selisih sudut terpendek
$('caraLihat').textContent = HP ? 'Geser untuk melihat sekitar, cubit untuk zoom' : 'Klik dan geser untuk melihat sekitar, roda mouse untuk zoom'; $('pulihkan').onclick = () => PANDANG.pulih(); $('dindingAtap').onclick = () => { KIOS.tampil = !KIOS.tampil; };
function gerakKamera(dt) {
  const ini = LK(), n = G.state === 'manual' && ini && (S.besar || !ini.di) && (G.jalan || !ini.lihat) ? 'dekat' : G.state,      // tetap dekat selama memilih alat; menjauh hanya kalau bendanya ada di baki
    a = SUDUT[KIOS.tampil && /^(kasir|santai|jalan|meja|auto)$/.test(n) ? 'luar' : n], k = 1 - Math.exp(-dt * (n === 'dekat' ? 3.2 : 2.8)); const L = n === 'dekat' ? ini.dekat : n === 'manual' && ini && ini.lihat, bawah = !$('bar').hidden || !$('gosok').hidden; tuju.set(a[0], a[1], a[2]); if (L) tuju.set(ALAS.x + (L[0] + S.HPX.x) * .1, L[3] ? .9 + L[3] * .1 : .905, ALAS.z + (L[1] + S.HPX.z) * .1); let tg = L ? L[2] : a[3]; if (G.satu && n === 'dekat' && innerWidth > innerHeight) { tg *= 1.2; tuju.addScaledVector(t1.set(0, 1, 0).applyQuaternion(kamera.quaternion), tg * (innerHeight < 480 ? .15 : .085)); if (innerHeight < 480) tuju.addScaledVector(t1.set(1, 0, 0).applyQuaternion(kamera.quaternion), -tg * .12); } else if (G.satu && n === 'dekat' && !S.besar) tg *= .74; if (bawah) { const l = innerWidth > innerHeight; if (l) tg *= 1.18; const naik = l ? .13 : .06; tuju.addScaledVector(t1.set(0, 1, 0).applyQuaternion(kamera.quaternion), -tg * naik * (l ? 1 : 1.6)); if (l) tuju.addScaledVector(t1.set(1, 0, 0).applyQuaternion(kamera.quaternion), -tg * .15); }          // layar lebar: HP digeser ke atas supaya tidak tertutup bar
  if (G.state !== adeganLalu) { adeganLalu = G.state; $('lihat').hidden = G.state === 'manual' || G.state === 'menu'; }
  const P = PANDANG.aktif && G.state !== 'manual' ? PANDANG : null, kp = P ? 1 - Math.exp(-dt * 11) : k; if (P) { tuju.copy(P.f); tg = P.t; } if ($('pulihkan').hidden === !!P) $('pulihkan').hidden = !P; if (!$('caraLihat').hidden && (PANDANG.dipakai || G.state === 'manual' || (lamaPetunjuk += G.state === 'menu' ? 0 : dt) > 12)) $('caraLihat').hidden = true;
  K.fokus.lerp(tuju, kp); K.tinggi *= Math.pow(tg / K.tinggi, kp); scene.environmentIntensity += ((G.state === 'manual' ? .20 : .46) * lampuToko.sekitar - scene.environmentIntensity) * k; K.az += putarKe(K.az, P ? P.az : a[4]) * kp; K.el += ((P ? P.el : ini && ini.el && (n === 'dekat' || (n === 'manual' && S.besar)) ? (n === 'dekat' ? ini.el : 58) : a[5]) - K.el) * kp; K.lebar += ((P ? 1.1 : a[6]) - K.lebar) * kp; aturKamera();
  if (adegan.dinding.perbarui(Math.sin(K.az * D), Math.cos(K.az * D), dt)) renderer.shadowMap.needsUpdate = true;
  for (const o of adegan.halangan) o.visible = (o.name === 'Magnifier_Lamp' && G.state === 'auto') || !(G.state === 'manual' || (G.state !== 'kasir' && (G.gagal || S.besar)));
  const m = G.state === 'manual' ? 'kecil' : (['auto', 'meja'].includes(G.state) && K.tinggi < (bayang === 'sedang' ? 2 : 1.7) && Math.hypot(K.fokus.x - .62, K.fokus.z + 2) < .9) ? 'sedang' : 'besar'; if (m !== bayang) { bayang = m; const c = matahari.shadow.camera, r = { kecil: .36, sedang: 1.3, besar: 5.2 }[m]; Object.assign(c, { left: -r, right: r, top: r, bottom: -r }); c.updateProjectionMatrix(); const t = m === 'besar' ? [0, .6, 0] : [.62, m === 'kecil' ? .92 : 1.1, -2]; matahari.target.position.set(...t); matahari.position.set(t[0] - 5.5, t[1] + 7.4, t[2] + 3.2); matahari.shadow.normalBias = { kecil: .0009, sedang: .006, besar: .02 }[m]; matahari.shadow.bias = m === 'kecil' ? -.00006 : -.0004; matahari.target.updateMatrixWorld(); matahari.userData.dasar = m === 'kecil' ? 1.35 : 1.75; renderer.shadowMap.needsUpdate = true; }
}

// ============ FOTO SEBELUM DAN SESUDAH: barang di meja servis dipotret dari atas ============
function foto() {
  try {
    const T = adegan.teknisi, f = K.fokus.clone(), k = { ...K }, lihat = [[T.g, false], [cincin, false], ...adegan.halangan.map(o => [o, false])].map(([o, v]) => { const x = [o, o.visible]; o.visible = v; return x; }), e = scene.environmentIntensity, w = matahari.color.clone(), n = matahari.intensity, ex = renderer.toneMappingExposure, layar = S.kunci === 'layar', h = layar ? .52 : S.besar ? .40 : .205;
    Object.assign(K, { tinggi: h * 1.45, az: 0, el: 66, lebar: 1.28 }); K.fokus.set(ALAS.x + S.HPX.x * .1, .905, ALAS.z + S.HPX.z * .1 - (layar ? .07 : 0)); aturKamera(); const c = matahari.shadow.camera; Object.assign(c, { left: -.36, right: .36, top: .36, bottom: -.36 }); c.updateProjectionMatrix(); matahari.target.position.set(.62, .92, -2); matahari.position.set(-4.88, 8.32, 1.2); matahari.target.updateMatrixWorld(); matahari.shadow.normalBias = .0009; matahari.shadow.bias = -.00006; matahari.color.set(0xfff0dc); matahari.intensity = 1.35; scene.environmentIntensity = .22; renderer.toneMappingExposure = .92;
    renderer.shadowMap.needsUpdate = true; lukis(); const g = document.createElement('canvas'), d = renderer.domElement, s = d.height / (kamera.top - kamera.bottom), a = h * 16 / 9 * s, b = h * s; g.width = 640; g.height = 360; g.getContext('2d').drawImage(d, (d.width - a) / 2, (d.height - b) / 2, a, b, 0, 0, 640, 360);
    for (const [o, v] of lihat) o.visible = v; const { fokus, ...sisa } = k; Object.assign(K, sisa); K.fokus.copy(f); aturKamera(); scene.environmentIntensity = e; matahari.color.copy(w); matahari.intensity = n; renderer.toneMappingExposure = ex; bayang = ''; gerakKamera(.0001); lukis(); return g;
  } catch (x) { console.error(x); return null; }                          // tanpa foto pun servisnya tetap jalan
}

// ============ LAMPU KERJA: menyala selama servis auto ============
const sorotan = new THREE.SpotLight(0xfff0d2, 0, 1.6, .80, .9, 1.6); sorotan.position.set(.71, 1.285, -2.14); sorotan.target.position.set(.60, .90, -2.0); scene.add(sorotan, sorotan.target); let terang = 0, bohlam = null, cahaya = null, lensa = null;
function lampuKerja(dt) {
  if (!bohlam) { adegan.halangan[0].traverse(o => { if (o.isMesh && o.material.name === 'M_EmissiveWarm') { o.material = bohlam = o.material.clone(); } }); if (!bohlam) return; const g = new THREE.ConeGeometry(.27, .38, 40, 1, true), w = new Float32Array(g.attributes.position.count * 3); for (let i = 0; i < g.attributes.position.count; i++) w.fill(g.attributes.uv.getY(i) ** 1.6, i * 3, i * 3 + 3); g.setAttribute('color', new THREE.BufferAttribute(w, 3)); cahaya = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: 0xffe2b0, vertexColors: true, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide })); cahaya.position.set(.68, 1.10, -2.09); cahaya.renderOrder = 7; lensa = new THREE.Mesh(new THREE.CircleGeometry(.056, 40), new THREE.MeshBasicMaterial({ transparent: true, toneMapped: false })); lensa.rotation.x = -Math.PI / 2; lensa.position.set(.71, 1.318, -2.139); scene.add(cahaya, lensa); }
  const nyala = G.state === 'auto'; terang += ((nyala ? 1 : 0) - terang) * (1 - Math.exp(-dt * (nyala ? 5 : 9))); if (!nyala && terang < .01) terang = 0; const kedip = nyala && terang < .7 && Math.sin(jam * 70) > .2 ? .35 : 1, q = terang * kedip;      // berkedip sebentar saat dinyalakan
  sorotan.intensity = q * 1.15; lensa.visible = q > .02; lensa.material.color.setRGB(1, .90, .70).multiplyScalar(.35 + q * .9); lensa.material.opacity = q * .92; bohlam.emissiveIntensity = .12 + q * 5; cahaya.visible = q > .02; cahaya.material.opacity = q * .045;
}

// ============ PUTARAN UTAMA ============
let lalu = performance.now(), jml = 0, tot = 0;
function majukan(dt) {
  jam += dt; if (G.bar) G.bar.maju(); GS.perbarui(dt); majuGosok(dt); if (S.tiap) S.tiap(dt); for (let i = 0; i < antrean.length; i++) if (antrean[i].syarat()) { antrean[i].ok(); antrean.splice(i--, 1); }
  if (G.state === 'auto') alatAuto(dt); if (G.sisipan && G.sisipan.hidup) G.sisipan.hidup(jam - G.sisipan.mulai); TEMUAN.tiap(dt); S.perbarui(dt, LK() && (G.jalan || G.state === 'auto') ? LK().alat || LK().pakai : null, G.state === 'auto'); if (G.state === 'auto') tanganKerja(); lampuKerja(dt); USAHA.tiap(dt, lampuToko); RUPA.tiap(lampuToko); if (G.state !== 'menu') SUARA.suasana(USAHA.D.jam, THREE.MathUtils.clamp((-K.fokus.z - 1.2) / 5, 0, 1), G.state === 'manual'); KOPI.tiap(dt, jam); if (G.state !== 'menu') lelahKah(dt); TUNGGU.perbarui(dt); aturPandangan(); { const l = adegan.lingkungan; if ((l.wadah.visible = K.tinggi > .9)) l.perbarui(dt, adegan.pelanggan); CUACA.atur(USAHA.D, dt); KHUSUS3D.tiap(dt); if (G.state !== 'menu') { const n = renderer.shadowMap.needsUpdate; kamera.userData.fokus = K.fokus; JALANAN.perbarui(dt, l.wadah.visible, kamera); renderer.shadowMap.needsUpdate = n; for (const p of adegan.pelanggan) { const d = p.g.visible && p.z < 2.45; if (d !== !!p.didalam) { p.didalam = d; SUARA.bel(); } } } }
  if (G.state !== 'menu') for (const a of [...antre]) { if (a.C.didalam) a.masuk = true; if (!a.masuk || a === G.pilih || a.maju) continue; a.t = (a.t || 0) + dt; if (a.t > USAHA.BATAS_ANTRE && a.C.nanti && a.C.nanti.t && a.C.dd >= 1) { antre.splice(antre.indexOf(a), 1); kesal(a); } }      // waktu tunggunya mulai dihitung begitu ia masuk toko
  CERITA.tiap(dt); if (G.state === 'menu' && adegan.teknisi.g.visible) { adegan.teknisi.gerak(dt); renderer.shadowMap.needsUpdate = true; } if (G.state !== 'menu') { adegan.teknisi.gerak(dt); for (const p of adegan.pelanggan) if (p.g.visible) p.gerak(dt); } if (G.state === 'manual' || G.state === 'auto') renderer.shadowMap.needsUpdate = true; gerakKamera(dt); KIOS.atur(dt, /^(kasir|santai|jalan|meja|auto)$/.test(G.state)); if (G.state !== 'menu' || KIOS.terbuka) (KEJADIAN = KEJADIAN || buatKejadian(THREE, { scene, SUARA, KIOS, dinding: adegan.dinding, orang: () => [adegan.teknisi, ...adegan.pelanggan, JALANAN.kurir && JALANAN.kurir.o] })).tiap(dt, G, K.fokus); BERES.tiap(); tanyaKursi(dt); if (G.state !== 'menu') penunjuk();
}
// jangkauan bayangan sudut mengikuti pembesaran: puluhan cm untuk ruangan, beberapa mm untuk isi HP
const lukis = () => efek.gambar(scene, kamera, Math.min(.34, (kamera.top - kamera.bottom) * .075), 2.7);
function frame(now) {
  requestAnimationFrame(frame); const dt = Math.min(Math.max((now - lalu) / 1000, .001), .05); tot += now - lalu; lalu = now;
  if (++jml === 90) { const fps = 90000 / tot; if (fps < 40 && kerapatan > RAPAT && !document.hidden) { kerapatan = Math.max(RAPAT, kerapatan - .25); ukur(); } jml = tot = 0; }
  if (!G.jeda) for (let i = 0; i < G.cepat; i++) majukan(dt); lukis();
}
async function gantiPemain(jk, baju = 'seragam') {                         // memasang baju: seragam teknisi, atau kemeja dan tas saat baru datang dari kota
  const n = baju === 'kota' ? 'kota_' + jk : jk === 'p' ? 'teknisi_p' : 'teknisi'; if (adegan.baju === n || (!adegan.baju && n === 'teknisi')) return adegan.teknisi; adegan.baju = n; const lama = adegan.teknisi, baru = new Orang(await muatGLB(n), { langkah: jk === 'p' ? .88 : .9 }); adegan.teknisi = baru; baru.taruh(6.4, 4.95, -Math.PI / 2); baru.g.visible = false; baru.gerak(.02); lama.buang(); return baru;
}
siapkan().then(() => {
  if (USAHA.D.pemain && USAHA.D.pemain.jk === 'p') adegan.baju = 'teknisi_p'; const T = adegan.teknisi; T.taruh(6.4, 4.95, -Math.PI / 2); T.g.visible = false; T.gerak(.02); renderer.shadowMap.needsUpdate = true; $('isi').textContent = USAHA.D.pemain ? `Selamat datang lagi, ${USAHA.D.pemain.nama}. Warga kampung sudah menunggu.` : 'Kamu pulang kampung untuk liburan. Ternyata toko servis peninggalan keluarga sedang menunggu orang yang mau mengurusnya.'; $('mulai').disabled = false; USAHA.mulai(adegan.hias); if (USAHA.D.pemain && USAHA.D.tahap === 'buka') KIOS.papanBuka(T); requestAnimationFrame(frame);
  $('mulai').onclick = () => { SUARA.mulai(); $('layar').hidden = true; JALANAN.mulai().catch(console.error); USAHA.layananKurir(); CERITA.awal(gantiPemain).then(alur).catch(e => { console.error(e); berita('', 'Ada kesalahan', e.message); }); };
}).catch(e => { console.error(e); $('isi').textContent = 'Gagal memuat: ' + e.message; });
{ const b = $('suara'), t = () => { UI.suara(SUARA.bisu); b.setAttribute('aria-pressed', !SUARA.bisu); }; t(); b.onclick = () => { SUARA.ganti(); t(); }; }
// tombol jeda: satu-satunya yang menghentikan waktu. Tombol P atau Esc juga bisa
{ const p = $('jeda'), atur = x => { if (G.state === 'menu') return; G.jeda = x; p.hidden = !x; SUARA.jeda(x); if (x) $('jLanjut').focus({ preventScroll: true }); }; UI.tombol($('jLanjut'), 'lanjut', 'hijau'); UI.tombol($('jMenu'), 'toko', 'krem'); $('tJeda').onclick = () => atur(true); $('jLanjut').onclick = () => atur(false); $('jMenu').onclick = () => { USAHA.simpan(); location.reload(); }; addEventListener('keydown', e => { if (e.key.toLowerCase() === 'p' || (e.key === 'Escape' && G.jeda)) atur(!G.jeda); }); }
window.GAME = { KASIR, tolakAntre, get KEJADIAN() { return KEJADIAN; }, get TEMUAN() { return TEMUAN; }, LANSIA, pilihAlat, pilihan, matikanDulu, servisSendiri, gantiPemain, get jam() { return jam; }, get KIOS() { return KIOS; }, berita, SUARA, aturKamera, lampuToko, matahari, sampai, jeda, animasi, get KOPI() { return KOPI; }, ngopi, foto, ucapanDari: SAPA,  PANDANG, dekap, barangBawaan, antre, ANTRE, get TUNGGU() { return TUNGGU; }, servisAuto, KERJA, ARAH, kasusKe, tarifKasus, ucapan, efek, lukis, gantiKerja, majukan, scene, get GS() { return GS; },  Orang, TG, ORANG, muatGLB, giliran, G, K, adegan: Object.assign(adegan, { kam: kamera }), renderer, diLayar, bingkai, SUDUT, get S() { return S; }, cincin };          // untuk mengintip dari Console (F12). GAME.G.cepat = 5 mempercepat waktu saat mencoba
