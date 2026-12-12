/* WOLFTONY — tienda de catálogo v3. Los productos están en productos.js */
const CONFIG = {
  // Tu número con código de país, sin + ni espacios. Ejemplo: "51987654321"
  whatsapp: "",
  imageExts: ["jpg", "png", "webp"],
  imageDir: "assets/productos/",
  tryMissingPhotos: false,   // true = intenta cargar la foto aunque el producto tenga photo:false
  pageSize: 24,

  /* ---------- PASARELA DE PAGOS ----------
     Completa tus datos. Lo que dejes vacío se coordina por WhatsApp. */
  payments: {
    yape:     { enabled: true, number: "", name: "", qr: "" },     // qr: "assets/yape-qr.png"
    plin:     { enabled: true, number: "", name: "", qr: "" },
    transfer: { enabled: true, accounts: [] },                      // { bank:"BCP", holder:"Nombre", number:"000-0000000-0-00", cci:"" }
    card:     { enabled: true, link: "" }                           // enlace de pago de Mercado Pago, Culqi, Izipay o Niubiz
  },

  /* ---------- ENVÍO ----------
     null = "se confirma por WhatsApp". Puedes poner un precio por departamento. */
  shipping: { default: null, freeFrom: null, byDepartment: { /* "Lima": 12, "Cajamarca": 15 */ } }
};

const DEPARTMENTS = ["Amazonas","Áncash","Apurímac","Arequipa","Ayacucho","Cajamarca","Callao","Cusco","Huancavelica","Huánuco","Ica","Junín","La Libertad","Lambayeque","Lima","Loreto","Madre de Dios","Moquegua","Pasco","Piura","Puno","San Martín","Tacna","Tumbes","Ucayali"];

const $ = s => document.querySelector(s);
const $$ = s => [...document.querySelectorAll(s)];
const money = n => "S/ " + Number(n).toFixed(2);
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const collName = c => c === "raport" ? "RAPORT" : "GRASS 2026";
function store(key, val) { try { localStorage.setItem(key, JSON.stringify(val)); } catch (e) {} }
function load(key, def) { try { const v = JSON.parse(localStorage.getItem(key)); return v ?? def; } catch (e) { return def; } }
function findProduct(id) {
  if (!id) return null;
  let p = PRODUCTS.find(x => x.id === id); if (p) return p;
  const ref = String(id).replace(/^([a-z])(\d+)([ab]?)$/i, (m, a, n, s) => a.toUpperCase() + "-" + n + s.toUpperCase());
  return PRODUCTS.find(x => x.refs.includes(ref)) || null;
}
const waBase = () => CONFIG.whatsapp ? `https://wa.me/${CONFIG.whatsapp}` : "https://wa.me/";
const waLink = text => `${waBase()}?text=${encodeURIComponent(text)}`;

/* ---------- estado ---------- */
const DEFAULT_FILTERS = { q: "", col: "all", brand: "all", type: "all", size: "all", price: "all", sort: "featured", onlyPhoto: false, onlyFavs: false };
let filters = { ...DEFAULT_FILTERS };
let shown = CONFIG.pageSize;
let cart = [], favs = load("wolftony_favs", []);
let selectedProduct = null, selectedSize = null, galleryIdx = 0, toastTimer, lockCount = 0, lastFocus = null;
const grid = $("#product-grid");

function lockScroll() { lockCount++; document.body.style.overflow = "hidden"; }
function unlockScroll() { lockCount = Math.max(0, lockCount - 1); if (!lockCount) document.body.style.overflow = ""; }
function toast(msg) {
  const el = $("#toast"); el.textContent = msg; el.classList.add("show");
  clearTimeout(toastTimer); toastTimer = setTimeout(() => el.classList.remove("show"), 2600);
}
function bump(el) { el.classList.remove("bump"); void el.offsetWidth; el.classList.add("bump"); }

/* ---------- imágenes (con respaldo ilustrado si falta la foto) ---------- */
function shoeMarkup(p) {
  return `<div class="mini-shoe" style="--shoe-a:${p.a};--shoe-b:${p.b};--shoe-accent:${p.accent}"><div class="mini-upper"></div><div class="mini-sole"></div><div class="mini-studs"><b></b><b></b><b></b><b></b></div></div>`;
}
function canShowPhoto(p) { return p.photo || CONFIG.tryMissingPhotos; }
function photoMarkup(p, idx = 0, extra = "") {
  const id = (p.imgs && p.imgs[idx]) || p.id;
  if (!canShowPhoto(p)) return shoeMarkup(p);
  return `<img class="product-photo ${extra}" src="${CONFIG.imageDir}${id}.${CONFIG.imageExts[0]}" data-try="0" data-id="${esc(id)}" data-pid="${esc(p.id)}" alt="${esc(p.name)} ${esc(p.color)}" loading="lazy" decoding="async" onerror="imgFallback(this)">`;
}
function imgFallback(img) {
  const next = Number(img.dataset.try) + 1;
  if (next < CONFIG.imageExts.length) { img.dataset.try = next; img.src = `${CONFIG.imageDir}${img.dataset.id}.${CONFIG.imageExts[next]}`; return; }
  const p = findProduct(img.dataset.pid), holder = img.parentElement;
  img.remove();
  if (p && holder && !holder.querySelector(".mini-shoe")) holder.insertAdjacentHTML("beforeend", shoeMarkup(p));
}
function thumbMarkup(p) {
  return canShowPhoto(p) ? `<img src="${CONFIG.imageDir}${(p.imgs && p.imgs[0]) || p.id}.jpg" alt="" loading="lazy" onerror="this.remove()">` : "";
}

