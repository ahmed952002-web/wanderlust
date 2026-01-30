// Overview: Implements the dashboard view where the user chooses a
// destination and year. It fetches available countries, capital cities
// and detailed country information, updates the global selection state,
// and displays country statistics and live clocks. It also shows counts
// of saved plans.
import { BaseView } from "./baseView.js";
import { $, setLoading, toast, formatNumber } from "../core/utils.js";

export class DashboardView extends BaseView {
  constructor(deps) {
    super(deps);
    this.el = document.getElementById("dashboard-view");

    // Live clock: keep one interval per selected timezone
    this._clockTimer = null;
    this._clockTimeZone = null;
    this._clockOffsetSeconds = null;
  }

  /**
   * Perform one‑time setup for the dashboard. Loads the list of countries
   * and then populates the city selector. Attaches event handlers for
   * changing country/city/year, exploring the selected destination and
   * clearing the selection. Subscribes to plans changes to update
   * saved counts and to state changes to re‑render.
   */
  async mount() {
    if (this._mounted) return;
    super.mount();

    // Populate countries once
    await this._loadCountries();

    // Populate city selector based on current country
    const initialCountry = String($("#global-country")?.value || "").trim();
    if (initialCountry) await this._loadCitiesForCountry(initialCountry);

    $("#global-country")?.addEventListener("change", async (e) => {
      const code = String(e?.target?.value || "").trim();
      await this._loadCitiesForCountry(code);
    });

    $("#global-search-btn")?.addEventListener("click", () => this._onExplore());

    $("#clear-selection-btn")?.addEventListener("click", () => {
      this.state.clearSelection();
      toast("Selection cleared", "info");
    });

    // Keep stats in sync with plans
    this.plans.onChange(() => this._renderSavedCount());
    this._renderSavedCount();

    // React to selection change
    this.state.onChange(() => this.render());
  }

  async _loadCountries() {
    // Fetch the list of available countries from the API or its fallback
    // and populate the country `<select>` element. Handles errors and
    // shows a toast notification on failure. Uses the loading overlay
    // while the request is in flight.
    const select = $("#global-country");
    if (!select) return;

    try {
      setLoading(true, "Loading countries...");

      let countries = await this.api.getAvailableCountries();

      // Fallback: if API returns nothing, also try RestCountries
      if (!Array.isArray(countries) || !countries.length) {
        countries = await this.api.getCountriesFallbackFromRestCountries();
      }

      // Render
      select.innerHTML = '<option value="">Select Country</option>';
      const sorted = [...countries].sort((a, b) =>
        a.name.localeCompare(b.name),
      );
      for (const c of sorted) {
        const opt = document.createElement("option");
        opt.value = c.countryCode;
        opt.textContent = `${c.countryCode} ${c.name}`;
        select.appendChild(opt);
      }
    } catch (e) {
      console.warn("Nager failed, switching to RestCountries fallback", e);
      try {
        const countries =
          await this.api.getCountriesFallbackFromRestCountries();
        select.innerHTML = '<option value="">Select Country</option>';
        for (const c of countries) {
          const opt = document.createElement("option");
          opt.value = c.countryCode;
          opt.textContent = `${c.countryCode} ${c.name}`;
          select.appendChild(opt);
        }
      } catch (e2) {
        console.error(e2);
        toast("Failed to load countries", "error");
      }
    } finally {
      setLoading(false);
    }
  }

