'use strict';
// ============ BERES-BERES: hari pertama di dalam toko yang ditinggalkan tiga tahun. Pemain membersihkan, menjual barang lama, dan merenovasi seadanya sebelum toko dibuka ============
window.BERES = (() => {
  const $ = id => document.getElementById(id), D = () => USAHA.D, L = () => RENOVASI.LAMA, rp = n => 'Rp' + Math.round(n).toString().replace(/\B(?=(\d{3})+$)/g, '.'), ik = k => `<svg aria-hidden="true"><use href="#ik-${k}"/></svg>`;
  const w = document.createElement('div'); w.id = 'beres'; w.hidden = true; w.innerHTML = '<div class="tnd"></div><section class="kap"><header><b>Beres-beres toko</b><span></span></header><ul></ul><div class="tmb"><button class="beli3">Beli perlengkapan</button><button class="buka3">Buka toko besok</button></div></section><div class="tny" hidden role="dialog"><b></b><p></p><div></div></div>'; document.body.append(w);
  const tnd = w.querySelector('.tnd'), ul = w.querySelector('ul'), uang = w.querySelector('header span'), [bBeli, bBuka] = w.querySelectorAll('.tmb button'), tny = w.querySelector('.tny'); UI.tombol(bBeli, 'tas', 'krem'); UI.tombol(bBuka, 'toko', ''); bBeli.classList.add('beli3'); bBuka.classList.add('buka3');
  let aktif = false, sibuk = false, selesai = null, ikon = {}, pilih = null, lama = '';
  const sisa = () => Object.keys(L()).filter(x => L()[x][2] && RUPA.ada(x)), syarat = () => [[!sisa().length, sisa().length ? `Bereskan barang berantakan, sisa ${sisa().length}` : 'Barang berantakan sudah beres'], [D().rupa.alas !== 'robek', D().rupa.alas !== 'robek' ? 'Alas servis sudah baru' : `Alas servis baru, boleh nanti. Tanpa ini bintang mentok ${D().rupa.kursi === 'kosong' ? '3,5' : '4'}`, 1], [D().rupa.kursi !== 'kosong', D().rupa.kursi !== 'kosong' ? 'Tempat duduk antre sudah ada' : 'Kursi antre, boleh nanti. Pelanggan berdiri dulu', 1]];
  const daftar = () => [...Object.keys(L()).filter(x => RUPA.ada(x)), ...(D().rupa.kursi !== 'kosong' ? ['kursi'] : []), ...(D().rupa.rak !== 'kosong' ? ['rak'] : [])], info = x => { if (L()[x]) return L()[x]; const p = D().rupa[x], [nm] = RENOVASI.BAGIAN[x][1][p]; return [nm, RENOVASI.hargaJual(x + '.' + p), 0, 'Jual']; };
  function tulis() {
    uang.innerHTML = ik('koin') + rp(GAME.G.uang); const S = syarat(); ul.innerHTML = S.map(([ok, t]) => `<li class="${ok ? 'ok' : ''}">${ok ? ik('ok') : '<i></i>'}<span>${t}</span></li>`).join(''); bBuka.disabled = S.some(x => !x[0] && !x[2]);
    const l = daftar(); for (const x in ikon) if (!l.includes(x)) { ikon[x].remove(); delete ikon[x]; } for (const x of l) if (!ikon[x]) { const [nm, , wajib, kerja] = info(x), b = document.createElement('button'); b.className = wajib ? 'wj' : ''; b.innerHTML = ik(kerja === 'Jual' ? 'koin' : kerja === 'Simpan' ? 'rak' : kerja === 'Buang' ? 'x' : 'aKuas'); b.setAttribute('aria-label', `${kerja} ${nm}`); b.title = nm; b.onclick = () => { GAME.SUARA.klik(); tanya(x); }; tnd.append(b); ikon[x] = b; }
  }
  function tanya(x) {
    if (sibuk) return; pilih = x; const [nm, h, , kerja] = info(x); tny.hidden = false; tny.children[0].textContent = nm; tny.children[1].textContent = { laba: 'Sarangnya sampai ke tiga sudut.', daun: 'Masuk dari sela-sela papan pintu.', pot: 'Sudah lama tidak ada yang menyiram.', papanL: 'Papan pertama toko ini. Disimpan di gudang rumah, tidak dijual.', rak: 'Barang di atasnya ikut terjual.', kursi: 'Kalau dijual, pelanggan antre sambil berdiri dulu.', kain: 'Ditutup kain, isinya sudah kosong.' }[x === 'rak' && D().rupa.rak !== 'laci' ? '' : x] || 'Masih laku di tukang loak.';
    const d = tny.children[2]; d.replaceChildren(); const a = document.createElement('button'), b = document.createElement('button'); a.textContent = kerja === 'Jual' ? `Jual ${rp(h)}` : kerja; b.textContent = 'Nanti saja'; d.append(a, b); UI.tombol(a, kerja === 'Jual' ? 'koin' : 'ok', ''); UI.tombol(b, 'x', 'krem'); b.onclick = () => { GAME.SUARA.klik(); tutup(); }; a.onclick = () => { tutup(); kerjakan(x); }; a.focus({ preventScroll: true });
  }
  const tutup = () => { tny.hidden = true; pilih = null; };
  // pemain berjalan ke barangnya, membungkuk, lalu barangnya hilang
  async function kerjakan(x) {
    if (sibuk) return; sibuk = true; w.classList.add('sibuk'); const { jeda, animasi, SUARA, THREE } = GAME, T = GAME.adegan.teknisi, [p, t] = RUPA.titik(x), [, , , kerja] = info(x), g = RUPA.benda(x), s0 = g.scale.clone(), y0 = g.position.y;
    try {
      const [tx, tz, arah] = t; await T.ke(tx, tz, arah); T.mauCondong = p.y < .7 ? .5 : p.y < 1.2 ? .2 : 0; T.mauTunduk = p.y < 1.4 ? .4 : -.35; const jauh = Math.hypot(p.x - T.x, p.z - T.z), m = Math.min(1, .62 / (jauh || 1)), tg = p.clone(); tg.set(T.x + (p.x - T.x) * m, Math.min(1.85, Math.max(.45, p.y)), T.z + (p.z - T.z) * m); T.mau.Ka = { g: tg, a: p.clone().set(0, 1, 0), tipe: 'raih' }; await jeda(.45);
      if (kerja === 'Bersihkan' || kerja === 'Sapu') { for (let i = 0; i < 3; i++) { SUARA.sapuan(); await animasi(.42, u => { T.mau.Ka.g = tg.clone(); T.mau.Ka.g.x += .16 * Math.sin(u * Math.PI * 2); const e = (i + u) / 3; if (x === 'daun') g.position.set(-.12 * e, -.02 * Math.max(0, e - .6) * 2.5, .25 * e); }); } } else SUARA.kayu(0);
      await animasi(.32, u => { const k = 1 - u * u; g.scale.copy(s0).multiplyScalar(Math.max(.001, k)); g.position.y = y0 + (x === 'daun' ? 0 : .10 * u); GAME.renderer.shadowMap.needsUpdate = true; });
      if (x === 'kursi' || x === 'rak') USAHA.jualRupa(x, D().rupa[x]); else USAHA.jualLama(x); if (kerja !== 'Jual') SUARA.kayu(1); g.scale.copy(s0); g.position.y = y0; if (x === 'daun') g.position.set(0, 0, 0);
    } finally { T.mau.Ka = null; T.mauCondong = T.mauTunduk = 0; sibuk = false; w.classList.remove('sibuk'); tulis(); }
  }
  function tiap() {
    if (!aktif) return; const tertutup = !$('panel').hidden || GAME.KIOS.mengintip || !$('dialog').hidden || !!$('buat'); if (w.classList.contains('sembunyi') !== tertutup) w.classList.toggle('sembunyi', tertutup); const k = GAME.G.uang + JSON.stringify(D().rupa) + D().hilang.length; if (k !== lama) { lama = k; tulis(); }
    for (const x in ikon) { const [q, z] = GAME.diLayar(RUPA.titik(x)[0]); ikon[x].style.transform = `translate(${q}px,${z}px)`; }
  }
  async function mulai(dariProlog) {
    const { G, KIOS, adegan, gantiPemain, jeda } = GAME, d = D(), jk = d.pemain.jk; G.tutup = true; d.jam = 990;
    if (dariProlog) { G.state = 'luar'; await KIOS.bukaPertama(adegan.teknisi, [.55, .95], -Math.PI / 4 * 3); }
    else { CERITA.gelap('Sebentar', 'Membuka toko'); await gantiPemain(jk, 'kota'); const T = adegan.teknisi; T.taruh(.55, .95, -Math.PI / 4 * 3); T.g.visible = true; T.gerak(.02); KIOS.langsung = 1; CERITA.gelap(null); }
    G.state = 'beres'; if (dariProlog) { await jeda(1.1); await CERITA.kataku('Ya ampun. Tiga tahun ditinggal, jadinya begini.', 'Radio Kakek masih di tempatnya. Alat-alat Bapak juga masih ada beberapa.', `Uang saya tinggal ${rp(G.uang)}. Cukup buat merapikan seadanya dulu. Barang yang tidak terpakai saya jual saja.`); }
    aktif = true; lama = ''; w.hidden = false; tulis(); await new Promise(ok => { selesai = ok; });
    aktif = false; w.hidden = true; tutup(); await CERITA.kataku('Nah, begini sudah lumayan. Besok pagi tokonya saya buka lagi, Pak, Kek.'); d.tahap = 'buka'; USAHA.simpan(); CERITA.gelap('Keesokan harinya', KALENDER.lengkap(1)); await gantiPemain(jk); KIOS.langsung = 0; KIOS.papanBuka(); d.jam = 360; await jeda(2.6); CERITA.gelap(null);
  }
  bBeli.onclick = () => { if (sibuk) return; GAME.SUARA.klik(); tutup(); USAHA.bukaTab('reno'); }; bBuka.onclick = () => { if (sibuk || bBuka.disabled) return; GAME.SUARA.klik(); selesai(); };
  return { mulai, tiap, kerjakan, get aktif() { return aktif; } };
})();