/* ---------- catálogo ---------- */
function filteredProducts() {
  const f = filters, q = f.q.trim().toLowerCase();
  let list = PRODUCTS.filter(p => {
    const hay = `${p.name} ${p.color} ${p.brand} ${p.kind} ${p.refs.join(" ")} ${collName(p.collection)}`.toLowerCase();
    const mQ = !q || q.split(/\s+/).every(w => hay.includes(w));
    const mP = f.price === "all" || (f.price === "low" && p.price <= 249.9) || (f.price === "mid" && p.price > 249.9 && p.price < 275) || (f.price === "high" && p.price >= 275);
    return mQ && (f.col === "all" || p.collection === f.col) && (f.brand === "all" || p.brand === f.brand) && (f.type === "all" || p.type === f.type)
      && (f.size === "all" || p.sizes.includes(Number(f.size))) && mP && (!f.onlyPhoto || p.photo) && (!f.onlyFavs || favs.includes(p.id));
  });
  const idx = p => PRODUCTS.indexOf(p);
  if (f.sort === "low") list.sort((a, b) => a.price - b.price || idx(a) - idx(b));
  else if (f.sort === "high") list.sort((a, b) => b.price - a.price || idx(a) - idx(b));
  else if (f.sort === "az") list.sort((a, b) => (a.name + a.color).localeCompare(b.name + b.color));
  else list.sort((a, b) => (Number(b.photo) - Number(a.photo)) || idx(a) - idx(b));
  return list;
}
function cardMarkup(p, i) {
  const tag = p.sizes.length === 1 ? '<span class="product-tag">ÚLTIMO PAR</span>' : p.sizes.length <= 2 ? '<span class="product-tag warn">POCAS TALLAS</span>' : "";
  const alt = p.imgs && p.imgs.length > 1 ? photoMarkup(p, 1, "photo-alt") : "";
  const faved = favs.includes(p.id);
  const sel = filters.size !== "all" ? Number(filters.size) : null;
  return `<article class="product-card" style="animation-delay:${Math.min(i % CONFIG.pageSize, 12) * 25}ms">
    <div class="product-visual" data-open="${p.id}">${tag}<span class="product-source">${collName(p.collection)}</span>
      <button class="fav-btn ${faved ? "on" : ""}" data-fav="${p.id}" aria-label="${faved ? "Quitar de favoritos" : "Guardar en favoritos"}" aria-pressed="${faved}">${faved ? "♥" : "♡"}</button>
      ${photoMarkup(p, 0)}${alt}${canShowPhoto(p) ? "" : '<span class="no-photo-note">FOTO PRÓXIMAMENTE</span>'}
    </div>
    <div class="product-info">
      <div class="product-category">${esc(p.kind.toUpperCase())} · ${collName(p.collection)}</div>
      <h3>${esc(p.name)}</h3>
      <p class="product-color">${p.color ? esc(p.color) : "Ref. " + esc(p.refs.join(" / "))}</p>
      <div class="size-chips" aria-label="Tallas disponibles">${p.sizes.map(s => `<span class="${s === sel ? "hit" : ""}">${s}</span>`).join("")}</div>
      <div class="price-row"><div><span class="price-label">PRECIO</span><div class="price-value">${money(p.price)}</div></div>
      <button class="view-button" data-open="${p.id}" aria-label="Elegir talla de ${esc(p.name)}">ELEGIR TALLA</button></div>
    </div></article>`;
}
function render(resetPage = true) {
  if (resetPage) shown = CONFIG.pageSize;
  const list = filteredProducts();
  grid.innerHTML = list.slice(0, shown).map(cardMarkup).join("");
  $("#result-count").textContent = `${list.length} ${list.length === 1 ? "modelo" : "modelos"}`;
  $("#empty-state").hidden = list.length !== 0;
  grid.hidden = list.length === 0;
  const more = $("#load-more"); more.hidden = list.length <= shown;
  more.textContent = `VER MÁS MODELOS (${Math.max(0, list.length - shown)}) ↓`;
  syncFilterUI();
}
function syncFilterUI() {
  const f = filters;
  $$("[data-col]").forEach(c => c.classList.toggle("active", c.dataset.col === f.col));
  $$("[data-brand]").forEach(c => c.classList.toggle("active", c.dataset.brand === f.brand));
  $$("[data-type]").forEach(c => c.classList.toggle("active", c.dataset.type === f.type));
  $$(".size-pill").forEach(b => b.classList.toggle("active", b.dataset.size === String(f.size)));
  $("#price-filter").value = f.price; $("#sort").value = f.sort;
  $("#only-photo").checked = f.onlyPhoto; $("#only-favs").checked = f.onlyFavs;
  $("#search-clear").hidden = !f.q;
  const pills = [];
  if (f.q) pills.push(["q", `“${esc(f.q)}”`]);
  if (f.col !== "all") pills.push(["col", collName(f.col)]);
  if (f.brand !== "all") pills.push(["brand", f.brand]);
  if (f.type !== "all") pills.push(["type", f.type === "sala" ? "Fútbol sala" : "Césped sintético"]);
  if (f.size !== "all") pills.push(["size", "Talla " + f.size]);
  if (f.price !== "all") pills.push(["price", { low: "Hasta S/ 249.90", mid: "S/ 250–274.90", high: "S/ 275 o más" }[f.price]]);
  if (f.onlyPhoto) pills.push(["onlyPhoto", "Solo con foto"]);
  if (f.onlyFavs) pills.push(["onlyFavs", "Favoritos"]);
  const nExtra = pills.filter(([k]) => ["col", "brand", "type", "price", "onlyPhoto", "onlyFavs"].includes(k)).length;
  const badge = $("#filters-badge"); badge.textContent = nExtra; badge.hidden = !nExtra;
  $("#active-pills").innerHTML = pills.map(([k, t]) => `<button class="pill" data-clear="${k}" aria-label="Quitar filtro ${t}">${t} ×</button>`).join("")
    + (pills.length > 1 ? '<button class="pill" data-clear="all">Quitar todo</button>' : "");
}
function setFilter(patch, scroll) {
  Object.assign(filters, patch); render();
  if (scroll) $("#catalogo").scrollIntoView({ behavior: "smooth" });
}

