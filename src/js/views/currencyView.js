// Overview: Implements a currency converter using the ExchangeRate API.
// Populates currency dropdowns with available codes, allows swapping
// the base and target currencies, performs conversions for a user
// entered amount and displays popular conversions. Also listens to
// state changes to automatically select the destination currency.
import { BaseView } from './baseView.js';
import { $, setLoading, toast, formatNumber } from '../core/utils.js';

export class CurrencyView extends BaseView {
  constructor(deps) {
    super(deps);
    this.amountEl = $('#currency-amount');
    this.fromEl = $('#currency-from');
    this.toEl = $('#currency-to');
    this.resultEl = document.getElementById('currency-result');
    this.popularEl = document.getElementById('popular-currencies');
  }

  mount() {
    // Attach click handlers to the convert and swap buttons and
    // subscribe to state changes so the target currency defaults to
    // the selected country's currency code. Respect BaseView's
    // `_mounted` flag to run once.
    if (this._mounted) return;
    super.mount();
    document.getElementById('convert-btn')?.addEventListener('click', () => this._convert());
    document.getElementById('swap-currencies-btn')?.addEventListener('click', () => this._swap());
    this.state.onChange((sel) => {
      // Auto-select destination currency if known
      if (sel.currencyCode && this.toEl) this.toEl.value = sel.currencyCode;
    });
  }

  async render() {
    // Populate the currency dropdowns with codes returned from the API
    // (based on the selected base currency), update the popular
    // conversion cards and perform an initial conversion. Uses the
    // loading overlay for network requests and handles errors via
    // toast notifications.
    // Ensure dropdowns are populated with all currencies from API (based on USD as default)
    try {
      setLoading(true, 'Loading exchange rates...');
      const base = String(this.fromEl?.value || 'USD').toUpperCase();
      const data = await this.api.getRates(base);
      const rates = data?.conversion_rates || {};
      const codes = Object.keys(rates).sort();

      this._fillSelect(this.fromEl, codes, base);
      this._fillSelect(this.toEl, codes, String(this.toEl?.value || 'EGP').toUpperCase());

      this._renderPopular(rates);
      await this._convert();
    } catch (e) {
      console.error(e);
      toast('Failed to load currency rates', 'error');
    } finally {
      setLoading(false);
    }
  }

  _fillSelect(select, codes, selected) {
    // Fill a `<select>` element with option tags for each currency code
    // and select the currently chosen value if it exists in the list.
    if (!select) return;
    const current = String(selected || select.value || '').toUpperCase();
    select.innerHTML = codes.map((c) => `<option value="${c}">${c}</option>`).join('');
    if (codes.includes(current)) select.value = current;
  }

  async _convert() {
    // Perform the currency conversion using the API's pair endpoint.
    // Reads the amount, base and target from the DOM, updates the
    // result display with formatted values and shows the current rate
    // and last updated time. Handles errors via a toast.
    if (!this.amountEl || !this.fromEl || !this.toEl || !this.resultEl) return;
    const amount = Number(this.amountEl.value || 0);
    const base = String(this.fromEl.value || 'USD').toUpperCase();
    const target = String(this.toEl.value || 'USD').toUpperCase();

    try {
      setLoading(true, 'Converting...');
      const data = await this.api.convertPair({ base, target, amount });
      const rate = data?.conversion_rate;
      const result = data?.conversion_result;

      const fromText = `${amount.toFixed(2)}`;
      const toText = `${Number(result || 0).toFixed(2)}`;

      this.resultEl.innerHTML = `
        <div class="conversion-display">
          <div class="conversion-from">
            <span class="amount">${formatNumber(fromText)}</span>
            <span class="currency-code">${base}</span>
          </div>
          <div class="conversion-equals"><i class="fa-solid fa-equals"></i></div>
          <div class="conversion-to">
            <span class="amount">${formatNumber(toText)}</span>
            <span class="currency-code">${target}</span>
          </div>
        </div>
        <div class="exchange-rate-info">
          <p>1 ${base} = ${Number(rate || 0).toFixed(4)} ${target}</p>
          <small>Last updated: ${data?.time_last_update_utc || '—'}</small>
        </div>
      `;
    } catch (e) {
      console.error(e);
      toast('Conversion failed', 'error');
    } finally {
      setLoading(false);
    }
  }

  _swap() {
    // Swap the values of the base and target currency selectors and
    // immediately trigger a re‑render to refresh rates and the
    // conversion display.
    if (!this.fromEl || !this.toEl) return;
    const tmp = this.fromEl.value;
    this.fromEl.value = this.toEl.value;
    this.toEl.value = tmp;
    this.render();
  }

  _renderPopular(rates) {
    // Render a set of “popular currency” cards using a predefined list
    // of common currency codes. Each card shows the code, flag and
    // conversion rate relative to the base currency. Clicking a card
    // sets it as the new target currency and triggers a conversion.
    if (!this.popularEl) return;
    const picks = ['EUR', 'GBP', 'EGP', 'AED', 'SAR', 'JPY', 'CAD', 'INR'];
    const cards = picks
      .filter((c) => rates[c] != null)
      .map((c) => {
        const flag = c === 'EUR' ? 'eu' : (c === 'GBP' ? 'gb' : c.slice(0, 2).toLowerCase());
        return `
          <div class="popular-currency-card" data-code="${c}">
            <img src="https://flagcdn.com/w40/${flag}.png" alt="${c}" class="flag">
            <div class="info"><div class="code">${c}</div><div class="name">&nbsp;</div></div>
            <div class="rate">${Number(rates[c]).toFixed(4)}</div>
          </div>
        `;
      })
      .join('');
    this.popularEl.innerHTML = cards;

    this.popularEl.querySelectorAll('[data-code]').forEach((el) => {
      el.addEventListener('click', () => {
        if (!this.toEl) return;
        this.toEl.value = el.getAttribute('data-code');
        this._convert();
      });
    });
  }
}
