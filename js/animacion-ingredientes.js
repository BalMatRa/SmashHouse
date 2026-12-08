/**
 * ==========================================================================
 * SMASHHOUSE - MOTOR DE FÍSICA 2D Y ASPIRADORA DE INGREDIENTES
 * Programado 100% a mano con Canvas 2D y requestAnimationFrame.
 * Incluye:
 * - Tabla configurable de ingredientes (id, forma, tamaño, color, masa)
 * - Caída con gravedad, rebote (e ~ 0.5), fricción, rotación y apilamiento
 * - Aspiradora caricatura 2D con manguera flexible y cola FIFO al deseleccionar
 * - Web Audio API sintetizado suave (sin archivos externos)
 * - Soporte prefers-reduced-motion y botón de silenciar/pausar
 * ==========================================================================
 */

const INGREDIENT_SPECS = {
  'extra-queso': { id: 'extra-queso', label: 'Queso extra', shape: 'cheese', width: 138, height: 13, color: '#FFC72C', stroke: '#E0A800', mass: 0.8 },
  'extra-tocino': { id: 'extra-tocino', label: 'Tocino', shape: 'bacon', width: 132, height: 14, color: '#B83227', stroke: '#F29F8F', mass: 0.9 },
  'extra-doble-carne': { id: 'extra-doble-carne', label: 'Doble carne', shape: 'patty', width: 142, height: 24, color: '#4E2A18', stroke: '#2B1A12', mass: 1.5 },
  'Lechuga': { id: 'Lechuga', label: 'Lechuga', shape: 'lettuce', width: 148, height: 14, color: '#2ECC71', stroke: '#219653', mass: 0.6 },
  'Jitomate': { id: 'Jitomate', label: 'Jitomate', shape: 'tomato', width: 126, height: 15, color: '#E74C3C', stroke: '#C0392B', mass: 1.0, dice: { size: 8, count: 15 } },
  'Cebolla': { id: 'Cebolla', label: 'Cebolla', shape: 'onion', width: 122, height: 13, color: '#B58BD1', stroke: '#EFE6F5', mass: 0.7, dice: { size: 7, count: 14 } },
  'Chile picado': { id: 'Chile picado', label: 'Chile picado', shape: 'chile', width: 110, height: 12, color: '#2E9E3F', stroke: '#1B6B2A', mass: 0.6, dice: { size: 6, count: 12 } },
  'Pepinillos': { id: 'Pepinillos', label: 'Pepinillos', shape: 'pickle', width: 116, height: 13, color: '#27AE60', stroke: '#145A32', mass: 0.7 },
  'Queso americano': { id: 'Queso americano', label: 'Queso americano', shape: 'cheese', width: 140, height: 13, color: '#FFC72C', stroke: '#E0A800', mass: 0.8 },
  'Queso Cheddar': { id: 'Queso Cheddar', label: 'Queso cheddar', shape: 'cheese', width: 138, height: 13, color: '#F29C1F', stroke: '#C97800', mass: 0.8 },
  'Tocino crujiente': { id: 'Tocino crujiente', label: 'Tocino crujiente', shape: 'bacon', width: 134, height: 14, color: '#B83227', stroke: '#F29F8F', mass: 0.9 },
  'Salsa Smash': { id: 'Salsa Smash', label: 'Salsa Smash', shape: 'sauce', width: 132, height: 8, color: '#E8743B', stroke: '#B8501F', bottle: '#E8743B', mass: 0.4 },
  'Salsa BBQ': { id: 'Salsa BBQ', label: 'Salsa BBQ', shape: 'sauce', width: 132, height: 8, color: '#6B2A1A', stroke: '#3E160B', bottle: '#6B2A1A', mass: 0.4 },
  'Aderezo Ranch': { id: 'Aderezo Ranch', label: 'Aderezo ranch', shape: 'sauce', width: 132, height: 8, color: '#F7F2E4', stroke: '#CFC6AE', bottle: '#EFE6CF', mass: 0.4 },
  'Catsup': { id: 'Catsup', label: 'Catsup', shape: 'sauce', width: 132, height: 8, color: '#D32F2F', stroke: '#9B1C1C', bottle: '#D32F2F', mass: 0.4 },
  'Mostaza': { id: 'Mostaza', label: 'Mostaza', shape: 'sauce', width: 132, height: 8, color: '#F2C200', stroke: '#C79A00', bottle: '#F2C200', mass: 0.4 },
  'Mayonesa': { id: 'Mayonesa', label: 'Mayonesa', shape: 'sauce', width: 132, height: 8, color: '#FBF3D6', stroke: '#D9CFA8', bottle: '#F3E7C0', mass: 0.4 },
  'Salsa picante': { id: 'Salsa picante', label: 'Salsa picante', shape: 'sauce', width: 132, height: 8, color: '#9A3A1A', stroke: '#6B240E', bottle: '#7A4020', mass: 0.4 },
  'default-ingredient': { id: 'default-ingredient', label: 'Ingrediente', shape: 'cheese', width: 120, height: 14, color: '#F39C12', stroke: '#D35400', mass: 0.9 }
};

