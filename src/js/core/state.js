// Overview: Holds the global application state related to the user's current
// selection (country, city, year, coordinates, currency, flag and timezones).
// Provides getters, setters and convenience checks as well as a simple
// observer mechanism so views and controllers can react to changes.
//
// Why: Centralizing the selection state makes it easy for different
// components to share data without directly coupling them. Using a
// subscription model allows reactive updates across the UI.
export class AppState {
  constructor() {
    this.selection = {
      countryCode: '',
      countryName: '',
      city: '',
      year: new Date().getFullYear(),
      lat: null,
      lon: null,
      currencyCode: '',
      flagPng: '',
      timezones: [],
    };
    this._listeners = new Set();
  }

  onChange(cb) {
    // Register a listener to be notified whenever the selection changes.
    this._listeners.add(cb);
    return () => this._listeners.delete(cb);
  }

  _emit() {
    // Invoke all listeners with the current selection. Exceptions in
    // listeners are caught and ignored to avoid breaking the update loop.
    for (const cb of this._listeners) {
      try { cb(this.selection); } catch { /* ignore */ }
    }
  }

  setSelection(patch) {
    // Merge the provided partial selection into the current selection and
    // notify listeners. Use this to update only the fields that changed.
    this.selection = { ...this.selection, ...patch };
    this._emit();
  }

  clearSelection() {
    // Reset the selection to default values (blank country/city/year etc.)
    // and notify listeners. Useful when the user clears the form.
    this.selection = {
      countryCode: '',
      countryName: '',
      city: '',
      year: new Date().getFullYear(),
      lat: null,
      lon: null,
      currencyCode: '',
      flagPng: '',
      timezones: [],
    };
    this._emit();
  }

  getSelection() {
    // Return a shallow copy of the current selection object. This prevents
    // callers from mutating the internal state directly.
    return { ...this.selection };
  }

  hasCoreSelection() {
    // Returns true when at least the country code and year are set.
    return Boolean(this.selection.countryCode && this.selection.year);
  }

  hasCity() {
    // Returns true if a city has been selected.
    return Boolean(this.selection.city);
  }

  hasCoords() {
    // Returns true when both latitude and longitude are finite numbers.
    return Number.isFinite(this.selection.lat) && Number.isFinite(this.selection.lon);
  }
}
