import { store, formatAmount, formatPrice, priceFor, whatsappLink, normalizeGamepass, orderUrl } from './store.js?v=2';

const byId = (id) => document.getElementById(id);
const adminUrl = whatsappLink(`Halo ${store.name}, saya ingin bertanya tentang top up Robux.`);
for (const link of document.querySelectorAll('.admin-link')) {
  link.href = adminUrl;
  link.target = '_blank';
  link.rel = 'noopener noreferrer';
}

const catalog = byId('package-list');
if (catalog) {
  setupCatalog(catalog);
  void startStockUpdates();
}
const checkout = byId('order-form');
if (checkout) setupCheckout(checkout);

async function startStockUpdates() {
  let onlineSource = null;
  if (!['127.0.0.1', 'localhost', '[::1]'].includes(location.hostname)) {
    try {
      const response = await fetch('./stock-source.json');
      if (response.ok && (await response.json()).online === true) onlineSource = './stock-online.json';
    } catch {
      // A static deployment can still show its bundled snapshot.
    }
  }
  await loadStock(onlineSource);
  window.setInterval(() => void loadStock(onlineSource), onlineSource ? 300_000 : 60_000);
}

async function readStockSnapshot(onlineSource) {
  if (onlineSource) {
    try {
      const response = await fetch(onlineSource, {
        cache: 'no-store',
        credentials: 'omit',
        signal: AbortSignal.timeout(7000),
      });
      if (response.ok) return await response.json();
    } catch {
      // Show the date of the last bundled snapshot if live stock is unavailable.
    }
  }
  const response = await fetch('./stock.json', { cache: 'no-store' });
  if (!response.ok) throw new Error('Stok tidak dapat dimuat');
  return response.json();
}

async function loadStock(onlineSource) {
  const status = byId('stock-status');
  try {
    const { available, transferEstimate, checkedAt } = await readStockSnapshot(onlineSource);
    const checked = Date.parse(checkedAt);
    if (!Number.isSafeInteger(available) || available < 0 || !Number.isFinite(checked) ||
        (transferEstimate !== null && (!Number.isSafeInteger(transferEstimate) ||
          transferEstimate < 0 || transferEstimate > available))) {
      throw new Error('Data stok tidak valid');
    }
    const timestamp = new Intl.DateTimeFormat('id-ID', {
      dateStyle: 'medium',
      timeStyle: 'short',
      timeZone: 'Asia/Jakarta',
    }).format(checked);
    const old = Date.now() - checked > 60 * 60 * 1000;
    const label = old ? 'Data terakhir' : 'Dicek';
    status.textContent = `${label} ${timestamp} WIB`;
    byId('stock-available').textContent = `${formatAmount(available)} Robux`;
    byId('stock-transfer').textContent = transferEstimate === null
      ? 'Cek ke admin'
      : `${formatAmount(transferEstimate)} Robux`;
    byId('stock-values').hidden = false;
    byId('stock-note').hidden = false;
  } catch {
    status.textContent = 'Stok belum tersedia. Konfirmasi ke admin lewat WhatsApp.';
    byId('stock-values').hidden = true;
    byId('stock-note').hidden = true;
  }
}

function setupCatalog(container) {
  byId('discord-link').href = store.discord;
  document.querySelector('[data-username-rate]').textContent = formatPrice(store.methods.username.per100);
  const packages = [...store.packages, { amount: null, name: 'Nominal pilihanmu' }];
  const cards = packages.map(({ amount, name }, index) => {
    const isCustom = amount === null;
    const price = priceFor(isCustom ? store.custom.min : amount, 'username');
    const card = document.createElement('article');
    const featured = amount === 500;
    card.className = featured ? 'product-card featured' : 'product-card';
    card.innerHTML = `
      <div class="card-top"><span></span>${featured ? '<span class="featured-tag">Paket favorit</span>' : ''}</div>
      <div class="product-visual" aria-hidden="true">
        ${index > 0 && !isCustom ? '<img class="coin-back" src="assets/robuks.png" alt="" width="64" height="71">' : ''}
        <img src="assets/robuks.png" alt="" width="81" height="90">
        <span>${isCustom ? '+' : '✦'}</span>
      </div>
      <h3></h3>
      <dl class="product-price"><dt></dt><dd></dd></dl>
      <a class="button ${featured ? 'primary' : 'secondary'}">Pilih Paket</a>`;
    const title = isCustom ? 'Custom Robux' : `${formatAmount(amount)} Robux`;
    card.querySelector('.card-top span').textContent = isCustom ? 'NOMINAL FLEKSIBEL' : name.toUpperCase();
    card.querySelector('h3').textContent = title;
    card.querySelector('dt').textContent = isCustom ? 'Mulai dari' : 'Harga Via Username';
    card.querySelector('dd').textContent = formatPrice(price);
    const link = card.querySelector('a');
    link.href = `checkout.html?paket=${isCustom ? 'custom' : amount}`;
    link.setAttribute('aria-label', `Pilih ${title}`);
    container.append(card);
    return { card, group: isCustom || price >= 100000 ? 'large' : 'small' };
  });

  function selectFilter(filter) {
    let count = 0;
    for (const { card, group } of cards) {
      card.hidden = filter !== 'all' && filter !== group;
      if (!card.hidden) count++;
    }
    for (const button of document.querySelectorAll('.filter')) {
      const active = button.dataset.filter === filter;
      button.classList.toggle('is-active', active);
      button.setAttribute('aria-pressed', String(active));
    }
    byId('package-count').textContent = `${count} paket ditampilkan`;
  }
  for (const button of document.querySelectorAll('.filter')) {
    button.addEventListener('click', () => selectFilter(button.dataset.filter));
  }
  selectFilter('all');
}

