/**
 * pi-topology-card  (v1)
 * Same look as pi-load-balancer-card and the others.
 *
 * A live diagram of how a visitor reaches the roffe.uk sites:
 *   visitors -> Cloudflare -> pfSense -> IPVS on either Pi -> HAProxy on either Pi
 *   -> the site's container -> PostgreSQL
 * - A box per Pi, with its load balancer, its sites and its database inside.
 * - Each Pi's temperature, CPU, memory, disk and fan; requests and server errors per
 *   site over 24 h; BGP, certificate, database copy and last backup.
 * - The health checks of each layer: green passes, red fails, grey has no answer.
 *   Cloudflare is not checked: nothing in Home Assistant watches it.
 * - Moving lines carry traffic now, plain lines are ready, dashed red lines are broken.
 * - Tap a box for its history.
 *
 * Config (every key is optional):
 *   type: custom:pi-topology-card
 *   title: How traffic flows    # false hides it
 *   firewall: { name: pfSense, address: 192.168.254.1 }
 *   service: 192.168.254.193    # the address both Pis share
 *   pis:                        # prefix = the start of the entity IDs. Keep the order:
 *                               # sensor.pi_load_balancer_site_copies uses it too
 *     - { name: Trixy, prefix: trixy, address: 192.168.254.11, color: "#42a5f5" }
 *     - { name: Ziggy, prefix: ziggy, address: 192.168.254.12, color: "#ff7043" }
 *   database_sites: [herkules, mini-coaching]   # sites that use PostgreSQL
 *
 * Needs packages/pi_load_balancer.yaml v2.
 *
 * Install: copy to /config/www/pi-topology-card.js and add the resource
 * /local/pi-topology-card.js?v=1 (type: JavaScript module).
 */

const PTC_GOOD = "#66bb6a", PTC_WARN = "#ffa726", PTC_BAD = "#ef5350";
const PTC_PIS = [
  { name: "Trixy", prefix: "trixy", address: "192.168.254.11", color: "#42a5f5" },
  { name: "Ziggy", prefix: "ziggy", address: "192.168.254.12", color: "#ff7043" },
];
const PTC_COPIES = "sensor.pi_load_balancer_site_copies";
const PTC_PRIMARY = "sensor.pi_database_primary";
const PTC_COPYING = "binary_sensor.pi_database_copying";
const PTC_LAG = "sensor.pi_database_copy_lag";
const PTC_HITS = "sensor.pi_load_balancer_site_requests";
const PTC_ERRORS = "sensor.pi_load_balancer_site_errors";
const PTC_CHECKS = "sensor.pi_load_balancer_health_checks";
const PTC_CERT = "sensor.pi_certificate_days_left";
const PTC_BACKUP = "sensor.pi_last_backup";
const PTC_STATS = ["temperature", "cpu", "memory", "disk", "fan_level"];

