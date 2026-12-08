/**
 * ==========================================================================
 * SMASHHOUSE - CORE ENGINE (js/core.js)
 * Maneja: Datos iniciales, SHA-256, Sesión (20 min), localStorage (sh_*),
 * BroadcastChannel + storage sync, Ilustraciones SVG y Utilidades UI.
 * ==========================================================================
 */

const SH_KEYS = {
  PRODUCTS: 'sh_products',
  ORDERS: 'sh_orders',
  FOLIO_COUNTER: 'sh_folio_counter',
  SESSION: 'sh_session',
  LOGIN_ATTEMPTS: 'sh_login_attempts',
  LOCKOUT_UNTIL: 'sh_lockout_until',
  SOUND_MUTED: 'sh_sound_muted',
  LAST_SEEN_READY: 'sh_last_seen_ready'
};

// Hashes SHA-256 precalculados:
// "admin123"  -> 240be518fabd2724ddb6f04eeb1da5967448d7e831c08c8fa822809f74c720a9
// "cocina123" -> 9f6c6838d58c342f592023879c0e06623561087a246825558632744a6266692d (se verifica dinámicamente con SubtleCrypto)
const INITIAL_USERS = [
  {
    username: 'admin',
    passwordPlain: 'admin123',
    role: 'admin',
    displayName: 'Caja / Admin',
    homePage: 'admin.html'
  },
  {
    username: 'cocinero',
    passwordPlain: 'cocina123',
    role: 'cocinero',
    displayName: 'Parrilla / Cocina',
    homePage: 'cocina.html'
  }
];

// Catálogo inicial (10 activos = el máximo permitido)
const INITIAL_PRODUCTS = [
  {
    id: 'prod-clasica',
    name: 'Smash Clásica',
    category: 'Hamburguesas',
    price: 80,
    description: 'Carne smash jugosa, queso americano, lechuga fresca, jitomate, cebolla y salsa secreta.',
    active: true,
    customizable: true,
    type: 'burger',
    baseIngredients: ['Queso americano', 'Lechuga', 'Jitomate', 'Cebolla', 'Pepinillos', 'Salsa Smash'],
    illusKey: 'burger-classic'
  },
  {
    id: 'prod-tocino-bbq',
    name: 'Tocino BBQ',
    category: 'Hamburguesas',
    price: 98,
    description: 'Doble sabor ahumado con tocino crujiente, queso cheddar, aros de cebolla y salsa BBQ.',
    active: true,
    customizable: true,
    type: 'burger',
    baseIngredients: ['Queso Cheddar', 'Tocino crujiente', 'Cebolla', 'Salsa BBQ'],
    illusKey: 'burger-bbq'
  },
  {
    id: 'prod-pollo-crispy',
    name: 'Pollo Crispy',
    category: 'Hamburguesas',
    price: 90,
    description: 'Pechuga empanizada extra crujiente, lechuga, pepinillos y aderezo ranch de la casa.',
    active: true,
    customizable: true,
    type: 'chicken',
    baseIngredients: ['Lechuga', 'Pepinillos', 'Aderezo Ranch'],
    illusKey: 'burger-chicken'
  },
  {
    id: 'prod-combo-clasico',
    name: 'Combo Clásico',
    category: 'Combos',
    price: 125,
    description: 'Smash Clásica + Papas a la francesa medianas + Refresco frío a elegir.',
    active: true,
    customizable: true,
    type: 'combo',
    baseIngredients: ['Queso americano', 'Lechuga', 'Jitomate', 'Cebolla', 'Salsa Smash'],
    hasDrinkFlavor: true,
    illusKey: 'combo-classic'
  },
  {
    id: 'prod-hotdog-clasico',
    name: 'Hot Dog Clásico',
    category: 'Hot Dogs',
    price: 45,
    description: 'Salchicha jumbo en pan suave con jitomate, cebolla, catsup y mostaza.',
    active: true,
    customizable: true,
    type: 'hotdog',
    baseIngredients: ['Jitomate', 'Cebolla', 'Catsup', 'Mostaza'],
    illusKey: 'hotdog-classic'
  },
  {
    id: 'prod-hotdog-jumbo',
    name: 'Hot Dog Jumbo',
    category: 'Hot Dogs',
    price: 65,
    description: 'Salchicha jumbo con jitomate, cebolla, chile picado, catsup, mostaza, mayonesa y salsa picante.',
    active: true,
    customizable: true,
    type: 'hotdog',
    baseIngredients: ['Jitomate', 'Cebolla', 'Chile picado', 'Catsup', 'Mostaza', 'Mayonesa', 'Salsa picante'],
    illusKey: 'hotdog-jumbo'
  },
  {
    id: 'prod-papas',
    name: 'Papas a la francesa',
    category: 'Complementos',
    price: 35,
    description: 'Crujientes por fuera, suaves por dentro, con toque de sal y paprika.',
    active: true,
    customizable: true,
    type: 'side',
    baseIngredients: ['Sal de mar', 'Paprika'],
    illusKey: 'fries'
  },
  {
    id: 'prod-aros',
    name: 'Aros de cebolla',
    category: 'Complementos',
    price: 40,
    description: '8 aros doraditos acompañados de dip cremoso.',
    active: true,
    customizable: true,
    type: 'side',
    baseIngredients: ['Dip Ranch'],
    illusKey: 'onion-rings'
  },
  {
    id: 'prod-refresco',
    name: 'Bebidas',
    category: 'Bebidas',
    price: 25,
    description: 'Refrescos fríos de 500 ml y malteadas. Elige tu bebida favorita.',
    active: true,
    customizable: true,
    type: 'drink',
    baseIngredients: [],
    hasDrinkFlavor: false,
    variantLabel: 'Elige tu bebida',
    variants: [
      { name: 'Cola', price: 25, art: 'soda' },
      { name: 'Naranja', price: 25, art: 'soda-orange' },
      { name: 'Limón', price: 25, art: 'soda-lime' },
      { name: 'Sin azúcar', price: 25, art: 'soda-zero' },
      { name: 'Malteada de vainilla', price: 55, art: 'shake-vanilla' },
      { name: 'Malteada de chocolate', price: 55, art: 'shake-chocolate' },
      { name: 'Malteada de fresa', price: 55, art: 'shake-strawberry' },
      { name: 'Malteada de Oreo', price: 65, art: 'shake-oreo' }
    ],
    illusKey: 'soda'
  },
  {
    id: 'prod-postres',
    name: 'Postres',
    category: 'Postres',
    price: 30,
    description: 'Galletas, brownies, churros con cajeta y pay frito. Elige tu antojo.',
    active: true,
    customizable: true,
    type: 'dessert',
    baseIngredients: [],
    hasDrinkFlavor: false,
    variantLabel: 'Elige tu postre',
    variants: [
      { name: 'Galleta con chispas de chocolate', price: 30, art: 'cookie' },
      { name: 'Brownie de chocolate', price: 35, art: 'brownie' },
      { name: 'Churros con cajeta', price: 45, art: 'churros' },
      { name: 'Pay frito de manzana', price: 38, art: 'pie' }
    ],
    illusKey: 'dessert'
  }
];

