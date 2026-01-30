// Overview: Fetches sunrise/sunset and twilight times for the selected
// location and date using the Sunrise‑Sunset API. Displays a hero
// section with location and date, a grid of key times (dawn, sunrise,
// noon, sunset, dusk, day length), a bar showing the daylight vs
// darkness distribution and an expanded details section. Requires
// latitude and longitude from the dashboard.
import { BaseView } from './baseView.js';
import { setLoading, toast, emptyState, formatTime, toISODate } from '../core/utils.js';

export class SunTimesView extends BaseView {
  constructor(deps) {
    super(deps);
    this.content = document.getElementById('sun-times-content');
  }

  mount() {
    // Subscribe to selection changes and re‑render when the view is active.
    // BaseView's `_mounted` flag ensures this runs once.
    if (this._mounted) return;
    super.mount();
    this.state.onChange(() => {
      if (document.getElementById('sun-times-view')?.classList.contains('active')) this.render();
    });
  }

  _formatDayLength(seconds) {
    // Convert a length of day in seconds into a string like '13h 42m'.
    const s = Number(seconds) || 0;
    const h = Math.floor(s / 3600);
    const m = Math.round((s % 3600) / 60);
    return `${h}h ${m}m`;
  }

  _toMinutes(seconds) {
    // Convert seconds into rounded minutes. Used to compute daylight and
    // darkness durations.
    const s = Number(seconds) || 0;
    return Math.round(s / 60);
  }

  _formatPrettyDate(d) {
    // Return an object containing a human friendly date string and
    // weekday name from a Date instance. Always uses en-US locale
    // because the design calls for English labels in this view.
    const dateStr = d.toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' });
    const dayName = d.toLocaleDateString('en-US', { weekday: 'long' });
    return { dateStr, dayName };
  }

