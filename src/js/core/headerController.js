// Overview: Controls the behaviour of the top header section including
// displaying the selected destination, saved plans count, and live clocks.
// It listens to changes from `AppState` and `PlansStorage` and updates
// DOM elements accordingly. When the selected timezone changes it
// restarts the destination clock. It also renders the device's local
// date/time for convenience.
//
// Why: By encapsulating header‑specific logic in its own class, the rest
// of the application can remain focused on business logic and views.
import { $, escapeHtml } from './utils.js';

export class HeaderController {
  constructor({ state, plans }) {
    this.state = state;
    this.plans = plans;

    this._clockTimer = null;
    this._clockTimeZone = null;

    this._unsubscribeState = null;
    this._unsubscribePlans = null;
  }

  mount() {
    // Mount the header controller by binding listeners to plans and state.
    // When plans change, update the badge showing the count of saved items.
    // When selection changes, update the chip showing the current country,
    // city and year, as well as the destination clock. Also start the
    // live display of the user's local date/time.
    // plans badge in sidebar
    const renderPlansCount = () => {
      const count = this.plans.count();
      const badge = $('#plans-count');
      if (badge) {
        badge.textContent = String(count);
        badge.classList.toggle('hidden', count === 0);
      }
    };
    this._unsubscribePlans = this.plans.onChange(renderPlansCount);
    renderPlansCount();

    // selection chip + destination clock
    const renderSelection = () => {
      const sel = this.state.getSelection();

      const chip = $('#top-selection-chip');
      const flag = $('#top-selection-flag');
      const text = $('#top-selection-text');
      const year = $('#top-selection-year');

      const has = Boolean(sel.countryCode);

      if (chip) chip.classList.toggle('hidden', !has);

      if (has) {
        if (flag) {
          flag.src = sel.flagPng || `https://flagcdn.com/w40/${String(sel.countryCode).toLowerCase()}.png`;
          flag.alt = sel.countryName || sel.countryCode;
        }
        if (text) {
          const parts = [sel.countryName || sel.countryCode, sel.city].filter(Boolean);
          text.textContent = parts.join(' • ');
        }
        if (year) year.textContent = String(sel.year || '');
      }

      // Destination clock
      const tzLabelEl = $('#top-destination-tz');
      const timeEl = $('#top-destination-time');

      const tzName = sel.tzName || '';
      const offsetSeconds = Number.isFinite(sel.utcOffsetSeconds) ? sel.utcOffsetSeconds : null;

      if (tzLabelEl) {
        tzLabelEl.textContent = offsetSeconds != null ? this._formatUtcOffset(offsetSeconds) : (sel.timezones?.[0] || '');
      }

      // Restart clock if timezone changed
      const nextTz = tzName || null;
      if (this._clockTimeZone !== nextTz) {
        this._stopClock();
        this._clockTimeZone = nextTz;
        this._startClock(nextTz, timeEl);
      }
    };

    this._unsubscribeState = this.state.onChange(renderSelection);
    renderSelection();

    // Global current date/time (device local) for the small label (optional)
    this._startNowLabel();
  }

  destroy() {
    // Tear down the header controller by clearing timers and
    // unsubscribing from both state and plans events.
    this._stopClock();
    if (this._unsubscribeState) this._unsubscribeState();
    if (this._unsubscribePlans) this._unsubscribePlans();
  }

  _startClock(timeZoneOrNull, timeEl) {
    // Start a ticking clock that updates every second. If a timezone
    // name is provided it will be used with Intl.DateTimeFormat to
    // render the correct local time; otherwise the device timezone is used.
    const tick = () => {
      const el = timeEl || $('#top-destination-time');
      if (!el) return;
      try {
        const fmt = new Intl.DateTimeFormat(undefined, {
          hour: '2-digit',
          minute: '2-digit',
          second: '2-digit',
          hour12: true,
          timeZone: timeZoneOrNull || undefined,
        });
        el.textContent = fmt.format(new Date());
      } catch {
        el.textContent = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
      }
    };
    tick();
    this._clockTimer = window.setInterval(tick, 1000);
  }

  _stopClock() {
    // Clear any active destination clock interval.
    if (this._clockTimer) {
      clearInterval(this._clockTimer);
      this._clockTimer = null;
    }
  }

  _startNowLabel() {
    // Start an interval that updates the small label showing the user's
    // current local date and time every minute. Uses Intl for locale aware
    // formatting with weekday, month, day and time components.
    const el = $('#current-datetime');
    if (!el) return;
    const tick = () => {
      const d = new Date();
      try {
        const fmt = new Intl.DateTimeFormat(undefined, {
          weekday: 'short',
          month: 'short',
          day: '2-digit',
          hour: '2-digit',
          minute: '2-digit',
          hour12: true,
        });
        el.textContent = fmt.format(d);
      } catch {
        el.textContent = d.toLocaleString();
      }
    };
    tick();
    window.setInterval(tick, 60000);
  }

  _formatUtcOffset(offsetSeconds) {
    // Convert a numeric timezone offset in seconds into a human readable
    // string like 'UTC+02:00' or 'UTC-05:30'. Handles negative offsets.
    const sign = offsetSeconds >= 0 ? '+' : '-';
    const abs = Math.abs(offsetSeconds);
    const h = Math.floor(abs / 3600);
    const m = Math.floor((abs % 3600) / 60);
    const hh = String(h).padStart(2, '0');
    const mm = String(m).padStart(2, '0');
    return `UTC${sign}${hh}:${mm}`;
  }
}
