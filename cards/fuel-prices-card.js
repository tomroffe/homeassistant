/**
 * fuel-prices-card  (v1)
 * Same look as travel-time-card, energy-usage-card and the other cards here.
 * For the Fuel Prices integration (HACS, domain `fuel_prices`): one sensor per
 * station whose state is the station name and whose attributes hold the prices
 * (`available_fuels`, £ per litre), location, brand and opening times.
 *
 * - Fuel picker (Unleaded E10, Super unleaded E5, Diesel B7, Premium diesel, HVO),
 *   distance filter and "Open now" filter. All of it remembers the last choice
 *   per device.
 * - Four tiles: cheapest, closest, best value (fill-up plus the round trip to get
 *   there, against filling at the closest) and the local average and spread.
 * - Price against distance: every station as a dot, with a break-even line.
 *   Anything under the line saves money even after the drive there and back.
 * - Price trend from recorder history (cheapest, average, closest, and the
 *   station you have open), with the change since the last price per station.
 * - Station list sorted by price, distance or value. Tap a station for every
 *   fuel it sells, how old each price is, the fill-up and trip cost, this
 *   week's opening hours, amenities, phone and directions.
 *
 * Config (everything is optional):
 *   type: custom:fuel-prices-card
 *   title: Fuel prices
 *   fuel: E10                 # starting fuel: E10, E5, B7, SDV, HVO
 *   fuels: [E10, E5, B7, SDV] # which fuels to offer, in this order (default: all found)
 *   entities: [...]           # default: every station sensor found
 *   exclude: [sensor.x]
 *   home: zone.home           # or { latitude: .., longitude: .. }
 *   unit: mi                  # mi or km (default mi in the UK)
 *   radii: [5, 10]            # distance filter choices, plus "All"
 *   tank: 50                  # litres per fill-up
 *   mpg: 45                   # car economy for the trip cost (UK mpg) ...
 *   # l_per_100km: 6.3        # ... or this
 *   road_factor: 1.3          # road distance ÷ straight-line distance
 *   stale_days: 7             # older prices are flagged and left out of the tiles
 *   history_days: 10          # trend length (the recorder keeps 10 days by default)
 *
 * Install: copy to /config/www/fuel-prices-card.js and add the resource
 * /local/fuel-prices-card.js?v=1 (type: JavaScript module).
 */

const FP_HOUR = 3600000;
const FP_DAY = 24 * FP_HOUR;
const FP_REFRESH_MS = 30 * 60 * 1000;
const FP_KM_PER_MI = 1.609344;
const FP_L_PER_GAL = 4.54609;
const FP_GOOD = "#66bb6a";
const FP_MID = "#ffb300";
const FP_BAD = "#ef5350";
const FP_STORE = "fuel-prices-card:";

const FP_FUELS = {
  E10: { name: "Unleaded", short: "Unleaded", code: "E10", color: "#66bb6a", icon: "mdi:gas-station" },
  E5: { name: "Super unleaded", short: "Super", code: "E5", color: "#26a69a", icon: "mdi:gas-station" },
  B7: { name: "Diesel", short: "Diesel", code: "B7", color: "#90a4ae", icon: "mdi:gas-station" },
  SDV: { name: "Premium diesel", short: "Premium diesel", code: "SDV", color: "#7986cb", icon: "mdi:gas-station" },
  B10: { name: "Diesel B10", short: "B10", code: "B10", color: "#a1887f", icon: "mdi:gas-station" },
  HVO: { name: "HVO", short: "HVO", code: "HVO", color: "#8d6e63", icon: "mdi:leaf" },
};
const FP_FUEL_ORDER = ["E10", "E5", "B7", "SDV", "B10", "HVO"];

const FP_BRANDS = [
  [/\besso\b/, "Esso", "#ef5350"],
  [/\bbp\b/, "BP", "#43a047"],
  [/shell/, "Shell", "#fdd835"],
  [/texaco/, "Texaco", "#e53935"],
  [/\bjet\b/, "JET", "#fbc02d"],
  [/murco/, "Murco", "#d32f2f"],
  [/\bgulf\b/, "Gulf", "#fb8c00"],
  [/asda/, "Asda", "#7cb342"],
  [/sainsbury/, "Sainsbury's", "#ef6c00"],
  [/tesco/, "Tesco", "#42a5f5"],
  [/morrisons/, "Morrisons", "#fdd835"],
  [/co-?op/, "Co-op", "#29b6f6"],
  [/applegreen/, "Applegreen", "#66bb6a"],
  [/valero/, "Valero", "#29b6f6"],
  [/costco/, "Costco", "#e53935"],
];

const FP_AMENITIES = {
  twenty_four_hour_fuel: ["24-hour fuel", "mdi:hours-24"],
  car_wash: ["Car wash", "mdi:car-wash"],
  air_pump_or_screenwash: ["Air and screenwash", "mdi:tire"],
  adblue_pumps: ["AdBlue pump", "mdi:gas-station-outline"],
  adblue_packaged: ["AdBlue (packaged)", "mdi:bottle-tonic-outline"],
  customer_toilets: ["Toilets", "mdi:toilet"],
  water_filling: ["Water", "mdi:water-outline"],
};

const FP_DAYS = ["sunday", "monday", "tuesday", "wednesday", "thursday", "friday", "saturday"];
const FP_ACRONYMS = new Set(["MFG", "BP", "SF", "JET", "HVO", "UK", "A12", "A120", "A14", "A133", "M25", "EG", "CO-OP"]);