const PTC_STYLE = `
  ha-card { padding: 12px; container-type: inline-size; }
  button { font: inherit; color: inherit; background: none; border: none; padding: 0; cursor: pointer; text-align: left; }
  button:focus-visible { outline: 2px solid var(--primary-color); outline-offset: 2px; }
  .head { display: flex; align-items: center; gap: 10px; margin-bottom: 12px; }
  .disc {
    flex: none; width: 40px; height: 40px; border-radius: 50%; display: flex; align-items: center; justify-content: center;
    color: var(--c); background: color-mix(in srgb, var(--c) 20%, transparent);
  }
  .disc ha-icon { --mdc-icon-size: 23px; }
  .h-title { font-size: 16px; font-weight: 500; }
  .h-sub { font-size: 13px; color: var(--secondary-text-color); }

  .map { position: relative; }
  .wires { position: absolute; inset: 0; width: 100%; height: 100%; pointer-events: none; overflow: visible; }
  .wire { fill: none; stroke: var(--c); stroke-width: 2; stroke-linecap: round; opacity: 0.45; }
  .wire.flow { opacity: 1; stroke-dasharray: 5 7; animation: run 0.9s linear infinite; }
  .wire.back.flow { animation-duration: 1.8s; }
  .wire.bad { --c: ${PTC_BAD}; opacity: 0.9; stroke-dasharray: 2 6; }
  .wire.off { --c: var(--secondary-text-color); opacity: 0.25; }
  @keyframes run { to { stroke-dashoffset: -12; } }
  @media (prefers-reduced-motion: reduce) { .wire.flow { animation: none; } }

  .row { display: flex; justify-content: center; position: relative; }
  .edge { gap: 44px; margin-bottom: 40px; }
  .node {
    position: relative; box-sizing: border-box; min-width: 0; padding: 8px 10px; border-radius: 12px;
    background: color-mix(in srgb, var(--primary-text-color) 8%, var(--ha-card-background, var(--card-background-color, #fff)));
  }
  button.node { display: flex; flex-direction: column; align-items: stretch; justify-content: flex-start; }
  button.node:hover { background: color-mix(in srgb, var(--primary-text-color) 13%, var(--ha-card-background, var(--card-background-color, #fff))); }
  .node.bad { box-shadow: inset 0 0 0 1.5px ${PTC_BAD}; }
  .n-head { display: flex; align-items: center; gap: 6px; font-size: 13px; font-weight: 500; }
  .n-head ha-icon { flex: none; --mdc-icon-size: 17px; color: var(--c, var(--secondary-text-color)); }
  .n-sub { margin-top: 2px; font-size: 12px; color: var(--secondary-text-color); font-variant-numeric: tabular-nums; overflow-wrap: anywhere; }
  .n-sub.bad { color: ${PTC_BAD}; }
  .edge .node { flex: 0 1 170px; }
  .fw { margin-bottom: 44px; }
  .fw .node { width: min(100%, 300px); }

  .hosts { display: grid; grid-template-columns: repeat(var(--n), minmax(0, 1fr)); gap: 28px; }
  .host {
    position: relative; display: grid; grid-template-rows: subgrid; grid-row: span 5; gap: 32px; min-width: 0; padding: 10px;
    border-radius: 14px; border: 1.5px solid color-mix(in srgb, var(--c) 55%, transparent);
    background: color-mix(in srgb, var(--c) 6%, transparent);
  }
  .host.away { border-style: dashed; border-color: ${PTC_BAD}; }
  .h-name { display: flex; flex-wrap: wrap; align-items: center; gap: 2px 6px; font-size: 14px; font-weight: 500; margin-bottom: -18px; }
  .h-name ha-icon { --mdc-icon-size: 18px; color: var(--c); }
  .h-name small { font-size: 12px; font-weight: 400; color: var(--secondary-text-color); }
  .stats { flex-basis: 100%; font-size: 12px; font-weight: 400; color: var(--secondary-text-color); font-variant-numeric: tabular-nums; }
  .host .node { width: 100%; }
  .list { display: grid; grid-template-columns: repeat(auto-fill, minmax(165px, 1fr)); gap: 4px 20px; margin-top: 6px; font-size: 12px; }
  .site { display: flex; flex-wrap: wrap; align-items: center; gap: 0 5px; min-width: 0; overflow-wrap: anywhere; }
  .site .num { margin-left: auto; color: var(--secondary-text-color); font-variant-numeric: tabular-nums; }
  .site .err { color: ${PTC_WARN}; }
  .site ha-icon { --mdc-icon-size: 13px; color: var(--secondary-text-color); }
  .checks { display: flex; flex-wrap: wrap; gap: 3px 12px; margin-top: 5px; font-size: 12px; }
  .checks:empty { display: none; }
  .check { display: flex; align-items: center; gap: 4px; }
  .check ha-icon { flex: none; --mdc-icon-size: 14px; color: var(--k); }
  .check.fail { color: ${PTC_BAD}; font-weight: 500; }
  .dot { flex: none; width: 7px; height: 7px; border-radius: 50%; background: var(--d); }

  .key { display: flex; flex-wrap: wrap; gap: 4px 16px; margin-top: 12px; font-size: 12px; color: var(--secondary-text-color); }
  .key span { display: flex; align-items: center; gap: 6px; }
  .key svg { width: 24px; height: 4px; overflow: visible; --c: var(--primary-text-color); }
  .key ha-icon { --mdc-icon-size: 13px; }

  @container (max-width: 480px) {
    .hosts { gap: 16px; }
    .host { padding: 8px 6px; }
    .node { padding: 8px; }
    .list { grid-template-columns: minmax(0, 1fr); }
  }
`;

