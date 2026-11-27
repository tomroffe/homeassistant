/**
 * outdoor-sensors-card  (v1)
 * Same look as climate-overview-card and weather-forecast-card.
 *
 * Outdoor thermometers side by side (here: one on the house, one on the annex),
 * with the weather service's own reading for comparison.
 * - A tile per sensor: temperature with 1-hour trend, humidity and dew point,
 *   today's low and high, frost and condensation warnings, and flags for a low
 *   battery or no recent reading.
 * - Notes: how the sensors compare now, against the weather service, and time
 *   spent below 0° in the range.
 * - One graph: each sensor's temperature (solid) and humidity (dashed), the
 *   reference dotted. Hover or drag to read any time.
 * - Stats for the range: average difference, lowest, highest, and how far the
 *   first sensor reads from the reference on average.
 *
 * Config:
 *   type: custom:outdoor-sensors-card
 *   sensors:
 *     - name: House
 *       temperature: sensor.nexus_th_4_temperature
 *     - name: Annex
 *       icon: mdi:garage-variant
 *       temperature: sensor.annex_parking_sensor_temperature
 *   reference: sensor.bergholt_road_temperature   # optional
 *   reference_name: Google                        # optional, default its friendly name
 *   hours: 24
 *   ranges: [24, 72, 168]
 *   stale_minutes: 60      # flag a sensor with no reading for this long
 *
 * Per sensor only `temperature` is required. `humidity`, `dew_point` and
 * `battery` are found on the same device; set one to an entity to override it,
 * or to false to hide it. Also: name, icon, color.
 *
 * Install: copy to /config/www/outdoor-sensors-card.js and add the resource
 * /local/outdoor-sensors-card.js?v=1 (type: JavaScript module).
 */

const OS_POINTS = 168;
const OS_HOUR = 3600000;
const OS_REFRESH_MS = 5 * 60 * 1000;
const OS_COLORS = ["#4dd0e1", "#9ccc65", "#ffb74d", "#ce93d8"];
const OS_ICONS = ["mdi:home-thermometer-outline", "mdi:thermometer"];
const OS_REF_COLOR = "#90a4ae";
const OS_HUM_COLOR = "#42a5f5";

