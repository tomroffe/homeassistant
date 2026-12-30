/**
 * pi-load-balancer-card  (v1)
 * Same look as heating-dial-card, climate-overview-card and the others.
 *
 * The two Raspberry Pis that serve the roffe.uk sites, in one card:
 * - A status line in plain English, and a red banner per alert.
 * - A tile per Pi: temperature, CPU, memory, fan, and whether pfSense sends it traffic.
 * - A chip per site, then the database copy, last backup and certificate.
 * - One graph with a line per Pi. Pick temperature, requests, CPU or memory.
 *   Hover or drag to read any time.
 *
 * Config (every key is optional):
 *   type: custom:pi-load-balancer-card
 *   title: Load balancer        # false hides it
 *   pis:                        # prefix = the start of the entity IDs
 *     - { name: Trixy, prefix: trixy, color: "#42a5f5" }
 *     - { name: Ziggy, prefix: ziggy, color: "#ff7043" }
 *   hours: 24
 *   ranges: [6, 24, 72]
 *   url: http://192.168.254.11:8428/vmui/#/dashboards   # adds a link to all the graphs
 *
 * Needs packages/pi_load_balancer.yaml.
 *
 * Install: copy to /config/www/pi-load-balancer-card.js and add the resource
 * /local/pi-load-balancer-card.js?v=1 (type: JavaScript module).
 */

const PLB_POINTS = 144;
const PLB_REFRESH_MS = 5 * 60 * 1000;
const PLB_HOUR = 3600000;
const PLB_GOOD = "#66bb6a", PLB_WARN = "#ffa726", PLB_BAD = "#ef5350";

const PLB_PIS = [
  { name: "Trixy", prefix: "trixy", color: "#42a5f5" },
  { name: "Ziggy", prefix: "ziggy", color: "#ff7043" },
];
const PLB_METRICS = [
  { key: "temperature", name: "Temp", unit: "°", d: 0, pad: 1 },
  { key: "requests", name: "Requests", unit: "/min", d: 1, pad: 0, zero: true },
  { key: "cpu", name: "CPU", unit: "%", d: 0, pad: 0, zero: true },
  { key: "memory", name: "Memory", unit: "%", d: 0, pad: 1 },
];
const PLB_SITES = "sensor.pi_load_balancer_site_states";
const PLB_ALERTS = "sensor.pi_load_balancer_alerts";
const PLB_MONITOR = "binary_sensor.pi_load_balancer_monitoring";