const FP_STYLE = `
  ha-card { padding: 12px; container-type: inline-size; }
  button { font: inherit; color: inherit; background: none; border: none; padding: 0; cursor: pointer; text-align: left; }
  button:focus-visible, a:focus-visible { outline: 2px solid var(--primary-color); outline-offset: 2px; }
  .panel { border-radius: 12px; background: color-mix(in srgb, var(--primary-text-color) 6%, transparent); }
  .disc { flex: none; width: 28px; height: 28px; border-radius: 50%; display: flex; align-items: center; justify-content: center;
    color: var(--c); background: color-mix(in srgb, var(--c) 20%, transparent); }
  .disc ha-icon { --mdc-icon-size: 17px; }
  .num { font-variant-numeric: tabular-nums; }
  .good { color: ${FP_GOOD}; } .mid { color: ${FP_MID}; } .bad { color: ${FP_BAD}; }
  .muted { color: var(--secondary-text-color); }

  .head { display: flex; align-items: center; justify-content: space-between; gap: 8px 12px; flex-wrap: wrap; }
  .titles { display: flex; flex-direction: column; min-width: 0; }
  .title { font-size: 16px; font-weight: 500; }
  .stamp { font-size: 12px; color: var(--secondary-text-color); font-variant-numeric: tabular-nums; }
  .seg { display: flex; flex: none; padding: 2px; border-radius: 10px; background: color-mix(in srgb, var(--primary-text-color) 6%, transparent); max-width: 100%; overflow-x: auto; scrollbar-width: none; }
  .seg::-webkit-scrollbar { display: none; }
  .seg button { color: var(--secondary-text-color); font-size: 12px; padding: 4px 9px; border-radius: 8px; white-space: nowrap; display: flex; align-items: center; gap: 5px; }
  .seg button[aria-pressed="true"] { background: color-mix(in srgb, var(--primary-text-color) 12%, transparent); color: var(--primary-text-color); }
  .seg button .fd { width: 8px; height: 8px; border-radius: 50%; background: var(--c); }
  .seg.fuels button { font-size: 13px; padding: 5px 10px; }
  .filters { display: flex; align-items: center; gap: 6px; flex-wrap: wrap; margin-top: 8px; }
  .chip { display: flex; align-items: center; gap: 4px; font-size: 12px; padding: 4px 10px; border-radius: 10px; color: var(--secondary-text-color);
    background: color-mix(in srgb, var(--primary-text-color) 6%, transparent); white-space: nowrap; }
  .chip ha-icon { --mdc-icon-size: 15px; }
  .chip[aria-pressed="true"] { color: var(--primary-text-color); background: color-mix(in srgb, ${FP_GOOD} 22%, transparent); }
  .count { margin-left: auto; font-size: 12px; color: var(--secondary-text-color); white-space: nowrap; }

  .cols { display: grid; grid-template-columns: minmax(0, 1fr); gap: 6px; margin-top: 8px; align-items: start; }
  .col { display: flex; flex-direction: column; gap: 6px; min-width: 0; }
  @container (min-width: 880px) { .cols { grid-template-columns: minmax(0, 1.1fr) minmax(0, 1fr); } }

  .heroes { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 6px; }
  @container (min-width: 620px) and (max-width: 879px) { .heroes { grid-template-columns: repeat(4, minmax(0, 1fr)); } }
  .hero { display: flex; flex-direction: column; min-width: 0; padding: 10px 12px; border-radius: 12px;
    background: color-mix(in srgb, var(--primary-text-color) 6%, transparent); }
  button.hero:hover { background: color-mix(in srgb, var(--primary-text-color) 9%, transparent); }
  .hero.sel { box-shadow: inset 0 0 0 1.5px color-mix(in srgb, var(--c) 75%, transparent); }
  .h-head { display: flex; align-items: center; gap: 8px; min-width: 0; }
  .h-label { font-size: 13px; color: var(--secondary-text-color); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .h-val { display: flex; align-items: baseline; gap: 4px; margin-top: 8px; line-height: 1; }
  .h-val .v { font-size: 26px; font-variant-numeric: tabular-nums; }
  .h-val .u { font-size: 13px; color: var(--secondary-text-color); }
  .h-name { font-size: 13px; margin-top: 5px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .h-sub { font-size: 12px; color: var(--secondary-text-color); margin-top: 2px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; font-variant-numeric: tabular-nums; }
  .h-sub.lvl { color: var(--lvl, var(--secondary-text-color)); }
  @container (max-width: 520px) {
    .h-name, .h-sub { white-space: normal; overflow-wrap: anywhere; }
    .h-label { font-size: 12px; }
    .h-val .v { font-size: 24px; }
    .sc-sub { display: none; }
  }

  .chart { padding: 10px 12px 8px; }
  .top { display: flex; align-items: center; justify-content: space-between; gap: 8px; min-height: 28px; }
  .p-title { font-size: 13px; font-weight: 500; white-space: nowrap; }
  .legend { display: flex; flex-wrap: wrap; align-items: center; gap: 2px 12px; font-size: 12px; color: var(--secondary-text-color); min-width: 0; font-variant-numeric: tabular-nums; margin-top: 4px; min-height: 18px; }
  .lg { display: flex; align-items: center; gap: 5px; white-space: nowrap; }
  .lg b { font-weight: 500; color: var(--primary-text-color); }
  .when { color: var(--primary-text-color); font-weight: 500; }
  .sw { width: 10px; height: 3px; border-radius: 2px; background: var(--c); }
  .sw.dash { background: repeating-linear-gradient(90deg, var(--c) 0 3px, transparent 3px 5px); }
  .sw.fill { height: 8px; background: color-mix(in srgb, ${FP_GOOD} 22%, transparent); border-top: 1.5px dashed ${FP_GOOD}; border-radius: 0; }
  .sw.ring { width: 9px; height: 9px; border-radius: 50%; background: none; box-shadow: inset 0 0 0 2px var(--c); }

  .plot { position: relative; height: 196px; margin-top: 6px; touch-action: pan-y; user-select: none; -webkit-user-select: none; }
  .area { position: absolute; left: 40px; right: 6px; top: 6px; bottom: 20px; }
  .area svg { position: absolute; inset: 0; width: 100%; height: 100%; overflow: visible; }
  .grid line { stroke: color-mix(in srgb, var(--primary-text-color) 8%, transparent); vector-effect: non-scaling-stroke; }
  .grid line.day { stroke: color-mix(in srgb, var(--primary-text-color) 14%, transparent); }
  .be { fill: none; stroke: ${FP_GOOD}; stroke-width: 1.5; stroke-dasharray: 5 4; vector-effect: non-scaling-stroke; }
  .be-area { fill: color-mix(in srgb, ${FP_GOOD} 12%, transparent); stroke: none; }
  .avg { stroke: var(--secondary-text-color); stroke-dasharray: 2 3; vector-effect: non-scaling-stroke; opacity: 0.7; }
  .ln { fill: none; vector-effect: non-scaling-stroke; stroke-linejoin: round; stroke-linecap: round; stroke-width: 2.25; }
  .ln.dash { stroke-width: 1.5; stroke-dasharray: 4 3; }
  .ln.focus { stroke-width: 2.5; }
  .dot { position: absolute; width: 12px; height: 12px; margin: -6px 0 0 -6px; border-radius: 50%; background: var(--lvl);
    box-shadow: 0 0 0 2px var(--card-background-color, var(--ha-card-background, #1c1c1c)); transition: transform 0.12s; z-index: 1; }
  .dot.mark { width: 14px; height: 14px; margin: -7px 0 0 -7px; z-index: 2; }
  .dot.cheapest { box-shadow: 0 0 0 2px var(--card-background-color, #1c1c1c), 0 0 0 4px ${FP_GOOD}; }
  .dot.closest { box-shadow: 0 0 0 2px var(--card-background-color, #1c1c1c), 0 0 0 4px var(--primary-text-color); }
  .dot.best { box-shadow: 0 0 0 2px var(--card-background-color, #1c1c1c), 0 0 0 4px var(--primary-color); }
  .dot.stale { opacity: 0.45; }
  .dot:hover, .dot.hl { transform: scale(1.35); z-index: 3; }
  .dot.home { background: var(--primary-text-color); width: 8px; height: 8px; margin: -4px 0 0 -4px; opacity: 0.6; pointer-events: none; box-shadow: none; }
  .ax { position: absolute; left: 0; width: 34px; text-align: right; font-size: 11px; line-height: 1; transform: translateY(-50%); font-variant-numeric: tabular-nums; pointer-events: none; color: var(--secondary-text-color); }
  .xax { position: absolute; left: 40px; right: 6px; bottom: 0; height: 13px; font-size: 11px; color: var(--secondary-text-color); pointer-events: none; font-variant-numeric: tabular-nums; }
  .xax span { position: absolute; transform: translateX(-50%); white-space: nowrap; }
  .cursor { position: absolute; top: 0; bottom: 0; width: 1px; background: var(--primary-text-color); opacity: 0.5; pointer-events: none; display: none; }
  .plot.scrub .cursor { display: block; }
  .trend .plot { cursor: crosshair; height: 150px; }
  .note { display: flex; align-items: center; gap: 6px; margin-top: 6px; padding-top: 8px; font-size: 12px; color: var(--secondary-text-color);
    border-top: 1px solid color-mix(in srgb, var(--primary-text-color) 8%, transparent); }
  .note ha-icon { --mdc-icon-size: 16px; flex: none; color: var(--c, var(--secondary-text-color)); }
  .note span { min-width: 0; }
  .msg { padding: 24px 8px; text-align: center; font-size: 13px; color: var(--secondary-text-color); }

  .list { padding: 6px; }
  .l-head { display: flex; align-items: center; justify-content: space-between; gap: 8px; padding: 4px 6px 6px; }
  .rows { display: flex; flex-direction: column; gap: 2px; }
  .row { border-radius: 10px; }
  .row.open { background: color-mix(in srgb, var(--primary-text-color) 5%, transparent); }
  .r-main { display: grid; grid-template-columns: 28px minmax(0, 1fr) auto; align-items: center; gap: 10px; width: 100%; padding: 8px 6px; border-radius: 10px; }
  .r-main:hover { background: color-mix(in srgb, var(--primary-text-color) 5%, transparent); }
  .r-info { display: flex; flex-direction: column; min-width: 0; gap: 1px; }
  .r-name { display: flex; align-items: center; gap: 6px; min-width: 0; font-size: 14px; }
  .r-name .n { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; min-width: 0; }
  .tag { flex: none; font-size: 10.5px; line-height: 1; padding: 3px 6px; border-radius: 6px; font-weight: 500; letter-spacing: 0.01em;
    color: var(--c); background: color-mix(in srgb, var(--c) 18%, transparent); }
  .r-sub { font-size: 12px; color: var(--secondary-text-color); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; font-variant-numeric: tabular-nums; }
  .r-sub .st { color: var(--sc, var(--secondary-text-color)); }
  .r-price { display: flex; flex-direction: column; align-items: flex-end; gap: 2px; font-variant-numeric: tabular-nums; }
  .r-price .p { font-size: 18px; line-height: 1.1; color: var(--lvl, var(--primary-text-color)); display: flex; align-items: center; gap: 4px; }
  .r-price .p ha-icon { --mdc-icon-size: 14px; color: ${FP_MID}; }
  .r-price .d { font-size: 11.5px; color: var(--secondary-text-color); white-space: nowrap; }
  .bar { position: relative; width: 64px; height: 4px; border-radius: 2px; background: color-mix(in srgb, var(--primary-text-color) 10%, transparent); }
  .bar i { position: absolute; top: -2px; width: 8px; height: 8px; margin-left: -4px; border-radius: 50%; background: var(--lvl); }
  .row.none .r-main { opacity: 0.5; }
  .row.closed .r-name .n { opacity: 0.75; }
  .more { font-size: 12px; color: var(--secondary-text-color); padding: 8px 6px 4px; text-align: center; }

  .det { padding: 0 10px 12px 44px; display: flex; flex-direction: column; gap: 10px; font-size: 12.5px; }
  @container (max-width: 420px) { .det { padding-left: 10px; } }
  .d-fuels { display: grid; grid-template-columns: repeat(auto-fill, minmax(104px, 1fr)); gap: 6px; }
  .d-fuel { padding: 7px 9px; border-radius: 10px; background: color-mix(in srgb, var(--primary-text-color) 6%, transparent); display: flex; flex-direction: column; gap: 1px; min-width: 0; }
  .d-fuel.sel { box-shadow: inset 0 0 0 1.5px color-mix(in srgb, var(--c) 70%, transparent); }
  .d-fuel .fn { font-size: 11.5px; color: var(--secondary-text-color); display: flex; align-items: center; gap: 5px; white-space: nowrap; overflow: hidden; }
  .d-fuel .fp { font-size: 16px; font-variant-numeric: tabular-nums; color: var(--lvl, var(--primary-text-color)); }
  .d-fuel .fa { font-size: 11px; color: var(--secondary-text-color); white-space: nowrap; font-variant-numeric: tabular-nums; }
  .d-fuel .fa.old { color: ${FP_MID}; }
  .d-grid { display: grid; grid-template-columns: minmax(0, 1fr); gap: 10px; }
  @container (min-width: 560px) { .d-grid { grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); } }
  .d-h { font-size: 11.5px; color: var(--secondary-text-color); text-transform: uppercase; letter-spacing: 0.04em; margin-bottom: 4px; }
  .kv { display: grid; grid-template-columns: auto 1fr; gap: 2px 12px; font-variant-numeric: tabular-nums; }
  .kv > span:nth-child(odd) { color: var(--secondary-text-color); }
  .kv > span:nth-child(even) { text-align: right; }
  .kv .today { color: var(--primary-text-color); font-weight: 500; }
  .ams { display: flex; flex-wrap: wrap; gap: 4px; }
  .am { display: flex; align-items: center; gap: 4px; padding: 3px 8px; border-radius: 8px; font-size: 12px;
    background: color-mix(in srgb, var(--primary-text-color) 6%, transparent); }
  .am ha-icon { --mdc-icon-size: 14px; color: var(--secondary-text-color); }
  .acts { display: flex; flex-wrap: wrap; gap: 6px; }
  .act { display: flex; align-items: center; gap: 5px; padding: 6px 12px; border-radius: 10px; font-size: 13px; text-decoration: none; color: var(--primary-text-color);
    background: color-mix(in srgb, var(--primary-color) 18%, transparent); }
  .act.alt { background: color-mix(in srgb, var(--primary-text-color) 8%, transparent); }
  .act ha-icon { --mdc-icon-size: 16px; }
`;

