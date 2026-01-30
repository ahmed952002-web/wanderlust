// Controlled static city dataset mapping ISO country codes to an array of
// popular city objects. Each city has a name along with latitude and
// longitude. Used by the dashboard to populate the city selector and
// by weather/sun times views to provide coordinates when RestCountries
// does not include them.

export const CITIES_BY_COUNTRY = {
  EG: [
    { name: "Cairo", lat: 30.0444, lon: 31.2357 },
    { name: "Alexandria", lat: 31.2001, lon: 29.9187 },
    { name: "Giza", lat: 30.0131, lon: 31.2089 },
    { name: "Sharm El-Sheikh", lat: 27.9158, lon: 34.3299 },
    { name: "Hurghada", lat: 27.2579, lon: 33.8116 },
  ],
  SA: [
    { name: "Riyadh", lat: 24.7136, lon: 46.6753 },
    { name: "Jeddah", lat: 21.4858, lon: 39.1925 },
    { name: "Mecca", lat: 21.3891, lon: 39.8579 },
    { name: "Medina", lat: 24.5247, lon: 39.5692 },
  ],
  AE: [
    { name: "Dubai", lat: 25.2048, lon: 55.2708 },
    { name: "Abu Dhabi", lat: 24.4539, lon: 54.3773 },
    { name: "Sharjah", lat: 25.3463, lon: 55.4209 },
  ],
  US: [
    { name: "New York", lat: 40.7128, lon: -74.006 },
    { name: "Los Angeles", lat: 34.0522, lon: -118.2437 },
    { name: "Chicago", lat: 41.8781, lon: -87.6298 },
    { name: "Miami", lat: 25.7617, lon: -80.1918 },
  ],
  GB: [
    { name: "London", lat: 51.5072, lon: -0.1276 },
    { name: "Manchester", lat: 53.4808, lon: -2.2426 },
    { name: "Birmingham", lat: 52.4862, lon: -1.8904 },
  ],
  FR: [
    { name: "Paris", lat: 48.8566, lon: 2.3522 },
    { name: "Marseille", lat: 43.2965, lon: 5.3698 },
    { name: "Lyon", lat: 45.764, lon: 4.8357 },
  ],
};