/* ---------- favoritos ---------- */
function updateFavCount() {
  const el = $("#fav-count"); el.textContent = favs.length; el.hidden = !favs.length;
}
function toggleFav(id) {
  const i = favs.indexOf(id);
  if (i >= 0) { favs.splice(i, 1); toast("Quitado de favoritos"); } else { favs.push(id); toast("Guardado en favoritos ♥"); bump($("#open-favs")); }
  store("wolftony_favs", favs); updateFavCount();
  if (filters.onlyFavs) render(false); else {
    $$(`[data-fav="${id}"]`).forEach(b => { const on = favs.includes(id); b.classList.toggle("on", on); b.textContent = on ? "♥" : "♡"; b.setAttribute("aria-pressed", on); });
  }
  if (selectedProduct && selectedProduct.id === id) syncModalFav();
}
function syncModalFav() {
  const on = selectedProduct && favs.includes(selectedProduct.id), b = $("#modal-fav");
  b.classList.toggle("on", !!on); b.textContent = on ? "♥" : "♡"; b.setAttribute("aria-pressed", !!on);
}

/* ---------- ficha de producto ---------- */
function sizeRange(p) {
  const base = [38, 39, 40, 41, 42, 43, 44];
  return [...new Set([...base, ...p.sizes])].sort((a, b) => a - b);
}
function renderGallery() {
  const p = selectedProduct, n = (p.imgs && p.imgs.length) || 1;
  $("#modal-visual").innerHTML = photoMarkup(p, galleryIdx);
  $("#modal-thumbs").innerHTML = n > 1 && canShowPhoto(p) ? p.imgs.map((id, i) => `<button class="${i === galleryIdx ? "active" : ""}" data-gal="${i}" aria-label="Ver foto ${i + 1}"><img src="${CONFIG.imageDir}${id}.jpg" alt=""></button>`).join("") : "";
}
function openProduct(id, fromHash) {
  const p = findProduct(id); if (!p) return;
  selectedProduct = p; selectedSize = null; galleryIdx = 0; lastFocus = document.activeElement;
  renderGallery();
  $("#modal-collection").textContent = `${collName(p.collection)} · ${p.kind.toUpperCase()}`;
  $("#modal-title").textContent = p.name;
  $("#modal-color").textContent = p.color || "";
  $("#modal-price").textContent = money(p.price);
  $("#modal-description").textContent = `Ref. ${p.refs.join(" / ")} · ${p.brand}. Incluye medias antideslizantes de regalo. Envíos a todo el Perú.`;
  $("#size-options").innerHTML = sizeRange(p).map(s => { const ok = p.sizes.includes(s); return `<button type="button" class="size-btn" data-size="${s}" aria-pressed="false" ${ok ? "" : 'disabled aria-label="Talla ' + s + ' no disponible"'}>${s}</button>`; }).join("");
  $("#size-selected").textContent = p.sizes.length === 1 ? "Solo talla " + p.sizes[0] : "Selecciona una talla";
  $("#size-help").href = waLink(`Hola WOLFTONY, quiero consultar la talla del modelo ${p.name}${p.color ? " (" + p.color + ")" : ""} Ref. ${p.refs.join(" / ")}`);
  const rel = PRODUCTS.filter(x => x.id !== p.id && x.photo && x.brand === p.brand).sort((a, b) => (b.name === p.name) - (a.name === p.name)).slice(0, 6);
  $("#related").hidden = !rel.length;
  $("#related-row").innerHTML = rel.map(x => `<button data-rel="${x.id}" aria-label="Ver ${esc(x.name)}">${thumbMarkup(x)}<small>${esc(x.name)}</small></button>`).join("");
  syncModalFav();
  const wasOpen = !$("#product-modal").hidden;
  $("#product-modal").hidden = false; if (!wasOpen) lockScroll();
  $("#product-modal").querySelector(".product-modal").scrollTop = 0;
  if (!fromHash) history.replaceState(null, "", "#p-" + p.id);
  $("#close-modal").focus({ preventScroll: true });
  if (p.sizes.length === 1) pickSize($(`.size-btn[data-size="${p.sizes[0]}"]`));
}
function closeProduct() {
  if ($("#product-modal").hidden) return;
  $("#product-modal").hidden = true; unlockScroll();
  if (location.hash.startsWith("#p-")) history.replaceState(null, "", location.pathname + location.search);
  if (lastFocus && lastFocus.focus) lastFocus.focus({ preventScroll: true });
}
function pickSize(btn) {
  if (!btn || btn.disabled) return;
  selectedSize = Number(btn.dataset.size);
  $$(".size-btn").forEach(b => { const on = b === btn; b.classList.toggle("active", on); b.setAttribute("aria-pressed", on); });
  $("#size-selected").textContent = `Talla ${selectedSize} seleccionada`;
}
function needSize() {
  if (selectedSize) return false;
  toast("Elige tu talla para continuar");
  $$(".size-btn:not([disabled])").forEach(b => { b.classList.remove("shake"); void b.offsetWidth; b.classList.add("shake"); });
  return true;
}

