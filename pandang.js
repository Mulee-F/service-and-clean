// MELIHAT-LIHAT TOKO: sudut pandangnya tetap. Satu jari atau klik = geser sedikit, cubit atau roda mouse = zoom
window.buatPandang = function (THREE, el, K, boleh, AWAL) {
  const D = Math.PI / 180, jari = new Map(), P = { aktif: false, f: new THREE.Vector3(), t: AWAL[3], az: AWAL[4], el: AWAL[5], dipakai: false }, MIN = 1.5, MAKS = () => jepit(25 / tampak(1), 6.6, 11),      /* di layar tegak satu satuan sudah memuat lebih banyak */
     jepit = THREE.MathUtils.clamp, max = Math.max;
  const a = () => innerWidth / innerHeight, tampak = t => Math.max(t, t * 1.1 / a());           // tinggi dunia yang benar-benar terlihat di layar
  const mulai = () => { P.dipakai = true; if (P.aktif) return; P.aktif = true; P.f.set(...AWAL); P.t = AWAL[3]; };
  const batas = () => { const r = 2.4 + max(0, AWAL[3] - P.t) * .3; P.f.set(jepit(P.f.x, AWAL[0] - r, AWAL[0] + r + 4.5), AWAL[1], jepit(P.f.z, AWAL[2] - r, AWAL[2] + r)); };       // makin dekat zoomnya, makin jauh boleh digeser
  P.geser = (dx, dy) => { const m = tampak(P.t) / innerHeight, s = Math.sin(P.az * D), c = Math.cos(P.az * D), y = -dy * m / Math.sin(P.el * D); P.f.x += -dx * m * c + y * s; P.f.z += dx * m * s + y * c; batas(); };      // piksel layar -> meter di lantai
  P.zoom = (kali, x = innerWidth / 2, y = innerHeight / 2) => { mulai(); const lama = P.t; P.t = jepit(P.t * kali, MIN, MAKS()); const g = lama / P.t - 1; P.geser(-(x - innerWidth / 2) * g, -(y - innerHeight / 2) * g); };       // yang ditunjuk kursor tetap di tempatnya
  P.pulih = () => { P.aktif = false; }; 
  el.addEventListener('contextmenu', e => e.preventDefault());
  el.addEventListener('pointerdown', e => { if (!boleh()) return; if (e.pointerType !== 'touch') jari.clear(); jari.set(e.pointerId, { x: e.clientX, y: e.clientY }); try { el.setPointerCapture(e.pointerId); } catch (_) {} });
  el.addEventListener('pointermove', e => {
    const j = jari.get(e.pointerId); if (!j) return; if (!boleh()) { jari.clear(); return; } const dx = e.clientX - j.x, dy = e.clientY - j.y; if (!dx && !dy) return;
    if (jari.size === 1) { j.x = e.clientX; j.y = e.clientY; mulai(); P.geser(dx, dy); return; }
    if (jari.size !== 2) return; const [u, w] = [...jari.values()], d0 = Math.hypot(u.x - w.x, u.y - w.y), cx = (u.x + w.x) / 2, cy = (u.y + w.y) / 2; j.x = e.clientX; j.y = e.clientY; const d1 = Math.hypot(u.x - w.x, u.y - w.y);
    mulai(); P.geser((u.x + w.x) / 2 - cx, (u.y + w.y) / 2 - cy); if (d0 > 20 && d1 > 20) P.zoom(d0 / d1, (u.x + w.x) / 2, (u.y + w.y) / 2);
  });
  for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) el.addEventListener(n, e => jari.delete(e.pointerId));
  el.addEventListener('wheel', e => { e.preventDefault(); if (!boleh()) return; const d = e.deltaY * (e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? 300 : 1); P.zoom(Math.exp(jepit(d, -120, 120) * (e.ctrlKey ? .01 : .0016)), e.clientX, e.clientY); }, { passive: false });
  return P;
};
