// Overview: A minimal client‑side router for the Wanderlust SPA. It
// intercepts in‑app link clicks, normalizes paths, manipulates
// `history.pushState` to avoid full page reloads, toggles which
// `<section>` is visible, highlights the active navigation item, and
// invokes a callback when routes change so views can render.
//
// Why: This router abstracts away the boilerplate required to turn
// anchor clicks into SPA navigation using the History API. It ensures
// only one view section is active at a time without clearing the DOM.
import { $$ } from "./utils.js";

export class Router {
  constructor({ routes, onRouteChange }) {
    this.routes = routes; // { '/path': 'viewId' }
    this.onRouteChange = onRouteChange;
    this.currentViewId = null;
    this._routeRaf = null;
  }

  init() {
    // Initialize router by setting up event listeners. Listens for
    // click events on anchor tags that start with '/' and uses
    // `navigate` to handle them instead of allowing the browser to
    // perform a full navigation. Also listens to the `popstate` event
    // so the back/forward buttons work. Finally, handle the current
    // location to render the initial view.
    // Intercept sidebar links
    document.addEventListener("click", (e) => {
      const a = e.target.closest("a[href]");
      if (!a) return;
      const href = a.getAttribute("href");
      if (!href || !href.startsWith("/")) return;
      // Ignore if modifier keys open new tab
      if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      e.preventDefault();
      this.navigate(href);
    });

    window.addEventListener("popstate", () => this._handle(location.pathname));
    this._handle(location.pathname);
  }

  navigate(path) {
    // Programmatically navigate to a new path. The path is normalized
    // and pushed onto the history stack; then `_handle` is called
    // to update the visible view.
    const normalized = this._normalize(path);
    history.pushState({}, "", normalized);
    this._handle(normalized);
  }

  _normalize(path) {
    // Normalize routes by treating an empty path or root as '/dashboard'.
    if (!path || path === "/") return "/dashboard";
    return path;
  }

  _handle(pathname) {
    // Core routing logic. Determines which section ID corresponds to the
    // requested path, activates that section (via `classList.add('active')`)
    // and deactivates the previous one. Also updates navigation link
    // highlight. When a route change callback is provided it is executed
    // within `requestAnimationFrame` to ensure the DOM has updated.
    const path = this._normalize(pathname);
    const nextViewId = this.routes[path] || this.routes["/dashboard"];

    // Activate only next, then deactivate current (no blank gap)
    const nextSection = document.getElementById(nextViewId);
    const currentSection = this.currentViewId
      ? document.getElementById(this.currentViewId)
      : null;

    if (nextSection && nextViewId !== this.currentViewId) {
      nextSection.classList.add("active");
      if (currentSection) currentSection.classList.remove("active");
      this.currentViewId = nextViewId;
    } else if (!this.currentViewId) {
      // First load
      if (nextSection) nextSection.classList.add("active");
      this.currentViewId = nextViewId;
    }

    // Highlight nav
    $$(".nav-item").forEach((n) => n.classList.remove("active"));
    const nav = document.querySelector(`.nav-item[href="${path}"]`);
    if (nav) nav.classList.add("active");

    // if (typeof this.onRouteChange === "function")
    //   this.onRouteChange({ path, viewId: nextViewId });

    // if (typeof this.onRouteChange === "function") {
    //   requestAnimationFrame(() => {
    //     this.onRouteChange({ path, viewId: nextViewId });
    //   });
    // }

    // if (typeof this.onRouteChange === "function") {
    //   if (this._routeRaf) cancelAnimationFrame(this._routeRaf);
    //   this._routeRaf = requestAnimationFrame(() => {
    //     this.onRouteChange({ path, viewId: nextViewId });
    //     this._routeRaf = null;
    //   });
    // }

    if (typeof this.onRouteChange === "function") {
      if (this._routeRaf) cancelAnimationFrame(this._routeRaf);

      this._routeRaf = requestAnimationFrame(async () => {
        // يضمن إن الـ paint بتاع تفعيل الـ section حصل
        await Promise.resolve();

        this.onRouteChange({ path, viewId: nextViewId });
        this._routeRaf = null;
      });
    }
  }
}