/* ---------- carrito ---------- */
const cartTotal = () => cart.reduce((s, x) => s + x.price * x.qty, 0);
const cartCount = () => cart.reduce((s, x) => s + x.qty, 0);
function saveCart() { store("wolftony_cart", cart.map(x => ({ id: x.id, size: x.size, qty: x.qty }))); }
function restoreCart() {
  cart = load("wolftony_cart", []).map(x => { const p = findProduct(x.id); return p && p.sizes.includes(x.size) ? { ...p, size: x.size, qty: Math.max(1, Number(x.qty) || 1) } : null; }).filter(Boolean);
  const merged = [];
  cart.forEach(x => { const o = merged.find(y => y.id === x.id && y.size === x.size); if (o) o.qty += x.qty; else merged.push(x); });
  cart = merged;
}
function addToCart(openCheckoutAfter) {
  if (needSize()) return false;
  const p = selectedProduct, old = cart.find(x => x.id === p.id && x.size === selectedSize);
  if (old) old.qty++; else cart.push({ ...p, size: selectedSize, qty: 1 });
  saveCart(); renderCart(); closeProduct(); bump($("#open-cart"));
  if (openCheckoutAfter) openCheckout(); else toast("Agregado al carrito ✓");
  return true;
}
function renderCart() {
  const count = cartCount(), total = cartTotal();
  $("#cart-count").textContent = count; $("#drawer-count").textContent = `(${count})`; $("#subtotal").textContent = money(total);
  $("#mcb-count").textContent = count; $("#mcb-total").textContent = money(total); $("#mobile-cart-bar").hidden = !count;
  $("#checkout").disabled = !count;
  $("#cart-items").innerHTML = cart.length ? cart.map((p, i) => `
  <div class="cart-line"><div class="product-visual">${photoMarkup(p, 0)}</div>
    <div><h4>${esc(p.name)}</h4><p>${p.color ? esc(p.color) + " · " : ""}Talla ${p.size}</p><p>${money(p.price)} c/u</p>
      <div class="qty"><button data-qty="${i}" data-d="-1" aria-label="Menos">−</button><span>${p.qty}</span><button data-qty="${i}" data-d="1" aria-label="Más">+</button></div>
      <button class="remove-item" data-remove="${i}">Quitar</button></div>
    <strong>${money(p.price * p.qty)}</strong></div>`).join("")
    : `<div class="cart-empty"><span>＋</span><h3>Tu carrito está vacío</h3><p>Elige tu talla y agrega tu primer par.</p><button class="button button-dark" id="empty-browse">VER CATÁLOGO</button></div>`;
}
function openCart() { lastFocus = document.activeElement; $("#overlay").hidden = false; $("#cart-drawer").classList.add("open"); $("#cart-drawer").setAttribute("aria-hidden", "false"); lockScroll(); $("#close-cart").focus({ preventScroll: true }); }
function closeCart() {
  if (!$("#cart-drawer").classList.contains("open")) return;
  $("#overlay").hidden = true; $("#cart-drawer").classList.remove("open"); $("#cart-drawer").setAttribute("aria-hidden", "true"); unlockScroll();
}

/* ======================= PASARELA DE PAGOS / CHECKOUT ======================= */
const PAY = {
  yape: { label: "Yape", sub: "Paga desde tu celular", tag: "INMEDIATO" },
  plin: { label: "Plin", sub: "Desde tu banca móvil", tag: "INMEDIATO" },
  transfer: { label: "Transferencia / depósito", sub: "BCP, BBVA, Interbank, etc.", tag: "BANCARIO" },
  card: { label: "Tarjeta de crédito o débito", sub: "Visa, Mastercard, etc.", tag: "ENLACE SEGURO" }
};
let co = { step: 1, order: null, data: load("wolftony_customer", {}) };
const enabledPays = () => Object.keys(PAY).filter(k => CONFIG.payments[k] && CONFIG.payments[k].enabled);

