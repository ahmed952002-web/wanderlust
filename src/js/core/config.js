// Overview: Centralized configuration constants used throughout the app.
// Contains base URLs for each 3rd‑party API (Nager.Date, RestCountries,
// Open‑Meteo, Ticketmaster, ExchangeRate, Sunrise‑Sunset) as well as
// the relevant API keys and a local storage key for saved plans.
//
// Why: Keeping all configuration values in one place makes it easy to
// update endpoints or keys without searching through the codebase.
export const CONFIG = {
  // Nager.Date
  NAGER_BASE: "https://date.nager.at/api/v3",

  // Rest Countries
  RESTCOUNTRIES_BASE: "https://restcountries.com/v3.1",

  // Open-Meteo
  OPEN_METEO_BASE: "https://api.open-meteo.com/v1/forecast",

  // Ticketmaster
  TICKETMASTER_BASE: "https://app.ticketmaster.com/discovery/v2",
  TICKETMASTER_KEY: "VwECw2OiAzxVzIqnwmKJUG41FbeXJk1y",

  // ExchangeRate-API
  EXCHANGE_BASE: "https://v6.exchangerate-api.com/v6",
  EXCHANGE_KEY: "8304452d02b085b2d1ba881a",

  // Sunrise-Sunset
  SUN_BASE: "https://api.sunrise-sunset.org/json",

  // Local storage key
  PLANS_KEY: "wanderlust_plans_v1",
};