// En el hot dog (salchicha de ~196 px) los ingredientes se redimensionan
function hotdogSpec(spec) {
  if (spec.shape === 'sauce') return { ...spec, width: 176, height: 8 };
  if (spec.shape === 'bacon') return { ...spec, width: 178, height: 11, hot: true };
  if (spec.shape === 'cheese') return { ...spec, width: 184, height: 9, hot: true };
  return spec;
}

const NCOLS = 90;      // mapa de alturas para apilar (columnas de 4 px)
const COL_W = 4;

class IngredientPhysicsScene {
  constructor(canvasId) {
    this.canvas = document.getElementById(canvasId);
    this.ctx = this.canvas ? this.canvas.getContext('2d') : null;
    this.items = [];
    this.vacuumQueue = []; // cada elemento: arreglo de uids (grupo)
    this.running = false;
    this.rafId = null;
    this.lastTime = 0;
    this.muted = localStorage.getItem(SH_KEYS.SOUND_MUTED) === 'true';
    this.audioCtx = null;
    this.timers = [];
    this.mode = 'burger'; // 'burger' | 'hotdog'
    this.seq = 0;
    this.lift = 0;        // cuánto sube todo el platillo (salchicha extra)
    this.liftTarget = 0;
    this.lastDiceSound = 0;
    this.silent = false;
    this.vacuum = { active: false, state: 'idle', x: -140, y: 220, targets: [], t: 0, shakeOffset: 0 };
  }

  setMode(mode) { this.mode = mode === 'hotdog' ? 'hotdog' : 'burger'; }

  prefersReducedMotion() {
    return window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  }

  toggleMute() {
    this.muted = !this.muted;
    localStorage.setItem(SH_KEYS.SOUND_MUTED, String(this.muted));
    return this.muted;
  }