function shippingInfo() {
  const dep = $("#f-dep").value, s = CONFIG.shipping;
  const v = dep && s.byDepartment[dep] !== undefined ? s.byDepartment[dep] : s.default;
  if (typeof s.freeFrom === "number" && cartTotal() >= s.freeFrom) return { cost: 0, text: "Gratis" };
  return typeof v === "number" ? { cost: v, text: money(v) } : { cost: null, text: "Se confirma por WhatsApp" };
}
function renderSummary() {
  const sub = cartTotal(), sh = shippingInfo();
  $("#co-summary").innerHTML = `<h4>TU PEDIDO (${cartCount()})</h4>` +
    cart.map(p => `<div class="co-item"><div class="thumb">${thumbMarkup(p)}</div><div><b>${esc(p.name)}</b><small>${p.color ? esc(p.color) + " · " : ""}Talla ${p.size} · x${p.qty}</small></div><strong>${money(p.price * p.qty)}</strong></div>`).join("") +
    `<div class="co-line"><span>Subtotal</span><span>${money(sub)}</span></div>
     <div class="co-line"><span>Envío</span><span>${esc(sh.text)}</span></div>
     <div class="co-line total"><span>Total</span><span>${money(sub + (sh.cost || 0))}${sh.cost === null ? " + envío" : ""}</span></div>
     <p class="co-note">Incluye medias antideslizantes de regalo. Confirmamos stock y talla por WhatsApp.</p>`;
}
function openCheckout() {
  if (!cart.length) { toast("Agrega un modelo antes de pagar"); return; }
  closeCart(); lastFocus = document.activeElement;
  co.step = 1; co.order = null;
  fillForm(); goStep(1);
  $("#checkout-modal").hidden = false; lockScroll();
  $("#f-name").focus({ preventScroll: true });
}
function closeCheckout() {
  if ($("#checkout-modal").hidden) return;
  $("#checkout-modal").hidden = true; unlockScroll();
  saveForm();
}
function fillForm() {
  const d = co.data;
  $("#f-dep").innerHTML = '<option value="">Elige tu departamento</option>' + DEPARTMENTS.map(x => `<option>${x}</option>`).join("");
  $("#f-name").value = d.name || ""; $("#f-phone").value = d.phone || ""; $("#f-email").value = d.email || "";
  $("#f-dep").value = d.dep || ""; $("#f-city").value = d.city || ""; $("#f-addr").value = d.addr || ""; $("#f-dni").value = d.dni || ""; $("#f-notes").value = d.notes || "";
  $$('input[name="delivery"]').forEach(r => r.checked = r.value === (d.delivery || "domicilio"));
  syncDelivery();
  $("#pay-methods").innerHTML = enabledPays().map(k => `<label class="choice"><input type="radio" name="pay" value="${k}" ${d.pay === k ? "checked" : ""}><span><b>${PAY[k].label}</b><small>${PAY[k].sub}</small><span class="pay-tag">${PAY[k].tag}</span></span></label>`).join("");
  renderPayDetail();
}
function readForm() {
  const g = id => $(id).value.trim();
  co.data = { name: g("#f-name"), phone: g("#f-phone"), email: g("#f-email"), dep: $("#f-dep").value, city: g("#f-city"), addr: g("#f-addr"), dni: g("#f-dni"), notes: g("#f-notes"),
    delivery: ($('input[name="delivery"]:checked') || {}).value || "domicilio", pay: ($('input[name="pay"]:checked') || {}).value || "" };
  return co.data;
}
function saveForm() { const d = readForm(); store("wolftony_customer", { ...d, pay: d.pay }); }
function syncDelivery() {
  const ag = ($('input[name="delivery"]:checked') || {}).value === "agencia";
  $("#dni-wrap").hidden = !ag;
  $("#addr-label").textContent = ag ? "Agencia y ciudad de recojo" : "Dirección y referencia";
  $("#f-addr").placeholder = ag ? "Ej. Shalom Cajamarca" : "Calle, número, referencia";
}
function setErr(input, msg) {
  const f = input.closest(".field"); f.classList.toggle("invalid", !!msg);
  const e = f.querySelector(".err"); if (e) e.textContent = msg || "";
}
function validate(step) {
  const d = readForm(); let first = null;
  const check = (sel, ok, msg) => { const el = $(sel); setErr(el, ok ? "" : msg); if (!ok && !first) first = el; };
  if (step === 1) {
    check("#f-name", d.name.length >= 3 && /[A-Za-zÁÉÍÓÚáéíóúÑñ]{2}/.test(d.name), "Escribe tu nombre y apellido");
    check("#f-phone", /^9\d{8}$/.test(d.phone), "Ingresa un celular de 9 dígitos que empiece con 9");
    check("#f-email", !d.email || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(d.email), "Revisa el formato del correo");
  }
  if (step === 2) {
    check("#f-dep", !!d.dep, "Elige tu departamento");
    check("#f-city", d.city.length >= 2, "Escribe tu provincia o distrito");
    check("#f-addr", d.addr.length >= (d.delivery === "agencia" ? 3 : 6), d.delivery === "agencia" ? "Indica la agencia de recojo" : "Escribe tu dirección completa");
    if (d.delivery === "agencia") check("#f-dni", /^\d{8}$/.test(d.dni), "Ingresa un DNI de 8 dígitos"); else setErr($("#f-dni"), "");
  }
  if (step === 3 && !d.pay) { toast("Elige un método de pago"); return false; }
  if (first) { first.focus(); first.scrollIntoView({ block: "center", behavior: "smooth" }); return false; }
  return true;
}
function goStep(n) {
  co.step = n;
  $$(".co-step").forEach(s => s.hidden = Number(s.dataset.step) !== n);
  $$("#stepper li").forEach(li => { const s = Number(li.dataset.s); li.classList.toggle("active", s === n); li.classList.toggle("done", s < n || n === 4); });
  $("#co-nav").hidden = n === 4;
  $("#co-back").style.visibility = n === 1 ? "hidden" : "visible";
  $("#co-next").textContent = n === 3 ? "CONFIRMAR PEDIDO ✓" : "CONTINUAR →";
  $("#co-title").textContent = n === 4 ? "PEDIDO CONFIRMADO" : "FINALIZAR PEDIDO";
  renderSummary();
  if (n === 3) renderPayDetail();
  $(".checkout").scrollTop = 0;
}
function copyText(t, okMsg) {
  const done = () => toast(okMsg || "Copiado ✓");
  if (navigator.clipboard && window.isSecureContext) navigator.clipboard.writeText(t).then(done, () => fallbackCopy(t, done));
  else fallbackCopy(t, done);
}
function fallbackCopy(t, done) {
  const ta = document.createElement("textarea"); ta.value = t; ta.style.position = "fixed"; ta.style.opacity = "0"; document.body.appendChild(ta); ta.select();
  try { document.execCommand("copy"); done(); } catch (e) { toast("No se pudo copiar"); } ta.remove();
}
function acctRow(label, value) {
  return value ? `<div class="acct"><span>${esc(label)}: <b>${esc(value)}</b></span><button type="button" data-copy="${esc(value)}">COPIAR</button></div>` : "";
}
function renderPayDetail() {
  const k = ($('input[name="pay"]:checked') || {}).value, box = $("#pay-detail"), c = CONFIG.payments[k], sub = money(cartTotal());
  if (!k) { box.innerHTML = '<p style="margin:0;color:#6c7169">Elige un método para ver cómo pagar.</p>'; return; }
  const voucher = '<div class="warn">Después de pagar, envíanos la <b>captura del comprobante</b> por WhatsApp para confirmar tu pedido.</div>';
  if (k === "yape" || k === "plin") {
    box.innerHTML = `<h4>Paga con ${PAY[k].label}</h4>` + (c.number ? acctRow("Número", c.number) + (c.name ? acctRow("A nombre de", c.name) : "") : '<p style="margin:0 0 6px">Te enviaremos el número por WhatsApp al confirmar tu pedido.</p>')
      + (c.qr ? `<img class="qr" src="${esc(c.qr)}" alt="QR de ${PAY[k].label}">` : "")
      + `<ol><li>Abre ${PAY[k].label} y paga <b>${sub}</b>${shippingInfo().cost === null ? " (+ envío)" : ""}.</li><li>Confirma tu pedido aquí.</li><li>Envía tu captura por WhatsApp.</li></ol>` + voucher;
  } else if (k === "transfer") {
    const acc = c.accounts || [];
    box.innerHTML = "<h4>Transferencia o depósito</h4>" + (acc.length ? acc.map(a => `<p style="margin:10px 0 0"><b>${esc(a.bank)}</b>${a.holder ? " · " + esc(a.holder) : ""}</p>` + acctRow("Cuenta", a.number) + acctRow("CCI", a.cci)).join("") : '<p style="margin:0 0 6px">Te enviaremos los datos de la cuenta por WhatsApp al confirmar tu pedido.</p>')
      + `<ol><li>Transfiere o deposita <b>${sub}</b>${shippingInfo().cost === null ? " (+ envío)" : ""}.</li><li>Confirma tu pedido aquí.</li><li>Envía tu voucher por WhatsApp.</li></ol>` + voucher;
  } else {
    box.innerHTML = "<h4>Pago con tarjeta</h4>" + (c.link
      ? `<p style="margin:0 0 10px">Paga de forma segura en la página del procesador de pagos. Tus datos de tarjeta nunca pasan por esta web.</p><a class="button button-dark" href="${esc(c.link)}" target="_blank" rel="noopener">PAGAR CON TARJETA ↗</a>${voucher}`
      : `<p style="margin:0">Te enviaremos un <b>enlace de pago seguro</b> por WhatsApp para pagar con tu tarjeta. Tus datos de tarjeta nunca pasan por esta web.</p>`);
  }
}
function orderNumber() {
  const d = new Date(), p = n => String(n).padStart(2, "0");
  return `WT-${String(d.getFullYear()).slice(2)}${p(d.getMonth() + 1)}${p(d.getDate())}-${Math.random().toString(36).slice(2, 6).toUpperCase()}`;
}
function buildMessage(o) {
  const d = o.data, lines = o.items.map(p => `• ${p.name}${p.color ? " (" + p.color + ")" : ""} | Ref. ${p.refs.join("/")} | Talla ${p.size} | Cant: ${p.qty} | ${money(p.price * p.qty)}`).join("\n");
  return `Hola WOLFTONY, quiero confirmar mi pedido ${o.number}:\n\n${lines}\n\nSubtotal: ${money(o.subtotal)}\nEnvío: ${o.shippingText}\n\n` +
    `Nombre: ${d.name}\nCelular: ${d.phone}${d.email ? "\nCorreo: " + d.email : ""}\n` +
    `Entrega: ${d.delivery === "agencia" ? "Recojo en agencia" : "Envío a domicilio"} — ${d.dep}, ${d.city}\n${d.delivery === "agencia" ? "Agencia: " : "Dirección: "}${d.addr}${d.dni ? "\nDNI: " + d.dni : ""}\n` +
    `Método de pago: ${PAY[d.pay].label}${d.notes ? "\nComentarios: " + d.notes : ""}\n\n¿Me confirman disponibilidad y los datos de pago?`;
}
function confirmOrder() {
  const d = readForm(), sh = shippingInfo();
  co.order = { number: orderNumber(), data: { ...d }, items: cart.map(x => ({ ...x })), subtotal: cartTotal(), shippingText: sh.cost === null ? "se confirma por WhatsApp" : money(sh.cost) };
  store("wolftony_last_order", co.order); saveForm();
  $("#done-name").textContent = d.name.split(" ")[0];
  $("#done-order").textContent = co.order.number;
  $("#done-text").textContent = d.pay === "card" && CONFIG.payments.card.link
    ? "Paga con tu tarjeta en el enlace seguro y luego envíanos tu pedido por WhatsApp para confirmar."
    : `Envíanos tu pedido por WhatsApp. Te confirmaremos stock, envío y los datos para pagar con ${PAY[d.pay].label}.`;
  cart = []; saveCart(); renderCart();
  goStep(4);
}
function sendWhatsApp() { if (co.order) window.open(waLink(buildMessage(co.order)), "_blank", "noopener"); }