const OS_STYLE = `
  ha-card { padding: 12px; container-type: inline-size; }
  button { font: inherit; color: inherit; background: none; border: none; padding: 0; cursor: pointer; text-align: left; }
  button:focus-visible { outline: 2px solid var(--primary-color); outline-offset: 2px; }
  .panel { border-radius: 12px; background: color-mix(in srgb, var(--primary-text-color) 6%, transparent); }
  .title { font-size: 16px; font-weight: 500; padding: 2px 4px 10px; }
  .title[hidden] { display: none; }
  .disc {
    flex: none; width: 28px; height: 28px; border-radius: 50%; display: flex; align-items: center; justify-content: center;
    color: var(--c); background: color-mix(in srgb, var(--c) 20%, transparent);
  }
  .disc ha-icon { --mdc-icon-size: 17px; }

  .sites { display: grid; grid-template-columns: repeat(var(--n, 2), minmax(0, 1fr)); gap: 6px; }
  @container (max-width: 300px) { .sites { grid-template-columns: minmax(0, 1fr); } }
  .site { display: flex; flex-direction: column; min-width: 0; padding: 10px 12px; }
  .site:hover { background: color-mix(in srgb, var(--primary-text-color) 9%, transparent); }
  .site.stale .t-val, .site.stale .t-row { opacity: 0.5; }
  .t-head { display: flex; align-items: center; gap: 8px; min-width: 0; }
  .t-name { flex: 1; min-width: 0; font-size: 13px; color: var(--secondary-text-color); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .flags { display: flex; gap: 4px; flex: none; }
  .flag { display: flex; align-items: center; gap: 2px; font-size: 11px; padding: 1px 6px 1px 4px; border-radius: 8px; white-space: nowrap;
    color: var(--c); background: color-mix(in srgb, var(--c) 18%, transparent); }
  .flag ha-icon { --mdc-icon-size: 13px; }
  .t-main { display: flex; align-items: flex-end; justify-content: space-between; gap: 6px; margin-top: 8px; }
  .t-val { display: flex; align-items: flex-start; line-height: 1; }
  .t-val .v { font-size: 30px; font-weight: 400; font-variant-numeric: tabular-nums; }
  .t-val .u { font-size: 13px; margin: 3px 0 0 3px; color: var(--secondary-text-color); }
  .trend { display: flex; align-items: center; gap: 1px; font-size: 12px; color: var(--secondary-text-color); white-space: nowrap; font-variant-numeric: tabular-nums; }
  .trend ha-icon { --mdc-icon-size: 14px; }
  .t-row { display: flex; align-items: center; flex-wrap: wrap; gap: 0 4px; margin-top: 8px; font-size: 13px; white-space: nowrap; overflow: hidden; font-variant-numeric: tabular-nums; }
  .t-row ha-icon { --mdc-icon-size: 15px; color: ${OS_HUM_COLOR}; flex: none; }
  .t-row .dp { color: var(--secondary-text-color); }
  .t-row[hidden] { display: none; }
  .t-sub { font-size: 12px; color: var(--secondary-text-color); margin-top: 4px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; font-variant-numeric: tabular-nums; }
  .t-cond { display: flex; align-items: center; gap: 4px; margin-top: 6px; font-size: 12px; color: var(--c); white-space: nowrap; overflow: hidden; }
  .t-cond ha-icon { --mdc-icon-size: 14px; flex: none; }
  .t-cond span { overflow: hidden; text-overflow: ellipsis; }
  .t-cond[hidden] { display: none; }
  @container (max-width: 420px) {
    .flag .ft, .lh .tm, .t-row .sep { display: none; }
    .flag { padding: 1px 4px; }
  }

  .notes { margin-top: 6px; padding: 8px 12px; display: flex; flex-direction: column; gap: 5px; }
  .notes[hidden] { display: none; }
  .note { display: flex; align-items: flex-start; gap: 7px; font-size: 13px; line-height: 1.35; font-variant-numeric: tabular-nums; }
  .note ha-icon { --mdc-icon-size: 16px; color: var(--c); flex: none; margin-top: 1px; }

  .chart { margin-top: 6px; padding: 10px 12px 8px; }
  .top { display: flex; align-items: flex-start; justify-content: space-between; gap: 8px; min-height: 28px; }
  .legend { display: flex; flex-wrap: wrap; align-items: center; gap: 2px 12px; padding-top: 5px; font-size: 12px; color: var(--secondary-text-color); min-width: 0; }
  .lg { display: flex; align-items: center; gap: 5px; white-space: nowrap; font-variant-numeric: tabular-nums; }
  .lg b { font-weight: 500; color: var(--primary-text-color); }
  .when { color: var(--primary-text-color); font-weight: 500; }
  .sw { width: 10px; height: 3px; border-radius: 2px; background: var(--c); }
  .sw.dot { background: repeating-linear-gradient(90deg, var(--c) 0 2px, transparent 2px 4px); }
  .ranges { display: flex; flex: none; padding: 2px; border-radius: 10px; background: color-mix(in srgb, var(--primary-text-color) 6%, transparent); }
  .ranges button { color: var(--secondary-text-color); font-size: 12px; padding: 3px 8px; border-radius: 8px; }
  .ranges button[aria-pressed="true"] { background: color-mix(in srgb, var(--primary-text-color) 12%, transparent); color: var(--primary-text-color); }

  .plot { position: relative; height: 146px; margin-top: 8px; padding: 0 30px; touch-action: pan-y; cursor: crosshair; user-select: none; -webkit-user-select: none; }
  .plot svg { display: block; width: 100%; height: 130px; overflow: visible; }
  .grid line { stroke: color-mix(in srgb, var(--primary-text-color) 8%, transparent); vector-effect: non-scaling-stroke; }
  .grid line.zero { stroke: #64b5f6; stroke-dasharray: 3 3; opacity: 0.6; }
  .ln { fill: none; vector-effect: non-scaling-stroke; stroke-linejoin: round; stroke-linecap: round; stroke-width: 2; }
  .ln.hum { stroke-width: 1.25; stroke-dasharray: 4 3; opacity: 0.5; }
  .ln.ref { stroke-width: 1.5; stroke-dasharray: 1 3; opacity: 0.9; }
  .cursor { position: absolute; top: 0; height: 130px; width: 1px; background: var(--primary-text-color); opacity: 0.5; pointer-events: none; display: none; }
  .plot.scrub .cursor { display: block; }
  .ax { position: absolute; font-size: 11px; line-height: 1; font-variant-numeric: tabular-nums; pointer-events: none; color: var(--secondary-text-color); }
  .ax.l { left: 0; } .ax.r { right: 0; text-align: right; color: ${OS_HUM_COLOR}; }
  .ax.t { top: 0; } .ax.b { top: 120px; }
  .ax.z { left: 0; color: #64b5f6; transform: translateY(-50%); }
  .times { position: absolute; left: 30px; right: 30px; bottom: 0; display: flex; justify-content: space-between; font-size: 11px; color: var(--secondary-text-color); pointer-events: none; }
  .msg { padding: 28px 0; text-align: center; font-size: 13px; color: var(--secondary-text-color); }

  .stats { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 6px; margin-top: 6px; }
  @container (min-width: 520px) { .stats { grid-template-columns: repeat(var(--n, 4), minmax(0, 1fr)); } }
  .stat { display: flex; flex-direction: column; min-width: 0; padding: 8px 10px; }
  .s-head { display: flex; align-items: center; gap: 5px; font-size: 12px; color: var(--secondary-text-color); min-width: 0; }
  .s-head ha-icon { --mdc-icon-size: 15px; color: var(--c); flex: none; }
  .s-head span { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .s-val { margin-top: 5px; font-size: 18px; line-height: 1.1; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; font-variant-numeric: tabular-nums; }
  .s-sub { font-size: 11px; color: var(--secondary-text-color); margin-top: 3px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; font-variant-numeric: tabular-nums; }
`;

