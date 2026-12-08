# SmashHouse – Proyecto Integrador (Equipo 7)
App web estática: HTML5 + CSS3 + JS puro. Datos en localStorage.

## Ver en Visual Studio Code
1. Archivo → Abrir carpeta → elige `smashhouse-gemini`.
2. Instala la extensión "Live Server" (Ritwick Dey).
3. Clic derecho en `index.html` → "Open with Live Server".
4. Caja: admin / admin123. Cocina: cocinero / cocina123 (abre otra pestaña del mismo navegador; la sesión es por pestaña).
Alternativa: terminal de VS Code → `python -m http.server 8000` → http://localhost:8000

## Novedades
- Hot Dogs en el menú (Clásico y Jumbo) y categoría "Hot Dogs".
- En el modal del platillo: solo se dibuja el pan inferior + carne/salchicha; los ingredientes caen en el orden en que se eligen, el pan superior queda abierto a 45° y el combo separa papas, hamburguesa y refresco.
- Menú → Nuevo platillo: se elige el "Dibujo del platillo" y los ingredientes que caen (la descripción es solo texto).

- Ronda 3: papas y aros → queso/tocino aparecen con "pop"; hot dogs con jitomate, cebolla, chile picado (cuadritos que caen), salsas que se vierten desde botellas (y se "succionan" al quitarlas), tocino/queso con pop y salchicha extra que sube todo (al quitarla cae con rebote).
- Ingredientes más largos (igual al pan/carne/salchicha) y pan superior más a la izquierda.
- "Refresco" ahora es **Bebidas** (refrescos + malteadas) y se agrega **Postres** (galleta, brownie, churros con cajeta, pay frito). Cada uno es 1 artículo con opciones y precio propio, así el menú queda en 10 activos (el máximo).
- Hot Dog Jumbo trae los 4 aderezos. Aderezos y verduras van en capas independientes (verdura solo colisiona con su misma verdura).
- Menú → editar Bebidas/Postres: se editan los precios de cada opción.

## Notas
- Trae 2 órdenes de ejemplo (H-001, H-002). Para empezar limpio: F12 → Application → Local Storage → Clear → recargar.
- La sincronización caja↔cocina funciona entre pestañas del mismo navegador/equipo.
- Fuente Poppins requiere internet (si no hay, usa una fuente del sistema).
