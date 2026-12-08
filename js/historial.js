/**
 * ==========================================================================
 * SMASHHOUSE - HISTORY & SALES CONTROLLER (js/historial.js)
 * ==========================================================================
 */
document.addEventListener('DOMContentLoaded', () => {
  const session = SHAuth.requireRole(['admin', 'cocinero']);
  if (!session) return;

  const isAdmin = session.role === 'admin';
  document.getElementById('btn-logout').addEventListener('click', () => SHAuth.logout());

  // Configurar navegación según rol
  const navEl = document.getElementById('dynamic-nav');
  if (isAdmin) {
    document.getElementById('brand-home-link').href = 'admin.html';
    navEl.innerHTML = `
      <a href="admin.html" class="nav-link">Tomar pedido</a>
      <a href="pedidos.html" class="nav-link">Pedidos</a>
      <a href="catalogo.html" class="nav-link">Menú</a>
      <a href="historial.html" class="nav-link active">Ventas</a>`;
  } else {
    document.getElementById('brand-home-link').href = 'cocina.html';
    document.getElementById('history-page-title').textContent = 'Historial de órdenes';
    document.getElementById('admin-analytics-section').style.display = 'none';
    navEl.innerHTML = `
      <a href="cocina.html" class="nav-link">Cocina</a>
      <a href="historial.html" class="nav-link active">Historial</a>`;
  }

  let dateRange = 'today';
  let customFrom = null;
  let customTo = null;
  let searchQuery = '';
  let expandedFolio = null;

  // Filtros de fechas
  const customBox = document.getElementById('custom-date-box');
  document.querySelectorAll('#date-filter-chips .cat-chip').forEach(chip => {
    chip.addEventListener('click', () => {
      document.querySelectorAll('#date-filter-chips .cat-chip').forEach(c => c.classList.remove('active'));
      chip.classList.add('active');
      dateRange = chip.dataset.range;
      customBox.style.display = dateRange === 'custom' ? 'flex' : 'none';
      if (dateRange !== 'custom') renderAll();
    });
  });

  document.getElementById('btn-apply-dates').addEventListener('click', () => {
    const fromVal = document.getElementById('date-from').value;
    const toVal = document.getElementById('date-to').value;
    const errEl = document.getElementById('date-range-error');
    errEl.textContent = '';

    if (!fromVal || !toVal) {
      errEl.textContent = 'Selecciona ambas fechas.';
      return;
    }
    const start = new Date(fromVal + 'T00:00:00').getTime();
    const end = new Date(toVal + 'T23:59:59').getTime();
    if (start > end) {
      errEl.textContent = 'La fecha "Desde" no puede ser mayor que "Hasta".';
      return;
    }
    customFrom = start;
    customTo = end;
    renderAll();
  });

  document.getElementById('input-search-orders').addEventListener('input', (e) => {
    searchQuery = e.target.value.trim().toLowerCase();
    renderAll();
  });

  function filterOrders() {
    const orders = SHStore.getOrders();
    const now = new Date();
    const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
    const sevenDaysAgo = startOfToday - 6 * 24 * 60 * 60 * 1000;

    return orders.filter(o => {
      if (dateRange === 'today' && o.createdAt < startOfToday) return false;
      if (dateRange === '7days' && o.createdAt < sevenDaysAgo) return false;
      if (dateRange === 'custom' && customFrom && customTo) {
        if (o.createdAt < customFrom || o.createdAt > customTo) return false;
      }
      if (searchQuery) {
        const matchFolio = o.folio.toLowerCase().includes(searchQuery);
        const matchClient = (o.customerName || '').toLowerCase().includes(searchQuery);
        if (!matchFolio && !matchClient) return false;
      }
      return true;
    });
  }

  function renderAnalytics(filtered) {
    if (!isAdmin) return;

    const totalSales = filtered.reduce((sum, o) => sum + o.total, 0);
    const count = filtered.length;
    const avg = count > 0 ? totalSales / count : 0;

    document.getElementById('kpi-total-sales').textContent = formatMoney(totalSales);
    document.getElementById('kpi-order-count').textContent = count;
    document.getElementById('kpi-avg-ticket').textContent = formatMoney(avg);

    // Gráfica de barras por día
    const dailyMap = {};
    filtered.forEach(o => {
      const dayKey = new Date(o.createdAt).toLocaleDateString('es-MX', { day: '2-digit', month: 'short' });
      dailyMap[dayKey] = (dailyMap[dayKey] || 0) + o.total;
    });
    const days = Object.keys(dailyMap);
    const maxDayVal = Math.max(...Object.values(dailyMap), 1);

    const dailyChartEl = document.getElementById('chart-daily-bars');
    if (days.length === 0) {
      dailyChartEl.innerHTML = `<p style="color: var(--sh-brown-light); margin: auto;">Sin datos en este periodo</p>`;
    } else {
      dailyChartEl.innerHTML = days.map(d => {
        const val = dailyMap[d];
        const heightPct = Math.max(8, Math.round((val / maxDayVal) * 100));
        return `
          <div class="bar-col">
            <small style="font-weight: 700; font-size: 0.75rem; margin-bottom: 4px;">${formatMoney(val)}</small>
            <div class="bar-rect" style="height: ${heightPct}%;"></div>
            <small style="font-size: 0.75rem; margin-top: 6px; color: var(--sh-brown-light);">${d}</small>
          </div>`;
      }).join('');
    }

    // Barras por forma de pago
    const methods = ['Efectivo', 'Tarjeta', 'Transferencia'];
    const payChartEl = document.getElementById('chart-payment-bars');
    payChartEl.innerHTML = methods.map(m => {
      const sum = filtered.filter(o => o.paymentMethod === m).reduce((acc, o) => acc + o.total, 0);
      const pct = totalSales > 0 ? Math.round((sum / totalSales) * 100) : 0;
      return `
        <div>
          <div style="display: flex; justify-content: space-between; font-size: 0.88rem; font-weight: 700; margin-bottom: 4px;">
            <span>${m}</span>
            <span>${formatMoney(sum)} (${pct}%)</span>
          </div>
          <div class="meter-track" style="height: 12px; margin-top: 0;">
            <div class="meter-fill" style="width: ${pct}%;"></div>
          </div>
        </div>`;
    }).join('');
  }

  function renderTable(filtered) {
    const thead = document.getElementById('history-table-head');
    const tbody = document.getElementById('history-table-body');

    thead.innerHTML = isAdmin
      ? `<tr><th>Folio</th><th>Fecha y hora</th><th>Cliente</th><th>Pago</th><th>Estado</th><th>Total</th><th>Detalle</th></tr>`
      : `<tr><th>Folio</th><th>Fecha y hora</th><th>Consumo</th><th>Estado</th><th>Detalle</th></tr>`;

    if (filtered.length === 0) {
      tbody.innerHTML = `
        <tr>
          <td colspan="${isAdmin ? 7 : 5}">
            <div class="empty-state">
              <span class="empty-state-icon">📋</span>
              <p>No se encontraron órdenes con los filtros seleccionados.</p>
            </div>
          </td>
        </tr>`;
      return;
    }

    tbody.innerHTML = filtered.map(order => {
      const dateStr = new Date(order.createdAt).toLocaleString('es-MX', { dateStyle: 'short', timeStyle: 'short' });
      const isExpanded = expandedFolio === order.folio;

      const mainRow = isAdmin
        ? `<tr>
            <td><span class="folio-badge">${order.folio}</span></td>
            <td>${dateStr}</td>
            <td>${order.customerName}</td>
            <td>${order.paymentMethod}</td>
            <td><strong>${order.status}</strong></td>
            <td><strong>${formatMoney(order.total)}</strong></td>
            <td><button type="button" class="btn btn-outline" style="padding: 6px 14px; font-size: 0.82rem;" data-toggle-detail="${order.folio}">${isExpanded ? 'Ocultar' : 'Ver'}</button></td>
          </tr>`
        : `<tr>
            <td><span class="folio-badge">${order.folio}</span></td>
            <td>${dateStr}</td>
            <td>${order.orderType}</td>
            <td><strong>${order.status}</strong></td>
            <td><button type="button" class="btn btn-outline" style="padding: 6px 14px; font-size: 0.82rem;" data-toggle-detail="${order.folio}">${isExpanded ? 'Ocultar' : 'Ver'}</button></td>
          </tr>`;

      const detailRow = isExpanded ? `
        <tr style="background: var(--sh-cream);">
          <td colspan="${isAdmin ? 7 : 5}">
            <div style="padding: 10px 6px;">
              <strong>Artículos:</strong>
              <ul style="margin: 6px 0 10px 20px;">
                ${order.items.map(it => `<li>${it.qty}x ${it.name} ${it.cookingTerm ? `(${it.cookingTerm})` : ''} ${it.flavor ? `[${it.flavor}]` : ''}</li>`).join('')}
              </ul>
              ${order.notes ? `<p style="margin-bottom: 10px;"><strong>Nota:</strong> ${order.notes}</p>` : ''}
              ${isAdmin ? `<button type="button" class="btn btn-secondary" style="padding: 6px 14px; font-size: 0.84rem;" data-open-tickets="${order.folio}">🧾 Ver tickets</button>` : ''}
            </div>
          </td>
        </tr>` : '';

      return mainRow + detailRow;
    }).join('');

    tbody.querySelectorAll('[data-toggle-detail]').forEach(btn => {
      btn.addEventListener('click', () => {
        const f = btn.dataset.toggleDetail;
        expandedFolio = expandedFolio === f ? null : f;
        renderAll();
      });
    });

    tbody.querySelectorAll('[data-open-tickets]').forEach(btn => {
      btn.addEventListener('click', () => {
        const order = filtered.find(o => o.folio === btn.dataset.openTickets);
        if (order) showHistoryTickets(order);
      });
    });
  }

  function showHistoryTickets(order) {
    const dateStr = new Date(order.createdAt).toLocaleString('es-MX', { dateStyle: 'short', timeStyle: 'short' });
    document.getElementById('print-tickets-area').innerHTML = `
      <div class="thermal-ticket">
        <div class="ticket-header">
          <strong>SMASHHOUSE · TICKET CLIENTE</strong><br>
          <strong style="font-size: 1.25rem;">${order.folio}</strong><br>
          <small>${dateStr} · ${order.orderType}</small>
        </div>
        ${order.items.map(it => `<div class="ticket-row"><span>${it.qty}x ${it.name}</span><span>${formatMoney(it.unitPrice * it.qty)}</span></div>`).join('')}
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
        ${order.items.map(it => `<div><strong>[ ${it.qty} ] ${it.name}</strong></div>`).join('')}
        ${order.notes ? `<div style="margin-top: 8px; font-weight: 800;">NOTA: ${order.notes}</div>` : ''}
      </div>`;
    document.getElementById('modal-history-tickets').classList.add('open');
  }

  document.getElementById('btn-close-hist-modal').addEventListener('click', () => document.getElementById('modal-history-tickets').classList.remove('open'));
  document.getElementById('btn-done-hist').addEventListener('click', () => document.getElementById('modal-history-tickets').classList.remove('open'));
  document.getElementById('btn-print-hist').addEventListener('click', () => window.print());

  function renderAll() {
    const filtered = filterOrders();
    renderAnalytics(filtered);
    renderTable(filtered);
  }

  renderAll();
});