class OutdoorSensorsCard extends HTMLElement {
  static getStubConfig(hass) {
    const ids = Object.keys(hass?.states || {}).filter(
      (id) => id.startsWith("sensor.") && hass.states[id].attributes.device_class === "temperature"
    );
    return { sensors: (ids.length ? ids.slice(0, 2) : ["sensor.outside_temperature"]).map((id) => ({ temperature: id })) };
  }

  setConfig(config) {
    const list = Array.isArray(config?.sensors) ? config.sensors : [];
    if (!list.length) throw new Error("Add sensors: a list with a temperature entity for each");
    this._sites = list.map((s, i) => {
      const o = typeof s === "string" ? { temperature: s } : s || {};
      if (!o.temperature) throw new Error(`Sensor ${i + 1} needs a temperature entity`);
      return {
        i,
        cfg: o,
        temperature: o.temperature,
        name: o.name || o.temperature,
        color: o.color || OS_COLORS[i % OS_COLORS.length],
        icon: o.icon || OS_ICONS[Math.min(i, OS_ICONS.length - 1)],
        humidity: null,
        dew: null,
        battery: null,
        sib: [],
      };
    });
    this._config = { hours: 24, ranges: [24, 72, 168], stale_minutes: 60, ...config };
    this._hours = Number(this._config.hours) || 24;
    this._ref = this._config.reference || null;
    this._data = null;
    this._error = null;
    this._fetchedAt = 0;
    this._scrub = null;
    this._regKey = undefined;
    this._lastKey = null;
    if (!this.shadowRoot) this.attachShadow({ mode: "open" });
    this._render();
    if (this._hass) this.hass = this._hass;
  }

  set hass(hass) {
    this._hass = hass;
    if (!this._els) return;
    this._resolve();
    if (!this._loading && Date.now() - this._fetchedAt > OS_REFRESH_MS) this._fetch();
    // Repaint when a watched state changes, or every minute so "no reading" flags age
    const key = this._watch.map((id) => hass.states[id]);
    const same = this._lastKey && key.length === this._lastKey.length && key.every((s, i) => s === this._lastKey[i]);
    if (same && Date.now() - (this._paintedAt || 0) < 60000) return;
    this._lastKey = key;
    this._paintNow();
  }

  getCardSize() {
    return 9;
  }

  getGridOptions() {
    return { columns: 12, min_columns: 6 };
  }

  /* ---------- layout ---------- */

  _render() {
    this.shadowRoot.innerHTML = `
      <style>${OS_STYLE}</style>
      <ha-card>
        <div class="title"></div>
        <div class="sites"></div>
        <div class="panel notes"></div>
        <div class="panel chart">
          <div class="top"><div class="legend"></div><div class="ranges" role="group" aria-label="Time range"></div></div>
          <div class="body"><div class="msg">Loading history…</div></div>
        </div>
        <div class="stats"></div>
      </ha-card>`;
    const $ = (s) => this.shadowRoot.querySelector(s);
    this._els = { title: $(".title"), sites: $(".sites"), notes: $(".notes"), legend: $(".legend"), ranges: $(".ranges"), body: $(".body"), stats: $(".stats") };
    this._els.title.textContent = this._config.title || "";
    this._els.title.hidden = !this._config.title;
    this._els.sites.style.setProperty("--n", String(Math.min(this._sites.length, 3)));

    this._tiles = this._sites.map((s) => {
      const t = document.createElement("button");
      t.className = "panel site";
      t.style.setProperty("--c", s.color);
      t.innerHTML = `
        <div class="t-head"><span class="disc"><ha-icon></ha-icon></span><span class="t-name"></span><span class="flags"></span></div>
        <div class="t-main"><div class="t-val"><span class="v">–</span><span class="u"></span></div><span class="trend"></span></div>
        <div class="t-row"><ha-icon icon="mdi:water-percent"></ha-icon><span class="hu"></span><span class="sep">·</span><span class="dp"></span></div>
        <div class="t-sub lh"></div>
        <div class="t-cond"><ha-icon></ha-icon><span></span></div>`;
      t.querySelector(".disc ha-icon").setAttribute("icon", s.icon);
      t.addEventListener("click", () => this._moreInfo(s.temperature));
      this._els.sites.append(t);
      const q = (sel) => t.querySelector(sel);
      return {
        el: t, name: q(".t-name"), flags: q(".flags"), v: q(".v"), u: q(".u"), trend: q(".trend"), row: q(".t-row"),
        hu: q(".hu"), sep: q(".sep"), dp: q(".dp"), lh: q(".lh"), cond: q(".t-cond"), condIcon: q(".t-cond ha-icon"), condText: q(".t-cond span"),
      };
    });

    for (const hrs of this._config.ranges) {
      const b = document.createElement("button");
      b.textContent = hrs % 24 === 0 && hrs > 24 ? `${hrs / 24} d` : `${hrs} h`;
      b.setAttribute("aria-pressed", String(hrs === this._hours));
      b.addEventListener("click", () => {
        if (hrs === this._hours) return;
        this._hours = hrs;
        this._els.ranges.querySelectorAll("button").forEach((x) => x.setAttribute("aria-pressed", String(x === b)));
        this._fetch();
      });
      this._els.ranges.append(b);
    }
  }