  playSound(type) {
    if (this.muted || this.silent || this.prefersReducedMotion()) return;
    try {
      if (!this.audioCtx) {
        const AC = window.AudioContext || window.webkitAudioContext;
        this.audioCtx = new AC();
      }
      if (this.audioCtx.state === 'suspended') this.audioCtx.resume();
      const now = this.audioCtx.currentTime;
      const osc = this.audioCtx.createOscillator();
      const gain = this.audioCtx.createGain();
      osc.connect(gain);
      gain.connect(this.audioCtx.destination);
      if (type === 'drop') {
        osc.type = 'sine';
        osc.frequency.setValueAtTime(160, now);
        osc.frequency.exponentialRampToValueAtTime(55, now + 0.09);
        gain.gain.setValueAtTime(0.08, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
        osc.start(now); osc.stop(now + 0.095);
      } else if (type === 'tick') {
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(420, now);
        gain.gain.setValueAtTime(0.025, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.04);
        osc.start(now); osc.stop(now + 0.045);
      } else if (type === 'pop') {
        osc.type = 'sine';
        osc.frequency.setValueAtTime(260, now);
        osc.frequency.exponentialRampToValueAtTime(820, now + 0.07);
        gain.gain.setValueAtTime(0.09, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.1);
        osc.start(now); osc.stop(now + 0.105);
      } else if (type === 'vacuum') {
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(110, now);
        osc.frequency.linearRampToValueAtTime(240, now + 0.25);
        osc.frequency.linearRampToValueAtTime(140, now + 0.45);
        gain.gain.setValueAtTime(0.05, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.46);
        osc.start(now); osc.stop(now + 0.47);
      } else if (type === 'pour') {
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(90, now);
        osc.frequency.linearRampToValueAtTime(70, now + 0.5);
        gain.gain.setValueAtTime(0.012, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.55);
        osc.start(now); osc.stop(now + 0.56);
      }
    } catch { /* audio bloqueado */ }
  }

  resize() {
    if (!this.canvas) return;
    const parent = this.canvas.parentElement;
    if (!parent) return;
    const rect = parent.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.canvas.width = rect.width * dpr;
    this.canvas.height = rect.height * dpr;
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    this.width = rect.width;
    this.height = rect.height;
  }

  getTargetCoordinates() {
    const anchorEl = document.getElementById('stage-anchor');
    const modalEl = document.getElementById('customizer-modal-dialog');
    if (anchorEl && modalEl) {
      const a = anchorEl.getBoundingClientRect();
      const m = modalEl.getBoundingClientRect();
      return { centerX: a.left - m.left, baseFloorY: a.top - m.top };
    }
    return { centerX: 140, baseFloorY: 320 };
  }

  start() {
    if (this.running) return;
    this.resize();
    this.running = true;
    this.lastTime = performance.now();
    const loop = (now) => {
      if (!this.running) return;
      const dt = Math.min((now - this.lastTime) / 1000, 0.04);
      this.lastTime = now;
      this.update(dt);
      this.render();
      this.rafId = requestAnimationFrame(loop);
    };
    this.rafId = requestAnimationFrame(loop);
  }

  stop() {
    this.running = false;
    if (this.rafId) cancelAnimationFrame(this.rafId);
  }

  cancelTimers() { this.timers.forEach(t => clearTimeout(t)); this.timers = []; }

  clear() {
    this.cancelTimers();
    this.items = [];
    this.vacuumQueue = [];
    this.vacuum.active = false;
    this.vacuum.state = 'idle';
    this.vacuum.targets = [];
    this.lift = 0;
    this.liftTarget = 0;
    if (this.ctx && this.canvas) this.ctx.clearRect(0, 0, this.width || 800, this.height || 600);
  }

  // Salchicha extra: todo sube; al quitarla, todo cae (efecto tetris)
  setSausage(on, instant = false) {
    this.liftTarget = on ? (typeof SHStage !== 'undefined' ? SHStage.SAUSAGE_H : 24) : 0;
    if (!on || instant) this.lift = this.liftTarget;
  }

  restoreInstant(ids) {
    this.clear();
    this.resize();
    ids.slice(0, 40).forEach(id => this.spawnIngredient(id, { instant: true }));
    for (let i = 0; i < 4; i++) this.update(0.016);
    this.render();
  }

  spawnSequence(ids, gapMs = 140) {
    this.cancelTimers();
    ids.forEach((id, i) => {
      if (this.prefersReducedMotion()) this.spawnIngredient(id);
      else this.timers.push(setTimeout(() => this.spawnIngredient(id), i * gapMs));
    });
  }

  specFor(id) {
    const base = INGREDIENT_SPECS[id] || INGREDIENT_SPECS['default-ingredient'];
    return this.mode === 'hotdog' ? hotdogSpec(base) : base;
  }

  isPopSpec(spec) { return this.mode === 'hotdog' && (spec.shape === 'bacon' || spec.shape === 'cheese'); }

  newItem(id, spec, extra) {
    const it = {
      uid: `${id}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}${this.seq}`,
      specId: id, spec, kind: 'flat', w: spec.width, h: spec.height, overlap: 0.15,
      dx: (Math.random() - 0.5) * 6, x: 0, y: 0, vx: 0, vy: 0, angle: 0, vAngle: 0, restAngle: 0,
      scale: 1, settled: false, hasBounced: false, beingSucked: false, fresh: false,
      order: ++this.seq
    };
    Object.assign(it, extra);
    return it;
  }

  push(item) {
    if (this.items.length >= 170) {
      const idx = this.items.findIndex(it => !it.beingSucked);
      if (idx >= 0) this.items.splice(idx, 1);
    }
    this.items.push(item);
    if (!this.running) this.start();
  }

  spawnIngredient(id, opts = {}) {
    this.resize();
    const spec = this.specFor(id);
    const { centerX } = this.getTargetCoordinates();
    const instant = !!opts.instant || this.prefersReducedMotion();

    // ---- Hot dog ----
    if (this.mode === 'hotdog') {
      if (id === 'extra-salchicha') return;
      if (this.isPopSpec(spec)) {
        const isCheese = spec.shape === 'cheese';
        this.push(this.newItem(id, spec, {
          kind: 'pop', overlap: isCheese ? 0 : 0.1, order: isCheese ? 1e6 + this.seq : this.seq,
          x: centerX, settled: true, fresh: true, popT: instant ? 1 : 0, dx: 0
        }));
        if (!instant) this.playSound('pop');
        this.afterInstant(instant);
        return;
      }
      if (spec.shape === 'sauce') {
        this.push(this.newItem(id, spec, {
          kind: 'pour', overlap: 0.1, x: centerX, dx: 0, settled: true, fresh: true,
          pourP: instant ? 1 : 0, pourDir: instant ? 0 : 1, bottleLinger: 0
        }));
        if (!instant) this.playSound('pour');
        this.afterInstant(instant);
        return;
      }
      // Verduras picadas: cuadritos con física independiente
      const dice = spec.dice || { size: 7, count: 12 };
      for (let i = 0; i < dice.count; i++) {
        const make = () => this.newItem(id, spec, {
          kind: 'dice', w: dice.size, h: dice.size, overlap: 0.22, dx: 0,
          x: centerX + (Math.random() - 0.5) * 160,
          y: instant ? 0 : -20 - Math.random() * 30,
          vx: (Math.random() - 0.5) * 50, vy: 60 + Math.random() * 90,
          angle: Math.random() * 3, vAngle: (Math.random() - 0.5) * 9,
          restAngle: (Math.random() - 0.5) * 0.7,
          settled: instant, fresh: instant
        });
        if (instant) this.push(make());
        else this.timers.push(setTimeout(() => this.push(make()), i * 28));
      }
      this.afterInstant(instant);
      return;
    }

    // ---- Hamburguesa / combo ----
    const common = { x: centerX, dx: (Math.random() - 0.5) * 6 };
    if (instant) {
      this.push(this.newItem(id, spec, { ...common, settled: true, fresh: true }));
    } else {
      this.push(this.newItem(id, spec, {
        dx: common.dx, x: centerX + (Math.random() - 0.5) * 26, y: -30,
        vx: (Math.random() - 0.5) * 35, vy: 90, angle: (Math.random() - 0.5) * 0.45,
        vAngle: (Math.random() - 0.5) * 1.6
      }));
    }
    this.afterInstant(instant);
  }

  afterInstant(instant) {
    if (instant && this.prefersReducedMotion() && !this.silent) {
      for (let i = 0; i < 3; i++) this.update(0.016);
      this.render();
    }
  }

  removeIngredient(id) {
    const reduced = this.prefersReducedMotion();
    const alive = this.items.filter(it => it.specId === id && !it.beingSucked && !it.removing);
    if (!alive.length) {
      // por si aún no han caído los cuadritos (timers pendientes)
      return;
    }
    if (alive[0].kind === 'pour') {
      const it = alive[alive.length - 1];
      if (reduced) { this.items = this.items.filter(x => x !== it); return; }
      it.pourDir = -1; it.removing = true; it.bottleLinger = 0;
      this.playSound('vacuum');
      return;
    }
    if (alive[0].kind === 'pop') {
      const it = alive[alive.length - 1];
      if (reduced) { this.items = this.items.filter(x => x !== it); return; }
      it.removing = true; it.popOut = 0;
      this.playSound('pop');
      return;
    }
    const group = alive[0].kind === 'dice' ? alive : [alive[alive.length - 1]];
    if (reduced) {
      const ids = new Set(group.map(g => g.uid));
      this.items = this.items.filter(x => !ids.has(x.uid));
      return;
    }
    group.forEach(g => { g.beingSucked = true; });
    this.vacuumQueue.push(group.map(g => g.uid));
    if (!this.running) this.start();
  }

  colRange(x, w, centerX) {
    const left0 = centerX - (NCOLS * COL_W) / 2;
    const c0 = Math.max(0, Math.floor((x - w / 2 - left0) / COL_W));
    const c1 = Math.min(NCOLS - 1, Math.floor((x + w / 2 - left0) / COL_W));
    return [c0, Math.max(c0, c1)];
  }

  update(dt) {
    const { centerX, baseFloorY } = this.getTargetCoordinates();
    const gravity = 1450;
    const restitution = 0.46;
    const glide = Math.min(1, 14 * dt);

    // La plataforma sube suavemente cuando se pide salchicha extra
    if (this.lift < this.liftTarget) this.lift += (this.liftTarget - this.lift) * glide;
    if (Math.abs(this.liftTarget - this.lift) < 0.2) this.lift = this.liftTarget;
    const floor = baseFloorY - this.lift;

    // Capas independientes: cada grupo tiene su propio mapa de alturas.
    //  - 'sauce': aderezos apilados sobre la salchicha (solo entre ellos)
    //  - 'd:<verdura>': cada verdura solo colisiona con su misma verdura
    //  - 'pop': tocino / queso extra, encima de todo
    const maps = {};
    const getMap = (k) => maps[k] || (maps[k] = new Float32Array(NCOLS));
    const groupOf = (it) => it.kind === 'dice' ? 'd:' + it.specId : it.kind === 'pour' ? 'sauce' : it.kind === 'pop' ? 'pop' : 'main';
    const VEG_BASE = 10; // altura fija de la capa de verduras sobre la salchicha
    const sorted = this.items.filter(it => !it.beingSucked)
      .sort((a, b) => ((a.kind === 'pop' ? 1e7 : 0) + a.order) - ((b.kind === 'pop' ? 1e7 : 0) + b.order));

    for (const item of sorted) {
      // Animaciones de pop / vertido
      if (item.kind === 'pop') {
        if (item.removing) {
          item.popOut += dt / 0.22;
          item.scale = Math.max(0, 1 + 0.18 * Math.sin(Math.min(1, item.popOut) * Math.PI) - Math.min(1, item.popOut));
          if (item.popOut >= 1) { item.dead = true; continue; }
        } else if (item.popT < 1) {
          item.popT = Math.min(1, item.popT + dt / 0.32);
          const t = item.popT, c1 = 1.9;
          item.scale = 1 + (c1 + 1) * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
        } else item.scale = 1;
      } else if (item.kind === 'pour') {
        if (item.pourDir > 0) {
          item.pourP = Math.min(1, item.pourP + dt / 0.85);
          if (item.pourP >= 1) { item.pourDir = 0; item.bottleLinger = 0.18; }
        } else if (item.pourDir < 0) {
          item.pourP = Math.max(0, item.pourP - dt / 0.7);
          if (item.pourP <= 0) { item.dead = true; continue; }
        } else if (item.bottleLinger > 0) item.bottleLinger -= dt;
      }

      const [c0, c1] = this.colRange(item.x, item.kind === 'pour' ? item.w * Math.max(item.pourP, 0.05) : item.w, centerX);
      const gk = groupOf(item);
      let support = item.kind === 'dice' ? VEG_BASE : 0;
      if (item.kind === 'pop') {
        for (const k in maps) for (let c = c0; c <= c1; c++) if (maps[k][c] > support) support = maps[k][c];
      } else {
        const hmg = getMap(gk);
        for (let c = c0; c <= c1; c++) if (hmg[c] > support) support = hmg[c];
      }
      const restY = floor - support - item.h / 2 + item.overlap * item.h;

      if (item.fresh) {
        item.y = restY; item.fresh = false;
        item.angle = item.restAngle; item.x = item.kind === 'dice' ? item.x : centerX + (item.dx || 0);
      }

      if (!item.settled) {
        item.vy += gravity * dt;
        item.x += item.vx * dt;
        item.y += item.vy * dt;
        item.angle += item.vAngle * dt;
        if (item.kind !== 'dice') {
          item.vx += (centerX - item.x) * 2.5 * dt;
          item.vx *= 0.96;
        } else {
          item.vx *= 0.995;
          item.x = Math.max(centerX - 82, Math.min(centerX + 82, item.x));
        }
        if (item.y >= restY) {
          item.y = restY;
          if (!item.hasBounced) {
            item.hasBounced = true;
            if (item.kind === 'dice') {
              const t = performance.now();
              if (t - this.lastDiceSound > 80) { this.lastDiceSound = t; this.playSound('tick'); }
            } else this.playSound('drop');
          }
          const lim = item.kind === 'dice' ? 60 : 95;
          if (Math.abs(item.vy) > lim) {
            item.vy = -item.vy * (item.kind === 'dice' ? 0.38 : restitution);
            item.vAngle *= 0.35;
            item.angle *= 0.5;
          } else {
            item.vy = 0; item.vx = 0; item.vAngle = 0;
            item.angle = item.kind === 'dice' ? item.restAngle : item.angle * 0.25;
            item.settled = true;
          }
        }
      } else {
        const d = restY - item.y;
        if (d > 1.6) {
          // Se quitó lo que había debajo: cae (tetris) con el mismo rebote ligero
          item.settled = false; item.vy = 0; item.hasBounced = false;
          item.vAngle = item.kind === 'dice' ? (Math.random() - 0.5) * 2 : 0;
        } else {
          item.y += d * glide;
          item.angle += (item.restAngle - item.angle) * glide;
          if (item.kind !== 'dice') item.x += (centerX + (item.dx || 0) - item.x) * glide;
        }
      }

      // Aporte al mapa de alturas (solo lo apoyado)
      if (item.settled || item.y >= restY - 2) {
        const top = floor - (item.y - item.h / 2);
        const span = item.kind === 'pour' ? item.w * Math.max(item.pourP, 0.05) : item.w;
        const [a, b] = this.colRange(item.x, span, centerX);
        const hmg = getMap(gk);
        for (let c = a; c <= b; c++) if (top > hmg[c]) hmg[c] = top;
      }
    }
    if (this.items.some(it => it.dead)) this.items = this.items.filter(it => !it.dead);

    this.updateVacuum(dt);
  }

  updateVacuum(dt) {
    const v = this.vacuum;
    const alive = (arr) => arr.map(uid => this.items.find(it => it.uid === uid)).filter(Boolean);

    if (!v.active && this.vacuumQueue.length > 0) {
      const targets = alive(this.vacuumQueue.shift());
      if (targets.length) {
        v.active = true; v.state = 'entering'; v.targets = targets; v.t = 0;
        v.x = -120; v.y = targets.reduce((s, t) => s + t.y, 0) / targets.length;
        this.playSound('vacuum');
      }
    }
    if (!v.active) return;

    const targets = v.targets;
    const n = Math.max(1, targets.length);
    const stagger = n > 1 ? 0.035 : 0;
    const total = 0.3 + stagger * n;

    if (v.state === 'entering') {
      const minX = Math.min(...targets.map(t => t.x));
      const avgY = targets.reduce((s, t) => s + t.y, 0) / n;
      const desiredX = Math.max(28, minX - 85);
      v.x += (desiredX - v.x) * 10 * dt;
      v.y += (avgY - v.y) * 10 * dt;
      if (Math.abs(desiredX - v.x) < 8) v.state = 'sucking';
    } else if (v.state === 'sucking') {
      v.t += dt;
      v.shakeOffset = Math.sin(v.t * 140) * 3;
      const nx = v.x + 56, ny = v.y;
      targets.forEach((tg, i) => {
        const p = Math.max(0, Math.min(1, (v.t - i * stagger) / 0.32));
        if (p > 0) {
          tg.x += (nx - tg.x) * Math.min(1, 12 * dt);
          tg.y += (ny - tg.y) * Math.min(1, 12 * dt);
          tg.angle += 14 * dt;
          tg.scale = Math.max(0.05, 1 - p);
        }
      });
      if (v.t >= total) {
        const gone = new Set(targets.map(t => t.uid));
        this.items = this.items.filter(it => !gone.has(it.uid));
        v.shakeOffset = 0; v.t = 0;
        let next = [];
        while (this.vacuumQueue.length && !next.length) next = alive(this.vacuumQueue.shift());
        if (next.length) { v.targets = next; v.state = 'entering'; this.playSound('vacuum'); }
        else { v.targets = []; v.state = 'leaving'; }
      }
    } else if (v.state === 'leaving') {
      v.x += (-150 - v.x) * 9 * dt;
      if (v.x < -130) { v.active = false; v.state = 'idle'; }
    }
  }

  render() {
    if (!this.ctx) return;
    const ctx = this.ctx;
    ctx.clearRect(0, 0, this.width, this.height);
    const rank = (it) => it.kind === 'pop' ? 2e7 : it.kind === 'dice' ? 1e7 : 0;
    const sorted = [...this.items].sort((a, b) => (rank(a) + a.order) - (rank(b) + b.order));
    for (const item of sorted) {
      ctx.save();
      ctx.translate(item.x, item.y);
      ctx.rotate(item.angle);
      ctx.scale(item.scale, item.scale);
      this.drawItem(ctx, item);
      ctx.restore();
    }
    for (const item of sorted) {
      if (item.kind === 'pour' && (item.pourDir !== 0 || item.bottleLinger > 0)) this.drawBottle(ctx, item);
    }
    if (this.vacuum.active) this.drawCartoonVacuum(ctx, this.vacuum);
  }

  drawBottle(ctx, item) {
    const left = item.x - item.w / 2;
    const px = left + item.w * item.pourP;
    const py = item.y - item.h / 2 - 3;
    const dir = item.pourDir < 0 ? -1 : 1;
    const color = item.spec.bottle || item.spec.color;
    ctx.save();
    ctx.translate(px, py);
    ctx.rotate(0.35 * dir * -1);
    // cuerpo (boca hacia abajo)
    ctx.fillStyle = color;
    ctx.strokeStyle = '#2B1A12';
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.roundRect(-11, -56, 22, 40, 7); ctx.fill(); ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.35)';
    ctx.fillRect(-7, -52, 3.5, 30);
    ctx.fillStyle = '#FFF7EA';
    ctx.fillRect(-10, -44, 20, 12);
    ctx.fillStyle = color;
    ctx.fillRect(-6, -41, 12, 6);
    // cuello y pico
    ctx.fillStyle = '#FFF7EA';
    ctx.beginPath(); ctx.moveTo(-8, -17); ctx.lineTo(8, -17); ctx.lineTo(4, -4); ctx.lineTo(-4, -4); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = color;
    ctx.beginPath(); ctx.moveTo(-4, -4); ctx.lineTo(4, -4); ctx.lineTo(1.5, 3); ctx.lineTo(-1.5, 3); ctx.closePath(); ctx.fill(); ctx.stroke();
    // gotita o flechas de succión
    if (dir > 0) {
      ctx.fillStyle = item.spec.color;
      ctx.beginPath(); ctx.arc(0, 6, 2.2, 0, Math.PI * 2); ctx.fill();
    } else {
      ctx.strokeStyle = 'rgba(43,26,18,0.7)'; ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.moveTo(-8, 8); ctx.lineTo(-3, 5); ctx.lineTo(-8, 2); ctx.stroke();
    }
    ctx.restore();
  }