  async _loadCitiesForCountry(countryCode) {
    // Populate the city selector with the capital(s) of the selected
    // country. Also adds an “Add city…” option allowing the user to
    // type a custom city name. If the API call fails, still provides
    // a custom option so the workflow can continue.
    const citySelect = $("#global-city");
    if (!citySelect) return;

    citySelect.innerHTML = '<option value="">Select City</option>';
    citySelect.disabled = true;

    if (!countryCode) return;

    try {
      // RestCountries gives capital list (good default)
      const info = await this.api.getCountryInfo(countryCode);
      const capitals = Array.isArray(info?.capital)
        ? info.capital.filter(Boolean)
        : [];

      for (const c of capitals) {
        const opt = document.createElement("option");
        opt.value = c;
        opt.textContent = c;
        citySelect.appendChild(opt);
      }

      const addOpt = document.createElement("option");
      addOpt.value = "__custom__";
      addOpt.textContent = "Add city…";
      citySelect.appendChild(addOpt);

      citySelect.disabled = false;

      // Auto-select first capital when available
      if (capitals.length) citySelect.value = capitals[0];

      // Handle “Add city…”
      citySelect.onchange = () => {
        if (citySelect.value !== "__custom__") return;
        const custom = window
          .prompt("Enter city name (for events search):", "")
          ?.trim();
        if (!custom) {
          citySelect.value = capitals[0] || "";
          return;
        }
        const opt = document.createElement("option");
        opt.value = custom;
        opt.textContent = custom;
        citySelect.insertBefore(opt, addOpt);
        citySelect.value = custom;
      };
    } catch (e) {
      console.error(e);

      // Keep it enabled with at least custom option
      const addOpt = document.createElement("option");
      addOpt.value = "__custom__";
      addOpt.textContent = "Add city…";
      citySelect.appendChild(addOpt);
      citySelect.disabled = false;

      citySelect.onchange = () => {
        if (citySelect.value !== "__custom__") return;
        const custom = window
          .prompt("Enter city name (for events search):", "")
          ?.trim();
        if (!custom) {
          citySelect.value = "";
          return;
        }
        const opt = document.createElement("option");
        opt.value = custom;
        opt.textContent = custom;
        citySelect.insertBefore(opt, addOpt);
        citySelect.value = custom;
      };
    }
  }

  async _onExplore() {
    // Called when the user clicks the “Explore” button. Validates that
    // a country and city are selected then fetches detailed country
    // information (including coordinates, currencies, etc.), as well as
    // timezone and UTC offset via the weather API. Updates the global
    // selection state with the gathered data and notifies the user via
    // toast when the destination is updated or fails.
    const countryCode = String($("#global-country")?.value || "").trim();
    const city = String($("#global-city")?.value || "").trim();
    const year = Number($("#global-year")?.value || new Date().getFullYear());

    if (!countryCode) {
      toast("Please select a country", "warning");
      return;
    }
    if (!city || city === "__custom__") {
      toast("Please select a city", "warning");
      return;
    }

    try {
      setLoading(true, "Fetching destination details...");

      const info = await this.api.getCountryInfo(countryCode);

      const commonName = info?.name?.common || countryCode;
      const officialName = info?.name?.official || commonName;
      const region = info?.region || "";
      const subregion = info?.subregion || "";
      const population = info?.population;
      const area = info?.area;
      const capital = Array.isArray(info?.capital) ? info.capital[0] : "";

      // coords: prefer capitalInfo.latlng then latlng
      const coords = Array.isArray(info?.capitalInfo?.latlng)
        ? info.capitalInfo.latlng
        : Array.isArray(info?.latlng)
          ? info.latlng
          : null;

      const lat = coords ? Number(coords[0]) : null;
      const lon = coords ? Number(coords[1]) : null;

      const flagPng = info?.flags?.png || "";
      const timezones = Array.isArray(info?.timezones) ? info.timezones : [];
      const currencies = info?.currencies ? Object.keys(info.currencies) : [];
      const currencyCode = currencies[0] || "";

      // Get real timezone from Weather API (Open-Meteo)
      let tzName = "";
      let utcOffsetSeconds = null;
      if (Number.isFinite(lat) && Number.isFinite(lon)) {
        try {
          const w = await this.api.getWeather({ lat, lon });
          tzName = w?.timezone || "";
          utcOffsetSeconds = Number.isFinite(w?.utc_offset_seconds)
            ? w.utc_offset_seconds
            : null;
        } catch {
          // fallback: keep empty (we'll still show something)
        }
      }

      // Extras used by the dashboard design
      const continents = Array.isArray(info?.continents) ? info.continents : [];
      const borders = Array.isArray(info?.borders) ? info.borders : [];
      const maps = info?.maps || {};
      const weekStart = info?.startOfWeek || "";
      const drivingSide = info?.car?.side || "";
      const callingCode = info?.idd?.root
        ? `${info.idd.root}${Array.isArray(info.idd.suffixes) && info.idd.suffixes.length ? info.idd.suffixes[0] : ""}`
        : "";

      this.state.setSelection({
        countryCode,
        countryName: commonName,
        city,
        year,
        lat,
        lon,
        currencyCode,
        flagPng,
        timezones,
        tzName,
        utcOffsetSeconds,
        _countryInfo: {
          officialName,
          region,
          subregion,
          population,
          area,
          capital,
          continents,
          borders,
          maps,
          weekStart,
          drivingSide,
          callingCode,
          languages: info?.languages,
          currencies: info?.currencies,
        },
      });

      toast("Destination updated", "success");
    } catch (e) {
      console.error(e);
      toast("Failed to fetch country info", "error");
    } finally {
      setLoading(false);
    }
  }

