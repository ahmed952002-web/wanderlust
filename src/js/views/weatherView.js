// Overview: Retrieves weather data for the selected city using the
// Open‑Meteo API and displays the current conditions, a short hourly
// forecast and a seven‑day outlook. Requires coordinates (lat/lon)
// provided by the dashboard. Shows an empty state when the selection
// is incomplete or missing coordinates.
import { BaseView } from './baseView.js';
import { setLoading, toast, emptyState, weatherMeta, formatDate, formatTime, clamp } from '../core/utils.js';

export class WeatherView extends BaseView {
  constructor(deps) {
    super(deps);
    this.content = document.getElementById('weather-content');
  }

  mount() {
    // Subscribe to state changes and re‑render the weather view whenever
    // it is active. Ensures the view only mounts once by relying on
    // BaseView's `_mounted` flag.
    if (this._mounted) return;
    super.mount();
    this.state.onChange(() => {
      if (document.getElementById('weather-view')?.classList.contains('active')) this.render();
    });
  }

  async render() {
    // Render the weather view. If the selection lacks a country/city
    // or coordinates, show an appropriate empty state. Otherwise call
    // the Open‑Meteo API, destructure current, hourly and daily
    // forecasts, compute additional meta like feels like temperature
    // and precipitation and then build the HTML structure for the
    // hero card, details grid, hourly scroll and seven‑day forecast.
    // Handles API errors gracefully via toasts and empty state.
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
      setLoading(true, 'Loading weather...');
      const data = await this.api.getWeather({ lat: sel.lat, lon: sel.lon });
      const current = data.current;
      const daily = data.daily;
      const hourly = data.hourly;
      const curCode = current?.weather_code;
      const meta = weatherMeta(curCode);

      const tNow = current?.temperature_2m;
      const feels = current?.apparent_temperature;
      const hum = current?.relative_humidity_2m;
      const wind = current?.wind_speed_10m;
      const uv = current?.uv_index;

      const day0Max = daily?.temperature_2m_max?.[0];
      const day0Min = daily?.temperature_2m_min?.[0];
      const precipMax = daily?.precipitation_probability_max?.[0];

      // Hourly: next 8 hours from now index
      const hourlyItems = this._nextHourly(hourly);

      const days = this._sevenDays(daily);

      this.content.innerHTML = `
        <div class="weather-hero-card weather-sunny">
          <div class="weather-location">
            <i class="fa-solid fa-location-dot"></i>
            <span>${sel.city}</span>
            <span class="weather-time">${formatDate(new Date())}</span>
          </div>
          <div class="weather-hero-main">
            <div class="weather-hero-left">
              <div class="weather-hero-icon"><i class="fa-solid ${meta.icon}"></i></div>
              <div class="weather-hero-temp">
                <span class="temp-value">${Math.round(tNow ?? 0)}</span>
                <span class="temp-unit">°C</span>
              </div>
            </div>
            <div class="weather-hero-right">
              <div class="weather-condition">${meta.label}</div>
              <div class="weather-feels">Feels like ${Math.round(feels ?? tNow ?? 0)}°C</div>
              <div class="weather-high-low">
                <span class="high"><i class="fa-solid fa-arrow-up"></i> ${Math.round(day0Max ?? 0)}°</span>
                <span class="low"><i class="fa-solid fa-arrow-down"></i> ${Math.round(day0Min ?? 0)}°</span>
              </div>
            </div>
          </div>
        </div>

        <div class="weather-details-grid">
          <div class="weather-detail-card">
            <div class="detail-icon humidity"><i class="fa-solid fa-droplet"></i></div>
            <div class="detail-info">
              <span class="detail-label">Humidity</span>
              <span class="detail-value">${hum ?? '—'}%</span>
            </div>
          </div>
          <div class="weather-detail-card">
            <div class="detail-icon wind"><i class="fa-solid fa-wind"></i></div>
            <div class="detail-info">
              <span class="detail-label">Wind</span>
              <span class="detail-value">${wind ?? '—'} km/h</span>
            </div>
          </div>
          <div class="weather-detail-card">
            <div class="detail-icon uv"><i class="fa-solid fa-sun"></i></div>
            <div class="detail-info">
              <span class="detail-label">UV Index</span>
              <span class="detail-value">${uv ?? '—'}</span>
            </div>
          </div>
          <div class="weather-detail-card">
            <div class="detail-icon precip"><i class="fa-solid fa-cloud-rain"></i></div>
            <div class="detail-info">
              <span class="detail-label">Precipitation</span>
              <span class="detail-value">${precipMax ?? 0}%</span>
            </div>
          </div>
        </div>

        <div class="weather-section">
          <h3 class="weather-section-title"><i class="fa-solid fa-clock"></i> Hourly Forecast</h3>
          <div class="hourly-scroll">
            ${hourlyItems.map((it, i) => {
              const m = weatherMeta(it.code);
              return `
                <div class="hourly-item ${i === 0 ? 'now' : ''}">
                  <span class="hourly-time">${it.label}</span>
                  <div class="hourly-icon"><i class="fa-solid ${m.icon}"></i></div>
                  <span class="hourly-temp">${Math.round(it.temp)}°</span>
                </div>
              `;
            }).join('')}
          </div>
        </div>

        <div class="weather-section">
          <h3 class="weather-section-title"><i class="fa-solid fa-calendar-week"></i> 7-Day Forecast</h3>
          <div class="forecast-list">
            ${days.map((d, i) => {
              const m = weatherMeta(d.code);
              return `
                <div class="forecast-day ${i === 0 ? 'today' : ''}">
                  <div class="forecast-day-name">
                    <span class="day-label">${i === 0 ? 'Today' : d.weekday}</span>
                    <span class="day-date">${d.dateLabel}</span>
                  </div>
                  <div class="forecast-icon"><i class="fa-solid ${m.icon}"></i></div>
                  <div class="forecast-temps"><span class="temp-max">${Math.round(d.max)}°</span><span class="temp-min">${Math.round(d.min)}°</span></div>
                  <div class="forecast-precip">${d.precip ? `<i class="fa-solid fa-droplet"></i><span>${d.precip}%</span>` : ''}</div>
                </div>
              `;
            }).join('')}
          </div>
        </div>
      `;
    } catch (e) {
      console.error(e);
      toast('Failed to load weather', 'error');
      this.content.innerHTML = emptyState('Could not load weather', 'Please try again later.');
    } finally {
      setLoading(false);
    }
  }

  _nextHourly(hourly) {
    // Given the hourly data object from Open‑Meteo, return the next
    // eight forecast entries starting at the current time. If there are
    // fewer than eight entries the last known value is repeated. Each
    // returned object includes a label ('Now' or HH:MM), the
    // temperature and the weather code.
    const times = hourly?.time || [];
    const temps = hourly?.temperature_2m || [];
    const codes = hourly?.weather_code || [];
    if (!times.length) return [];

    const now = Date.now();
    let startIdx = 0;
    for (let i = 0; i < times.length; i++) {
      const t = new Date(times[i]).getTime();
      if (t >= now) { startIdx = i; break; }
    }
    const out = [];
    for (let i = 0; i < 8; i++) {
      const idx = clamp(startIdx + i, 0, times.length - 1);
      const iso = times[idx];
      out.push({
        label: i === 0 ? 'Now' : formatTime(iso),
        temp: temps[idx],
        code: codes[idx],
      });
    }
    return out;
  }

  _sevenDays(daily) {
    // Transform the daily forecast into an array of up to seven day
    // objects containing the weekday abbreviation, date label, max/min
    // temperatures, weather code and precipitation probability. Used to
    // render the seven‑day forecast list.
    const times = daily?.time || [];
    const max = daily?.temperature_2m_max || [];
    const min = daily?.temperature_2m_min || [];
    const code = daily?.weather_code || [];
    const precip = daily?.precipitation_probability_max || [];
    const out = [];
    for (let i = 0; i < Math.min(7, times.length); i++) {
      const d = new Date(times[i]);
      out.push({
        weekday: d.toLocaleDateString(undefined, { weekday: 'short' }),
        dateLabel: d.toLocaleDateString(undefined, { day: '2-digit', month: 'short' }),
        max: max[i],
        min: min[i],
        code: code[i],
        precip: precip[i] || 0,
      });
    }
    return out;
  }
}
