// Overview: Displays the user's saved plans (holidays, events and long
// weekends). Supports filtering by plan type, removing individual
// plans and clearing all plans with confirmation. Subscribes to
// changes in the underlying storage and reflects those changes in the
// UI. Shows empty states when there are no items.
import { BaseView } from './baseView.js';
import { $, $$, toast, formatDate, escapeHtml } from '../core/utils.js';

function normalizeType(t) {
  const s = String(t || '').toLowerCase();
  if (s === 'longweekend' || s === 'longweekends' || s === 'long_weekend' || s === 'long-weekend') return 'longweekend';
  // legacy saved items from earlier builds
  if (t === 'longWeekend') return 'longweekend';
  return s || 'other';
}

export class PlansView extends BaseView {
  constructor(deps) {
    super(deps);
    this.content = document.getElementById('plans-content');
    this._activeFilter = 'all'; // all | holiday | event | longweekend
  }

  mount() {
    // Initialize the plans view by subscribing to storage changes,
    // setting up filter tab click handlers, handling the 'clear all'
    // confirmation dialog and wiring the 'start exploring' button in
    // the empty state. Ensures idempotent mounting via BaseView.
    if (this._mounted) return;
    super.mount();

    // Re-render when storage changes (only if this view is active)
    this.plans.onChange(() => {
      if (document.getElementById('my-plans-view')?.classList.contains('active')) this.render();
    });

    // Filters (tabs)
    $$('.plan-filter').forEach((btn) => {
      btn.addEventListener('click', () => {
        const f = String(btn.getAttribute('data-filter') || 'all').toLowerCase();
        this._activeFilter = f;
        $$('.plan-filter').forEach((b) => b.classList.toggle('active', b === btn));
        this.render();
      });
    });

    // Clear all (with confirmation)
    $('#clear-all-plans-btn')?.addEventListener('click', async () => {
      const count = this.plans.count();
      if (!count) {
        toast('No saved plans to clear', 'info');
        return;
      }

      const res = await Swal.fire({
        title: 'Clear all saved plans?',
        text: 'This cannot be undone.',
        icon: 'warning',
        showCancelButton: true,
        confirmButtonText: 'Yes, clear all',
        cancelButtonText: 'Cancel',
        confirmButtonColor: '#d33',
      });

      if (res.isConfirmed) {
        this.plans.clear();
        toast('All plans cleared', 'success');
      }
    });

    // Start exploring button (in empty state)
    $('#start-exploring-btn')?.addEventListener('click', () => {
      history.pushState({}, '', '/dashboard');
      window.dispatchEvent(new PopStateEvent('popstate'));
    });
  }