/* ---------- eventos ---------- */
let searchTimer;
$("#search").addEventListener("input", e => { clearTimeout(searchTimer); searchTimer = setTimeout(() => setFilter({ q: e.target.value }), 120); });
$("#search-clear").addEventListener("click", () => { $("#search").value = ""; setFilter({ q: "" }); $("#search").focus(); });
$("#open-search").addEventListener("click", () => { $("#catalogo").scrollIntoView({ behavior: "smooth" }); setTimeout(() => $("#search").focus({ preventScroll: true }), 500); });
$("#open-favs").addEventListener("click", () => { if (!favs.length) { toast("Aún no tienes favoritos: toca el ♡ de un modelo"); return; } setFilter({ onlyFavs: true }, true); });
$$("[data-col]").forEach(c => c.addEventListener("click", () => setFilter({ col: c.dataset.col })));
$$("[data-brand]").forEach(c => c.addEventListener("click", () => setFilter({ brand: c.dataset.brand })));
$$("[data-type]").forEach(c => c.addEventListener("click", () => setFilter({ type: c.dataset.type })));
$("#size-filter").addEventListener("click", e => { const b = e.target.closest(".size-pill"); if (b) setFilter({ size: filters.size === b.dataset.size ? "all" : b.dataset.size }); });
$("#hero-sizes").addEventListener("click", e => { const b = e.target.closest("button"); if (b) setFilter({ size: b.dataset.size }, true); });
$("#filters-toggle").addEventListener("click", () => { const open = $("#filter-more").classList.toggle("open"); $("#filters-toggle").setAttribute("aria-expanded", open); });
$("#price-filter").addEventListener("change", e => setFilter({ price: e.target.value }));
$("#sort").addEventListener("change", e => setFilter({ sort: e.target.value }));
$("#only-photo").addEventListener("change", e => setFilter({ onlyPhoto: e.target.checked }));
$("#only-favs").addEventListener("change", e => setFilter({ onlyFavs: e.target.checked }));
$("#active-pills").addEventListener("click", e => {
  const b = e.target.closest("[data-clear]"); if (!b) return;
  const k = b.dataset.clear;
  if (k === "all") { $("#search").value = ""; setFilter({ ...DEFAULT_FILTERS }); return; }
  if (k === "q") $("#search").value = "";
  setFilter({ [k]: DEFAULT_FILTERS[k] });
});
$("#clear-filters").addEventListener("click", () => { $("#search").value = ""; setFilter({ ...DEFAULT_FILTERS }); });
$("#load-more").addEventListener("click", () => { shown += CONFIG.pageSize; const y = window.scrollY; render(false); window.scrollTo(0, y); });
$$("[data-collection]").forEach(b => b.addEventListener("click", () => setFilter({ col: b.dataset.collection }, true)));

