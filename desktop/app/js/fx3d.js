/* INVOXA 3D: floating invoice stack + orbiting coins (Three.js r128) */
{
const IX = window.IX;
let raf = 0, renderer = null, ro = null;

function paperTexture(accent, n) {
  const c = document.createElement('canvas'); c.width = 512; c.height = 700; const x = c.getContext('2d');
  x.fillStyle = '#ffffff'; x.fillRect(0, 0, 512, 700);
  const g = x.createLinearGradient(0, 0, 512, 0); g.addColorStop(0, accent); g.addColorStop(1, '#3cf0a0');
  x.fillStyle = g; x.fillRect(0, 0, 512, 110);
  x.fillStyle = '#fff'; x.font = '700 44px Space Grotesk, sans-serif'; x.fillText('INVOICE', 34, 72);
  x.font = '500 22px Inter, sans-serif'; x.fillText('#' + n, 380, 70);
  x.fillStyle = '#0b0b10'; x.font = '600 22px Inter, sans-serif'; x.fillText('Bill To', 34, 160);
  x.fillStyle = '#c9d6cf'; [190, 220].forEach(y => x.fillRect(34, y, 200, 12));
  x.fillStyle = '#eef6f1'; x.fillRect(34, 270, 444, 40);
  for (let i = 0; i < 5; i++) { x.fillStyle = '#dfe9e3'; x.fillRect(34, 330 + i * 44, 240, 12); x.fillRect(390, 330 + i * 44, 88, 12); }
  x.fillStyle = accent; x.fillRect(290, 580, 188, 56);
  x.fillStyle = '#fff'; x.font = '700 26px Space Grotesk, sans-serif'; x.fillText('PAID', 345, 617);
  const t = new THREE.CanvasTexture(c); t.anisotropy = 4; t.encoding = THREE.sRGBEncoding; return t;
}

IX.fx3d = {
  stop() { cancelAnimationFrame(raf); raf = 0; if (ro) { ro.disconnect(); ro = null; } if (renderer) { renderer.dispose(); renderer.forceContextLoss && renderer.forceContextLoss(); renderer = null; } },
  start(host) {
    this.stop();
    if (!window.THREE || !host) return false;
    const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
    try { renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true }); } catch (e) { return false; }
    renderer.setPixelRatio(Math.min(2, devicePixelRatio || 1)); renderer.setClearColor(0x000000, 0); renderer.outputEncoding = THREE.sRGBEncoding;
    host.appendChild(renderer.domElement);
    const scene = new THREE.Scene();
    const cam = new THREE.PerspectiveCamera(36, 1, .1, 100); cam.position.set(0, 0.6, 9.5);
    scene.add(new THREE.AmbientLight(0xdfffee, .8));
    const key = new THREE.DirectionalLight(0xffffff, 1.35); key.position.set(4, 6, 6); scene.add(key);
    const rim = new THREE.PointLight(0x3cf0a0, 2.2, 20); rim.position.set(-4, 2, 3); scene.add(rim);
    const warm = new THREE.PointLight(0xffd27a, 1.2, 18); warm.position.set(4, -3, 4); scene.add(warm);

    const root = new THREE.Group(); scene.add(root);
    // invoice sheets stack
    const sheets = [];
    const accent = IX.S.settings.accent || '#00a862';
    for (let i = 0; i < 4; i++) {
      const geo = new THREE.BoxGeometry(2.6, 3.55, .035);
      const front = new THREE.MeshStandardMaterial({ map: paperTexture(accent, 1040 + i), roughness: .55, metalness: 0 });
      const side = new THREE.MeshStandardMaterial({ color: new THREE.Color(0xe8f3ed).convertSRGBToLinear(), roughness: .7 });
      const m = new THREE.Mesh(geo, [side, side, side, side, front, side]);
      m.position.set(.35 - i * .28, -.05 + i * .1, -i * .32); m.rotation.set(-.12, -.42 + i * .07, .06 - i * .05);
      root.add(m); sheets.push(m);
    }
    // coins
    const coinGeo = new THREE.CylinderGeometry(.42, .42, .09, 48);
    const gold = new THREE.MeshStandardMaterial({ color: new THREE.Color(0xe9b53f).convertSRGBToLinear(), metalness: .55, roughness: .28, emissive: new THREE.Color(0x3a2400).convertSRGBToLinear(), emissiveIntensity: .5 });
    const green = new THREE.MeshStandardMaterial({ color: new THREE.Color(0x19c97a).convertSRGBToLinear(), metalness: .5, roughness: .28, emissive: new THREE.Color(0x00331a).convertSRGBToLinear(), emissiveIntensity: .5 });
    const coins = [];
    for (let i = 0; i < 7; i++) {
      const c = new THREE.Mesh(coinGeo, i % 3 === 0 ? green : gold); c.userData = { a: i / 7 * Math.PI * 2, r: 2.5 + (i % 2) * .45, y: (i % 3 - 1) * .7, s: .5 + Math.random() * .4 };
      root.add(c); coins.push(c);
    }
    // ring
    const ring = new THREE.Mesh(new THREE.TorusGeometry(2.75, .012, 8, 140), new THREE.MeshBasicMaterial({ color: 0x3cf0a0, transparent: true, opacity: .45 }));
    ring.rotation.x = Math.PI / 2.25; root.add(ring);
    // particles
    const pg = new THREE.BufferGeometry(); const N = 260; const pos = new Float32Array(N * 3);
    for (let i = 0; i < N; i++) { pos[i * 3] = (Math.random() - .5) * 12; pos[i * 3 + 1] = (Math.random() - .5) * 7; pos[i * 3 + 2] = (Math.random() - .5) * 6 - 2; }
    pg.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const pts = new THREE.Points(pg, new THREE.PointsMaterial({ color: 0x8dffc8, size: .035, transparent: true, opacity: .8 })); scene.add(pts);

    let mx = 0, my = 0;
    const onMove = e => { const r = host.getBoundingClientRect(); mx = ((e.clientX - r.left) / r.width - .5); my = ((e.clientY - r.top) / r.height - .5); };
    host.parentElement.addEventListener('mousemove', onMove);
    const size = () => { const w = host.clientWidth + 40, h = host.clientHeight + 50; if (!w || !h) return; renderer.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix(); };
    ro = new ResizeObserver(size); ro.observe(host); size();
    const t0 = performance.now();
    const loop = (now) => {
      const t = (now - t0) / 1000;
      root.rotation.y += ((mx * .5) - root.rotation.y) * .05; root.rotation.x += ((my * .25) - root.rotation.x) * .05;
      sheets.forEach((s, i) => { s.position.y = -.05 + i * .1 + Math.sin(t * 1.2 + i) * .06; });
      coins.forEach(c => { const u = c.userData; const a = u.a + t * u.s * .6; c.position.set(Math.cos(a) * u.r, u.y + Math.sin(t * 1.5 + u.a) * .2, Math.sin(a) * u.r * .55); c.rotation.x = Math.PI / 2 + Math.sin(t + u.a) * .4; c.rotation.z = t * 2 * u.s; });
      ring.rotation.z = t * .2; pts.rotation.y = t * .03;
      renderer.render(scene, cam);
      if (!reduce) raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return true;
  }
};
}
