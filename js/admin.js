/**
 * ==========================================================================
 * SMASHHOUSE - ADMIN POS CONTROLLER (js/admin.js)
 * ==========================================================================
 */
document.addEventListener('DOMContentLoaded', () => {
  const session = SHAuth.requireRole(['admin']);
  if (!session) return;

  initAdminNotifications();

  // Estado del carrito actual
  let cart = [];
  let selectedCategory = 'Todo';
  let orderType = 'Comer aquí';
  let editingCartIndex = null;

  // Estado del modal de personalización
  let activeProduct = null;
  let customState = {
    cookingTerm: 'Al punto',
    removed: [],
    extras: [],
    flavor: '',
    qty: 1
  };

  // Instancia de la escena de física 2D
  const physicsScene = new IngredientPhysicsScene('ingredients-physics-canvas');

  // Saludo según la hora
  const hour = new Date().getHours();
  let greeting = '¡Buenos días!';
  if (hour >= 12 && hour < 19) greeting = '¡Buenas tardes!';
  else if (hour >= 19 || hour < 5) greeting = '¡Buenas noches!';
  document.getElementById('greeting-title').textContent = `${greeting} ¿Qué se te antoja?`;

  // Cerrar sesión
  document.getElementById('btn-logout').addEventListener('click', () => SHAuth.logout());

  // Actualizar badge del folio actual
  function updateFolioDisplay() {
    const folio = SHStore.peekNextFolio();
    const badge = document.getElementById('current-folio-badge');
    badge.textContent = folio;
    badge.dataset.folio = folio;
  }
  updateFolioDisplay();

  // ========================================================================
  // RENDERIZADO DEL MENÚ Y FILTROS DE CATEGORÍA
  // ========================================================================
  const productsGrid = document.getElementById('products-grid');

  function priceLabel(prod) {
    if (prod.variants && prod.variants.length) {
      const prices = prod.variants.map(v => v.price);
      const min = Math.min(...prices);
      return prices.some(x => x !== min) ? `Desde ${formatMoney(min)}` : formatMoney(min);
    }
    return formatMoney(prod.price);
  }

  function renderProducts() {
    const allProducts = SHStore.getProducts().filter(p => p.active);
    const filtered = selectedCategory === 'Todo'
      ? allProducts
      : allProducts.filter(p => p.category === selectedCategory);

    if (filtered.length === 0) {
      productsGrid.innerHTML = `
        <div class="empty-state" style="grid-column: 1 / -1;">
          <span class="empty-state-icon">🍔</span>
          <h3>No hay platillos activos en esta categoría</h3>
          <p>Actívalos desde la sección Menú o elige otra categoría.</p>
        </div>`;
      return;
    }

    productsGrid.innerHTML = filtered.map(prod => `
      <article class="product-card" data-product-id="${prod.id}" tabindex="0" role="button" aria-label="Personalizar ${prod.name}, ${priceLabel(prod)}">
        <div>
          <div class="product-illus">
            ${getProductSVG(prod.illusKey, 130)}
          </div>
          <h2 class="product-name">${prod.name}</h2>
          <p class="product-desc">${prod.description}</p>
        </div>
        <div class="product-footer">
          <span class="product-price">${priceLabel(prod)}</span>
          <span class="btn-add-circle" aria-hidden="true">+</span>
        </div>
      </article>
    `).join('');

    productsGrid.querySelectorAll('.product-card').forEach(card => {
      const openHandler = () => {
        const prod = allProducts.find(p => p.id === card.dataset.productId);
        if (prod) openCustomizer(prod);
      };
      card.addEventListener('click', openHandler);
      card.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          openHandler();
        }
      });
    });
  }

  document.querySelectorAll('#category-chips .cat-chip').forEach(chip => {
    chip.addEventListener('click', () => {
      document.querySelectorAll('#category-chips .cat-chip').forEach(c => c.classList.remove('active'));
      chip.classList.add('active');
      selectedCategory = chip.dataset.category;
      renderProducts();
    });
  });

  renderProducts();

  // ========================================================================
  // MODAL DE PERSONALIZACIÓN + ESCENA DE FÍSICA 2D
  // ========================================================================
  const modalCust = document.getElementById('modal-customizer');
  const optionsContainer = document.getElementById('customizer-options-container');
  const addBtn = document.getElementById('btn-add-to-cart');
  const qtyValEl = document.getElementById('cust-qty-val');

  function isAnimatedBase(p) {
    return ANIMATED_TYPES.includes(p.type);
  }
  function isSide(p) { return p.illusKey === 'fries' || p.illusKey === 'onion-rings'; }
  function hasVariants(p) { return !!(p && p.variants && p.variants.length); }
  function currentVariant() {
    if (!hasVariants(activeProduct)) return null;
    return activeProduct.variants.find(v => v.name === customState.flavor) || activeProduct.variants[0];
  }

  function openCustomizer(product, existingItem = null, cartIndex = null) {
    activeProduct = product;
    editingCartIndex = cartIndex;

    const needsCooking = product.type === 'burger' || product.type === 'combo';
    if (existingItem) {
      customState = {
        cookingTerm: existingItem.cookingTerm || (needsCooking ? 'Al punto' : ''),
        removed: [...existingItem.removed],
        extras: existingItem.extras.map(e => ({ ...e })),
        flavor: existingItem.flavor || (hasVariants(product) ? product.variants[0].name : (product.hasDrinkFlavor ? 'Cola' : '')),
        qty: existingItem.qty
      };
    } else {
      customState = {
        cookingTerm: needsCooking ? 'Al punto' : '',
        removed: [],
        extras: [],
        flavor: hasVariants(product) ? product.variants[0].name : (product.hasDrinkFlavor ? 'Cola' : ''),
        qty: 1
      };
    }

    document.getElementById('cust-modal-title').textContent = product.name;
    document.getElementById('cust-modal-subtitle').textContent = product.description;
    document.getElementById('cust-base-price-badge').textContent = hasVariants(product) ? priceLabel(product) : `Base ${formatMoney(product.price)}`;
    physicsScene.setMode(product.type === 'hotdog' ? 'hotdog' : 'burger');
    SHStage.render(product, customState.flavor);
    qtyValEl.textContent = customState.qty;

    renderCustomizerOptions();
    updateCustomizerTotal();

    modalCust.classList.add('open');

    // Inicializar escena de física: si ya tenía personalización, reconstruir al instante;
    // si es nuevo, los ingredientes base caen uno por uno sobre la carne, en orden.
    setTimeout(() => {
      const baseIds = (product.baseIngredients || []).filter(ing => !customState.removed.includes(ing));
      const extraIds = customState.extras.map(ex => ex.id).filter(id => id !== 'extra-salchicha');
      const hasSausage = customState.extras.some(ex => ex.id === 'extra-salchicha');
      if (isSide(product)) {
        physicsScene.clear();
        customState.extras.forEach(ex => SHStage.toggleSideExtra(ex.id, true, true));
        return;
      }
      if (existingItem) {
        physicsScene.restoreInstant(isAnimatedBase(product) ? [...baseIds, ...extraIds] : extraIds);
        if (product.type === 'hotdog') { SHStage.setSausage(hasSausage, true); physicsScene.setSausage(hasSausage, true); }
        physicsScene.start();
      } else {
        physicsScene.clear();
        physicsScene.start();
        if (isAnimatedBase(product)) physicsScene.spawnSequence(baseIds, 150);
      }
    }, 40);
  }

  function closeCustomizer() {
    modalCust.classList.remove('open');
    physicsScene.clear();
    physicsScene.stop();
    activeProduct = null;
    editingCartIndex = null;
  }

  function renderCustomizerOptions() {
    let html = '';

    // 1. Término de la carne (obligatorio en hamburguesas y combos)
    if (activeProduct.type === 'burger' || activeProduct.type === 'combo') {
      html += `
        <div>
          <div class="option-section-title">
            <span>Término de la carne</span>
            <span class="required-badge">Obligatorio</span>
          </div>
          <div class="option-pills-grid">
            ${COOKING_TERMS.map(term => `
              <button type="button" class="choice-card ${customState.cookingTerm === term ? 'selected' : ''}" data-cook-term="${term}">
                <span>🔥 ${term}</span>
              </button>
            `).join('')}
          </div>
        </div>`;
    }

    // 2a. Variantes (Bebidas, Postres): cada opción con su precio
    if (hasVariants(activeProduct)) {
      const sel = currentVariant();
      html += `
        <div>
          <div class="option-section-title">
            <span>${activeProduct.variantLabel || 'Elige una opción'}</span>
            <span class="required-badge">Obligatorio</span>
          </div>
          <div class="option-pills-grid">
            ${activeProduct.variants.map(v => `
              <button type="button" class="choice-card ${sel.name === v.name ? 'selected' : ''}" data-variant="${v.name}">
                <span>${sel.name === v.name ? '✓ ' : ''}${v.name}</span>
                <small style="color: var(--sh-brown-light);">${formatMoney(v.price)}</small>
              </button>
            `).join('')}
          </div>
        </div>`;
    }

    // 2b. Sabor de refresco (productos propios sin variantes)
    if (activeProduct.hasDrinkFlavor && !hasVariants(activeProduct)) {
      html += `
        <div>
          <div class="option-section-title">
            <span>Sabor del refresco</span>
            <span class="required-badge">Obligatorio</span>
          </div>
          <div class="option-pills-grid">
            ${DRINK_FLAVORS.map(flav => `
              <button type="button" class="choice-card ${customState.flavor === flav ? 'selected' : ''}" data-drink-flavor="${flav}">
                <span>🥤 ${flav}</span>
              </button>
            `).join('')}
          </div>
        </div>`;
    }

    // 3. Quitar ingredientes base
    if (activeProduct.baseIngredients && activeProduct.baseIngredients.length > 0) {
      html += `
        <div>
          <div class="option-section-title">
            <span>¿Quitar algún ingrediente?</span>
          </div>
          <div class="option-pills-grid">
            ${activeProduct.baseIngredients.map(ing => {
              const isRemoved = customState.removed.includes(ing);
              return `
                <button type="button" class="choice-card removed-style ${isRemoved ? 'selected' : ''}" data-remove-ing="${ing}">
                  <span>${isRemoved ? '✕ Sin ' + ing : '✓ Con ' + ing}</span>
                </button>`;
            }).join('')}
          </div>
        </div>`;
    }

    // 4. Extras con costo
    if (extrasFor(activeProduct).length > 0) {
      html += `
        <div>
          <div class="option-section-title">
            <span>Agregar extras</span>
          </div>
          <div class="option-pills-grid">
            ${extrasFor(activeProduct).map(ex => {
              const isSelected = customState.extras.some(e => e.id === ex.id);
              return `
                <button type="button" class="choice-card ${isSelected ? 'selected' : ''}" data-extra-id="${ex.id}">
                  <span>${isSelected ? '✓ ' : '+ '}${ex.name}</span>
                  <small style="color: var(--sh-brown-light);">+${formatMoney(ex.price)}</small>
                </button>`;
            }).join('')}
          </div>
        </div>`;
    }

    optionsContainer.innerHTML = html;

    // Listeners de opciones + disparos de física 2D
    optionsContainer.querySelectorAll('[data-cook-term]').forEach(btn => {
      btn.addEventListener('click', () => {
        customState.cookingTerm = btn.dataset.cookTerm;
        renderCustomizerOptions();
      });
    });

    optionsContainer.querySelectorAll('[data-variant]').forEach(btn => {
      btn.addEventListener('click', () => {
        customState.flavor = btn.dataset.variant;
        const art = document.getElementById('stage-variant-art');
        if (art) {
          const v = currentVariant();
          art.innerHTML = getProductSVG(v.art || activeProduct.illusKey, 170);
          art.classList.remove('variant-swap');
          void art.offsetWidth;
          art.classList.add('variant-swap');
        }
        renderCustomizerOptions();
        updateCustomizerTotal();
      });
    });

    optionsContainer.querySelectorAll('[data-drink-flavor]').forEach(btn => {
      btn.addEventListener('click', () => {
        customState.flavor = btn.dataset.drinkFlavor;
        renderCustomizerOptions();
      });
    });

    optionsContainer.querySelectorAll('[data-remove-ing]').forEach(btn => {
      btn.addEventListener('click', () => {
        const ing = btn.dataset.removeIng;
        const idx = customState.removed.indexOf(ing);
        if (idx === -1) {
          // Se quitó el ingrediente -> Aspiradora lo succiona
          customState.removed.push(ing);
          if (isAnimatedBase(activeProduct)) physicsScene.removeIngredient(ing);
        } else {
          // Se volvió a poner el ingrediente -> Cae desde arriba
          customState.removed.splice(idx, 1);
          if (isAnimatedBase(activeProduct)) physicsScene.spawnIngredient(ing);
        }
        renderCustomizerOptions();
      });
    });

    optionsContainer.querySelectorAll('[data-extra-id]').forEach(btn => {
      btn.addEventListener('click', () => {
        const exId = btn.dataset.extraId;
        const idx = customState.extras.findIndex(e => e.id === exId);
        if (idx === -1) {
          const extraObj = EXTRAS_CATALOG.find(e => e.id === exId);
          customState.extras.push({ ...extraObj });
          routeExtra(exId, true);
        } else {
          customState.extras.splice(idx, 1);
          routeExtra(exId, false);
        }
        renderCustomizerOptions();
        updateCustomizerTotal();
      });
    });
  }

  // Papas/aros: pop DOM; hot dog: salchicha extra + pops; hamburguesa: caen y se aspiran
  function routeExtra(exId, on) {
    if (isSide(activeProduct)) { SHStage.toggleSideExtra(exId, on); return; }
    if (activeProduct.type === 'hotdog' && exId === 'extra-salchicha') {
      SHStage.setSausage(on);
      physicsScene.setSausage(on);
      if (on) physicsScene.playSound('pop'); else physicsScene.playSound('pop');
      return;
    }
    if (on) physicsScene.spawnIngredient(exId);
    else physicsScene.removeIngredient(exId);
  }

  function calculateCurrentItemUnitPrice() {
    if (!activeProduct) return 0;
    const extrasSum = customState.extras.reduce((sum, e) => sum + e.price, 0);
    const v = currentVariant();
    return (v ? v.price : activeProduct.price) + extrasSum;
  }

  function updateCustomizerTotal() {
    const unitPrice = calculateCurrentItemUnitPrice();
    const subtotal = unitPrice * customState.qty;
    const label = editingCartIndex !== null ? 'Guardar cambios' : 'Agregar al pedido';
    addBtn.textContent = `${label} · ${formatMoney(subtotal)}`;
  }

  document.getElementById('btn-cust-minus').addEventListener('click', () => {
    if (customState.qty > 1) {
      customState.qty--;
      qtyValEl.textContent = customState.qty;
      updateCustomizerTotal();
    }
  });

  document.getElementById('btn-cust-plus').addEventListener('click', () => {
    if (customState.qty < 99) {
      customState.qty++;
      qtyValEl.textContent = customState.qty;
      updateCustomizerTotal();
    }
  });

  // Botón silenciar sonido de física
  const muteBtn = document.getElementById('btn-toggle-anim-sound');
  muteBtn.textContent = physicsScene.muted ? '🔇 Silencio' : '🔊 Sonido';
  muteBtn.addEventListener('click', () => {
    const isMuted = physicsScene.toggleMute();
    muteBtn.textContent = isMuted ? '🔇 Silencio' : '🔊 Sonido';
  });

  document.getElementById('btn-close-customizer').addEventListener('click', closeCustomizer);

  // Agregar al pedido (fusionando líneas idénticas)
  addBtn.addEventListener('click', () => {
    if (!activeProduct) return;

    const unitPrice = calculateCurrentItemUnitPrice();
    const newItem = {
      productId: activeProduct.id,
      name: activeProduct.name,
      illusKey: (currentVariant() && currentVariant().art) || activeProduct.illusKey,
      category: activeProduct.category,
      unitPrice,
      qty: customState.qty,
      cookingTerm: customState.cookingTerm,
      removed: [...customState.removed].sort(),
      extras: [...customState.extras].sort((a, b) => a.id.localeCompare(b.id)),
      flavor: customState.flavor
    };

    if (editingCartIndex !== null) {
      cart[editingCartIndex] = newItem;
      showToast(`✏️ ${newItem.name} actualizado`);
    } else {
      // Buscar línea idéntica para fusionar
      const matchIdx = cart.findIndex(item =>
        item.productId === newItem.productId &&
        item.cookingTerm === newItem.cookingTerm &&
        item.flavor === newItem.flavor &&
        JSON.stringify(item.removed) === JSON.stringify(newItem.removed) &&
        JSON.stringify(item.extras) === JSON.stringify(newItem.extras)
      );

      if (matchIdx !== -1) {
        cart[matchIdx].qty = Math.min(99, cart[matchIdx].qty + newItem.qty);
      } else {
        cart.push(newItem);
      }
      showToast(`🍔 ${newItem.name} agregado al pedido`);
    }

    renderCart();
    closeCustomizer();
  });

  // ========================================================================
  // CARRITO LATERAL Y VALIDACIONES
  // ========================================================================
  const cartListEl = document.getElementById('cart-items-list');
  const totalAmountEl = document.getElementById('cart-total-amount');
  const btnCobrar = document.getElementById('btn-cobrar');

  function getCartTotal() {
    return cart.reduce((sum, item) => sum + item.unitPrice * item.qty, 0);
  }

  function renderCart() {
    const total = getCartTotal();
    const totalCount = cart.reduce((sum, item) => sum + item.qty, 0);

    totalAmountEl.textContent = formatMoney(total);
    btnCobrar.textContent = `Cobrar ${formatMoney(total)}`;
    btnCobrar.disabled = cart.length === 0;

    document.getElementById('mobile-fab-count').textContent = `Ver pedido (${totalCount})`;
    document.getElementById('mobile-fab-total').textContent = formatMoney(total);

    if (cart.length === 0) {
      cartListEl.innerHTML = `
        <div class="empty-state">
          <span class="empty-state-icon">🛒</span>
          <strong>Tu pedido está vacío</strong>
          <p style="font-size: 0.85rem; margin-top: 4px;">Selecciona productos del menú para comenzar.</p>
        </div>`;
      return;
    }

    cartListEl.innerHTML = cart.map((item, idx) => {
      const mods = [];
      if (item.cookingTerm) mods.push(`Término: ${item.cookingTerm}`);
      if (item.flavor) mods.push(`${item.category === 'Postres' ? 'Postre' : (/Malteada/.test(item.flavor) ? 'Bebida' : 'Sabor')}: ${item.flavor}`);
      if (item.removed.length) mods.push(`Sin ${item.removed.join(', Sin ')}`);
      if (item.extras.length) mods.push(`+ ${item.extras.map(e => e.name).join(', ')}`);

      return `
        <div class="cart-item">
          <div class="cart-item-thumb">${getProductSVG(item.illusKey, 40)}</div>
          <div class="cart-item-info">
            <div style="display: flex; justify-content: space-between; align-items: flex-start; gap: 6px;">
              <span class="cart-item-title">${item.name}</span>
              <strong style="font-size: 0.95rem;">${formatMoney(item.unitPrice * item.qty)}</strong>
            </div>
            <div class="cart-item-mods">${mods.length ? mods.join(' · ') : 'Preparación estándar'}</div>
            <div class="cart-item-controls">
              <div class="qty-stepper">
                <button type="button" class="qty-btn" data-cart-dec="${idx}" aria-label="Restar 1">−</button>
                <span class="qty-val">${item.qty}</span>
                <button type="button" class="qty-btn" data-cart-inc="${idx}" aria-label="Sumar 1">+</button>
              </div>
              <div style="display: flex; gap: 4px;">
                <button type="button" class="btn btn-ghost" style="padding: 4px 8px; min-height: 34px; font-size: 0.8rem;" data-cart-edit="${idx}">Editar</button>
                <button type="button" class="btn btn-ghost" style="padding: 4px 8px; min-height: 34px; color: var(--sh-red);" data-cart-del="${idx}" aria-label="Eliminar">🗑️</button>
              </div>
            </div>
          </div>
        </div>`;
    }).join('');

    cartListEl.querySelectorAll('[data-cart-dec]').forEach(btn => {
      btn.addEventListener('click', () => {
        const i = Number(btn.dataset.cartDec);
        if (cart[i].qty > 1) {
          cart[i].qty--;
          renderCart();
        }
      });
    });

    cartListEl.querySelectorAll('[data-cart-inc]').forEach(btn => {
      btn.addEventListener('click', () => {
        const i = Number(btn.dataset.cartInc);
        if (cart[i].qty < 99) {
          cart[i].qty++;
          renderCart();
        }
      });
    });

    cartListEl.querySelectorAll('[data-cart-del]').forEach(btn => {
      btn.addEventListener('click', () => {
        const i = Number(btn.dataset.cartDel);
        cart.splice(i, 1);
        renderCart();
      });
    });

    cartListEl.querySelectorAll('[data-cart-edit]').forEach(btn => {
      btn.addEventListener('click', () => {
        const i = Number(btn.dataset.cartEdit);
        const item = cart[i];
        const prod = SHStore.getProducts().find(p => p.id === item.productId);
        if (prod) openCustomizer(prod, item, i);
      });
    });
  }

  renderCart();

  // Selector Comer aquí / Para llevar
  document.querySelectorAll('[data-order-type]').forEach(btn => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('[data-order-type]').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      orderType = btn.dataset.orderType;
    });
  });

  // Atajos rápidos de notas
  const notesInput = document.getElementById('input-order-notes');
  document.querySelectorAll('[data-quick-note]').forEach(chip => {
    chip.addEventListener('click', () => {
      const note = chip.dataset.quickNote;
      const current = notesInput.value.trim();
      if (!current.includes(note)) {
        notesInput.value = current ? `${current}, ${note}` : note;
      }
    });
  });

  // Vaciar pedido
  document.getElementById('btn-clear-cart').addEventListener('click', () => {
    if (cart.length === 0) return;
    cart = [];
    notesInput.value = '';
    document.getElementById('input-customer-name').value = '';
    renderCart();
    showToast('Pedido vaciado');
  });

  // Carrito desplegable móvil
  const cartSidebar = document.getElementById('cart-sidebar');
  const closeMobileCartBtn = document.getElementById('btn-close-mobile-cart');
  document.getElementById('btn-mobile-cart-fab').addEventListener('click', () => {
    cartSidebar.classList.add('mobile-open');
    closeMobileCartBtn.style.display = 'inline-flex';
  });
  closeMobileCartBtn.addEventListener('click', () => {
    cartSidebar.classList.remove('mobile-open');
  });

  // ========================================================================
  // MODAL DE COBRO Y GENERACIÓN DE TICKETS TÉRMICOS
  // ========================================================================
  const modalCheckout = document.getElementById('modal-checkout');
  const cashBox = document.getElementById('cash-payment-box');
  const cashInput = document.getElementById('input-cash-received');
  const changeDisplay = document.getElementById('checkout-change-display');
  const cashError = document.getElementById('cash-error-msg');
  let selectedPayMethod = 'Efectivo';

  btnCobrar.addEventListener('click', () => {
    if (cart.length === 0) return;
    const total = getCartTotal();
    document.getElementById('checkout-folio-label').textContent = SHStore.peekNextFolio();
    document.getElementById('checkout-total-display').textContent = formatMoney(total);
    cashInput.value = total;
    updateChangeCalculation();
    modalCheckout.classList.add('open');
  });

  document.getElementById('btn-close-checkout').addEventListener('click', () => modalCheckout.classList.remove('open'));
  document.getElementById('btn-cancel-checkout').addEventListener('click', () => modalCheckout.classList.remove('open'));

  document.querySelectorAll('[data-pay-method]').forEach(card => {
    card.addEventListener('click', () => {
      document.querySelectorAll('[data-pay-method]').forEach(c => c.classList.remove('selected'));
      card.classList.add('selected');
      selectedPayMethod = card.dataset.payMethod;
      cashBox.style.display = selectedPayMethod === 'Efectivo' ? 'block' : 'none';
      cashError.style.display = 'none';
    });
  });

  function updateChangeCalculation() {
    const total = getCartTotal();
    const received = parseFloat(cashInput.value) || 0;
    const change = received - total;
    if (change >= 0) {
      changeDisplay.textContent = formatMoney(change);
      changeDisplay.style.color = 'var(--sh-green)';
      cashError.style.display = 'none';
    } else {
      changeDisplay.textContent = '$0';
      changeDisplay.style.color = 'var(--sh-red)';
    }
  }

  cashInput.addEventListener('input', updateChangeCalculation);
  document.querySelectorAll('[data-cash-preset]').forEach(btn => {
    btn.addEventListener('click', () => {
      const val = btn.dataset.cashPreset;
      cashInput.value = val === 'exact' ? getCartTotal() : val;
      updateChangeCalculation();
    });
  });

  // Confirmar cobro -> Guardar orden -> Mostrar 2 tickets térmicos
  document.getElementById('btn-confirm-payment').addEventListener('click', () => {
    const total = getCartTotal();
    let paid = total;
    let change = 0;

    if (selectedPayMethod === 'Efectivo') {
      paid = parseFloat(cashInput.value) || 0;
      if (paid < total) {
        cashError.textContent = `El monto recibido (${formatMoney(paid)}) es menor al total (${formatMoney(total)}).`;
        cashError.style.display = 'block';
        return;
      }
      change = paid - total;
    }

    const savedOrder = SHStore.addOrder({
      orderType,
      customerName: document.getElementById('input-customer-name').value.trim() || 'Mostrador',
      paymentMethod: selectedPayMethod,
      amountPaid: paid,
      change,
      total,
      notes: notesInput.value.trim(),
      items: JSON.parse(JSON.stringify(cart))
    });

    // Limpiar carrito actual
    cart = [];
    notesInput.value = '';
    document.getElementById('input-customer-name').value = '';
    cartSidebar.classList.remove('mobile-open');
    renderCart();
    updateFolioDisplay();
    modalCheckout.classList.remove('open');

    showTicketsModal(savedOrder);
  });

  function showTicketsModal(order) {
    const dateStr = new Date(order.createdAt).toLocaleString('es-MX', {
      dateStyle: 'short',
      timeStyle: 'short'
    });

    const clientItemsHTML = order.items.map(it => `
      <div style="margin-bottom: 8px;">
        <div class="ticket-row">
          <span><strong>${it.qty}x</strong> ${it.name}</span>
          <span>${formatMoney(it.unitPrice * it.qty)}</span>
        </div>
        <div style="font-size: 0.78rem; color: #555; padding-left: 16px;">
          ${[
            it.cookingTerm,
            it.flavor,
            it.removed.length ? 'Sin ' + it.removed.join(', Sin ') : '',
            it.extras.length ? '+ ' + it.extras.map(e => e.name).join(', ') : ''
          ].filter(Boolean).join(' · ')}
        </div>
      </div>`).join('');

    const kitchenItemsHTML = order.items.map(it => {
      const mods = [
        it.cookingTerm ? `🔥 ${it.cookingTerm}` : '',
        it.flavor ? `${it.category === 'Postres' ? '🍪' : (/Malteada/.test(it.flavor) ? '🥛' : '🥤')} ${it.flavor}` : '',
        ...it.removed.map(r => `❌ SIN ${r.toUpperCase()}`),
        ...it.extras.map(e => `➕ ${e.name.toUpperCase()}`)
      ].filter(Boolean);

      return `
        <div style="margin-bottom: 10px; border-bottom: 1px dotted #ccc; padding-bottom: 6px;">
          <div style="font-size: 1.05rem; font-weight: 800;">[ ${it.qty} ] ${it.name}</div>
          ${mods.length ? `<div>${mods.map(m => `<span class="ticket-mod-highlight">${m}</span>`).join(' ')}</div>` : ''}
        </div>`;
    }).join('');

    document.getElementById('print-tickets-area').innerHTML = `
      <!-- TICKET CLIENTE -->
      <div class="thermal-ticket">
        <div class="ticket-header">
          <strong style="font-size: 1.15rem;">SMASHHOUSE</strong><br>
          <span>TICKET DE CLIENTE</span><br>
          <strong style="font-size: 1.3rem;">Folio: ${order.folio}</strong><br>
          <small>${dateStr} · ${order.orderType}</small><br>
          <small>Cliente: ${order.customerName}</small>
        </div>
        ${clientItemsHTML}
        <div style="border-top: 1px dashed #999; padding-top: 8px; margin-top: 8px;">
          <div class="ticket-row" style="font-size: 1.1rem; font-weight: 800;">
            <span>TOTAL</span>
            <span>${formatMoney(order.total)}</span>
          </div>
          <div class="ticket-row"><small>Pago (${order.paymentMethod})</small><small>${formatMoney(order.amountPaid)}</small></div>
          ${order.paymentMethod === 'Efectivo' ? `<div class="ticket-row"><small>Cambio</small><small>${formatMoney(order.change)}</small></div>` : ''}
        </div>
        <p style="text-align: center; margin-top: 12px; font-size: 0.8rem;">¡Gracias por tu preferencia!</p>
      </div>

      <!-- TICKET COCINERO (Sin precios, modificadores resaltados) -->
      <div class="thermal-ticket">
        <div class="ticket-header">
          <strong style="font-size: 1.15rem;">COMANDA COCINA</strong><br>
          <strong style="font-size: 1.5rem;">${order.folio}</strong><br>
          <span style="background: #2B1A12; color: #FFC72C; padding: 2px 10px; border-radius: 4px; font-weight: 800;">
            ${order.orderType.toUpperCase()}
          </span><br>
          <small>${dateStr} · Cliente: ${order.customerName}</small>
        </div>
        ${kitchenItemsHTML}
        ${order.notes ? `<div style="background: #FFF3CC; padding: 8px; border: 1px solid #000; font-weight: 800;">NOTA: ${order.notes}</div>` : ''}
      </div>
    `;

    document.getElementById('modal-tickets').classList.add('open');
  }

  document.getElementById('btn-print-tickets').addEventListener('click', () => window.print());
  document.getElementById('btn-close-tickets').addEventListener('click', () => document.getElementById('modal-tickets').classList.remove('open'));
  document.getElementById('btn-done-tickets').addEventListener('click', () => document.getElementById('modal-tickets').classList.remove('open'));
});