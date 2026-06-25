import { useState, useEffect, useRef, useCallback } from "react";
import * as THREE from "three";

// ─── CSS ────────────────────────────────────────────────────
const CSS = `
@import url('https://fonts.googleapis.com/css2?family=Space+Grotesk:wght@300;400;500;600&family=Inter:wght@300;400;500&family=JetBrains+Mono:wght@300;400&display=swap');
*,*::before,*::after{box-sizing:border-box;margin:0;padding:0}
:root{
  --bg:#0b0c15;--fg:#f8f8fc;--el:#42e8ff;--neon:#c040ff;
  --muted:rgba(255,255,255,0.65);--bdr:rgba(255,255,255,0.08);
  --card:rgba(255,255,255,0.04);--sky:#bae6fd;
  --fd:'Space Grotesk',system-ui,sans-serif;
  --fs:'Inter',system-ui,sans-serif;
  --fm:'JetBrains Mono',monospace;
}
html{scroll-behavior:smooth}
body{background:var(--bg);color:var(--fg);font-family:var(--fs);-webkit-font-smoothing:antialiased;
  background-image:radial-gradient(ellipse 80% 50% at 50% -10%,rgba(90,70,200,.4),transparent 60%),
    radial-gradient(ellipse 60% 40% at 90% 30%,rgba(150,50,210,.18),transparent 70%)}
h1,h2,h3,h4{font-family:var(--fd);letter-spacing:-.02em}
a{text-decoration:none}
::selection{background:rgba(192,64,255,.4);color:#fff}
.glass{background:var(--card);backdrop-filter:blur(20px) saturate(140%);border:1px solid var(--bdr)}
@keyframes fadein{from{opacity:0;transform:translateY(40px)}to{opacity:1;transform:none}}
@keyframes ping{75%,100%{transform:scale(2);opacity:0}}
@keyframes bounce{0%,100%{transform:translateY(0)}50%{transform:translateY(6px)}}
@keyframes pulse{0%,100%{opacity:.6}50%{opacity:1}}
`;

// ─── Three helpers ───────────────────────────────────────────
function mkRenderer(canvas, alpha = true) {
  const r = new THREE.WebGLRenderer({ canvas, alpha, antialias: true });
  r.setSize(innerWidth, innerHeight);
  r.setPixelRatio(Math.min(devicePixelRatio, 1.5));
  return r;
}
function lights(scene) {
  scene.add(new THREE.AmbientLight(0xffffff, 0.5));
  const L = (c, i, p) => { const l = new THREE.DirectionalLight(c, i); l.position.set(...p); scene.add(l); };
  L(0xffffff, 3.5, [5, 6, 4]);
  L(0x7ab5ff, 1.2, [-4, -2, -3]);
  L(0xff88ee, 0.6, [0, -5, 2]);
}

// ─── Ambient Canvas ──────────────────────────────────────────
function AmbientCanvas() {
  const ref = useRef(null);
  useEffect(() => {
    const canvas = ref.current; if (!canvas) return;
    const renderer = mkRenderer(canvas);
    const scene = new THREE.Scene();
    const cam = new THREE.PerspectiveCamera(46, innerWidth / innerHeight, 0.1, 100);
    cam.position.set(0, 0, 6);
    lights(scene);
    const core = new THREE.Mesh(
      new THREE.IcosahedronGeometry(1.35, 4),
      new THREE.MeshStandardMaterial({ color: 0xe6edf5, metalness: 1, roughness: 0.08 })
    );
    core.position.z = -0.4;
    scene.add(core);
    const sg = new THREE.Group();
    for (let i = 0; i < 10; i++) {
      const a = i * 2.4, r = 2.6 + ((i * 31) % 100) / 60;
      const m = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.18 + ((i * 17) % 10) / 80, 0),
        new THREE.MeshStandardMaterial({ color: 0xcfd8e3, metalness: 1, roughness: 0.18 })
      );
      m.position.set(Math.cos(a) * r, Math.sin(i * .7) * 2.2, Math.sin(a) * r - 1.5);
      m.rotation.set(i * .3, i * .5, i * .2);
      sg.add(m);
    }
    scene.add(sg);
    const ptr = { x: 0, y: 0 };
    const mm = e => { ptr.x = (e.clientX / innerWidth) * 2 - 1; ptr.y = -(e.clientY / innerHeight) * 2 + 1; };
    window.addEventListener('mousemove', mm);
    let raf, prev = performance.now();
    (function tick() {
      raf = requestAnimationFrame(tick);
      const now = performance.now(), dt = Math.min((now - prev) / 1000, .05); prev = now;
      const t = now / 1000, scroll = Math.min(6, scrollY / Math.max(1, innerHeight)), k = Math.min(1, dt * 3);
      cam.position.x += (ptr.x * .9 - cam.position.x) * k;
      cam.position.y += (-scroll * .35 + ptr.y * .45 - cam.position.y) * k;
      cam.position.z += (6 - Math.min(scroll, 3) * .25 - cam.position.z) * k * .6;
      cam.lookAt(0, -scroll * .25, 0);
      core.rotation.y += dt * .18; core.rotation.x = Math.sin(t * .3) * .18;
      const s = core.scale.x + (1 + Math.sin(t * .9) * .04 - core.scale.x) * .1; core.scale.setScalar(s);
      core.position.y += (-scroll * .55 - core.position.y) * .06;
      sg.rotation.y += dt * .04;
      renderer.render(scene, cam);
    })();
    const rz = () => { cam.aspect = innerWidth / innerHeight; cam.updateProjectionMatrix(); renderer.setSize(innerWidth, innerHeight); };
    window.addEventListener('resize', rz);
    return () => { cancelAnimationFrame(raf); window.removeEventListener('mousemove', mm); window.removeEventListener('resize', rz); renderer.dispose(); };
  }, []);
  return <canvas ref={ref} style={{ position: 'fixed', inset: 0, zIndex: 0, pointerEvents: 'none' }} />;
}