const COOKING_TERMS = ['Al punto', 'Bien cocida', '3/4'];
const DRINK_FLAVORS = ['Cola', 'Naranja', 'Limón', 'Sin azúcar'];
const EXTRAS_CATALOG = [
  { id: 'extra-queso', name: 'Queso extra', price: 10 },
  { id: 'extra-tocino', name: 'Tocino', price: 15 },
  { id: 'extra-doble-carne', name: 'Doble carne', price: 25 },
  { id: 'extra-salchicha', name: 'Salchicha extra', price: 15 }
];

// Extras disponibles según el tipo de platillo
function extrasFor(product) {
  if (product.type === 'drink' || product.type === 'dessert') return [];
  const ids = product.type === 'hotdog'
    ? ['extra-queso', 'extra-tocino', 'extra-salchicha']
    : product.type === 'side'
      ? ['extra-queso', 'extra-tocino']
      : ['extra-queso', 'extra-tocino', 'extra-doble-carne'];
  return EXTRAS_CATALOG.filter(e => ids.includes(e.id));
}

// Dibujos disponibles al crear/editar platillos y sus valores por omisión
const ILLUS_OPTIONS = [
  { key: 'burger-classic', label: 'Hamburguesa clásica' },
  { key: 'burger-bbq', label: 'Hamburguesa BBQ (tocino)' },
  { key: 'burger-chicken', label: 'Hamburguesa de pollo' },
  { key: 'combo-classic', label: 'Combo (hamburguesa + papas + refresco)' },
  { key: 'hotdog-classic', label: 'Hot dog' },
  { key: 'hotdog-jumbo', label: 'Hot dog jumbo' },
  { key: 'fries', label: 'Papas a la francesa' },
  { key: 'onion-rings', label: 'Aros de cebolla' },
  { key: 'soda', label: 'Bebida (refrescos)' },
  { key: 'dessert', label: 'Postres (surtido)' },
  { key: 'cookie', label: 'Galleta' },
  { key: 'brownie', label: 'Brownie' },
  { key: 'churros', label: 'Churros con cajeta' },
  { key: 'pie', label: 'Pay frito' },
  { key: 'shake-vanilla', label: 'Malteada de vainilla' },
  { key: 'shake-chocolate', label: 'Malteada de chocolate' },
  { key: 'shake-strawberry', label: 'Malteada de fresa' },
  { key: 'shake-oreo', label: 'Malteada de Oreo' }
];
const CATEGORY_DEFAULT_ILLUS = {
  'Hamburguesas': 'burger-classic',
  'Combos': 'combo-classic',
  'Hot Dogs': 'hotdog-classic',
  'Postres': 'dessert',
  'Complementos': 'fries',
  'Bebidas': 'soda'
};
// Ingredientes que tienen animación propia (orden = orden de apilado)
const BURGER_INGREDIENTS = ['Queso americano', 'Queso Cheddar', 'Lechuga', 'Jitomate', 'Cebolla', 'Pepinillos', 'Tocino crujiente', 'Salsa Smash', 'Salsa BBQ', 'Aderezo Ranch'];
const HOTDOG_INGREDIENTS = ['Jitomate', 'Cebolla', 'Chile picado', 'Catsup', 'Mostaza', 'Mayonesa', 'Salsa picante'];
const KNOWN_INGREDIENTS = [...new Set([...BURGER_INGREDIENTS, ...HOTDOG_INGREDIENTS])];
function ingredientsForType(type) {
  return type === 'hotdog' ? HOTDOG_INGREDIENTS : BURGER_INGREDIENTS;
}
const DESSERT_VARIANTS = [
  { name: 'Galleta con chispas de chocolate', price: 30, art: 'cookie' },
  { name: 'Brownie de chocolate', price: 35, art: 'brownie' },
  { name: 'Churros con cajeta', price: 45, art: 'churros' },
  { name: 'Pay frito de manzana', price: 38, art: 'pie' }
];
const DEFAULT_BASE = {
  'burger-classic': ['Queso americano', 'Lechuga', 'Jitomate', 'Cebolla', 'Pepinillos', 'Salsa Smash'],
  'burger-bbq': ['Queso Cheddar', 'Tocino crujiente', 'Cebolla', 'Salsa BBQ'],
  'burger-chicken': ['Lechuga', 'Pepinillos', 'Aderezo Ranch'],
  'combo-classic': ['Queso americano', 'Lechuga', 'Jitomate', 'Cebolla', 'Salsa Smash'],
  'hotdog-classic': ['Jitomate', 'Cebolla', 'Catsup', 'Mostaza'],
  'hotdog-jumbo': ['Jitomate', 'Cebolla', 'Chile picado', 'Catsup', 'Mostaza', 'Mayonesa', 'Salsa picante'],
  'dessert': [], 'cookie': [], 'brownie': [], 'churros': [], 'pie': [],
  'shake-vanilla': [], 'shake-chocolate': [], 'shake-strawberry': [], 'shake-oreo': [],
  'fries': ['Sal de mar'],
  'onion-rings': ['Dip Ranch'],
  'soda': ['Hielo']
};
function typeFromIllus(key) {
  if (key === 'burger-chicken') return 'chicken';
  if (key.startsWith('burger-')) return 'burger';
  if (key === 'combo-classic') return 'combo';
  if (key.startsWith('hotdog')) return 'hotdog';
  if (key === 'fries' || key === 'onion-rings') return 'side';
  if (['dessert', 'cookie', 'brownie', 'churros', 'pie'].includes(key)) return 'dessert';
  return 'drink';
}
// Tipos cuyos ingredientes caen/se aspiran en la escena
const ANIMATED_TYPES = ['burger', 'chicken', 'combo', 'hotdog'];

