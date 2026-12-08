/**
 * ==========================================================================
 * SMASHHOUSE - ESCENARIO DEL PLATILLO (js/stage.js)
 * Dibuja SOLO la base de cada platillo; los ingredientes los anima
 * animacion-ingredientes.js (caen / se vierten) o este archivo (papas y aros:
 * aparecen con un "pop"). Define el ancla #stage-anchor.
 * ==========================================================================
 */
const SHStage = (() => {
  const SAUSAGE_H = 24; // cuánto sube la salchicha original cuando se pide una extra

  const PATTY = {
    beef: { fill: '#5D321D', mark: '#3E2013', hi: '#7B4A2E' },
    bbq: { fill: '#4A2511', mark: '#2E150A', hi: '#6E3A1E' },
    chicken: { fill: '#D9892B', mark: '#B8691B', hi: '#EDAA55' }
  };

  /* ---------- Hamburguesa ---------- */
  function burgerSVG(kind) {
    const p = PATTY[kind] || PATTY.beef;
    const marks = kind === 'chicken'
      ? `<circle cx="26" cy="30" r="2.6" fill="${p.mark}"/><circle cx="48" cy="35" r="2.6" fill="${p.mark}"/>
         <circle cx="70" cy="28" r="2.6" fill="${p.mark}"/><circle cx="92" cy="34" r="2.6" fill="${p.mark}"/>
         <circle cx="114" cy="29" r="2.6" fill="${p.mark}"/><circle cx="132" cy="35" r="2.6" fill="${p.mark}"/>`
      : `<path d="M30 25L23 39M52 25L45 39M74 25L67 39M96 25L89 39M118 25L111 39" stroke="${p.mark}" stroke-width="4" stroke-linecap="round"/>`;
    return `
      <svg width="150" height="60" viewBox="0 0 150 60" fill="none" aria-hidden="true">
        <path d="M10 40H140V46C140 54 133 59 124 59H26C17 59 10 54 10 46Z" fill="#E59227"/>
        <path d="M10 40H140V44H10Z" fill="#F4A236"/>
        <rect x="4" y="22" width="142" height="20" rx="10" fill="${p.fill}"/>
        ${marks}
        <path d="M16 26H134" stroke="${p.hi}" stroke-width="3" stroke-linecap="round"/>
      </svg>`;
  }

  function topBunSVG() {
    return `
      <svg width="140" height="62" viewBox="0 0 140 62" fill="none" aria-hidden="true">
        <path d="M6 54C6 22 34 4 70 4C106 4 134 22 134 54Z" fill="#F4A236"/>
        <path d="M14 46C16 28 38 12 70 12" stroke="#FBC468" stroke-width="5" stroke-linecap="round" opacity=".7"/>
        <ellipse cx="46" cy="24" rx="4.5" ry="2.4" fill="#FFF7EA" transform="rotate(-20 46 24)"/>
        <ellipse cx="68" cy="17" rx="4.5" ry="2.4" fill="#FFF7EA"/>
        <ellipse cx="90" cy="24" rx="4.5" ry="2.4" fill="#FFF7EA" transform="rotate(20 90 24)"/>
        <ellipse cx="58" cy="34" rx="4.5" ry="2.4" fill="#FFF7EA" transform="rotate(-8 58 34)"/>
        <ellipse cx="82" cy="36" rx="4.5" ry="2.4" fill="#FFF7EA" transform="rotate(10 82 36)"/>
        <path d="M6 54H134V58C134 60 132 61 130 61H10C8 61 6 60 6 58Z" fill="#F7D08A"/>
      </svg>`;
  }

  /* ---------- Hot dog (en capas para poder subir la salchicha) ---------- */
  const HD = { w: 200, h: 60 };
  const hdBack = `<svg width="200" height="60" viewBox="0 0 200 60" fill="none"><path d="M6 34C6 22 14 18 28 18H172C186 18 194 22 194 34V44C194 54 186 58 176 58H24C14 58 6 54 6 44Z" fill="#D9821B"/></svg>`;
  const hdSausage = `<svg width="200" height="60" viewBox="0 0 200 60" fill="none"><rect x="2" y="12" width="196" height="24" rx="12" fill="#B83227"/><rect x="14" y="16" width="172" height="5" rx="2.5" fill="#DE6A5C"/></svg>`;
  const hdLip = `<svg width="200" height="60" viewBox="0 0 200 60" fill="none"><path d="M8 34H192V44C192 54 184 58 174 58H26C16 58 8 54 8 44Z" fill="#F0A53C"/><path d="M14 40H186" stroke="#F8C46A" stroke-width="3" stroke-linecap="round"/></svg>`;

  /* ---------- Papas y aros (capas: fondo, tocino, envase, queso) ---------- */
  const strip = (cx, cy, rot) => `
    <g transform="rotate(${rot} ${cx} ${cy})">
      <rect x="${cx - 4}" y="${cy - 26}" width="8" height="52" rx="3.5" fill="#B83227"/>
      <rect x="${cx - 1}" y="${cy - 24}" width="2.4" height="48" rx="1.2" fill="#F29F8F"/>
    </g>`;
  const baconLayer = `<svg width="150" height="150" viewBox="0 0 100 100" fill="none">${strip(32, 32, -30)}${strip(43, 26, -9)}${strip(57, 26, 9)}${strip(68, 32, 30)}</svg>`;
  const boxLayer = `<svg width="150" height="150" viewBox="0 0 100 100" fill="none"><path d="M26 44H74L68 84C67.5 87 65 89 62 89H38C35 89 32.5 87 32 84L26 44Z" fill="#DA291C"/><circle cx="50" cy="66" r="9" fill="#FFC72C"/></svg>`;
  const cheeseLayer = `<svg width="150" height="150" viewBox="0 0 100 100" fill="none">
      <path d="M22 40C22 29 33 22 50 22C67 22 78 29 78 40C78 43 76 45 73 45L72 54C72 58 66 58 66 54L65 46H59L58 61C58 65 51 65 51 61L50 46H43L42 56C42 60 36 60 36 56L35 46H27C24 46 22 44 22 40Z" fill="#FFC72C"/>
      <path d="M30 31C35 26 42 25 50 25" stroke="#FFE27A" stroke-width="3.2" stroke-linecap="round"/>
      <circle cx="62" cy="33" r="2.2" fill="#F2A900"/><circle cx="46" cy="38" r="1.8" fill="#F2A900"/>
    </svg>`;
  const friesBack = `<svg width="150" height="150" viewBox="0 0 100 100" fill="none">
      <rect x="28" y="22" width="7" height="38" rx="3.5" transform="rotate(-10 28 22)" fill="#FFD54F"/>
      <rect x="35" y="16" width="7" height="42" rx="3.5" fill="#FFC72C"/>
      <rect x="43" y="12" width="7" height="44" rx="3.5" fill="#FFB300"/>
      <rect x="51" y="14" width="7" height="42" rx="3.5" fill="#FFD54F"/>
      <rect x="59" y="17" width="7" height="40" rx="3.5" fill="#FFC72C"/>
      <rect x="66" y="22" width="7" height="38" rx="3.5" transform="rotate(9 66 22)" fill="#FFB300"/>
    </svg>`;
  const ringsBack = `<svg width="150" height="150" viewBox="0 0 100 100" fill="none">
      <circle cx="34" cy="38" r="12" stroke="#E67E22" stroke-width="7"/>
      <circle cx="66" cy="38" r="12" stroke="#E67E22" stroke-width="7"/>
      <circle cx="50" cy="29" r="13" stroke="#F39C12" stroke-width="7"/>
      <circle cx="50" cy="40" r="11" stroke="#F5B041" stroke-width="6"/>
    </svg>`;

  /* ---------- Utilidades ---------- */
  const plate = (left, width) => `<div class="stage-plate" style="left:${left}px;width:${width}px"></div>`;
  const part = (html, css, extra = '') => `<div class="stage-part" ${extra} style="${css}">${html}</div>`;
  const anchor = (x, y) => `<div id="stage-anchor" style="position:absolute;left:${x}px;top:${y}px;width:1px;height:1px"></div>`;
  const bun = (hingeX, hingeY) =>
    part(topBunSVG(), `left:${hingeX - 140}px;top:${hingeY - 62}px;width:140px;height:62px;transform-origin:100% 100%;transform:rotate(45deg);z-index:70`);

  function kindOf(key) {
    if (key === 'burger-bbq') return 'bbq';
    if (key === 'burger-chicken') return 'chicken';
    return 'beef';
  }

  function ringBurst(x, y) {
    const zone = document.getElementById('stage-target-zone');
    if (!zone) return;
    const r = document.createElement('div');
    r.className = 'pop-ring';
    r.style.left = `${x}px`;
    r.style.top = `${y}px`;
    zone.appendChild(r);
    setTimeout(() => r.remove(), 600);
  }

  function build(product, variantName) {
    const key = product.illusKey || 'burger-classic';
    const art = (k, size) => (typeof getProductSVG === 'function' ? getProductSVG(k, size) : '');

    if (key === 'combo-classic') {
      return plate(10, 320)
        + part(art('fries', 124), 'left:-14px;bottom:6px')
        + part(art('soda', 124), 'left:232px;bottom:6px')
        + part(burgerSVG('beef'), 'left:95px;bottom:12px')
        + bun(240, 178)
        + anchor(170, 252);
    }
    if (key.startsWith('burger-')) {
      return plate(20, 300)
        + part(burgerSVG(kindOf(key)), 'left:95px;bottom:12px')
        + bun(240, 178)
        + anchor(170, 252);
    }
    if (key.startsWith('hotdog')) {
      const base = 'left:70px;bottom:12px;width:200px;height:60px;';
      return plate(30, 280)
        + part(hdBack, base + 'z-index:1')
        + part(hdSausage, base + 'z-index:2;display:none', 'id="hd-sausage-b"')
        + part(hdSausage, base + 'z-index:2', 'id="hd-sausage-a"')
        + part(hdLip, base + 'z-index:3')
        + anchor(170, 242);
    }
    if (key === 'fries' || key === 'onion-rings') {
      const back = key === 'fries' ? friesBack : ringsBack;
      const box = 'position:absolute;left:0;top:0;';
      const side = `<div style="position:relative;width:150px;height:150px">
          <div style="${box}z-index:1">${back}</div>
          <div id="fx-bacon" class="stage-fx" style="${box}z-index:2;transform-origin:50% 55%">${baconLayer}</div>
          <div style="${box}z-index:3">${boxLayer}</div>
          <div id="fx-cheese" class="stage-fx" style="${box}z-index:4;transform-origin:50% 40%">${cheeseLayer}</div>
        </div>`;
      return plate(40, 260) + part(side, 'left:95px;bottom:8px;width:150px;height:150px') + anchor(170, 150);
    }
    // Bebidas / postres: se dibuja la opción elegida
    let artKey = key;
    if (product.variants && product.variants.length) {
      const v = product.variants.find(x => x.name === variantName) || product.variants[0];
      artKey = v.art || key;
    }
    return plate(40, 260)
      + part(art(artKey, 170), 'left:85px;bottom:6px', 'id="stage-variant-art"')
      + anchor(170, 150);
  }

  function render(product, variantName) {
    const zone = document.getElementById('stage-target-zone');
    if (!zone) return;
    zone.innerHTML = build(product, variantName);
  }

  // Papas y aros: los extras aparecen / desaparecen con un "pop" de burbuja
  function toggleSideExtra(id, on, instant = false) {
    const el = document.getElementById(id === 'extra-queso' ? 'fx-cheese' : id === 'extra-tocino' ? 'fx-bacon' : null);
    if (!el) return;
    el.classList.remove('on', 'off', 'static');
    if (on) {
      if (instant) el.classList.add('static');
      else { void el.offsetWidth; el.classList.add('on'); ringBurst(170, id === 'extra-queso' ? 190 : 175); }
      el.dataset.shown = '1';
    } else {
      if (el.dataset.shown === '1' && !instant) { void el.offsetWidth; el.classList.add('off'); ringBurst(170, id === 'extra-queso' ? 190 : 175); }
      el.dataset.shown = '0';
    }
  }

  // Hot dog: salchicha extra (la original sube y la nueva aparece en su lugar)
  function setSausage(on, instant = false) {
    const a = document.getElementById('hd-sausage-a');
    const b = document.getElementById('hd-sausage-b');
    if (!a || !b) return;
    b.classList.remove('stage-fx', 'on', 'off', 'static');
    if (on) {
      a.classList.add('hd-lifted');
      a.style.transition = instant ? 'none' : '';
      b.style.display = 'block';
      b.classList.add('stage-fx');
      if (instant) b.classList.add('static');
      else { void b.offsetWidth; b.classList.add('on'); ringBurst(170, 244); }
    } else {
      a.style.transition = 'none';
      a.classList.remove('hd-lifted');
      if (b.style.display !== 'none' && !instant) {
        b.classList.add('stage-fx');
        void b.offsetWidth;
        b.classList.add('off');
        ringBurst(170, 244);
        setTimeout(() => { b.style.display = 'none'; b.classList.remove('stage-fx', 'off'); }, 300);
      } else {
        b.style.display = 'none';
      }
    }
  }

  return { render, toggleSideExtra, setSausage, SAUSAGE_H };
})();
