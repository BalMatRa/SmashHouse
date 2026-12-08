/**
 * ==========================================================================
 * SMASHHOUSE - KITCHEN DISPLAY SYSTEM (js/cocina.js)
 * ==========================================================================
 */
document.addEventListener('DOMContentLoaded', () => {
  const session = SHAuth.requireRole(['cocinero']);
  if (!session) return;

  document.getElementById('btn-logout').addEventListener('click', () => SHAuth.logout());

  let soundEnabled = true;
  let newestFolioPop = null;

  const soundBtn = document.getElementById('btn-kitchen-sound');
  soundBtn.addEventListener('click', () => {
    soundEnabled = !soundEnabled;
    soundBtn.textContent = soundEnabled ? '🔊 Aviso sonoro activo' : '🔇 Silenciado';
  });

  function playNewOrderChime() {
    if (!soundEnabled) return;
    try {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      const ctx = new AudioContext();
      const now = ctx.currentTime;
      [523.25, 659.25].forEach((freq, idx) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, now + idx * 0.14);
        gain.gain.setValueAtTime(0.12, now + idx * 0.14);
        gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.14 + 0.25);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now + idx * 0.14);
        osc.stop(now + idx * 0.14 + 0.26);
      });
    } catch {
      // Ignorar si no hay interacción previa
    }
  }

  function getElapsedMinutes(createdAt) {
    return Math.max(0, Math.floor((Date.now() - createdAt) / 60000));
  }

  function renderKitchenCard(order) {
    const mins = getElapsedMinutes(order.createdAt);
    let timerClass = 'k-timer';
    if (mins >= 15) timerClass += ' danger';
    else if (mins >= 8) timerClass += ' warn';

    const timeStr = new Date(order.createdAt).toLocaleTimeString('es-MX', { hour: '2-digit', minute: '2-digit' });
    const isPop = newestFolioPop === order.folio;

    let actionBtnHTML = '';
    if (order.status === 'Pendiente') {
      actionBtnHTML = `
        <button type="button" class="btn btn-secondary" style="width: 100%; margin-top: 14px;" data-advance-folio="${order.folio}" data-next-status="En preparación">
          🔥 Empezar a preparar
        </button>`;
    } else if (order.status === 'En preparación') {
      actionBtnHTML = `
        <button type="button" class="btn btn-success" style="width: 100%; margin-top: 14px;" data-advance-folio="${order.folio}" data-next-status="Terminada">
          ✅ Marcar terminada
        </button>`;
    } else {
      actionBtnHTML = `
        <div style="text-align: center; margin-top: 12px; font-size: 0.85rem; color: #A8E6B8; font-weight: 700;">
          Esperando entrega en caja
        </div>`;
    }

    return `
      <article class="k-ticket-card ${isPop ? 'new-order-pop' : ''}" data-folio="${order.folio}">
        <div class="k-card-top">
          <div>
            <span class="k-folio">${order.folio}</span>
            <span style="margin-left: 8px; font-size: 0.85rem; color: #D4BFA8;">${timeStr} · ${order.orderType}</span>
          </div>
          <span class="${timerClass}">${mins} min</span>
        </div>

        ${order.items.map(it => {
          const chips = [];
          if (it.cookingTerm) chips.push(`<span class="k-chip k-chip-cook">🔥 ${it.cookingTerm}</span>`);
          if (it.flavor) chips.push(`<span class="k-chip k-chip-flavor">${it.category === 'Postres' ? '🍪' : (/Malteada/.test(it.flavor) ? '🥛' : '🥤')} ${it.flavor}</span>`);
          it.removed.forEach(r => chips.push(`<span class="k-chip k-chip-remove">SIN ${r.toUpperCase()}</span>`));
          it.extras.forEach(e => chips.push(`<span class="k-chip k-chip-extra">+ ${e.name.toUpperCase()}</span>`));

          return `
            <div class="k-item-row">
              <div class="k-qty-box">${it.qty}</div>
              <div style="flex: 1;">
                <strong style="font-size: 1.05rem;">${it.name}</strong>
                ${chips.length ? `<div class="k-chips-wrap">${chips.join('')}</div>` : ''}
              </div>
            </div>`;
        }).join('')}

        ${order.notes ? `<div class="k-note-box">📝 ${order.notes}</div>` : ''}

        ${actionBtnHTML}
      </article>`;
  }

  function renderBoard() {
    const orders = SHStore.getOrders();
    const pending = orders.filter(o => o.status === 'Pendiente').reverse();
    const prep = orders.filter(o => o.status === 'En preparación').reverse();
    const done = orders.filter(o => o.status === 'Terminada');

    document.getElementById('k-count-pending').textContent = pending.length;
    document.getElementById('k-count-prep').textContent = prep.length;
    document.getElementById('k-count-done').textContent = done.length;

    document.getElementById('k-list-pending').innerHTML = pending.length
      ? pending.map(renderKitchenCard).join('')
      : `<div class="empty-state" style="color: #B89F8D;"><p>Sin órdenes pendientes</p></div>`;

    document.getElementById('k-list-prep').innerHTML = prep.length
      ? prep.map(renderKitchenCard).join('')
      : `<div class="empty-state" style="color: #B89F8D;"><p>Nada en parrilla ahora</p></div>`;

    document.getElementById('k-list-done').innerHTML = done.length
      ? done.map(renderKitchenCard).join('')
      : `<div class="empty-state" style="color: #B89F8D;"><p>Aún no hay órdenes terminadas</p></div>`;

    document.querySelectorAll('[data-advance-folio]').forEach(btn => {
      btn.addEventListener('click', () => {
        const folio = btn.dataset.advanceFolio;
        const nextStatus = btn.dataset.nextStatus;
        SHStore.updateOrderStatus(folio, nextStatus);
        showToast(`Orden ${folio} → ${nextStatus}`);
        renderBoard();
      });
    });

    newestFolioPop = null;
  }

  renderBoard();

  // Actualizar cronómetros cada 20 segundos
  setInterval(renderBoard, 20000);

  // Escuchar nuevas órdenes en tiempo real
  if (SHStore.channel) {
    SHStore.channel.addEventListener('message', (e) => {
      if (e.data.type === 'NEW_ORDER') {
        newestFolioPop = e.data.payload.folio;
        playNewOrderChime();
        showToast(`🔔 ¡Nueva orden ${newestFolioPop} recibida!`);
      }
      renderBoard();
    });
  }
  window.addEventListener('storage', renderBoard);
});