  drawItem(ctx, item) {
    const spec = item.spec;
    const w = item.w, h = item.h;
    ctx.lineWidth = 2;

    if (item.kind === 'dice') {
      ctx.fillStyle = spec.color;
      ctx.strokeStyle = spec.stroke;
      ctx.lineWidth = 1;
      ctx.fillRect(-w / 2, -h / 2, w, h);
      ctx.strokeRect(-w / 2, -h / 2, w, h);
      if (spec.shape === 'tomato') { ctx.fillStyle = 'rgba(255,255,255,0.35)'; ctx.fillRect(-w / 2 + 1.5, -h / 2 + 1.5, w * 0.35, w * 0.35); }
      return;
    }

    if (spec.shape === 'sauce') {
      const p = item.kind === 'pour' ? item.pourP : 1;
      if (p <= 0) return;
      const len = w * p;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      const wave = () => {
        ctx.beginPath();
        for (let x = 0; x <= len; x += 4) {
          const yy = Math.sin((x - w / 2) * 0.28) * 2.6;
          if (x === 0) ctx.moveTo(-w / 2, yy); else ctx.lineTo(-w / 2 + x, yy);
        }
        if (len < 4) ctx.lineTo(-w / 2 + 0.1, 0);
      };
      ctx.strokeStyle = spec.stroke; ctx.lineWidth = h + 2.5; wave(); ctx.stroke();
      ctx.strokeStyle = spec.color; ctx.lineWidth = h; wave(); ctx.stroke();
      return;
    }

    if (spec.shape === 'cheese') {
      ctx.fillStyle = spec.color;
      ctx.strokeStyle = spec.stroke;
      if (spec.hot) {
        // queso derretido sobre todo, con goteos a los lados
        ctx.beginPath();
        ctx.roundRect(-w / 2, -h / 2, w, h, 4.5);
        ctx.fill(); ctx.stroke();
        [[-0.38, 9], [-0.12, 6], [0.15, 10], [0.4, 7]].forEach(([fx, dl]) => {
          ctx.beginPath(); ctx.roundRect(fx * w - 3.5, h / 2 - 2, 7, dl, 3.5); ctx.fill();
        });
        ctx.fillStyle = 'rgba(255,255,255,0.35)';
        ctx.fillRect(-w / 2 + 8, -h / 2 + 2, w * 0.4, 2.2);
        return;
      }
      ctx.beginPath();
      ctx.moveTo(-w / 2, -h / 2); ctx.lineTo(w / 2, -h / 2);
      ctx.lineTo(w / 2 + 4, h / 2 + 4); ctx.lineTo(0, h / 2); ctx.lineTo(-w / 2 - 4, h / 2 + 4);
      ctx.closePath(); ctx.fill(); ctx.stroke();
    } else if (spec.shape === 'patty') {
      ctx.fillStyle = spec.color; ctx.strokeStyle = spec.stroke;
      ctx.beginPath(); ctx.roundRect(-w / 2, -h / 2, w, h, 10); ctx.fill(); ctx.stroke();
    } else if (spec.shape === 'bacon') {
      ctx.fillStyle = spec.color;
      ctx.beginPath(); ctx.roundRect(-w / 2, -h / 2, w, h, 5); ctx.fill();
      ctx.fillStyle = spec.stroke;
      if (spec.hot) {
        for (let x = -w / 2 + 10; x < w / 2 - 12; x += 22) ctx.fillRect(x, -h / 2 + 3, 12, 2.4);
      } else {
        ctx.fillRect(-w / 3, -2, w * 0.66, 4);
      }
    } else if (spec.shape === 'lettuce') {
      ctx.strokeStyle = spec.color; ctx.lineWidth = 8; ctx.lineCap = 'round';
      ctx.beginPath();
      for (let x = -w / 2; x <= w / 2; x += 12) {
        const yOff = Math.sin(x * 0.25) * 4;
        if (x === -w / 2) ctx.moveTo(x, yOff); else ctx.lineTo(x, yOff);
      }
      ctx.stroke();
    } else if (spec.shape === 'tomato') {
      ctx.fillStyle = spec.color; ctx.strokeStyle = spec.stroke;
      ctx.beginPath(); ctx.roundRect(-w / 2, -h / 2, w, h, 7); ctx.fill(); ctx.stroke();
    } else {
      ctx.fillStyle = spec.color;
      ctx.beginPath(); ctx.roundRect(-w / 2, -h / 2, w, h, 6); ctx.fill();
    }
  }