  _renderSavedCount() {
    // Update the dashboard's saved count card and the sidebar badge
    // based on the number of items in plans storage.
    const count = this.plans.count();
    $("#stat-saved").textContent = String(count);
    const badge = $("#plans-count");
    if (badge) {
      badge.textContent = String(count);
      badge.classList.toggle("hidden", count === 0);
    }
  }

  async render() {
    // Render dynamic dashboard content whenever the selection or plans
    // change. Updates the selected destination header, country info
    // section, live local clock and holiday stats.
    const sel = this.state.getSelection();

    // Selected destination header
    const flag = $("#selected-country-flag");
    if (flag && sel.countryCode) {
      flag.src = `https://flagcdn.com/w80/${sel.countryCode.toLowerCase()}.png`;
      flag.alt = sel.countryName || sel.countryCode;
    }
    $("#selected-country-name")?.replaceChildren(
      document.createTextNode(sel.countryName || "Select a country"),
    );
    $("#selected-city-name")?.replaceChildren(
      document.createTextNode(sel.city ? `• ${sel.city}` : ""),
    );

    // Country info section
    const info = sel._countryInfo;
    if (sel.countryCode && info) {
      const flagEl = $("#country-info-flag");
      if (flagEl) {
        flagEl.src = `https://flagcdn.com/w160/${sel.countryCode.toLowerCase()}.png`;
        flagEl.alt = sel.countryName || sel.countryCode;
      }

      $("#country-info-common")?.replaceChildren(
        document.createTextNode(sel.countryName || sel.countryCode),
      );
      $("#country-info-official")?.replaceChildren(
        document.createTextNode(info.officialName || "—"),
      );

      const regionEl = document.querySelector("#country-info-region");
      if (regionEl) {
        regionEl.innerHTML =
          `<i class="fa-solid fa-location-dot"></i> ` +
          `${info.region || "-"}${info.subregion ? ` • ${info.subregion}` : ""}`;
      }

      // ✅ Live local time (timezone-aware)
      this._syncClock(sel);

      // Grid details
      const pop = info.population != null ? formatNumber(info.population) : "—";
      const area = info.area != null ? `${formatNumber(info.area)} km²` : "—";
      const continent = info.continents?.[0] || info.region || "—";
      const calling = info.callingCode || "—";
      const driving = info.drivingSide
        ? String(info.drivingSide).replace(/^./, (c) => c.toUpperCase())
        : "—";
      const weekStart = info.weekStart
        ? String(info.weekStart).replace(/^./, (c) => c.toUpperCase())
        : "—";

      $("#country-info-capital")?.replaceChildren(
        document.createTextNode(info.capital || "—"),
      );
      $("#country-info-population")?.replaceChildren(
        document.createTextNode(pop),
      );
      $("#country-info-area")?.replaceChildren(document.createTextNode(area));
      $("#country-info-continent")?.replaceChildren(
        document.createTextNode(continent),
      );
      $("#country-info-calling")?.replaceChildren(
        document.createTextNode(calling),
      );
      $("#country-info-driving")?.replaceChildren(
        document.createTextNode(driving),
      );
      $("#country-info-weekstart")?.replaceChildren(
        document.createTextNode(weekStart),
      );

      // Extras: currencies
      const curWrap = $("#country-info-currencies");
      if (curWrap) {
        curWrap.innerHTML = "";
        const currencies = info.currencies || {};
        const entries = Object.entries(currencies);
        if (!entries.length) {
          curWrap.innerHTML = '<span class="extra-tag">—</span>';
        } else {
          for (const [code, obj] of entries) {
            const name = obj?.name ? String(obj.name) : code;
            const sym = obj?.symbol ? ` ${obj.symbol}` : "";
            const tag = document.createElement("span");
            tag.className = "extra-tag";
            tag.textContent = `${name} (${code}${sym})`;
            curWrap.appendChild(tag);
          }
        }
      }

      // Extras: languages
      const langWrap = $("#country-info-languages");
      if (langWrap) {
        langWrap.innerHTML = "";
        const langs = info.languages ? Object.values(info.languages) : [];
        if (!langs.length) {
          langWrap.innerHTML = '<span class="extra-tag">—</span>';
        } else {
          for (const l of langs) {
            const tag = document.createElement("span");
            tag.className = "extra-tag";
            tag.textContent = String(l);
            langWrap.appendChild(tag);
          }
        }
      }

      // Extras: neighbors
      const nbWrap = $("#country-info-neighbors");
      if (nbWrap) {
        nbWrap.innerHTML = "";
        const borders = Array.isArray(info.borders) ? info.borders : [];
        if (!borders.length) {
          nbWrap.innerHTML = '<span class="extra-tag">—</span>';
        } else {
          for (const b of borders) {
            const tag = document.createElement("span");
            tag.className = "extra-tag border-tag";
            tag.textContent = String(b);
            nbWrap.appendChild(tag);
          }
        }
      }

      // Map link
      const mapLink = $("#country-info-maps");
      if (mapLink && info.maps?.googleMaps) {
        mapLink.href = info.maps.googleMaps;
      }
    }

    // Stats: holidays count for selected year/country
    if (sel.countryCode && sel.year) {
      try {
        const holidays = await this.api.getPublicHolidays(
          sel.year,
          sel.countryCode,
        );
        $("#stat-holidays").textContent = String(
          Array.isArray(holidays) ? holidays.length : 0,
        );
      } catch {
        // ignore
      }
    }
  }

