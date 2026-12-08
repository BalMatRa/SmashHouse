/**
 * ==========================================================================
 * SMASHHOUSE - CATALOG CONTROLLER (js/catalogo.js)
 * ==========================================================================
 */
document.addEventListener('DOMContentLoaded', () => {
  const session = SHAuth.requireRole(['admin']);
  if (!session) return;

  initAdminNotifications();
  document.getElementById('btn-logout').addEventListener('click', () => SHAuth.logout());

  const MAX_ACTIVE_ITEMS = 10;
  let editingProductId = null;

  const catalogList = document.getElementById('catalog-list');
  const modal = document.getElementById('modal-product-form');
  const form = document.getElementById('product-form');
  const formError = document.getElementById('prod-form-error');

  const illusSelect = document.getElementById('prod-illus');
  const illusPreview = document.getElementById('prod-illus-preview');
  const baseGroup = document.getElementById('prod-base-group');
  const baseList = document.getElementById('prod-base-list');
  illusSelect.innerHTML = ILLUS_OPTIONS.map(o => `<option value="${o.key}">${o.label}</option>`).join('');
  let selectedBase = [];

  const variantsGroup = document.getElementById('prod-variants-group');
  const variantsList = document.getElementById('prod-variants-list');
  let editingVariants = null;

  function renderVariants() {
    if (!editingVariants) { variantsGroup.style.display = 'none'; return; }
    variantsGroup.style.display = 'block';
    variantsList.innerHTML = editingVariants.map((v, i) => `
      <div style="display:grid;grid-template-columns:1fr 110px;gap:8px;align-items:center;">
        <span style="font-weight:600;">${v.name}</span>
        <input type="number" class="form-control" data-variant-price="${i}" min="1" max="9999" step="1" value="${v.price}" aria-label="Precio de ${v.name}">
      </div>`).join('');
    variantsList.querySelectorAll('[data-variant-price]').forEach(inp => {
      inp.addEventListener('input', () => { editingVariants[Number(inp.dataset.variantPrice)].price = parseFloat(inp.value) || 0; });
    });
  }

  function renderBaseChoices() {
    const type = typeFromIllus(illusSelect.value);
    const known = ingredientsForType(type);
    baseGroup.style.display = ANIMATED_TYPES.includes(type) ? 'block' : 'none';
    baseList.innerHTML = known.map(ing => `
      <button type="button" class="choice-card ${selectedBase.includes(ing) ? 'selected' : ''}" data-base-ing="${ing}" style="min-height: 44px; padding: 8px 10px;">
        ${selectedBase.includes(ing) ? '✓ ' : '+ '}${ing}
      </button>`).join('');
    baseList.querySelectorAll('[data-base-ing]').forEach(btn => {
      btn.addEventListener('click', () => {
        const ing = btn.dataset.baseIng;
        selectedBase = selectedBase.includes(ing) ? selectedBase.filter(x => x !== ing) : [...selectedBase, ing];
        renderBaseChoices();
      });
    });
  }

  function refreshIllusPreview() {
    illusPreview.innerHTML = getProductSVG(illusSelect.value, 84);
  }

  // Al cambiar el dibujo se cargan los ingredientes típicos de ese platillo
  illusSelect.addEventListener('change', () => {
    selectedBase = [...(DEFAULT_BASE[illusSelect.value] || [])].filter(i => ingredientsForType(typeFromIllus(illusSelect.value)).includes(i));
    refreshIllusPreview();
    renderBaseChoices();
  });
  document.getElementById('prod-category').addEventListener('change', (e) => {
    illusSelect.value = CATEGORY_DEFAULT_ILLUS[e.target.value] || 'burger-classic';
    illusSelect.dispatchEvent(new Event('change'));
  });

  // Los ingredientes se apilan siguiendo el orden lógico de KNOWN_INGREDIENTS
  function orderedBase() {
    return ingredientsForType(typeFromIllus(illusSelect.value)).filter(i => selectedBase.includes(i));
  }

  function catalogPrice(prod) {
    if (prod.variants && prod.variants.length) {
      const ps = prod.variants.map(v => v.price);
      const min = Math.min(...ps);
      return ps.some(x => x !== min) ? `Desde ${formatMoney(min)}` : formatMoney(min);
    }
    return formatMoney(prod.price);
  }

  function renderCatalog() {
    const products = SHStore.getProducts();
    const activeCount = products.filter(p => p.active).length;

    // Actualizar medidor visual
    const pct = Math.min(100, (activeCount / MAX_ACTIVE_ITEMS) * 100);
    document.getElementById('active-meter-label').textContent = `${activeCount} de ${MAX_ACTIVE_ITEMS} artículos activos`;
    const fill = document.getElementById('active-meter-fill');
    fill.style.width = `${pct}%`;
    fill.classList.toggle('full', activeCount >= MAX_ACTIVE_ITEMS);

    catalogList.innerHTML = products.map(prod => `
      <article class="product-card" style="${prod.active ? '' : 'opacity: 0.68;'}">
        <div>
          <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 10px;">
            <span style="font-size: 0.78rem; font-weight: 700; background: var(--sh-cream); padding: 3px 10px; border-radius: 99px;">
              ${prod.category}
            </span>
            <label class="switch" aria-label="Activar o desactivar ${prod.name}">
              <input type="checkbox" data-toggle-id="${prod.id}" ${prod.active ? 'checked' : ''}>
              <span class="slider"></span>
            </label>
          </div>
          <div class="product-illus">${getProductSVG(prod.illusKey, 78)}</div>
          <h2 class="product-name">${prod.name}</h2>
          <p class="product-desc">${prod.description || 'Sin descripción'}</p>
        </div>

        <div class="product-footer">
          <span class="product-price">${catalogPrice(prod)}</span>
          <button type="button" class="btn btn-outline" style="padding: 6px 14px; font-size: 0.85rem;" data-edit-id="${prod.id}">
            ✏️ Editar
          </button>
        </div>
      </article>
    `).join('');

    // Interruptor activar / desactivar (máximo 10 activos)
    catalogList.querySelectorAll('[data-toggle-id]').forEach(checkbox => {
      checkbox.addEventListener('change', (e) => {
        const id = checkbox.dataset.toggleId;
        const all = SHStore.getProducts();
        const target = all.find(p => p.id === id);
        if (!target) return;

        if (e.target.checked) {
          const currentActive = all.filter(p => p.active).length;
          if (currentActive >= MAX_ACTIVE_ITEMS) {
            e.target.checked = false;
            showToast('⚠️ Límite alcanzado: máximo 10 artículos activos. Desactiva uno primero.', 4000);
            return;
          }
          target.active = true;
          showToast(`✅ ${target.name} activado en el menú`);
        } else {
          target.active = false;
          showToast(`⏸️ ${target.name} ocultado de caja`);
        }
        SHStore.saveProducts(all);
        renderCatalog();
      });
    });

    // Botón editar
    catalogList.querySelectorAll('[data-edit-id]').forEach(btn => {
      btn.addEventListener('click', () => {
        const prod = products.find(p => p.id === btn.dataset.editId);
        if (prod) openProductModal(prod);
      });
    });
  }

  function openProductModal(product = null) {
    formError.style.display = 'none';
    if (product) {
      editingProductId = product.id;
      document.getElementById('prod-form-title').textContent = 'Editar platillo';
      document.getElementById('prod-name').value = product.name;
      document.getElementById('prod-category').value = product.category;
      document.getElementById('prod-price').value = product.price;
      document.getElementById('prod-desc').value = product.description || '';
      illusSelect.value = product.illusKey || CATEGORY_DEFAULT_ILLUS[product.category] || 'burger-classic';
      selectedBase = (product.baseIngredients || []).filter(i => KNOWN_INGREDIENTS.includes(i));
      editingVariants = product.variants && product.variants.length ? product.variants.map(v => ({ ...v })) : null;
      document.getElementById('prod-price').disabled = !!editingVariants;
      if (editingVariants) document.getElementById('prod-price').value = Math.min(...editingVariants.map(v => v.price));
    } else {
      editingVariants = null;
      document.getElementById('prod-price').disabled = false;
      editingProductId = null;
      editingVariants = null;
      document.getElementById('prod-price').disabled = false;
      document.getElementById('prod-form-title').textContent = 'Nuevo platillo';
      form.reset();
      illusSelect.value = CATEGORY_DEFAULT_ILLUS[document.getElementById('prod-category').value] || 'burger-classic';
      selectedBase = [...(DEFAULT_BASE[illusSelect.value] || [])].filter(i => KNOWN_INGREDIENTS.includes(i));
    }
    refreshIllusPreview();
    renderBaseChoices();
    renderVariants();
    modal.classList.add('open');
  }

  document.getElementById('btn-new-product').addEventListener('click', () => openProductModal(null));
  document.getElementById('btn-close-prod-modal').addEventListener('click', () => modal.classList.remove('open'));
  document.getElementById('btn-cancel-prod-modal').addEventListener('click', () => modal.classList.remove('open'));

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    formError.style.display = 'none';

    const name = document.getElementById('prod-name').value.trim();
    const category = document.getElementById('prod-category').value;
    let price = parseFloat(document.getElementById('prod-price').value);
    if (editingVariants) {
      if (editingVariants.some(v => !(v.price > 0 && v.price <= 9999))) {
        formError.textContent = 'Cada opción debe costar más de $0 y máximo $9,999.';
        formError.style.display = 'flex';
        return;
      }
      price = Math.min(...editingVariants.map(v => v.price));
    }
    const description = document.getElementById('prod-desc').value.trim();

    if (!name) {
      formError.textContent = 'El nombre del platillo es obligatorio.';
      formError.style.display = 'flex';
      return;
    }

    if (isNaN(price) || price <= 0 || price > 9999) {
      formError.textContent = 'El precio debe ser mayor a $0 y máximo $9,999.';
      formError.style.display = 'flex';
      return;
    }

    const all = SHStore.getProducts();
    const isDuplicate = all.some(p =>
      p.name.toLowerCase() === name.toLowerCase() && p.id !== editingProductId
    );

    if (isDuplicate) {
      formError.textContent = `Ya existe un platillo llamado "${name}". Usa un nombre distinto.`;
      formError.style.display = 'flex';
      return;
    }

    if (editingProductId) {
      const idx = all.findIndex(p => p.id === editingProductId);
      if (idx !== -1) {
        const illusKey = illusSelect.value;
        const type = typeFromIllus(illusKey);
        all[idx] = {
          ...all[idx], name, category, price, description, illusKey, type,
          hasDrinkFlavor: editingVariants ? false : (type === 'combo' || type === 'drink'),
          baseIngredients: ANIMATED_TYPES.includes(type) ? orderedBase() : (all[idx].illusKey === illusKey ? all[idx].baseIngredients : DEFAULT_BASE[illusKey])
        };
        if (editingVariants) all[idx].variants = editingVariants;
      }
      showToast(`✏️ ${name} actualizado`);
    } else {
      const activeCount = all.filter(p => p.active).length;
      const canActivate = activeCount < MAX_ACTIVE_ITEMS;
      const illusKey = illusSelect.value;
      const type = typeFromIllus(illusKey);
      const defaults = {
        type,
        illusKey,
        hasDrinkFlavor: type === 'combo' || type === 'drink',
        baseIngredients: ANIMATED_TYPES.includes(type) ? orderedBase() : [...DEFAULT_BASE[illusKey]]
      };

      all.push({
        id: `prod-${Date.now()}`,
        name,
        category,
        price,
        description: description || 'Preparado al momento en SmashHouse.',
        active: canActivate,
        customizable: true,
        ...defaults
      });

      if (!canActivate) {
        showToast(`Se creó "${name}" desactivado porque ya tienes 10 artículos activos.`, 4200);
      } else {
        showToast(`🍔 "${name}" agregado y activado en el menú`);
      }
    }

    SHStore.saveProducts(all);
    modal.classList.remove('open');
    renderCatalog();
  });

  renderCatalog();
});