  /* ---------- entities ---------- */

  // Find humidity, dew point and battery on the same device as each temperature sensor
  _resolve() {
    const h = this._hass;
    if (this._regKey === h.entities && Date.now() - (this._resolvedAt || 0) < 60000) return;
    this._regKey = h.entities;
    this._resolvedAt = Date.now();
    const reg = h.entities || {};
    const dc = (id) => h.states[id]?.attributes.device_class;
    for (const s of this._sites) {
      const c = s.cfg;
      const dev = reg[s.temperature]?.device_id;
      let sib = [];
      if (dev) {
        sib = Object.values(reg).filter((e) => e.device_id === dev && e.entity_id !== s.temperature).map((e) => e.entity_id);
      } else {
        const m = s.temperature.match(/^sensor\.(.+)_temperature$/);
        if (m) sib = Object.keys(h.states).filter((id) => id !== s.temperature && id.slice(id.indexOf(".") + 1).startsWith(`${m[1]}_`));
      }
      sib = sib.filter((id) => h.states[id]);
      s.sib = sib;
      const pick = (opt, ...tests) => {
        if (opt === false) return null;
        if (opt) return opt;
        for (const fn of tests) {
          const id = sib.find(fn);
          if (id) return id;
        }
        return null;
      };
      s.humidity = pick(c.humidity, (id) => id.startsWith("sensor.") && dc(id) === "humidity");
      s.dew = pick(c.dew_point, (id) => id.startsWith("sensor.") && /dew_?point/.test(id));
      s.battery = pick(
        c.battery,
        (id) => id.startsWith("binary_sensor.") && dc(id) === "battery",
        (id) => id.startsWith("sensor.") && dc(id) === "battery"
      );
      const fn = h.states[s.temperature]?.attributes.friendly_name;
      const dn = dev && (h.devices?.[dev]?.name_by_user || h.devices?.[dev]?.name);
      s.name = c.name || dn || (fn ? fn.replace(/\s*temperature$/i, "") : "") || s.temperature;
    }
    const rs = this._ref && h.states[this._ref];
    this._refName = this._config.reference_name || (rs?.attributes.friendly_name || "").replace(/\s*temperature$/i, "") || "Reference";
    this._watch = [
      ...new Set(
        this._sites.flatMap((s) => [s.temperature, s.humidity, s.dew, s.battery]).concat(this._ref || []).filter(Boolean)
      ),
    ];
  }

  /* ---------- helpers ---------- */

  _num(v) {
    if (v == null || v === "") return null;
    const n = Number(v);
    return Number.isFinite(n) ? n : null;
  }

  _val(id) {
    const st = id && this._hass.states[id];
    return st ? this._num(st.state) : null;
  }

  _fmt(v, d = 1) {
    return new Intl.NumberFormat(this._hass?.locale?.language, { minimumFractionDigits: d, maximumFractionDigits: d }).format(v);
  }

  _signed(v) {
    const r = Math.round(v * 10) / 10;
    return `${r > 0 ? "+" : r < 0 ? "−" : "±"}${this._fmt(Math.abs(r))}`;
  }

  _time(t, withDay) {
    const opts = { hour: "2-digit", minute: "2-digit" };
    if (withDay) opts.weekday = "short";
    return new Date(t).toLocaleString(this._hass?.locale?.language, opts);
  }

  _dur(ms) {
    const m = Math.round(ms / 60000);
    if (m < 60) return `${m}\u00a0min`;
    const h = Math.floor(m / 60);
    if (h >= 48) return `${Math.round(h / 24)}\u00a0days`;
    return m % 60 && h < 10 ? `${h}\u00a0h ${m % 60}\u00a0min` : `${h}\u00a0h`;
  }

  _midnight() {
    const d = new Date();
    d.setHours(0, 0, 0, 0);
    return d.getTime();
  }

  _dewPoint(t, rh) {
    if (t == null || rh == null || rh <= 0) return null;
    const a = 17.62;
    const b = 243.12;
    const g = Math.log(rh / 100) + (a * t) / (b + t);
    return (b * g) / (a - g);
  }

  _isF(id) {
    return /F/.test(this._hass.states[id]?.attributes.unit_of_measurement || "");
  }

  _toC(v, id) {
    return this._isF(id) ? ((v - 32) * 5) / 9 : v;
  }

  _lastSeen(s) {
    let t = 0;
    for (const id of [s.temperature, ...s.sib]) {
      const st = this._hass.states[id];
      if (!st) continue;
      const v = Date.parse(st.last_reported || st.last_updated || st.last_changed);
      if (Number.isFinite(v) && v > t) t = v;
    }
    return t || null;
  }

  _batteryLow(s) {
    const st = s.battery && this._hass.states[s.battery];
    if (!st) return null;
    if (s.battery.startsWith("binary_sensor.")) return st.state === "on" ? "Low" : null;
    const v = this._num(st.state);
    return v != null && v <= 15 ? `${Math.round(v)}%` : null;
  }

