// Overview: Entry point for the Wanderlust single‑page application.
// This module bootstraps the entire app by creating instances of
// API, state, plans storage, header controller and the individual view classes.
// It then wires up a router to handle client‑side navigation and ensures
// that the appropriate view renders whenever the route changes.
//
// Why: Separating the bootstrap logic into its own module makes it clear
// where the application starts. All dependencies are created once here
// and passed down to other modules.
//
// Step-by-step:
// 1. Import all required classes and utilities from the core and views directories.
// 2. Instantiate shared services like `ApiService`, `AppState` and `PlansStorage`.
// 3. Create a `HeaderController` to manage the top header UI and mount it.
// 4. Construct each view (Dashboard, Holidays, Events, etc.) passing shared services.
// 5. Define a route mapping between URL paths and section IDs inside the HTML.
// 6. Create the `Router`, supplying the map and an `onRouteChange` callback that mounts
//    all views (once) and calls the `render` method on the active view.
// 7. Add event listeners for the mobile sidebar toggles so the menu opens and closes.
// 8. Finally, call `router.init()` to start listening for navigation events and render
//    the initial view based on the current URL.
import { ApiService } from "./core/apiService.js";
import { AppState } from "./core/state.js";
import { PlansStorage } from "./core/plansStorage.js";
import { Router } from "./core/router.js";
import { $ } from "./core/utils.js";
import { HeaderController } from "./core/headerController.js";

import { DashboardView } from "./views/dashboardView.js";
import { HolidaysView } from "./views/holidaysView.js";
import { EventsView } from "./views/eventsView.js";
import { WeatherView } from "./views/weatherView.js";
import { LongWeekendsView } from "./views/longWeekendsView.js";
import { CurrencyView } from "./views/currencyView.js";
import { SunTimesView } from "./views/sunTimesView.js";
import { PlansView } from "./views/plansView.js";

// --- App bootstrap (Vanilla JS OOP + Modules) ---

const api = new ApiService();
const state = new AppState();
const plans = new PlansStorage();

const header = new HeaderController({ state, plans });
header.mount();

const views = {
  dashboard: new DashboardView({ api, state, plans }),
  holidays: new HolidaysView({ api, state, plans }),
  events: new EventsView({ api, state, plans }),
  weather: new WeatherView({ api, state, plans }),
  longWeekends: new LongWeekendsView({ api, state, plans }),
  currency: new CurrencyView({ api, state, plans }),
  sunTimes: new SunTimesView({ api, state, plans }),
  plans: new PlansView({ api, state, plans }),
};

// Map routes -> section ids
const routes = {
  "/dashboard": "dashboard-view",
  "/holidays": "holidays-view",
  "/events": "events-view",
  "/weather": "weather-view",
  "/long-weekends": "long-weekends-view",
  "/currency": "currency-view",
  "/sun-times": "sun-times-view",
  "/plans": "my-plans-view",
};

const router = new Router({
  routes,
  onRouteChange: async ({ path }) => {
    // Update header title/subtitle (best-effort)
    const titles = {
      "/dashboard": ["Dashboard", "Pick a destination and start planning."],
      "/holidays": ["Holidays", "Explore public holidays around the world."],
      "/events": ["Events", "Find concerts, sports, and entertainment"],
      "/weather": ["Weather", "Check forecasts for any destination."],
      "/long-weekends": [
        "Long Weekends",
        "Find the perfect mini-trip opportunities",
      ],
      "/currency": ["Currency", "Convert currencies with live exchange rates."],
      "/sun-times": ["Sun Times", "Check sunrise and sunset times worldwide."],
      "/plans": ["My Plans", "Your saved holidays and events."],
    };
    const [t, s] = titles[path] || ["Wanderlust", ""];
    $("#page-title") && ($("#page-title").textContent = t);
    $("#page-subtitle") && ($("#page-subtitle").textContent = s);

    // Mount all views once (they decide whether to render)
    await views.dashboard.mount();
    views.holidays.mount();
    views.events.mount();
    views.weather.mount();
    views.longWeekends.mount();
    views.currency.mount();
    views.sunTimes.mount();
    views.plans.mount();

    // Render active view
    if (path === "/dashboard") views.dashboard.render();
    if (path === "/holidays") views.holidays.render();
    if (path === "/events") views.events.render();
    if (path === "/weather") views.weather.render();
    if (path === "/long-weekends") views.longWeekends.render();
    if (path === "/currency") views.currency.render();
    if (path === "/sun-times") views.sunTimes.render();
    if (path === "/plans") views.plans.render();
  },
});

// Mobile sidebar
const mobileBtn = document.getElementById("mobile-menu-btn");
const sidebar = document.getElementById("sidebar");
const overlay = document.getElementById("sidebar-overlay");

function closeSidebar() {
  sidebar?.classList.remove("open");
  overlay?.classList.add("hidden");
}

mobileBtn?.addEventListener("click", () => {
  sidebar?.classList.toggle("open");
  overlay?.classList.toggle("hidden");
});

overlay?.addEventListener("click", closeSidebar);
document.addEventListener("click", (e) => {
  const a = e.target.closest(".nav-item");
  if (a) closeSidebar();
});

// Kickoff
router.init();