function showError(input, errorId, message = '') {
  const error = byId(errorId);
  error.textContent = message;
  error.hidden = !message;
  if (message) input.setAttribute('aria-invalid', 'true');
  else input.removeAttribute('aria-invalid');
}

function setupCheckout(form) {
  const selected = new URLSearchParams(window.location.search).get('paket');
  const custom = selected === 'custom';
  const pack = store.packages.find(({ amount }) => String(amount) === selected);
  if (!pack && !custom) {
    byId('missing-package').hidden = false;
    return;
  }

  const quantity = byId('custom-amount');
  const username = byId('username');
  const gamepass = byId('gamepass-input');
  const getAmount = () => custom ? quantity.valueAsNumber : pack.amount;
  const getMethod = () => form.elements.method.value;
  if (custom) {
    const { min, max, step } = store.custom;
    quantity.min = String(min);
    quantity.max = String(max);
    quantity.step = String(step);
    quantity.value = String(min);
    quantity.disabled = false;
    quantity.required = true;
    byId('custom-field').hidden = false;
    byId('custom-hint').textContent = `Kelipatan ${formatAmount(step)}, dari ${formatAmount(min)} sampai ${formatAmount(max)} Robux.`;
  }
  byId('summary-package').textContent = custom ? 'Paket custom' : pack.name;

  function updateSummary() {
    const method = getMethod();
    const settings = store.methods[method];
    const amount = getAmount();
    const valid = !custom || quantity.validity.valid;
    gamepass.disabled = method !== 'gamepass';
    byId('gamepass-field').hidden = gamepass.disabled;
    if (gamepass.disabled) showError(gamepass, 'gamepass-error');
    byId('method-hint').textContent = settings.hint;
    byId('selected-amount').textContent = valid ? `${formatAmount(amount)} Robux` : 'Paket custom';
    byId('selected-rate').textContent = `${formatPrice(settings.per100)} / 100 Robux`;
    byId('selected-method').textContent = settings.name;
    byId('selected-price').textContent = valid ? formatPrice(priceFor(amount, method)) : '—';
  }

  form.addEventListener('change', updateSummary);
  quantity.addEventListener('input', updateSummary);
  username.addEventListener('input', () => showError(username, 'username-error'));
  gamepass.addEventListener('input', () => showError(gamepass, 'gamepass-error'));

  form.addEventListener('submit', (event) => {
    event.preventDefault();
    const cleanUsername = username.value.trim();
    if (cleanUsername.length > 20 || !/^[a-z0-9]+(?:_[a-z0-9]+)?$/i.test(cleanUsername)) {
      showError(username, 'username-error', 'Masukkan username Roblox yang benar, tanpa spasi atau @.');
      username.focus();
      return;
    }
    const method = getMethod();
    const passId = method === 'gamepass' ? normalizeGamepass(gamepass.value.trim()) : '';
    if (passId === null) {
      showError(gamepass, 'gamepass-error', 'Masukkan ID angka atau link Gamepass dari roblox.com.');
      gamepass.focus();
      return;
    }
    window.location.assign(orderUrl({
      amount: getAmount(),
      method,
      username: cleanUsername,
      gamepass: passId,
      custom,
      notes: byId('notes').value.trim(),
    }));
  });
  updateSummary();
  form.hidden = false;
}