  _condition(t, dp, id) {
    if (t == null) return null;
    const c = this._toC(t, id);
    if (c <= 0) return { icon: "mdi:snowflake", color: "#64b5f6", text: "Freezing" };
    if (c <= 3) return { icon: "mdi:snowflake-alert", color: "#81d4fa", text: "Ground frost possible" };
    if (dp != null && t - dp <= (this._isF(id) ? 2 : 1)) return { icon: "mdi:weather-fog", color: "#4fc3f7", text: "Condensation likely" };
    if (c >= 28) return { icon: "mdi:white-balance-sunny", color: "#ff7043", text: "Hot" };
    return null;
  }

  _at(series, t) {
    let lo = 0;
    let hi = series.length - 1;
    let best = -1;
    while (lo <= hi) {
      const mid = (lo + hi) >> 1;
      if (series[mid].t <= t) {
        best = mid;
        lo = mid + 1;
      } else hi = mid - 1;
    }
    return best >= 0 ? series[best].v : null;
  }

  // Lowest and highest raw reading between from and to (plus the live value)
  _extremes(id, from, to) {
    const s = this._data?.series[id];
    if (!s) return null;
    const pts = s.filter((p) => p.t > from && p.t <= to && p.v != null);
    const first = this._at(s, from);
    if (first != null) pts.unshift({ t: from, v: first });
    const live = this._val(id);
    if (live != null && to >= Date.now() - 60000) pts.push({ t: Date.now(), v: live });
    if (!pts.length) return null;
    let lo = pts[0];
    let hi = pts[0];
    for (const p of pts) {
      if (p.v < lo.v) lo = p;
      if (p.v > hi.v) hi = p;
    }
    return { lo, hi };
  }

  /* ---------- data ---------- */

  async _fetch() {
    const h = this._hass;
    if (typeof h?.callWS !== "function") return;
    const ids = [
      ...new Set(this._sites.flatMap((s) => [s.temperature, s.humidity]).concat(this._ref || []).filter((id) => id && h.states[id])),
    ];
    if (!ids.length) {
      this._data = null;
      this._error = "none";
      this._fetchedAt = Date.now();
      this._paintChart();
      return;
    }
    const tok = (this._tok = (this._tok || 0) + 1);
    this._loading = true;
    const end = Date.now();
    const start = end - this._hours * OS_HOUR;
    // Always cover since midnight (today's low/high) and the last hour (trend)
    const from = Math.min(start, this._midnight(), end - 2 * OS_HOUR);
    try {
      const res = await h.callWS({
        type: "history/history_during_period",
        start_time: new Date(from).toISOString(),
        end_time: new Date(end).toISOString(),
        entity_ids: ids,
        minimal_response: true,
        no_attributes: true,
        significant_changes_only: false,
      });
      if (tok !== this._tok) return;
      const series = {};
      for (const id of ids) {
        series[id] = (res?.[id] || [])
          .map((e) => ({
            t: e.lu != null ? e.lu * 1000 : e.lc != null ? e.lc * 1000 : Date.parse(e.last_changed || e.last_updated),
            v: this._num(e.s ?? e.state),
          }))
          .filter((x) => Number.isFinite(x.t))
          .sort((a, b) => a.t - b.t);
      }
      const times = [];
      for (let i = 0; i < OS_POINTS; i++) times.push(start + ((end - start) * i) / (OS_POINTS - 1));
      const sampled = {};
      for (const id of ids) sampled[id] = times.map((t) => this._at(series[id], t));
      this._data = { start, end, times, series, sampled };
      this._error = null;
    } catch (err) {
      if (tok !== this._tok) return;
      console.warn("outdoor-sensors-card: could not load history", err);
      this._error = "fetch";
    } finally {
      if (tok === this._tok) {
        this._loading = false;
        this._fetchedAt = Date.now();
        this._paintChart();
        this._paintNow();
      }
    }
  }

  /* ---------- drawing ---------- */

  _paintNow() {
    if (!this._hass || !this._tiles) return;
    this._paintedAt = Date.now();
    this._paintTiles();
    this._paintNotes();
    this._paintStats();
    if (this._scrub == null) this._paintLegend(null);
  }

