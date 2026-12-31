'use strict';
// ============ CERITA: keahlian, kalender, utang toko, isi nama, prolog bersama Pak Kades, dan akhir cerita ============
// Datanya disimpan bersama simpanan toko di USAHA.D: pemain, prolog, skill, kursus, utang, cicil, tolak, akhir.
window.KALENDER = {
  LAMA: 30, MUSIM: ['Kemarau', 'Tahun ajaran baru', 'Musim hujan', 'Hari raya'], BATAS: 360,
  ke: h => (h - 1) / 30 | 0,                                                // musim keberapa sejak awal, mulai dari 0
  musim(h) { return this.ke(h) % 4; }, tahun(h) { return (this.ke(h) / 4 | 0) + 1; }, tgl: h => (h - 1) % 30 + 1,
  tulis(h) { return `Hari ${this.tgl(h)}, ${this.MUSIM[this.musim(h)]}`; }, lengkap(h) { return `${this.tulis(h)}, tahun ${this.tahun(h)}`; } };

window.SKILL = (() => {
  const D = () => USAHA.D, TANGGA = [0, 8, 22, 50, 95];                     // pengalaman untuk level 1 sampai 5
  // [nama, ikon, warna, harga kursus pembuka, keterangan]
  const BIDANG = { hp: ['Servis HP', 'ponsel', '#e7b7a0', 0, 'Semua servis HP'], laptop: ['Servis laptop', 'sLaptop', '#b9d3e8', 0, 'Membersihkan dan ganti layar'], rumah: ['Rumah tangga', 'sKipas', '#bfe0c2', 1500000, 'Kipas angin'], radio: ['Elektronik', 'sRadio', '#f2d08a', 3000000, 'Radio, konsol, dan printer'], besar: ['Alat besar', 'sAir', '#cfc4e6', null, 'Kulkas, AC, dan mesin cuci'] };
  const SYARAT = { port: ['hp', 1], hp: ['hp', 1], baterai: ['hp', 1], tombolKeras: ['hp', 1], tombolLayar: ['hp', 1], air: ['hp', 2], laptop: ['laptop', 1], layar: ['laptop', 2], kipasDebu: ['rumah', 1], kipasMacet: ['rumah', 2], radioKresek: ['radio', 1], radioMati: ['radio', 2], konsol: ['radio', 2], printerMacet: ['radio', 2], printerBuram: ['radio', 3] };
  const LEVEL = ['', 'Servis ringan', 'Ganti komponen', 'Servis berat, auto terbuka, obeng berputar lebih cepat', 'Hijau lebih lebar, auto lebih cepat', 'Ahli: bayaran naik 15%'];
  const xp = b => D().skill[b] ?? -1, lv = b => { const x = xp(b); return x < 0 ? 0 : TANGGA.filter(t => x >= t).length; }, dari = k => lv(SYARAT[k][0]), bisa = k => dari(k) >= SYARAT[k][1];
  function tambah(k, n) {                                                   // n = 3 untuk servis sendiri, 1 untuk auto
    const b = SYARAT[k][0], a = lv(b); if (!a) return; D().skill[b] += n; const c = lv(b); if (c > a) { GAME.SUARA.token(); USAHA.kabar(USAHA.ikonK('bintang'), `${BIDANG[b][0]} naik ke level ${c}`, LEVEL[c] + '.'); }
  }
  const syarat = k => { const [b, n] = SYARAT[k]; return lv(b) ? `Perlu ${BIDANG[b][0]} level ${n}` : `Perlu belajar ${BIDANG[b][0]} dulu`; };
  const belajar = b => D().kursus.some(x => x.b === b);
  function daftar(b) { const h = BIDANG[b][3]; if (!h || lv(b) || belajar(b) || GAME.G.uang < h) return false; GAME.G.uang -= h; D().cat.keluar += h; USAHA.kas('kursus', -h); D().kursus.push({ b, hari: D().hari }); USAHA.simpan(); return true; }
  function lulus() { const l = D().kursus.filter(x => x.hari < D().hari); if (!l.length) return; D().kursus = D().kursus.filter(x => !l.includes(x)); for (const x of l) { D().skill[x.b] = Math.max(0, xp(x.b)); USAHA.kabar(USAHA.ikonK('ok'), `Kursus ${BIDANG[x.b][0]} selesai`, `${BIDANG[x.b][4]} sekarang bisa diterima.`); } }
  return { BIDANG, SYARAT, LEVEL, TANGGA, xp, lv, dari, bisa, auto: k => dari(k) >= 3, tambah, syarat, belajar, daftar, lulus };
})();