  render() {
    // Render the plans view based on the active filter. Updates the
    // counts displayed on the filter tabs, filters the plans accordingly
    // and either shows an empty state or maps each plan to a card.
    // After updating the DOM attaches delete event handlers on each card.
    if (!this.content) return;

    const all = this.plans.getAll();
    const counts = this._counts(all);

    $('#filter-all-count') && ($('#filter-all-count').textContent = String(counts.all));
    $('#filter-holiday-count') && ($('#filter-holiday-count').textContent = String(counts.holiday));
    $('#filter-event-count') && ($('#filter-event-count').textContent = String(counts.event));
    $('#filter-lw-count') && ($('#filter-lw-count').textContent = String(counts.longweekend));

    const filtered = this._filterItems(all, this._activeFilter);

    if (!filtered.length) {
      this.content.innerHTML = this._emptyHtml(this._activeFilter, counts.all);
      // Re-bind Start Exploring (because we replaced HTML)
      $('#start-exploring-btn')?.addEventListener('click', () => {
        history.pushState({}, '', '/dashboard');
        window.dispatchEvent(new PopStateEvent('popstate'));
      });
      return;
    }

    this.content.innerHTML = filtered.map((p) => this._card(p)).join('');

    this.content.querySelectorAll('[data-delete-plan]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = btn.getAttribute('data-delete-plan');
        this.plans.remove(id);
        toast('Removed from plans', 'info');
      });
    });
  }

  _counts(items) {
    // Compute the count of total plans and counts per normalized type
    // ('holiday', 'event', 'longweekend'). Used to populate the filter badges.
    const c = { all: items.length, holiday: 0, event: 0, longweekend: 0 };
    for (const it of items) {
      const t = normalizeType(it.type);
      if (t === 'holiday') c.holiday += 1;
      else if (t === 'event') c.event += 1;
      else if (t === 'longweekend') c.longweekend += 1;
    }
    return c;
  }

  _filterItems(items, filter) {
    // Return only those plans whose type matches the requested filter.
    // Normalizes type strings to handle historical naming differences.
    const f = String(filter || 'all').toLowerCase();
    if (f === 'all') return items;
    if (f === 'longweekend') return items.filter((i) => normalizeType(i.type) === 'longweekend');
    return items.filter((i) => normalizeType(i.type) === f);
  }

  _emptyHtml(filter, totalCount) {
    // Return the appropriate empty state HTML. If there are no items at
    // all show a call to action to start exploring; otherwise show a
    // message encouraging switching filters.
    if (totalCount > 0 && String(filter).toLowerCase() !== 'all') {
      return `
        <div class="empty-state">
          <div class="empty-icon"><i class="fa-solid fa-filter-circle-xmark"></i></div>
          <h3>No items in this tab</h3>
          <p>Try a different filter (All / Holidays / Events / Long Weekends).</p>
        </div>
      `;
    }

    return `
      <div class="empty-state">
        <div class="empty-icon"><i class="fa-solid fa-heart-crack"></i></div>
        <h3>No Saved Plans Yet</h3>
        <p>Start exploring and save holidays, events, or long weekends you like!</p>
        <button class="btn-primary" id="start-exploring-btn">
          <i class="fa-solid fa-compass"></i> Start Exploring
        </button>
      </div>
    `;
  }

  _card(p) {
    // Render an individual plan card into an HTML string. Includes
    // type badge, title, date range, location, extra meta (venue or
    // local name) and a remove button. Determines the display label
    // based on normalized type.
    const dateRange =
      p.dateStart === p.dateEnd
        ? formatDate(p.dateStart)
        : `${formatDate(p.dateStart)} → ${formatDate(p.dateEnd)}`;

    const subtitleParts = [p.countryCode, p.city].filter(Boolean);
    const subtitle = subtitleParts.join(' • ');

    const t = normalizeType(p.type);

    const metaLine =
      t === 'event'
        ? `${p.meta?.venue ? escapeHtml(p.meta.venue) : ''}${p.meta?.time ? ` • ${escapeHtml(p.meta.time)}` : ''}`
        : t === 'longweekend'
          ? `${p.meta?.dayCount || ''} days${p.meta?.needBridgeDay ? ' • bridge day' : ''}`
          : p.meta?.localName
            ? escapeHtml(p.meta.localName)
            : '';

    // Determine label for the plan type and corresponding class
    let typeLabel = '';
    if (t === 'holiday') typeLabel = 'Holiday';
    else if (t === 'event') typeLabel = 'Event';
    else if (t === 'longweekend') typeLabel = 'Long Weekend';
    else typeLabel = t;

    return `
      <div class="plan-card">
        <div class="plan-card-type ${escapeHtml(t)}">${escapeHtml(typeLabel)}</div>
        <div class="plan-card-content">
          <h4>${escapeHtml(p.title)}</h4>
          <div class="plan-card-details">
            <div><i class="fa-solid fa-calendar"></i>${escapeHtml(dateRange)}</div>
            ${subtitle ? `<div><i class="fa-solid fa-location-dot"></i>${escapeHtml(subtitle)}</div>` : ''}
            ${metaLine ? `<div><i class="fa-solid fa-circle-info"></i>${metaLine}</div>` : ''}
            ${p.meta?.url ? `<div><a class="btn-buy-ticket" target="_blank" rel="noreferrer" href="${escapeHtml(p.meta.url)}"><i class="fa-solid fa-up-right-from-square"></i> Open</a></div>` : ''}
          </div>
          <div class="plan-card-actions">
            <button class="btn-plan-remove" data-delete-plan="${escapeHtml(p.id)}">
              <i class="fa-solid fa-trash"></i> Remove
            </button>
          </div>
        </div>
      </div>
    `;
  }
}