// ─── Intro Screen ────────────────────────────────────────────
function IntroScreen({ onEnter }) {
  const cref = useRef(null);
  const st = useRef({ hold: 0, open: 0, holding: false, triggered: false, raf: 0, timer: 0 });
  const [pct, setPct] = useState(0);
  const [phase, setPhase] = useState('show');

  useEffect(() => {
    const canvas = cref.current; if (!canvas) return;
    const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
    renderer.setSize(innerWidth, innerHeight); renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    renderer.setClearColor(0x000000, 1);
    const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(38, innerWidth / innerHeight, .1, 100);
    cam.position.set(0, 0, 5.2);
    scene.add(new THREE.AmbientLight(0xffffff, .35));
    const L = (c, i, p) => { const l = new THREE.DirectionalLight(c, i); l.position.set(...p); scene.add(l); };
    L(0xffffff, 3.5, [5, 5, 5]); L(0x7aa2ff, 1.8, [-4, -2, -3]); L(0xe0c0ff, .8, [0, 3, -2]);
    const orb = new THREE.Mesh(new THREE.IcosahedronGeometry(1.2, 6), new THREE.MeshStandardMaterial({ color: 0xe8eaee, metalness: 1, roughness: .12 }));
    const inn = new THREE.Mesh(new THREE.IcosahedronGeometry(.55, 3), new THREE.MeshStandardMaterial({ color: 0xffffff, metalness: 0, roughness: 0, transparent: true, opacity: .12 }));
    scene.add(orb); scene.add(inn);
    const rg = new THREE.Group();
    [1.9, 2.3, 2.8].forEach((r, i) => {
      const m = new THREE.Mesh(new THREE.TorusGeometry(r, .005, 16, 140), new THREE.MeshBasicMaterial({ color: 0x9aa3b2, transparent: true, opacity: .35 - i * .08 }));
      m.rotation.x = Math.PI / 2 + i * .3; m.rotation.z = i * .5; rg.add(m);
    });
    scene.add(rg);
    const ptr = { x: 0, y: 0 };
    const mm = e => { ptr.x = (e.clientX / innerWidth) * 2 - 1; ptr.y = -(e.clientY / innerHeight) * 2 + 1; };
    window.addEventListener('mousemove', mm);
    let prev2 = performance.now(), raf2;
    (function tick() {
      raf2 = requestAnimationFrame(tick);
      const now = performance.now(), dt = Math.min((now - prev2) / 1000, .05); prev2 = now;
      const t = now / 1000, { hold, open } = st.current;
      const ov = Math.max(open, hold * .34), rv = Math.max(open, hold * .52);
      cam.position.x = THREE.MathUtils.lerp(cam.position.x, ptr.x * .4, Math.min(1, dt * 2));
      cam.position.y = THREE.MathUtils.lerp(cam.position.y, ptr.y * .3, Math.min(1, dt * 2));
      cam.position.z = THREE.MathUtils.lerp(cam.position.z, 5.2 - open * 1.8, Math.min(1, dt * 2.4));
      cam.lookAt(0, 0, 0);
      orb.rotation.y = THREE.MathUtils.lerp(orb.rotation.y, ptr.x * .6 + t * .15, Math.min(1, dt * 2.2));
      orb.rotation.x = THREE.MathUtils.lerp(orb.rotation.x, -ptr.y * .4 + Math.sin(t * .4) * .08, Math.min(1, dt * 2.2));
      orb.scale.setScalar(THREE.MathUtils.lerp(orb.scale.x, (1 + Math.sin(t * 1.1) * .025) * (1 + ov * 1.8), Math.min(1, dt * 3)));
      inn.rotation.y -= dt * .25; inn.rotation.z += dt * .15;
      inn.scale.setScalar(THREE.MathUtils.lerp(inn.scale.x, 1 - open * .9, Math.min(1, dt * 4)));
      rg.rotation.z += dt * .08; rg.rotation.x = Math.sin(t * .3) * .2;
      rg.scale.setScalar(THREE.MathUtils.lerp(rg.scale.x, 1 + rv * .6, Math.min(1, dt * 3)));
      renderer.render(scene, cam);
    })();
    const rz = () => { cam.aspect = innerWidth / innerHeight; cam.updateProjectionMatrix(); renderer.setSize(innerWidth, innerHeight); };
    window.addEventListener('resize', rz);
    return () => { cancelAnimationFrame(raf2); window.removeEventListener('mousemove', mm); window.removeEventListener('resize', rz); renderer.dispose(); };
  }, []);

  const trigger = useCallback(() => {
    if (st.current.triggered) return;
    st.current.triggered = true; st.current.open = 1;
    clearTimeout(st.current.timer); cancelAnimationFrame(st.current.raf);
    setPct(1); setPhase('exit');
    setTimeout(() => { setPhase('gone'); onEnter(); }, 1350);
  }, [onEnter]);

  const startHold = useCallback(() => {
    if (st.current.triggered) return;
    st.current.holding = true;
    const t0 = performance.now(), v0 = st.current.hold;
    clearTimeout(st.current.timer); st.current.timer = setTimeout(trigger, 780);
    cancelAnimationFrame(st.current.raf);
    const tick = now => {
      if (!st.current.holding || st.current.triggered) return;
      const p = Math.min(1, (now - t0) / 1050 + v0 * .3);
      const v = 1 - Math.pow(1 - p, 3);
      st.current.hold = v; setPct(v);
      if (p >= 1) { trigger(); return; }
      st.current.raf = requestAnimationFrame(tick);
    };
    st.current.raf = requestAnimationFrame(tick);
  }, [trigger]);

  const stopHold = useCallback(() => {
    if (st.current.triggered) return;
    st.current.holding = false; clearTimeout(st.current.timer); cancelAnimationFrame(st.current.raf);
    const sv = st.current.hold, st0 = performance.now();
    const tick = now => {
      if (st.current.holding || st.current.triggered) return;
      const k = Math.min(1, (now - st0) / 420), v = sv * (1 - k);
      st.current.hold = v; setPct(v);
      if (k < 1) st.current.raf = requestAnimationFrame(tick);
    };
    st.current.raf = requestAnimationFrame(tick);
  }, []);

  if (phase === 'gone') return null;
  const C = 2 * Math.PI * 44;
  return (
    <div onPointerDown={startHold} onPointerUp={stopHold} onPointerLeave={stopHold} onPointerCancel={stopHold}
      style={{ position: 'fixed', inset: 0, zIndex: 100, cursor: 'pointer', userSelect: 'none', opacity: phase === 'exit' ? 0 : 1, filter: phase === 'exit' ? 'blur(28px)' : 'none', transform: phase === 'exit' ? 'scale(1.06)' : 'scale(1)', transition: phase === 'exit' ? 'opacity 1.35s ease, filter 1.35s ease, transform 1.35s ease' : 'none' }}>
      <canvas ref={cref} style={{ position: 'absolute', inset: 0 }} />
      <div style={{ position: 'absolute', inset: 0, zIndex: 10, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', padding: '2rem 3rem', pointerEvents: 'none' }}>
        <div style={{ fontSize: 10, letterSpacing: '0.5em', color: `rgba(255,255,255,${.6 * (1 - pct)})`, textTransform: 'uppercase', fontFamily: 'var(--fm)', transition: 'opacity .3s' }}>ChainCraft Studio</div>
        <div style={{ textAlign: 'center', opacity: 1 - pct * .7, transition: 'opacity .3s' }}>
          <div style={{ fontSize: 11, letterSpacing: '0.4em', color: 'rgba(255,255,255,0.4)', textTransform: 'uppercase', marginBottom: 12, fontFamily: 'var(--fm)' }}>Hold to enter</div>
          <div style={{ position: 'relative', margin: '0 auto', width: 96, height: 96, borderRadius: '50%', border: '1px solid rgba(255,255,255,0.15)' }}>
            <svg width="96" height="96" viewBox="0 0 96 96" style={{ position: 'absolute', top: 0, left: 0, transform: 'rotate(-90deg)' }}>
              <circle cx="48" cy="48" r="44" fill="none" stroke="rgba(255,255,255,0.75)" strokeWidth="1.5" strokeLinecap="round" strokeDasharray={`${pct * C} ${C}`} />
            </svg>
            <div style={{ position: 'absolute', inset: 13, borderRadius: '50%', border: '1px solid rgba(255,255,255,0.1)' }} />
            <div style={{ position: 'absolute', left: '50%', top: '50%', width: 6, height: 6, transform: 'translate(-50%,-50%)', borderRadius: '50%', background: 'rgba(255,255,255,0.7)', boxShadow: '0 0 26px rgba(255,255,255,0.85)' }} />
          </div>
        </div>
        <div style={{ fontSize: 10, letterSpacing: '0.4em', color: `rgba(255,255,255,${.4 * (1 - pct)})`, textTransform: 'uppercase', fontFamily: 'var(--fm)', transition: 'opacity .3s' }}>v.2026 — Liquid Metal Interface</div>
      </div>
    </div>
  );
}

// ─── FadeUp hook ─────────────────────────────────────────────
function FU({ children, d = 0, style = {} }) {
  const ref = useRef(null);
  const [v, setV] = useState(false);
  useEffect(() => {
    const obs = new IntersectionObserver(([e]) => { if (e.isIntersecting) setV(true); }, { threshold: .05 });
    if (ref.current) obs.observe(ref.current);
    return () => obs.disconnect();
  }, []);
  return <div ref={ref} style={{ opacity: v ? 1 : 0, transform: v ? 'none' : 'translateY(40px)', transition: `opacity .9s cubic-bezier(.22,1,.36,1) ${d}s, transform .9s cubic-bezier(.22,1,.36,1) ${d}s`, ...style }}>{children}</div>;
}

// ─── ScrollUI ────────────────────────────────────────────────
function ScrollUI() {
  const [prg, setPrg] = useState(0);
  const [active, setActive] = useState(0);
  const ids = ['core', 'product', 'work', 'journey', 'contact'];
  const labels = ['Core', 'Product', 'Work', 'Journey', 'Contact'];
  useEffect(() => {
    const onS = () => setPrg(scrollY / Math.max(1, document.documentElement.scrollHeight - innerHeight));
    const obs = new IntersectionObserver(entries => entries.forEach(e => { if (e.isIntersecting) { const i = ids.indexOf(e.target.id); if (i >= 0) setActive(i); } }), { rootMargin: '-40% 0px -50% 0px' });
    ids.forEach(id => { const el = document.getElementById(id); if (el) obs.observe(el); });
    window.addEventListener('scroll', onS, { passive: true });
    return () => { window.removeEventListener('scroll', onS); obs.disconnect(); };
  }, []);
  return (
    <>
      <div style={{ position: 'fixed', top: 0, left: 0, right: 0, height: 2, background: 'rgba(255,255,255,0.8)', transformOrigin: '0%', transform: `scaleX(${prg})`, zIndex: 50, transition: 'transform .1s' }} />
      <div style={{ position: 'fixed', right: 24, top: '50%', transform: 'translateY(-50%)', zIndex: 40, display: 'flex', flexDirection: 'column', gap: 12 }}>
        {labels.map((n, i) => (
          <a key={n} href={`#${ids[i]}`} style={{ display: 'flex', alignItems: 'center', gap: 12, textDecoration: 'none', fontSize: 10, textTransform: 'uppercase', letterSpacing: '0.3em', color: 'rgba(255,255,255,0.8)' }}>
            <span style={{ opacity: active === i ? .8 : 0, transition: 'opacity .3s' }}>{n}</span>
            <span style={{ display: 'block', height: 1, width: active === i ? 40 : 20, background: active === i ? '#fff' : 'rgba(255,255,255,0.3)', transition: 'all .3s' }} />
          </a>
        ))}
      </div>
      <div style={{ position: 'fixed', top: 24, left: 24, zIndex: 40, fontSize: 10, fontFamily: 'var(--fm)', textTransform: 'uppercase', letterSpacing: '0.3em', color: 'rgba(255,255,255,0.85)' }}>
        ChainCraft<span style={{ color: 'rgba(255,255,255,0.3)' }}>.studio</span>
      </div>
    </>
  );
}

// ─── Section ─────────────────────────────────────────────────
function Sec({ id, index, label, children }) {
  return (
    <section id={id} style={{ position: 'relative', zIndex: 10, minHeight: '100vh', width: '100%', overflow: 'hidden', padding: '8rem 4rem', display: 'flex', flexDirection: 'column', justifyContent: 'center', borderTop: '1px solid rgba(255,255,255,0.05)' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 16, fontSize: 11, textTransform: 'uppercase', letterSpacing: '0.4em', color: 'rgba(255,255,255,0.7)', marginBottom: 40, fontFamily: 'var(--fm)' }}>
        <span>{index}</span><span style={{ height: 1, flex: 1, background: 'rgba(255,255,255,0.1)' }} /><span>{label}</span>
      </div>
      {children}
    </section>
  );
}

// ─── Live dot ────────────────────────────────────────────────
function Dot({ size = 6, color = 'rgb(52,211,153)', pingColor = 'rgba(52,211,153,.7)' }) {
  return (
    <span style={{ position: 'relative', display: 'inline-flex', width: size, height: size }}>
      <span style={{ position: 'absolute', inset: 0, borderRadius: '50%', background: pingColor, animation: 'ping 1s ease-out infinite' }} />
      <span style={{ position: 'relative', display: 'inline-block', width: size, height: size, borderRadius: '50%', background: color }} />
    </span>
  );
}

// ─── 01 Core ─────────────────────────────────────────────────
function CoreWorld() {
  return (
    <section id="core" style={{ position: 'relative', height: '100vh', width: '100%', overflow: 'hidden' }}>
      <div style={{ position: 'relative', zIndex: 10, height: '100%', display: 'flex', flexDirection: 'column', justifyContent: 'space-between', padding: '5rem 4rem 3rem' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11, textTransform: 'uppercase', letterSpacing: '0.4em', color: 'rgba(255,255,255,0.7)', fontFamily: 'var(--fm)' }}>
          <span>World 01 — The Core</span><span>CHAINCRAFT.STUDIO</span>
        </div>
        <h1 style={{ fontSize: 'clamp(2.8rem,7.5vw,6.5rem)', fontWeight: 300, lineHeight: .95, letterSpacing: '-.02em', maxWidth: '80vw', animation: 'fadein 1.2s cubic-bezier(.22,1,.36,1) both' }}>
          Building intelligent products{' '}
          <span style={{ fontStyle: 'italic', color: 'rgba(255,255,255,.85)' }}>for the next decade.</span>
        </h1>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <p style={{ maxWidth: 460, fontSize: '1rem', color: 'rgba(255,255,255,.85)', lineHeight: 1.6, animation: 'fadein .9s .3s both' }}>
            ChainCraft Studio — AI, Web3 and product engineering atelier. We architect systems where intelligence becomes the interface.
          </p>
          <div style={{ display: 'flex', alignItems: 'center', gap: 12, fontSize: 11, textTransform: 'uppercase', letterSpacing: '.3em', color: 'rgba(255,255,255,.7)', fontFamily: 'var(--fm)', animation: 'fadein .9s .5s both' }}>
            <span style={{ animation: 'bounce 2s ease-in-out infinite', display: 'inline-block' }}>↓</span> Scroll to enter the core
          </div>
        </div>
      </div>
    </section>
  );
}

// ─── 02 Track Record ─────────────────────────────────────────
const STATS = [
  ['Startups helped grow', '25+', "Founders we've shipped product with."],
  ['Projects in progress', '5', 'Active builds across AI, Web3 & automation.'],
  ['Success rate', '100%', 'Every launched product is live in production.'],
  ['Countries served', '7', 'Teams from India, US, UAE, UK, SG, DE, AU.'],
  ['Starting rates', 'Unreal', "Cheaper than you can imagine — founder-friendly."],
];

function ProductWorld() {
  const sky = { fontStyle: 'italic', color: '#bae6fd' };
  return (
    <Sec id="product" index="02" label="Track Record">
      <FU>
        <h2 style={{ fontSize: 'clamp(1.8rem,4.5vw,3.5rem)', fontWeight: 300, maxWidth: 860, lineHeight: 1.15 }}>
          We've helped <span style={sky}>25+ startups grow</span> — currently building <span style={sky}>5 more</span>, across <span style={sky}>7 countries</span>, with a <span style={sky}>100% success rate</span>.
        </h2>
      </FU>
      <FU d={.1} style={{ marginTop: '1.5rem' }}>
        <p style={{ maxWidth: 640, color: 'rgba(255,255,255,.85)', lineHeight: 1.6, fontSize: '1.1rem' }}>
          From zero-to-one MVPs to scaling production systems — at rates so low you won't believe a studio of this caliber quoted them.
        </p>
      </FU>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(200px,1fr))', marginTop: '4rem', border: '1px solid rgba(255,255,255,0.15)', position: 'relative', zIndex: 10 }}>
        {STATS.map(([k, v, d], i) => (
          <FU key={k} d={i * .08}>
            <div style={{ background: '#000', padding: '2rem', borderRight: '1px solid rgba(255,255,255,0.1)', minHeight: 160 }}>
              <div style={{ fontSize: 10, textTransform: 'uppercase', letterSpacing: '.3em', color: 'rgba(255,255,255,.7)', fontFamily: 'var(--fm)' }}>{k}</div>
              <div style={{ marginTop: '1rem', fontSize: 'clamp(1.8rem,3.5vw,3rem)', fontWeight: 300 }}>{v}</div>
              <div style={{ marginTop: '.75rem', fontSize: '.875rem', color: 'rgba(255,255,255,.7)', lineHeight: 1.5 }}>{d}</div>
            </div>
          </FU>
        ))}
      </div>
    </Sec>
  );
}

// ─── 03 Live Work ────────────────────────────────────────────
const PRODUCTS = [
  { tag: 'Crypto Matrix', kind: 'Trading Intelligence', desc: 'Cyberpunk financial OS — on-chain signals, sentiment and risk-aware execution in one cockpit.', stack: 'Next.js · Rust · Postgres · Kafka' },
  { tag: 'CryptoPulse', kind: 'Market Radar', desc: 'Real-time market pulse with narrative tracking and alerting across 30+ exchanges.', stack: 'FastAPI · Redis · WebSockets' },
  { tag: 'FlowForge', kind: 'Automation Engine', desc: 'Visual workflows over an event-driven core with webhooks, queues and human-in-the-loop steps.', stack: 'Node · FastAPI · Postgres · Kafka' },
  { tag: 'SportsIQ', kind: 'Sports Analytics', desc: 'Predictive models for match outcomes, player form and live in-game probability shifts.', stack: 'Python · PyTorch · Postgres' },
  { tag: 'AI Flow', kind: 'No-Code AI', desc: 'Build assistants trained on docs and sites with first-class RAG and one-click deployment.', stack: 'FastAPI · React · LLMs · AWS' },
];

function LiveWorkWorld() {
  return (
    <Sec id="work" index="03" label="Live Work">
      <FU><h2 style={{ fontSize: 'clamp(1.8rem,4.5vw,3.5rem)', fontWeight: 300, maxWidth: 860, lineHeight: 1.15 }}>
        Products currently <span style={{ fontStyle: 'italic', color: '#bae6fd' }}>running in production.</span>
      </h2></FU>
      <FU d={.1} style={{ marginTop: '1.5rem' }}>
        <p style={{ maxWidth: 640, color: 'rgba(255,255,255,.9)', lineHeight: 1.6, fontSize: '1.1rem' }}>
          Every product below is live, monitored and earning its keep — built and operated by ChainCraft Studio.
        </p>
      </FU>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(280px,1fr))', gap: 24, marginTop: '4rem', position: 'relative', zIndex: 10 }}>
        {PRODUCTS.map((p, i) => (
          <FU key={p.tag} d={i * .08}>
            <div className="card-hover" style={{ padding: '2rem', border: '1px solid rgba(255,255,255,0.15)', background: 'rgba(255,255,255,0.04)', backdropFilter: 'blur(12px)', position: 'relative', overflow: 'hidden', transition: 'border-color .3s', height: '100%' }}>
              <div style={{ position: 'relative' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <div style={{ fontSize: 10, textTransform: 'uppercase', letterSpacing: '.3em', color: 'rgba(255,255,255,.8)', fontFamily: 'var(--fm)' }}>{p.kind}</div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 10, textTransform: 'uppercase', letterSpacing: '.3em', color: 'rgb(110,231,183)', fontFamily: 'var(--fm)' }}>
                    <Dot />&nbsp;Live
                  </div>
                </div>
                <div style={{ marginTop: 12, fontSize: '1.5rem', fontWeight: 300, color: '#fff' }}>{p.tag}</div>
                <p style={{ marginTop: 12, fontSize: '.875rem', color: 'rgba(255,255,255,.9)', lineHeight: 1.6 }}>{p.desc}</p>
                <div style={{ marginTop: 24, fontSize: 11, fontFamily: 'var(--fm)', color: 'rgba(255,255,255,.75)' }}>{p.stack}</div>
              </div>
            </div>
          </FU>
        ))}
      </div>
    </Sec>
  );
}

