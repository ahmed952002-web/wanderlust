// Overview: Calculates and displays long weekend periods for the
// selected country and year using the Nager.Date API. Each card
// indicates the day count, whether a bridge day is required and
// allows the user to save the long weekend to their plans. Shows
// an empty state when the selection is incomplete or there are no
// long weekends.
import { BaseView } from './baseView.js';
import { setLoading, toast, emptyState, formatDate } from '../core/utils.js';

export class LongWeekendsView extends BaseView {
  constructor(deps) {
    super(deps);
    this.content = document.getElementById('lw-content');
  }

  mount() {
    // Subscribe to selection changes and re‑render the view when
    // active. Uses BaseView's `_mounted` flag to avoid duplicate
    // subscriptions.
    if (this._mounted) return;
    super.mount();
    this.state.onChange(() => {
      if (document.getElementById('long-weekends-view')?.classList.contains('active')) this.render();
    });
  }

  async render() {
    // Render the list of long weekends. If the selection lacks a country
    // or year, show an empty state. Otherwise call the API to get long
    // weekend data and build cards for each entry. Attach save
    // handlers to the heart buttons. Display an empty state or error
    // toast as appropriate.
    const sel = this.state.getSelection();
    if (!this.content) return;

    if (!sel.countryCode || !sel.year) {
      this.content.innerHTML = emptyState('Pick a destination first', 'Go to Dashboard and select a country and year.');
      return;
    }

    try {
      setLoading(true, 'Finding long weekends...');
      const data = await this.api.getLongWeekends(sel.year, sel.countryCode);
      const list = Array.isArray(data) ? data : [];
      if (!list.length) {
        this.content.innerHTML = emptyState('No long weekends found', 'Try a different year.');
        return;
      }
      this.content.innerHTML = list.map((lw, i) => this._card(lw, i + 1, sel)).join('');
      this.content.querySelectorAll('[data-save-lw]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const payload = JSON.parse(btn.getAttribute('data-save-lw'));
          this._save(payload);
        });
      });
    } catch (e) {
      console.error(e);
      toast('Failed to load long weekends', 'error');
      this.content.innerHTML = emptyState('Could not load long weekends', 'Please try again later.');
    } finally {
      setLoading(false);
    }
  }

  _card(lw, idx, sel) {
    // Create an HTML representation of a single long weekend. Includes
    // the day count, date range and a badge indicating whether a
    // bridge day is required. Prepares a plan payload for saving and
    // toggles the heart icon based on the saved state.
    const start = lw.startDate;
    const end = lw.endDate;
    const id = `longWeekend_${sel.countryCode}_${start}_${end}`;
    const saved = this.plans.exists(id);

    const plan = {
      id,
      type: 'longWeekend',
      title: `Long Weekend #${idx}`,
      dateStart: start,
      dateEnd: end,
      countryCode: sel.countryCode,
      city: sel.city,
      meta: {
        dayCount: lw.dayCount,
        needBridgeDay: lw.needBridgeDay,
        startLabel: formatDate(start),
        endLabel: formatDate(end),
      },
    };

    const badgeClass = lw.needBridgeDay ? 'warning' : 'success';
    const infoText = lw.needBridgeDay ? 'Requires taking a bridge day off' : 'No extra days off needed!';

    return `
      <div class="lw-card">
        <div class="lw-card-header">
          <span class="lw-badge"><i class="fa-solid fa-calendar-days"></i> ${lw.dayCount} Days</span>
          <button class="holiday-action-btn" title="Save" data-save-lw='${JSON.stringify(plan)}'>
            <i class="${saved ? 'fa-solid' : 'fa-regular'} fa-heart"></i>
          </button>
        </div>
        <h3>Long Weekend #${idx}</h3>
        <div class="lw-dates"><i class="fa-regular fa-calendar"></i> ${formatDate(start)} - ${formatDate(end)}</div>
        <div class="lw-info-box ${badgeClass}"><i class="fa-solid ${lw.needBridgeDay ? 'fa-info-circle' : 'fa-check-circle'}"></i> ${infoText}</div>
      </div>
    `;
  }

  _save(plan) {
    // Save a long weekend plan to storage. Inform the user if the
    // item was newly added or already existed and re‑render to update
    // the UI.
    const res = this.plans.save(plan);
    if (res.status === 'exists') {
      toast('Already saved', 'info');
      return;
    }
    toast('Saved to My Plans', 'success');
    this.render();
  }
}