  _paintTiles() {
    const h = this._hass;
    const stale = (Number(this._config.stale_minutes) || 60) * 60000;
    const mid = this._midnight();
    this._sites.forEach((s, i) => {
      const t = this._tiles[i];
      const st = h.states[s.temperature];
      const v = st ? this._num(st.state) : null;
      t.name.textContent = s.name;
      t.el.title = `${s.name}: ${st ? h.formatEntityState?.(st) || st.state : "not found"}`;

      // Flags: low battery, no recent reading
      const flags = [];
      const bat = this._batteryLow(s);
      if (bat) flags.push(["mdi:battery-alert-variant-outline", "#ef5350", bat === "Low" ? "Battery" : bat]);
      const seen = this._lastSeen(s);
      const isStale = !!st && (v == null || (seen != null && Date.now() - seen > stale));
      if (isStale) flags.push(["mdi:clock-alert-outline", "#ffa726", seen ? this._dur(Date.now() - seen) : "Offline"]);
      t.flags.innerHTML = "";
      for (const [icon, color, text] of flags) {
        const f = document.createElement("span");
        f.className = "flag";
        f.style.setProperty("--c", color);
        f.title = icon.includes("battery") ? `Battery ${text === "Battery" ? "low" : text}` : `No reading for ${text}`;
        f.innerHTML = `<ha-icon icon="${icon}"></ha-icon><span class="ft"></span>`;
        f.querySelector("span").textContent = text;
        t.flags.append(f);
      }
      t.el.classList.toggle("stale", isStale);

      if (v == null) {
        t.v.textContent = "–";
        t.u.textContent = "";
        t.trend.textContent = "";
        t.row.hidden = true;
        t.lh.textContent = st ? `Unavailable${seen ? ` · last seen ${this._time(seen, Date.now() - seen > 20 * OS_HOUR)}` : ""}` : `Not found: ${s.temperature}`;
        t.cond.hidden = true;
        return;
      }
      t.v.textContent = this._fmt(v);
      t.u.textContent = st.attributes.unit_of_measurement || "°C";

      // 1-hour trend
      const ser = this._data?.series[s.temperature];
      const before = ser ? this._at(ser, Date.now() - OS_HOUR) : null;
      t.trend.innerHTML = "";
      if (before != null && !isStale) {
        const d = v - before;
        if (Math.abs(d) < 0.2) t.trend.textContent = "Steady";
        else {
          const ic = document.createElement("ha-icon");
          ic.setAttribute("icon", d > 0 ? "mdi:arrow-top-right" : "mdi:arrow-bottom-right");
          t.trend.append(ic, document.createTextNode(`${this._fmt(Math.abs(d))}° in 1 h`));
        }
      }

      // Humidity and dew point
      const hu = this._val(s.humidity);
      const dp = this._val(s.dew) ?? (this._isF(s.temperature) ? null : this._dewPoint(v, hu));
      t.row.hidden = hu == null && dp == null;
      t.hu.textContent = hu != null ? `${Math.round(hu)}%` : "";
      t.dp.textContent = dp != null ? `Dew point ${this._fmt(dp)}°` : "";
      t.dp.hidden = dp == null;
      t.sep.hidden = hu == null || dp == null;

      // Today's low and high
      const ex = this._extremes(s.temperature, mid, Date.now());
      t.lh.innerHTML = "";
      if (ex) {
        const part = (label, p) => {
          const tm = document.createElement("span");
          tm.className = "tm";
          tm.textContent = ` ${this._time(p.t)}`;
          return [document.createTextNode(`${label} ${this._fmt(p.v)}°`), tm];
        };
        t.lh.append(...part("Low", ex.lo), document.createTextNode(" · "), ...part("High", ex.hi));
        t.lh.title = `Today: low ${this._fmt(ex.lo.v)}° at ${this._time(ex.lo.t)}, high ${this._fmt(ex.hi.v)}° at ${this._time(ex.hi.t)}`;
      }

      const c = this._condition(v, dp, s.temperature);
      t.cond.hidden = !c;
      if (c) {
        t.cond.style.setProperty("--c", c.color);
        t.condIcon.setAttribute("icon", c.icon);
        t.condText.textContent = c.text;
      }
    });
  }

  _paintNotes() {
    const notes = [];
    const live = this._sites.map((s) => ({ s, v: this._val(s.temperature) })).filter((x) => x.v != null);
    if (live.length >= 2) {
      const [a, b] = live;
      const d = a.v - b.v;
      notes.push({
        icon: "mdi:compare-horizontal",
        color: a.s.color,
        text: Math.abs(d) < 0.3 ? `${a.s.name} and ${b.s.name} read the same` : `${a.s.name} is ${this._fmt(Math.abs(d))}° ${d > 0 ? "warmer" : "colder"} than ${b.s.name}`,
      });
    }
    const ref = this._val(this._ref);
    if (ref != null && live.length) {
      const parts = live.map((x) => `${x.s.name} ${this._signed(x.v - ref)}°`);
      notes.push({ icon: "mdi:weather-partly-cloudy", color: OS_REF_COLOR, text: `${this._refName} reads ${this._fmt(ref)}° · ${parts.join(", ")}` });
    }
    // Time below 0° in the range
    const d = this._data;
    if (d) {
      const step = (d.end - d.start) / (OS_POINTS - 1);
      const frost = this._sites
        .map((s) => {
          const freeze = this._isF(s.temperature) ? 32 : 0;
          const n = (d.sampled[s.temperature] || []).filter((v) => v != null && v < freeze).length;
          return { s, ms: n * step };
        })
        .filter((x) => x.ms >= 10 * 60000)
        .sort((a, b) => b.ms - a.ms);
      if (frost.length) {
        const range = this._hours % 24 === 0 && this._hours > 24 ? `${this._hours / 24}\u00a0days` : `${this._hours}\u00a0h`;
        notes.push({
          icon: "mdi:snowflake",
          color: "#64b5f6",
          text: `Below 0° for ${frost.map((x) => `${this._dur(x.ms)} at ${x.s.name}`).join(", ")} in the last ${range}`,
        });
      }
    }
    const el = this._els.notes;
    el.hidden = !notes.length;
    el.innerHTML = "";
    for (const n of notes) {
      const row = document.createElement("div");
      row.className = "note";
      row.style.setProperty("--c", n.color);
      row.innerHTML = `<ha-icon icon="${n.icon}"></ha-icon><span></span>`;
      row.querySelector("span").textContent = n.text;
      el.append(row);
    }
  }