class PiTopologyCard extends HTMLElement {
  static getStubConfig() {
    return {};
  }

  setConfig(config) {
    this._config = {
      title: "How traffic flows",
      service: "192.168.254.193",
      database_sites: ["herkules", "mini-coaching"],
      ...config,
      firewall: { name: "pfSense", address: "192.168.254.1", ...config.firewall },
    };
    const pis = config.pis || PTC_PIS;
    if (!Array.isArray(pis) || !pis.length || pis.some((p) => !p?.prefix)) throw new Error("pis must be a list, each with a prefix");
    if (!Array.isArray(this._config.database_sites)) throw new Error("database_sites must be a list");
    this._pis = pis.map((p, i) => ({ color: PTC_PIS[i % 2].color, name: p.prefix, address: "", ...p }));
    this._key = null;
    if (!this.shadowRoot) this.attachShadow({ mode: "open" });
    this._render();
    if (this._hass) this._paint();
  }

  set hass(hass) {
    this._hass = hass;
    if (!this._els) return;
    // Repaint only when something on the diagram changed
    const key = this._ids.map((id) => hass.states[id]?.state).join("|");
    if (key === this._key) return;
    this._key = key;
    this._paint();
  }

  connectedCallback() {
    this._observe();
  }

  disconnectedCallback() {
    this._ro?.disconnect();
    this._ro = null;
  }

  getCardSize() {
    return 12;
  }

  getGridOptions() {
    return { columns: "full", min_columns: 6 };
  }

  /* ---------- layout ---------- */

  _observe() {
    this._ro?.disconnect();
    if (!this._els || !this.isConnected) return;
    this._ro = new ResizeObserver(() => this._draw());
    this._ro.observe(this._els.map);
  }

  _node(parent, icon, name, entity, color) {
    const el = document.createElement(entity ? "button" : "div");
    el.className = "node";
    if (color) el.style.setProperty("--c", color);
    el.innerHTML = `<div class="n-head"><ha-icon></ha-icon><span></span></div><div class="n-sub"></div><div class="checks"></div>`;
    el.querySelector("ha-icon").setAttribute("icon", icon);
    el.querySelector(".n-head span").textContent = name;
    if (entity) el.addEventListener("click", () => this._moreInfo(entity));
    parent.append(el);
    return { el, name, sub: el.querySelector(".n-sub"), checks: el.querySelector(".checks") };
  }

  _render() {
    this.shadowRoot.innerHTML = `
      <style>${PTC_STYLE}</style>
      <ha-card>
        <div class="head">
          <span class="disc"><ha-icon icon="mdi:sitemap"></ha-icon></span>
          <div><div class="h-title"></div><div class="h-sub"></div></div>
        </div>
        <div class="map">
          <svg class="wires" aria-hidden="true"></svg>
          <div class="row edge"></div>
          <div class="row fw"></div>
          <div class="hosts"></div>
        </div>
        <div class="key">
          <span><svg><line class="wire flow" x1="0" x2="24" y1="2" y2="2"></line></svg>Traffic now</span>
          <span><svg><line class="wire" x1="0" x2="24" y1="2" y2="2"></line></svg>Ready</span>
          <span><svg><line class="wire bad" x1="0" x2="24" y1="2" y2="2"></line></svg>Broken</span>
          <span><ha-icon icon="mdi:database"></ha-icon>Uses the database</span>
        </div>
      </ha-card>`;
    const $ = (s) => this.shadowRoot.querySelector(s);
    this._els = { head: $(".head"), disc: $(".disc"), sub: $(".h-sub"), map: $(".map"), wires: $(".wires") };
    $(".h-title").textContent = this._config.title || "";
    this._els.head.hidden = this._config.title === false;
    if (this._config.title === false) this._els.head.style.display = "none";

    this._visitors = this._node($(".edge"), "mdi:account-group", "Visitors");
    this._visitors.sub.textContent = "HTTPS to roffe.uk";
    this._cloud = this._node($(".edge"), "mdi:cloud-outline", "Cloudflare");
    this._cloud.sub.textContent = "DNS and proxy, not checked";
    this._fw = this._node($(".fw"), "mdi:wall-fire", `${this._config.firewall.name} firewall`);

    const hosts = $(".hosts");
    hosts.style.setProperty("--n", this._pis.length);
    this._hosts = this._pis.map((p) => {
      const el = document.createElement("div");
      el.className = "host";
      el.style.setProperty("--c", p.color);
      const name = document.createElement("button");
      name.className = "h-name";
      name.innerHTML = `<ha-icon icon="mdi:raspberry-pi"></ha-icon><span></span><small></small><div class="stats"></div>`;
      name.querySelector("span").textContent = p.name;
      name.querySelector("small").textContent = p.address;
      name.addEventListener("click", () => this._moreInfo(`sensor.${p.prefix}_temperature`));
      el.append(name);
      hosts.append(el);
      const ipvs = this._node(el, "mdi:call-split", "IPVS", `sensor.${p.prefix}_connections`, p.color);
      const haproxy = this._node(el, "mdi:scale-balance", "HAProxy", `sensor.${p.prefix}_requests`, p.color);
      const sites = this._node(el, "mdi:web", "Sites", PTC_COPIES, p.color);
      const list = document.createElement("div");
      list.className = "list";
      sites.el.append(list);
      const db = this._node(el, "mdi:database", "PostgreSQL", PTC_COPYING, p.color);
      return { el, stats: name.querySelector(".stats"), ipvs, haproxy, sites, list, db };
    });

    this._ids = [PTC_COPIES, PTC_PRIMARY, PTC_COPYING, PTC_LAG, PTC_HITS, PTC_ERRORS, PTC_CHECKS, PTC_CERT, PTC_BACKUP];
    for (const p of this._pis) {
      this._ids.push(`binary_sensor.${p.prefix}_bgp`, `binary_sensor.${p.prefix}_in_pool`);
      for (const k of [...PTC_STATS, "connections", "requests"]) this._ids.push(`sensor.${p.prefix}_${k}`);
    }
    this._observe();
  }