// Órdenes de ejemplo iniciales para que el sistema tenga vida desde el primer segundo
function buildInitialOrders() {
  const now = Date.now();
  return [
    {
      folio: 'H-001',
      createdAt: now - 1000 * 60 * 11, // hace 11 min
      status: 'En preparación',
      orderType: 'Comer aquí',
      customerName: 'Sofía M.',
      paymentMethod: 'Tarjeta',
      amountPaid: 133,
      change: 0,
      total: 133,
      notes: 'Aderezos aparte',
      items: [
        {
          productId: 'prod-tocino-bbq',
          name: 'Tocino BBQ',
          illusKey: 'burger-bbq',
          unitPrice: 98,
          qty: 1,
          cookingTerm: 'Bien cocida',
          removed: ['Cebolla'],
          extras: [],
          flavor: ''
        },
        {
          productId: 'prod-papas',
          name: 'Papas a la francesa',
          illusKey: 'fries',
          unitPrice: 35,
          qty: 1,
          cookingTerm: '',
          removed: [],
          extras: [],
          flavor: ''
        }
      ]
    },
    {
      folio: 'H-002',
      createdAt: now - 1000 * 60 * 4, // hace 4 min
      status: 'Pendiente',
      orderType: 'Para llevar',
      customerName: 'Carlos R.',
      paymentMethod: 'Efectivo',
      amountPaid: 200,
      change: 50,
      total: 150,
      notes: 'Sin servilletas',
      items: [
        {
          productId: 'prod-combo-clasico',
          name: 'Combo Clásico',
          illusKey: 'combo-classic',
          unitPrice: 125,
          qty: 1,
          cookingTerm: 'Al punto',
          removed: ['Pepinillos'],
          extras: [{ id: 'extra-doble-carne', name: 'Doble carne', price: 25 }],
          flavor: 'Cola'
        }
      ]
    }
  ];
}