class FuelPricesCard extends HTMLElement {
  static getStubConfig() {
    return { fuel: "E10" };
  }

  setConfig(config) {
    this._config = {
      unit: null,
      radii: [5, 10],
      tank: 50,
      mpg: 45,
      road_factor: 1.3,
      stale_days: 7,
      history_days: 10,
      ...(config || {}),
    };
    this._exclude = new Set(this._config.exclude || []);
    this._fuel = this._load("fuel") || this._config.fuel || "E10";
    this._radius = this._load("radius") ?? "all";
    this._openOnly = this._load("open") === "1";
    this._sort = this._load("sort") || "price";
    this._expanded = null;
    this._hover = null;
    this._hist = null;
    this._fetchedAt = 0;
    if (!this.shadowRoot) this.attachShadow({ mode: "open" });
    this._render();
    if (this._hass) this.hass = this._hass;
  }

  set hass(hass) {
    this._hass = hass;
    if (!this._els) return;
    const ids = this._stationIds();
    const key = ids.map((id) => hass.states[id]).concat(hass.states[this._homeEntity()]);
    if (!this._loading && ids.length && Date.now() - this._fetchedAt > FP_REFRESH_MS) this._fetch(ids);
    if (this._lastKey && key.length === this._lastKey.length && key.every((s, i) => s === this._lastKey[i])) return;
    this._lastKey = key;
    this._paint();
  }

  connectedCallback() {
    // Opening states ("Closes soon", "Open now") change with the clock
    this._tick = setInterval(() => this._hass && this._els && this._paint(), 60000);
  }

  disconnectedCallback() {
    clearInterval(this._tick);
  }

  getCardSize() {
    return 12;
  }

  getGridOptions() {
    return { columns: "full", min_columns: 6 };
  }

  /* ---------- storage ---------- */

  _load(k) {
    try {
      return localStorage.getItem(FP_STORE + k);
    } catch (e) {
      return null;
    }
  }

  _save(k, v) {
    try {
      localStorage.setItem(FP_STORE + k, String(v));
    } catch (e) {
      /* private mode */
    }
  }

  /* ---------- layout ---------- */

  _render() {
    const title = this._config.title;
    this.shadowRoot.innerHTML = `
      <style>${FP_STYLE}</style>
      <ha-card>
        <div class="head">
          <div class="titles">${title === false ? "" : `<span class="title">${this._esc(title || "Fuel prices")}</span>`}<span class="stamp"></span></div>
          <div class="seg fuels" role="group" aria-label="Fuel"></div>
        </div>
        <div class="filters">
          <div class="seg radius" role="group" aria-label="Distance"></div>
          <button class="chip openf" aria-pressed="false"><ha-icon icon="mdi:clock-outline"></ha-icon>Open now</button>
          <span class="count"></span>
        </div>
        <div class="cols">
          <div class="col">
            <div class="heroes"></div>
            <div class="panel chart scatter">
              <div class="top"><span class="p-title">Price against distance</span><span class="stamp sc-sub"></span></div>
              <div class="legend sc-legend"></div>
              <div class="sc-body"></div>
            </div>
            <div class="panel chart trend">
              <div class="top"><span class="p-title">Price trend</span><span class="stamp tr-sub"></span></div>
              <div class="legend tr-legend"></div>
              <div class="tr-body"><div class="msg">Loading history…</div></div>
            </div>
          </div>
          <div class="col">
            <div class="panel list">
              <div class="l-head"><span class="p-title">Stations</span><div class="seg sort" role="group" aria-label="Sort"></div></div>
              <div class="rows"></div>
              <div class="more"></div>
            </div>
          </div>
        </div>
      </ha-card>`;
    const $ = (s) => this.shadowRoot.querySelector(s);
    this._els = {
      stamp: $(".head .stamp"),
      fuels: $(".fuels"),
      radius: $(".radius"),
      openf: $(".openf"),
      count: $(".count"),
      heroes: $(".heroes"),
      scSub: $(".sc-sub"),
      scLegend: $(".sc-legend"),
      scBody: $(".sc-body"),
      trSub: $(".tr-sub"),
      trLegend: $(".tr-legend"),
      trBody: $(".tr-body"),
      sort: $(".sort"),
      rows: $(".rows"),
      more: $(".more"),
    };
    this._els.openf.addEventListener("click", () => {
      this._openOnly = !this._openOnly;
      this._save("open", this._openOnly ? "1" : "0");
      this._paint();
    });
    this._seg(this._els.sort, [["price", "Price"], ["distance", "Distance"], ["value", "Value"]], () => this._sort, (v) => {
      this._sort = v;
      this._save("sort", v);
      this._paint();
    });
  }

  _seg(el, items, get, set) {
    el.innerHTML = "";
    for (const [v, label, color] of items) {
      const b = document.createElement("button");
      b.innerHTML = color ? `<span class="fd" style="--c:${color}"></span>${this._esc(label)}` : this._esc(label);
      b.setAttribute("aria-pressed", String(String(get()) === String(v)));
      b.addEventListener("click", () => {
        if (String(get()) === String(v)) return;
        set(v);
        el.querySelectorAll("button").forEach((x) => x.setAttribute("aria-pressed", String(x === b)));
      });
      el.append(b);
    }
  }

  /* ---------- helpers ---------- */

  _esc(s) {
    return String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
  }

  _lang() {
    return this._hass?.locale?.language || "en-GB";
  }

  _time(t) {
    return new Date(t).toLocaleTimeString(this._lang(), { hour: "2-digit", minute: "2-digit" });
  }

  _date(t) {
    return new Date(t).toLocaleDateString(this._lang(), { day: "numeric", month: "short" });
  }

  _ago(t) {
    const d = Date.now() - t;
    if (!Number.isFinite(d)) return "";
    if (d < FP_HOUR) return `${Math.max(1, Math.round(d / 60000))} min ago`;
    if (d < FP_DAY) return `${Math.round(d / FP_HOUR)} h ago`;
    if (d < 7 * FP_DAY) return `${Math.round(d / FP_DAY)} d ago`;
    return this._date(t);
  }

  _hm(s) {
    const m = /^(\d{1,2}):(\d{2})/.exec(String(s || ""));
    return m ? Number(m[1]) * 60 + Number(m[2]) : null;
  }

  _hmText(min) {
    const h = Math.floor(min / 60) % 24;
    return `${String(h).padStart(2, "0")}:${String(min % 60).padStart(2, "0")}`;
  }