grid.addEventListener("click", e => {
  const fav = e.target.closest("[data-fav]"); if (fav) { e.stopPropagation(); toggleFav(fav.dataset.fav); return; }
  const b = e.target.closest("[data-open]"); if (b) openProduct(b.dataset.open);
});
$("#size-options").addEventListener("click", e => pickSize(e.target.closest(".size-btn")));
$("#modal-thumbs").addEventListener("click", e => { const b = e.target.closest("[data-gal]"); if (b) { galleryIdx = Number(b.dataset.gal); renderGallery(); } });
$("#related-row").addEventListener("click", e => { const b = e.target.closest("[data-rel]"); if (b) openProduct(b.dataset.rel); });
$("#modal-fav").addEventListener("click", () => selectedProduct && toggleFav(selectedProduct.id));
$("#modal-share").addEventListener("click", () => selectedProduct && copyText(location.origin.startsWith("http") ? `${location.origin}${location.pathname}#p-${selectedProduct.id}` : `${location.href.split("#")[0]}#p-${selectedProduct.id}`, "Enlace copiado ✓"));
$("#close-modal").addEventListener("click", closeProduct);
$("#product-modal").addEventListener("click", e => { if (e.target === $("#product-modal")) closeProduct(); });
$("#modal-add").addEventListener("click", () => addToCart(false));
$("#modal-buy").addEventListener("click", () => addToCart(true));