// ==========================================================================
// ILUSTRACIONES SVG INLINE (Estilo plano y amigable)
// ==========================================================================
function getProductSVG(key, size = 76) {
  const svgs = {
    'burger-classic': `
      <svg width="${size}" height="${size}" viewBox="0 0 100 100" fill="none">
        <path d="M18 44C18 26 32 18 50 18C68 18 82 26 82 44H18Z" fill="#F4A236"/>
        <ellipse cx="38" cy="28" rx="3" ry="1.8" fill="#FFF7EA"/>
        <ellipse cx="52" cy="25" rx="3" ry="1.8" fill="#FFF7EA"/>
        <ellipse cx="64" cy="30" rx="3" ry="1.8" fill="#FFF7EA"/>
        <path d="M14 48C22 44 30 52 38 48C46 44 54 52 62 48C70 44 78 52 86 48" stroke="#2ECC71" stroke-width="6" stroke-linecap="round"/>
        <rect x="20" y="52" width="60" height="7" rx="3.5" fill="#E74C3C"/>
        <polygon points="18,59 82,59 74,67 50,62 26,67" fill="#FFC72C"/>
        <rect x="16" y="62" width="68" height="12" rx="6" fill="#5D321D"/>
        <path d="M18 76H82V80C82 84.4 78.4 88 74 88H26C21.6 88 18 84.4 18 80V76Z" fill="#E59227"/>
      </svg>`,
    'burger-bbq': `
      <svg width="${size}" height="${size}" viewBox="0 0 100 100" fill="none">
        <path d="M18 42C18 24 32 16 50 16C68 16 82 24 82 42H18Z" fill="#E59227"/>
        <path d="M22 46Q35 40 50 46T78 46" stroke="#C0392B" stroke-width="6" stroke-linecap="round"/>
        <ellipse cx="50" cy="52" rx="28" ry="5" fill="#F39C12"/>
        <rect x="16" y="56" width="68" height="12" rx="6" fill="#4A2511"/>
        <path d="M24 66C32 72 42 66 50 71C58 66 68 72 76 66" stroke="#6E1D14" stroke-width="5" stroke-linecap="round"/>
        <path d="M18 74H82V79C82 83.4 78.4 87 74 87H26C21.6 87 18 83.4 18 79V74Z" fill="#D9821B"/>
      </svg>`,
    'burger-chicken': `
      <svg width="${size}" height="${size}" viewBox="0 0 100 100" fill="none">
        <path d="M18 44C18 26 32 18 50 18C68 18 82 26 82 44H18Z" fill="#F4A236"/>
        <path d="M15 49C25 45 35 53 45 49C55 45 65 53 75 49C80 47 84 49 86 50" stroke="#27AE60" stroke-width="6" stroke-linecap="round"/>
        <rect x="14" y="54" width="72" height="16" rx="8" fill="#E67E22"/>
        <circle cx="30" cy="61" r="2" fill="#D35400"/>
        <circle cx="55" cy="64" r="2.5" fill="#D35400"/>
        <circle cx="70" cy="60" r="2" fill="#D35400"/>
        <path d="M18 74H82V79C82 83.4 78.4 87 74 87H26C21.6 87 18 83.4 18 79V74Z" fill="#E59227"/>
      </svg>`,
    'combo-classic': `
      <svg width="${size}" height="${size}" viewBox="0 0 100 100" fill="none">
        <rect x="62" y="24" width="22" height="48" rx="4" fill="#DA291C"/>
        <rect x="60" y="20" width="26" height="6" rx="3" fill="#FFF"/>
        <path d="M73 20L78 10" stroke="#FFC72C" stroke-width="4" stroke-linecap="round"/>
        <rect x="14" y="34" width="22" height="38" rx="4" fill="#DA291C"/>
        <rect x="17" y="22" width="4" height="16" rx="2" fill="#FFC72C"/>
        <rect x="23" y="19" width="4" height="18" rx="2" fill="#FFC72C"/>
        <rect x="29" y="23" width="4" height="15" rx="2" fill="#FFC72C"/>
        <path d="M28 58C28 46 37 41 49 41C61 41 70 46 70 58H28Z" fill="#F4A236"/>
        <rect x="26" y="60" width="46" height="9" rx="4.5" fill="#5D321D"/>
        <rect x="28" y="71" width="42" height="8" rx="4" fill="#E59227"/>
      </svg>`,
    'fries': `
      <svg width="${size}" height="${size}" viewBox="0 0 100 100" fill="none">
        <rect x="30" y="20" width="7" height="36" rx="3.5" transform="rotate(-8 30 20)" fill="#FFD54F"/>
        <rect x="40" y="15" width="7" height="40" rx="3.5" fill="#FFC72C"/>
        <rect x="50" y="14" width="7" height="42" rx="3.5" fill="#FFB300"/>
        <rect x="60" y="18" width="7" height="38" rx="3.5" transform="rotate(7 60 18)" fill="#FFC72C"/>
        <path d="M26 44H74L68 84C67.5 87 65 89 62 89H38C35 89 32.5 87 32 84L26 44Z" fill="#DA291C"/>
        <circle cx="50" cy="66" r="9" fill="#FFC72C"/>
      </svg>`,
    'onion-rings': `
      <svg width="${size}" height="${size}" viewBox="0 0 100 100" fill="none">
        <ellipse cx="44" cy="64" rx="24" ry="12" stroke="#E67E22" stroke-width="9"/>
        <ellipse cx="58" cy="52" rx="22" ry="11" stroke="#F39C12" stroke-width="9"/>
        <ellipse cx="46" cy="38" rx="20" ry="10" stroke="#F5B041" stroke-width="8"/>
      </svg>`,
    'shake-vanilla': `
      <svg width="${size}" height="${size}" viewBox="0 0 100 100" fill="none">
        <path d="M30 40H70L64 90C63.7 92 62 94 60 94H40C38 94 36.3 92 36 90Z" fill="#F7E7C6" stroke="#2B1A12" stroke-opacity=".15" stroke-width="2"/>
        <path d="M33 56H67L65.5 70H34.5Z" fill="#FFFFFF" opacity=".25"/>
        
        <path d="M27 40C27 29 37 24 50 24C63 24 73 29 73 40Z" fill="#FFFFFF" stroke="#E8D9C5" stroke-width="2"/>
        <circle cx="50" cy="19" r="5.5" fill="#DA291C"/>
        <path d="M50 14C52 8 56 6 60 6" stroke="#1E8E3E" stroke-width="2.5" stroke-linecap="round"/>
        <path d="M60 28L72 8" stroke="#DA291C" stroke-width="4" stroke-linecap="round"/>
      </svg>`,
    'shake-chocolate': `
      <svg width="${size}" height="${size}" viewBox="0 0 100 100" fill="none">
        <path d="M30 40H70L64 90C63.7 92 62 94 60 94H40C38 94 36.3 92 36 90Z" fill="#7B4A2E" stroke="#2B1A12" stroke-opacity=".15" stroke-width="2"/>
        <path d="M33 56H67L65.5 70H34.5Z" fill="#FFFFFF" opacity=".25"/>
        
        <path d="M27 40C27 29 37 24 50 24C63 24 73 29 73 40Z" fill="#FFFFFF" stroke="#E8D9C5" stroke-width="2"/>
        <circle cx="50" cy="19" r="5.5" fill="#DA291C"/>
        <path d="M50 14C52 8 56 6 60 6" stroke="#1E8E3E" stroke-width="2.5" stroke-linecap="round"/>
        <path d="M60 28L72 8" stroke="#DA291C" stroke-width="4" stroke-linecap="round"/>
      </svg>`,
    'shake-strawberry': `
      <svg width="${size}" height="${size}" viewBox="0 0 100 100" fill="none">
        <path d="M30 40H70L64 90C63.7 92 62 94 60 94H40C38 94 36.3 92 36 90Z" fill="#F48FB1" stroke="#2B1A12" stroke-opacity=".15" stroke-width="2"/>
        <path d="M33 56H67L65.5 70H34.5Z" fill="#FFFFFF" opacity=".25"/>
        
        <path d="M27 40C27 29 37 24 50 24C63 24 73 29 73 40Z" fill="#FFFFFF" stroke="#E8D9C5" stroke-width="2"/>
        <circle cx="50" cy="19" r="5.5" fill="#DA291C"/>
        <path d="M50 14C52 8 56 6 60 6" stroke="#1E8E3E" stroke-width="2.5" stroke-linecap="round"/>
        <path d="M60 28L72 8" stroke="#DA291C" stroke-width="4" stroke-linecap="round"/>
      </svg>`,
    'shake-oreo': `
      <svg width="${size}" height="${size}" viewBox="0 0 100 100" fill="none">
        <path d="M30 40H70L64 90C63.7 92 62 94 60 94H40C38 94 36.3 92 36 90Z" fill="#CFC7BD" stroke="#2B1A12" stroke-opacity=".15" stroke-width="2"/>
        <path d="M33 56H67L65.5 70H34.5Z" fill="#FFFFFF" opacity=".25"/>
        <rect x="38" y="62" width="9" height="9" rx="2" fill="#2B1A12"/><rect x="54" y="72" width="8" height="8" rx="2" fill="#2B1A12"/><rect x="50" y="52" width="7" height="7" rx="2" fill="#2B1A12"/>
        <path d="M27 40C27 29 37 24 50 24C63 24 73 29 73 40Z" fill="#FFFFFF" stroke="#E8D9C5" stroke-width="2"/>
        <circle cx="50" cy="19" r="5.5" fill="#DA291C"/>
        <path d="M50 14C52 8 56 6 60 6" stroke="#1E8E3E" stroke-width="2.5" stroke-linecap="round"/>
        <path d="M60 28L72 8" stroke="#DA291C" stroke-width="4" stroke-linecap="round"/>
      </svg>`,
    'cookie': `
      <svg width="${size}" height="${size}" viewBox="0 0 100 100" fill="none">
        <circle cx="50" cy="54" r="36" fill="#C98A3B"/>
        <circle cx="50" cy="52" r="36" fill="#E0A650"/>
        <rect x="30" y="36" width="9" height="7" rx="2.5" fill="#4A2511" transform="rotate(-20 34 40)"/>
        <rect x="55" y="32" width="10" height="7" rx="2.5" fill="#4A2511" transform="rotate(15 60 36)"/>
        <rect x="44" y="52" width="10" height="7" rx="2.5" fill="#4A2511" transform="rotate(8 49 55)"/>
        <rect x="28" y="60" width="9" height="7" rx="2.5" fill="#4A2511" transform="rotate(25 32 64)"/>
        <rect x="62" y="58" width="9" height="7" rx="2.5" fill="#4A2511" transform="rotate(-12 66 62)"/>
        <rect x="46" y="72" width="9" height="6" rx="2.5" fill="#4A2511"/>
      </svg>`,
    'brownie': `
      <svg width="${size}" height="${size}" viewBox="0 0 100 100" fill="none">
        <rect x="16" y="40" width="68" height="44" rx="8" fill="#3B1F10"/>
        <rect x="16" y="32" width="68" height="40" rx="8" fill="#5A3019"/>
        <path d="M24 42C34 36 44 46 54 40C64 34 72 44 78 40" stroke="#7B4A2E" stroke-width="5" stroke-linecap="round"/>
        <circle cx="34" cy="56" r="4" fill="#3B1F10"/><circle cx="56" cy="60" r="4" fill="#3B1F10"/><circle cx="70" cy="52" r="3.5" fill="#3B1F10"/>
        <path d="M46 20L54 26L46 32L38 26Z" fill="#D9A25B"/>
      </svg>`,
    'churros': `
      <svg width="${size}" height="${size}" viewBox="0 0 100 100" fill="none">
        <rect x="30" y="8" width="11" height="52" rx="5.5" fill="#E0A03C" transform="rotate(-14 35 34)"/>
        <rect x="45" y="4" width="11" height="54" rx="5.5" fill="#EAB04E"/>
        <rect x="60" y="8" width="11" height="52" rx="5.5" fill="#E0A03C" transform="rotate(14 65 34)"/>
        <path d="M46 10V54M31 14L27 54M70 14L74 54" stroke="#C07F22" stroke-width="2" opacity=".6"/>
        <path d="M26 54H74L68 92C67.6 94 66 96 64 96H36C34 96 32.4 94 32 92Z" fill="#DA291C"/>
        <path d="M30 70H70" stroke="#FFF7EA" stroke-width="5"/>
        <circle cx="86" cy="76" r="9" fill="#8B4A1D"/><ellipse cx="86" cy="73" rx="9" ry="4" fill="#B8742F"/>
      </svg>`,
    'pie': `
      <svg width="${size}" height="${size}" viewBox="0 0 100 100" fill="none">
        <path d="M12 72C12 46 30 30 50 30C70 30 88 46 88 72Z" fill="#E8A63A"/>
        <path d="M18 66C20 48 34 38 50 38" stroke="#F6C766" stroke-width="5" stroke-linecap="round"/>
        <path d="M12 72H88" stroke="#C07F22" stroke-width="5" stroke-dasharray="4 5" stroke-linecap="round"/>
        <circle cx="46" cy="52" r="2" fill="#FFF7EA"/><circle cx="62" cy="48" r="2" fill="#FFF7EA"/><circle cx="56" cy="62" r="2" fill="#FFF7EA"/><circle cx="36" cy="62" r="2" fill="#FFF7EA"/>
      </svg>`,
    'dessert': `
      <svg width="${size}" height="${size}" viewBox="0 0 100 100" fill="none">
        <svg x="0" y="22" width="56" height="56" viewBox="0 0 100 100"><circle cx="50" cy="54" r="36" fill="#E0A650"/><rect x="30" y="36" width="9" height="7" rx="2.5" fill="#4A2511"/><rect x="55" y="32" width="10" height="7" rx="2.5" fill="#4A2511"/><rect x="44" y="54" width="10" height="7" rx="2.5" fill="#4A2511"/><rect x="62" y="58" width="9" height="7" rx="2.5" fill="#4A2511"/></svg>
        <svg x="36" y="6" width="62" height="62" viewBox="0 0 100 100"><rect x="30" y="8" width="11" height="52" rx="5.5" fill="#E0A03C" transform="rotate(-14 35 34)"/><rect x="45" y="4" width="11" height="54" rx="5.5" fill="#EAB04E"/><rect x="60" y="8" width="11" height="52" rx="5.5" fill="#E0A03C" transform="rotate(14 65 34)"/><path d="M26 54H74L68 92C67.6 94 66 96 64 96H36C34 96 32.4 94 32 92Z" fill="#DA291C"/></svg>
        <svg x="8" y="52" width="46" height="46" viewBox="0 0 100 100"><rect x="16" y="40" width="68" height="44" rx="8" fill="#3B1F10"/><rect x="16" y="32" width="68" height="40" rx="8" fill="#5A3019"/><path d="M24 42C34 36 44 46 54 40C64 34 72 44 78 40" stroke="#7B4A2E" stroke-width="5" stroke-linecap="round"/></svg>
      </svg>`,
    'hotdog-classic': `
      <svg width="${size}" height="${size}" viewBox="0 0 100 100" fill="none">
        <rect x="8" y="46" width="84" height="30" rx="15" fill="#D9821B"/>
        <rect x="4" y="38" width="92" height="20" rx="10" fill="#B83227"/>
        <rect x="14" y="41" width="72" height="4" rx="2" fill="#DE6A5C"/>
        <path d="M14 40C22 34 28 46 36 40C44 34 50 46 58 40C66 34 72 46 80 40" stroke="#F2C200" stroke-width="4" stroke-linecap="round"/>
        <path d="M10 56H90V62C90 70 84 76 76 76H24C16 76 10 70 10 62Z" fill="#F0A53C"/>
      </svg>`,
    'hotdog-jumbo': `
      <svg width="${size}" height="${size}" viewBox="0 0 100 100" fill="none">
        <rect x="8" y="46" width="84" height="30" rx="15" fill="#D9821B"/>
        <rect x="4" y="38" width="92" height="20" rx="10" fill="#A32A20"/>
        <path d="M12 38C20 30 28 46 36 38C44 30 52 46 60 38C68 30 76 46 88 38" stroke="#7A1F14" stroke-width="5" stroke-linecap="round"/>
        <path d="M18 36L82 36" stroke="#F29C1F" stroke-width="4" stroke-linecap="round"/>
        <path d="M10 56H90V62C90 70 84 76 76 76H24C16 76 10 70 10 62Z" fill="#F0A53C"/>
      </svg>`,
    'soda': `
      <svg width="${size}" height="${size}" viewBox="0 0 100 100" fill="none">
        <path d="M52 26L62 10" stroke="#DA291C" stroke-width="5" stroke-linecap="round"/>
        <path d="M32 32H68L63 84C62.7 86.8 60.3 89 57.5 89H42.5C39.7 89 37.3 86.8 37 84L32 32Z" fill="#DA291C"/>
        <rect x="29" y="26" width="42" height="7" rx="3.5" fill="#FFFFFF" stroke="#E8D9C5" stroke-width="2"/>
        <path d="M34 48H66L64.5 64H35.5L34 48Z" fill="#FFC72C"/>
      </svg>`
  };
  if (key.startsWith('soda-')) {
    const tint = { 'soda-orange': '#F28C28', 'soda-lime': '#7CB518', 'soda-zero': '#2B2B2B' }[key] || '#DA291C';
    return svgs['soda'].replace('#FFC72C', tint);
  }
  return svgs[key] || svgs['burger-classic'];
}

