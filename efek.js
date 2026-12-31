'use strict';
// ============ GAMBAR AKHIR: anti-aliasing 4x dan bayangan sudut (ambient occlusion) ============
// 1. Toko digambar ke kanvas MSAA 4x, sehingga tepi benda halus.  2. Dari peta kedalamannya dihitung sudut dan celah yang gelap.
// 3. Keduanya digabung, lalu sisa gerigi pada kilau dan garis tipis dihaluskan (FXAA).
window.buatEfek = function (THREE, renderer, { sampel = 12, msaa = 4 } = {}) {
  const segitiga = new THREE.BufferGeometry(); segitiga.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
  const adegan = new THREE.Scene(), kam = new THREE.Camera(), layar = new THREE.Mesh(segitiga); layar.frustumCulled = false; adegan.add(layar);
  const VS = 'varying vec2 uv0;void main(){uv0=position.xy*.5+.5;gl_Position=vec4(position.xy,0.,1.);}', bahan = (fragmentShader, uniforms) => new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader, uniforms, depthTest: false, depthWrite: false, toneMapped: false });
  const RT = (o = {}) => new THREE.WebGLRenderTarget(4, 4, { depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, ...o });
  const utama = RT({ depthBuffer: true, samples: Math.min(msaa, renderer.capabilities.maxSamples) }); utama.depthTexture = new THREE.DepthTexture(4, 4, THREE.UnsignedIntType);
  utama.isXRRenderTarget = true; utama.texture.colorSpace = THREE.SRGBColorSpace; utama.texture.internalFormat = 'RGBA8';      // warna sudah jadi sebelum 4 sampelnya dirata-rata: tepi terang pun ikut halus
  const celah = RT(), halus = RT(), u = { tD: { value: utama.depthTexture }, tC: { value: utama.texture }, tA: { value: null }, px: { value: new THREE.Vector2() }, luas: { value: new THREE.Vector2() }, jarak: { value: new THREE.Vector2() }, penuh: { value: new THREE.Vector2() }, R: { value: .1 }, kuat: { value: 1 } };
  const POSISI = 'uniform sampler2D tD;uniform vec2 px,luas,jarak,penuh;uniform float R,kuat;varying vec2 uv0;float Z(vec2 u){return jarak.x+texture2D(tD,u).r*(jarak.y-jarak.x);}vec3 P(vec2 u){u=(floor(u*penuh)+.5)/penuh;return vec3((u-.5)*luas,-Z(u));}\n';
  const mCelah = bahan(POSISI + `void main(){
    if(texture2D(tD,uv0).r>.9999){gl_FragColor=vec4(1.);return;}
    vec3 p=P(uv0),a=P(uv0+vec2(px.x,0.))-p,b=p-P(uv0-vec2(px.x,0.)),c=P(uv0+vec2(0.,px.y))-p,d=p-P(uv0-vec2(0.,px.y));
    vec3 n=normalize(cross((uv0.x<px.x||(uv0.x<1.-px.x&&abs(a.z)<abs(b.z)))?a:b,(uv0.y<px.y||(uv0.y<1.-px.y&&abs(c.z)<abs(d.z)))?c:d));
    vec2 g=mod(floor(gl_FragCoord.xy),4.);float acak=fract((g.x*4.+g.y)*.38196601+g.x*.25),putar=acak*6.2831853,jml=0.;
    for(int i=0;i<${sampel};i++){float t=(float(i)+.35+acak*.6)/${sampel}.,r=R*t*sqrt(t)+px.x*luas.x*1.2,w=putar+float(i)*2.3999632;vec2 o=vec2(cos(w),sin(w))*r;vec2 q=uv0+o/luas;if(q.x<0.||q.y<0.||q.x>1.||q.y>1.)continue;vec3 v=P(q)-p;float l2=dot(v,v),l=sqrt(l2)+1e-7;jml+=max(0.,dot(v,n)/l-.10)*max(0.,1.-l2/(R*R*1.3));}
    gl_FragColor=vec4(clamp(1.-kuat*jml/${sampel}.,0.,1.));}`, u);
  const mHalus = bahan(POSISI + `uniform sampler2D tA;void main(){float z=Z(uv0),s=0.,w=0.;for(int i=0;i<4;i++)for(int j=0;j<4;j++){vec2 q=uv0+(vec2(float(i),float(j))-1.5)*px;float k=max(.0001,1.-abs(Z(q)-z)/(R*.6));s+=texture2D(tA,q).r*k;w+=k;}gl_FragColor=vec4(s/w);}`, { ...u, tA: { value: celah.texture } });
  const mGabung = bahan(`uniform sampler2D tC,tA;uniform vec2 px;varying vec2 uv0;float L(vec3 c){return dot(c,vec3(.299,.587,.114));}
    void main(){vec3 m=texture2D(tC,uv0).rgb,c=m;
    float nw=L(texture2D(tC,uv0+vec2(-.5,.5)*px).rgb),ne=L(texture2D(tC,uv0+vec2(.5,.5)*px).rgb),sw=L(texture2D(tC,uv0+vec2(-.5,-.5)*px).rgb),se=L(texture2D(tC,uv0+vec2(.5,-.5)*px).rgb),lm=L(m);
    float lo=min(lm,min(min(nw,ne),min(sw,se))),hi=max(lm,max(max(nw,ne),max(sw,se)));
    if(hi-lo>max(.045,hi*.11)){vec2 d=vec2((sw+se)-(nw+ne),(nw+sw)-(ne+se));float r=max((nw+ne+sw+se)*.03125,.0078);d=clamp(d/(min(abs(d.x),abs(d.y))+r),-6.,6.)*px;
      vec3 A=.5*(texture2D(tC,uv0+d*(1./3.-.5)).rgb+texture2D(tC,uv0+d*(2./3.-.5)).rgb),B=A*.5+.25*(texture2D(tC,uv0-d*.5).rgb+texture2D(tC,uv0+d*.5).rgb);float lb=L(B);c=(lb<lo||lb>hi)?A:B;}
    float a=texture2D(tA,uv0).r;gl_FragColor=vec4(c*mix(vec3(.13,.10,.09),vec3(1.),a),1.);}`, { ...u, tA: { value: halus.texture }, px: { value: new THREE.Vector2() } });
  const v2 = new THREE.Vector2(); let W = 0, H = 0; const efek = { ao: true, u, utama };
  const salin = (m, ke) => { layar.material = m; renderer.setRenderTarget(ke); renderer.render(adegan, kam); };
  efek.gambar = (scene, kamera, jangkau, kuat) => {
    renderer.getDrawingBufferSize(v2); if (v2.x !== W || v2.y !== H) { W = v2.x; H = v2.y; utama.setSize(W, H); const a = Math.ceil(W / 2), b = Math.ceil(H / 2); celah.setSize(a, b); halus.setSize(a, b); u.px.value.set(1 / a, 1 / b); u.penuh.value.set(W, H); mGabung.uniforms.px.value.set(1 / W, 1 / H); }
    u.luas.value.set(kamera.right - kamera.left, kamera.top - kamera.bottom); u.jarak.value.set(kamera.near, kamera.far); u.R.value = jangkau; u.kuat.value = efek.ao ? kuat : 0;
    renderer.setRenderTarget(utama); renderer.render(scene, kamera); const s = renderer.shadowMap.needsUpdate; salin(mCelah, celah); salin(mHalus, halus); salin(mGabung, null); renderer.shadowMap.needsUpdate = s;
  };
  return efek;
};
