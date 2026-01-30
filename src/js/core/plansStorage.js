// Overview: A thin wrapper around `window.localStorage` to manage the
// user's saved plans (holidays, events and long weekends). It provides
// methods to add, remove, query and clear plans and notifies listeners
// whenever the underlying data changes.
//
// Why: Centralizing localStorage access for plans ensures consistent
// serialization, sorting and change notification across the app.
import { CONFIG } from './config.js';

export class PlansStorage {
  constructor(storage = window.localStorage) {
    this.storage = storage;
    this.key = CONFIG.PLANS_KEY;
    this._listeners = new Set();
  }

  onChange(cb) {
    // Register a callback to be invoked whenever the saved plans list
    // changes. Returns an unsubscribe function to remove the listener.
    this._listeners.add(cb);
    return () => this._listeners.delete(cb);
  }

  _emit() {
    // Internal helper: invoke all registered listeners with the current
    // list of plans. Errors in individual listeners are swallowed.
    for (const cb of this._listeners) {
      try { cb(this.getAll()); } catch { /* ignore */ }
    }
  }

  _read() {
    // Read the raw JSON string from localStorage and parse it into an array.
    // If parsing fails or the data is not an array, return an empty array.
    const raw = this.storage.getItem(this.key);
    if (!raw) return [];
    try {
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }

  _write(items) {
    // Serialize the array of plan objects back into localStorage and
    // notify listeners of the change.
    this.storage.setItem(this.key, JSON.stringify(items));
    this._emit();
  }

  getAll() {
    // Return all saved plans sorted by `savedAt` descending so that
    // most recently added plans appear first.
    return this._read().slice().sort((a, b) => (b.savedAt || '').localeCompare(a.savedAt || ''));
  }

  count() {
    // Return the total number of saved plans.
    return this._read().length;
  }

  exists(id) {
    // Check whether a plan with the given identifier already exists.
    return this._read().some(x => x.id === id);
  }

  add(item) {
    // Add a new plan to storage. If a plan with the same id exists
    // already this method does nothing and returns false. Otherwise it
    // prepends the plan to the list and assigns a timestamp in ISO
    // format to the `savedAt` property.
    if (!item?.id) throw new Error('Plan item must have id');
    const items = this._read();
    if (items.some(x => x.id === item.id)) return false;
    items.unshift({ ...item, savedAt: new Date().toISOString() });
    this._write(items);
    return true;
  }

  save(item) {
    // Save a plan or return a status indicating whether it was added or
    // already existed. Throws if the item has no id.
    if (!item?.id) throw new Error('Plan item must have id');
    if (this.exists(item.id)) return { status: 'exists' };
    this.add(item);
    return { status: 'added' };
  }

  remove(id) {
    // Remove a plan by id. Returns true if removal occurred, false
    // if no plan with the id was found.
    const items = this._read();
    const next = items.filter(x => x.id !== id);
    if (next.length === items.length) return false;
    this._write(next);
    return true;
  }

  clear() {
    // Remove all saved plans.
    this._write([]);
  }
}
