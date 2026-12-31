'use strict';
// ============ MENGGOSOK: kotoran yang benar-benar hilang mengikuti gerakan pemain ============
// Setiap Lapis punya peta kotor kecil (R = kotor 0..255, G = basah) yang ditempelkan dari atas ke model lewat shader.
// halus: pembesaran pola untuk bidang yang sangat kecil. segala: kotoran menempel di semua sisi, bukan hanya sisi atas. cat: warnanya bisa diganti tiap pelanggan
// jenis: air (tetesan), debu, minyak (sidik jari), pasta_lama, pasta_baru (kebalikannya: pemain mengoleskan), lem (bagian model ikut hilang)
window.buatGosok = function (THREE) {
  const { min, max, hypot, floor, ceil, sin, cos, PI } = Math, V = (x, y, z) => new THREE.Vector3(x, y, z), JENIS = { debu: 0, minyak: 1, pasta_lama: 2, pasta_baru: 3, lem: 4, air: 5 }, waktu = { value: 0 }, RES = 192;
  const acak = (() => { let s = 7; return () => (s = (s * 16807) % 2147483647) / 2147483647; })();
  const perBenda = new Map(), semua = [];
  const NOISE = `
float gh(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float gn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(gh(i),gh(i+vec2(1,0)),f.x),mix(gh(i+vec2(0,1)),gh(i+vec2(1,1)),f.x),f.y);}
float gf(vec2 p){return gn(p)*.5+gn(p*2.1+7.)*.28+gn(p*4.3+3.)*.22;}
float gJari(vec2 p){float k=0.;for(int n=0;n<2;n++){vec2 P=p*(2.1+float(n)*.7)+float(n)*5.3,I=floor(P);float a=gh(I+.7)*6.28;vec2 q=fract(P)-.5-(vec2(gh(I+1.3),gh(I+9.1))-.5)*.44;q=mat2(cos(a),-sin(a),sin(a),cos(a))*q;q.y*=.68;float r=length(q);k=max(k,step(.52,gh(I+4.4))*smoothstep(.25,.17,r)*(.45+.55*sin(r*165.+gn(q*16.+I)*6.)));}return k;}
`;

  class Lapis {
    // meshes: benda yang kena, acuan: kerangka bidang datarnya (x, z), kotak: [x0, x1, z0, z1], arah: 1 = sisi atas, -1 = sisi bawah
    constructor(o) {
      Object.assign(this, { arah: 1, halus: 1, segala: false, warna: 0x7d7468, kecuali: [], bentuk: null, r: .2, y: 0 }, o); const [x0, x1, z0, z1] = this.kotak; this.w = RES; this.h = max(8, ceil(RES * (z1 - z0) / (x1 - x0) / 4) * 4); if (this.h > 320) { this.w = 96; this.h = ceil(96 * (z1 - z0) / (x1 - x0) / 4) * 4; }
      this.d = new Uint8Array(this.w * this.h * 2); this.tex = new THREE.DataTexture(this.d, this.w, this.h, THREE.RGFormat); this.tex.magFilter = this.tex.minFilter = THREE.LinearFilter;
      this.sah = new Uint8Array(this.w * this.h); this.jumlah = 0; this.cat = { value: new THREE.Color(this.warna) }; this.kedip = { value: 0 }; this.kuat = { value: 1 }; this.hidup = false; this.ada = { value: 0 }; semua.push(this);
      for (const m of this.meshes) m.traverse(x => { if (!x.isMesh) return; if (!perBenda.has(x)) perBenda.set(x, []); perBenda.get(x).push(this); });
    }
    sel(x, z) { const [x0, x1, z0, z1] = this.kotak; return [(x - x0) / (x1 - x0) * this.w - .5, (z - z0) / (z1 - z0) * this.h - .5]; }
    petakan() {                                                         // daerah yang dihitung: bayangan segitiga model ke bidang datar
      const inv = this.acuan.matrixWorld.clone().invert(), a = V(), b = V(), c = V(), m4 = new THREE.Matrix4(), W = this.w, H = this.h, s = this.sah;
      if (this.bentuk) { const [x0, x1, z0, z1] = this.kotak; for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) s[j * W + i] = this.bentuk(x0 + (i + .5) / W * (x1 - x0), z0 + (j + .5) / H * (z1 - z0)) ? 1 : 0; }
      else for (const g of this.hitung || this.meshes) g.traverse(o => {
        if (!o.isMesh) return; m4.multiplyMatrices(inv, o.matrixWorld); const p = o.geometry.attributes.position, ix = o.geometry.index, n = ix ? ix.count : p.count;
        for (let k = 0; k < n; k += 3) {
          const I = q => ix ? ix.getX(k + q) : k + q; a.fromBufferAttribute(p, I(0)).applyMatrix4(m4); b.fromBufferAttribute(p, I(1)).applyMatrix4(m4); c.fromBufferAttribute(p, I(2)).applyMatrix4(m4);
          if (((b.z - a.z) * (c.x - a.x) - (b.x - a.x) * (c.z - a.z)) * this.arah <= 1e-9) continue;
          const [ax, ay] = this.sel(a.x, a.z), [bx, by] = this.sel(b.x, b.z), [cx, cy] = this.sel(c.x, c.z), D = (by - cy) * (ax - cx) + (cx - bx) * (ay - cy); if (Math.abs(D) < 1e-9) continue;
          for (let y = max(0, floor(min(ay, by, cy))); y <= min(H - 1, ceil(max(ay, by, cy))); y++) for (let x = max(0, floor(min(ax, bx, cx))); x <= min(W - 1, ceil(max(ax, bx, cx))); x++) { const u = ((by - cy) * (x - cx) + (cx - bx) * (y - cy)) / D, v = ((cy - ay) * (x - cx) + (ax - cx) * (y - cy)) / D; if (u > -.02 && v > -.02 && u + v < 1.02) s[y * W + x] = 1; }
        }
      });
      for (const [x0, x1, z0, z1] of this.kecuali) { const [i0, j0] = this.sel(x0, z0), [i1, j1] = this.sel(x1, z1); for (let y = max(0, ceil(j0)); y <= min(H - 1, j1); y++) for (let x = max(0, ceil(i0)); x <= min(W - 1, i1); x++) s[y * W + x] = 0; }
      { const q = s.slice(); for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (!q[y * W + x] && ((x && q[y * W + x - 1]) || (x < W - 1 && q[y * W + x + 1]) || (y && q[y * W + x - W]) || (y < H - 1 && q[y * W + x + W]))) s[y * W + x] = 1; }       // tepinya ikut dihitung, supaya tidak ada kotoran terlihat yang lolos dari hitungan
      this.jumlah = s.reduce((p, q) => p + q, 0) || 1;
      // bidang dibagi petak kecil, kira-kira sepertiga lebar kuas. Satu petak baru dihitung bersih kalau tidak ada kotoran tersisa sedikit pun di dalamnya
      const [x0, x1, z0, z1] = this.kotak, px = max(3, Math.round(this.r / (x1 - x0) * W * .5)), py = max(3, Math.round(this.r / (z1 - z0) * H * .5)), nx = ceil(W / px); this.petak = new Uint16Array(W * H); this.isiPetak = new Uint16Array(nx * ceil(H / py)); for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const c = floor(y / py) * nx + floor(x / px); this.petak[y * W + x] = c; if (s[y * W + x]) this.isiPetak[c]++; } this.jmlPetak = this.isiPetak.reduce((p, q) => p + (q > 0), 0) || 1;
    }
    kotori() { const n = this.w * this.h; for (let i = 0; i < n; i++) { this.d[i * 2] = this.sah[i] ? 255 : 0; this.d[i * 2 + 1] = 0; } this.sisa = this.jumlah * 255; this.sisaPetak = this.isiPetak.slice(); this.kotor = this.jmlPetak; this.tex.needsUpdate = true; this.ada.value = 1; this.kedip.value = 0; this.pAkhir = 0; this.tamat = false; }
    hilang() { this.ada.value = 0; this.tamat = true; }                    // untuk servis lain yang tidak memakai lapis ini
    get persen() { return 1 - this.kotor / this.jmlPetak; }                 // 1 hanya kalau benar-benar tidak ada kotoran tersisa
    cap(x, z, r, kuat, basah) {                                             // satu cap kuas di titik x, z. Hasil: banyaknya kotoran yang terangkat
      const [cx, cy] = this.sel(x, z), [x0, x1, z0, z1] = this.kotak, rx = r / (x1 - x0) * this.w, ry = r / (z1 - z0) * this.h; let angkat = 0;
      for (let j = max(0, floor(cy - ry)); j <= min(this.h - 1, cy + ry); j++) for (let i = max(0, floor(cx - rx)); i <= min(this.w - 1, cx + rx); i++) {
        const q = hypot((i - cx) / rx, (j - cy) / ry); if (q >= 1) continue; const k = j * this.w + i, a = this.d[k * 2], t = q < .72 ? 1 : (1 - q) / .28; if (basah) this.d[k * 2 + 1] = max(this.d[k * 2 + 1], 220 * t);
        if (!a) continue; let b = a - kuat * t; if (b < 26) b = 0; this.d[k * 2] = b; if (this.sah[k]) { this.sisa -= a - (b | 0); angkat += a - b; if (!b && --this.sisaPetak[this.petak[k]] === 0) this.kotor--; }
      }
      this.tex.needsUpdate = true; return angkat / 255;
    }
    garis(ax, az, bx, bz, r, kuat, basah) { const l = hypot(bx - ax, bz - az), n = max(1, ceil(l / (r * .30))); let t = 0; for (let i = 1; i <= n; i++) t += this.cap(ax + (bx - ax) * i / n, az + (bz - az) * i / n, r, kuat, basah); return t; }
    bersihkan() { for (let i = 0; i < this.w * this.h; i++) this.d[i * 2] = 0; this.sisa = this.kotor = 0; this.tex.needsUpdate = true; this.tamat = true; }
    jalur(t) {                                                             // lintasan otomatis: bolak-balik dari belakang ke depan, atau keliling tepi
      if (this.lintasan) return this.lintasan(t); const [x0, x1, z0, z1] = this.kotak, m = this.r * .75, n = max(2, ceil((z1 - z0) / (this.r * 1.45))), u = min(.9999, t) * n, b = floor(u), f = u - b, g = f * f * (3 - 2 * f); return [b % 2 ? x1 - m + (x0 - x1 + 2 * m) * g : x0 + m + (x1 - x0 - 2 * m) * g, z0 + m * .6 + (z1 - z0 - m * 1.2) * (b + max(0, f - .85) / .15 * .999) / max(1, n - .001)];
    }
    otomatis(p) { if (p < this.pAkhir) this.pAkhir = 0; const n = max(1, ceil((p - this.pAkhir) * 160)); let [x, z] = this.jalur(this.pAkhir); for (let i = 1; i <= n; i++) { const [a, b] = this.jalur(this.pAkhir + (p - this.pAkhir) * i / n); this.garis(x, z, a, b, this.r, 150, this.basah); x = a; z = b; } this.pAkhir = p; if (p >= 1) this.bersihkan(); return [x, z]; }
  }

  // --- menempelkan semua lapis ke bahan tiap benda (dipanggil sekali, saat semua benda pada posisi rakitan)
  function pasang() {
    for (const [o, L] of perBenda) {
      const mt = L.map(l => ({ value: new THREE.Matrix4().multiplyMatrices(l.acuan.matrixWorld.clone().invert(), o.matrixWorld) })), bahan = o.material.clone(), acuan = [...new Set(L.map(l => l.acuan))], ke = L.map(l => acuan.indexOf(l.acuan)), pakai = o.userData.pakai || (o.userData.pakai = { value: 1 }); o.material = bahan; let bolong = false; if (kerja.lubang) for (let q = o; q; q = q.parent) if (q === kerja.lubang.grup) bolong = true;
      bahan.onBeforeCompile = sh => {
        sh.uniforms.gWaktu = waktu; sh.uniforms.gX = pakai; let vd = '', vm = '', fd = 'uniform float gWaktu,gX;' + NOISE, warna = '', kasar = '', logam = '', pijar = '';
        acuan.forEach((a, k) => { sh.uniforms['gM' + k] = mt[ke.indexOf(k)]; const d = `varying vec3 gP${k};varying vec3 gN${k};\n`; vd += `uniform mat4 gM${k};` + d; fd += d; vm += `gP${k}=(gM${k}*vec4(position,1.)).xyz;gN${k}=mat3(gM${k})*normal;\n`; });
        if (bolong) { vd += 'varying vec3 gQ;\n'; fd += 'varying vec3 gQ;\n'; vm += 'gQ=position;\n'; warna += kerja.lubang.glsl; }
        L.forEach((l, i) => {
          const J = JENIS[l.jenis], P = `gP${ke[i]}`, Z = l.halus.toFixed(2); Object.assign(sh.uniforms, { ['gT' + i]: { value: l.tex }, ['gB' + i]: { value: new THREE.Vector4(...l.kotak) }, ['gC' + i]: l.cat, ['gA' + i]: { value: l.arah }, ['gK' + i]: l.kedip, ['gS' + i]: l.kuat, ['gD' + i]: l.ada });
          fd += `uniform sampler2D gT${i};uniform vec4 gB${i};uniform vec3 gC${i};uniform float gA${i},gK${i},gS${i},gD${i};\n`;
          let k = ''; if (J === 0) k = `float f=gf(${P}.xz*${Z}*7.),h=gn(${P}.xz*${Z}*62.+${P}.y*40.);k=smoothstep(.30,.66,m+(f-.5)*.55)*(.62+.38*f)*mix(.42,1.,at);kol=gC${i}*(.66+.42*h+.35*f);`;
          else if (J === 1) k = `float f=gf(${P}.xz*${Z}*3.2),j=gJari(${P}.xz*${Z}*1.25);k=m*clamp(.16+.30*smoothstep(.42,.7,f)+.42*j+.22*step(.80,gn(${P}.xz*${Z}*15.)),0.,.8)*at;kol=gC${i};`;
          else if (J === 2) k = `float f=gf(${P}.xz*${Z}*34.),h=gn(${P}.xz*${Z}*130.);k=smoothstep(.34,.60,m+(f-.5)*.5)*at;kol=gC${i}*(.62+.55*f+.18*h);`;
          else if (J === 3) k = `m=1.-m;float f=gn(${P}.xz*${Z}*vec2(24.,80.));k=smoothstep(.30,.52,m+(f-.5)*.16)*at;kol=gC${i}*(.90+.16*f);`;
          else if (J === 5) k = `float kk=0.;vec2 nn=vec2(0.);for(int w=0;w<2;w++){vec2 q=${P}.xz*${Z}*(w==0?9.:21.)+float(w)*17.3,I=floor(q),F=fract(q);for(int a=-1;a<2;a++)for(int b=-1;b<2;b++){vec2 c=I+vec2(float(a),float(b)),o=vec2(gh(c+.3),gh(c+5.7))*.7+.15,d=vec2(float(a),float(b))+o-F;d+=.10*vec2(gn(q*2.),gn(q*2.+9.))-.05;float r=(.20+.34*gh(c+2.1))*smoothstep(gh(c+8.8)*.75,gh(c+8.8)*.75+.25,m),e=1.-length(d)/max(r,.001);if(e>kk){kk=e;nn=-d/r;}}}k=smoothstep(0.,.16,kk)*at;kol=diffuseColor.rgb*(.50+.45*dot(nn,vec2(.45,.65)))+gC${i}*.4+vec3(.80,.87,.92)*(smoothstep(.34,.05,length(nn-vec2(-.34,-.42)))*.85+.10*smoothstep(.55,.95,length(nn))*step(0.,nn.y));`;
          else k = `if(m<.42)discard;k=0.;kol=vec3(0.);`;
          warna += `float gk${i}=0.,gw${i}=0.;if(gD${i}*gX>.5){vec2 u=(${P}.xz-gB${i}.xz)/(gB${i}.yw-gB${i}.xz);if(u.x>0.&&u.x<1.&&u.y>0.&&u.y<1.){vec4 t=texture2D(gT${i},u);float m=t.r,k=0.;vec3 kol;float at=${l.segala ? '1.' : `smoothstep(-.05,.55,normalize(gN${ke[i]}).y*gA${i})`};${k}k*=gS${i};gk${i}=k;gw${i}=t.g*at;kol=mix(kol,vec3(1.,.42,.06),gK${i}*step(.12,m));diffuseColor.rgb=mix(diffuseColor.rgb*(1.-.22*gw${i}),kol,k);}}\n`;
          kasar += `roughnessFactor=mix(mix(roughnessFactor,.10,gw${i}*.8),${J === 3 ? '.34' : J === 1 ? '.62' : J === 5 ? '.04' : '.95'},gk${i});`; logam += `metalnessFactor*=1.-gk${i};`; pijar += `totalEmissiveRadiance=mix(totalEmissiveRadiance,vec3(.55,.17,.01)*gK${i},gk${i});`;
        });
        sh.vertexShader = vd + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n' + vm);
        sh.fragmentShader = fd + sh.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\n' + warna).replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n' + kasar).replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\n' + logam).replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n' + pijar);
      };
      bahan.customProgramCacheKey = () => 'gosok' + (bolong ? 'L' : '') + L.map((l, i) => [JENIS[l.jenis], l.halus, +l.segala, ke[i]].join('.')).join('_');
    }
  }

  // --- butiran debu yang beterbangan dan kilau saat bersih
  const bulat = (f) => { const c = document.createElement('canvas'); c.width = c.height = 64; f(c.getContext('2d')); return new THREE.CanvasTexture(c); };
  const tDebu = bulat(x => { const g = x.createRadialGradient(32, 32, 1, 32, 32, 31); g.addColorStop(0, 'rgba(255,255,255,.9)'); g.addColorStop(.35, 'rgba(255,255,255,.45)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64); });
  const tKilau = bulat(x => { x.translate(32, 32); x.fillStyle = '#fff'; for (const s of [1, .55]) { x.beginPath(); for (let i = 0; i < 8; i++) { const r = i % 2 ? 4 * s : 31 * s, a = i * PI / 4 + (s < 1 ? PI / 4 : 0); x.lineTo(cos(a) * r, sin(a) * r); } x.fill(); } });
  const grup = new THREE.Group(), butir = [...Array(90)].map((_, i) => { const kilau = i >= 66, o = new THREE.Sprite(new THREE.SpriteMaterial({ map: kilau ? tKilau : tDebu, transparent: true, depthWrite: false, depthTest: !kilau, color: kilau ? 0xfff4d0 : 0x8f8576 })); o.visible = false; o.renderOrder = kilau ? 6 : 4; grup.add(o); return { o, kilau, v: V(), t: 1, umur: 1, s: .1 }; }); let giliran = 0;
  function terbang(p, dx, dz, n, kuat = 1, warna = 0x8f8576) { for (let k = 0; k < n; k++) { const b = butir[giliran = (giliran + 1) % 66]; b.o.position.copy(p).add(V((acak() - .5) * .22, .02, (acak() - .5) * .22)); b.v.set(dx * kuat * (.5 + acak()) + (acak() - .5) * .9 * kuat, (.35 + acak() * .7) * kuat, dz * kuat * (.5 + acak()) + (acak() - .5) * .9 * kuat); b.umur = .45 + acak() * .5; b.t = 0; b.s = .035 + acak() * .085; b.o.material.color.set(warna); b.o.visible = true; } }
  function kilauan(titik) { titik.forEach((p, i) => { const b = butir[66 + i % 24]; b.o.position.copy(p); b.v.set(0, .10, 0); b.umur = .55 + acak() * .35; b.t = -i * .035; b.s = .14 + acak() * .16; b.o.visible = true; }); }
  function perbarui(dt) {
    waktu.value += dt; for (const b of butir) if (b.o.visible) { b.t += dt; const q = b.t / b.umur; if (q >= 1) { b.o.visible = false; continue; } if (q < 0) { b.o.material.opacity = 0; continue; } b.o.position.addScaledVector(b.v, dt); b.v.multiplyScalar(1 - 2.2 * dt); b.o.material.opacity = b.kilau ? sin(PI * q) : (1 - q) * .7; b.o.scale.setScalar(b.kilau ? b.s * sin(PI * q) : b.s * (1 + q * 1.6)); b.o.material.rotation = b.kilau ? q * .8 : 0; }
    for (const l of semua) if (l.basah && l.ada.value) { let ada = false; for (let i = 1; i < l.d.length; i += 2) if (l.d[i]) { l.d[i] = max(0, l.d[i] - 210 * dt - .5); ada = true; } if (ada) l.tex.needsUpdate = true; }
  }
  const kerja = { Lapis, pasang, lubang: null, aktif(grup, ya) { grup.traverse(o => { if (o.isMesh) (o.userData.pakai || (o.userData.pakai = { value: 1 })).value = ya ? 1 : 0; }); }, atur(l, warna, kuat) { l.cat.value.set(warna); l.warna = warna; l.kuat.value = kuat; }, terbang, kilauan, perbarui, grup, semua, get detak() { return waktu.value; }, petakan: () => semua.forEach(l => l.petakan()) };
  return kerja;
};

// ============ SUARA: dibuat langsung oleh browser, tanpa berkas ============
window.SUARA = (() => {
  let diJeda = false, sekitar = null, sampaiT = 0, ac = null, desis, saring, kuat, induk, bisu = false; try { bisu = localStorage.getItem('sc_bisu') === '1'; } catch (e) { /* tidak apa-apa */ }
  const bangun = () => { if (ac && ac.state !== 'running' && !document.hidden && !diJeda) ac.resume().catch(() => {}); }; addEventListener('visibilitychange', () => { if (!ac) return; if (document.hidden) ac.suspend().catch(() => {}); else bangun(); }); addEventListener('pointerdown', bangun, true); addEventListener('click', e => { const b = e.target.closest && e.target.closest('button'); if (b && !b.disabled) SUARA.tombol(); }, true);      // iPhone menidurkan suara saat pindah aplikasi
  const nada = (f, d, v = .12, tipe = 'sine', tunda = 0, ke = f) => { if (!ac) return; const o = ac.createOscillator(), g = ac.createGain(), t = ac.currentTime + tunda; o.type = tipe; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(ke, t + d); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + .008); g.gain.exponentialRampToValueAtTime(.0008, t + d); o.connect(g).connect(induk); o.start(t); o.stop(t + d + .02); };
  const derau = (f, d, v, tunda = 0, q = 1.1, ke = f, tipe = 'bandpass') => { if (!ac || !desis) return; const s = ac.createBufferSource(), b = ac.createBiquadFilter(), g = ac.createGain(), t = ac.currentTime + tunda; s.buffer = desis.buffer; s.loop = true; b.type = tipe; b.Q.value = q; b.frequency.setValueAtTime(f, t); b.frequency.exponentialRampToValueAtTime(ke, t + d); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + Math.min(.006, d * .2)); g.gain.exponentialRampToValueAtTime(.0006, t + d); s.connect(b).connect(g).connect(induk); s.start(t, Math.random() * 1.5); s.stop(t + d + .02); };
  return {
    mulai() { if (ac) return; const A = window.AudioContext || window.webkitAudioContext; if (!A) return; ac = new A(); induk = ac.createGain(); induk.gain.value = bisu ? 0 : 1; induk.connect(ac.destination); const b = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; desis = ac.createBufferSource(); desis.buffer = b; desis.loop = true; saring = ac.createBiquadFilter(); saring.type = 'bandpass'; saring.Q.value = .8; kuat = ac.createGain(); kuat.gain.value = 0; desis.connect(saring).connect(kuat).connect(induk); desis.start(); },
    gosok(laju, alat) { if (!ac) return; const [f, v] = { kuas: [3200, .13], kain: [1100, .15], peniup: [900, .22], spatula: [480, .13] }[alat] || [1000, .1], t = ac.currentTime; saring.frequency.setTargetAtTime(f * (.8 + Math.min(1, laju) * .5), t, .04); kuat.gain.setTargetAtTime(Math.min(1, laju) * v, t, .05); },
    putar(d) { if (!ac) return; for (let i = 0; i < d * 13; i++) nada(1900 + (i % 2) * 500, .018, .022, 'square', i / 13); },
    pas() { nada(740, .16, .09); nada(1110, .24, .08, 'sine', .07); }, kurang() { nada(300, .16, .08, 'triangle', 0, 240); }, rusak() { nada(150, .35, .16, 'sawtooth', 0, 60); }, klik() { if (performance.now() - (this.baru || 0) < 120) return; nada(900, .05, .05, 'triangle'); }, bersih() { [784, 988, 1175, 1568].forEach((f, i) => nada(f, .42, .07, 'sine', i * .075)); }, uang() { nada(1320, .12, .07, 'triangle'); nada(1760, .3, .07, 'triangle', .09); },
    kipas() { if (!ac) return; const t = ac.currentTime; saring.frequency.setValueAtTime(260, t); saring.frequency.linearRampToValueAtTime(620, t + 1.6); kuat.gain.setTargetAtTime(.16, t, .5); kuat.gain.setTargetAtTime(0, t + 2.4, .35); nada(62, 2.8, .05, 'triangle', .1, 104); },
    radio() { if (!ac) return; const t = ac.currentTime; saring.frequency.setValueAtTime(2600, t); kuat.gain.setTargetAtTime(.05, t, .01); kuat.gain.setTargetAtTime(0, t + .22, .06); [523, 659, 784, 659, 880, 784, 659, 587, 523].forEach((f, i) => { nada(f, .20, .045, 'square', .28 + i * .17); if (i % 2 === 0) nada(f / 4, .26, .06, 'triangle', .28 + i * .17); }); },
    pencet() { [697, 852, 770, 941, 1209].forEach((f, i) => { nada(f, .09, .05, 'sine', i * .16); nada(f * 1.62, .09, .035, 'sine', i * .16); }); },
    cetak() { if (!ac) return; const t = ac.currentTime; saring.frequency.setValueAtTime(1500, t); for (let i = 0; i < 9; i++) { kuat.gain.setTargetAtTime(.085, t + i * .28, .02); kuat.gain.setTargetAtTime(0, t + i * .28 + .18, .02); nada(i % 2 ? 330 : 262, .18, .03, 'sawtooth', i * .28, i % 2 ? 262 : 330); } },
    kopi(d) { if (!ac) return; const t = ac.currentTime; saring.frequency.setValueAtTime(2300, t); kuat.gain.setTargetAtTime(.055, t, .12); kuat.gain.setTargetAtTime(0, t + d, .10); nada(88, d, .05, 'triangle', 0, 96); for (let i = 0; i < 7; i++) nada(420 + (i * 97) % 260, .09, .018, 'sine', .4 + i * d / 9, 240); },
    seruput() { if (!ac) return; const t = ac.currentTime; saring.frequency.setValueAtTime(1500, t); saring.frequency.linearRampToValueAtTime(3400, t + .34); kuat.gain.setTargetAtTime(.10, t, .05); kuat.gain.setTargetAtTime(0, t + .30, .04); nada(210, .09, .05, 'sine', .46, 130); },
    matiAlat() { nada(660, .30, .07, 'sine', 0, 220); nada(330, .22, .045, 'triangle', .10, 110); }, temuan() { nada(520, .12, .08, 'triangle'); nada(392, .26, .09, 'triangle', .13, 330); }, percik() { derau(5200, .04, .06, 0, .8); derau(7000, .03, .04, .06, .8); nada(2100, .02, .02, 'square', .02); }, seret() { nada(170, .16, .035, 'sawtooth', 0, 130); derau(1400, .12, .03); },
    cabut() { nada(520, .05, .10, 'triangle', 0, 260); nada(1500, .03, .035, 'square', .02, 900); }, putaran(n) { for (let i = 0; i < 5; i++) nada(1700 + i * 60 + n * 130, .016, .030, 'square', i * .035); nada(620 + n * 150, .13, .075, 'sine', .15); }, lepas() { nada(990, .10, .07); nada(1320, .16, .07, 'sine', .07); }, slip() { nada(1100, .10, .06, 'sawtooth', 0, 480); nada(210, .10, .08, 'triangle', .03, 150); }, dol() { for (let i = 0; i < 4; i++) nada(900 - i * 120, .06, .07, 'sawtooth', i * .07, 420); nada(130, .35, .14, 'sawtooth', .26, 60); },
    // --- toko, orang, dan listrik
    bel() { [[1319, 0], [1047, .16]].forEach(([f, t]) => { nada(f, .9, .060, 'sine', t); nada(f * 2.76, .35, .018, 'sine', t); nada(f * 5.4, .10, .010, 'sine', t); }); }, kurir() { [0, .13].forEach(t => { nada(1175, .16, .06, 'triangle', t); nada(1760, .2, .025, 'sine', t); }); }, token() { [659, 880, 1109, 1319, 1760].forEach((f, i) => nada(f, .28, .06, 'triangle', i * .07)); }, marah() { for (let i = 0; i < 5; i++) nada(150 + (i % 2) * 34, .13, .10, 'sawtooth', i * .12, 110 + (i % 2) * 20); },
    meter(i) { nada(1950 + (i % 4) * 90, .05, .035, 'square'); }, nyala() { nada(196, .5, .05, 'triangle', 0, 392); nada(784, .30, .05, 'sine', .18); }, padam() { nada(420, .7, .08, 'triangle', 0, 60); derau(300, .25, .10, .05); }, ikan() { for (let i = 0; i < 5; i++) nada(700 + i * 120, .05, .03, 'sine', i * .11, 1200); }, nguap() { nada(230, .55, .055, 'triangle', .1, 330); nada(330, .8, .05, 'triangle', .62, 150); derau(900, .9, .020, .5); }, malam() { [523, 440, 349, 262].forEach((f, i) => nada(f, .7, .05, 'sine', i * .22)); },
    pintu() { nada(300, .34, .030, 'sawtooth', 0, 410); nada(620, .26, .014, 'triangle', .05, 790); derau(900, .30, .045, 0, .7, 1500); derau(2400, .03, .07); }, pintuTutup() { derau(240, .10, .16); nada(120, .10, .11, 'triangle', 0, 70); derau(1900, .03, .05, .05); }, guntur(d, dekat) { if (ac && ac.state === 'running' && sekitar && sekitar.guntur) sekitar.guntur(d, dekat); },
    kunci() { for (let i = 0; i < 5; i++) derau(5200 + i * 300, .03, .06, i * .07); nada(2600, .04, .05, 'square', .42); nada(1300, .07, .07, 'square', .50, 700); }, sapuan() { derau(2600, .26, .10, 0, .7, 1500); }, kayu(x) { derau(x ? 420 : 640, .07, .16); nada(x ? 130 : 190, .09, .13, 'triangle', 0, 70); if (x) { derau(300, .05, .10, .10); nada(150, .06, .07, 'triangle', .10, 90); } }, rolling(d) { for (let i = 0; i < d * 24; i++) { const t = i / 24; derau(700 + (i % 3) * 420, .035, .075, t); if (i % 2) nada(160 + (i % 5) * 12, .04, .04, 'square', t); } derau(260, .2, .22, d); nada(90, .25, .16, 'triangle', d, 50); },
    jeda(x) { diJeda = x; if (!ac) return; if (x) ac.suspend().catch(() => {}); else ac.resume().catch(() => {}); },
    // --- alat dan langkah kerja
    tombol() { nada(620, .045, .055, 'triangle', 0, 880); nada(1500, .025, .018, 'sine', .012); this.baru = performance.now(); },
    ambilAlat(k) { if (['plus', 'bintang', 'pinset', 'suntik'].includes(k)) { nada(2650, .10, .030); nada(3920, .07, .016, 'sine', .015); derau(4200, .03, .05); } else { derau(900, .05, .11, 0, 1.4); nada(330, .05, .05, 'triangle', .01, 220); } },
    jatuhBaut() { [0, .085, .15, .20].forEach((t, i) => { nada(3300 + (i % 2) * 520, .09 - i * .015, .045 - i * .009, 'sine', t); nada(5700 + i * 130, .04, .014, 'sine', t); }); },
    krek(n = 4) { for (let i = 0; i < n; i++) { const t = i * .11 + Math.random() * .04; derau(2100 + Math.random() * 900, .028, .16, t, 2); nada(260 + Math.random() * 80, .03, .06, 'square', t, 150); } },
    klak() { derau(1700, .03, .15, 0, 1.6); nada(420, .05, .09, 'triangle', 0, 240); derau(2600, .025, .13, .10, 1.8); nada(640, .05, .07, 'triangle', .10, 330); },
    // bunyi yang cocok dengan pekerjaannya: dilihat dari alat dan judul langkahnya
    kerja(L, kunci, d = 2) {
      const j = L.judul || '', a = L.alat; if (L.gosok) return; if (/^(Nyalakan|Balik, buka|Balik dan putar)/.test(j)) return this.hidup(kunci, d);
      if (a === 'blower') { derau(1500, d, .075, 0, .5, 1650, 'lowpass'); nada(118, d, .030, 'triangle', 0, 124); nada(1900, .03, .05, 'square'); return; } if (a === 'suction') { nada(160, .16, .10, 'sine', .25, 420); derau(1100, .06, .13, d * .55, 1.5); nada(230, .12, .12, 'sine', d * .55, 620); return; }
      if (a === 'plektrum') { for (let i = 0; i < Math.max(4, d * 3); i++) derau(2300 + Math.random() * 1200, .022, .11, .15 + i * (d * .8) / Math.max(4, d * 3), 2.4); return; } if (a === 'suntik') { for (let i = 0; i < 5; i++) nada(900 + Math.random() * 500, .06, .045, 'sine', .3 + i * .28, 1500); return; } if (['plus', 'bintang'].includes(a)) { this.putar(d * .7); setTimeout(() => this.jatuhBaut(), d * 720); return; }
      if (/[Kk]lip|[Kk]isi|[Cc]asing|[Ll]epas|[Bb]uka|[Aa]ngkat/.test(j)) { this.krek(Math.max(3, Math.min(7, d * 1.8 | 0))); return; } if (/[Pp]asang|[Tt]utup|[Ss]ambung|[Mm]asuk|[Tt]egak|[Cc]olok|[Bb]alik/.test(j)) { derau(700, d * .5, .035, 0, .9); setTimeout(() => this.klak(), d * 780); return; } derau(900, Math.min(.4, d * .4), .035, .05, 1);
    },
    hidup(kunci, d = 3) {                                                  // alatnya bekerja lagi
      const t = .5; if (['hp', 'baterai', 'air', 'port'].includes(kunci)) { derau(150, .22, .20, t - .15, 3); [784, 988, 1319, 1568].forEach((f, i) => { nada(f, .5, .050, 'sine', t + .25 + i * .13); nada(f * 2, .3, .012, 'sine', t + .25 + i * .13); }); return; }
      if (kunci === 'konsol') { nada(988, .14, .07, 'sine', t); derau(420, 2.6, .055, t + .2, .6, 900); nada(72, 2.6, .05, 'triangle', t + .2, 128); [196, 294, 392, 587].forEach((f, i) => nada(f, 1.5, .040, 'sine', t + .8 + i * .16)); return; }
      if (['laptop', 'layar'].includes(kunci)) { derau(2100, .03, .11, t); derau(560, 2.2, .032, t + .1, .7, 760); [622, 466, 831, 932].forEach((f, i) => nada(f, .75, .048, 'sine', t + .7 + i * .19)); return; }
      ({ kipasDebu: 'kipas', kipasMacet: 'kipas', radioKresek: 'radio', radioMati: 'radio', tombolKeras: 'pencet', tombolLayar: 'pencet', printerMacet: 'cetak', printerBuram: 'cetak' }[kunci] && nada(1900, .03, .05, 'square'));
    },
    // --- jalan raya. x = posisi di sepanjang jalan
    kendaraan(jenis) {
      if (!ac || ac.state !== 'running') return null; const g = ac.createGain(), p = ac.createStereoPanner ? ac.createStereoPanner() : ac.createGain(), lp = ac.createBiquadFilter(), n = [], C = { mobil: [58, .045, 420, .10], angkot: [66, .055, 520, .10], motor: [88, .060, 900, .06], becak: [0, 0, 1400, .014], sepeda: [0, 0, 1900, .010] }[jenis]; g.gain.value = 0; lp.type = 'lowpass'; lp.frequency.value = C[2]; lp.connect(g).connect(p).connect(induk);
      if (C[0]) for (const [m, v] of [[1, 1], [2, .5], [3.01, .22]]) { const o = ac.createOscillator(), k = ac.createGain(); o.type = 'sawtooth'; o.frequency.value = C[0] * m; k.gain.value = v * .5; o.connect(k).connect(lp); o.start(); n.push([o, C[0] * m]); } const s = ac.createBufferSource(), k = ac.createGain(); s.buffer = desis.buffer; s.loop = true; k.gain.value = C[0] ? C[3] * 4 : 1; s.connect(k).connect(lp); s.start(0, Math.random()); let t0 = 0;
      return { atur(x, z, v) { const t = ac.currentTime; if (t - t0 < .07) return; t0 = t; const d = Math.hypot(x, z - 1), q = (C[1] || C[3]) * (.35 + .65 * v) / (1 + (d / 5.5) ** 2.4); g.gain.setTargetAtTime(q * (SUARA.fokusKerja ? .45 : 1), t, .09); if (p.pan) p.pan.setTargetAtTime(Math.max(-.9, Math.min(.9, x / 11)), t, .1); for (const [o, f] of n) o.frequency.setTargetAtTime(f * (.62 + .55 * v), t, .12); }, henti() { g.gain.setTargetAtTime(0, ac.currentTime, .12); const t = ac.currentTime + .8; for (const [o] of n) o.stop(t); s.stop(t); setTimeout(() => p.disconnect(), 1100); } };
    },
    kring(x, becak) { const f = becak ? 1650 : 2350; for (const u of becak ? [0, .32, .5] : [0, .55]) for (let i = 0; i < (becak ? 1 : 9); i++) { nada(f, becak ? .5 : .16, .026, 'sine', u + i * .042); nada(f * 2.42, becak ? .22 : .08, .010, 'sine', u + i * .042); } },
    klakson(x, jenis) { const f = jenis === 'motor' ? 470 : 390; for (const u of [0, .20]) for (const m of [1, 1.26]) nada(f * m, .13, .020, 'square', u); },
    nyapu(x) { derau(2400, .30, .014, 0, .7, 3900); }, ember() { derau(500, .2, .1); },
    // suasana kampung: dijadwalkan sedikit demi sedikit, berhenti saat halaman disembunyikan
    suasana(jam_, dekat, tenang) { this.fokusKerja = tenang; if (!ac || ac.state !== 'running' || !window.buatSuasana) return; if (!sekitar) { try { sekitar = buatSuasana(ac, induk); sekitar.geser(ac.currentTime); sampaiT = ac.currentTime; } catch (e) { console.error(e); sekitar = { jadwal() {}, atur() {} }; } } const t = ac.currentTime; if (t > sampaiT - .8) { sekitar.jadwal(Math.max(t, sampaiT), t + 2, jam_); sampaiT = t + 2; } sekitar.atur(dekat, tenang, window.CUACA ? CUACA.hujan : 0); },
    get bisu() { return bisu; }, ganti() { bisu = !bisu; if (induk) induk.gain.value = bisu ? 0 : 1; try { localStorage.setItem('sc_bisu', bisu ? '1' : '0'); } catch (e) { /* tidak apa-apa */ } return bisu; },
  };
})();