$("#open-cart").addEventListener("click", openCart); $("#mobile-cart-bar").addEventListener("click", openCart);
$("#close-cart").addEventListener("click", closeCart); $("#overlay").addEventListener("click", closeCart);
$("#checkout").addEventListener("click", openCheckout);
$("#clear-cart").addEventListener("click", () => { cart = []; saveCart(); renderCart(); toast("Carrito vaciado"); });
$("#cart-items").addEventListener("click", e => {
  if (e.target.closest("#empty-browse")) { closeCart(); $("#catalogo").scrollIntoView({ behavior: "smooth" }); return; }
  const r = e.target.closest("[data-remove]"), q = e.target.closest("[data-qty]");
  if (r) cart.splice(Number(r.dataset.remove), 1);
  if (q) { const it = cart[Number(q.dataset.qty)]; it.qty = Math.min(10, it.qty + Number(q.dataset.d)); if (it.qty < 1) cart.splice(Number(q.dataset.qty), 1); }
  if (r || q) { saveCart(); renderCart(); }
});

$("#co-close").addEventListener("click", closeCheckout);
$("#checkout-modal").addEventListener("click", e => { if (e.target === $("#checkout-modal")) closeCheckout(); });
$("#co-back").addEventListener("click", () => { readForm(); goStep(Math.max(1, co.step - 1)); });
$("#co-next").addEventListener("click", () => {
  if (!validate(co.step)) return;
  saveForm();
  if (co.step === 3) confirmOrder(); else goStep(co.step + 1);
});
$("#checkout-modal").addEventListener("change", e => {
  if (e.target.name === "delivery") syncDelivery();
  if (e.target.name === "pay") renderPayDetail();
  if (e.target.id === "f-dep" || e.target.name === "delivery") renderSummary();
});
$("#checkout-modal").addEventListener("input", e => { if (e.target.closest(".field")) setErr(e.target, ""); if (e.target.id === "f-phone" || e.target.id === "f-dni") e.target.value = e.target.value.replace(/\D/g, ""); });
$("#checkout-modal").addEventListener("keydown", e => { if (e.key === "Enter" && e.target.tagName === "INPUT" && e.target.type !== "radio" && co.step < 4) { e.preventDefault(); $("#co-next").click(); } });
$("#checkout-modal").addEventListener("click", e => { const c = e.target.closest("[data-copy]"); if (c) copyText(c.dataset.copy); });
$("#wa-send").addEventListener("click", sendWhatsApp);
$("#copy-summary").addEventListener("click", () => co.order && copyText(buildMessage(co.order), "Resumen copiado ✓"));
$("#done-close").addEventListener("click", () => { closeCheckout(); $("#catalogo").scrollIntoView({ behavior: "smooth" }); });

document.addEventListener("keydown", e => {
  if (e.key !== "Escape") return;
  if (!$("#checkout-modal").hidden) closeCheckout(); else if (!$("#product-modal").hidden) closeProduct(); else closeCart();
});
window.addEventListener("hashchange", () => { if (location.hash.startsWith("#p-")) openProduct(location.hash.slice(3), true); });

/* ---------- inicio ---------- */
$("#year").textContent = new Date().getFullYear();
$("#stat-models").textContent = PRODUCTS.length;
$("#count-raport").textContent = `${PRODUCTS.filter(p => p.collection === "raport").length} MODELOS`;
$("#count-grass").textContent = `${PRODUCTS.filter(p => p.collection === "grass").length} MODELOS`;
const allSizes = [...new Set(PRODUCTS.flatMap(p => p.sizes))].sort((a, b) => a - b);
$("#stat-sizes").textContent = `${allSizes[0]}–${allSizes[allSizes.length - 1]}`;
$("#size-filter").innerHTML = allSizes.map(s => `<button class="size-pill" data-size="${s}" aria-label="Talla ${s}">${s}</button>`).join("");
$("#hero-sizes").innerHTML = [38, 39, 40, 41, 42, 43, 44].map(s => `<button data-size="${s}" aria-label="Ver modelos en talla ${s}">${s}</button>`).join("");
$("#wa-float").href = waLink("Hola WOLFTONY, quisiera más información.");
restoreCart(); renderCart(); updateFavCount(); render();
if (location.hash.startsWith("#p-")) openProduct(location.hash.slice(3), true);
if ("IntersectionObserver" in window) {
  const io = new IntersectionObserver(es => es.forEach(x => { if (x.isIntersecting) { x.target.classList.add("in"); io.unobserve(x.target); } }), { threshold: .12 });
  $$(".reveal").forEach(el => io.observe(el));
} else $$(".reveal").forEach(el => el.classList.add("in"));
