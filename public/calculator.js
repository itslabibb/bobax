import { store, formatAmount, formatPrice, priceFor } from './store.js?v=5';

const presets = { budget: [25000, 50000, 100000, 150000], amount: [100, 500, 1000, 2000] };

export function validAmount(value) {
  const { min, max, step } = store.custom;
  return Number.isInteger(value) && value >= min && value <= max && (value - min) % step === 0;
}

export function quote(value, mode, method) {
  const { min, max, step } = store.custom;
  const amount = mode === 'amount' ? value : Math.min(max, Math.floor(value / priceFor(step, method)) * step);
  return {
    amount: validAmount(amount) ? amount : 0,
    total: validAmount(amount) ? priceFor(amount, method) : 0,
    minimum: priceFor(min, method),
  };
}

export function checkoutUrl(amount, method) {
  const fixed = store.packages.some(pack => pack.amount === amount);
  const params = new URLSearchParams({ paket: fixed ? amount : 'custom', metode: method });
  if (!fixed && validAmount(amount)) params.set('jumlah', amount);
  return 'checkout.html?' + params;
}

export function setupCalculator(form) {
  const input = form.querySelector('#calc-value');
  const modeButtons = form.querySelectorAll('[data-mode]');
  const shortcuts = form.querySelectorAll('.presets button');
  const submit = form.querySelector('[type=submit]');
  const error = form.querySelector('#calc-error');
  const offers = Array.from(form.querySelectorAll('.offer'), label => ({
    radio: label.querySelector('input'),
    amount: label.querySelector('[data-amount]'),
    cost: label.querySelector('[data-price]'),
  }));
  const values = { budget: 100000, amount: 500 };
  let mode = 'budget';
  let selected;
  let stock = null;

  function render() {
    const budget = mode === 'budget';
    const value = values[mode];
    const { min, max, step } = store.custom;
    form.querySelector('#calc-label').textContent = budget ? 'Budget kamu' : 'Jumlah Robux';
    form.querySelector('#calc-unit').textContent = budget ? 'Rp' : 'R$';
    const formatted = value ? formatAmount(value) : '';
    if (input.value !== formatted) input.value = formatted;
    modeButtons.forEach(button => button.setAttribute('aria-pressed', button.dataset.mode === mode));
    shortcuts.forEach((button, index) => {
      const preset = presets[mode][index];
      button.textContent = budget ? preset / 1000 + 'rb' : formatAmount(preset);
      button.setAttribute('aria-pressed', value === preset);
    });

    const results = offers.map(({ radio, amount, cost }) => {
      const result = quote(value, mode, radio.value);
      radio.disabled = !result.amount;
      amount.textContent = result.amount ? formatAmount(result.amount) : '—';
      cost.textContent = result.amount ? formatPrice(result.total) : budget ? 'Min. ' + formatPrice(result.minimum) : '—';
      return { ...result, method: radio.value };
    });
    if (!offers.some(({radio}) => radio.checked && !radio.disabled)) {
      const available = offers.find(({radio}) => !radio.disabled);
      if (available) available.radio.checked = true;
    }
    selected = results.find(result => result.method === form.elements.delivery.value);
    const invalid = !selected?.amount;
    submit.disabled = invalid;
    input.setAttribute('aria-invalid', invalid);
    error.hidden = !invalid;
    error.textContent = invalid ? (budget
      ? 'Budget minimal ' + formatPrice(Math.min(...results.map(result => result.minimum))) + '.'
      : 'Masukkan ' + formatAmount(min) + '–' + formatAmount(max) + ' Robux dalam kelipatan ' + formatAmount(step) + '.') : '';
    const hint = form.querySelector('#calc-hint');
    hint.textContent = invalid ? 'Harga dihitung per 100 Robux.' : store.methods[selected.method].hint;
    if (!invalid && budget && value >= priceFor(max + step, selected.method)) {
      hint.textContent = 'Maksimal ' + formatAmount(max) + ' Robux per pesanan.';
    }
    const limit = selected?.method === 'username' ? stock?.transferEstimate ?? stock?.available : stock?.available;
    if (!invalid && selected.amount > limit) {
      hint.textContent = 'Jumlah melebihi estimasi stok terakhir. Konfirmasi ke admin sebelum bayar.';
    }
    form.querySelector('#calc-result').textContent = invalid ? '' : results.filter(r => r.amount)
      .map(r => store.methods[r.method].name + ' ' + formatAmount(r.amount) + ' Robux, ' + formatPrice(r.total)).join('. ');
  }

  input.addEventListener('input', () => {
    const digits = text => text.replace(/[^0-9]/g, '');
    const trailing = digits(input.value.slice(input.selectionStart)).length;
    values[mode] = Math.min(999999999, Number(digits(input.value)));
    render();
    let pos = input.value.length;
    let left = trailing;
    while (pos > 0 && left > 0) {
      if (input.value[--pos] !== '.') left--;
    }
    input.setSelectionRange(pos, pos);
  });
  modeButtons.forEach(button => button.addEventListener('click', () => {
    mode = button.dataset.mode;
    render();
  }));
  shortcuts.forEach((button, index) => button.addEventListener('click', () => {
    values[mode] = presets[mode][index];
    render();
  }));
  form.addEventListener('change', render);
  form.addEventListener('submit', event => {
    event.preventDefault();
    if (selected?.amount) location.assign(checkoutUrl(selected.amount, selected.method));
  });
  render();
  return snapshot => {
    stock = snapshot;
    render();
  };
}