// ==========================================================================
// PERSISTENCIA, SINCRONIZACIÓN Y UTILIDADES
// ==========================================================================
const SHStore = {
  channel: typeof BroadcastChannel !== 'undefined' ? new BroadcastChannel('smashhouse_sync') : null,

  init() {
    if (!localStorage.getItem(SH_KEYS.PRODUCTS)) {
      localStorage.setItem(SH_KEYS.PRODUCTS, JSON.stringify(INITIAL_PRODUCTS));
    }
    this.migrateCatalog();
    if (!localStorage.getItem(SH_KEYS.ORDERS)) {
      localStorage.setItem(SH_KEYS.ORDERS, JSON.stringify(buildInitialOrders()));
    }
    if (!localStorage.getItem(SH_KEYS.FOLIO_COUNTER)) {
      localStorage.setItem(SH_KEYS.FOLIO_COUNTER, '3');
    }
  },

  // Actualiza catálogos guardados con una versión anterior (agrega hot dogs, ingredientes base nuevos)
  migrateCatalog() {
    if (localStorage.getItem('sh_catalog_version') === '4') return;
    let stored;
    try { stored = JSON.parse(localStorage.getItem(SH_KEYS.PRODUCTS)) || []; } catch { stored = []; }
    INITIAL_PRODUCTS.forEach(base => {
      const idx = stored.findIndex(p => p.id === base.id);
      if (idx === -1) {
        const activeCount = stored.filter(p => p.active).length;
        stored.push({ ...base, active: base.active && activeCount < 10 });
      } else {
        const cur = stored[idx];
        const upd = {
          ...cur,
          type: base.type,
          illusKey: base.illusKey,
          baseIngredients: base.baseIngredients,
          hasDrinkFlavor: base.hasDrinkFlavor || false
        };
        if (base.variants) { upd.variants = base.variants; upd.variantLabel = base.variantLabel; }
        // Renombres de versiones anteriores
        if (base.id === 'prod-refresco' && cur.name === 'Refresco') { upd.name = base.name; upd.description = base.description; }
        if (base.id === 'prod-hotdog-jumbo' && (cur.name === 'Hot Dog Tocino y Queso' || cur.description.includes('mayonesa y salsa picante'))) { upd.name = base.name; upd.description = base.description; }
        if (base.id === 'prod-hotdog-clasico') { upd.description = cur.description.includes('jitomate') ? cur.description : base.description; }
        stored[idx] = upd;
      }
    });
    localStorage.setItem(SH_KEYS.PRODUCTS, JSON.stringify(stored));
    localStorage.setItem('sh_catalog_version', '4');
  },

  notify(eventType, payload = {}) {
    if (this.channel) {
      this.channel.postMessage({ type: eventType, payload, ts: Date.now() });
    }
  },

  getProducts() {
    try {
      return JSON.parse(localStorage.getItem(SH_KEYS.PRODUCTS)) || [];
    } catch {
      return INITIAL_PRODUCTS;
    }
  },

  saveProducts(products) {
    localStorage.setItem(SH_KEYS.PRODUCTS, JSON.stringify(products));
    this.notify('PRODUCTS_UPDATED');
  },

  getOrders() {
    try {
      return JSON.parse(localStorage.getItem(SH_KEYS.ORDERS)) || [];
    } catch {
      return [];
    }
  },

  saveOrders(orders) {
    localStorage.setItem(SH_KEYS.ORDERS, JSON.stringify(orders));
    this.notify('ORDERS_UPDATED');
  },

  peekNextFolio() {
    const num = parseInt(localStorage.getItem(SH_KEYS.FOLIO_COUNTER) || '1', 10);
    return `H-${String(num).padStart(3, '0')}`;
  },

  consumeNextFolio() {
    const num = parseInt(localStorage.getItem(SH_KEYS.FOLIO_COUNTER) || '1', 10);
    localStorage.setItem(SH_KEYS.FOLIO_COUNTER, String(num + 1));
    return `H-${String(num).padStart(3, '0')}`;
  },

  addOrder(orderData) {
    const orders = this.getOrders();
    const folio = this.consumeNextFolio();
    const newOrder = {
      ...orderData,
      folio,
      createdAt: Date.now(),
      status: 'Pendiente'
    };
    orders.unshift(newOrder);
    this.saveOrders(orders);
    this.notify('NEW_ORDER', { folio });
    return newOrder;
  },

  updateOrderStatus(folio, newStatus) {
    const orders = this.getOrders();
    const idx = orders.findIndex(o => o.folio === folio);
    if (idx !== -1) {
      orders[idx].status = newStatus;
      if (newStatus === 'Terminada') {
        orders[idx].finishedAt = Date.now();
      }
      if (newStatus === 'Entregada') {
        orders[idx].deliveredAt = Date.now();
      }
      this.saveOrders(orders);
      if (newStatus === 'Terminada') {
        this.notify('ORDER_READY', { folio });
      }
    }
  }
};