  _paintStats() {
    const el = this._els.stats;
    const d = this._data;
    el.innerHTML = "";
    if (!d) return;
    const tiles = [];
    const multi = d.end - d.start > 26 * OS_HOUR;
    const avgDiff = (A, B) => {
      let sum = 0;
      let n = 0;
      let max = null;
      A.forEach((a, i) => {
        const b = B[i];
        if (a == null || b == null) return;
        sum += a - b;
        n++;
        if (max == null || Math.abs(a - b) > Math.abs(max)) max = a - b;
      });
      return n ? { avg: sum / n, max } : null;
    };

    const [a, b] = this._sites;
    if (b) {
      const r = avgDiff(d.sampled[a.temperature] || [], d.sampled[b.temperature] || []);
      if (r)
        tiles.push({
          icon: "mdi:compare-horizontal", color: a.color, label: "Difference", value: `${this._signed(r.avg)}°`,
          sub: `${a.name} ${r.avg >= 0 ? "warmer" : "colder"} · max ${this._signed(r.max)}°`, entity: a.temperature,
        });
    }

    let lo = null;
    let hi = null;
    for (const s of this._sites) {
      const ex = this._extremes(s.temperature, d.start, d.end);
      if (!ex) continue;
      if (!lo || ex.lo.v < lo.v) lo = { ...ex.lo, s };
      if (!hi || ex.hi.v > hi.v) hi = { ...ex.hi, s };
    }
    if (lo) tiles.push({ icon: "mdi:thermometer-low", color: "#64b5f6", label: "Lowest", value: `${this._fmt(lo.v)}°`, sub: `${this._sites.length > 1 ? `${lo.s.name} · ` : ""}${this._time(lo.t, multi)}`, entity: lo.s.temperature });
    if (hi) tiles.push({ icon: "mdi:thermometer-high", color: "#ff8a65", label: "Highest", value: `${this._fmt(hi.v)}°`, sub: `${this._sites.length > 1 ? `${hi.s.name} · ` : ""}${this._time(hi.t, multi)}`, entity: hi.s.temperature });

    if (this._ref && d.sampled[this._ref]) {
      const r = avgDiff(d.sampled[a.temperature] || [], d.sampled[this._ref]);
      if (r)
        tiles.push({
          icon: "mdi:weather-partly-cloudy", color: OS_REF_COLOR, label: `vs ${this._refName}`, value: `${this._signed(r.avg)}°`,
          sub: `${a.name} on average`, entity: this._ref,
        });
    }

    el.style.setProperty("--n", String(Math.max(tiles.length, 1)));
    for (const s of tiles) {
      const t = document.createElement("button");
      t.className = "panel stat";
      t.style.setProperty("--c", s.color);
      t.innerHTML = `<div class="s-head"><ha-icon></ha-icon><span></span></div><div class="s-val"></div><div class="s-sub"></div>`;
      t.querySelector("ha-icon").setAttribute("icon", s.icon);
      t.querySelector(".s-head span").textContent = s.label;
      t.querySelector(".s-val").textContent = s.value;
      t.querySelector(".s-sub").textContent = s.sub;
      t.addEventListener("click", () => this._moreInfo(s.entity));
      el.append(t);
    }
  }

  _paintLegend(idx) {
    const d = this._data;
    const el = this._els.legend;
    const at = (id) => (id ? (idx != null && d ? d.sampled[id]?.[idx] ?? null : this._val(id)) : null);
    el.innerHTML = "";
    const when = document.createElement("span");
    when.className = "lg when";
    when.textContent = idx != null && d ? this._time(d.times[idx], d.end - d.start > 26 * OS_HOUR) : "Now";
    el.append(when);
    const add = (color, cls, name, text) => {
      const s = document.createElement("span");
      s.className = "lg";
      s.style.setProperty("--c", color);
      s.innerHTML = `<span class="sw${cls}"></span><span class="n"></span><b></b>`;
      s.querySelector(".n").textContent = name;
      s.querySelector("b").textContent = text;
      el.append(s);
    };
    for (const s of this._sites) {
      const t = at(s.temperature);
      const hu = at(s.humidity);
      add(s.color, "", s.name, t == null ? "–" : `${this._fmt(t)}°${hu != null ? ` ${Math.round(hu)}%` : ""}`);
    }
    if (this._ref && this._hass.states[this._ref]) {
      const r = at(this._ref);
      add(OS_REF_COLOR, " dot", this._refName, r == null ? "–" : `${this._fmt(r)}°`);
    }
  }

