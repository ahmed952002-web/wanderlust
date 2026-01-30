// Overview: Provides a unified interface for calling various 3rd‑party APIs
// used by the Wanderlust app. All HTTP requests go through this class,
// which supports optional in‑memory caching to avoid unnecessary network
// calls. It knows how to fetch holidays, events, weather, currency rates
// and sun times based on provided parameters.
//
// Why: Centralizing API requests in one place makes it easy to manage
// endpoints, handle errors consistently, and implement caching. If any
// endpoint changes, only this file needs to be updated.
//
// Step-by-step: On instantiation, the `ApiService` accepts an optional
// fetch implementation (defaulting to `window.fetch`). For each API
// category (countries, holidays, events, weather, sun times and currency)
// there is a public method that builds the correct URL and delegates
// to the private `_getJson` helper. `_getJson` performs the fetch,
// parses JSON, caches results when a `cacheKey` is supplied, and throws
// an error if the response is not OK.
import { CONFIG } from "./config.js";

export class ApiService {
  constructor(fetchImpl = window.fetch.bind(window)) {
    this.fetch = fetchImpl;
    this._cache = new Map();
  }

  async _getJson(url, { cacheKey, ttlMs } = {}) {
    if (cacheKey) {
      const hit = this._cache.get(cacheKey);
      if (hit && Date.now() < hit.expiry) return hit.data;
    }

    const res = await this.fetch(url, {
      headers: { Accept: "application/json" },
    });
    if (!res.ok) {
      const text = await res.text().catch(() => "");
      throw new Error(`Request failed (${res.status}) for ${url}\n${text}`);
    }
    const data = await res.json();
    if (cacheKey) {
      this._cache.set(cacheKey, { data, expiry: Date.now() + (ttlMs ?? 0) });
    }
    return data;
  }

  // --- Countries / destination ---
  getAvailableCountries() {
    return this._getJson(`${CONFIG.NAGER_BASE}/AvailableCountries`, {
      cacheKey: "countries",
      ttlMs: 1000 * 60 * 60 * 24, // 24h
    });
  }

  // Fallback when Nager.Date is blocked/unavailable (common on some networks).
  // Returns the same shape as Nager: [{ countryCode, name }]
  // Fallback when Nager.Date is blocked/unavailable (common on some networks).
  // Returns the same shape as Nager: [{ countryCode, name }]
  async getCountriesFallbackFromRestCountries() {
    // RestCountries v3.1
    const url = `https://restcountries.com/v3.1/all?fields=cca2,name`;
    const raw = await this._getJson(url, {
      cacheKey: "countries_fallback",
      ttlMs: 1000 * 60 * 60 * 24,
    });

    const mapped = Array.isArray(raw)
      ? raw
          .map((c) => ({
            countryCode: String(c?.cca2 || "").toUpperCase(),
            name: String(c?.name?.common || "").trim(),
          }))
          .filter((c) => c.countryCode && c.name)
      : [];

    // Sort + ensure uniqueness by countryCode
    const byCode = new Map();
    for (const c of mapped) byCode.set(c.countryCode, c);

    return [...byCode.values()].sort((a, b) => a.name.localeCompare(b.name));
  }

  async getCountryInfo(countryCode) {
    const cc = String(countryCode || "").trim();
    if (!cc) throw new Error("countryCode is required");
    const data = await this._getJson(
      `${CONFIG.RESTCOUNTRIES_BASE}/alpha/${encodeURIComponent(cc)}`,
      {
        cacheKey: `country_${cc}`,
        ttlMs: 1000 * 60 * 60 * 24,
      },
    );
    // restcountries returns an array
    return Array.isArray(data) ? data[0] : data;
  }

  // --- Holidays ---
  /**
   * Retrieve public holidays for a specific year and country.
   * Returns an array of holiday objects from the Nager.Date API.
   */
  getPublicHolidays(year, countryCode) {
    return this._getJson(
      `${CONFIG.NAGER_BASE}/PublicHolidays/${encodeURIComponent(year)}/${encodeURIComponent(countryCode)}`,
    );
  }