  // ----- Live local clock (destination timezone) -----
  _syncClock(sel) {
    // Synchronize the dashboard's live clock to the selected destination.
    // Determines whether to restart the interval based on timezone or
    // offset changes and falls back to a local clock if none are known.
    const tzName = sel?.tzName || "";
    const offsetSeconds = Number.isFinite(sel?.utcOffsetSeconds)
      ? sel.utcOffsetSeconds
      : null;

    // Label: prefer UTC offset from Open-Meteo; else fallback to RestCountries timezone string
    const label =
      offsetSeconds != null
        ? this._formatUtcOffset(offsetSeconds)
        : Array.isArray(sel?.timezones) && sel.timezones.length
          ? sel.timezones[0]
          : "";

    $("#country-local-timezone")?.replaceChildren(
      document.createTextNode(label || ""),
    );

    // If we have a real IANA timezone (ex: "America/Santiago"), render a correct ticking clock
    if (
      tzName &&
      (this._clockTimeZone !== tzName ||
        this._clockOffsetSeconds !== offsetSeconds)
    ) {
      this._stopClock();
      this._clockTimeZone = tzName;
      this._clockOffsetSeconds = offsetSeconds;
      this._startClock(tzName);
      return;
    }

    // If no timezone, at least show a ticking local time (fallback)
    if (!this._clockTimer) {
      this._startClock(null);
    }
  }

  _startClock(timeZoneOrNull) {
    // Start or restart the periodic clock used in the dashboard. Accepts
    // a timezone string or null to use the device timezone. Clears any
    // existing interval via `_stopClock` before starting a new one.
    const tick = () => {
      const el = $("#country-local-time");
      if (!el) return;

      try {
        const fmt = new Intl.DateTimeFormat(undefined, {
          hour: "2-digit",
          minute: "2-digit",
          second: "2-digit",
          hour12: true,
          timeZone: timeZoneOrNull || undefined,
        });
        el.replaceChildren(document.createTextNode(fmt.format(new Date())));
      } catch {
        // In case Intl timezone fails for some reason
        el.replaceChildren(
          document.createTextNode(
            new Date().toLocaleTimeString([], {
              hour: "2-digit",
              minute: "2-digit",
              second: "2-digit",
            }),
          ),
        );
      }
    };

    tick();
    this._clockTimer = window.setInterval(tick, 1000);
  }

  _stopClock() {
    // Stop the dashboard's live clock interval if running.
    if (this._clockTimer) {
      clearInterval(this._clockTimer);
      this._clockTimer = null;
    }
  }

  _formatUtcOffset(offsetSeconds) {
    // Format a numeric UTC offset (in seconds) into a string like
    // 'UTC+02:00'. Used when the weather API provides an offset but
    // no IANA timezone.
    const sign = offsetSeconds >= 0 ? "+" : "-";
    const abs = Math.abs(offsetSeconds);
    const h = Math.floor(abs / 3600);
    const m = Math.floor((abs % 3600) / 60);
    const hh = String(h).padStart(2, "0");
    const mm = String(m).padStart(2, "0");
    return `UTC${sign}${hh}:${mm}`;
  }
}
