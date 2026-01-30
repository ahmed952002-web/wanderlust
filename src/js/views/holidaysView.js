// Overview: Displays a list of public holidays for the currently selected
// country and year. It reacts to changes in the global state by
// re‑rendering when the view is active. Each holiday card allows the
// user to save it to their personal plans. When there are no holidays
// or no selection the view shows an empty state.
import { BaseView } from './baseView.js';
import { $, setLoading, toast, emptyState, formatDate } from '../core/utils.js';

export class HolidaysView extends BaseView {
  constructor(deps) {
    super(deps);
    this.content = document.getElementById('holidays-content');
    this.selectionEl = document.getElementById('holidays-selection');
  }

  mount() {
    // Subscribe to state changes and trigger a render whenever the
    // holidays view is currently active. Guard against mounting more
    // than once by checking `_mounted` in the base class.
    if (this._mounted) return;
    super.mount();
    this.state.onChange(() => {
      // If this view is active, re-render
      if (document.getElementById('holidays-view')?.classList.contains('active')) this.render();
    });
  }

  async render() {
    // Render the holidays list. If the selection is incomplete, show
    // an empty state prompting the user to select a destination. Otherwise
    // fetch holidays from the API, build cards for each result and attach
    // click handlers on the save buttons. Handles errors via toasts and
    // shows an empty state when no holidays are found.
    const sel = this.state.getSelection();
    if (!this.content) return;

    if (!sel.countryCode || !sel.year) {
      this.content.innerHTML = emptyState('Pick a destination first', 'Go to Dashboard and select a country, city, and year.');
      return;
    }

    this._renderSelectionBadge(sel);

    try {
      setLoading(true, 'Loading holidays...');
      const holidays = await this.api.getPublicHolidays(sel.year, sel.countryCode);
      const list = Array.isArray(holidays) ? holidays : [];

      if (!list.length) {
        this.content.innerHTML = emptyState('No holidays found', 'Try a different year or country.');
        return;
      }

      this.content.innerHTML = list
        .map((h) => this._holidayCard(h, sel))
        .join('');

      // Bind save buttons
      this.content.querySelectorAll('[data-save-holiday]')
        .forEach((btn) => {
          btn.addEventListener('click', () => {
            const payload = JSON.parse(btn.getAttribute('data-save-holiday'));
            this._saveHoliday(payload);
          });
        });
    } catch (e) {
      console.error(e);
      toast('Failed to load holidays', 'error');
      this.content.innerHTML = emptyState('Could not load holidays', 'Please try again later.');
    } finally {
      setLoading(false);
    }
  }

  _renderSelectionBadge(sel) {
    // Render a small badge showing the currently selected country and year
    // at the top of the holidays view.
    if (!this.selectionEl) return;
    this.selectionEl.innerHTML = `
      <div class="current-selection-badge">
        <img src="https://flagcdn.com/w40/${sel.countryCode.toLowerCase()}.png" alt="${sel.countryName}" class="selection-flag">
        <span>${sel.countryName || sel.countryCode}</span>
        <span class="selection-year">${sel.year}</span>
      </div>
    `;
  }

  _holidayCard(h, sel) {
    // Build an HTML string representing a single holiday card. Includes
    // the date, name, holiday type and a save button. Prepares the
    // payload for plans storage and toggles the heart icon based on
    // whether the holiday has already been saved.
    const date = h.date;
    const d = new Date(date);
    const day = Number.isFinite(d.getTime()) ? String(d.getDate()) : '';
    const month = Number.isFinite(d.getTime()) ? d.toLocaleDateString(undefined, { month: 'short' }) : '';
    const weekday = Number.isFinite(d.getTime()) ? d.toLocaleDateString(undefined, { weekday: 'long' }) : '';
    const type = Array.isArray(h.types) && h.types.length ? h.types[0] : 'Public';

    const id = `holiday_${sel.countryCode}_${date}`;
    const saved = this.plans.exists(id);
    const plan = {
      id,
      type: 'holiday',
      title: h.name || h.localName || 'Holiday',
      dateStart: date,
      dateEnd: date,
      countryCode: sel.countryCode,
      city: sel.city,
      meta: {
        localName: h.localName,
        types: h.types,
        fixed: h.fixed,
        global: h.global,
        formattedDate: formatDate(date),
      },
    };

    return `
      <div class="holiday-card">
        <div class="holiday-card-header">
          <div class="holiday-date-box"><span class="day">${day}</span><span class="month">${month}</span></div>
          <button class="holiday-action-btn" title="Save" data-save-holiday='${JSON.stringify(plan)}'>
            <i class="${saved ? 'fa-solid' : 'fa-regular'} fa-heart"></i>
          </button>
        </div>
        <h3>${h.name || h.localName || 'Holiday'}</h3>
        <p class="holiday-name">${h.localName || ''}</p>
        <div class="holiday-card-footer">
          <span class="holiday-day-badge"><i class="fa-regular fa-calendar"></i> ${weekday}</span>
          <span class="holiday-type-badge">${type}</span>
        </div>
      </div>
    `;
  }

  _saveHoliday(plan) {
    // Persist the holiday into plans storage. Displays a toast
    // indicating whether it was newly saved or already exists and
    // forces a re‑render to update the heart icons.
    const res = this.plans.save(plan);
    if (res.status === 'exists') {
      toast('Already saved', 'info');
      return;
    }
    toast('Saved to My Plans', 'success');
    this.render();
  }
}