// Overview: A collection of helper functions used throughout the app for
// DOM selection, string/number/date formatting, clamping values and
// basic UI patterns like loading overlays and toasts. It also includes
// a mapping from weather codes to labels/icons.
//
// Why: Isolating utility functions in a single module reduces duplication
// and makes the code more expressive. These helpers hide browser API
// details (like `querySelector` or `Intl`) behind concise names.

/**
 * Shorthand for `querySelector` that returns the first matching element
 * within the provided root (defaults to `document`).
 */
export function $(selector, root = document) {
  return root.querySelector(selector);
}

/**
 * Shorthand for `querySelectorAll` that returns an array of all matching
 * elements within the provided root.
 */
export function $$(selector, root = document) {
  return Array.from(root.querySelectorAll(selector));
}

/**
 * Escape special HTML characters in a string to prevent XSS when
 * injecting user‑provided content into the DOM.
 */
export function escapeHtml(str = '') {
  return String(str)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

/**
 * Format a number using the browser's locale. Falls back to a string
 * representation if `Intl.NumberFormat` fails.
 */
export function formatNumber(n) {
  try {
    return new Intl.NumberFormat().format(n);
  } catch {
    return String(n);
  }
}

/**
 * Format an ISO date string into a localized short date (e.g. 'Jan 01, 2024').
 * Returns the original input if parsing fails.
 */
export function formatDate(isoDate) {
  if (!isoDate) return '';
  const d = new Date(isoDate);
  if (Number.isNaN(d.getTime())) return isoDate;
  return d.toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: '2-digit' });
}

/**
 * Format an ISO date or time string into a localized short time (HH:MM format).
 * Returns the original input if parsing fails.
 */
export function formatTime(iso) {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' });
}

/**
 * Convert a Date object into a YYYY-MM-DD string (ISO date without time).
 */
export function toISODate(d = new Date()) {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

/**
 * Restrict a number to be within the provided `min` and `max` bounds.
 */
export function clamp(n, min, max) {
  return Math.min(max, Math.max(min, n));
}

// --- UI helpers ---

/**
 * Show or hide a full‑screen loading overlay. Optionally update the
 * displayed message. Expects two elements with IDs `loading-overlay` and
 * `loading-text` to exist in the DOM.
 */
export function setLoading(isLoading, text = 'Loading...') {
  const overlay = document.getElementById('loading-overlay');
  const label = document.getElementById('loading-text');
  if (!overlay) return;
  if (label) label.textContent = text;
  overlay.classList.toggle('hidden', !isLoading);
}

/**
 * Display a temporary toast notification. The `type` controls the
 * styling (e.g. 'info', 'success', 'warning', 'error'). Requires a
 * container element with ID `toast-container`.
 */
export function toast(message, type = 'info') {
  const container = document.getElementById('toast-container');
  if (!container) return;
  const t = document.createElement('div');
  t.className = `toast toast-${type}`;
  t.innerHTML = `<div class="toast-content">${escapeHtml(message)}</div>`;
  container.appendChild(t);
  requestAnimationFrame(() => t.classList.add('show'));
  setTimeout(() => {
    t.classList.remove('show');
    setTimeout(() => t.remove(), 250);
  }, 2500);
}

/**
 * Create a small chunk of HTML for an empty state message. Used when
 * there is nothing to display in a view. Escapes title and subtitle.
 */
export function emptyState(title, subtitle) {
  return `
    <div class="empty-state">
      <div class="empty-icon"><i class="fa-solid fa-compass"></i></div>
      <h3>${escapeHtml(title)}</h3>
      <p>${escapeHtml(subtitle)}</p>
    </div>
  `;
}

// Open‑Meteo WMO weather codes (simplified mapping). Each numeric code is
// mapped to a human readable label and a FontAwesome icon name used
// by the weather view to display conditions.
export const WEATHER_CODE = {
  0: { label: 'Clear sky', icon: 'fa-sun' },
  1: { label: 'Mainly clear', icon: 'fa-cloud-sun' },
  2: { label: 'Partly cloudy', icon: 'fa-cloud' },
  3: { label: 'Overcast', icon: 'fa-cloud' },
  45: { label: 'Fog', icon: 'fa-smog' },
  48: { label: 'Rime fog', icon: 'fa-smog' },
  51: { label: 'Light drizzle', icon: 'fa-cloud-rain' },
  53: { label: 'Moderate drizzle', icon: 'fa-cloud-rain' },
  55: { label: 'Dense drizzle', icon: 'fa-cloud-rain' },
  61: { label: 'Slight rain', icon: 'fa-cloud-rain' },
  63: { label: 'Moderate rain', icon: 'fa-cloud-rain' },
  65: { label: 'Heavy rain', icon: 'fa-cloud-showers-heavy' },
  71: { label: 'Slight snow', icon: 'fa-snowflake' },
  73: { label: 'Moderate snow', icon: 'fa-snowflake' },
  75: { label: 'Heavy snow', icon: 'fa-snowflake' },
  80: { label: 'Rain showers', icon: 'fa-cloud-showers-heavy' },
  81: { label: 'Heavy showers', icon: 'fa-cloud-showers-heavy' },
  82: { label: 'Violent showers', icon: 'fa-cloud-showers-heavy' },
  95: { label: 'Thunderstorm', icon: 'fa-bolt' },
  96: { label: 'Thunderstorm w/ hail', icon: 'fa-bolt' },
  99: { label: 'Thunderstorm w/ hail', icon: 'fa-bolt' },
};

/**
 * Given a WMO weather code return an object containing a `label` and
 * an `icon` name. Falls back to a generic cloud icon when the code
 * is unknown.
 */
export function weatherMeta(code) {
  return WEATHER_CODE[code] || { label: `Weather code ${code}`, icon: 'fa-cloud' };
}