  /* ---------- helpers ---------- */

  _state(id) {
    const s = this._hass?.states[id]?.state;
    return s == null || s === "unavailable" || s === "unknown" ? null : s;
  }

  _num(id) {
    const s = this._state(id);
    const n = Number(s);
    return s == null || s === "" || !Number.isFinite(n) ? null : n;
  }

  _fmt(v) {
    return new Intl.NumberFormat(this._hass?.locale?.language, { maximumFractionDigits: v < 10 ? 1 : 0 }).format(v);
  }

  // "otp:4 regex-fun:4" -> Map
  _pairs(id) {
    return new Map((this._state(id) || "").split(" ").filter((s) => s.includes(":")).map((s) => {
      const at = s.lastIndexOf(":");
      return [s.slice(0, at), s.slice(at + 1)];
    }));
  }

  _ago(id) {
    const h = (Date.now() - Date.parse(this._state(id) || "")) / 3600000;
    if (!Number.isFinite(h)) return null;
    return h < 1 ? "under 1 h ago" : h < 48 ? `${Math.round(h)} h ago` : `${Math.round(h / 24)} days ago`;
  }

  _sub(node, text, bad) {
    node.sub.textContent = text;
    node.sub.classList.toggle("bad", !!bad);
    node.el.classList.toggle("bad", !!bad);
  }

  // list: [label, true = passes / false = fails / null = no answer]
  _checks(node, list) {
    node.checks.replaceChildren(...list.map(([label, ok]) => {
      const el = document.createElement("span");
      el.className = `check${ok === false ? " fail" : ""}`;
      el.style.setProperty("--k", ok == null ? "var(--secondary-text-color)" : ok ? PTC_GOOD : PTC_BAD);
      el.title = ok == null ? "No answer" : ok ? "Passes" : "Fails";
      const icon = document.createElement("ha-icon");
      icon.setAttribute("icon", ok == null ? "mdi:help-circle-outline" : ok ? "mdi:check-circle" : "mdi:close-circle");
      const text = document.createElement("span");
      text.textContent = label;
      el.append(icon, text);
      return el;
    }));
    this._unanswered += list.filter((c) => c[1] == null).length;
    const failed = list.filter((c) => c[1] === false).map((c) => c[0]);
    if (failed.length) node.el.classList.add("bad");
    return failed;
  }

  _moreInfo(entityId) {
    this.dispatchEvent(new CustomEvent("hass-more-info", { detail: { entityId }, bubbles: true, composed: true }));
  }