  async render() {
    // Render the sun times view. Requires that a country and city are
    // selected and that coordinates are known. Calls the API to get
    // sunrise/sunset data for today then computes day length and
    // percentage of daylight. Constructs the HTML for the hero panel,
    // card grid, distribution bar and twilight details. Handles
    // failures via toast and empty state messages.
    const sel = this.state.getSelection();
    if (!this.content) return;

    if (!sel.countryCode || !sel.city) {
      this.content.innerHTML = emptyState('Pick a destination first', 'Go to Dashboard and select a country and city.');
      return;
    }
    if (!this.state.hasCoords()) {
      this.content.innerHTML = emptyState('No coordinates available', 'This country data does not include capital coordinates. Try another country.');
      return;
    }

    try {
      setLoading(true, 'Loading sun times...');

      const today = new Date();
      const date = toISODate(today);
      const pretty = this._formatPrettyDate(today);

      const data = await this.api.getSunTimes({ lat: sel.lat, lon: sel.lon, date });
      const r = data?.results;
      if (!r) {
        this.content.innerHTML = emptyState('No data', 'Sunrise-Sunset API returned no data.');
        return;
      }

      const dayLengthLabel = this._formatDayLength(r.day_length);
      const daylightMinutes = this._toMinutes(r.day_length);
      const darknessMinutes = Math.max(0, 1440 - daylightMinutes);
      const percent = Math.min(100, Math.max(0, (daylightMinutes / 1440) * 100));
      const percentLabel = `${percent.toFixed(1)}%`;

      const fmtHM = (mins) => {
        const h = Math.floor(mins / 60);
        const m = mins % 60;
        return `${h}h ${m}m`;
      };

      const cards = [
        { key: 'dawn', label: 'DAWN', time: formatTime(r.civil_twilight_begin), sub: 'Civil Twilight', icon: 'fa-moon' },
        { key: 'sunrise', label: 'SUNRISE', time: formatTime(r.sunrise), sub: 'Golden Hour Start', icon: 'fa-sun' },
        { key: 'noon', label: 'SOLAR NOON', time: formatTime(r.solar_noon), sub: 'Sun at Highest', icon: 'fa-sun' },
        { key: 'sunset', label: 'SUNSET', time: formatTime(r.sunset), sub: 'Golden Hour End', icon: 'fa-sun' },
        { key: 'dusk', label: 'DUSK', time: formatTime(r.civil_twilight_end), sub: 'Civil Twilight', icon: 'fa-moon' },
        { key: 'length', label: 'DAY LENGTH', time: dayLengthLabel, sub: 'Total Daylight', icon: 'fa-hourglass-half' },
      ];

      this.content.innerHTML = `
        <section class="sun-demo-hero">
          <div class="sun-demo-hero__left">
            <div class="sun-demo-hero__title">
              <i class="fa-solid fa-location-dot"></i>
              <span>${sel.city}</span>
            </div>
            <div class="sun-demo-hero__subtitle">Sun times for your selected location</div>
          </div>

          <div class="sun-demo-hero__right">
            <div class="sun-demo-hero__date">${pretty.dateStr}</div>
            <div class="sun-demo-hero__day">${pretty.dayName}</div>
          </div>
        </section>

        <section class="sun-demo-panel">
          <div class="sun-demo-grid">
            ${cards.map(c => `
              <div class="sun-demo-card" data-key="${c.key}">
                <div class="sun-demo-card__icon">
                  <i class="fa-solid ${c.icon}"></i>
                </div>
                <div class="sun-demo-card__label">${c.label}</div>
                <div class="sun-demo-card__time">${c.time}</div>
                <div class="sun-demo-card__sub">${c.sub}</div>
              </div>
            `).join('')}
          </div>
        </section>

        <section class="sun-demo-dist">
          <div class="sun-demo-dist__head">
            <div class="sun-demo-dist__title">
              <i class="fa-solid fa-chart-pie"></i>
              <span>Daylight Distribution</span>
            </div>
          </div>

          <div class="sun-demo-dist__bar">
            <div class="sun-demo-dist__bar-fill" style="width:${percent.toFixed(1)}%"></div>
          </div>

          <div class="sun-demo-dist__stats">
            <div class="sun-demo-dist__stat">
              <div class="sun-demo-dist__big">${fmtHM(daylightMinutes)}</div>
              <div class="sun-demo-dist__small">Daylight</div>
            </div>

            <div class="sun-demo-dist__stat sun-demo-dist__stat--center">
              <div class="sun-demo-dist__big">${percentLabel}</div>
              <div class="sun-demo-dist__small">of 24 Hours</div>
            </div>

            <div class="sun-demo-dist__stat sun-demo-dist__stat--right">
              <div class="sun-demo-dist__big">${fmtHM(darknessMinutes)}</div>
              <div class="sun-demo-dist__small">Darkness</div>
            </div>
          </div>
        </section>

        <section class="sun-demo-extra">
          <div class="sun-demo-extra__title">Twilight details</div>
          <div class="sun-demo-extra__grid">
            <div class="sun-demo-extra__row"><span>Civil twilight begin</span><strong>${formatTime(r.civil_twilight_begin)}</strong></div>
            <div class="sun-demo-extra__row"><span>Civil twilight end</span><strong>${formatTime(r.civil_twilight_end)}</strong></div>
            <div class="sun-demo-extra__row"><span>Nautical twilight begin</span><strong>${formatTime(r.nautical_twilight_begin)}</strong></div>
            <div class="sun-demo-extra__row"><span>Nautical twilight end</span><strong>${formatTime(r.nautical_twilight_end)}</strong></div>
            <div class="sun-demo-extra__row"><span>Astronomical twilight begin</span><strong>${formatTime(r.astronomical_twilight_begin)}</strong></div>
            <div class="sun-demo-extra__row"><span>Astronomical twilight end</span><strong>${formatTime(r.astronomical_twilight_end)}</strong></div>
            <div class="sun-demo-extra__row"><span>Solar noon</span><strong>${formatTime(r.solar_noon)}</strong></div>
            <div class="sun-demo-extra__row"><span>Day length</span><strong>${dayLengthLabel}</strong></div>
          </div>
        </section>
      `;
    } catch (e) {
      console.error(e);
      toast('Failed to load sun times', 'error');
      this.content.innerHTML = emptyState('Could not load sun times', 'Please try again later.');
    } finally {
      setLoading(false);
    }
  }
}