// ==========================================================================
// AUTENTICACIÓN Y SEGURIDAD (SHA-256 + 20 MIN INACTIVIDAD)
// ==========================================================================
const SHAuth = {
  SESSION_TIMEOUT_MS: 20 * 60 * 1000, // 20 minutos

  async sha256(message) {
    const msgBuffer = new TextEncoder().encode(message);
    const hashBuffer = await crypto.subtle.digest('SHA-256', msgBuffer);
    const hashArray = Array.from(new Uint8Array(hashBuffer));
    return hashArray.map(b => b.toString(16).padStart(2, '0')).join('');
  },

  getSession() {
    try {
      const raw = sessionStorage.getItem(SH_KEYS.SESSION);
      if (!raw) return null;
      const session = JSON.parse(raw);
      if (Date.now() - session.lastActivity > this.SESSION_TIMEOUT_MS) {
        this.logout('Tu sesión expiró por inactividad (20 min).');
        return null;
      }
      session.lastActivity = Date.now();
      sessionStorage.setItem(SH_KEYS.SESSION, JSON.stringify(session));
      return session;
    } catch {
      return null;
    }
  },

  requireRole(allowedRoles) {
    SHStore.init();
    const session = this.getSession();
    if (!session) {
      window.location.href = 'index.html';
      return null;
    }
    if (!allowedRoles.includes(session.role)) {
      sessionStorage.setItem('sh_redirect_notice', `Acceso restringido: tu perfil de ${session.displayName} no tiene permiso para esa pantalla.`);
      window.location.href = session.homePage;
      return null;
    }
    // Actualizar actividad al interactuar
    ['click', 'keydown', 'touchstart'].forEach(evt => {
      window.addEventListener(evt, () => {
        const s = sessionStorage.getItem(SH_KEYS.SESSION);
        if (s) {
          const parsed = JSON.parse(s);
          parsed.lastActivity = Date.now();
          sessionStorage.setItem(SH_KEYS.SESSION, JSON.stringify(parsed));
        }
      }, { passive: true });
    });
    return session;
  },

  logout(reason = '') {
    sessionStorage.removeItem(SH_KEYS.SESSION);
    if (reason) {
      sessionStorage.setItem('sh_redirect_notice', reason);
    }
    window.location.href = 'index.html';
  }
};

