/**
 * mail-server-card  (v1)
 * Same look as pi-load-balancer-card and the others.
 *
 * The roffe.uk mail server (Stalwart and Rspamd), which runs on one of the Pis:
 * - A status line in plain English, and a red banner per mail alert.
 * - A chip per service: receiving, sending, mail apps and the web page.
 * - Received, sent, retries, Junk, refused and failed logins.
 * - A graph of messages per hour. Hover or drag to read any time.
 *
 * Config (every key is optional):
 *   type: custom:mail-server-card
 *   title: Mail                 # false hides it
 *   hours: 24
 *   ranges: [6, 24, 72]
 *   url: https://mothership.roffe.uk/account   # adds a link
 *
 * Needs packages/pi_load_balancer.yaml v3.
 *
 * Install: copy to /config/www/mail-server-card.js and add the resource
 * /local/mail-server-card.js?v=1 (type: JavaScript module).
 */

const MSC_POINTS = 144;
const MSC_REFRESH_MS = 5 * 60 * 1000;
const MSC_HOUR = 3600000;
const MSC_GOOD = "#66bb6a", MSC_WARN = "#ffa726", MSC_BAD = "#ef5350";

const MSC_ONLINE = "binary_sensor.pi_mail_online";
const MSC_SERVICES = "sensor.pi_mail_services";
const MSC_HOST = "sensor.pi_mail_host";
const MSC_ALERTS = "sensor.pi_load_balancer_alerts";
const MSC_NAMES = { smtp: "Receiving", submission: "Sending", imap: "Mail apps", web: "Web page" };
const MSC_LINES = [
  { id: "sensor.pi_mail_received_per_hour", name: "Received", color: "#42a5f5" },
  { id: "sensor.pi_mail_sent_per_hour", name: "Sent", color: "#66bb6a" },
  { id: "sensor.pi_mail_spam_per_hour", name: "Spam", color: "#ff7043" },
];
// warn: from this value on, the number is shown in orange
const MSC_FACTS = [
  { id: "sensor.pi_mail_received", name: "Received, 24 h" },
  { id: "sensor.pi_mail_sent", name: "Sent, 24 h" },
  { id: "sensor.pi_mail_retries", name: "Retries, 1 h", warn: 15 },
  { id: "sensor.pi_mail_junk", name: "To Junk, 24 h" },
  { id: "sensor.pi_mail_refused", name: "Refused, 24 h" },
  { id: "sensor.pi_mail_failed_logins", name: "Failed logins, 24 h", warn: 20 },
];

const MSC_STYLE = `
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

  .sites { display: flex; flex-wrap: wrap; gap: 6px; }
  .site { display: flex; align-items: center; gap: 6px; padding: 5px 10px; border-radius: 14px; font-size: 12px; }
  .dot { flex: none; width: 8px; height: 8px; border-radius: 50%; background: var(--c); }
  .site.down { background: color-mix(in srgb, var(--c) 18%, transparent); }

  .facts { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 6px; margin-top: 6px; }
  .fact { min-width: 0; padding: 8px 12px; }
  .f-name { font-size: 12px; color: var(--secondary-text-color); }
  .f-val { font-size: 20px; line-height: 1.2; margin-top: 2px; font-variant-numeric: tabular-nums; }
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
  @container (max-width: 400px) { .facts { grid-template-columns: repeat(2, minmax(0, 1fr)); } }
  .msg { padding: 28px 0; text-align: center; font-size: 13px; color: var(--secondary-text-color); }
`;

class MailServerCard extends HTMLElement {
  static getStubConfig() {
    return {};
  }

  setConfig(config) {
    this._config = { title: "Mail", hours: 24, ranges: [6, 24, 72], ...config };
    if (!Array.isArray(this._config.ranges)) throw new Error("ranges must be a list of hours");
    this._hours = Number(this._config.hours) || 24;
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
    if (!this._loading && Date.now() - this._fetchedAt > MSC_REFRESH_MS) this._fetch();
    this._paint();
    if (this._scrub == null) this._paintLegend(null);
  }

  getCardSize() {
    return 7;
  }

  getGridOptions() {
    return { columns: 12, min_columns: 6 };
  }

  /* ---------- layout ---------- */