  /**
   * Retrieve long weekend spans for a given year and country. Long weekends
   * are consecutive public holidays that create extended breaks. Returns an
   * array of objects from the Nager.Date API with `startDate`, `endDate`,
   * `dayCount` and `needBridgeDay` fields.
   */
  getLongWeekends(year, countryCode) {
    return this._getJson(
      `${CONFIG.NAGER_BASE}/LongWeekend/${encodeURIComponent(year)}/${encodeURIComponent(countryCode)}`,
    );
  }

  // --- Events (Ticketmaster) ---
  /**
   * Search for events in a specific city and country using the Ticketmaster
   * Discovery API. The `size` parameter controls the maximum number of
   * results returned. This method returns the raw JSON response, which
   * contains an `_embedded.events` array.
   */
  getEvents({ city, countryCode, size = 20 }) {
    const params = new URLSearchParams({
      apikey: CONFIG.TICKETMASTER_KEY,
      city: city,
      countryCode: countryCode,
      size: String(size),
    });
    return this._getJson(
      `${CONFIG.TICKETMASTER_BASE}/events.json?${params.toString()}`,
    );
  }

  // --- Weather (Open-Meteo) ---
  /**
   * Fetch current, hourly and daily weather information from the Open‑Meteo
   * API for the provided latitude and longitude. A short‑term cache key
   * composed of the coordinates avoids hitting the API repeatedly when
   * the user switches between views.
   */
  getWeather({ lat, lon }) {
    const params = new URLSearchParams({
      latitude: String(lat),
      longitude: String(lon),
      current:
        "temperature_2m,relative_humidity_2m,apparent_temperature,weather_code,wind_speed_10m,wind_direction_10m,uv_index",
      hourly: "temperature_2m,weather_code,precipitation_probability",
      daily:
        "weather_code,temperature_2m_max,temperature_2m_min,apparent_temperature_max,apparent_temperature_min,sunrise,sunset,uv_index_max,precipitation_sum,precipitation_probability_max,wind_speed_10m_max,wind_direction_10m_dominant",
      timezone: "auto",
    });
    // Small cache to avoid hammering while switching views
    const cacheKey = `weather_${lat}_${lon}`;
    return this._getJson(`${CONFIG.OPEN_METEO_BASE}?${params.toString()}`, {
      cacheKey,
      ttlMs: 1000 * 60 * 5,
    });
  }

  // --- Sun times ---
  /**
   * Get sunrise, sunset and twilight times from the Sunrise‑Sunset API.
   * Accepts latitude, longitude, an ISO date string and a `formatted`
   * flag (0 for ISO strings, 1 for human format). No caching is applied
   * because this API is lightweight.
   */
  getSunTimes({ lat, lon, date, formatted = 0 }) {
    const params = new URLSearchParams({
      lat: String(lat),
      lng: String(lon),
      date: date,
      formatted: String(formatted),
    });
    return this._getJson(`${CONFIG.SUN_BASE}?${params.toString()}`);
  }

  // --- Currency ---
  /**
   * Retrieve the latest exchange rates relative to a base currency from
   * the ExchangeRate‑API. Results are cached for 30 minutes. The returned
   * object includes a `conversion_rates` map keyed by currency code.
   */
  getRates(baseCode) {
    const base = String(baseCode || "USD").toUpperCase();
    return this._getJson(
      `${CONFIG.EXCHANGE_BASE}/${CONFIG.EXCHANGE_KEY}/latest/${encodeURIComponent(base)}`,
      {
        cacheKey: `rates_${base}`,
        ttlMs: 1000 * 60 * 30,
      },
    );
  }

  /**
   * Convert a specific amount from one currency to another using the
   * ExchangeRate‑API pair endpoint. It returns an object containing
   * fields such as `conversion_rate` and `conversion_result`. No
   * caching is applied because amounts vary per call.
   */
  convertPair({ base, target, amount }) {
    const b = String(base || "USD").toUpperCase();
    const t = String(target || "USD").toUpperCase();
    const a = Number(amount || 0);
    return this._getJson(
      `${CONFIG.EXCHANGE_BASE}/${CONFIG.EXCHANGE_KEY}/pair/${encodeURIComponent(b)}/${encodeURIComponent(t)}/${encodeURIComponent(a)}`,
    );
  }
}