// ==========================================================================
// UTILIDADES DE UI Y SONIDO
// ==========================================================================
function formatMoney(amount) {
  return `$${Number(amount || 0).toFixed(0)}`;
}

function showToast(message, duration = 3200) {
  let container = document.getElementById('sh-toast-container');
  if (!container) {
    container = document.createElement('div');
    container.id = 'sh-toast-container';
    container.className = 'toast-container';
    container.setAttribute('aria-live', 'polite');
    document.body.appendChild(container);
  }
  const toast = document.createElement('div');
  toast.className = 'toast';
  toast.textContent = message;
  container.appendChild(toast);
  setTimeout(() => {
    toast.style.opacity = '0';
    toast.style.transform = 'translateY(10px)';
    setTimeout(() => toast.remove(), 250);
  }, duration);
}

// Campana de notificaciones en pantallas de Administrador
function initAdminNotifications() {
  const bellBtn = document.getElementById('btn-notificaciones');
  const badge = document.getElementById('bell-counter');
  const banner = document.getElementById('ready-alert-banner');
  const bannerText = document.getElementById('ready-alert-text');
  if (!bellBtn || !badge) return;

  function refreshBell() {
    const orders = SHStore.getOrders();
    const readyOrders = orders.filter(o => o.status === 'Terminada');
    badge.textContent = readyOrders.length;
    if (readyOrders.length > 0) {
      bellBtn.classList.add('has-alerts');
      if (banner && bannerText) {
        const folios = readyOrders.map(o => o.folio).join(', ');
        bannerText.textContent = `¡Listo en cocina! Orden ${folios} terminada y lista para entregar.`;
        banner.style.display = 'flex';
      }
    } else {
      bellBtn.classList.remove('has-alerts');
      if (banner) banner.style.display = 'none';
    }
  }

  refreshBell();

  if (SHStore.channel) {
    SHStore.channel.addEventListener('message', (e) => {
      if (e.data.type === 'ORDER_READY') {
        showToast(`🔔 ¡Orden ${e.data.payload.folio} lista en cocina!`);
        refreshBell();
      } else if (e.data.type === 'ORDERS_UPDATED') {
        refreshBell();
      }
    });
  }
  window.addEventListener('storage', refreshBell);
}

// Inicializar datos base al cargar
SHStore.init();