const PLB_STYLE = `
  ha-card { padding: 12px; container-type: inline-size; }
  button { font: inherit; color: inherit; background: none; border: none; padding: 0; cursor: pointer; text-align: left; }
  button:focus-visible, a:focus-visible { outline: 2px solid var(--primary-color); outline-offset: 2px; }
  .panel { border-radius: 12px; background: color-mix(in srgb, var(--primary-text-color) 6%, transparent); }
  button.panel:hover { background: color-mix(in srgb, var(--primary-text-color) 9%, transparent); }
  .disc {
    flex: none; width: 28px; height: 28px; border-radius: 50%; display: flex; align-items: center; justify-content: center;
    color: var(--c); background: color-mix(in srgb, var(--c) 20%, transparent);
  }
  .disc ha-icon { --mdc-icon-size: 17px; }

  .head { display: flex; align-items: center; gap: 10px; margin-bottom: 10px; }
  .head .disc { width: 40px; height: 40px; }
  .head .disc ha-icon { --mdc-icon-size: 23px; }
  .h-text { flex: 1; min-width: 0; }
  .h-title { font-size: 16px; font-weight: 500; }
  .h-sub { font-size: 13px; color: var(--secondary-text-color); }
  .open { flex: none; display: flex; color: var(--secondary-text-color); padding: 6px; border-radius: 50%; }
  .open[hidden] { display: none; }
  .open ha-icon { --mdc-icon-size: 20px; }

  .alert {
    display: flex; align-items: center; gap: 8px; width: 100%; box-sizing: border-box; padding: 8px 12px; margin-bottom: 6px;
    border-radius: 12px; font-size: 13px; background: color-mix(in srgb, var(--c) 18%, transparent);
  }
  .alert ha-icon { flex: none; color: var(--c); --mdc-icon-size: 18px; }

  .pis { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 6px; }
  .pi { display: flex; flex-direction: column; min-width: 0; padding: 10px 12px; }
  .p-head { display: flex; align-items: center; gap: 8px; min-width: 0; }
  .p-name { font-size: 13px; color: var(--secondary-text-color); overflow: hidden; text-overflow: ellipsis; }
  .p-val { margin-top: 6px; line-height: 1; font-size: 26px; font-variant-numeric: tabular-nums; }
  .p-val small { font-size: 13px; margin-left: 3px; vertical-align: top; color: var(--secondary-text-color); }
  .p-state { font-size: 12px; margin-top: 6px; color: var(--s); }
  .p-sub { font-size: 12px; color: var(--secondary-text-color); margin-top: 2px; font-variant-numeric: tabular-nums; }

  .sites { display: flex; flex-wrap: wrap; gap: 6px; margin-top: 6px; }
  .site { display: flex; align-items: center; gap: 6px; padding: 5px 10px; border-radius: 14px; font-size: 12px; }
  .dot { flex: none; width: 8px; height: 8px; border-radius: 50%; background: var(--c); }
  .site.down { background: color-mix(in srgb, var(--c) 18%, transparent); }

  .facts { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 6px; margin-top: 6px; }
  .fact { min-width: 0; padding: 8px 12px; }
  .f-name { font-size: 12px; color: var(--secondary-text-color); }
  .f-val { font-size: 14px; margin-top: 2px; font-variant-numeric: tabular-nums; }
  .f-val.off { color: var(--c); }

  .chart { margin-top: 6px; padding: 10px 12px 8px; }
  .top { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 6px; }
  .seg { display: flex; flex: none; padding: 2px; border-radius: 10px; background: color-mix(in srgb, var(--primary-text-color) 6%, transparent); }
  .seg button { color: var(--secondary-text-color); font-size: 12px; padding: 3px 8px; border-radius: 8px; }
  .seg button[aria-pressed="true"] { background: color-mix(in srgb, var(--primary-text-color) 12%, transparent); color: var(--primary-text-color); }
  .legend { display: flex; flex-wrap: wrap; gap: 2px 12px; margin-top: 8px; font-size: 12px; color: var(--secondary-text-color); font-variant-numeric: tabular-nums; }
  .lg { display: flex; align-items: center; gap: 5px; white-space: nowrap; }
  .lg b, .when { font-weight: 500; color: var(--primary-text-color); }
  .sw { width: 10px; height: 3px; border-radius: 2px; background: var(--c); }

  .plot { position: relative; height: 136px; margin-top: 8px; padding-left: 34px; touch-action: pan-y; cursor: crosshair; }
  .plot svg { display: block; width: 100%; height: 120px; overflow: visible; }
  .grid line { stroke: color-mix(in srgb, var(--primary-text-color) 8%, transparent); vector-effect: non-scaling-stroke; }
  .ln { fill: none; vector-effect: non-scaling-stroke; stroke-linejoin: round; stroke-linecap: round; stroke-width: 2; }
  .cursor { position: absolute; top: 0; height: 120px; width: 1px; background: var(--primary-text-color); opacity: 0.5; pointer-events: none; display: none; }
  .plot.scrub .cursor { display: block; }
  .ax { position: absolute; left: 0; font-size: 11px; line-height: 1; font-variant-numeric: tabular-nums; pointer-events: none; color: var(--secondary-text-color); }
  .ax.t { top: 0; } .ax.b { top: 110px; }
  .times { position: absolute; left: 34px; right: 0; bottom: 0; display: flex; justify-content: space-between; font-size: 11px; color: var(--secondary-text-color); pointer-events: none; }
  .msg { padding: 28px 0; text-align: center; font-size: 13px; color: var(--secondary-text-color); }
`;

class PiLoadBalancerCard extends HTMLElement {
  static getStubConfig() {
    return {};
  }