  drawCartoonVacuum(ctx, v) {
    ctx.save();
    ctx.translate(v.x, v.y + v.shakeOffset);

    // Efecto de aire/succión cuando está aspirando
    if (v.state === 'sucking') {
      ctx.strokeStyle = 'rgba(255, 199, 44, 0.85)';
      ctx.lineWidth = 2.5;
      for (let i = 0; i < 3; i++) {
        const offset = ((v.t * 120 + i * 12) % 30);
        ctx.beginPath();
        ctx.moveTo(64 + offset, -10 + i * 10);
        ctx.lineTo(52 + offset, -6 + i * 6);
        ctx.stroke();
      }
    }

    // Manguera flexible
    ctx.strokeStyle = '#2B1A12';
    ctx.lineWidth = 8;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(10, 0);
    ctx.quadraticCurveTo(28, -14, 44, 0);
    ctx.stroke();

    // Boquilla roja
    ctx.fillStyle = '#DA291C';
    ctx.beginPath();
    ctx.moveTo(40, -6);
    ctx.lineTo(58, -13);
    ctx.lineTo(58, 13);
    ctx.lineTo(40, 6);
    ctx.closePath();
    ctx.fill();

    // Cuerpo caricatura amarillo de la aspiradora
    ctx.fillStyle = '#FFC72C';
    ctx.strokeStyle = '#2B1A12';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.roundRect(-42, -22, 54, 40, 16);
    ctx.fill();
    ctx.stroke();

    // Ojitos amigables
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.arc(-6, -6, 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#2B1A12';
    ctx.beginPath();
    ctx.arc(-4, -6, 3, 0, Math.PI * 2);
    ctx.fill();

    // Rueditas
    ctx.fillStyle = '#2B1A12';
    ctx.beginPath();
    ctx.arc(-30, 20, 7, 0, Math.PI * 2);
    ctx.arc(0, 20, 7, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }
}