  _paintChart() {
    const body = this._els.body;
    const d = this._data;
    if (this._error === "none") {
      body.innerHTML = `<div class="msg">Sensors not found.</div>`;
      return;
    }
    if (this._error || !d) {
      body.innerHTML = `<div class="msg">${this._error ? "Couldn't load history. Check that the recorder is running." : "Loading history…"}</div>`;
      return;
    }
    const W = 1000;
    const span = d.end - d.start;
    const x = (i) => ((i / (OS_POINTS - 1)) * W).toFixed(1);
    const tIds = this._sites.map((s) => s.temperature).concat(this._ref || []).filter((id) => d.sampled[id]);
    const temps = tIds.flatMap((id) => d.sampled[id].filter((v) => v != null));
    const hIds = this._sites.map((s) => s.humidity).filter((id) => id && d.sampled[id]);
    const hum = hIds.flatMap((id) => d.sampled[id].filter((v) => v != null));
    if (!temps.length && !hum.length) {
      body.innerHTML = `<div class="msg">No history yet for this period.</div>`;
      return;
    }
    const tLo = temps.length ? Math.floor(Math.min(...temps) - 0.5) : 0;
    const tHi = temps.length ? Math.ceil(Math.max(...temps) + 0.5) : 1;
    const hLo = hum.length ? Math.max(0, Math.floor(Math.min(...hum) - 2)) : 0;
    const hHi = hum.length ? Math.min(100, Math.ceil(Math.max(...hum) + 2)) : 100;
    const yT = (v) => 96 - ((v - tLo) / (tHi - tLo || 1)) * 92;
    const yH = (v) => 96 - ((v - hLo) / (hHi - hLo || 1)) * 92;

    const poly = (vals, y, cls, color) => {
      const parts = [];
      let cur = [];
      vals.forEach((v, i) => {
        if (v == null) {
          if (cur.length) parts.push(cur);
          cur = [];
        } else cur.push(`${x(i)},${y(v).toFixed(2)}`);
      });
      if (cur.length) parts.push(cur);
      return parts.map((p) => `<polyline class="${cls}" stroke="${color}" points="${p.join(" ")}"></polyline>`).join("");
    };

    let lines = "";
    for (const s of this._sites) if (s.humidity && d.sampled[s.humidity]) lines += poly(d.sampled[s.humidity], yH, "ln hum", s.color);
    if (this._ref && d.sampled[this._ref]) lines += poly(d.sampled[this._ref], yT, "ln ref", OS_REF_COLOR);
    for (const s of [...this._sites].reverse()) if (d.sampled[s.temperature]) lines += poly(d.sampled[s.temperature], yT, "ln", s.color);

    const freeze = this._isF(this._sites[0].temperature) ? 32 : 0;
    const zero = temps.length && tLo < freeze && tHi > freeze ? yT(freeze) : null;
    const multiDay = span > 26 * OS_HOUR;

    body.innerHTML = `
      <div class="plot">
        <svg viewBox="0 0 ${W} 100" preserveAspectRatio="none" aria-hidden="true">
          <g class="grid">
            <line x1="0" x2="${W}" y1="4" y2="4"></line><line x1="0" x2="${W}" y1="50" y2="50"></line><line x1="0" x2="${W}" y1="96" y2="96"></line>
            ${zero != null ? `<line class="zero" x1="0" x2="${W}" y1="${zero.toFixed(2)}" y2="${zero.toFixed(2)}"></line>` : ""}
          </g>
          ${lines}
        </svg>
        <div class="cursor"></div>
        ${temps.length ? `<span class="ax l t">${tHi}°</span><span class="ax l b">${tLo}°</span>` : ""}
        ${zero != null && zero > 14 && zero < 80 ? `<span class="ax z" style="top:${(zero * 1.3).toFixed(1)}px">${freeze}°</span>` : ""}
        ${hum.length ? `<span class="ax r t">${hHi}%</span><span class="ax r b">${hLo}%</span>` : ""}
        <div class="times"><span>${this._time(d.start, multiDay)}</span><span>${this._time(d.start + span / 2, multiDay)}</span><span>Now</span></div>
      </div>`;

    const plot = body.querySelector(".plot");
    const svg = body.querySelector("svg");
    const cursor = body.querySelector(".cursor");
    const move = (ev) => {
      const box = svg.getBoundingClientRect();
      const pbox = plot.getBoundingClientRect();
      const f = Math.min(1, Math.max(0, (ev.clientX - box.left) / box.width));
      this._scrub = Math.round(f * (OS_POINTS - 1));
      cursor.style.left = `${box.left - pbox.left + f * box.width}px`;
      plot.classList.add("scrub");
      this._paintLegend(this._scrub);
    };
    const leave = () => {
      this._scrub = null;
      plot.classList.remove("scrub");
      this._paintLegend(null);
    };
    plot.addEventListener("pointermove", move);
    plot.addEventListener("pointerdown", move);
    plot.addEventListener("pointerleave", leave);
    plot.addEventListener("pointercancel", leave);
    this._paintLegend(null);
  }

  _moreInfo(entityId) {
    this.dispatchEvent(new CustomEvent("hass-more-info", { detail: { entityId }, bubbles: true, composed: true }));
  }
}

if (!customElements.get("outdoor-sensors-card")) customElements.define("outdoor-sensors-card", OutdoorSensorsCard);

window.customCards = window.customCards || [];
window.customCards.push({
  type: "outdoor-sensors-card",
  name: "Outdoor Sensors Card",
  description: "Outdoor thermometers side by side with humidity, frost warnings, a shared graph and comparison stats",
});