  setConfig(config) {
    this._config = { title: "Load balancer", hours: 24, ranges: [6, 24, 72], ...config };
    const pis = this._config.pis || PLB_PIS;
    if (!Array.isArray(pis) || !pis.length || pis.some((p) => !p?.prefix)) throw new Error("pis must be a list, each with a prefix");
    this._pis = pis.map((p, i) => ({ color: PLB_PIS[i % 2].color, name: p.prefix, ...p }));
    this._hours = Number(this._config.hours) || 24;
    this._metric = PLB_METRICS[0];
    this._data = null;
    this._fetchedAt = 0;
    this._scrub = null;
    if (!this.shadowRoot) this.attachShadow({ mode: "open" });
    this._render();
    if (this._hass) this.hass = this._hass;
  }

  set hass(hass) {
    this._hass = hass;
    if (!this._els) return;
    if (!this._loading && Date.now() - this._fetchedAt > PLB_REFRESH_MS) this._fetch();
    this._paint();
    if (this._scrub == null) this._paintLegend(null);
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
      <style>${PLB_STYLE}</style>
      <ha-card>
        <div class="head">
          <span class="disc"><ha-icon icon="mdi:server-network"></ha-icon></span>
          <div class="h-text"><div class="h-title"></div><div class="h-sub"></div></div>
          <a class="open" target="_blank" rel="noreferrer" title="All graphs" aria-label="All graphs" hidden><ha-icon icon="mdi:open-in-new"></ha-icon></a>
        </div>
        <div class="alerts"></div>
        <div class="pis"></div>
        <div class="sites"></div>
        <div class="facts"></div>
        <div class="chart panel">
          <div class="top"><div class="seg metrics" role="group" aria-label="Graph"></div><div class="seg ranges" role="group" aria-label="Time range"></div></div>
          <div class="legend"><span class="when"></span></div>
          <div class="body"><div class="msg">Loading history…</div></div>
        </div>
      </ha-card>`;
    const $ = (s) => this.shadowRoot.querySelector(s);
    this._els = {
      disc: $(".head .disc"), title: $(".h-title"), sub: $(".h-sub"), alerts: $(".alerts"), sites: $(".sites"),
      legend: $(".legend"), when: $(".when"), body: $(".body"),
    };
    this._els.title.textContent = this._config.title || "";
    if (/^https?:\/\//.test(this._config.url || "")) {
      $(".open").href = this._config.url;
      $(".open").hidden = false;
    }

    this._tiles = this._pis.map((p) => {
      const t = document.createElement("button");
      t.className = "pi panel";
      t.style.setProperty("--c", p.color);
      t.innerHTML = `
        <div class="p-head"><span class="disc"><ha-icon icon="mdi:raspberry-pi"></ha-icon></span><span class="p-name"></span></div>
        <div class="p-val"><span></span><small></small></div>
        <div class="p-state"></div><div class="p-sub s1"></div><div class="p-sub s2"></div>`;
      const q = (s) => t.querySelector(s);
      q(".p-name").textContent = p.name;
      t.addEventListener("click", () => this._moreInfo(`sensor.${p.prefix}_temperature`));
      $(".pis").append(t);
      const lg = document.createElement("span");
      lg.className = "lg";
      lg.style.setProperty("--c", p.color);
      lg.innerHTML = `<span class="sw"></span><span class="n"></span><b></b>`;
      lg.querySelector(".n").textContent = p.name;
      this._els.legend.append(lg);
      return { el: t, v: q(".p-val span"), u: q(".p-val small"), state: q(".p-state"), s1: q(".s1"), s2: q(".s2"), lg: lg.querySelector("b") };
    });

    this._facts = {};
    for (const [key, name, id] of [
      ["db", "Database copy", "binary_sensor.pi_database_copying"],
      ["backup", "Last backup", "sensor.pi_last_backup"],
      ["cert", "Certificate", "sensor.pi_certificate_days_left"],
    ]) {
      const f = document.createElement("button");
      f.className = "fact panel";
      f.innerHTML = `<div class="f-name"></div><div class="f-val">–</div>`;
      f.querySelector(".f-name").textContent = name;
      f.addEventListener("click", () => this._moreInfo(id));
      $(".facts").append(f);
      this._facts[key] = f.querySelector(".f-val");
    }

    const seg = (el, items, on, pick) => {
      for (const [val, label] of items) {
        const b = document.createElement("button");
        b.textContent = label;
        b.setAttribute("aria-pressed", String(val === on));
        b.addEventListener("click", () => {
          el.querySelectorAll("button").forEach((x) => x.setAttribute("aria-pressed", String(x === b)));
          pick(val);
        });
        el.append(b);
      }
    };
    seg($(".metrics"), PLB_METRICS.map((m) => [m, m.name]), this._metric, (m) => {
      this._metric = m;
      this._paintChart();
    });
    seg($(".ranges"), this._config.ranges.map((r) => [r, r % 24 === 0 && r > 24 ? `${r / 24} d` : `${r} h`]), this._hours, (r) => {
      this._hours = r;
      this._fetch();
    });
  }

  /* ---------- helpers ---------- */

  _state(id) {
    const s = this._hass?.states[id]?.state;
    return s == null || s === "unavailable" || s === "unknown" ? null : s;
  }

  _num(v) {
    if (v == null || v === "") return null;
    const n = Number(v);
    return Number.isFinite(n) ? n : null;
  }

  _pi(p, key) {
    return this._num(this._state(`sensor.${p.prefix}_${key}`));
  }

  _fmt(v, d = 0) {
    return new Intl.NumberFormat(this._hass?.locale?.language, { minimumFractionDigits: d, maximumFractionDigits: d }).format(v);
  }

  _time(t, withDay) {
    const opts = { hour: "2-digit", minute: "2-digit" };
    if (withDay) opts.weekday = "short";
    return new Date(t).toLocaleString(this._hass?.locale?.language, opts);
  }

  _ago(ms) {
    const h = ms / PLB_HOUR;
    if (h < 1) return `${Math.max(1, Math.round(h * 60))} min ago`;
    return h < 48 ? `${Math.round(h)} h ago` : `${Math.round(h / 24)} days ago`;
  }

  /* ---------- live values ---------- */

  _paint() {
    if (!this._hass) return;
    let bad = 0, warn = 0;

    // Pis
    const up = [];
    this._pis.forEach((p, i) => {
      const t = this._tiles[i];
      const temp = this._pi(p, "temperature");
      const bgp = this._state(`binary_sensor.${p.prefix}_bgp`);
      t.v.textContent = temp == null ? "–" : this._fmt(temp, 1);
      t.u.textContent = temp == null ? "" : "°C";
      const ok = temp != null && bgp === "on";
      if (ok) up.push(p.name);
      else warn++;
      t.state.textContent = temp == null ? "Not answering" : ok ? "Taking traffic" : bgp == null ? "BGP state unknown" : "No traffic: BGP is down";
      t.state.style.setProperty("--s", ok ? PLB_GOOD : temp == null ? PLB_BAD : PLB_WARN);
      const val = (key, label, unit = "") => {
        const v = this._pi(p, key);
        return v == null ? null : `${label} ${this._fmt(v)}${unit}`;
      };
      t.s1.textContent = [val("cpu", "CPU", "%"), val("memory", "Memory", "%")].filter(Boolean).join(" · ");
      const req = this._pi(p, "requests");
      const fan = this._pi(p, "fan_level");
      t.s2.textContent = [req == null ? null : `${this._fmt(req, req < 10 ? 1 : 0)} req/min`, fan == null ? null : fan ? `Fan ${fan}` : "Fan off"].filter(Boolean).join(" · ");
    });

    // Sites
    const sites = (this._state(PLB_SITES) || "").split(" ").filter(Boolean).map((s) => {
      const at = s.lastIndexOf(":");
      return { name: s.slice(0, at), up: s.slice(at + 1) === "1" };
    });
    const down = sites.filter((s) => !s.up);
    bad += down.length;
    this._els.sites.replaceChildren(...sites.map((s) => {
      const c = document.createElement("button");
      c.className = `site panel${s.up ? "" : " down"}`;
      c.style.setProperty("--c", s.up ? PLB_GOOD : PLB_BAD);
      const dot = document.createElement("span");
      dot.className = "dot";
      c.append(dot, s.up ? s.name : `${s.name} offline`);
      c.addEventListener("click", () => this._moreInfo(PLB_SITES));
      return c;
    }));

    // Alerts
    const alerts = (this._state(PLB_ALERTS) || "none").split(", ").filter((a) => a && a !== "none");
    const banners = alerts.map((a) => [a.replace(/([a-z])([A-Z])/g, "$1 $2").replace(/^(\S+)((?: [A-Z][a-z]+)*)/, (_, x, y) => x + y.toLowerCase()), PLB_BAD, PLB_ALERTS]);
    if (this._state(PLB_MONITOR) === "off") banners.push(["No heartbeat from the Pis in 15 minutes", PLB_BAD, PLB_MONITOR]);
    warn += banners.length;
    this._els.alerts.replaceChildren(...banners.map(([text, color, id]) => {
      const b = document.createElement("button");
      b.className = "alert";
      b.style.setProperty("--c", color);
      const icon = document.createElement("ha-icon");
      icon.setAttribute("icon", "mdi:alert-circle");
      b.append(icon, text);
      b.addEventListener("click", () => this._moreInfo(id));
      return b;
    }));

    // Facts
    const fact = (key, text, off) => {
      const el = this._facts[key];
      el.textContent = text;
      el.classList.toggle("off", !!off);
      el.style.setProperty("--c", PLB_WARN);
      if (off) warn++;
    };
    const copying = this._state("binary_sensor.pi_database_copying");
    const lag = this._num(this._state("sensor.pi_database_copy_lag"));
    if (copying == null) fact("db", "–");
    else if (copying !== "on") fact("db", "Stopped", true);
    else fact("db", lag != null && lag > 5 ? `${this._fmt(lag)} s behind` : "Up to date", lag > 60);
    const backup = Date.parse(this._state("sensor.pi_last_backup") || "");
    const age = Date.now() - backup;
    fact("backup", Number.isFinite(age) ? this._ago(age) : "–", age > 36 * PLB_HOUR);
    const cert = this._num(this._state("sensor.pi_certificate_days_left"));
    fact("cert", cert == null ? "–" : `${this._fmt(cert)} days left`, cert != null && cert < 14);

    // Status line
    const known = up.length || sites.length;
    const pisText = up.length === this._pis.length ? `${up.length === 2 ? "Both" : `All ${up.length}`} Pis taking traffic` : up.length ? `Only ${up.join(", ")} taking traffic` : "No Pi taking traffic";
    const sitesText = down.length ? `${down.length} of ${sites.length} sites offline` : sites.length ? `All ${sites.length} sites online` : null;
    this._els.sub.textContent = known ? [sitesText, pisText].filter(Boolean).join(" · ") : "No data from the Pis";
    this._els.disc.style.setProperty("--c", bad || !up.length ? PLB_BAD : warn ? PLB_WARN : PLB_GOOD);
  }

  /* ---------- history ---------- */

  async _fetch() {
    const h = this._hass;
    if (!h) return;
    const run = (this._run = (this._run || 0) + 1);
    this._loading = true;
    const end = Date.now();
    const start = end - this._hours * PLB_HOUR;
    const id = (p, m) => `sensor.${p.prefix}_${m.key}`;
    const ids = this._pis.flatMap((p) => PLB_METRICS.map((m) => id(p, m))).filter((x) => h.states[x]);
    let data = null, error = false;
    try {
      const res = ids.length
        ? await h.callWS({
            type: "history/history_during_period",
            start_time: new Date(start).toISOString(),
            end_time: new Date(end).toISOString(),
            entity_ids: ids,
            minimal_response: true,
            no_attributes: true,
            significant_changes_only: false,
          })
        : {};
      const times = Array.from({ length: PLB_POINTS }, (_, i) => start + ((end - start) * i) / (PLB_POINTS - 1));
      const sampled = {};
      for (const m of PLB_METRICS) {
        sampled[m.key] = this._pis.map((p) => {
          const s = (res?.[id(p, m)] || [])
            .map((e) => ({ t: (e.lu ?? e.lc) * 1000, v: this._num(e.s) }))
            .filter((x) => Number.isFinite(x.t))
            .sort((a, b) => a.t - b.t);
          let j = -1;
          return times.map((t) => {
            while (j + 1 < s.length && s[j + 1].t <= t) j++;
            return j >= 0 ? s[j].v : null;
          });
        });
      }
      data = { start, end, times, sampled };
    } catch (err) {
      console.warn("pi-load-balancer-card: could not load history", err);
      error = true;
    }
    if (run !== this._run) return; // a newer range was picked meanwhile
    this._data = data;
    this._error = error;
    this._loading = false;
    this._fetchedAt = Date.now();
    this._paintChart();
  }

  _paintLegend(idx) {
    if (!this._hass || !this._tiles) return;
    const d = this._data, m = this._metric;
    this._els.when.textContent = idx != null && d ? this._time(d.times[idx], d.end - d.start > 26 * PLB_HOUR) : "Now";
    this._pis.forEach((p, i) => {
      const v = idx != null && d ? d.sampled[m.key][i][idx] : this._pi(p, m.key);
      this._tiles[i].lg.textContent = v == null ? "–" : `${this._fmt(v, m.d)}${m.unit}`;
    });
  }

  _paintChart() {
    const body = this._els.body, d = this._data, m = this._metric;
    this._scrub = null;
    this._paintLegend(null);
    if (this._error || !d) {
      body.innerHTML = `<div class="msg">Couldn't load history. Check that the recorder is running.</div>`;
      return;
    }
    const all = d.sampled[m.key].flat().filter((v) => v != null);
    if (!all.length) {
      body.innerHTML = `<div class="msg">No history yet for this period.</div>`;
      return;
    }
    const W = 1000;
    const lo = m.zero ? 0 : Math.floor(Math.min(...all) - m.pad);
    const hi = Math.max(lo + 1, Math.ceil(Math.max(...all) + m.pad));
    const x = (i) => ((i / (PLB_POINTS - 1)) * W).toFixed(1);
    const y = (v) => (96 - ((v - lo) / (hi - lo)) * 92).toFixed(2);
    const lines = d.sampled[m.key].map((vals, i) => {
      const parts = [[]];
      vals.forEach((v, k) => (v == null ? parts.push([]) : parts[parts.length - 1].push(`${x(k)},${y(v)}`)));
      const g = document.createElementNS("http://www.w3.org/2000/svg", "g");
      for (const p of parts.filter((q) => q.length)) {
        const l = document.createElementNS("http://www.w3.org/2000/svg", "polyline");
        l.setAttribute("class", "ln");
        l.setAttribute("stroke", this._pis[i].color);
        l.setAttribute("points", p.length > 1 ? p.join(" ") : `${p[0]} ${p[0]}`);
        g.append(l);
      }
      return g;
    });
    const span = d.end - d.start, days = span > 26 * PLB_HOUR;
    body.innerHTML = `
      <div class="plot">
        <svg viewBox="0 0 ${W} 100" preserveAspectRatio="none" aria-hidden="true">
          <g class="grid"><line x1="0" x2="${W}" y1="4" y2="4"></line><line x1="0" x2="${W}" y1="50" y2="50"></line><line x1="0" x2="${W}" y1="96" y2="96"></line></g>
        </svg>
        <div class="cursor"></div>
        <span class="ax t">${hi}${m.unit === "/min" ? "" : m.unit}</span><span class="ax b">${lo}${m.unit === "/min" ? "" : m.unit}</span>
        <div class="times"><span>${this._time(d.start, days)}</span><span>${this._time(d.start + span / 2, days)}</span><span>Now</span></div>
      </div>`;
    const plot = body.querySelector(".plot"), svg = body.querySelector("svg"), cursor = body.querySelector(".cursor");
    svg.append(...lines);
    const move = (ev) => {
      const box = svg.getBoundingClientRect();
      const f = Math.min(1, Math.max(0, (ev.clientX - box.left) / box.width));
      this._scrub = Math.round(f * (PLB_POINTS - 1));
      cursor.style.left = `${box.left - plot.getBoundingClientRect().left + f * box.width}px`;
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
  }

  _moreInfo(entityId) {
    this.dispatchEvent(new CustomEvent("hass-more-info", { detail: { entityId }, bubbles: true, composed: true }));
  }
}

if (!customElements.get("pi-load-balancer-card")) customElements.define("pi-load-balancer-card", PiLoadBalancerCard);

window.customCards = window.customCards || [];
window.customCards.push({
  type: "pi-load-balancer-card",
  name: "Pi Load Balancer Card",
  description: "The Raspberry Pi load balancer: status, sites, database, backups and a graph per Pi",
});