  _render() {
    this.shadowRoot.innerHTML = `
      <style>${MSC_STYLE}</style>
      <ha-card>
        <div class="head">
          <span class="disc"><ha-icon icon="mdi:email-outline"></ha-icon></span>
          <div class="h-text"><div class="h-title"></div><div class="h-sub"></div></div>
          <a class="open" target="_blank" rel="noreferrer" title="Mail account" aria-label="Mail account" hidden><ha-icon icon="mdi:open-in-new"></ha-icon></a>
        </div>
        <div class="alerts"></div>
        <div class="sites"></div>
        <div class="facts"></div>
        <div class="chart panel">
          <div class="top"><div class="f-name">Messages per hour</div><div class="seg ranges" role="group" aria-label="Time range"></div></div>
          <div class="legend"><span class="when"></span></div>
          <div class="body"><div class="msg">Loading history…</div></div>
        </div>
      </ha-card>`;
    const $ = (s) => this.shadowRoot.querySelector(s);
    this._els = {
      disc: $(".head .disc"), sub: $(".h-sub"), alerts: $(".alerts"), sites: $(".sites"),
      when: $(".when"), body: $(".body"),
    };
    $(".h-title").textContent = this._config.title || "";
    if (/^https?:\/\//.test(this._config.url || "")) {
      $(".open").href = this._config.url;
      $(".open").hidden = false;
    }
    this._facts = MSC_FACTS.map((f) => {
      const b = document.createElement("button");
      b.className = "fact panel";
      b.style.setProperty("--c", MSC_WARN);
      b.innerHTML = `<div class="f-name"></div><div class="f-val">–</div>`;
      b.querySelector(".f-name").textContent = f.name;
      b.addEventListener("click", () => this._moreInfo(f.id));
      $(".facts").append(b);
      return b.querySelector(".f-val");
    });
    this._legend = MSC_LINES.map((l) => {
      const lg = document.createElement("span");
      lg.className = "lg";
      lg.style.setProperty("--c", l.color);
      lg.innerHTML = `<span class="sw"></span><span class="n"></span><b></b>`;
      lg.querySelector(".n").textContent = l.name;
      $(".legend").append(lg);
      return lg.querySelector("b");
    });
    for (const r of this._config.ranges) {
      const b = document.createElement("button");
      b.textContent = r % 24 === 0 && r > 24 ? `${r / 24} d` : `${r} h`;
      b.setAttribute("aria-pressed", String(r === this._hours));
      b.addEventListener("click", () => {
        $(".ranges").querySelectorAll("button").forEach((x) => x.setAttribute("aria-pressed", String(x === b)));
        this._hours = r;
        this._fetch();
      });
      $(".ranges").append(b);
    }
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

  _fmt(v) {
    return new Intl.NumberFormat(this._hass?.locale?.language, { maximumFractionDigits: 0 }).format(v);
  }

  _time(t, withDay) {
    const opts = { hour: "2-digit", minute: "2-digit" };
    if (withDay) opts.weekday = "short";
    return new Date(t).toLocaleString(this._hass?.locale?.language, opts);
  }

  /* ---------- live values ---------- */

  _paint() {
    if (!this._hass) return;
    const services = (this._state(MSC_SERVICES) || "").split(" ").filter(Boolean).map((s) => {
      const [key, v] = s.split(":");
      return { name: MSC_NAMES[key] || key, up: v === "1" };
    });
    const order = Object.values(MSC_NAMES);
    services.sort((a, b) => order.indexOf(a.name) - order.indexOf(b.name));
    this._els.sites.replaceChildren(...services.map((s) => {
      const c = document.createElement("button");
      c.className = `site panel${s.up ? "" : " down"}`;
      c.style.setProperty("--c", s.up ? MSC_GOOD : MSC_BAD);
      const dot = document.createElement("span");
      dot.className = "dot";
      c.append(dot, s.up ? s.name : `${s.name} offline`);
      c.addEventListener("click", () => this._moreInfo(MSC_ONLINE));
      return c;
    }));

    // Only what the chips don't say already
    const delayed = /(^|, )MailDelayed/.test(this._state(MSC_ALERTS) || "");
    this._els.alerts.replaceChildren(...(delayed ? ["Outgoing mail is stuck"] : []).map((text) => {
      const b = document.createElement("button");
      b.className = "alert";
      b.style.setProperty("--c", MSC_BAD);
      const icon = document.createElement("ha-icon");
      icon.setAttribute("icon", "mdi:alert-circle");
      b.append(icon, text);
      b.addEventListener("click", () => this._moreInfo(MSC_ALERTS));
      return b;
    }));

    let warn = delayed;
    MSC_FACTS.forEach((f, i) => {
      const v = this._num(this._state(f.id));
      const off = f.warn != null && v != null && v >= f.warn;
      if (off) warn = true;
      this._facts[i].textContent = v == null ? "–" : this._fmt(v);
      this._facts[i].classList.toggle("off", off);
    });

    const down = services.filter((s) => !s.up);
    const host = this._state(MSC_HOST);
    const on = host ? ` on ${host[0].toUpperCase()}${host.slice(1)}` : "";
    const counts = this._num(this._state(MSC_FACTS[0].id)) != null;
    this._els.sub.textContent = !services.length ? "No data from the Pis"
      : down.length === services.length ? "The mail server is offline. Other servers keep trying for days"
      : down.length ? `Offline: ${down.map((s) => s.name.toLowerCase()).join(", ")}`
      : !counts ? "Working, but there are no numbers from the mail server"
      : delayed ? `Running${on}, but mail cannot get out`
      : `Everything works${on}`;
    this._els.disc.style.setProperty("--c", !services.length || down.length ? MSC_BAD : warn || !counts ? MSC_WARN : MSC_GOOD);
  }

  /* ---------- history ---------- */

  async _fetch() {
    const h = this._hass;
    if (!h) return;
    const run = (this._run = (this._run || 0) + 1);
    this._loading = true;
    const end = Date.now();
    const start = end - this._hours * MSC_HOUR;
    const ids = MSC_LINES.map((l) => l.id).filter((x) => h.states[x]);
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
      const times = Array.from({ length: MSC_POINTS }, (_, i) => start + ((end - start) * i) / (MSC_POINTS - 1));
      const sampled = MSC_LINES.map((l) => {
        const s = (res?.[l.id] || [])
          .map((e) => ({ t: (e.lu ?? e.lc) * 1000, v: this._num(e.s) }))
          .filter((x) => Number.isFinite(x.t))
          .sort((a, b) => a.t - b.t);
        let j = -1;
        return times.map((t) => {
          while (j + 1 < s.length && s[j + 1].t <= t) j++;
          return j >= 0 ? s[j].v : null;
        });
      });
      data = { start, end, times, sampled };
    } catch (err) {
      console.warn("mail-server-card: could not load history", err);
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
    if (!this._hass || !this._legend) return;
    const d = this._data;
    this._els.when.textContent = idx != null && d ? this._time(d.times[idx], d.end - d.start > 26 * MSC_HOUR) : "Now";
    MSC_LINES.forEach((l, i) => {
      const v = idx != null && d ? d.sampled[i][idx] : this._num(this._state(l.id));
      this._legend[i].textContent = v == null ? "–" : this._fmt(v);
    });
  }

  _paintChart() {
    const body = this._els.body, d = this._data;
    this._scrub = null;
    this._paintLegend(null);
    if (this._error || !d) {
      body.innerHTML = `<div class="msg">Couldn't load history. Check that the recorder is running.</div>`;
      return;
    }
    const all = d.sampled.flat().filter((v) => v != null);
    if (!all.length) {
      body.innerHTML = `<div class="msg">No history yet for this period.</div>`;
      return;
    }
    const W = 1000;
    const lo = 0;
    const hi = Math.max(4, Math.ceil(Math.max(...all)));
    const x = (i) => ((i / (MSC_POINTS - 1)) * W).toFixed(1);
    const y = (v) => (96 - ((v - lo) / (hi - lo)) * 92).toFixed(2);
    const lines = d.sampled.map((vals, i) => {
      const parts = [[]];
      vals.forEach((v, k) => (v == null ? parts.push([]) : parts[parts.length - 1].push(`${x(k)},${y(v)}`)));
      const g = document.createElementNS("http://www.w3.org/2000/svg", "g");
      for (const p of parts.filter((q) => q.length)) {
        const l = document.createElementNS("http://www.w3.org/2000/svg", "polyline");
        l.setAttribute("class", "ln");
        l.setAttribute("stroke", MSC_LINES[i].color);
        l.setAttribute("points", p.length > 1 ? p.join(" ") : `${p[0]} ${p[0]}`);
        g.append(l);
      }
      return g;
    });
    const span = d.end - d.start, days = span > 26 * MSC_HOUR;
    body.innerHTML = `
      <div class="plot">
        <svg viewBox="0 0 ${W} 100" preserveAspectRatio="none" aria-hidden="true">
          <g class="grid"><line x1="0" x2="${W}" y1="4" y2="4"></line><line x1="0" x2="${W}" y1="50" y2="50"></line><line x1="0" x2="${W}" y1="96" y2="96"></line></g>
        </svg>
        <div class="cursor"></div>
        <span class="ax t">${hi}</span><span class="ax b">${lo}</span>
        <div class="times"><span>${this._time(d.start, days)}</span><span>${this._time(d.start + span / 2, days)}</span><span>Now</span></div>
      </div>`;
    const plot = body.querySelector(".plot"), svg = body.querySelector("svg"), cursor = body.querySelector(".cursor");
    svg.append(...lines);
    const move = (ev) => {
      const box = svg.getBoundingClientRect();
      const f = Math.min(1, Math.max(0, (ev.clientX - box.left) / box.width));
      this._scrub = Math.round(f * (MSC_POINTS - 1));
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

if (!customElements.get("mail-server-card")) customElements.define("mail-server-card", MailServerCard);

window.customCards = window.customCards || [];
window.customCards.push({
  type: "mail-server-card",
  name: "Mail Server Card",
  description: "The roffe.uk mail server: services, messages, spam, failed logins and a graph",
});
