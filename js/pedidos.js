/**
 * ==========================================================================
 * SMASHHOUSE - PEDIDOS TRACKING CONTROLLER (js/pedidos.js)
 * ==========================================================================
 */
document.addEventListener('DOMContentLoaded', () => {
  const session = SHAuth.requireRole(['admin']);
  if (!session) return;

  initAdminNotifications();
  document.getElementById('btn-logout').addEventListener('click', () => SHAuth.logout());

  const readyContainer = document.getElementById('list-ready-orders');
  const cookingContainer = document.getElementById('list-cooking-orders');
  const STEPS = ['Pendiente', 'En preparación', 'Terminada', 'Entregada'];

  function renderStepper(currentStatus) {
    const currentIdx = STEPS.indexOf(currentStatus);
    return `
      <div class="stepper-bar" aria-label="Estado: ${currentStatus}">
        ${STEPS.map((step, i) => {
          let cls = 'step-pill';
          if (i < currentIdx) cls += ' done';
          else if (i === currentIdx) cls += ' current';
          return `<div class="${cls}">${step}</div>`;
        }).join('')}
      </div>`;
  }

  function renderCard(order, isReady) {
    const timeStr = new Date(order.createdAt).toLocaleTimeString('es-MX', { hour: '2-digit', minute: '2-digit' });
    const itemsSummary = order.items.map(it => `${it.qty}x ${it.name}`).join(', ');

    return `
      <article class="order-track-card ${isReady ? 'is-ready' : ''}" data-folio="${order.folio}">
        <div style="display: flex; justify-content: space-between; align-items: center;">
          <div>
            <span class="folio-badge">${order.folio}</span>
            <strong style="margin-left: 8px;">${order.customerName}</strong>
            <span style="font-size: 0.82rem; color: var(--sh-brown-light); margin-left: 6px;">· ${order.orderType}</span>
          </div>
          <span style="font-size: 0.85rem; font-weight: 600;">${timeStr} · ${formatMoney(order.total)}</span>
        </div>

        ${renderStepper(order.status)}

        <p style="font-size: 0.92rem; margin-bottom: 12px;">${itemsSummary}</p>

        <div style="display: flex; gap: 10px; justify-content: flex-end; flex-wrap: wrap;">
          <button type="button" class="btn btn-outline" style="padding: 8px 16px; font-size: 0.85rem;" data-view-tickets="${order.folio}">
            🧾 Ver tickets
          </button>
          ${isReady ? `
            <button type="button" class="btn btn-success" style="padding: 8px 18px; font-size: 0.9rem;" data-deliver-folio="${order.folio}">
              Entregar al cliente
            </button>` : ''}
        </div>
      </article>`;
  }

  function renderAll() {
    const orders = SHStore.getOrders();
    const readyOrders = orders.filter(o => o.status === 'Terminada');
    const cookingOrders = orders.filter(o => o.status === 'Pendiente' || o.status === 'En preparación');

    document.getElementById('count-ready').textContent = readyOrders.length;
    document.getElementById('count-cooking').textContent = cookingOrders.length;

    readyContainer.innerHTML = readyOrders.length
      ? readyOrders.map(o => renderCard(o, true)).join('')
      : `<div class="empty-state"><span class="empty-state-icon">🛎️</span><p>No hay órdenes pendientes de entrega.</p></div>`;

    cookingContainer.innerHTML = cookingOrders.length
      ? cookingOrders.map(o => renderCard(o, false)).join('')
      : `<div class="empty-state"><span class="empty-state-icon">🍳</span><p>La cocina está al día, sin órdenes activas.</p></div>`;

    document.querySelectorAll('[data-deliver-folio]').forEach(btn => {
      btn.addEventListener('click', () => {
        const folio = btn.dataset.deliverFolio;
        SHStore.updateOrderStatus(folio, 'Entregada');
        showToast(`✅ Orden ${folio} entregada al cliente`);
        renderAll();
      });
    });

    document.querySelectorAll('[data-view-tickets]').forEach(btn => {
      btn.addEventListener('click', () => {
        const order = orders.find(o => o.folio === btn.dataset.viewTickets);
        if (order) openReprintModal(order);
      });
    });
  }

  function openReprintModal(order) {
    const dateStr = new Date(order.createdAt).toLocaleString('es-MX', { dateStyle: 'short', timeStyle: 'short' });
    document.getElementById('print-tickets-area').innerHTML = `
      <div class="thermal-ticket">
        <div class="ticket-header">
          <strong>SMASHHOUSE · TICKET CLIENTE</strong><br>
          <strong style="font-size: 1.25rem;">${order.folio}</strong><br>
          <small>${dateStr} · ${order.orderType}</small>
        </div>
        ${order.items.map(it => `
          <div class="ticket-row">
            <span>${it.qty}x ${it.name}</span>
            <span>${formatMoney(it.unitPrice * it.qty)}</span>
          </div>`).join('')}
        <div style="border-top: 1px dashed #999; margin-top: 8px; padding-top: 8px; font-weight: 800;" class="ticket-row">
          <span>TOTAL (${order.paymentMethod})</span>
          <span>${formatMoney(order.total)}</span>
        </div>
      </div>
      <div class="thermal-ticket">
        <div class="ticket-header">
          <strong>COMANDA COCINA · ${order.folio}</strong><br>
          <small>${order.orderType.toUpperCase()} · ${order.customerName}</small>
        </div>
        ${order.items.map(it => `
          <div style="margin-bottom: 6px;">
            <strong>[ ${it.qty} ] ${it.name}</strong><br>
            <small>${[it.cookingTerm, it.flavor, ...it.removed.map(r => 'SIN ' + r), ...it.extras.map(e => '+ ' + e.name)].filter(Boolean).join(' · ')}</small>
          </div>`).join('')}
        ${order.notes ? `<div style="margin-top: 8px; font-weight: 800;">NOTA: ${order.notes}</div>` : ''}
      </div>`;
    document.getElementById('modal-reprint').classList.add('open');
  }

  document.getElementById('btn-close-reprint').addEventListener('click', () => document.getElementById('modal-reprint').classList.remove('open'));
  document.getElementById('btn-done-reprint').addEventListener('click', () => document.getElementById('modal-reprint').classList.remove('open'));
  document.getElementById('btn-do-reprint').addEventListener('click', () => window.print());

  renderAll();

  if (SHStore.channel) {
    SHStore.channel.addEventListener('message', renderAll);
  }
  window.addEventListener('storage', renderAll);
});