  /* ---------- live values ---------- */

  _paint() {
    if (!this._hass) return;
    // "herkules:-1" = not on the first Pi, up on the second
    const copies = (this._state(PTC_COPIES) || "").split(" ").filter(Boolean).map((s) => {
      const at = s.lastIndexOf(":");
      return { name: s.slice(0, at), on: [...s.slice(at + 1)] };
    });
    const primary = (this._state(PTC_PRIMARY) || "").split(" ").filter(Boolean);
    const copying = this._state(PTC_COPYING);
    const lag = this._num(PTC_LAG);
    const hits = this._pairs(PTC_HITS), errors = this._pairs(PTC_ERRORS);
    const cert = this._num(PTC_CERT), backup = this._ago(PTC_BACKUP);
    const checks = this._pairs(PTC_CHECKS);
    const failing = [];
    this._unanswered = 0;
    // A Pi answers what its own HAProxy took, plus what a Pi without the site sent over
    const served = (from, c, i) => {
      if (!from.has(c.name)) return null;
      const by = from.get(c.name).split("/").map(Number);
      const has = (j) => c.on[j] === "0" || c.on[j] === "1";
      return by.reduce((n, v, j) => n + (j === i || !has(j) ? v : 0), 0);
    };
    const usesDb = new Set(this._config.database_sites);

    const pis = this._pis.map((p, i) => {
      const up = this._num(`sensor.${p.prefix}_temperature`) != null;
      const bgp = this._state(`binary_sensor.${p.prefix}_bgp`);
      const pool = this._state(`binary_sensor.${p.prefix}_in_pool`);
      return {
        ...p, up, bgp, pool,
        conns: this._num(`sensor.${p.prefix}_connections`),
        reqs: this._num(`sensor.${p.prefix}_requests`),
        sites: copies.filter((c) => c.on[i] === "0" || c.on[i] === "1").map((c) => ({ name: c.name, up: up && c.on[i] === "1", hits: served(hits, c, i), errors: served(errors, c, i) || 0 })),
        primary: primary.includes(p.prefix),
      };
    });

    pis.forEach((p, i) => {
      const h = this._hosts[i];
      h.el.classList.toggle("away", !p.up);
      const per = (v, unit) => (v == null ? "–" : `${this._fmt(v)} ${unit}`);
      const stat = (key, label, unit) => {
        const v = this._num(`sensor.${p.prefix}_${key}`);
        return v == null ? null : `${label}${this._fmt(Math.round(v))}${unit}`;
      };
      const fan = this._num(`sensor.${p.prefix}_fan_level`);
      h.stats.textContent = [
        stat("temperature", "", "°C"), stat("cpu", "CPU ", "%"), stat("memory", "Memory ", "%"), stat("disk", "Disk ", "%"),
        fan == null ? null : fan ? `Fan ${fan}` : "Fan off",
      ].filter(Boolean).join(" · ") || "Not answering";
      if (!p.up) {
        for (const n of [h.ipvs, h.haproxy, h.sites, h.db]) this._sub(n, "Not answering", true);
      } else {
        this._sub(h.ipvs, p.bgp === "off" ? "BGP down, no traffic" : per(p.conns, "conn/min"), p.bgp === "off");
        this._sub(h.haproxy, p.pool === "off" ? "Fails its health check" : per(p.reqs, "req/min"), p.pool === "off");
        const n = p.sites.filter((s) => s.up).length;
        this._sub(h.sites, p.sites.length ? `${n} of ${p.sites.length} up${hits.size ? ", requests in 24 h" : ""}` : "–", n < p.sites.length);
        if (!primary.length) this._sub(h.db, "–");
        else if (p.primary) this._sub(h.db, primary.length > 1 ? "Two Pis take writes" : "Main, takes writes", primary.length > 1);
        else this._sub(h.db, copying === "off" ? "Copy, stopped" : lag > 5 ? `Copy, ${this._fmt(lag)} s behind` : copying === "on" ? "Copy, up to date" : "Copy", copying === "off");
      }
      const flag = (s) => (!p.up || s == null || s === "-" ? null : s === "on" || s === "1");
      const check = (key) => flag(checks.get(key)?.[i]);
      const http = p.sites.filter((s) => s.up).length;
      const age = (Date.now() - Date.parse(this._state(PTC_BACKUP) || "")) / 3600000;
      const both = [
        this._checks(h.ipvs, [["keepalived", check("keepalived")], ["Fit to announce", check("announce")], ["FRR routing", check("frr")], ["Connection sync", check("sync")]]),
        this._checks(h.haproxy, [
          ["Service", check("haproxy")],
          ["/healthz", flag(p.pool)],
          [cert == null ? "Certificate" : `Certificate ${this._fmt(cert)} days`, !p.up || cert == null ? null : cert >= 14],
        ]),
        this._checks(h.sites, [["HTTP checks", !p.up || !p.sites.length ? null : http === p.sites.length], ["Containers", check("containers")]]),
        this._checks(h.db, [
          ["Answers", check("postgres")],
          ...(p.primary || !primary.length ? [] : [["Replication", flag(copying)]]),
          ...(p.primary ? [[backup ? `Backup ${backup}` : "Backup", backup ? age <= 36 : null]] : []),
        ]),
      ];
      failing.push(...both.flat().map((c) => `${p.name} ${c}`));
      h.list.replaceChildren(...p.sites.map((s) => {
        const el = document.createElement("span");
        el.className = "site";
        el.style.setProperty("--d", s.up ? PTC_GOOD : PTC_BAD);
        const dot = document.createElement("span");
        dot.className = "dot";
        const name = document.createElement("span");
        name.textContent = s.up ? s.name : `${s.name} down`;
        el.append(dot, name);
        if (usesDb.has(s.name)) {
          const icon = document.createElement("ha-icon");
          icon.setAttribute("icon", "mdi:database");
          icon.setAttribute("title", "Uses the database");
          el.append(icon);
        }
        const err = s.errors;
        if (s.hits != null || err) {
          const num = document.createElement("span");
          num.className = "num";
          num.textContent = s.hits == null ? "" : this._fmt(s.hits);
          if (err) {
            const e = document.createElement("span");
            e.className = "err";
            e.textContent = ` ${this._fmt(err)} failed`;
            e.title = "Server errors in 24 h";
            num.append(e);
          }
          el.append(num);
        }
        return el;
      }));
    });

    // Wires: [from, to, state, colour, shape]. State: flow, ready, bad or off.
    const serves = pis.map((p) => p.up && p.bgp === "on");
    const total = pis.reduce((n, p, i) => n + (serves[i] ? p.conns || 0 : 0), 0);
    const inbound = !serves.some(Boolean) ? "bad" : total > 0 ? "flow" : "ready";
    const outer = inbound === "bad" ? "off" : inbound;
    const W = [
      [this._visitors, this._cloud, outer, "var(--primary-text-color)", "h"],
      [this._cloud, this._fw, outer, "var(--primary-text-color)", "v"],
    ];
    pis.forEach((p, i) => {
      const h = this._hosts[i];
      const known = !p.up || p.bgp != null;
      W.push([this._fw, h, !known ? "off" : !serves[i] ? "bad" : p.conns > 0 ? "flow" : "ready", p.color, "v"]);
      // IPVS hashes each connection to HAProxy on any Pi in the pool
      pis.forEach((q, j) => {
        const state = !serves[i] || q.pool == null && q.up ? "off" : !q.up || q.pool === "off" ? "bad" : p.conns > 0 && q.reqs > 0 ? "flow" : "ready";
        W.push([h.ipvs, this._hosts[j].haproxy, state, p.color, "v"]);
      });
      // HAProxy uses its own Pi's copy, and another Pi's when it has none
      const working = p.up && p.pool !== "off";
      if (p.sites.length) {
        const any = p.sites.some((s) => s.up);
        W.push([h.haproxy, h.sites, !working ? "off" : !any ? "bad" : p.reqs > 0 ? "flow" : "ready", p.color, "v"]);
      }
      pis.forEach((q, j) => {
        if (i === j || !working) return;
        const remote = copies.filter((c) => c.on[i] !== "1" && (c.on[j] === "0" || c.on[j] === "1"));
        if (!remote.length) return;
        W.push([h.haproxy, this._hosts[j].sites, q.up && remote.some((c) => c.on[j] === "1") ? "ready" : "bad", p.color, "v"]);
      });
      // Sites write to the main database, wherever it is
      const db = p.sites.filter((s) => usesDb.has(s.name));
      if (db.length && primary.length) {
        pis.forEach((q, j) => {
          if (q.primary) W.push([h.sites, this._hosts[j].db, !p.up ? "off" : q.up ? "ready" : "bad", p.color, "v"]);
        });
      }
      if (p.primary && primary.length === 1) {
        pis.forEach((q, j) => {
          if (i === j) return;
          const state = copying == null ? "off" : copying === "on" && p.up && q.up ? "flow" : "bad";
          W.push([h.db, this._hosts[j].db, state, p.color, "h", "back"]);
        });
      }
    });
    this._wires = W;

    // Firewall and status line
    const n = serves.filter(Boolean).length;
    this._sub(this._fw, `${this._config.firewall.address} · shares ${this._config.service} between ${n} of ${pis.length} Pis`, !n);
    failing.push(...this._checks(this._fw, pis.map((p) => [`BGP to ${p.name}`, !p.up ? false : p.bgp == null ? null : p.bgp === "on"])));
    const data = pis.some((p) => p.up);
    const broken = failing.length || W.some((w) => w[2] === "bad") || pis.some((p) => p.sites.some((s) => !s.up));
    const lost = copies.filter((c) => !c.on.some((v, i) => v === "1" && pis[i]?.up));
    this._els.sub.textContent = !data ? "No data from the Pis"
      : !n ? "Nothing reaches the sites: no Pi is taking traffic"
      : lost.length ? `Offline: ${lost.map((c) => c.name).join(", ")}`
      : failing.length ? `Sites are still served, but failing: ${failing.join(", ")}`
      : broken ? "Part of the path is broken, but the sites are still served"
      : this._unanswered ? `Sites are served · ${this._unanswered} health checks have no answer`
      : `Every health check passes · ${this._fmt(total)} new connections a minute`;
    this._els.disc.style.setProperty("--c", !n || lost.length ? PTC_BAD : broken ? PTC_WARN : PTC_GOOD);
    this._draw();
  }