  _title(s) {
    s = String(s || "").replace(/\s+/g, " ").trim();
    if (/[a-z]/.test(s)) return s;
    return s
      .split(" ")
      .map((w, i) => {
        if (FP_ACRONYMS.has(w) || /\d/.test(w)) return w;
        if (w === "CO-OP") return "Co-op";
        const lw = w.toLowerCase();
        if (i > 0 && ["of", "and", "the", "on", "at"].includes(lw)) return lw;
        return lw.replace(/(^|[-'(])([a-z])/g, (_, a, b) => a + b.toUpperCase()).replace(/'S\b/, "'s");
      })
      .join(" ");
  }

  _money(v) {
    const cur = this._hass?.config?.currency || "GBP";
    try {
      return new Intl.NumberFormat(this._lang(), { style: "currency", currency: cur }).format(v);
    } catch (e) {
      return `£${v.toFixed(2)}`;
    }
  }

  // Prices arrive in £/L; show pence per litre
  _pence(v) {
    if (v == null || !Number.isFinite(v)) return null;
    return v < 20 ? v * 100 : v;
  }

  _pText(p) {
    return p == null ? "–" : p.toFixed(1);
  }

  _diffText(d) {
    const r = Math.round(d * 10) / 10;
    if (Math.abs(r) < 0.05) return "same";
    return `${r > 0 ? "+" : "−"}${Math.abs(r).toFixed(1)}p`;
  }

  _unit() {
    const u = this._config.unit;
    if (u === "km" || u === "mi") return u;
    const h = this._hass?.config;
    if (h?.country === "GB" || h?.country === "US") return "mi";
    return h?.unit_system?.length === "mi" ? "mi" : "km";
  }

  _distText(km) {
    if (km == null) return "";
    const v = Math.round((this._unit() === "mi" ? km / FP_KM_PER_MI : km) * 10) / 10;
    return `${v < 10 ? v.toFixed(1) : Math.round(v)} ${this._unit()}`;
  }

  _fuelInfo(f) {
    return FP_FUELS[f] || { name: f, short: f, code: f, color: "#9e9e9e", icon: "mdi:gas-station" };
  }

  _homeEntity() {
    const h = this._config.home;
    return typeof h === "string" ? h : "zone.home";
  }

  _home() {
    const h = this._config.home;
    if (h && typeof h === "object" && h.latitude != null) return { lat: Number(h.latitude), lon: Number(h.longitude) };
    const z = this._hass.states[this._homeEntity()];
    if (z?.attributes?.latitude != null) return { lat: Number(z.attributes.latitude), lon: Number(z.attributes.longitude) };
    const c = this._hass.config || {};
    return c.latitude != null ? { lat: Number(c.latitude), lon: Number(c.longitude) } : null;
  }

  _geo(a, b) {
    const rad = Math.PI / 180;
    const dLat = (b.lat - a.lat) * rad;
    const dLon = (b.lon - a.lon) * rad;
    const s = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(dLon / 2) ** 2;
    const km = 2 * 6371.0088 * Math.asin(Math.sqrt(s));
    const y = Math.sin(dLon) * Math.cos(b.lat * rad);
    const x = Math.cos(a.lat * rad) * Math.sin(b.lat * rad) - Math.sin(a.lat * rad) * Math.cos(b.lat * rad) * Math.cos(dLon);
    const brg = (Math.atan2(y, x) / rad + 360) % 360;
    return { km, dir: ["N", "NE", "E", "SE", "S", "SW", "W", "NW"][Math.round(brg / 45) % 8] };
  }

  _brand(a, name) {
    const raw = String(a.brand || "");
    const hay = `${raw} ${name}`.toLowerCase();
    for (const [re, label, color] of FP_BRANDS) if (re.test(hay)) return { label, color };
    return { label: this._title(raw) || "Independent", color: "#9e9e9e" };
  }

  _address(a, name) {
    const pc = String(a.postal_code || "").trim();
    let parts = String(a.address || "")
      .split(",")
      .map((p) => p.replace(/\s+/g, " ").trim())
      .filter(Boolean);
    const skip = new Set([name.toUpperCase(), String(a.brand || "").toUpperCase()]);
    parts = parts.filter((p, i) => !(i === 0 && skip.has(p.toUpperCase())) && p.toUpperCase() !== pc.toUpperCase() && !skip.has(p.toUpperCase()));
    const merged = [];
    for (const p of parts) {
      if (merged.length && /^\d+[a-z]?$/i.test(merged[merged.length - 1])) merged[merged.length - 1] += ` ${p}`;
      else merged.push(p);
    }
    const street = merged.map((p) => this._title(p).replace(new RegExp(`\\s*${pc.replace(/\s+/g, "\\s*")}$`, "i"), "")).filter(Boolean);
    return { street: street.join(", "), postcode: pc };
  }

  /* ---------- stations ---------- */

  _stationIds() {
    const h = this._hass;
    if (this._config.entities) return this._config.entities.map((e) => (typeof e === "string" ? e : e.entity)).filter((e) => !this._exclude.has(e));
    const out = [];
    for (const [id, st] of Object.entries(h.states)) {
      if (!id.startsWith("sensor.") || this._exclude.has(id)) continue;
      const a = st.attributes;
      if (a && a.available_fuels && typeof a.available_fuels === "object" && a.latitude != null) {
        const ent = h.entities?.[id];
        if (ent && ent.platform && ent.platform !== "fuel_prices") continue;
        out.push(id);
      }
    }
    return out.sort();
  }

  _stations() {
    const h = this._hass;
    const home = this._home();
    const stale = (Number(this._config.stale_days) || 7) * FP_DAY;
    const now = Date.now();
    const overrides = {};
    for (const e of this._config.entities || []) if (typeof e === "object" && e.entity) overrides[e.entity] = e;
    const list = [];
    for (const id of this._stationIds()) {
      const st = h.states[id];
      if (!st) continue;
      const a = st.attributes || {};
      const o = overrides[id] || {};
      const rawName = o.name || a.name || a.friendly_name || st.state || id;
      const name = this._title(rawName);
      const brand = this._brand(a, String(rawName));
      const props = a.props || {};
      const prices = {};
      for (const [f, v] of Object.entries(a.available_fuels || {})) {
        const p = this._pence(Number(v));
        if (p == null || p <= 0) continue;
        const upd = Date.parse(a.fuel_details?.[f]?.last_updated);
        prices[f] = { p, at: Number.isFinite(upd) ? upd : null, stale: Number.isFinite(upd) && now - upd > stale };
      }
      const loc = a.latitude != null ? { lat: Number(a.latitude), lon: Number(a.longitude) } : null;
      const geo = home && loc ? this._geo(home, loc) : null;
      list.push({
        id,
        st,
        a,
        props,
        name,
        brand,
        icon: o.icon || (props.is_supermarket_service_station ? "mdi:cart-outline" : props.is_motorway_service_station ? "mdi:highway" : "mdi:gas-station"),
        prices,
        loc,
        km: geo?.km ?? null,
        dir: geo?.dir || "",
        addr: this._address(a, String(rawName)),
        status: this._status(props),
        closed: !!props.temporary_closure,
      });
    }
    return list;
  }

  _fuelsFound(stations) {
    const found = new Set();
    for (const s of stations) for (const f of Object.keys(s.prices)) found.add(f);
    const want = this._config.fuels || [...FP_FUEL_ORDER, ...[...found].filter((f) => !FP_FUEL_ORDER.includes(f)).sort()];
    return want.filter((f) => found.has(f));
  }

  /* ---------- opening times ---------- */

  _day(ot, idx) {
    const d = ot?.usual_days?.[FP_DAYS[(idx + 7) % 7]];
    if (!d) return null;
    const open = this._hm(d.open);
    const close = this._hm(d.close);
    if (d.is_24_hours || (open === 0 && close >= 1439)) return { h24: true };
    if (open == null || close == null || open === close) return { shut: true };
    return { open, close, overnight: close < open };
  }

  _dayText(d) {
    if (!d) return "–";
    if (d.h24) return "24 hours";
    if (d.shut) return "Closed";
    return `${this._hmText(d.open)}–${this._hmText(d.close)}`;
  }

  _status(props) {
    if (props.temporary_closure) return { open: false, text: "Temporarily closed", lvl: FP_BAD };
    const ot = props.opening_times;
    if (!ot?.usual_days) return { open: null, text: "" };
    const now = new Date();
    const wd = now.getDay();
    const min = now.getHours() * 60 + now.getMinutes();
    const today = this._day(ot, wd);
    const prev = this._day(ot, wd - 1);
    if (today?.h24) return { open: true, text: "Open 24 hours", lvl: FP_GOOD };
    const closesAt = (close) => {
      const left = close - min;
      return left <= 30
        ? { open: true, text: `Closes soon · ${this._hmText(close)}`, lvl: FP_MID }
        : { open: true, text: `Open until ${this._hmText(close)}`, lvl: FP_GOOD };
    };
    if (prev && prev.overnight && min < prev.close) return closesAt(prev.close);
    if (today && !today.shut && today.open != null) {
      if (today.overnight ? min >= today.open : min >= today.open && min < today.close) {
        return today.overnight ? closesAt(today.close + 1440) : closesAt(today.close);
      }
      if (min < today.open) return { open: false, text: `Closed · opens ${this._hmText(today.open)}`, lvl: FP_BAD };
    }
    for (let i = 1; i <= 7; i++) {
      const d = this._day(ot, wd + i);
      if (!d || d.shut) continue;
      const when = i === 1 ? "tomorrow" : new Date(now.getTime() + i * FP_DAY).toLocaleDateString(this._lang(), { weekday: "short" });
      return { open: false, text: `Closed · opens ${d.h24 ? "" : `${this._hmText(d.open)} `}${when}`, lvl: FP_BAD };
    }
    return { open: false, text: "Closed", lvl: FP_BAD };
  }

  /* ---------- money maths ---------- */

  // Litres burnt driving to the station and back
  _tripLitres(km) {
    if (km == null) return 0;
    const roadKm = km * (Number(this._config.road_factor) || 1.3) * 2;
    const l100 = Number(this._config.l_per_100km);
    if (l100 > 0) return (roadKm / 100) * l100;
    const mpg = Number(this._config.mpg) || 45;
    return (roadKm / FP_KM_PER_MI / mpg) * FP_L_PER_GAL;
  }

  _tripText(km) {
    const road = km * (Number(this._config.road_factor) || 1.3) * 2;
    return `${this._distText(road)} round trip`;
  }

  // Fill-up plus the fuel used to get there, both at this station's price (pence)
  _total(s, p) {
    const tank = Number(this._config.tank) || 50;
    return (p * (tank + this._tripLitres(s.km))) / 100;
  }

  _level(p, lo, hi) {
    if (p == null || lo == null) return null;
    if (hi - lo < 0.5) return FP_GOOD;
    const t = (p - lo) / (hi - lo);
    if (p - lo < 0.5 || t <= 0.2) return FP_GOOD;
    if (t < 0.6) return "var(--primary-text-color)";
    if (t < 0.85) return FP_MID;
    return FP_BAD;
  }

  /* ---------- the model for the selected fuel and filters ---------- */

  _model() {
    const all = this._stations();
    const fuels = this._fuelsFound(all);
    if (fuels.length && !fuels.includes(this._fuel)) this._fuel = fuels[0];
    const f = this._fuel;
    const maxKm = this._radius === "all" ? Infinity : Number(this._radius) * (this._unit() === "mi" ? FP_KM_PER_MI : 1);
    const inRange = all.filter((s) => s.km == null || s.km <= maxKm + 1e-6);
    const shown = inRange.filter((s) => !this._openOnly || s.status.open !== false);
    const pool = shown.filter((s) => s.prices[f] && !s.closed);
    const fresh = pool.filter((s) => !s.prices[f].stale);
    const pick = fresh.length ? fresh : pool;
    const ps = pool.map((s) => s.prices[f].p);
    const lo = ps.length ? Math.min(...ps) : null;
    const hi = ps.length ? Math.max(...ps) : null;
    const byDist = (a, b) => (a.km ?? 1e9) - (b.km ?? 1e9);
    let cheapest = null, closest = null, best = null;
    for (const s of pick) {
      const p = s.prices[f].p;
      if (!cheapest || p < cheapest.prices[f].p - 1e-9 || (Math.abs(p - cheapest.prices[f].p) < 1e-9 && byDist(s, cheapest) < 0)) cheapest = s;
      if (!closest || byDist(s, closest) < 0) closest = s;
      if (!best || this._total(s, p) < this._total(best, best.prices[f].p) - 1e-9) best = s;
    }
    const freshPs = pick.map((s) => s.prices[f].p);
    const avg = freshPs.length ? freshPs.reduce((x, y) => x + y, 0) / freshPs.length : null;
    return { all, fuels, f, inRange, shown, pool, pick, lo, hi, avg, cheapest, closest, best, maxKm };
  }

  /* ---------- painting ---------- */

  _paint() {
    const h = this._hass;
    if (!h || !this._els) return;
    const m = this._model();
    this._m = m;
    if (!m.all.length) {
      this._els.heroes.innerHTML = "";
      this._els.rows.innerHTML = `<div class="msg">No fuel station sensors found. Add stations in the Fuel Prices integration.</div>`;
      this._els.scBody.innerHTML = "";
      this._els.trBody.innerHTML = "";
      return;
    }
    this._paintHeader(m);
    this._paintHeroes(m);
    this._paintScatter(m);
    this._paintTrend();
    this._paintList(m);
  }

  _paintHeader(m) {
    const fi = this._fuelInfo(m.f);
    this._seg(this._els.fuels, m.fuels.map((f) => [f, this._fuelInfo(f).short, this._fuelInfo(f).color]), () => this._fuel, (v) => {
      this._fuel = v;
      this._save("fuel", v);
      this._paint();
    });
    const u = this._unit();
    const radii = (this._config.radii || []).map(Number).filter((r) => r > 0);
    this._seg(this._els.radius, [...radii.map((r) => [String(r), `${r} ${u}`]), ["all", "All"]], () => this._radius, (v) => {
      this._radius = v;
      this._save("radius", v);
      this._paint();
    });
    this._els.openf.setAttribute("aria-pressed", String(this._openOnly));
    const sells = m.pool.length;
    this._els.count.textContent = `${sells} of ${m.all.length} stations sell ${fi.name}`;
    let checked = 0, next = null;
    for (const s of m.all) {
      checked = Math.max(checked, Date.parse(s.st.last_updated) || 0);
      const n = Date.parse(s.a.next_update);
      if (Number.isFinite(n) && (next == null || n < next)) next = n;
    }
    const bits = [];
    if (checked) bits.push(`Checked ${this._ago(checked)}`);
    if (next && next > Date.now()) {
      const day = new Date(next).toDateString() === new Date().toDateString() ? "" : new Date(next).toDateString() === new Date(Date.now() + FP_DAY).toDateString() ? "tomorrow " : `${new Date(next).toLocaleDateString(this._lang(), { weekday: "short" })} `;
      bits.push(`next ${day}${this._time(next)}`);
    }
    this._els.stamp.textContent = bits.join(" · ");
  }

  _heroTile({ key, label, icon, color, value, unit = "p", name, subs = [], station }) {
    const sel = station && this._expanded === station.id;
    return `<${station ? "button" : "div"} class="hero${sel ? " sel" : ""}" data-key="${key}" style="--c:${color}" ${station ? `data-id="${this._esc(station.id)}"` : ""}>
      <div class="h-head"><span class="disc"><ha-icon icon="${icon}"></ha-icon></span><span class="h-label">${this._esc(label)}</span></div>
      <div class="h-val"><span class="v">${value}</span><span class="u">${unit}</span></div>
      <div class="h-name">${name ? this._esc(name) : "&nbsp;"}</div>
      ${subs.map((s) => `<div class="h-sub ${s.lvl ? "lvl" : ""}" ${s.lvl ? `style="--lvl:${s.lvl}"` : ""}>${s.html}</div>`).join("")}
    </${station ? "button" : "div"}>`;
  }

  _paintHeroes(m) {
    const f = m.f;
    const tank = Number(this._config.tank) || 50;
    const tiles = [];
    if (!m.pick.length) {
      this._els.heroes.innerHTML = `<div class="hero" style="grid-column:1/-1"><div class="msg">No station ${this._radius === "all" ? "" : "this close "}sells ${this._esc(this._fuelInfo(f).name)}${this._openOnly ? " and is open now" : ""}.</div></div>`;
      return;
    }
    const where = (s) => [this._distText(s.km), s.dir].filter(Boolean).join(" ");
    const { cheapest: c, closest: n, best: b, avg } = m;
    const cp = c.prices[f].p;
    const ties = m.pick.filter((s) => s !== c && Math.abs(s.prices[f].p - cp) < 0.05).length;
    tiles.push(this._heroTile({
      key: "cheapest", label: "Cheapest", icon: "mdi:trophy-outline", color: FP_GOOD, value: this._pText(cp), name: c.name, station: c,
      subs: [
        { html: `${where(c)} · ${this._esc(c.brand.label)}` },
        { html: avg != null && avg - cp >= 0.05 ? `${this._money(((avg - cp) * tank) / 100)} less a tank than average` : ties ? `${ties + 1} stations at this price` : "Same as the average", lvl: FP_GOOD },
      ],
    }));
    const np = n.prices[f].p;
    tiles.push(this._heroTile({
      key: "closest", label: "Closest", icon: "mdi:map-marker-radius-outline", color: "#4fc3f7", value: this._pText(np), name: n.name, station: n,
      subs: [
        { html: `${where(n)} · ${this._esc(n.status.text || n.brand.label)}` },
        n === c || np - cp < 0.05
          ? { html: "Also the cheapest", lvl: FP_GOOD }
          : { html: `${this._diffText(np - cp)} on cheapest · ${this._money(((np - cp) * tank) / 100)} a tank`, lvl: this._level(np, m.lo, m.hi) },
      ],
    }));
    const bp = b.prices[f].p;
    const save = this._total(n, np) - this._total(b, bp);
    tiles.push(this._heroTile({
      key: "best", label: "Best value", icon: "mdi:scale-balance", color: "var(--primary-color)", value: this._money(this._total(b, bp)), unit: "", name: b.name, station: b,
      subs: [
        { html: `${this._pText(bp)}p · ${tank} L + ${this._tripText(b.km)}` },
        b === n || save < 0.05
          ? { html: "Nowhere further saves money after the drive", lvl: "var(--secondary-text-color)" }
          : { html: `Saves ${this._money(save)} on filling at the closest`, lvl: FP_GOOD },
      ],
    }));
    const pickLo = Math.min(...m.pick.map((s) => s.prices[f].p));
    const pickHi = Math.max(...m.pick.map((s) => s.prices[f].p));
    const spread = pickHi - pickLo;
    const sm = m.pick.filter((s) => s.props.is_supermarket_service_station);
    const smAvg = sm.length && sm.length < m.pick.length ? sm.reduce((x, s) => x + s.prices[f].p, 0) / sm.length : null;
    const stale = m.pool.length - m.pick.length;
    tiles.push(this._heroTile({
      key: "avg", label: `Average · ${m.pick.length} station${m.pick.length === 1 ? "" : "s"}`, icon: "mdi:chart-bell-curve", color: this._fuelInfo(f).color, value: this._pText(avg),
      name: `${this._pText(pickLo)}–${this._pText(pickHi)}p range`,
      subs: [
        { html: `Spread ${spread.toFixed(1)}p · ${this._money((spread * tank) / 100)} a tank` },
        stale
          ? { html: `${stale} price${stale === 1 ? "" : "s"} over ${Number(this._config.stale_days) || 7} days old left out`, lvl: FP_MID }
          : smAvg != null
            ? { html: `Supermarkets ${this._pText(smAvg)}p (${this._diffText(smAvg - avg)})`, lvl: smAvg < avg ? FP_GOOD : FP_MID }
            : { html: "&nbsp;" },
      ],
    }));
    this._els.heroes.innerHTML = tiles.join("");
    this._els.heroes.querySelectorAll("button.hero").forEach((el) => el.addEventListener("click", () => this._openStation(el.dataset.id, true)));
  }

  /* ----- price against distance ----- */

  _nice(span, target) {
    const raw = span / target;
    const pow = 10 ** Math.floor(Math.log10(raw));
    const n = raw / pow;
    return (n <= 1 ? 1 : n <= 2 ? 2 : n <= 2.5 ? 2.5 : n <= 5 ? 5 : 10) * pow;
  }

  _paintScatter(m) {
    const f = m.f;
    const pts = m.pool.filter((s) => s.km != null);
    if (!pts.length) {
      this._els.scBody.innerHTML = `<div class="msg">Nothing to plot.</div>`;
      this._els.scLegend.innerHTML = "";
      this._els.scSub.textContent = "";
      return;
    }
    const mi = this._unit() === "mi";
    const conv = (km) => (mi ? km / FP_KM_PER_MI : km);
    const maxD = Math.max(...pts.map((s) => conv(s.km)), 0.5);
    const xStep = this._nice(maxD, 5);
    const xMax = Math.ceil((maxD * 1.04) / xStep) * xStep;
    let yLo = Math.floor(m.lo - 1);
    let yHi = Math.ceil(m.hi + 1);
    if (yHi - yLo < 6) {
      const mid = (yHi + yLo) / 2;
      yLo = Math.floor(mid - 3);
      yHi = Math.ceil(mid + 3);
    }
    const X = (d) => (d / xMax) * 100;
    const Y = (p) => (1 - (p - yLo) / (yHi - yLo)) * 100;

    // Break-even: the price at each distance that costs the same as filling at the closest
    let be = "";
    if (m.closest) {
      const ref = this._total(m.closest, m.closest.prices[f].p);
      const tank = Number(this._config.tank) || 50;
      const line = [];
      for (let i = 0; i <= 60; i++) {
        const d = (i / 60) * xMax;
        const km = mi ? d * FP_KM_PER_MI : d;
        const p = (ref * 100) / (tank + this._tripLitres(km));
        line.push([X(d), Math.min(100, Math.max(0, Y(p)))]);
      }
      const pts2 = line.map(([x, y]) => `${x.toFixed(2)},${y.toFixed(2)}`).join(" ");
      be = `<polygon class="be-area" points="0,100 ${pts2} 100,100"></polygon><polyline class="be" points="${pts2}"></polyline>`;
    }
    const yTicks = [];
    const yStep = this._nice(yHi - yLo, 4);
    for (let v = Math.ceil(yLo / yStep) * yStep; v <= yHi + 1e-9; v += yStep) yTicks.push(Math.round(v * 10) / 10);
    const xTicks = [];
    for (let v = 0; v <= xMax + 1e-9; v += xStep) xTicks.push(Math.round(v * 10) / 10);
    const avgY = m.avg != null ? Y(m.avg) : null;

    const dots = pts
      .slice()
      .sort((a, b) => b.prices[f].p - a.prices[f].p)
      .map((s) => {
        const p = s.prices[f].p;
        const cls = ["dot"];
        if (s === m.cheapest) cls.push("mark", "cheapest");
        else if (s === m.best) cls.push("mark", "best");
        else if (s === m.closest) cls.push("mark", "closest");
        if (s.prices[f].stale) cls.push("stale");
        if (this._expanded === s.id) cls.push("hl");
        return `<button class="${cls.join(" ")}" data-id="${this._esc(s.id)}" aria-label="${this._esc(s.name)} ${this._pText(p)}p"
          style="left:${X(conv(s.km)).toFixed(2)}%;top:${Y(p).toFixed(2)}%;--lvl:${this._level(p, m.lo, m.hi)}"></button>`;
      })
      .join("");

    this._els.scBody.innerHTML = `
      <div class="plot">
        <div class="area">
          <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
            <g class="grid">${yTicks.map((v) => `<line x1="0" x2="100" y1="${Y(v)}" y2="${Y(v)}"></line>`).join("")}
              ${xTicks.map((v) => `<line x1="${X(v)}" x2="${X(v)}" y1="0" y2="100"></line>`).join("")}</g>
            ${be}
            ${avgY != null ? `<line class="avg" x1="0" x2="100" y1="${avgY}" y2="${avgY}"></line>` : ""}
          </svg>
          <span class="dot home" style="left:0;top:100%"></span>
          ${dots}
        </div>
        ${yTicks.map((v) => `<span class="ax" style="top:calc(6px + (100% - 26px) * ${Y(v) / 100})">${v % 1 ? v.toFixed(1) : v}p</span>`).join("")}
        <div class="xax">${xTicks.map((v, i) => `<span style="left:${X(v)}%;${i === 0 ? "transform:none" : i === xTicks.length - 1 ? "transform:translateX(-100%)" : ""}">${i === 0 ? "Home" : `${v} ${this._unit()}`}</span>`).join("")}</div>
      </div>`;
    this._els.scSub.textContent = `Straight-line distance from ${this._hass.states[this._homeEntity()]?.attributes?.friendly_name || "home"}`;
    const body = this._els.scBody;
    body.querySelectorAll(".dot[data-id]").forEach((el) => {
      const s = pts.find((x) => x.id === el.dataset.id);
      el.addEventListener("pointerenter", () => this._scatterLegend(m, s));
      el.addEventListener("focus", () => this._scatterLegend(m, s));
      el.addEventListener("pointerleave", () => this._scatterLegend(m, null));
      el.addEventListener("blur", () => this._scatterLegend(m, null));
      el.addEventListener("click", () => this._openStation(s.id, true));
    });
    this._scatterLegend(m, this._expanded ? pts.find((x) => x.id === this._expanded) : null);
  }

  _scatterLegend(m, s) {
    const f = m.f;
    if (s) {
      const p = s.prices[f].p;
      const save = m.closest ? this._total(m.closest, m.closest.prices[f].p) - this._total(s, p) : 0;
      this._els.scLegend.innerHTML = `
        <span class="lg when">${this._esc(s.name)}</span>
        <span class="lg" style="--c:${this._level(p, m.lo, m.hi)}"><span class="sw ring"></span><b>${this._pText(p)}p</b></span>
        <span class="lg">${this._distText(s.km)} ${s.dir}</span>
        <span class="lg">${s === m.closest ? "Closest" : save >= 0.05 ? `<b class="good">saves ${this._money(save)}</b>` : `<b>${this._money(-save)}</b>&nbsp;dearer after the drive`}</span>`;
      return;
    }
    this._els.scLegend.innerHTML = `
      <span class="lg" style="--c:${FP_GOOD}"><span class="sw ring"></span>Cheapest</span>
      <span class="lg" style="--c:var(--primary-text-color)"><span class="sw ring"></span>Closest</span>
      <span class="lg" style="--c:var(--primary-color)"><span class="sw ring"></span>Best value</span>
      <span class="lg"><span class="sw fill"></span>Saves money after the drive</span>
      ${m.avg != null ? `<span class="lg" style="--c:var(--secondary-text-color)"><span class="sw dash"></span>Average <b>${this._pText(m.avg)}p</b></span>` : ""}`;
  }

  /* ----- price history ----- */

  async _fetch(ids) {
    this._loading = true;
    const days = Math.max(1, Number(this._config.history_days) || 10);
    const end = Date.now();
    const start = end - days * FP_DAY;
    try {
      const res = await this._hass.callWS({
        type: "history/history_during_period",
        start_time: new Date(start).toISOString(),
        end_time: new Date(end).toISOString(),
        entity_ids: ids,
        minimal_response: false,
        no_attributes: false,
        significant_changes_only: false,
      });
      const series = {};
      for (const id of ids) {
        const rows = res?.[id] || [];
        const per = {};
        let lastA = null;
        for (const e of rows) {
          const t = e.lu != null ? e.lu * 1000 : Date.parse(e.last_updated || e.last_changed);
          const a = e.a || e.attributes || lastA;
          if (!a || !Number.isFinite(t)) continue;
          lastA = a;
          for (const [f, v] of Object.entries(a.available_fuels || {})) {
            const p = this._pence(Number(v));
            if (p == null || p <= 0) continue;
            const arr = (per[f] = per[f] || []);
            if (!arr.length || Math.abs(arr[arr.length - 1].p - p) >= 0.05) arr.push({ t, p });
          }
        }
        series[id] = per;
      }
      let first = Infinity;
      for (const per of Object.values(series)) for (const arr of Object.values(per)) if (arr.length) first = Math.min(first, arr[0].t);
      this._hist = { start, end, series, first };
      this._histError = false;
    } catch (err) {
      console.warn("fuel-prices-card: could not load history", err);
      this._histError = true;
    } finally {
      this._loading = false;
      this._fetchedAt = Date.now();
      if (this._m) {
        this._paintTrend();
        this._paintList(this._m);
      }
    }
  }

  _at(arr, t) {
    let v = null;
    for (const x of arr) {
      if (x.t <= t) v = x.p;
      else break;
    }
    return v;
  }

  // Last price change for a station and fuel within the history window
  _change(id, f, cur) {
    const arr = this._hist?.series?.[id]?.[f];
    if (!arr || arr.length < 1) return null;
    const last = arr[arr.length - 1];
    let prev = null;
    let at = null;
    if (Math.abs(last.p - cur) >= 0.05) {
      prev = last.p;
      at = Date.now();
    } else if (arr.length >= 2) {
      prev = arr[arr.length - 2].p;
      at = last.t;
    }
    if (prev == null) return null;
    return { d: cur - prev, at };
  }

  _paintTrend() {
    const m = this._m;
    if (!m) return;
    const body = this._els.trBody;
    const lg = this._els.trLegend;
    const f = m.f;
    if (this._histError) {
      body.innerHTML = `<div class="msg">Couldn't load history. Check that the recorder is running.</div>`;
      lg.innerHTML = "";
      return;
    }
    if (!this._hist) return;
    const { series, first } = this._hist;
    const end = Date.now();
    const span = end - first;
    const days = Math.max(1, Number(this._config.history_days) || 10);
    this._els.trSub.textContent = `Last ${days} days`;
    let changes = 0;
    for (const s of m.pool) changes += Math.max(0, (series[s.id]?.[f]?.length || 0) - 1);
    if (!Number.isFinite(first) || span < 36 * FP_HOUR) {
      const since = Number.isFinite(first) ? this._date(first) : "today";
      body.innerHTML = `<div class="msg">Price history starts ${since}. The trend fills in as stations change their prices.</div>`;
      lg.innerHTML = "";
      return;
    }
    const start = Math.max(this._hist.start, first);
    const step = Math.max(FP_HOUR, Math.round((end - start) / 240 / FP_HOUR) * FP_HOUR);
    const n = Math.floor((end - start) / step) + 1;
    const times = Array.from({ length: n }, (_, i) => Math.min(end, start + i * step));
    times[n - 1] = end;
    const cur = (s, t, i) => (i === n - 1 ? s.prices[f]?.p ?? null : this._at(series[s.id]?.[f] || [], t));
    const minL = [], avgL = [], nearL = [], focusL = [];
    const focus = this._expanded ? m.pool.find((s) => s.id === this._expanded) : null;
    times.forEach((t, i) => {
      const vals = m.pool.map((s) => cur(s, t, i)).filter((v) => v != null);
      minL.push(vals.length ? Math.min(...vals) : null);
      avgL.push(vals.length ? vals.reduce((a, b) => a + b, 0) / vals.length : null);
      nearL.push(m.closest ? cur(m.closest, t, i) : null);
      focusL.push(focus && focus !== m.closest ? cur(focus, t, i) : null);
    });
    const all = [...minL, ...avgL, ...nearL, ...focusL].filter((v) => v != null);
    if (!all.length) {
      body.innerHTML = `<div class="msg">No ${this._esc(this._fuelInfo(f).name)} prices in the history yet.</div>`;
      lg.innerHTML = "";
      return;
    }
    let lo = Math.floor(Math.min(...all) - 0.5);
    let hi = Math.ceil(Math.max(...all) + 0.5);
    if (hi - lo < 4) {
      const mid = (hi + lo) / 2;
      lo = Math.floor(mid - 2);
      hi = Math.ceil(mid + 2);
    }
    const X = (i) => (i / (n - 1)) * 100;
    const Y = (v) => (1 - (v - lo) / (hi - lo)) * 100;
    const poly = (vals, cls, color) => {
      const segs = [];
      let c = [];
      vals.forEach((v, i) => {
        if (v == null) {
          if (c.length) segs.push(c);
          c = [];
        } else {
          // step line: prices hold until they change
          if (c.length) c.push(`${X(i).toFixed(2)},${Y(vals[i - 1]).toFixed(2)}`);
          c.push(`${X(i).toFixed(2)},${Y(v).toFixed(2)}`);
        }
      });
      if (c.length) segs.push(c);
      return segs.map((sg) => `<polyline class="ln ${cls}" stroke="${color}" points="${sg.join(" ")}"></polyline>`).join("");
    };
    const mids = [];
    const d0 = new Date(start);
    d0.setHours(0, 0, 0, 0);
    for (let t = d0.getTime() + FP_DAY; t < end; t += FP_DAY) mids.push(t);
    const xt = (t) => ((t - start) / (end - start)) * 100;
    const every = Math.ceil(mids.length / 6) || 1;
    const fc = "var(--secondary-text-color)";
    const yStep = this._nice(hi - lo, 3);
    const yTicks = [];
    for (let v = Math.ceil(lo / yStep) * yStep; v <= hi + 1e-9; v += yStep) yTicks.push(Math.round(v * 10) / 10);

    body.innerHTML = `
      <div class="plot">
        <div class="area">
          <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
            <g class="grid">${yTicks.map((v) => `<line x1="0" x2="100" y1="${Y(v)}" y2="${Y(v)}"></line>`).join("")}
              ${mids.map((t) => `<line class="day" x1="${xt(t)}" x2="${xt(t)}" y1="0" y2="100"></line>`).join("")}</g>
            ${poly(avgL, "dash", fc)}${poly(nearL, "dash", "#4fc3f7")}${poly(minL, "", FP_GOOD)}${poly(focusL, "focus", "var(--primary-color)")}
          </svg>
          <div class="cursor"></div>
        </div>
        ${yTicks.map((v) => `<span class="ax" style="top:calc(6px + (100% - 26px) * ${Y(v) / 100})">${v % 1 ? v.toFixed(1) : v}p</span>`).join("")}
        <div class="xax">${mids.filter((_, i) => i % every === 0).map((t) => `<span style="left:${xt(t + FP_DAY / 2)}%">${new Date(t).toLocaleDateString(this._lang(), { weekday: "short", day: "numeric" })}</span>`).join("")}</div>
      </div>
      <div class="note" style="--c:${this._fuelInfo(f).color}"><ha-icon icon="mdi:swap-vertical"></ha-icon><span>${changes ? `${changes} price change${changes === 1 ? "" : "s"} across these stations in ${days} days` : `No price changes across these stations in ${days} days`}</span></div>`;

    const legend = (i) => {
      const parts = [`<span class="lg when">${i == null ? "Now" : `${this._date(times[i])} ${this._time(times[i])}`}</span>`];
      const k = i == null ? n - 1 : i;
      if (minL[k] != null) parts.push(`<span class="lg" style="--c:${FP_GOOD}"><span class="sw"></span>Cheapest <b>${this._pText(minL[k])}p</b></span>`);
      if (avgL[k] != null) parts.push(`<span class="lg" style="--c:${fc}"><span class="sw dash"></span>Average <b>${this._pText(avgL[k])}p</b></span>`);
      if (nearL[k] != null) parts.push(`<span class="lg" style="--c:#4fc3f7"><span class="sw dash"></span>Closest <b>${this._pText(nearL[k])}p</b></span>`);
      if (focusL[k] != null) parts.push(`<span class="lg" style="--c:var(--primary-color)"><span class="sw"></span>${this._esc(focus.name)} <b>${this._pText(focusL[k])}p</b></span>`);
      if (i == null && minL[0] != null && minL[n - 1] != null && Math.abs(minL[n - 1] - minL[0]) >= 0.05) {
        const d = minL[n - 1] - minL[0];
        parts.push(`<span class="lg ${d < 0 ? "good" : "bad"}">Cheapest ${d < 0 ? "down" : "up"} ${Math.abs(d).toFixed(1)}p</span>`);
      }
      lg.innerHTML = parts.join("");
    };
    const plot = body.querySelector(".plot");
    const area = plot.querySelector(".area");
    const cursor = plot.querySelector(".cursor");
    const move = (ev) => {
      const box = area.getBoundingClientRect();
      const fx = Math.min(1, Math.max(0, (ev.clientX - box.left) / box.width));
      const i = Math.round(fx * (n - 1));
      cursor.style.left = `${(i / (n - 1)) * 100}%`;
      plot.classList.add("scrub");
      legend(i);
    };
    const leave = () => {
      plot.classList.remove("scrub");
      legend(null);
    };
    plot.addEventListener("pointermove", move);
    plot.addEventListener("pointerdown", move);
    plot.addEventListener("pointerleave", leave);
    plot.addEventListener("pointercancel", leave);
    legend(null);
  }

  /* ----- station list ----- */

  _paintList(m) {
    const f = m.f;
    const fi = this._fuelInfo(f);
    const sorters = {
      price: (a, b) => a.prices[f].p - b.prices[f].p || (a.km ?? 1e9) - (b.km ?? 1e9),
      distance: (a, b) => (a.km ?? 1e9) - (b.km ?? 1e9),
      value: (a, b) => this._total(a, a.prices[f].p) - this._total(b, b.prices[f].p),
    };
    const sells = m.shown.filter((s) => s.prices[f]);
    // Temporarily closed stations go to the bottom whatever the sort
    sells.sort((a, b) => a.closed - b.closed || sorters[this._sort](a, b));
    const none = m.shown.filter((s) => !s.prices[f]).sort(sorters.distance);
    const refTotal = m.closest ? this._total(m.closest, m.closest.prices[f].p) : null;

    const rows = sells.map((s) => {
      const pr = s.prices[f];
      const p = pr.p;
      const lvl = this._level(p, m.lo, m.hi);
      const tags = [];
      if (s === m.cheapest) tags.push(`<span class="tag" style="--c:${FP_GOOD}">Cheapest</span>`);
      if (s === m.best && s !== m.cheapest) tags.push(`<span class="tag" style="--c:var(--primary-color)">Best value</span>`);
      if (s === m.closest) tags.push(`<span class="tag" style="--c:#4fc3f7">Closest</span>`);
      const diff = m.cheapest && s !== m.cheapest ? this._diffText(p - m.cheapest.prices[f].p) : "";
      const chg = this._change(s.id, f, p);
      const chgHtml = chg && Math.abs(chg.d) >= 0.05
        ? `<span class="${chg.d < 0 ? "good" : "bad"}" title="Changed ${this._ago(chg.at)}">${chg.d < 0 ? "▼" : "▲"}${Math.abs(chg.d).toFixed(1)}</span>`
        : "";
      const pos = m.hi - m.lo >= 0.05 ? ((p - m.lo) / (m.hi - m.lo)) * 100 : 0;
      const sub = [this._distText(s.km) && `${this._distText(s.km)} ${s.dir}`, s.brand.label, s.status.text && `<span class="st" style="--sc:${s.status.lvl}">${this._esc(s.status.text)}</span>`].filter(Boolean);
      const open = this._expanded === s.id;
      return `
        <div class="row${open ? " open" : ""}${s.closed || s.status.open === false ? " closed" : ""}" data-id="${this._esc(s.id)}">
          <button class="r-main" aria-expanded="${open}">
            <span class="disc" style="--c:${s.brand.color}"><ha-icon icon="${s.icon}"></ha-icon></span>
            <span class="r-info">
              <span class="r-name"><span class="n">${this._esc(s.name)}</span>${tags.join("")}</span>
              <span class="r-sub">${sub.map((x, i) => (i === 2 ? x : this._esc(x))).join(" · ")}</span>
            </span>
            <span class="r-price" style="--lvl:${lvl}">
              <span class="p">${pr.stale ? `<ha-icon icon="mdi:clock-alert-outline" title="Price from ${this._date(pr.at)}"></ha-icon>` : ""}${this._pText(p)}p</span>
              <span class="d">${[chgHtml, diff].filter(Boolean).join(" · ") || "&nbsp;"}</span>
              <span class="bar"><i style="left:${pos.toFixed(1)}%"></i></span>
            </span>
          </button>
          ${open ? this._detail(s, m, refTotal) : ""}
        </div>`;
    });
    if (!sells.length) rows.push(`<div class="msg">No station here sells ${this._esc(fi.name)}${this._openOnly ? " and is open now" : ""}.</div>`);
    if (none.length) {
      rows.push(...none.map((s) => {
        const open = this._expanded === s.id;
        const others = Object.entries(s.prices).map(([k, v]) => `${this._fuelInfo(k).short} ${this._pText(v.p)}p`).join(" · ");
        return `
          <div class="row none${open ? " open" : ""}" data-id="${this._esc(s.id)}">
            <button class="r-main" aria-expanded="${open}">
              <span class="disc" style="--c:${s.brand.color}"><ha-icon icon="${s.icon}"></ha-icon></span>
              <span class="r-info"><span class="r-name"><span class="n">${this._esc(s.name)}</span></span>
                <span class="r-sub">${this._esc([this._distText(s.km) && `${this._distText(s.km)} ${s.dir}`, `No ${fi.name}`, others].filter(Boolean).join(" · "))}</span></span>
              <span class="r-price"><span class="p">–</span></span>
            </button>
            ${open ? this._detail(s, m, refTotal) : ""}
          </div>`;
      }));
    }
    this._els.rows.innerHTML = rows.join("");
    const hidden = m.all.length - m.shown.length;
    const bits = [];
    if (m.inRange.length < m.all.length) bits.push(`${m.all.length - m.inRange.length} further than ${this._radius} ${this._unit()}`);
    if (this._openOnly && m.inRange.length > m.shown.length) bits.push(`${m.inRange.length - m.shown.length} closed now`);
    this._els.more.textContent = hidden ? `${bits.join(" · ")} not shown` : "Prices from the UK Fuel Finder scheme, as each station reports them";
    this._els.rows.querySelectorAll(".row").forEach((row) => {
      row.querySelector(".r-main").addEventListener("click", () => this._openStation(row.dataset.id === this._expanded ? null : row.dataset.id));
      row.querySelectorAll("[data-act=info]").forEach((b) => b.addEventListener("click", () => this._moreInfo(row.dataset.id)));
    });
  }

  _detail(s, m, refTotal) {
    const f = m.f;
    const tank = Number(this._config.tank) || 50;
    const known = FP_FUEL_ORDER.filter((k) => s.prices[k]);
    const fuels = known.concat(Object.keys(s.prices).filter((k) => !known.includes(k)));
    const fuelTiles = fuels.map((k) => {
      const pr = s.prices[k];
      const fi = this._fuelInfo(k);
      // Compared with every open station selling this fuel within the filters
      const peers = m.shown.filter((x) => x.prices[k] && !x.closed && x !== s).map((x) => x.prices[k].p).concat(pr.p);
      const lo = Math.min(...peers);
      const hi = Math.max(...peers);
      const rank = peers.filter((p) => p < pr.p - 0.04).length + 1;
      const of = peers.length;
      return `<div class="d-fuel${k === f ? " sel" : ""}" style="--c:${fi.color};--lvl:${this._level(pr.p, lo, hi)}">
        <span class="fn"><span class="sw" style="--c:${fi.color};width:8px;height:8px;border-radius:50%"></span>${this._esc(fi.name)}</span>
        <span class="fp">${this._pText(pr.p)}p</span>
        ${of > 1 ? `<span class="fa">${rank === 1 ? "Cheapest here" : `${rank} of ${of} by price`}</span>` : ""}
        ${pr.at ? `<span class="fa${pr.stale ? " old" : ""}">${pr.stale ? "Old price: " : "Set "}${this._ago(pr.at)}</span>` : ""}
      </div>`;
    }).join("");

    const cost = [];
    if (s.prices[f]) {
      const p = s.prices[f].p;
      const fill = (p * tank) / 100;
      const trip = (p * this._tripLitres(s.km)) / 100;
      cost.push(["Fill " + tank + " L", this._money(fill)]);
      if (s.km != null) cost.push([this._tripText(s.km), this._money(trip)]);
      cost.push(["Total", this._money(fill + trip)]);
      if (refTotal != null && s !== m.closest) {
        const d = refTotal - (fill + trip);
        cost.push(["Against the closest", `<span class="${d >= 0.05 ? "good" : d <= -0.05 ? "bad" : ""}">${Math.abs(d) < 0.05 ? "the same" : d > 0 ? `saves ${this._money(d)}` : `${this._money(-d)} more`}</span>`]);
      }
    }
    const ot = s.props.opening_times;
    const wd = new Date().getDay();
    const hours = ot?.usual_days
      ? [1, 2, 3, 4, 5, 6, 0].map((i) => {
          const name = new Date(2026, 0, 4 + i).toLocaleDateString(this._lang(), { weekday: "long" });
          const cls = i === wd ? ' class="today"' : "";
          return `<span${cls}>${name}</span><span${cls}>${this._dayText(this._day(ot, i))}</span>`;
        }).join("") +
        (ot.bank_holiday ? `<span>Bank holidays</span><span>${ot.bank_holiday.is_24_hours ? "24 hours" : `${this._hmText(this._hm(ot.bank_holiday.open_time))}–${this._hmText(this._hm(ot.bank_holiday.close_time))}`}</span>` : "")
      : `<span>Not published</span><span></span>`;
    const ams = (s.props.amenities || []).map((k) => {
      const [label, icon] = FP_AMENITIES[k] || [this._title(String(k).replace(/_/g, " ")), "mdi:check"];
      return `<span class="am"><ha-icon icon="${icon}"></ha-icon>${this._esc(label)}</span>`;
    });
    if (s.props.is_supermarket_service_station) ams.unshift(`<span class="am"><ha-icon icon="mdi:cart-outline"></ha-icon>Supermarket</span>`);
    if (s.props.is_motorway_service_station) ams.unshift(`<span class="am"><ha-icon icon="mdi:highway"></ha-icon>Motorway services</span>`);
    const phone = String(s.props.public_phone_number || "").trim();
    const dest = s.loc ? `${s.loc.lat},${s.loc.lon}` : encodeURIComponent(`${s.addr.street} ${s.addr.postcode}`);
    const addr = [s.addr.street, s.addr.postcode].filter(Boolean).join(" ");
    return `
      <div class="det">
        <div class="d-fuels">${fuelTiles}</div>
        <div class="d-grid">
          <div>
            ${cost.length ? `<div class="d-h">Cost for ${this._esc(this._fuelInfo(f).name.toLowerCase())}</div><div class="kv">${cost.map(([k, v]) => `<span>${this._esc(k)}</span><span>${v}</span>`).join("")}</div>` : ""}
            <div class="d-h" style="margin-top:10px">Address</div>
            <div>${this._esc(addr || "–")}</div>
          </div>
          <div><div class="d-h">Opening hours</div><div class="kv">${hours}</div></div>
        </div>
        ${ams.length ? `<div class="ams">${ams.join("")}</div>` : ""}
        <div class="acts">
          <a class="act" href="https://www.google.com/maps/dir/?api=1&destination=${dest}" target="_blank" rel="noopener noreferrer"><ha-icon icon="mdi:directions"></ha-icon>Directions</a>
          ${phone ? `<a class="act alt" href="tel:${this._esc(phone.replace(/[^\d+]/g, ""))}"><ha-icon icon="mdi:phone"></ha-icon>${this._esc(phone)}</a>` : ""}
          <button class="act alt" data-act="info"><ha-icon icon="mdi:information-outline"></ha-icon>Details</button>
        </div>
      </div>`;
  }

  _openStation(id, scroll = false) {
    this._expanded = id || null;
    this._paint();
    if (scroll && id) {
      const row = [...this._els.rows.querySelectorAll(".row")].find((r) => r.dataset.id === id);
      row?.scrollIntoView({ behavior: "smooth", block: "nearest" });
    }
  }

  _moreInfo(entityId) {
    this.dispatchEvent(new CustomEvent("hass-more-info", { detail: { entityId }, bubbles: true, composed: true }));
  }
}

if (!customElements.get("fuel-prices-card")) customElements.define("fuel-prices-card", FuelPricesCard);

window.customCards = window.customCards || [];
window.customCards.push({
  type: "fuel-prices-card",
  name: "Fuel Prices Card",
  description: "Local petrol and diesel prices: cheapest, closest and best value after the drive, with a price map, trend and station details",
});