window.CERITA = (() => {
  const $ = id => document.getElementById(id), D = () => USAHA.D, UTANG = 60000000, CICIL = 5000000, DENDA = 250000, rp = n => 'Rp' + Math.round(n).toString().replace(/\B(?=(\d{3})+$)/g, '.');
  const nama = () => (D().pemain && D().pemain.nama) || 'Nak', pr = () => D().pemain && D().pemain.jk === 'p';
  // orang memanggil pemain perempuan "Mbak". Nama warga yang diawali Bang atau Mang tidak ikut diganti
  const sapaan = t => !pr() || typeof t !== 'string' ? t : t.replace(/\bMas\b/g, 'Mbak').replace(/\bBang\b(?! (Jaka|Udin|Rudi))/g, 'Mbak').replace(/\bKang\b/g, 'Teh').replace(/\bBro\b/g, 'Sis');

  // ------------------------------------------------------------ KOTAK PERCAKAPAN
  const kotak = document.createElement('div'); kotak.id = 'dialog'; kotak.hidden = true; kotak.setAttribute('role', 'dialog'); kotak.setAttribute('aria-live', 'polite'); kotak.innerHTML = '<div class="pt"><img alt=""><div class="wg" hidden></div></div><section><b></b><p></p><div class="pl3"></div><i class="lj" aria-hidden="true"></i></section><button class="lw">Lewati</button>'; document.body.append(kotak);
  const gbr = kotak.querySelector('img'), mk = kotak.querySelector('.wg'), nm = kotak.querySelector('section b'), tx = kotak.querySelector('p'), pl = kotak.querySelector('.pl3'), lw = kotak.querySelector('.lw'); let lompat = false, maju = null, giliran = null;
  const potret = s => `assets/potret_${s}.webp`, isi = t => sapaan(t.replaceAll('{nama}', nama()));
  function kata(siapa, teks, ...pilih) {                                     // menghasilkan nomor pilihan, atau 0 setelah diketuk
    const o = typeof siapa === 'number', k = siapa === 'k', s = k ? 'k' : siapa; giliran = siapa; kotak.className = o ? 'kades warga' : k ? 'kades' : 'pemain'; gbr.hidden = o; mk.hidden = !o; if (o) mk.innerHTML = USAHA.muka(siapa, 150); else gbr.src = potret(s); nm.textContent = o ? GAME.ORANG[siapa].nama : k ? 'Pak Kades' : nama(); pl.replaceChildren(); kotak.hidden = false; const t = isi(teks), A = document.createElement('span'), B = document.createElement('span'); B.className = 'nanti'; B.setAttribute('aria-hidden', 'true'); tx.replaceChildren(A, B); const tampil = n => { A.textContent = t.slice(0, n); B.textContent = t.slice(n); }; tampil(0);      // seluruh kalimat sudah menempati barisnya sejak awal, hurufnya tinggal dimunculkan
    return new Promise(ok => {
      let n = 0, mati = false; const tulis = () => { if (mati) return; n = Math.min(t.length, n + 1); tampil(n); if (n < t.length) setTimeout(tulis, /[.,?!]/.test(t[n - 1]) ? 110 : 22); else penuh(); }, selesai = i => { mati = true; maju = null; kotak.classList.remove('siap'); ok(i); };
      const penuh = () => { if (kotak.classList.contains('siap')) return; n = t.length; tampil(n); kotak.classList.add('siap'); pilih.forEach((q, i) => { const b = document.createElement('button'); b.textContent = q; pl.append(b); UI.tombol(b, i ? 'lanjut' : 'ok', i ? 'biru' : ''); b.onclick = e => { e.stopPropagation(); GAME.SUARA.klik(); selesai(i); }; }); if (pilih.length) pl.firstChild.focus({ preventScroll: true }); };
      kotak.classList.remove('siap'); maju = () => { if (n < t.length) { mati = true; penuh(); } else if (!pilih.length) { GAME.SUARA.klik(); selesai(0); } }; if (lompat && !pilih.length) return selesai(0); if (lompat) { mati = true; penuh(); return; } tulis();
    });
  }
  kotak.onclick = e => { if (e.target.closest('button')) return; if (maju) maju(); }; addEventListener('keydown', e => { if (!kotak.hidden && maju && (e.key === 'Enter' || e.key === ' ') && !e.target.closest('button,input')) { e.preventDefault(); maju(); } });
  lw.onclick = () => { lompat = true; if (maju) { maju(); if (maju) maju(); } };
  const tutup = () => { kotak.hidden = true; giliran = null; lompat = false; };
  // percakapan di tengah permainan: waktu berhenti selama kotaknya terbuka
  async function obrolan(l) { const G = GAME.G, j = G.jeda; G.jeda = true; lw.hidden = true; for (const [s, t, ...p] of l) await kata(s === 'k' || typeof s === 'number' ? s : D().pemain.jk === 'p' ? 'p' : 'l', t, ...p); tutup(); G.jeda = j; }

  // ------------------------------------------------------------ PILIH KARAKTER DAN NAMA
  function buatPemain() {
    const w = document.createElement('div'); w.id = 'buat'; w.innerHTML = `<form><h2>Siapa kamu?</h2><div class="kr2" role="radiogroup" aria-label="Pilih karakter"><button type="button" role="radio" data-j="l" aria-checked="true"><img src="${potret('lk')}" alt=""><span>Laki-laki</span></button><button type="button" role="radio" data-j="p" aria-checked="false"><img src="${potret('pk')}" alt=""><span>Perempuan</span></button></div><label for="nmPemain">Nama</label><input id="nmPemain" maxlength="14" autocomplete="off" autocapitalize="words" spellcheck="false" placeholder="Tulis namamu"><button class="ok3">Mulai cerita</button></form>`; document.body.append(w);
    const b = w.querySelectorAll('.kr2 button'), n = w.querySelector('input'), ok3 = w.querySelector('.ok3'); let jk = 'l'; UI.tombol(ok3, 'ok', ''); ok3.classList.add('ok3'); const cek = () => { ok3.disabled = !n.value.trim(); }; cek(); n.oninput = cek; n.onkeydown = e => e.stopPropagation();
    for (const x of b) x.onclick = () => { jk = x.dataset.j; for (const y of b) y.setAttribute('aria-checked', y === x); GAME.SUARA.klik(); };
    return new Promise(ok => { w.firstChild.onsubmit = e => { e.preventDefault(); const t = n.value.trim().replace(/\s+/g, ' ').slice(0, 14); if (!t) return; n.blur(); GAME.SUARA.klik(); D().pemain = { nama: t[0].toUpperCase() + t.slice(1), jk }; USAHA.simpan(); w.remove(); ok(jk); }; });
  }

  // ------------------------------------------------------------ NAMA TOKO
  function buatNama() {
    const w = document.createElement('div'); w.id = 'buat'; w.innerHTML = '<form><h2>Nama tokomu</h2><div class="cth"><span></span></div><label for="nmToko">Tulis namanya</label><input id="nmToko" maxlength="18" autocomplete="off" autocapitalize="words" spellcheck="false"><p class="kcl">Paling panjang 18 huruf. Nama ini dipakai di papan nama yang kamu beli, dan bisa diganti lewat handphone.</p><button class="ok3">Pakai nama ini</button></form>'; document.body.append(w);
    const n = w.querySelector('input'), ok3 = w.querySelector('.ok3'), c = w.querySelector('.cth span'); UI.tombol(ok3, 'ok', ''); ok3.classList.add('ok3'); n.value = D().namaToko; const cek = () => { ok3.disabled = !n.value.trim(); c.textContent = n.value.trim() || 'Nama toko'; }; cek(); n.oninput = cek; n.onkeydown = e => e.stopPropagation(); setTimeout(() => { n.focus({ preventScroll: true }); n.select(); }, 60);
    return new Promise(ok => { w.firstChild.onsubmit = e => { e.preventDefault(); if (!USAHA.gantiNama(n.value)) return; n.blur(); GAME.SUARA.klik(); w.remove(); ok(); }; });
  }

  // ------------------------------------------------------------ PROLOG
  let tokoh = [], langit = null; const gelap = (a, b = '') => { const g = $('gelap'); if (a === null) { g.className = ''; return; } g.firstChild.textContent = a; g.lastChild.textContent = b; g.className = 'gelap'; };
  async function prolog(gantiModel) {
    const { jeda, sampai, adegan, G, SUDUT, KIOS, muatGLB, Orang } = GAME, V = adegan.teknisi.b.Kepala.position, jk = D().pemain.jk, akuS = jk + 'k'; G.tutup = true; G.state = 'prolog'; adegan.teknisi.g.visible = false; gelap('Libur panjang telah tiba', `${nama()} pulang ke Kampung Kali Bening`);
    const [mk, mp] = await Promise.all([muatGLB('kades'), muatGLB(jk === 'p' ? 'kota_p' : 'kota_l'), jeda(2.6)]), K = new Orang(mk, { langkah: .8, laju: 1.3 }), P = new Orang(mp, { langkah: .92 }); tokoh = [K, P]; const PI = Math.PI; K.taruh(1.05, 3.30, PI / 2); P.taruh(7.2, 4.95, -PI / 2); for (const o of tokoh) { o.g.visible = true; o.gerak(.02); }
    const lihat = (a, b) => { a.tatap = b ? b.b.Kepala.getWorldPosition(V.clone()).setY(1.55) : null; }; gelap(null); lw.hidden = false; lompat = false; const jalan = P.ke(-.28, 3.34, PI / 2, [], [[2.4, 4.72], [.6, 4.30]]); await jeda(.6); K.langkah(1.05, 3.30, PI / 2 - .45).catch(() => {}); await sampai(() => P.x < 2.9);
    const k = async (s, t, ...p) => { const o = s === 'k' ? K : P; o.bicara(); lihat(K, P); lihat(P, K); const r = kata(s === 'k' ? 'k' : akuS, t, ...p), u = setInterval(() => { if (giliran && !G.jeda) o.bicaraT = Math.max(o.bicaraT, .3); }, 200); const j = await r; clearInterval(u); return j; };
    await k('k', 'Lho, {nama}? Ini benar kamu, Nak? Sudah besar sekali!'); await Promise.race([jalan, jeda(lompat ? .1 : 4)]); K.langkah(1.05, 3.30, -PI / 2).catch(() => {});
    await k('a', 'Iya, Pak Kades. Saya pulang sebentar, mau liburan di rumah Kakek.'); await k('k', 'Syukurlah. Rumah itu sepi sekali sejak bapakmu tiada.'); await k('a', 'Sudah tiga tahun, ya, Pak. Kadang saya masih lupa kalau Bapak sudah tidak ada.');
    SUDUT.prolog = [0, innerWidth < innerHeight ? .7 : 1.15, 1.9, 6.2, -45, SUDUT.luar[5], 1.05]; await k('k', 'Kami juga, Nak. Coba lihat kios di sampingmu itu. Masih ingat?'); await k('a', 'Suroso Servis, toko peninggalan Kakek. Dulu Bapak yang menjalankannya, sekaligus jadi tukang servisnya.');
    await k('k', 'Radio, kipas, sampai televisi satu kampung, bapakmu yang membetulkan. Setelah beliau pergi, tidak ada yang meneruskan.'); await k('k', 'Sekarang kalau HP warga rusak, mereka harus ke kota. Dua jam perjalanan.'); SUDUT.prolog = [...DEKAT(SUDUT)];
    await k('a', 'Papan kayunya masih yang dulu, ya, Pak. Catnya saja yang sudah habis dimakan hujan.'); await k('k', `Itu yang mau Bapak bicarakan. Toko ini masih punya utang ke koperasi desa, ${rp(UTANG)}.`); await k('a', 'Enam puluh juta?'); await k('k', 'Koperasi memberi waktu tiga tahun. Kalau tidak lunas juga, toko ini akan dilelang.');
    const j = await k('k', 'Bapak tidak memaksa. Tapi satu-satunya orang yang kami harapkan itu kamu, Nak. Mau mencoba mengurusnya?', 'Saya coba, Pak', 'Saya baru bisa servis HP dan laptop');
    if (j) { P.angguk(); await k('k', 'Itu sudah cukup untuk mulai! Bapakmu dulu juga mulai dari satu obeng. Barang lain tolak dulu baik-baik, sambil belajar pelan-pelan.'); await k('a', 'Baik, Pak. Kalau begitu, saya coba.'); } else { P.angguk(); await k('k', 'Nah, itu semangat bapakmu! Terima barang yang kamu bisa dulu, HP dan laptop. Yang lain tolak baik-baik, sambil belajar.'); }
    if (!await k('k', 'Satu lagi, Nak. Di papan itu masih tertulis Suroso Servis. Namanya mau dipakai terus atau kamu ganti?', 'Tetap Suroso Servis', 'Saya mau kasih nama baru')) { D().namaToko = 'Suroso Servis'; await k('k', 'Bagus. Warga di sini pasti langsung ingat keluargamu.'); }
    else { kotak.hidden = true; await buatNama(); kotak.hidden = false; await k('k', `${D().namaToko}? Nama yang bagus! Papan lama biar terpasang dulu. Nanti kalau uangmu cukup, pesan papan baru dengan nama itu.`); }
    K.mau.Ka = P.b.Badan.getWorldPosition(V.clone()).add(V.clone().set(.40, -.04, .06)); K.mau.Ka = { g: K.mau.Ka, a: V.clone().set(0, 1, 0), tipe: 'raih' }; await k('k', 'Ini kunci tokonya. Celemek dan topi bapakmu juga masih Bapak simpan, besok dipakai, ya.'); K.mau.Ka = null; await k('a', 'Terima kasih banyak, Pak. Saya lihat dulu dalamnya seperti apa.'); await k('k', 'Sudah tiga tahun tidak dibuka, Nak. Siap-siap kaget, ya. Bapak pamit dulu.'); K.angguk(); tutup();
D().prolog = true; USAHA.simpan(); lihat(K, null); lihat(P, null);
    await gantiModel(jk, 'kota'); const T = adegan.teknisi; T.taruh(P.x, P.z, P.arah); T.g.visible = true; T.gerak(.02); P.g.visible = false; P.buang(); tokoh = [K]; K.ke(7.5, 4.72, PI / 2, [], [[2.2, 4.30]]).then(() => { K.g.visible = false; K.buang(); tokoh = []; }).catch(() => {});
  }
  const DEKAT = S => innerWidth < innerHeight ? [.38, .35, 3.20, 3.7, -45, S.luar[5], .86] : [.38, .62, 3.20, 3.25, -45, S.luar[5], .92];

  // ------------------------------------------------------------ AWAL PERMAINAN, dipanggil setelah tombol di menu utama
  async function awal(gantiModel) {
    const d = D(); if (d.pemain && d.prolog) { if (d.tahap === 'beres') await BERES.mulai(false); return; } GAME.SUDUT.prolog = DEKAT(GAME.SUDUT); if (!d.pemain) { await buatPemain(); } if (d.prolog) { if (d.pemain.jk === 'p') { gelap('Sebentar', 'Menyiapkan seragam'); await gantiModel('p'); gelap(null); } if (d.tahap === 'beres') await BERES.mulai(false); return; }
    await prolog(gantiModel); await BERES.mulai(true);
  }
  // ------------------------------------------------------------ PAGI: musim baru, cicilan, kursus, dan batas tiga tahun
  async function pagi() {
    const d = D(), h = d.hari, m = KALENDER.ke(h); SKILL.lulus(); if (h === 1 || d.cekPagi === h) return; d.cekPagi = h;
    if (h > KALENDER.BATAS && d.utang > 0 && !d.akhir) return lelang();
    if (KALENDER.tgl(h) === 1) {
      const kurang = d.utang > 0 && (d.cicil[m - 1] || 0) < CICIL, sisa = 12 - m; if (kurang) d.utang += DENDA; USAHA.simpan();
      const cuaca = ['Panas-panas begini biasanya kipas dan kulkas mulai rewel.', 'Anak-anak masuk sekolah lagi. Laptop dan printer pasti ramai.', 'Hujan bakal sering turun. Siap-siap HP yang kena air, ya.', 'Hari raya sebentar lagi. Warga perantauan pada pulang kampung.'][m % 4];
      const l = [['k', `Selamat pagi, {nama}! Tidak terasa sudah masuk ${KALENDER.MUSIM[m % 4].toLowerCase()}. ${cuaca}`]]; if (d.utang > 0) l.push(['k', kurang ? `Cicilan musim kemarin belum sampai ${rp(CICIL)}, jadi koperasi menambah denda ${rp(DENDA)}. Sisa utangnya ${rp(d.utang)}, waktunya tinggal ${sisa} musim.` : `Cicilanmu lancar. Sisa utangnya ${rp(d.utang)}, waktunya masih ${sisa} musim lagi.`]); await obrolan([...l, ['a', 'Siap, Pak Kades!']]);
    } else if (KALENDER.tgl(h) === 25 && d.utang > 0 && (d.cicil[m] || 0) < CICIL) USAHA.kabar(USAHA.ikonK('koin'), 'Pengingat koperasi', `Cicilan musim ini masih kurang ${rp(CICIL - (d.cicil[m] || 0))}. Bayar lewat handphone.`);
  }
  function bayar(n) { const d = D(), G = GAME.G, m = KALENDER.ke(d.hari); n = Math.min(n, d.utang); if (n <= 0 || G.uang < n) return false; G.uang -= n; d.utang -= n; d.cat.keluar += n; USAHA.kas('utang', -n); d.cicil[m] = (d.cicil[m] || 0) + n; USAHA.simpan(); GAME.SUARA.uang(); if (!d.utang) lunas(); return true; }
  async function lunas() { D().akhir = 'lunas'; USAHA.simpan(); PONSEL.tutup(); await obrolan([['k', '{nama}! Bapak baru dari koperasi. Utang tokonya lunas, Nak. Lunas!'], ['a', 'Akhirnya, Pak. Saya sampai tidak percaya.'], ['k', 'Toko ini tidak jadi dilelang. Surat-suratnya sekarang atas namamu.'], ['k', 'Kakek dan bapakmu pasti bangga. Teruskan, ya. Satu kampung mengandalkan kamu.'], ['a', 'Terima kasih, Pak Kades. Saya tidak jadi pulang ke kota. Rumah saya di sini.']]); USAHA.kabar(USAHA.ikonK('ok'), 'Toko selamat', 'Utangnya lunas. Permainan tetap bisa dilanjutkan.'); }
  async function lelang() {
    D().akhir = 'lelang'; await obrolan([['k', '{nama}, maafkan Bapak. Waktu tiga tahunnya sudah habis.'], ['a', `Utangnya masih tersisa ${rp(D().utang)}, ya, Pak.`], ['k', 'Koperasi terpaksa melelang tokonya. Bapak tahu kamu sudah berusaha.'], ['k', 'Kadang orang harus jatuh dulu, Nak. Kalau mau mencoba lagi, Bapak selalu mendukung.']]);
    GAME.G.jeda = true; USAHA.ulangDari(); gelap('Toko dilelang', 'Tapi ceritanya belum tentu selesai di sini'); const b = document.createElement('button'); b.textContent = 'Mulai dari awal'; UI.tombol(b, 'lanjut', ''); b.style.marginTop = '26px'; b.onclick = () => location.reload(); $('gelap').append(b); await new Promise(() => {});
  }
  const tiap = dt => { if (!tokoh.length) return; for (const o of tokoh) o.gerak(dt); GAME.renderer.shadowMap.needsUpdate = true; };
  return { gelap, kataku: async (...l) => { lw.hidden = true; for (const t of l) await kata(D().pemain.jk + 'k', t); tutup(); }, buatNama, UTANG, CICIL, sapaan, nama, awal, pagi, bayar, tiap, obrolan, get tokoh() { return tokoh; } };
})();
