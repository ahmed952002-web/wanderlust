// Overview: Abstract base class for all view modules. Provides a
// consistent constructor signature receiving shared dependencies
// (api, state and plans) and defines a `mount` method to be
// optionally overridden. Concrete views implement their own `render`
// method.
export class BaseView {
  constructor({ api, state, plans }) {
    this.api = api;
    this.state = state;
    this.plans = plans;
    this._mounted = false;
  }

  mount() {
    // Hook called the first time the view should perform setup work
    // (e.g. register event listeners or fetch initial data). When
    // overriding, subclasses should call `super.mount()` at the top
    // and guard against multiple calls by checking `this._mounted`.
    this._mounted = true;
  }

  render() {
    // implemented by subclasses
  }
}