// ─── 05 Journey ──────────────────────────────────────────────
const JOURNEY = [
  ['2025', 'Founder', 'ChainCraft Studio', 'Product engineering atelier for AI, Web3 and automation startups.'],
  ['2024', 'Technical Consultant', 'Web3 Ventures', 'Architecture, tokenomics, MVP planning and infrastructure.'],
  ['2023', 'Full-Stack Engineer', 'Crypto Platform', 'Backend services, API development and CI/CD on live products.'],
  ['Always', 'Builder', 'Independent', "Shipping AI, crypto and automation tools on the edges of what's possible."],
];

function JourneyWorld() {
  return (
    <Sec id="journey" index="05" label="Founder Journey">
      <FU><h2 style={{ fontSize: 'clamp(1.8rem,4.5vw,3.5rem)', fontWeight: 300, maxWidth: 860, lineHeight: 1.15 }}>
        Not a timeline. <span style={{ fontStyle: 'italic', color: 'rgba(255,255,255,.85)' }}>A memory cluster.</span>
      </h2></FU>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(280px,1fr))', marginTop: '4rem', border: '1px solid rgba(255,255,255,0.1)', position: 'relative', zIndex: 10 }}>
        {JOURNEY.map(([year, role, org, desc], i) => (
          <FU key={i} d={i * .08}>
            <div style={{ background: '#000', padding: '2.5rem', borderRight: '1px solid rgba(255,255,255,0.1)', borderBottom: '1px solid rgba(255,255,255,0.1)', minHeight: 200 }}>
              <div style={{ fontSize: 11, fontFamily: 'var(--fm)', color: 'rgba(255,255,255,.7)' }}>{year}</div>
              <div style={{ marginTop: 12, fontSize: '1.5rem', fontWeight: 300 }}>{role}</div>
              <div style={{ marginTop: 4, color: 'rgba(255,255,255,.75)' }}>{org}</div>
              <p style={{ marginTop: 20, fontSize: '.875rem', color: 'rgba(255,255,255,.85)', lineHeight: 1.6 }}>{desc}</p>
            </div>
          </FU>
        ))}
      </div>
    </Sec>
  );
}

