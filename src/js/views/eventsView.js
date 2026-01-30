// Overview: Fetches and displays live events from the Ticketmaster API
// for the current city and country selection. Each event card shows
// images, date/time, venue and a category tag. Users can save events
// to their plans or purchase tickets via external links. The view
// re‑renders when the active selection changes.
import { BaseView } from './baseView.js';
import { setLoading, toast, emptyState, escapeHtml, formatDate } from '../core/utils.js';

export class EventsView extends BaseView {
  constructor(deps) {
    super(deps);
    this.content = document.getElementById('events-content');
    this.selectionEl = document.querySelector('#events-view .view-header-selection');
  }

  mount() {
    // Subscribe to selection changes and trigger a render only if the
    // events view is currently visible. Ensures `_mounted` logic of
    // the base class is respected.
    if (this._mounted) return;
    super.mount();
    this.state.onChange(() => {
      if (document.getElementById('events-view')?.classList.contains('active')) this.render();
    });
  }

  async render() {
    // Render the events view. If the selection lacks a country or city
    // show an empty state. Otherwise call the events API, build a card
    // for each returned event and attach save handlers. Handles API
    // errors with a toast and displays an empty state when no events
    // are found.
    const sel = this.state.getSelection();
    if (!this.content) return;
    if (!sel.countryCode || !sel.city) {
      this.content.innerHTML = emptyState('Pick a destination first', 'Go to Dashboard and select a country and city.');
      return;
    }

    this._renderSelection(sel);

    try {
      setLoading(true, 'Loading events...');
      const data = await this.api.getEvents({ city: sel.city, countryCode: sel.countryCode, size: 20 });
      const events = data?._embedded?.events || [];
      if (!events.length) {
        this.content.innerHTML = emptyState('No events found', 'Try another city or country.');
        return;
      }

      this.content.innerHTML = events.map((ev) => this._card(ev, sel)).join('');

      this.content.querySelectorAll('[data-save-event]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const plan = JSON.parse(btn.getAttribute('data-save-event'));
          this._save(plan);
        });
      });
    } catch (e) {
      console.error(e);
      toast('Failed to load events', 'error');
      this.content.innerHTML = emptyState('Could not load events', 'Please try again later.');
    } finally {
      setLoading(false);
    }
  }

  _renderSelection(sel) {
    // Display a badge showing the selected country flag and city at
    // the top of the view.
    if (!this.selectionEl) return;
    this.selectionEl.innerHTML = `
      <div class="current-selection-badge">
        <img src="https://flagcdn.com/w40/${sel.countryCode.toLowerCase()}.png" alt="${escapeHtml(sel.countryName || sel.countryCode)}" class="selection-flag">
        <span>${escapeHtml(sel.countryName || sel.countryCode)}</span>
        <span class="selection-city">• ${escapeHtml(sel.city)}</span>
      </div>
    `;
  }

  _card(ev, sel) {
    // Create an HTML card for an individual event. Extracts useful
    // properties from the Ticketmaster event object (image, date,
    // time, venue, segment/category, price, purchase URL) and prepares
    // a plan payload for saving. Determines whether the event is
    // already saved to toggle the heart icon.
    const id = ev?.id ? `event_${ev.id}` : `event_${Math.random().toString(16).slice(2)}`;
    const saved = this.plans.exists(id);
    const img = Array.isArray(ev.images) && ev.images[0]?.url ? ev.images[0].url : '';
    const name = ev.name || 'Event';
    const date = ev?.dates?.start?.localDate || '';
    const time = ev?.dates?.start?.localTime || '';
    const venue = ev?._embedded?.venues?.[0]?.name || '';
    const segment = ev?.classifications?.[0]?.segment?.name || '';
    const url = ev?.url || '';
    const price = ev?.priceRanges?.[0];
    const priceText = price ? `${price.min} - ${price.max} ${price.currency}` : 'Pricing not available';

    const plan = {
      id,
      type: 'event',
      title: name,
      dateStart: date,
      dateEnd: date,
      countryCode: sel.countryCode,
      city: sel.city,
      meta: {
        time,
        venue,
        segment,
        url,
        priceText,
        image: img,
        formattedDate: date ? formatDate(date) : '',
      },
    };

    const displayDate = date ? formatDate(date) : '';
    const displayTime = time ? time.slice(0,5) : '';

    return `
      <div class="event-card">
        <div class="event-card-image">
          <img src="${escapeHtml(img)}" alt="${escapeHtml(name)}">
          ${segment ? `<span class="event-card-category">${escapeHtml(segment)}</span>` : ''}
          <button class="event-card-save" title="Save" data-save-event='${JSON.stringify(plan)}'>
            <i class="${saved ? 'fa-solid' : 'fa-regular'} fa-heart"></i>
          </button>
        </div>
        <div class="event-card-body">
          <h3>${escapeHtml(name)}</h3>
          <div class="event-card-info">
            <div><i class="fa-regular fa-calendar"></i>${escapeHtml(displayDate)}${displayTime ? ` at ${escapeHtml(displayTime)}` : ''}</div>
            <div><i class="fa-solid fa-location-dot"></i>${escapeHtml(venue)}${sel.city ? `, ${escapeHtml(sel.city)}` : ''}</div>
          </div>
          <div class="event-card-footer">
            <button class="btn-event" data-save-event='${JSON.stringify(plan)}'><i class="fa-regular fa-heart"></i> Save</button>
            ${url ? `<a href="${escapeHtml(url)}" target="_blank" rel="noreferrer" class="btn-buy-ticket"><i class="fa-solid fa-ticket"></i> Buy Tickets</a>` : ''}
          </div>
        </div>
      </div>
    `;
  }

  _save(plan) {
    // Save the given event to the plans storage. Notify the user
    // whether it was added or already existed and re‑render the view
    // to update button states.
    const res = this.plans.save(plan);
    if (res.status === 'exists') {
      toast('Already saved', 'info');
      return;
    }
    toast('Saved to My Plans', 'success');
    this.render();
  }
}

