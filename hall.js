/* The hall.
   Each place she can stand is a 360-degree picture of the library plus a depth
   map. The depth map rebuilds the room's shape, so moving between places glides
   through real space. Covers, stars, sparks and creatures are drawn live on top. */
{
  const T = THREE,
    L = window.LIB,
    PI = Math.PI,
    $ = (i) => document.getElementById(i);
  const still = matchMedia('(prefers-reduced-motion:reduce)').matches;
  const canvas = $('hall');
  const rend = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  rend.autoClear = true;
  const scene = new T.Scene(),
    cam = new T.PerspectiveCamera(75, 1, 0.05, 90);
  cam.rotation.order = 'YXZ';
  scene.background = new T.Color(0x050302);

  const clamp = (v, a, b) => Math.min(b, Math.max(a, v)),
    ease = (t) => t * t * (3 - 2 * t);
  const near = (a, b) => a + Math.atan2(Math.sin(b - a), Math.cos(b - a));
  // The plan uses x, y on the floor and z up. The screen uses y up.
  const V = (x, y, z) => new T.Vector3(x, z, -y);
  const load = async (u, kind) => {
    const r = await fetch('a/' + u);
    if (!r.ok) throw Error(u);
    return r[kind]();
  };
  // binary data travels as text so any web host will serve it
  const bytes = async (u) => {
    const a = atob((await load(u + '.json', 'json')).d),
      o = new Uint8Array(a.length);
    for (let i = 0; i < a.length; i++) o[i] = a.charCodeAt(i);
    return o.buffer;
  };
  const picture = async (u) => {
    const url = URL.createObjectURL(await load(u, 'blob'));
    try {
      const im = new Image();
      im.src = url;
      await im.decode();
      return im;
    } finally {
      setTimeout(() => URL.revokeObjectURL(url), 4000);
    }
  };

  // ---------- places to stand ----------
  const VIEW = {
    // direction to face on arrival: yaw 0 looks at the fireplace
    entry: { yaw: 0, pitch: 0.06 },
    desk: { yaw: 0, pitch: -0.16 },
    hearth: { yaw: 0, pitch: -0.3 },
    letters: { yaw: 2.29, pitch: -0.42 },
    scope: { yaw: 1.3, pitch: 0.02 },
    gallery: { yaw: 0.2, pitch: -0.08 },
  };
  let NODES, BAYS;
  const rooms = {},
    W = 384,
    H = 192;
  let here = null,
    pos = new T.Vector3(),
    yaw = 0,
    pitch = 0.06,
    trip = null,
    turnTo = null,
    entered = false,
    ready = false;

  // Look the picture up by direction for every pixel, so straight beams stay straight.
  const paint = (t) => {
    const u = { map: { value: t }, a: { value: 1 } },
      m = new T.ShaderMaterial({
        uniforms: u,
        side: T.DoubleSide,
        transparent: true,
        vertexShader:
          'varying vec3 p;void main(){p=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
        fragmentShader:
          'precision highp float;uniform sampler2D map;uniform float a;varying vec3 p;void main(){vec3 d=normalize(p);gl_FragColor=vec4(texture2D(map,vec2(atan(d.x,-d.z)/6.2831853+.5,asin(clamp(d.y,-1.,1.))/3.14159265+.5)).rgb,a);}',
      });
    Object.defineProperty(m, 'opacity', {
      get: () => u.a.value,
      set: (v) => {
        if (m.uniforms) u.a.value = v;
      },
    });
    return m;
  };
  const order = (m) => {
    m.onBeforeRender = (r) => r.clearDepth();
    return m;
  };
  async function room(k) {
    if (rooms[k]) {
      rooms[k].used = performance.now();
      return rooms[k];
    }
    const [im, buf] = await Promise.all([picture('pano_' + k + '.jpg'), bytes('depth_' + k)]);
    if (rooms[k]) return rooms[k];
    const q = new Uint16Array(buf),
      n = (W + 1) * (H + 1),
      p = new Float32Array(n * 3),
      uv = new Float32Array(n * 2),
      ix = new Uint32Array(W * H * 6);
    for (let j = 0, i = 0; j <= H; j++)
      for (let c = 0; c <= W; c++, i++) {
        const e = PI / 2 - (PI * j) / H,
          f = (c / W - 0.5) * 2 * PI,
          d = q[i] / 1000;
        p[i * 3] = Math.sin(f) * Math.cos(e) * d;
        p[i * 3 + 1] = Math.sin(e) * d;
        p[i * 3 + 2] = -Math.cos(f) * Math.cos(e) * d;
        uv[i * 2] = c / W;
        uv[i * 2 + 1] = 1 - j / H;
      }
    for (let j = 0, i = 0; j < H; j++)
      for (let c = 0; c < W; c++) {
        const a = j * (W + 1) + c,
          b = a + W + 1;
        ix.set([a, b, a + 1, b, b + 1, a + 1], i);
        i += 6;
      }
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.BufferAttribute(p, 3));
    g.setAttribute('uv', new T.BufferAttribute(uv, 2));
    g.setIndex(new T.BufferAttribute(ix, 1));
    const max = rend.capabilities.maxTextureSize;
    let src = im;
    if (max < im.width) {
      src = document.createElement('canvas');
      src.width = max;
      src.height = max / 2;
      src.getContext('2d').drawImage(im, 0, 0, max, max / 2);
    }
    const t = new T.Texture(src);
    t.generateMipmaps = false;
    t.minFilter = T.LinearFilter;
    t.wrapS = T.RepeatWrapping;
    t.needsUpdate = true;
    const m = order(new T.Mesh(g, paint(t)));
    m.position.copy(V(...NODES[k]));
    m.frustumCulled = false;
    m.visible = false;
    scene.add(m);
    rend.initTexture(t);
    const r = (rooms[k] = { m, t, g, k, used: performance.now() });
    // keep the phone's memory small: only the three most recent rooms stay loaded
    const olds = Object.values(rooms)
      .filter((o) => o !== r && o.k !== here && o.k !== trip?.from && o.k !== trip?.to)
      .sort((a, b) => b.used - a.used);
    for (const o of olds.slice(1)) {
      scene.remove(o.m);
      o.t.dispose();
      o.g.dispose();
      o.m.material.dispose();
      delete rooms[o.k];
    }
    return r;
  }
  let asked = 0;
  async function go(k, look, done) {
    if (!NODES[k]) return;
    const view = look || VIEW[k];
    if (k === here && !trip) {
      face(view.yaw, view.pitch, done);
      return;
    }
    const me = ++asked;
    L.waiting(true);
    let r;
    try {
      r = await room(k);
    } catch {
      L.waiting(false);
      L.toast('That part of the library didn’t load. Check your connection and try again.');
      return;
    }
    L.waiting(false);
    if (me !== asked) return;
    if (trip) finish();
    if (k === here) {
      face(view.yaw, view.pitch, done);
      return;
    }
    const a = rooms[here],
      b = r,
      p0 = pos.clone(),
      p1 = V(...NODES[k]),
      y0 = yaw,
      q0 = pitch,
      y1 = near(y0, view.yaw);
    a.m.renderOrder = 1;
    b.m.renderOrder = 0;
    b.m.visible = true;
    b.m.material.opacity = 1;
    turnTo = null;
    // the stairs and gallery take a gentle curve instead of cutting through the floor
    const climb = Math.abs(p1.y - p0.y) > 1,
      mid = p0.clone().lerp(p1, 0.5);
    if (climb) {
      mid.x *= 0.3;
      mid.z *= 0.3;
      mid.y = Math.max(p0.y, p1.y) + 0.2;
    }
    trip = {
      from: here,
      to: k,
      t: 0,
      dur: still ? 0.35 : clamp(p0.distanceTo(p1) / 3.6, 1.5, 3),
      done,
      run(t) {
        const s = ease(t);
        if (!still) {
          if (climb) {
            const u = 1 - s;
            pos
              .set(0, 0, 0)
              .addScaledVector(p0, u * u)
              .addScaledVector(mid, 2 * u * s)
              .addScaledVector(p1, s * s);
          } else pos.lerpVectors(p0, p1, s);
        }
        yaw = y0 + (y1 - y0) * s;
        pitch = q0 + (view.pitch - q0) * s;
        a.m.material.opacity = 1 - ease(clamp((t - 0.22) / 0.56, 0, 1));
      },
    };
  }
  function finish() {
    const t = trip;
    trip = null;
    here = t.to;
    pos.copy(V(...NODES[here]));
    for (const r of Object.values(rooms)) {
      r.m.visible = r.k === here;
      r.m.material.opacity = 1;
      r.m.renderOrder = 0;
    }
    L.arrived(here);
    const d = t.done;
    if (d) d();
  }
  function face(y, p, done) {
    turnTo = { y0: yaw, p0: pitch, y1: near(yaw, y), p1: p, t: 0, dur: still ? 0.01 : 1.1, done };
  }

  // ---------- live things drawn over the picture ----------
  // Depth is nudged toward the eye so nothing sinks into the approximate room shape.
  const NUDGE =
    'vec4 nq=mvPosition;nq.xyz*=1.-min(.55/length(nq.xyz),.3);vec4 nc=projectionMatrix*nq;gl_Position.z=nc.z/nc.w*gl_Position.w;';
  const nudge = (m) => {
    m.onBeforeCompile = (s) => {
      s.vertexShader = s.vertexShader.replace(
        '#include <project_vertex>',
        '#include <project_vertex>\n' + NUDGE,
      );
    };
    return m;
  };
  const time = { value: 0 },
    px = { value: 900 };
  function motes(n, fill, body, size = 1) {
    const p = new Float32Array(n * 3),
      c = new Float32Array(n * 3),
      s = new Float32Array(n * 2);
    for (let i = 0; i < n; i++) {
      const [a, col, z] = fill(i);
      p.set(a, i * 3);
      c.set(col, i * 3);
      s.set([z * size, Math.random()], i * 2);
    }
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.BufferAttribute(p, 3));
    g.setAttribute('col', new T.BufferAttribute(c, 3));
    g.setAttribute('s', new T.BufferAttribute(s, 2));
    const m = new T.Points(
      g,
      new T.ShaderMaterial({
        uniforms: { t: time, k: px, dim: { value: 1 } },
        transparent: true,
        depthWrite: false,
        blending: T.AdditiveBlending,
        vertexShader: `attribute vec3 col;attribute vec2 s;uniform float t,k,dim;varying vec3 c;void main(){vec3 p=position;float w=.62+.38*sin(t*(.5+s.y*1.9)+s.y*40.);float a=1.;${body || ''}c=col*w*a*dim;vec4 mvPosition=modelViewMatrix*vec4(p,1.);gl_PointSize=clamp(s.x*k/-mvPosition.z,1.6,90.);gl_Position=projectionMatrix*mvPosition;${NUDGE}}`,
        fragmentShader:
          'varying vec3 c;void main(){float d=length(gl_PointCoord-.5)*2.;float a=max(0.,1.-d);gl_FragColor=vec4(c*(pow(a,5.)*1.5+pow(a,2.)*.35),1.);}',
      }),
    );
    m.frustumCulled = false;
    m.renderOrder = 5;
    scene.add(m);
    return m;
  }
  const gold = [1, 0.72, 0.34],
    warm = [1, 0.9, 0.7],
    teal = [0.4, 1, 0.95],
    gauss = () => (Math.random() + Math.random() + Math.random() - 1.5) * 0.8;
  motes(
    420,
    () => {
      const y = (Math.random() - 0.5) * 18,
        x = 1.7 * Math.sin(y * 0.62) + gauss() * 1.1;
      return [
        [x, 11.2 + Math.random() * 0.9 - Math.abs(x) * 0.22, -y],
        Math.random() < 0.75 ? gold : warm,
        0.05 + Math.random() * 0.07,
      ];
    },
    'w*=w;',
  );
  motes(
    90,
    () => [[0, 0, 0], gold, 0.012 + Math.random() * 0.02],
    'float h=fract(s.y*7.+t*.05*(1.+s.y));float an=h*9.+.4+s.y*.8;float r=.05+.34*h*(1.-.35*h)+s.y*.05;p=vec3(cos(an)*r,1.06+h*1.2,-.48-sin(an)*r*.7);a=smoothstep(0.,.1,h)*(1.-smoothstep(.7,1.,h))*1.5;',
  );
  motes(
    26,
    () => [[0, 0, 0], [1, 0.45, 0.12], 0.01 + Math.random() * 0.012],
    'float h=fract(s.y*5.+t*.22*(.6+s.y));p=vec3((s.y-.5)*.7+sin(h*9.+s.y*20.)*.05,.3+h*1.1,-11.25);a=(1.-h)*1.6;',
  );
  // dust in the light
  motes(
    120,
    () => [
      [(Math.random() - 0.5) * 11, 0.4 + Math.random() * 5, (Math.random() - 0.5) * 20],
      [1, 0.85, 0.6],
      0.012 + Math.random() * 0.014,
    ],
    'p.x+=sin(t*.09+s.y*30.)*.6;p.y+=sin(t*.07+s.y*50.)*.5;a=.4;',
  );

  // ---------- creatures of starlight ----------
  const spirits = {};
  async function wake() {
    const buf = await bytes('spirits'),
      at = { cat: [0, 5200], owl: [46800, 5200], dragon: [93600, 8000] };
    for (const k in at) {
      const [o, n] = at[k],
        p = new Int16Array(buf, o, n * 3),
        nr = new Int8Array(buf, o + n * 6, n * 3),
        g = new T.BufferGeometry(),
        s = new Float32Array(n);
      for (let i = 0; i < n; i++) s[i] = Math.random();
      g.setAttribute('position', new T.BufferAttribute(p, 3, true));
      g.setAttribute('normal', new T.BufferAttribute(nr, 3, true));
      g.setAttribute('s', new T.BufferAttribute(s, 1));
      const u = {
        t: time,
        k: px,
        hop: { value: 0 },
        tint: {
          value: new T.Color(
            ...(k === 'dragon' ? [0.34, 0.62, 0.68] : k === 'owl' ? [0.85, 0.9, 1] : [1, 0.8, 0.48]),
          ),
        },
        z: { value: k === 'dragon' ? 0.036 : 0.0115 },
        wave: { value: k === 'dragon' ? 1 : 0 },
      };
      const m = new T.Points(
        g,
        new T.ShaderMaterial({
          uniforms: u,
          transparent: true,
          depthWrite: false,
          blending: T.AdditiveBlending,
          vertexShader: `attribute float s;uniform float t,k,hop,z,wave;uniform vec3 tint;varying vec3 c;void main(){vec3 p=position;p.y*=1.+.014*sin(t*1.6);p+=vec3(sin(t*.8+s*60.),cos(t*.7+s*90.),sin(t*.9+s*30.))*(.0022+hop*.05*s);
        if(wave>.5){p.z+=sin(p.x*6.+t*1.4)*.05;p.y+=sin(p.x*5.-t*1.1)*.035;}
        vec4 mvPosition=modelViewMatrix*vec4(p,1.);vec3 n=normalMatrix*normal;float l=length(n);float f=l<.2?1.:pow(1.-abs(dot(n/l,normalize(mvPosition.xyz))),1.5)*.85+.13;
        c=mix(tint,vec3(1.,.95,.85),s*s*.6)*f*(.55+.45*sin(t*(1.+s*3.)+s*70.))*(1.+hop*1.5);float w=z*(.6+s)*k/-mvPosition.z;c*=clamp(w*w/2.2,.05,1.);gl_PointSize=clamp(w,1.3,16.);gl_Position=projectionMatrix*mvPosition;${NUDGE}}`,
          fragmentShader:
            'varying vec3 c;void main(){float a=max(0.,1.-length(gl_PointCoord-.5)*2.);gl_FragColor=vec4(c*(a*a*1.25),1.);}',
        }),
      );
      m.frustumCulled = false;
      m.renderOrder = 6;
      m.visible = false;
      scene.add(m);
      spirits[k] = m;
    }
    spirits.cat.position.copy(V(0, 8.05, 0.61));
    spirits.cat.rotation.y = 0.5;
    spirits.cat.scale.setScalar(0.52);
    spirits.owl.position.copy(V(-0.83, 0.7, 1.09));
    spirits.owl.rotation.y = 0.5;
    spirits.owl.scale.setScalar(0.46);
    spirits.dragon.scale.setScalar(3.6);
  }
  // ---------- treasures on the desk ----------
  const things = {};
  const TH = {
    candle: [-0.42, 0.12, 0.3],
    potion: [0.5, 0.1, 0.27],
    yarn: [-0.62, 0.3, 0.3],
    orb: [0.62, 0.42, 0.3],
  };
  async function treasures() {
    for (const k in TH) {
      const im = await picture(k + '.webp'),
        t = new T.Texture(im);
      t.needsUpdate = true;
      const m = new T.Sprite(nudge(new T.SpriteMaterial({ map: t, transparent: true, depthWrite: false })));
      const [x, y, s] = TH[k];
      m.center.set(0.5, 0.16);
      m.position.copy(V(x, y, 0.957));
      m.scale.set(s, s, 1);
      m.renderOrder = 4;
      m.visible = false;
      scene.add(m);
      things[k] = m;
    }
  }

  // ---------- her covers on the shelves ----------
  const cases = [],
    CX = 0.39,
    CW = 0.29,
    CH = 0.43,
    ROWS = [2.576, 2.096, 1.616, 1.136],
    X0 = -0.6,
    Z0 = 1.12,
    ZH = 1.95,
    PXM = 420;
  function bookcases() {
    for (const b of BAYS) {
      const c = document.createElement('canvas');
      c.width = 1.2 * PXM;
      c.height = ZH * PXM;
      const t = new T.Texture(c);
      t.anisotropy = 8;
      const m = new T.Mesh(
        new T.PlaneGeometry(1.2, ZH),
        nudge(new T.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false, side: T.DoubleSide })),
      );
      const [nx, ny] = b.n;
      m.position.copy(V(b.p[0] + nx * 0.38, b.p[1] + ny * 0.38, Z0 + ZH / 2));
      m.rotation.y = Math.atan2(nx, -ny);
      m.renderOrder = 3;
      m.visible = false;
      scene.add(m);
      cases.push({ b, c, t, m, sig: '' });
    }
  }
  const TONE = [0.98, 0.8, 0.66, 0.56];
  async function stock() {
    if (!ready) return;
    const all = L.books();
    for (const s of cases) {
      const bs = L.shelfOf(L.GENRES[s.b.g], all).slice(0, 12),
        sig = bs.map((b) => b.id + b.title + b.author + (b.cv || '')).join('|');
      if (sig === s.sig) continue;
      s.sig = sig;
      const im = await Promise.all(bs.map((b) => L.coverImage(b)));
      if (s.sig !== sig) continue;
      const g = s.c.getContext('2d');
      g.clearRect(0, 0, s.c.width, s.c.height);
      im.forEach((i, k) => {
        if (!i) return;
        const r = (k / 3) | 0,
          a = clamp(i.width / i.height, 0.5, 1),
          h = Math.min(CH, 0.31 / a) * PXM,
          w = h * a,
          x = (0.6 + ((k % 3) - 1) * CX) * PXM - w / 2,
          y = (Z0 + ZH - ROWS[r]) * PXM - h;
        g.save();
        g.shadowColor = 'rgba(0,0,0,.85)';
        g.shadowBlur = 12;
        g.shadowOffsetX = 5;
        g.shadowOffsetY = 1;
        g.drawImage(i, x, y, w, h);
        g.restore();
        g.fillStyle = `rgba(28,12,3,${1 - TONE[r]})`;
        g.fillRect(x, y, w, h);
        const e = g.createLinearGradient(x, 0, x + w, 0);
        e.addColorStop(0, 'rgba(255,220,170,.28)');
        e.addColorStop(0.05, 'rgba(0,0,0,.3)');
        e.addColorStop(0.1, 'rgba(0,0,0,0)');
        g.fillStyle = e;
        g.fillRect(x, y, w, h);
      });
      s.t.needsUpdate = true;
      s.m.visible = im.length > 0;
    }
  }
  // ---------- her stars ----------
  let stars = null,
    lines = null,
    starList = [],
    gazing = false;
  function sow() {
    const list = L.books(),
      f = (s, k) => {
        const v = Math.sin((L.hash(s) % 99991) * k) * 43758.5;
        return v - Math.floor(v);
      };
    for (const o of [stars, lines])
      if (o) {
        scene.remove(o);
        o.geometry.dispose();
        o.material.dispose();
      }
    stars = lines = null;
    starList = [];
    if (!list.length) return;
    // each genre is its own constellation in its own patch of sky
    const by = {};
    for (const b of list) (by[b.genre] = by[b.genre] || []).push(b);
    const seg = [];
    for (const g in by) {
      const i = L.GENRES.indexOf(g),
        a = (i / 12) * 2 * PI + 0.3,
        cx = Math.cos(a) * 5.2,
        cy = Math.sin(a) * 8.2;
      by[g].sort((a, b) => a.at - b.at);
      const done = [];
      by[g].forEach((b, n) => {
        const r = 0.3 + Math.sqrt(n) * Math.min(0.62, 4.2 / Math.sqrt(by[g].length)),
          t = n * 2.4 + i,
          p = [
            cx + Math.cos(t) * r + (f(b.id, 1.3) - 0.5) * 0.7,
            19 + f(b.id, 2.1) * 1.5,
            -(cy + Math.sin(t) * r + (f(b.id, 3.7) - 0.5) * 0.7),
          ];
        starList.push({ b, p });
        let m = null,
          md = 1e9;
        for (const o of done) {
          const d = (o[0] - p[0]) ** 2 + (o[2] - p[2]) ** 2;
          if (d < md) {
            md = d;
            m = o;
          }
        }
        if (m) seg.push(...m, ...p);
        done.push(p);
      });
    }
    stars = motes(
      starList.length,
      (i) => [
        starList[i].p,
        L.tier(starList[i].b.roll) === 4 ? gold : L.tier(starList[i].b.roll) === 3 ? [0.8, 0.7, 1] : teal,
        0.42 + L.tier(starList[i].b.roll) * 0.06,
      ],
      'w=.8+.2*w;',
    );
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(seg, 3));
    lines = new T.LineSegments(
      g,
      new T.LineBasicMaterial({
        color: 0x9fe8e0,
        transparent: true,
        opacity: 0,
        blending: T.AdditiveBlending,
        depthWrite: false,
      }),
    );
    lines.frustumCulled = false;
    lines.renderOrder = 4;
    scene.add(lines);
  }
  function update() {
    if (!ready) return;
    const n = L.books().length;
    if (spirits.cat) {
      spirits.cat.visible = n >= 3;
      spirits.owl.visible = n >= 18;
      spirits.dragon.visible = n >= 100;
    }
    if (things.orb) {
      things.candle.visible = n >= 1;
      things.potion.visible = n >= 5;
      things.yarn.visible = n >= 8;
      things.orb.visible = n >= 12;
    }
    sow();
    stock();
  }

  // ---------- looking, tapping ----------
  let dn = null,
    vx = 0,
    vy = 0;
  canvas.addEventListener('pointerdown', (e) => {
    if (dn) return;
    dn = {
      id: e.pointerId,
      x: e.clientX,
      y: e.clientY,
      lx: e.clientX,
      ly: e.clientY,
      t: performance.now(),
      m: 0,
    };
    vx = vy = 0;
    try {
      canvas.setPointerCapture(e.pointerId);
    } catch {}
  });
  canvas.addEventListener('pointermove', (e) => {
    if (!dn || e.pointerId !== dn.id) return;
    const k = (cam.fov * PI) / 180 / canvas.clientHeight,
      dx = (e.clientX - dn.lx) * k,
      dy = (e.clientY - dn.ly) * k;
    dn.lx = e.clientX;
    dn.ly = e.clientY;
    dn.m = Math.max(dn.m, Math.hypot(e.clientX - dn.x, e.clientY - dn.y));
    if (dn.m > 7 && !trip) {
      turnTo = null;
      yaw += dx;
      pitch = clamp(pitch + dy, -1.35, 1.5);
      vx = dx;
      vy = dy;
      L.looked();
    }
  });
  const lift = (e) => {
    if (!dn || e.pointerId !== dn.id) return;
    const d = dn;
    dn = null;
    if (e.type === 'pointerup' && d.m <= 7 && performance.now() - d.t < 700) tap(e.clientX, e.clientY);
  };
  canvas.addEventListener('pointerup', lift);
  canvas.addEventListener('pointercancel', lift);
  const keys = {};
  addEventListener('keydown', (e) => {
    if (L.busy() || e.target.closest?.('input,textarea,select')) return;
    if (/^Arrow/.test(e.key)) {
      keys[e.key] = 1;
      turnTo = null;
      e.preventDefault();
    }
  });
  addEventListener('keyup', (e) => delete keys[e.key]);
  addEventListener('blur', () => {
    for (const k in keys) delete keys[k];
  });
  const ray = new T.Raycaster(),
    ndc = new T.Vector2(),
    v3 = new T.Vector3();
  const project = (p) => {
    v3.copy(p).project(cam);
    return v3.z > 1 ? null : [((v3.x + 1) / 2) * canvas.clientWidth, ((1 - v3.y) / 2) * canvas.clientHeight];
  };
  // distance from the eye to the room along a ray, read straight from the depth map
  function reach(dir) {
    const g = rooms[here].g.attributes.position,
      e = Math.asin(clamp(dir.y, -1, 1)),
      f = Math.atan2(dir.x, -dir.z),
      j = Math.round(((PI / 2 - e) / PI) * H),
      c = Math.round((f / 2 / PI + 0.5) * W),
      i = j * (W + 1) + c;
    return Math.hypot(g.getX(i), g.getY(i), g.getZ(i));
  }
  function tap(cx, cy) {
    if (trip || !here) return;
    const r = canvas.getBoundingClientRect(),
      x = cx - r.left,
      y = cy - r.top;
    ndc.set((x / r.width) * 2 - 1, 1 - (y / r.height) * 2);
    ray.setFromCamera(ndc, cam);
    const d = ray.ray.direction,
      near2 = (p, rad) => {
        const s = project(p);
        return s && Math.hypot(s[0] - x, s[1] - y) < rad;
      };
    const seen = (p) => {
      v3.copy(p).sub(pos);
      const l = v3.length();
      return reach(v3.divideScalar(l)) > l - 0.7;
    };
    for (const k in spirits) {
      const m = spirits[k];
      if (!m.visible) continue;
      const c = m.position.clone();
      c.y += 0.28 * m.scale.y * (k === 'dragon' ? 0.7 : 1);
      if (
        near2(
          c,
          clamp(
            (((0.55 * m.scale.x * px.value) / Math.max(1, c.distanceTo(pos))) * 0.6) / rend.getPixelRatio(),
            28,
            130,
          ),
        ) &&
        seen(c)
      ) {
        m.material.uniforms.hop.value = 1;
        L.creature(k);
        return;
      }
    }
    if (here === 'desk' || here === 'hearth')
      for (const k in things) {
        const m = things[k];
        if (m.visible && here === 'desk') {
          const c = m.position.clone();
          c.y += 0.1;
          if (near2(c, 34)) {
            L.creature(k);
            return;
          }
        }
      }
    if (d.y > 0.25) {
      let b = null,
        bd = 34;
      for (const s of starList) {
        const q = project(v3.set(...s.p).clone());
        if (q) {
          const l = Math.hypot(q[0] - x, q[1] - y);
          if (l < bd) {
            bd = l;
            b = s.b;
          }
        }
      }
      if (b) {
        L.open(b);
        return;
      }
    }
    const l = reach(d),
      p = pos.clone().addScaledVector(d, l),
      fx = p.x,
      fy = -p.z,
      z = p.y;
    if (l > 30) {
      if (here !== 'scope') return;
      return;
    }
    if (z < 4)
      for (const b of BAYS) {
        const dx = fx - b.p[0],
          dy = fy - b.p[1],
          n = dx * b.n[0] + dy * b.n[1],
          t = Math.abs(dx * b.n[1] - dy * b.n[0]);
        if (n < 0.95 && n > -0.4 && t < 1.15 && z > 0.1) {
          face(Math.atan2(-(b.p[0] - pos.x), b.p[1] + pos.z), 0, () => L.shelf(L.GENRES[b.g]));
          return;
        }
      }
    if (Math.hypot(fx, fy - 0.5) < 1.35 && z < 2.6) {
      if (here === 'desk') L.add();
      else go('desk');
      return;
    }
    if (Math.hypot(fx + 2.7, fy + 6.95) < 0.95 && z < 1.7) {
      if (here === 'letters') L.letters();
      else go('letters');
      return;
    }
    let best = null,
      bd = 1e9;
    for (const k in NODES) {
      const n = NODES[k],
        up = n[2] > 3 === z > 3.6;
      const q = Math.hypot(n[0] - fx, n[1] - fy) + (up ? 0 : 20);
      if (k !== here && q < bd) {
        bd = q;
        best = k;
      }
    }
    const cur = NODES[here],
      mine = Math.hypot(cur[0] - fx, cur[1] - fy) + (cur[2] > 3 === z > 3.6 ? 0 : 20);
    if (best && bd < mine + 0.4) go(best);
  }

  // ---------- signposts: small labels that float over things to do ----------
  const POSTS = [
    {
      at: [0, 0.5, 2.42],
      text: 'Shelve a book',
      from: ['entry', 'desk'],
      act: () => (here === 'desk' ? L.add() : go('desk', null, () => L.add())),
    },
    {
      at: [-2.7, -6.95, 1.42],
      text: 'Letters from Eden',
      from: ['entry', 'letters', 'desk'],
      act: () => (here === 'letters' ? L.letters() : go('letters', null, () => L.letters())),
    },
    { at: [0, 10.9, 2.35], text: 'Sit by the fire', from: ['desk'], act: () => go('hearth') },
    {
      at: [3.0, -7.4, 1.5],
      text: 'Up to the gallery',
      from: ['entry', 'letters', 'desk'],
      act: () => go('gallery'),
    },
    {
      at: [0, 10.7, 5.6],
      text: 'The telescope',
      from: ['gallery', 'scope'],
      act: () => (here === 'scope' ? gaze(true) : go('scope')),
    },
    { at: [0, -2, 0.3], text: 'Down to the hall', from: ['gallery', 'scope'], act: () => go('desk') },
    { at: [0, 0, 0.2], text: 'Back to the desk', from: ['hearth'], act: () => go('desk') },
  ];
  for (const s of POSTS) {
    const b = (s.el = document.createElement('button'));
    b.className = 'post';
    b.textContent = s.text;
    b.hidden = true;
    b.onclick = () => {
      if (!trip) s.act();
    };
    $('posts').append(b);
  }
  function signs() {
    const show = entered && !trip && !gazing && !L.busy();
    for (const s of POSTS) {
      let q = null;
      if (show && s.from.includes(here)) q = project(V(...s.at));
      const on =
        q && q[0] > -40 && q[0] < canvas.clientWidth + 40 && q[1] > 60 && q[1] < canvas.clientHeight - 90;
      if (s.el.hidden === !!on) s.el.hidden = !on;
      if (on)
        s.el.style.transform = `translate(${q[0].toFixed(1)}px,${q[1].toFixed(1)}px) translate(-50%,-50%)`;
    }
  }
  function gaze(on) {
    gazing = on;
    $('sky').hidden = !on;
    document.body.classList.toggle('gaze', on);
    if (on) {
      face(2.75, 0.88);
      L.gazing();
    }
  }

  // ---------- loop ----------
  let ratio = Math.min(devicePixelRatio || 1, 2);
  function size() {
    const w = canvas.clientWidth || 1,
      h = canvas.clientHeight || 1;
    rend.setPixelRatio(ratio);
    rend.setSize(w, h, false);
    cam.aspect = w / h;
    cam.fov = w < h ? 74 : 60;
    cam.updateProjectionMatrix();
    px.value = (h * ratio) / (2 * Math.tan((cam.fov * PI) / 360));
  }
  const watch = new ResizeObserver(size);
  watch.observe(canvas);
  let last = 0,
    slow = 0,
    nf = 0;
  function frame(now) {
    requestAnimationFrame(frame);
    if (document.hidden || L.covered() || !here) {
      last = now;
      return;
    }
    const raw = now - last,
      dt = Math.min(0.05, raw / 1000 || 0.016);
    last = now;
    time.value = still ? 5 : now / 1000;
    if (trip) {
      const k = trip;
      k.t += dt;
      k.run(Math.min(1, k.t / k.dur));
      if (k.t >= k.dur) finish();
    } else if (turnTo) {
      const k = turnTo;
      k.t += dt;
      const s = ease(Math.min(1, k.t / k.dur));
      yaw = k.y0 + (k.y1 - k.y0) * s;
      pitch = k.p0 + (k.p1 - k.p0) * s;
      if (k.t >= k.dur) {
        turnTo = null;
        if (k.done) k.done();
      }
    } else {
      if (!dn) {
        yaw += vx;
        pitch = clamp(pitch + vy, -1.35, 1.5);
        vx *= 0.93;
        vy *= 0.93;
      }
      const r = 1.3 * dt;
      if (keys.ArrowLeft) yaw += r;
      if (keys.ArrowRight) yaw -= r;
      if (keys.ArrowUp) pitch = clamp(pitch + r, -1.35, 1.5);
      if (keys.ArrowDown) pitch = clamp(pitch - r, -1.35, 1.5);
    }
    cam.position.copy(pos);
    cam.rotation.set(pitch, yaw + (entered || still ? 0 : Math.sin(now / 7000) * 0.12), 0);
    const t = time.value;
    for (const k in spirits) {
      const u = spirits[k].material.uniforms.hop;
      if (u.value > 0) u.value = Math.max(0, u.value - dt * 0.7);
    }
    if (spirits.dragon) {
      const a = t * 0.11,
        m = spirits.dragon;
      m.position.set(Math.cos(a) * 2.6, 5.9 + Math.sin(t * 0.35) * 0.35, Math.sin(a) * 5.4);
      m.rotation.y = Math.atan2(-Math.cos(a) * 5.4, -Math.sin(a) * 2.6);
    }
    if (lines) lines.material.opacity += ((gazing ? 0.34 : 0) - lines.material.opacity) * Math.min(1, dt * 2);
    cam.updateMatrixWorld();
    signs();
    rend.render(scene, cam);
    if (raw < 250) {
      slow += raw;
      if (++nf === 60) {
        if (slow / nf > 30 && ratio > 1) {
          ratio = Math.max(1, ratio * 0.8);
          size();
        }
        slow = nf = 0;
      }
    }
  }
  canvas.addEventListener('webglcontextlost', (e) => {
    e.preventDefault();
    L.toast('The view needs a refresh. Your books are safe.');
  });

  L.hall = {
    go,
    update,
    gaze,
    enter() {
      entered = true;
      if (!still) go('desk', { yaw: 0, pitch: -0.02 });
    },
    reveal() {
      entered = true;
    },
    toShelf(g, done) {
      const b = BAYS.find((b) => L.GENRES[b.g] === g);
      face(Math.atan2(-(b.p[0] - pos.x), b.p[1] + pos.z), 0, done);
    },
    state: () => ({ here, yaw, pitch, entered, trip: !!trip }),
    look(y, p) {
      yaw = y;
      pitch = p;
      turnTo = null;
    },
    tap,
  };
  (async () => {
    const plan = await load('plan.json', 'json');
    NODES = plan.nodes;
    BAYS = plan.bays;
    await room('entry');
    here = 'entry';
    pos.copy(V(...NODES.entry));
    rooms.entry.m.visible = true;
    size();
    bookcases();
    ready = true;
    canvas.classList.add('on');
    requestAnimationFrame(frame);
    L.ready();
    update();
    await Promise.allSettled([wake(), treasures()]);
    update();
    room('desk').catch(() => {});
  })().catch((e) => {
    console.error(e);
    L.failed();
  });
}