  /* ---------- wires ---------- */

  _draw() {
    if (!this._wires || !this._els.map.clientWidth) return;
    const base = this._els.map.getBoundingClientRect();
    const box = (n) => {
      const r = n.el.getBoundingClientRect();
      return { l: r.left - base.left, r: r.right - base.left, t: r.top - base.top, b: r.bottom - base.top };
    };
    const mid = (a, b) => (a + b) / 2;
    const paths = this._wires.map(([from, to, state, color, shape, extra]) => {
      const a = box(from), b = box(to);
      let d;
      if (shape === "h") {
        const y = mid(Math.max(a.t, b.t), Math.min(a.b, b.b));
        const right = a.r <= b.l;
        d = `M${right ? a.r : a.l},${y}L${right ? b.l : b.r},${y}`;
      } else {
        // Straight down where the boxes overlap. Otherwise leave and arrive a little
        // towards the other end, so crossing wires don't share a point.
        const l = Math.max(a.l, b.l), r = Math.min(a.r, b.r), over = r - l > 24;
        const ax = mid(a.l, a.r), bx = mid(b.l, b.r);
        const lean = (w, dx) => (Math.abs(dx) < 4 ? 0 : Math.sign(dx) * w * 0.22);
        const x1 = over ? mid(l, r) : ax + lean(a.r - a.l, bx - ax), x2 = over ? x1 : bx - lean(b.r - b.l, bx - ax);
        const my = mid(a.b, b.t);
        d = `M${x1},${a.b}C${x1},${my} ${x2},${my} ${x2},${b.t}`;
      }
      const p = document.createElementNS("http://www.w3.org/2000/svg", "path");
      p.setAttribute("d", d);
      p.setAttribute("class", `wire ${state}${extra ? ` ${extra}` : ""}`);
      if (state === "flow" || state === "ready") p.style.setProperty("--c", color);
      return p;
    });
    this._els.wires.replaceChildren(...paths);
  }
}

if (!customElements.get("pi-topology-card")) customElements.define("pi-topology-card", PiTopologyCard);

window.customCards = window.customCards || [];
window.customCards.push({
  type: "pi-topology-card",
  name: "Pi Topology Card",
  description: "Live diagram of the path to the sites: Cloudflare, pfSense, the Pis' load balancers, sites and database",
});
