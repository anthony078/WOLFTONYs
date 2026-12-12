/* WOLFTONY — tienda de catálogo. Los productos están en productos.js */
const CONFIG = {
  // Escribe tu número con código de país, sin + ni espacios. Ejemplo: "51987654321"
  whatsapp: "",
  imageExts: ["jpg", "png", "webp"],   // formatos aceptados en assets/productos/
  imageDir: "assets/productos/"
};

const $ = s => document.querySelector(s);
const grid = $("#product-grid"), search = $("#search"), collectionFilter = $("#collection-filter"),
  priceFilter = $("#price-filter"), sizeFilter = $("#size-filter"), sort = $("#sort");
let activeChip = "all", cart = [], selectedProduct = null, selectedSize = null, toastTimer;

/* ---------- utilidades ---------- */
const money = n => "S/ " + Number(n).toFixed(2);
const esc = s => String(s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const collName = c => c === "raport" ? "RAPORT" : "GRASS 2026";
const sizeRange = p => p.sizes.length === 1 ? `Talla ${p.sizes[0]}` : `Tallas ${p.sizes[0]}–${p.sizes[p.sizes.length - 1]}`;
function store(key, val) { try { localStorage.setItem(key, JSON.stringify(val)); } catch (e) {} }
function load(key, def) { try { const v = JSON.parse(localStorage.getItem(key)); return v ?? def; } catch (e) { return def; } }

/* ---------- imágenes (con respaldo ilustrado si falta la foto) ---------- */
function shoeMarkup(p) {
  return `<div class="mini-shoe" style="--shoe-a:${p.a};--shoe-b:${p.b};--shoe-accent:${p.accent}"><div class="mini-upper"></div><div class="mini-sole"></div><div class="mini-studs"><b></b><b></b><b></b><b></b></div></div>`;
}
function photoMarkup(p) {
  return `<img class="product-photo" src="${CONFIG.imageDir}${p.id}.${CONFIG.imageExts[0]}" data-try="0" data-id="${p.id}" alt="${esc(p.name)} ${esc(p.color)}" loading="lazy" onerror="imgFallback(this)">`;
}
function imgFallback(img) {
  const next = Number(img.dataset.try) + 1;
  if (next < CONFIG.imageExts.length) {
    img.dataset.try = next;
    img.src = `${CONFIG.imageDir}${img.dataset.id}.${CONFIG.imageExts[next]}`;
    return;
  }
  const p = PRODUCTS.find(x => x.id === img.dataset.id);
  const holder = img.parentElement;
  img.remove();
  if (p && holder) holder.insertAdjacentHTML("beforeend", shoeMarkup(p));
}
function visualMarkup(p) {
  const title = p.color ? "" : "";
  return `<div class="product-visual" data-open="${p.id}"><span class="product-source">${collName(p.collection)}</span>${p.price < p.catalog + MARKUP ? "" : ""}${p.sizes.length === 1 ? '<span class="product-tag">ÚLTIMO PAR</span>' : ""}${photoMarkup(p)}</div>`;
}

/* ---------- catálogo ---------- */
function filteredProducts() {
  const q = search.value.trim().toLowerCase();
  const collection = collectionFilter.value !== "all" ? collectionFilter.value : activeChip;
  const pf = priceFilter.value, sf = sizeFilter.value;
  let list = PRODUCTS.filter(p => {
    const hay = `${p.name} ${p.color} ${p.brand} ${p.kind} ${p.ref} ${collName(p.collection)}`.toLowerCase();
    const matchQ = !q || q.split(/\s+/).every(w => hay.includes(w));
    const matchC = collection === "all" || p.collection === collection;
    const matchP = pf === "all" || (pf === "low" && p.price <= 249.9) || (pf === "mid" && p.price > 249.9 && p.price < 275) || (pf === "high" && p.price >= 275);
    const matchS = sf === "all" || p.sizes.includes(Number(sf));
    return matchQ && matchC && matchP && matchS;
  });
  if (sort.value === "low") list.sort((a, b) => a.price - b.price);
  if (sort.value === "high") list.sort((a, b) => b.price - a.price);
  if (sort.value === "az") list.sort((a, b) => (a.name + a.color).localeCompare(b.name + b.color));
  return list;
}
function render() {
  const list = filteredProducts();
  grid.innerHTML = list.map(p => `
  <article class="product-card">${visualMarkup(p)}
    <div class="product-info">
      <div class="product-category">${p.kind.toUpperCase()} · ${collName(p.collection)}</div>
      <h3>${esc(p.name)}</h3>
      <p class="product-color">${p.color ? esc(p.color) : "Ref. " + p.ref}</p>
      <div class="size-chips" aria-label="Tallas disponibles">${p.sizes.map(s => `<span>${s}</span>`).join("")}</div>
      <div class="price-row"><div><span class="price-label">PRECIO</span><div class="price-value">${money(p.price)}</div></div>
      <button class="view-button" data-open="${p.id}" aria-label="Ver ${esc(p.name)}">↗</button></div>
    </div>
  </article>`).join("");
  $("#result-count").textContent = `${list.length} ${list.length === 1 ? "modelo" : "modelos"}`;
  $("#empty-state").hidden = list.length !== 0;
  grid.hidden = list.length === 0;
}
function toast(msg) {
  const el = $("#toast"); el.textContent = msg; el.classList.add("show");
  clearTimeout(toastTimer); toastTimer = setTimeout(() => el.classList.remove("show"), 2400);
}

/* ---------- ficha de producto ---------- */
function openProduct(id) {
  selectedProduct = PRODUCTS.find(p => p.id === id); if (!selectedProduct) return;
  const p = selectedProduct; selectedSize = null;
  $("#modal-visual").innerHTML = photoMarkup(p);
  $("#modal-collection").textContent = `${collName(p.collection)} · ${p.kind.toUpperCase()}`;
  $("#modal-title").textContent = p.name;
  $("#modal-color").textContent = p.color ? p.color : "";
  $("#modal-price").textContent = money(p.price);
  $("#modal-description").textContent = `Ref. ${p.ref} · ${p.brand}${p.color ? " · " + p.color : ""}. Incluye medias antideslizantes de regalo. Envíos a todo el Perú.`;
  $("#size-options").innerHTML = p.sizes.map(s => `<button type="button" class="size-btn" data-size="${s}" aria-pressed="false">${s}</button>`).join("");
  $("#size-selected").textContent = "Selecciona una talla";
  $("#product-modal").hidden = false; document.body.style.overflow = "hidden";
}
function closeProduct() { $("#product-modal").hidden = true; document.body.style.overflow = ""; }
function pickSize(btn) {
  selectedSize = Number(btn.dataset.size);
  document.querySelectorAll(".size-btn").forEach(b => { const on = b === btn; b.classList.toggle("active", on); b.setAttribute("aria-pressed", on); });
  $("#size-selected").textContent = `Talla ${selectedSize} seleccionada`;
}

/* ---------- carrito ---------- */
function saveCart() { store("wolftony_cart", cart.map(x => ({ id: x.id, size: x.size, qty: x.qty }))); }
function restoreCart() {
  cart = load("wolftony_cart", []).map(x => { const p = PRODUCTS.find(y => y.id === x.id); return p && p.sizes.includes(x.size) ? { ...p, size: x.size, qty: x.qty } : null; }).filter(Boolean);
}
function addToCart() {
  if (!selectedSize) { toast("Selecciona una talla para continuar"); return; }
  const p = selectedProduct, old = cart.find(x => x.id === p.id && x.size === selectedSize);
  if (old) old.qty++; else cart.push({ ...p, size: selectedSize, qty: 1 });
  saveCart(); renderCart(); closeProduct(); toast("Agregado al carrito");
}
function renderCart() {
  const count = cart.reduce((s, x) => s + x.qty, 0);
  $("#cart-count").textContent = count; $("#drawer-count").textContent = `(${count})`;
  $("#subtotal").textContent = money(cart.reduce((s, x) => s + x.price * x.qty, 0));
  $("#cart-items").innerHTML = cart.length ? cart.map((p, i) => `
  <div class="cart-line"><div class="product-visual">${photoMarkup(p)}</div>
    <div><h4>${esc(p.name)}</h4><p>${p.color ? esc(p.color) + " · " : ""}Talla ${p.size}</p><p>${money(p.price)} c/u</p>
      <div class="qty"><button data-qty="${i}" data-d="-1" aria-label="Menos">−</button><span>${p.qty}</span><button data-qty="${i}" data-d="1" aria-label="Más">+</button></div>
      <button class="remove-item" data-remove="${i}">Quitar</button></div>
    <strong>${money(p.price * p.qty)}</strong></div>`).join("")
    : `<div class="cart-empty"><span>＋</span><h3>Tu carrito está vacío</h3><p>Agrega un par y arma tu pedido.</p></div>`;
}
function openCart() { $("#overlay").hidden = false; $("#cart-drawer").classList.add("open"); $("#cart-drawer").setAttribute("aria-hidden", "false"); document.body.style.overflow = "hidden"; }
function closeCart() { $("#overlay").hidden = true; $("#cart-drawer").classList.remove("open"); $("#cart-drawer").setAttribute("aria-hidden", "true"); document.body.style.overflow = ""; }
function checkout() {
  if (!cart.length) { toast("Agrega un modelo antes de hacer el pedido"); return; }
  const lines = cart.map(p => `• ${p.name}${p.color ? " (" + p.color + ")" : ""} | Ref. ${p.ref} | Talla ${p.size} | Cant: ${p.qty} | ${money(p.price * p.qty)}`).join("\n");
  const total = money(cart.reduce((s, p) => s + p.price * p.qty, 0));
  const msg = `Hola WOLFTONY, quiero hacer este pedido:\n${lines}\nTotal productos: ${total}\n¿Me confirman disponibilidad y el costo de envío?`;
  const base = CONFIG.whatsapp ? `https://wa.me/${CONFIG.whatsapp}` : "https://wa.me/";
  window.open(`${base}?text=${encodeURIComponent(msg)}`, "_blank", "noopener");
}

/* ---------- eventos ---------- */
function resetChips() { document.querySelectorAll(".chip").forEach(c => c.classList.toggle("active", c.dataset.chip === activeChip)); }
search.addEventListener("input", render);
collectionFilter.addEventListener("change", () => { activeChip = "all"; resetChips(); render(); });
[priceFilter, sizeFilter, sort].forEach(el => el.addEventListener("change", render));
document.querySelectorAll(".chip").forEach(c => c.addEventListener("click", () => { activeChip = c.dataset.chip; collectionFilter.value = "all"; resetChips(); render(); }));
document.querySelectorAll("[data-collection]").forEach(b => b.addEventListener("click", () => { activeChip = b.dataset.collection; collectionFilter.value = "all"; resetChips(); render(); $("#catalogo").scrollIntoView({ behavior: "smooth" }); }));
grid.addEventListener("click", e => { const b = e.target.closest("[data-open]"); if (b) openProduct(b.dataset.open); });
$("#size-options").addEventListener("click", e => { const b = e.target.closest(".size-btn"); if (b) pickSize(b); });
$("#clear-filters").addEventListener("click", () => { search.value = ""; collectionFilter.value = "all"; priceFilter.value = "all"; sizeFilter.value = "all"; sort.value = "featured"; activeChip = "all"; resetChips(); render(); });
$("#open-cart").addEventListener("click", openCart); $("#close-cart").addEventListener("click", closeCart); $("#overlay").addEventListener("click", closeCart);
$("#close-modal").addEventListener("click", closeProduct);
$("#product-modal").addEventListener("click", e => { if (e.target === $("#product-modal")) closeProduct(); });
$("#modal-add").addEventListener("click", addToCart); $("#checkout").addEventListener("click", checkout);
$("#clear-cart").addEventListener("click", () => { cart = []; saveCart(); renderCart(); toast("Carrito vaciado"); });
$("#cart-items").addEventListener("click", e => {
  const r = e.target.closest("[data-remove]"), q = e.target.closest("[data-qty]");
  if (r) cart.splice(Number(r.dataset.remove), 1);
  if (q) { const it = cart[Number(q.dataset.qty)]; it.qty += Number(q.dataset.d); if (it.qty < 1) cart.splice(Number(q.dataset.qty), 1); }
  if (r || q) { saveCart(); renderCart(); }
});
document.addEventListener("keydown", e => { if (e.key === "Escape") { closeProduct(); closeCart(); } });

/* ---------- inicio ---------- */
$("#year").textContent = new Date().getFullYear();
const nR = PRODUCTS.filter(p => p.collection === "raport").length, nG = PRODUCTS.filter(p => p.collection === "grass").length;
$("#stat-models").textContent = PRODUCTS.length; $("#count-raport").textContent = `${nR} MODELOS`; $("#count-grass").textContent = `${nG} MODELOS`;
const allSizes = [...new Set(PRODUCTS.flatMap(p => p.sizes))].sort((a, b) => a - b);
sizeFilter.innerHTML = '<option value="all">Todas las tallas</option>' + allSizes.map(s => `<option value="${s}">Talla ${s}</option>`).join("");
restoreCart(); render(); renderCart();
