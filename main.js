(function () {
  'use strict';

  gsap.registerPlugin(ScrollTrigger);
  ScrollTrigger.config({ ignoreMobileResize: true });

  const THREE = window.THREE;
  const hero = document.getElementById('hero');
  const canvas = document.getElementById('gl');
  const flashEl = hero.querySelector('.flash');
  const bgs = [...hero.querySelectorAll('.bg')];
  const slides = [...hero.querySelectorAll('.slide')];
  const curEl = document.getElementById('cur');
  const fillEl = document.getElementById('fill');
  const hintEl = document.getElementById('hint');
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ───────── scene settings ───────── */
  const SC = [
    { key: 'samurai', ink: '#16120f', accent: '#c42e17', line: 'rgba(22,18,15,.38)', contrast: '#f1ede5',
      edge: [1.0, 0.26, 0.10], fitD: 0.96, fitM: 0.56, bottomD: -0.04, fadeL: 0, fadeB: 1, bottomM: 0 },
    { key: 'spartan', ink: '#0b1722', accent: '#1c6db3', line: 'rgba(11,23,34,.38)', contrast: '#e6eef5',
      edge: [0.55, 0.82, 1.0], fitD: 0.96, fitM: 0.56, bottomD: -0.04, fadeL: 1, fadeB: 1, bottomM: 0 },
    { key: 'viking', ink: '#f7ece3', accent: '#ff8a2a', line: 'rgba(247,236,227,.40)', contrast: '#2d0b08',
      edge: [1.0, 0.52, 0.14], fitD: 0.92, fitM: 0.56, bottomD: 0.02, fadeL: 0, fadeB: 0, bottomM: 0 }
  ];

  // scroll windows where one warrior turns into the next (0..1 of the pinned range)
  const T1 = [0.27, 0.43];
  const T2 = [0.66, 0.82];
  const PIN_LENGTH = 520; // % of viewport height

  const clamp01 = (x) => Math.min(1, Math.max(0, x));
  const smooth = (x) => x * x * (3 - 2 * x);
  const seg = (p, a, b) => clamp01((p - a) / (b - a));
  const faDigits = (n) => String(n).replace(/\d/g, (d) => '۰۱۲۳۴۵۶۷۸۹'[d]);

  /* ───────── shared dissolve "key" field (low = dissolves first) ───────── */
  const FW = 160, FH = 320;
  const FIELD = new Uint8Array(FW * FH);
  (function buildField() {
    const hash = (x, y) => { const n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return n - Math.floor(n); };
    const vnoise = (x, y) => {
      const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi;
      const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
      const a = hash(xi, yi), b = hash(xi + 1, yi), c = hash(xi, yi + 1), d = hash(xi + 1, yi + 1);
      return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
    };
    const fbm = (x, y) => { let s = 0, a = 0.5; for (let i = 0; i < 4; i++) { s += a * vnoise(x, y); x *= 2.03; y *= 2.03; a *= 0.5; } return s; };
    const raw = new Float32Array(FW * FH);
    let mn = 1e9, mx = -1e9;
    for (let j = 0; j < FH; j++) for (let i = 0; i < FW; i++) {
      const u = i / (FW - 1), v = j / (FH - 1);
      const val = 0.5 * fbm(u * 4.2 + 3.1, v * 7.5 + 1.7) + 0.5 * ((u + v) * 0.5);
      raw[j * FW + i] = val; if (val < mn) mn = val; if (val > mx) mx = val;
    }
    for (let k = 0; k < raw.length; k++) FIELD[k] = Math.round(255 * (raw[k] - mn) / (mx - mn));
  })();
  function sampleField(u, v) {
    const x = Math.min(FW - 1, Math.max(0, u * FW - 0.5)), y = Math.min(FH - 1, Math.max(0, v * FH - 0.5));
    const x0 = Math.floor(x), y0 = Math.floor(y), x1 = Math.min(FW - 1, x0 + 1), y1 = Math.min(FH - 1, y0 + 1);
    const fx = x - x0, fy = y - y0;
    const g = (i, j) => FIELD[j * FW + i] / 255;
    return (g(x0, y0) * (1 - fx) + g(x1, y0) * fx) * (1 - fy) + (g(x0, y1) * (1 - fx) + g(x1, y1) * fx) * fy;
  }

  /* ───────── shaders ───────── */
  const PLANE_VS = `
    varying vec2 vUv;
    void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`;
  const PLANE_FS = `
    uniform sampler2D uTex; uniform sampler2D uField;
    uniform float uD, uInv, uBand, uTravel, uFadeL, uFadeB; uniform vec3 uEdge;
    varying vec2 vUv;
    void main(){
      vec4 t = texture2D(uTex, vUv);
      t *= mix(1.0, smoothstep(0.0, 0.07, vUv.x), uFadeL);
      t *= mix(1.0, smoothstep(0.0, 0.16, vUv.y), uFadeB);
      float k = texture2D(uField, vUv).r;
      k = mix(k, 1.0 - k, uInv);
      float D = mix(-uBand, 1.0 + uTravel, uD);
      float vis = smoothstep(D, D + uBand, k);
      float edge = vis * (1.0 - vis) * 4.0;
      vec3 rgb = t.rgb * vis + uEdge * edge * t.a * 1.35;
      gl_FragColor = vec4(rgb, t.a * vis);
    }`;
  const PART_VS = `
    attribute vec3 aRand; attribute float aKey; attribute vec3 aCol; attribute float aSize;
    uniform float uD, uInv, uFlip, uTime, uPR, uBand, uTravel;
    varying vec3 vCol; varying float vA; varying float vQ; varying float vHot;
    void main(){
      float key = mix(aKey, 1.0 - aKey, uInv);
      float D = mix(-uBand, 1.0 + uTravel, uD);
      float q = clamp((D - key) / uTravel, 0.0, 1.0);
      vec3 p = position;
      vec2 wind = vec2(0.52, 0.64) * uFlip;
      float sp = 0.4 + aRand.x * 1.0;
      p.xy += wind * sp * pow(q, 1.3);
      float ph = aRand.y * 6.2831 + uTime * 0.9;
      p.x += sin(ph + q * 5.0) * 0.05 * q * (0.4 + aRand.z);
      p.y += cos(ph * 1.3 + q * 4.0) * 0.04 * q * (0.4 + aRand.z);
      gl_Position = projectionMatrix * modelViewMatrix * vec4(p.xy, 0.0, 1.0);
      float hot = step(0.8, aRand.z);
      gl_PointSize = aSize * uPR * (1.0 + hot * 0.8) * (1.0 - 0.5 * q);
      vA = smoothstep(0.0, 0.05, q) * (1.0 - smoothstep(0.5, 1.0, q));
      vCol = aCol; vQ = q; vHot = hot;
    }`;
  const PART_FS = `
    uniform vec3 uEdge; varying vec3 vCol; varying float vA; varying float vQ; varying float vHot;
    void main(){
      float d = length(gl_PointCoord - 0.5);
      if (d > 0.5) discard;
      float soft = smoothstep(0.5, 0.1, d);
      float heat = clamp((1.0 - vQ * 1.6) * 0.8 + vHot, 0.0, 1.0);
      vec3 col = mix(vCol, uEdge, heat);
      gl_FragColor = vec4(col, vA * soft);
    }`;
  const AMB_VS = `
    attribute vec4 aSeed;
    uniform vec2 uRes; uniform float uTime, uPR; uniform vec3 uW;
    varying vec4 vC;
    void main(){
      float mode = aSeed.w; float z = aSeed.z;
      vec2 pos = aSeed.xy; float t = uTime;
      float w; vec3 col; float a; float size;
      if (mode < 0.5) {
        w = uW.x; pos.x -= t * (0.012 + 0.012 * z); pos.y -= t * (0.008 + 0.012 * z);
        pos.x += sin(t * 0.5 + z * 20.0) * 0.015;
        col = z > 0.72 ? vec3(0.77, 0.18, 0.09) : vec3(0.14, 0.12, 0.11); a = 0.55; size = 2.0 + z * 3.5;
      } else if (mode < 1.5) {
        w = uW.y; pos.y -= t * (0.05 + 0.07 * z); pos.x += sin(t * 0.6 + z * 25.0) * 0.02 - t * 0.008;
        col = vec3(0.97, 0.99, 1.0); a = 0.9; size = 2.0 + z * 4.5;
      } else {
        w = uW.z; pos.y += t * (0.04 + 0.08 * z); pos.x += sin(t * 0.8 + z * 30.0) * 0.025 + t * 0.012;
        col = vec3(1.0, 0.56, 0.16); a = 0.55 + 0.45 * sin(t * 3.0 + z * 40.0); size = 1.6 + z * 3.4;
      }
      pos = fract(pos);
      vec2 px = (pos - 0.5) * uRes;
      gl_Position = projectionMatrix * viewMatrix * vec4(px, 0.0, 1.0);
      gl_PointSize = size * uPR;
      vC = vec4(col, a * w);
    }`;
  const AMB_FS = `
    varying vec4 vC;
    void main(){
      float d = length(gl_PointCoord - 0.5);
      if (d > 0.5) discard;
      gl_FragColor = vec4(vC.rgb, vC.a * smoothstep(0.5, 0.05, d));
    }`;

  /* ───────── load images ───────── */
  const assets = window.WARRIOR_IMAGES;
  const loadImg = (src) => new Promise((res, rej) => { const im = new Image(); im.onload = () => res(im); im.onerror = rej; im.src = src; });

  Promise.all(SC.map((s) => loadImg(assets[s.key].src))).then(init).catch((e) => console.error('image load failed', e));

  function init(imgs) {
    const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, premultipliedAlpha: true });
    renderer.setClearColor(0x000000, 0);
    const PR = Math.min(window.devicePixelRatio || 1, 2);
    renderer.setPixelRatio(PR);

    const scene = new THREE.Scene();
    const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, -1000, 1000);
    camera.position.z = 10;

    const fieldTex = new THREE.DataTexture(FIELD, FW, FH, THREE.RedFormat, THREE.UnsignedByteType);
    fieldTex.minFilter = fieldTex.magFilter = THREE.LinearFilter;
    fieldTex.generateMipmaps = false;
    fieldTex.needsUpdate = true;

    const BAND = 0.26, TRAVEL = 0.62;

    const chars = SC.map((s, k) => {
      const img = imgs[k];
      const aspect = img.naturalWidth / img.naturalHeight;
      const tex = new THREE.Texture(img);
      tex.premultiplyAlpha = true;
      tex.anisotropy = 4;
      tex.needsUpdate = true;
      const edge = new THREE.Vector3(...s.edge);
      const shared = {
        uD: { value: 0 }, uInv: { value: 0 }, uBand: { value: BAND }, uTravel: { value: TRAVEL }, uEdge: { value: edge }
      };
      const fadeL = { uFadeL: { value: s.fadeL }, uFadeB: { value: 0 } };

      const planeMat = new THREE.ShaderMaterial({
        vertexShader: PLANE_VS, fragmentShader: PLANE_FS, transparent: true, depthTest: false, depthWrite: false,
        premultipliedAlpha: true,
        uniforms: Object.assign({ uTex: { value: tex }, uField: { value: fieldTex } }, shared, fadeL)
      });
      const plane = new THREE.Mesh(new THREE.PlaneGeometry(aspect, 1), planeMat);
      plane.renderOrder = k * 2;

      // particles sampled from the character silhouette
      const cw = 300, ch = Math.round(cw / aspect);
      const cv = document.createElement('canvas'); cv.width = cw; cv.height = ch;
      const cx = cv.getContext('2d', { willReadFrequently: true });
      cx.drawImage(img, 0, 0, cw, ch);
      const data = cx.getImageData(0, 0, cw, ch).data;
      let opaque = 0;
      for (let i = 3; i < data.length; i += 4) if (data[i] > 140) opaque++;
      const MAXP = 24000, prob = Math.min(1, MAXP / opaque);
      const pos = [], rnd = [], key = [], col = [], size = [];
      for (let y = 0; y < ch; y++) for (let x = 0; x < cw; x++) {
        const i = (y * cw + x) * 4;
        if (data[i + 3] <= 140 || Math.random() > prob) continue;
        const u = (x + Math.random()) / cw, v = 1 - (y + Math.random()) / ch;
        pos.push((u - 0.5) * aspect, v - 0.5, 0);
        rnd.push(Math.random(), Math.random(), Math.random());
        key.push(sampleField(u, v));
        col.push(data[i] / 255, data[i + 1] / 255, data[i + 2] / 255);
        size.push(1.5 + Math.pow(Math.random(), 2) * 2.8);
      }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      geo.setAttribute('aRand', new THREE.Float32BufferAttribute(rnd, 3));
      geo.setAttribute('aKey', new THREE.Float32BufferAttribute(key, 1));
      geo.setAttribute('aCol', new THREE.Float32BufferAttribute(col, 3));
      geo.setAttribute('aSize', new THREE.Float32BufferAttribute(size, 1));
      const partMat = new THREE.ShaderMaterial({
        vertexShader: PART_VS, fragmentShader: PART_FS, transparent: true, depthTest: false, depthWrite: false,
        uniforms: Object.assign({ uFlip: { value: 1 }, uTime: { value: 0 }, uPR: { value: PR } }, shared)
      });
      const points = new THREE.Points(geo, partMat);
      points.frustumCulled = false;
      points.renderOrder = k * 2 + 1;

      const group = new THREE.Group();
      group.add(plane, points);
      scene.add(group);
      return { group, plane, points, shared, partMat, aspect, cfg: s };
    });

    // ambient: ash + petals, snow, embers
    const AN = 540;
    const seeds = new Float32Array(AN * 4);
    for (let i = 0; i < AN; i++) {
      seeds[i * 4] = Math.random(); seeds[i * 4 + 1] = Math.random(); seeds[i * 4 + 2] = Math.random();
      seeds[i * 4 + 3] = i % 3;
    }
    const ambGeo = new THREE.BufferGeometry();
    ambGeo.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(AN * 3), 3));
    ambGeo.setAttribute('aSeed', new THREE.BufferAttribute(seeds, 4));
    const ambMat = new THREE.ShaderMaterial({
      vertexShader: AMB_VS, fragmentShader: AMB_FS, transparent: true, depthTest: false, depthWrite: false,
      uniforms: { uRes: { value: new THREE.Vector2(1, 1) }, uTime: { value: 0 }, uPR: { value: PR }, uW: { value: new THREE.Vector3(1, 0, 0) } }
    });
    const amb = new THREE.Points(ambGeo, ambMat);
    amb.frustumCulled = false; amb.renderOrder = 20;
    scene.add(amb);

    /* ───────── layout ───────── */
    let W = 1, H = 1, mobile = false;
    function layout() {
      W = hero.clientWidth; H = hero.clientHeight; mobile = W < 900;
      renderer.setSize(W, H, false);
      camera.left = -W / 2; camera.right = W / 2; camera.top = H / 2; camera.bottom = -H / 2;
      camera.updateProjectionMatrix();
      ambMat.uniforms.uRes.value.set(W, H);
    }
    layout();
    new ResizeObserver(() => { layout(); ScrollTrigger.refresh(); }).observe(hero);

    /* ───────── scroll ───────── */
    let target = 0, prog = 0;
    const st = ScrollTrigger.create({
      trigger: hero, start: 'top top', end: '+=' + PIN_LENGTH + '%', pin: true, anticipatePin: 1,
      onUpdate: (self) => { target = self.progress; }
    });

    document.querySelectorAll('[data-go]').forEach((a) => a.addEventListener('click', (e) => {
      e.preventDefault();
      const p = [0.08, 0.54, 0.94][+a.dataset.go];
      window.scrollTo({ top: st.start + (st.end - st.start) * p, behavior: reduceMotion ? 'auto' : 'smooth' });
    }));

    let mx = 0, my = 0, smx = 0, smy = 0;
    window.addEventListener('pointermove', (e) => { mx = e.clientX / window.innerWidth - 0.5; my = e.clientY / window.innerHeight - 0.5; }, { passive: true });

    /* ───────── copy ───────── */
    let current = -1;
    const spansOf = (el) => el.querySelectorAll('.ln>span, .sub>span');
    function setScene(next, dir) {
      const prev = current; current = next;
      const S = SC[next];
      gsap.to(hero, { '--ink': S.ink, '--accent': S.accent, '--line': S.line, '--bg-contrast': S.contrast, duration: 0.7, ease: 'power2.out', overwrite: 'auto' });
      curEl.textContent = faDigits('0' + (next + 1));
      slides.forEach((el, i) => {
        const spans = spansOf(el);
        if (i === prev) {
          gsap.killTweensOf(spans);
          gsap.to(spans, { yPercent: -115 * dir, duration: 0.42, ease: 'power3.in', stagger: 0.05,
            onComplete: () => { if (current !== i) el.classList.remove('on'); } });
        } else if (i === next) {
          gsap.killTweensOf(spans);
          el.classList.add('on');
          el.classList.remove('glitch'); void el.offsetWidth; el.classList.add('glitch'); setTimeout(() => el.classList.remove('glitch'), 900);
          gsap.fromTo(spans, { yPercent: 115 * dir }, { yPercent: 0, duration: 0.95, ease: 'power4.out', stagger: 0.09, delay: prev < 0 ? 0.25 : 0.3 });
        } else {
          gsap.killTweensOf(spans);
          el.classList.remove('on');
        }
      });
    }
    // slides start hidden below their masks
    slides.forEach((el) => gsap.set(spansOf(el), { yPercent: 115 }));
    setScene(0, 1);

    /* ───────── frame loop ───────── */
    const clock = new THREE.Clock();
    let lastIdx = 0;
    function frame() {
      if (hero.getBoundingClientRect().bottom < -20) { clock.getDelta(); requestAnimationFrame(frame); return; }
      const dt = Math.min(clock.getDelta(), 0.05);
      const t = clock.elapsedTime;

      // eased follow of the scroll position
      prog += (target - prog) * Math.min(1, dt * 7);
      if (Math.abs(target - prog) < 0.00008) prog = target;
      smx += (mx - smx) * Math.min(1, dt * 4);
      smy += (my - smy) * Math.min(1, dt * 4);

      const p1 = smooth(seg(prog, T1[0], T1[1]));
      const p2 = smooth(seg(prog, T2[0], T2[1]));
      const midHold1 = (T1[1] + T2[0]) / 2;

      // scene index follows the middle of each transition
      const idx = prog < (T1[0] + T1[1]) / 2 ? 0 : prog < (T2[0] + T2[1]) / 2 ? 1 : 2;
      if (idx !== lastIdx) { setScene(idx, idx > lastIdx ? 1 : -1); lastIdx = idx; }

      // dissolve state per warrior
      const state = [
        { d: p1, inv: 0, flip: 1 },
        prog < midHold1 ? { d: 1 - p1, inv: 1, flip: -1 } : { d: p2, inv: 0, flip: 1 },
        { d: 1 - p2, inv: 1, flip: -1 }
      ];
      const life = [[0, T1[1]], [T1[0], T2[1]], [T2[0], 1]];

      chars.forEach((c, k) => {
        const s = state[k], cfg = c.cfg;
        c.shared.uD.value = s.d; c.shared.uInv.value = s.inv;
        c.partMat.uniforms.uFlip.value = s.flip;
        c.partMat.uniforms.uTime.value = t;
        c.group.visible = s.d < 0.998;
        c.plane.material.uniforms.uFadeB.value = mobile ? cfg.fadeB : 0;

        const Hc = H * (mobile ? cfg.fitM : cfg.fitD);
        const push = 1 + 0.3 * smooth(seg(prog, life[k][0], life[k][1]));
        const sc = Hc * push;
        const cxp = mobile ? 0 : -W * 0.17;
        const bottom = (mobile ? cfg.bottomM : cfg.bottomD) * H;
        let cy = mobile ? H / 2 - 82 - Hc / 2 : -H / 2 + Hc / 2 + bottom;
        c.group.position.set(cxp - smx * 34, cy - smy * 18 - (sc - Hc) * 0.33, 0);
        c.group.rotation.y = -smx * 0.14 + (1 - Math.min(1, seg(prog, life[k][0], life[k][1]) * 3)) * 0.0;
        c.group.scale.set(sc, sc, 1);
      });

      // backgrounds
      bgs[1].style.opacity = p1;
      bgs[2].style.opacity = p2;
      const bgScale = 1.03 + prog * 0.04;
      bgs.forEach((b) => { b.style.transform = `translate3d(${(smx * -14).toFixed(1)}px,${(smy * -8).toFixed(1)}px,0) scale(${bgScale.toFixed(4)})`; });

      // flash at the crossing
      const f1 = Math.pow(Math.sin(Math.PI * p1), 3), f2 = Math.pow(Math.sin(Math.PI * p2), 3);
      const useFirst = f1 >= f2;
      flashEl.style.background = useFirst
        ? 'radial-gradient(70% 70% at 34% 52%, rgba(232,246,255,.95), rgba(232,246,255,0) 70%)'
        : 'radial-gradient(70% 70% at 34% 56%, rgba(255,150,70,.9), rgba(255,150,70,0) 70%)';
      flashEl.style.opacity = (Math.max(f1, f2) * 0.7).toFixed(3);

      // ambient weights
      const w0 = 1 - p1, w1 = p1 * (1 - p2), w2 = p2;
      ambMat.uniforms.uW.value.set(w0, w1, w2);
      ambMat.uniforms.uTime.value = t * (reduceMotion ? 0.25 : 1);

      fillEl.style.width = (prog * 100).toFixed(2) + '%';
      if (hintEl) hintEl.style.opacity = Math.max(0, 0.7 - prog * 20).toFixed(2);

      renderer.render(scene, camera);
      requestAnimationFrame(frame);
    }
    requestAnimationFrame(frame);
    document.documentElement.classList.add('ready');
  }
})();