// ─── 06 Contact ──────────────────────────────────────────────
function MissionWorld() {
  const [narrow, setNarrow] = useState(innerWidth < 768);
  useEffect(() => { const f = () => setNarrow(innerWidth < 768); window.addEventListener('resize', f); return () => window.removeEventListener('resize', f); }, []);
  const submit = e => {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const n = encodeURIComponent(fd.get('name') || ''), p2 = encodeURIComponent(fd.get('project') || ''), m = encodeURIComponent(fd.get('message') || '');
    window.location.href = `mailto:chaincraftstudio@gmail.com?subject=New%20project%20inquiry%20from%20${n}%20(${p2})&body=${m}`;
  };
  const borderBottom = '1px solid rgba(255,255,255,0.2)';
  const iStyle = { display: 'block', width: '100%', background: 'transparent', border: 'none', borderBottom, padding: '8px 0', color: '#fff', fontSize: '1rem', outline: 'none', marginTop: 8, fontFamily: 'var(--fs)', transition: 'border-color .2s' };
  return (
    <section id="contact" style={{ position: 'relative', zIndex: 10, minHeight: '100vh', width: '100%', overflow: 'hidden', padding: '8rem 4rem', display: 'flex', flexDirection: 'column', justifyContent: 'center', borderTop: '1px solid rgba(255,255,255,0.1)' }}>
      <div style={{ position: 'absolute', inset: 0, zIndex: -1, pointerEvents: 'none' }}>
        <div style={{ position: 'absolute', left: '50%', top: '50%', width: '80vmin', height: '80vmin', transform: 'translate(-50%,-50%)', borderRadius: '50%', background: 'radial-gradient(circle,rgba(120,180,255,.22),transparent 65%)', filter: 'blur(60px)' }} />
        <div style={{ position: 'absolute', top: 0, left: 0, right: 0, height: 1, background: 'linear-gradient(90deg,transparent,rgba(255,255,255,.5),transparent)' }} />
      </div>
      <div style={{ display: 'flex', alignItems: 'center', gap: 16, fontSize: 11, textTransform: 'uppercase', letterSpacing: '.4em', color: 'rgba(255,255,255,.8)', marginBottom: 40, fontFamily: 'var(--fm)' }}>
        <span>06</span><span style={{ height: 1, flex: 1, background: 'rgba(255,255,255,.25)' }} /><span style={{ color: '#fff' }}>Contact</span><Dot size={8} />
      </div>
      <FU>
        <h2 style={{ fontSize: 'clamp(2rem,6vw,5rem)', fontWeight: 300, maxWidth: '90%', lineHeight: 1.02, letterSpacing: '-.02em', color: '#fff' }}>
          Let's build something the{' '}
          <span style={{ fontStyle: 'italic', background: 'linear-gradient(90deg,#fff,#bae6fd,#fff)', WebkitBackgroundClip: 'text', backgroundClip: 'text', color: 'transparent' }}>future will remember.</span>
        </h2>
      </FU>
      <FU d={.1} style={{ marginTop: '2rem' }}>
        <p style={{ maxWidth: 640, color: 'rgba(255,255,255,.85)', lineHeight: 1.6, fontSize: '1.1rem' }}>
          Open to founder collaborations, technical consulting on AI, Web3 and backend systems, and early-stage product work. Reach out — we usually reply within 24 hours.
        </p>
      </FU>
      <FU d={.2} style={{ marginTop: '3.5rem' }}>
        <div style={{ display: 'grid', gridTemplateColumns: narrow ? '1fr' : '1fr 1fr', gap: '2.5rem 4rem', maxWidth: 1000 }}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 32 }}>
            {[['Email', 'chaincraftstudio@gmail.com', 'mailto:chaincraftstudio@gmail.com'], ['Studio', 'ChainCraft Studio · Remote-first · Operating across 7 countries', null], ['Hours', 'Mon — Sat · 10:00 — 20:00 IST', null]].map(([label, val, href]) => (
              <div key={label}>
                <div style={{ fontSize: 10, textTransform: 'uppercase', letterSpacing: '.3em', color: 'rgba(255,255,255,.85)', fontFamily: 'var(--fm)' }}>{label}</div>
                {href
                  ? <a href={href} style={{ display: 'block', marginTop: 8, fontSize: 'clamp(1rem,1.8vw,1.4rem)', fontWeight: 300, color: '#fff', textDecoration: 'none', transition: 'color .2s' }} onMouseEnter={e => e.currentTarget.style.color = '#bae6fd'} onMouseLeave={e => e.currentTarget.style.color = '#fff'}>{val}</a>
                  : <div style={{ marginTop: 8, fontSize: '1.05rem', color: 'rgba(255,255,255,.9)', fontWeight: 300 }}>{val}</div>}
              </div>
            ))}
            <a href="mailto:chaincraftstudio@gmail.com" style={{ position: 'relative', display: 'inline-flex', alignItems: 'center', gap: 16, overflow: 'hidden', borderRadius: 9999, background: '#fff', padding: '1.2rem 2.5rem', fontSize: '.875rem', textTransform: 'uppercase', letterSpacing: '.25em', color: '#000', textDecoration: 'none', boxShadow: '0 0 60px rgba(180,210,255,.4)', transition: 'box-shadow .3s', fontWeight: 500 }} onMouseEnter={e => e.currentTarget.style.boxShadow = '0 0 90px rgba(180,210,255,.6)'} onMouseLeave={e => e.currentTarget.style.boxShadow = '0 0 60px rgba(180,210,255,.4)'}>
              <span>Initiate transmission</span><span>→</span>
            </a>
          </div>
          <form onSubmit={submit} style={{ display: 'flex', flexDirection: 'column', gap: 20, borderRadius: 16, border: '1px solid rgba(255,255,255,.15)', background: 'rgba(255,255,255,.04)', padding: '2rem', backdropFilter: 'blur(12px)' }}>
            {[{ l: 'Your name', n: 'name', t: 'text', ph: 'Ada Lovelace' }, { l: 'Project type', n: 'project', t: 'text', ph: 'AI · Web3 · Automation · MVP' }].map(({ l, n, t, ph }) => (
              <div key={n}>
                <label style={{ fontSize: 10, textTransform: 'uppercase', letterSpacing: '.3em', color: 'rgba(255,255,255,.7)', fontFamily: 'var(--fm)' }}>{l}</label>
                <input name={n} type={t} required placeholder={ph} style={iStyle} onFocus={e => e.currentTarget.style.borderBottomColor = '#bae6fd'} onBlur={e => e.currentTarget.style.borderBottomColor = 'rgba(255,255,255,0.2)'} />
              </div>
            ))}
            <div>
              <label style={{ fontSize: 10, textTransform: 'uppercase', letterSpacing: '.3em', color: 'rgba(255,255,255,.7)', fontFamily: 'var(--fm)' }}>Tell us about it</label>
              <textarea name="message" required rows={4} placeholder="What are you building?" style={{ ...iStyle, resize: 'none' }} onFocus={e => e.currentTarget.style.borderBottomColor = '#bae6fd'} onBlur={e => e.currentTarget.style.borderBottomColor = 'rgba(255,255,255,0.2)'} />
            </div>
            <button type="submit" style={{ width: '100%', borderRadius: 9999, border: '1px solid rgba(255,255,255,.3)', padding: '12px 24px', fontSize: 11, textTransform: 'uppercase', letterSpacing: '.3em', color: '#fff', background: 'transparent', cursor: 'pointer', transition: 'background .3s, color .3s', fontFamily: 'var(--fm)' }} onMouseEnter={e => { e.currentTarget.style.background = '#fff'; e.currentTarget.style.color = '#000'; }} onMouseLeave={e => { e.currentTarget.style.background = 'transparent'; e.currentTarget.style.color = '#fff'; }}>
              Send message
            </button>
          </form>
        </div>
      </FU>
      <div style={{ marginTop: '8rem', display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', fontSize: 11, fontFamily: 'var(--fm)', color: 'rgba(255,255,255,.85)' }}>
        <div>ChainCraft Studio · 2026 · Built in orbit.</div>
        <div style={{ textAlign: 'right', lineHeight: 1.7, color: 'rgba(255,255,255,.75)' }}>
          {['» booting builder.os', '» linking neural cores ............ ok', '» calibrating shaders ............. ok', '» welcome, operator.'].map(l => <div key={l}>{l}</div>)}
        </div>
      </div>
    </section>
  );
}

// ─── App ─────────────────────────────────────────────────────
export default function App() {
  const [entered, setEntered] = useState(false);
  return (
    <div style={{ background: '#0b0c15', color: '#f8f8fc', minHeight: '100vh', position: 'relative', overflowX: 'hidden' }}>
      <style>{CSS}</style>
      <AmbientCanvas />
      <IntroScreen onEnter={() => setEntered(true)} />
      <main style={{ position: 'relative', zIndex: 10, opacity: entered ? 1 : 0.55, transition: 'opacity 1s' }}>
        <ScrollUI />
        <CoreWorld />
        <ProductWorld />
        <LiveWorkWorld />
        <JourneyWorld />
        <MissionWorld />
      </main>
    </div>
  );
}
