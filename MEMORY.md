# MEMORY.md — Home Assistant dashboards and heating control

Context for anyone (or any AI session) picking this repo up. Read this first.

Last updated: 9 November 2026

---

## 1. The setup

| Part | What it is | Entity / notes |
|---|---|---|
| Home Assistant | HA OS with add-ons (File editor) | `http://homeassistant.local:8123`, config in `/config` (shown as `/homeassistant` in File editor) |
| Boiler | Hive heating, cloud-polled HA integration | `climate.turnuptheheat` (the Hive heating zone). The Hive wall thermostat device is "Thermostat 1", in the Library |
| Radiator valves | Sonoff TRVZB on Zigbee | Wrapped by **Better Thermostat** (HACS), one BT climate entity per room |
| Rooms | Arthurs Bedroom, Kitchen, Library, Living Room, Master Bedroom, Spare Room | BT entities are found automatically by platform `better_thermostat`, so IDs are not hard-coded |
| Cameras / sensors | UniFi Protect via Cloud Key | Protect UI: `https://cloud-key.mothership.sm4rt.io/protect/` |
| Bins | Waste Collection Schedule (HACS) | States look like `on Thu, 05.11.2026` |
| Outdoor sensor (annex) | **Hue outdoor motion sensor**, not UniFi (corrected 27 Nov 2026). Was "Annex parking sensor" on the Hue bridge; now "Driveway Motion Sensor" on Zigbee2MQTT | Old `sensor.annex_parking_sensor_*` entities stopped ~12:00 27 Nov 2026 and **no longer exist**. New: `sensor.driveway_motion_sensor_temperature`, `sensor.driveway_motion_sensor_illuminance` (Z2M lux reads ~6× the bridge's), `binary_sensor.driveway_motion_sensor_occupancy`. Dashboard YAML and README switched to the new IDs 27 Nov 2026 (cards are still labelled "Annex"); the example comments inside the card `.js` files still show the old IDs |
| Outdoor sensor (house) | Nexus-TH 433 MHz temperature/humidity sensor on the main house, channel 1, via the **rtl-haos** bridge over MQTT (added 9 Nov 2026) | `sensor.nexus_th_4_temperature`, `sensor.nexus_th_4_humidity`, `sensor.nexus_th_4_dew_point` (confirmed 9 Nov 2026). The `4` is probably the sensor's radio ID (see section 7). The device also has Battery Low, RSSI/SNR/noise and frequency |
| Annex Zigbee | Annex Hue bridge removed 27 Nov 2026; its devices now on **Zigbee2MQTT** in HA: Annex Garden Light, Desk Lamp, Desk Remote, Driveway Floodlight (Hue 17435/30/P7), Driveway Motion Sensor (Hue outdoor 9290030674), plus Sonoff SNZB-02D temp/humidity in Bedroom and Desk | Entity IDs follow Z2M friendly names (confirmed via the HA MCP server 27 Nov 2026). `light.annex_parking_floodlight` (Property view tile) is gone; the light is `light.driveway_floodlight`. Old UI automation "Annex parking floodlight on motion" (id 1793618817559) is replaced by `packages/driveway_floodlight.yaml`. HA MCP server: `http://192.168.252.9:8123/api/mcp` with a long-lived token (the `.local` name resolves to an unscoped `fe80::` first, and VS Code needs macOS Local Network permission) |
| House averages | Existing template/average sensors | `sensor.house_average_temperature`, `sensor.house_average_humidity` |
| Washer / dryer | Samsung WW (DA_WM_TP2_20_COMMON, 192.168.251.10) and DV90BB5245AWS1 (DA_WM_TP1_21_COMMON, 192.168.251.11) on the **LocalThings** custom integration since 16 Dec 2026 (was SmartThings cloud) | Entities `*.kitchen_samsung_washer_da_wm_tp2_20_common_*` / `*.kitchen_samsung_dryer_da_wm_tp1_21_common_*`. Old `select.washing_machine`, `sensor.washing_machine_energy`, `sensor.tumble_dryer_energy` etc. **no longer exist**; their long-term energy statistics (from 15 Mar 2026) were merged into the new energy sensors 17 Dec 2026 (imported hourly rows, then `recorder/adjust_sum_statistics` so sums start at 0 and match the meter; also undid an old washer sum reset on 11 Aug 2026). The old statistics are still stored and can be deleted in Developer Tools → Statistics. No power sensor. Cycle codes are named by the frontend from the board's course table (washer `Table_02`, dryer `Table_03`). Starting remotely needs Smart Control on |

---

## 2. Files in this repo

The repo mirrors where each file goes in Home Assistant:

```text
cards/        custom card JavaScript      -> /config/www/
floorplan/    floorplan SVG and CSS       -> /config/www/floorplan/
dashboards/   dashboard and card YAML     -> pasted into the dashboard editors
packages/     YAML packages               -> /config/packages/
MEMORY.md     this file
README.md     what each card / dashboard / package is, with install steps and example YAML
```

Keep README.md's tables (versions, resource URLs) in step with the table below.

| File | Goes to | Resource URL (bump `?v=` on every change) | Version |
|---|---|---|---|
| `cards/appliance-dial-card.js` | `/config/www/` | `/local/appliance-dial-card.js?v=7` | v7 (LocalThings button entities, progress %, remote-control gate; deployed 17 Dec 2026). Tom's original card; the visual template every other card copies |
| `cards/heating-dial-card.js` | `/config/www/` | `/local/heating-dial-card.js?v=11` | v9 (multiple radiators per room, deployed 12 Dec 2026; the live resource had reached `?v=10`, so check it before bumping; v8 room locks, kept on the Pi as `heating-dial-card.js.v8.bak`; v7 boiler-off countdown; v6 deployed 27 Nov 2026; v4 kept as `.v4.bak`) |
| `cards/waste-collection-card.js` | `/config/www/` | `/local/waste-collection-card.js?v=3` | v3 |
| `cards/motion-activity-card.js` | `/config/www/` | `/local/motion-activity-card.js?v=2` | v2 |
| `cards/climate-overview-card.js` | `/config/www/` | `/local/climate-overview-card.js?v=1` | v1 |
| `cards/weather-forecast-card.js` | `/config/www/` | `/local/weather-forecast-card.js?v=2` | v2 |
| `cards/outdoor-sensors-card.js` | `/config/www/` | `/local/outdoor-sensors-card.js?v=1` | v1 |
| `cards/air-quality-card.js` | `/config/www/` | `/local/air-quality-card.js?v=1` | v1 |
| `cards/travel-time-card.js` | `/config/www/` | `/local/travel-time-card.js?v=1` | v1 |
| `cards/energy-usage-card.js` | `/config/www/` | `/local/energy-usage-card.js?v=1` | v1 |
| `cards/dehumidifier-card.js` | `/config/www/` | `/local/dehumidifier-card.js?v=2` | v2 |
| `cards/lighting-card.js` | `/config/www/` | `/local/lighting-card.js?v=5` | v4 (Auto chip for Adaptive Lighting, deployed 17 Dec 2026; v3 kept on the Pi as `lighting-card.js.v3.bak`, v2 as `.v2.bak`) |
| `cards/fuel-prices-card.js` | `/config/www/` | `/local/fuel-prices-card.js?v=1` | v1 (deployed 6 Dec 2026 with the resource and the Fuel dashboard) |
| `cards/pi-load-balancer-card.js` | `/config/www/` | `/local/pi-load-balancer-card.js?v=1` | v1 (deployed 30 Dec 2026 with the resource and the Load balancer dashboard) |
| `cards/pi-topology-card.js` | `/config/www/` | `/local/pi-topology-card.js?v=1` | v1 (deployed 30 Dec 2026): live diagram, Cloudflare → pfSense → IPVS → HAProxy → sites → PostgreSQL |
| `cards/mail-server-card.js` | `/config/www/` | `/local/mail-server-card.js?v=1` | v1 (written 2 Jan 2027, **not deployed yet**) |
| `floorplan/house.svg`, `floorplan/house.css` | `/config/www/floorplan/` | n/a (loaded with `cache: false`) | v1 (deployed 12 Dec 2026) |
| `dashboards/floorplan-dashboard.yaml` | Floorplan dashboard (`dashboard-floorplan`) → Raw configuration editor | n/a | v1 (created over the WebSocket API 12 Dec 2026) |
| `dashboards/fuel-dashboard.yaml` | Fuel dashboard (`dashboard-fuel`) → Raw configuration editor | n/a | current (created over the WebSocket API 6 Dec 2026) |
| `dashboards/pi-dashboard.yaml` | Load balancer dashboard (`dashboard-pis`) → Raw configuration editor | n/a | v3 (v2 created over the WebSocket API 30 Dec 2026; v3 adds the Mail section, written 2 Jan 2027, **not deployed yet**) |
| `dashboards/main-dashboard.yaml` | Main dashboard → Raw configuration editor | n/a | current (copied from HA 9 Nov 2026) |
| `dashboards/lighting-dashboard.yaml` | Lighting dashboard → Raw configuration editor | n/a | current |
| `dashboards/dehumidifier-card.yaml` | Card YAML for the landing dehumidifier | n/a | current |
| `dashboards/heating-dashboard.yaml` | Heating dashboard → Raw configuration editor | n/a | current |
| `dashboards/outdoor-cards.yaml` | Card YAML for the weather, outdoor sensors, air quality and travel cards | n/a | current |
| `dashboards/energy-card.yaml` | Card YAML for the energy usage card | n/a | current |
| `dashboards/waste-section.yaml` | Section YAML on the House view | n/a | superseded by the House view YAML, kept for reference |
| `dashboards/camera-cards.yaml` | Card YAML for the Property view | n/a | superseded by the Property view YAML, kept for reference |
| `packages/hive_call_for_heat.yaml` | `/config/packages/` | n/a (package) | v2.1 |
| `packages/travel_time_refresh.yaml` | `/config/packages/` | n/a (package) | v1 |
| `packages/driveway_floodlight.yaml` | `/config/packages/` | n/a (package) | v1 (installed 27 Nov 2026; old UI automation deleted) |
| `packages/annex_garden_light_switch.yaml` | `/config/packages/` | n/a (package) | v1 (installed 30 Nov 2026): Sonoff ZBMINIR2 "Annex Garden Light Switch" (Z2M, `0x6ce4a4fffe5cc3ab`) in detach relay mode + edge trigger; MQTT trigger on `zigbee2mqtt/Annex Garden Light Switch/action` payload `toggle` → `light.toggle light.annex_garden_light`, or relay back on if it's off. Tested end to end with simulated MQTT publishes |
| `packages/living_room_downlights.yaml`, `living_room_switch.yaml`, `living_room_wall_switch.yaml`, `christmas_lights.yaml`, `living_room_adaptive_lighting.yaml` | `/config/packages/` | n/a (package) | v2 / v4 / v4 / v2 / v1 (deployed 17 Dec 2026; earlier copies in `/root/*.bak-20261217` and `/root/*.bak-v3` on the Pi) |
| `packages/annex_climate.yaml` | `/config/packages/` | n/a (package) | v1 (installed 27 Nov 2026): `sensor.annex_average_temperature` / `_humidity`, mean of Annex Office + Annex Bedroom SNZB-02D, for the second climate overview card ("Annex inside") on the House view. Each climate card compares with its own building's outdoor sensor: house card `outside: sensor.nexus_th_4_temperature`, annex card `outside: sensor.driveway_motion_sensor_temperature` (both use the driveway sensor for light) |
| `packages/pi_load_balancer.yaml` | `/config/packages/` | n/a (package) | v3 (v2 installed 30 Dec 2026; v3 adds the mail sensors, written 2 Jan 2027, **not deployed yet**; new REST sensors only need `rest.reload`; its webhook IDs are in `/config/secrets.yaml`, with a git-ignored copy in this repo's `secrets.yaml`): REST sensors from VictoriaMetrics on the Pis (repo `household-infra`), webhook alerts and heartbeat. Uses `!secret`, so `yaml.safe_load` needs a constructor for it |

Resources are added in **Settings → Dashboards → ⋮ → Resources**, type **JavaScript module**. Always change the `?v=` number after replacing a file, or browsers and the phone app keep the old cached copy.

`configuration.yaml` must contain (once, under a single `homeassistant:` key):

```yaml
homeassistant:
  packages: !include_dir_named packages
```

---

## 3. Heating: how it works

### The core idea
Better Thermostat controls each room's valve. It never talks to the boiler. The package adds the missing link: **if any room needs heat, set Hive high so the boiler fires; otherwise set Hive low.** Home Assistant is the only scheduler, so the Hive app schedule must stay **off**.

### Package `hive_call_for_heat.yaml` (v2.1)

**Helpers**
- `input_select.house_heating_preset`: Comfort, Eco, Sleep, Away, Boost, Manual, `"Off"` (quoted, or YAML reads it as `false`)
- `input_number.heating_preset_{comfort,eco,sleep,away,boost,manual}`: 5–28 °C, step 0.5
- `input_number.heating_boost_hours`: 0.25–4 h, step 0.25
- `input_text.house_heating_previous_preset`: last normal preset, used by Boost restore and the power button
- `timer.house_heating_boost` (`restore: true`)
- `input_text.heating_locked_rooms` (max 255): comma-separated BT climate IDs that house presets skip (per-room lock, toggled from the house dial's room list). Locked rooms still count for heat demand, even with the house preset Off
- `timer.heating_boiler_off` (`restore: true`): 15 s countdown between "no demand" and Hive going low; the house dial shows it as "Boiler off in m:ss"
- `input_boolean.heating_pause_boiler_control`: when on, the automation leaves Hive alone (named "pause" so the default off state means control is active)

**Template sensor**
- `binary_sensor.heat_demand`: on when any BT room is not off and either `hvac_action == heating` or current < target − 0.3. `delay_on` 15 s, no `delay_off` (the off delay is the visible timer below). Attribute `rooms_calling` lists the room names.

**Automations**
1. `hive_call_for_heat`: on demand change, HA start, pause turned off, and every 30 min. It sets Hive to `heat` mode, then 25 °C (demand) or 12 °C (setback and frost protection if HA dies). When demand ends with Hive at 25 it starts `timer.heating_boiler_off` (15 s, `off_delay` variable) and sets 12 °C when it finishes; demand returning cancels it, and the Off preset skips it. It skips calls when Hive already matches, to spare the cloud API.
2. `house_heating_apply_preset`: when the preset changes, or the active preset's temperature changes, it sets every available BT room that is not in `input_text.heating_locked_rooms`. When a room is unlocked, it applies the current preset to just that room. `Off` turns rooms off. Otherwise it clears each room's own BT preset (`continue_on_error`), turns off rooms on, waits 2 s, then sets the temperature. Manual is a preset with its own temperature, which is what the dial's −/+ uses.
3. `house_heating_boost_timer`: remembers the previous preset (Comfort/Eco/Sleep/Away/Manual), starts the timer on Boost, cancels it on leaving Boost, and restores the previous preset (default Comfort) when it finishes.
4. `house_heating_seed_defaults`: on start, any preset still at 5 °C (fresh helper) is set to its default: Comfort 21, Eco 19, Sleep 17, Away 15, Boost 23, Manual 20. **First install therefore sets every room to 21 °C.**

### Better Thermostat settings in use
Calibration type: Target Temperature Based. Mode: AI Time Based. Overheating protection: on. Tolerance 0.5. Room temperature and humidity sensor per room, outdoor sensor set. Advice given: window open delay 30–60 s, outdoor cut-off 16–18 °C (24 °C never triggers).

---

## 4. Custom cards

All cards share the look of `appliance-dial-card`: `ha-card` with 12–16 px padding, inner panels `border-radius: 12px` on `color-mix(in srgb, var(--primary-text-color) 6%, transparent)`, 32–40 px round icon badges at 20% colour, theme CSS variables only, tabular numbers, `container-type: inline-size` with container queries for narrow layouts. History comes from the WebSocket `history/history_during_period` (refetch every 5 min), sampled to fixed points; graphs are SVG with `preserveAspectRatio="none"` and `vector-effect: non-scaling-stroke`, with a hover/drag cursor.

### `heating-dial-card.js` (v9): three cards in one file

v9: rooms with several radiators (Living Room: Large = `climate.radiator_thermostat_3`, Small = `climate.living_room_living_room_front_radiator_thermostat`, both in the one Living Room Better Thermostat). The TRVs come from the BT entity's `calibrator_health` keys (fallback: climate keys of the `batteries` JSON), or a `radiators:` list. The room dial lists each radiator with its own hvac_action and battery (from the `battery_id` BT gives); the room history panel adds a strip per radiator under the graph with that valve's open periods and time, and the first tile becomes "Room heating" (BT's room-level action). `show_radiators`: default only for 2+ radiators, `true` also for one, `false` never. Reason: BT's room action can read Idle while one TRV is open (e.g. its boost button was pressed).

v6: `temperature_entity` (dial and stats room mode) shows a room sensor's temperature instead of the thermostat's, while target and heating periods still come from `entity`, so two rooms can share one thermostat. `heating-rooms-card` passes each room's `humidity_entity`, `temperature_entity` and `history_card` on to its history panel. Used by the Rooms tab's Annex section (Annex Office = thermostat temp + office humidity; Annex Bedroom = bedroom sensor temp/humidity, same thermostat).

v5: `heating-stats-card` room mode takes `humidity_entity` (graph line, legend, Humidity tile, dew point), for climate entities without `current_humidity` such as the annex wall thermostat. The dial already had `humidity_entity`.

v4: each preset tile has its own colour (Comfort amber, Eco green, Sleep indigo, Away teal, Boost red, Manual purple, Off grey; override with `preset_colors: { eco: "#..." }`), used for the icon and the selected tile. The -/+ rows sit centred in the space under the title, so tiles beside the taller Boost tile line up halfway.

**`custom:heating-dial-card`**
- **Whole-house mode** (no `entity`): 270° dial whose big number is the house target, with a dot for the average room temperature. −/+ set all rooms via `input_number.heating_preset_manual` plus selecting Manual (1 s debounce). The power button selects Off, or restores the previous preset. Under the dial: a boiler status line, preset tiles (icon beside name, each with −/+ for its temperature, Boost with a second −/+ for its length, 0.7 s debounce), and the room list (each row has a lock button; locked rooms are left out of the dial target, "set differently" count and presets, and the status line counts them). Status line shows "Boiler off in m:ss" while `timer.heating_boiler_off` runs, and "Boiler switching off" while Hive is set low but still reports heating. `show_name: false` hides the title. Main option: `boiler_entity: climate.turnuptheheat`.
- **Room mode** (`entity: climate.<room>`): target dial, current temperature and humidity, −/+ (`climate.set_temperature`), power (heat/off), the room's own BT preset picker, optional `controls:` tiles.
- **Dial geometry (v3 fix)**: viewBox `0 0 200 200`, square aspect. Buttons sit in the strip below the arc ends so they never overlap. Do not go back to the 184-high viewBox.

**`custom:heating-rooms-card`**: grid of room dials, auto-discovering BT rooms (or `rooms:`, `exclude:`). With `history: true`, each dial is paired with a room history panel (`history_hours`, `outdoor_entity`, `min_width_history: 620`); the pair stacks below 580 px.

**`custom:heating-stats-card`**
- **House mode**: average room temperature and humidity, boiler-on periods shaded (Hive `hvac_action == heating`, gaps under 2 min merged). Stats: last cycle, cycle temperature change, boiler on time and %, cycles and average length, temperature range, humidity range.
- **Room mode** (`entity:`): temperature, target (dotted) and humidity, valve-open periods shaded. Stats: valve open; on target (% of time within ±0.5 °C, average deviation); warm-up rate (°C/h over runs ≥ 15 min); cool-down rate (°C/h while idle, skipping 20 min after heating, segments ≥ 45 min); **heat-loss coefficient** k = temperature lost ÷ (hours × mean indoor−outdoor difference), shown with time constant 1/k (needs `outdoor_entity`, ≥ 2 idle hours, difference > 3 °C); humidity range plus current dew point (Magnus formula).

### `waste-collection-card.js` (v3)
v2: the pill sits between the title and the countdown when the card is ≥ 380 px inside (container query), otherwise it drops under the title; v3: bins are one centred row that never wraps; each bin shrinks from 76 px and its disc from 48 px.

Groups the next collection day into a hero panel (Today/Tomorrow, date, countdown, "Put out tonight" or "Collection day" pill, coloured bin icons), then one row per remaining bin. Dates are parsed from: attributes `daysTo`/`days`/`days_until`, state `dd.mm.yyyy`, `yyyy-mm-dd`, Today/Tomorrow/"in N days", or attribute `next_collection`. Optional `calendar:` mode. Auto-discovers `waste_collection_schedule` / `uk_bin_collection` sensors and strips the "Waste Collection Schedule " name prefix. Non-recyclable is grey `#9aa0a6`, because black was invisible on the dark theme.

### `motion-activity-card.js` (v2)
For UniFi Protect detections, which are too short to read on a timeline. Options: `entity:` or `entities:`, `camera_entity`, `camera_refresh` (s), `hours`, `bucket_minutes`, `recent`, `url`, `url_label`.
- Camera snapshot from `entity_picture`, refreshed and preloaded so it never flashes blank; tap opens the live stream.
- Status line; "Person detected now" suppresses "motion" when a higher-priority type is active.
- One sensor: three stats plus a bars-per-hour chart. Several sensors: a stat and an hourly heat strip per type.
- Type detection by name: Doorbell/Alarm > Person > Vehicle > Animal > Package > Speaking > Motion, each with its own colour and icon. `event.*` entities count each press.

### `climate-overview-card.js` (v1)
Replaces four tiles and the gauge. Config keys: `inside`, `outside`, `humidity`, `light`, optional `sun`, `hours`, `ranges`, `names`, `colors`.
- Tiles (2×2, or 4 across from 600 px): temperature with 1-hour trend and period low/high; outside compared with inside; humidity comfort word plus dew point; lux level word plus next sunset/sunrise.
- One graph: both temperatures on a shared scale, humidity on the right scale, light as a log-scale band along the bottom.
- Showed "Configuration error" on the phone app only (4 Nov 2026). The code has nothing phone-specific: first suspect is the app's cached frontend (Companion app → Debugging → Reset frontend cache) or a resource URL that is absolute (`http://homeassistant.local…`) instead of `/local/…`.

### `weather-forecast-card.js` (v2)
For the Google Weather integration (`weather.bergholt_road` + `sensor.bergholt_road_*`). Config: `entity`, optional `prefix` (default `sensor.<weather object id>`), `sensors:` overrides, `hours`, `ranges`, `view: hourly|daily`, `local`, `hero: local`.
- v2: `local:` (list of `{name, icon, temperature, humidity}` or plain entity IDs) adds an "On site" row under the hero. Humidity is found on the temperature sensor's device. `hero: local` makes the hero number the first local sensor, with Google's value shown as "Forecast"; feels-like, high/low and the graph stay Google's.
- Forecasts come from the WebSocket subscription `weather/subscribe_forecast` (hourly if `supported_features & 2`, daily if `& 1`), unsubscribed on disconnect.
- Hero: condition, temperature, feels like, cloud, today's high/low, and a sentence about rain in the next 12 h plus frost risk (≤ 1 °C) in the next 24 h.
- Six stats: wind (arrow points downwind), rain (thunder ≥ 20 % wins, then current intensity, then 24-h total), UV (level colour, today's peak), humidity + dew point, pressure + 3-h trend (history of the pressure sensor, every 10 min), visibility word.
- Hourly graph: temperature line coloured by warmth, feels-like dashed, rain-chance bars, icons and wind arrows every few hours. Daily list: shared-scale range bars with today's current dot.

### `outdoor-sensors-card.js` (v1)
House (Nexus-TH) and annex (UniFi parking sensor) outdoor readings compared. Config: `sensors` (list of `{name, icon, color, temperature, humidity, dew_point, battery}`; only `temperature` required), `reference` (a sensor, e.g. `sensor.bergholt_road_temperature`), `reference_name`, `hours`, `ranges: [24, 72, 168]`, `stale_minutes` (60), `title`.
- Siblings come from the temperature sensor's `device_id` in `hass.entities`: humidity by `device_class`, dew point by `/dew_?point/` in the ID, battery as a `device_class: battery` binary sensor (on = low) or a % sensor (≤ 15 = low). With no registry entry it falls back to the `sensor.<x>_temperature` object-ID prefix. `false` hides one.
- "No reading" uses the newest `last_reported`/`last_updated` across every entity on the device, so a steady temperature with a changing RSSI still counts as alive.
- Tiles: 1-h trend (hidden while stale), humidity + dew point (sensor or Magnus), today's low/high from history since midnight, a condition line (≤ 0 Freezing, ≤ 3 Ground frost possible, temp − dew point ≤ 1 Condensation likely, ≥ 28 Hot).
- Notes: difference now between the first two sensors, each vs the reference, and time below 0° per sensor in the range (≥ 10 min).
- One `history_during_period` call for every temperature/humidity entity plus the reference, from min(range start, midnight, now − 2 h), sampled to 168 points; refetch every 5 min. Stats: mean difference (first two sensors), lowest/highest (raw points), mean bias of the first sensor vs the reference.
- Under 420 px card width: flag text, low/high times and the humidity separator are hidden so the two tiles fit side by side on a phone.

### `air-quality-card.js` (v1)
For Google Air Quality (`sensor.bergholt_road_*`). Config: `prefix`, `sensors:` overrides, `hours`, `ranges: [24, 72, 168]`.
- Hero: 10-segment DAQI gauge, category (from `daqi_uk_category`), DEFRA-style advice, Universal AQI chip, main pollutant chip.
- Pollutant tiles use the UK DAQI bands in µg/m³ (ppb/ppm converted at 25 °C). CO is not in DAQI, so its scale puts the WHO 4 mg/m³ guideline at band 4. These are applied to the current reading, not the official running means, so they are a guide only.
- Graph: DAQI columns (worst value per hour, 2-hourly for 7 d) and the UAQI line. Scrubbing the graph rewinds the pollutant tiles to that time.

### `travel-time-card.js` (v1)
For Google Maps / Waze travel time sensors (state in minutes). Config: `entities` (entity, name, icon, color), `days` (default 14), `view: today|week`.
- "Usual" = 25th–75th percentile and median per 15-min slot from previous days of the same kind (weekday or weekend; all days if fewer than 2 match). Readings older than 2 h count as missing.
- Tiles: time now, difference from usual, arrival time, distance. Tap to graph that route; tap again for more-info.
- Today graph: usual band + dashed median across the whole day, today's line up to now, and a "best time to leave in the next 3 h" hint. Week graph: every route over the last 7 days.
- API budget: Google Maps Travel Time polls every 10 min per sensor (~4,400 calls/month each) and the Routes API gives 5,000 free calls/month. `packages/travel_time_refresh.yaml` refreshes both sensors every 15 min from 06:00 to 20:00 instead (~1,700/month each); the integration's own polling must be turned off in its System options. For reference: Google Weather polls current conditions every 15 min and both forecasts hourly; Google Air Quality polls hourly.

### `energy-usage-card.js` (v1)
Replaces the statistics-graph bar chart for the washer and dryer energy sensors (`sensor.kitchen_samsung_washer_da_wm_tp2_20_common_energy`, `sensor.kitchen_samsung_dryer_da_wm_tp1_21_common_energy`; also the Energy dashboard's device consumption since 17 Dec 2026). Config: `entities` (entity, name, icon, color, power, threshold), `price` (number per kWh or a sensor; p/kWh sensors are divided by 100), `currency`, `off_peak: [start, end]`, `range` (24h|7d|30d|12m), `ranges`, `title`.
- Data from `recorder/statistics_during_period`, type `change`. Each fetch gets twice the range so the previous period can be compared, plus 30 days of hourly rows for runs and habits. Wh/MWh are converted to kWh.
- Total panel: kWh, cost, change vs previous period (≥ 200% is shown as a multiple, e.g. 19×), daily average, share bar.
- Tiles: kWh, cost, change, runs (consecutive hours ≥ 0.05 kWh) and kWh/cost per run, last run. With a power sensor (`power:` or `<name>_power` if it exists) a pulsing "x kW" badge shows while above `threshold` (default 5 W).
- Stacked bar graph with a dashed average (full buckets only); the current bucket is drawn faded.
- "When they run": stacked by hour of day (off-peak window shaded) and by weekday over 30 days, with busiest 3-hour window, busiest day, off-peak share and 30-day cost.

### `dehumidifier-card.js` (v2)
v2: `show_controls: false` hides the header, dial, banners and tiles, leaving the history graph and stats (used for the Dehumidifier view's right column).

For the landing dehumidifier: Arete® Two 12L Dehumidifier/Air Purifier on Tuya (cloud), category `cs`, entity `humidifier.landing_arete_r_two_12l_dehumidifier_air_purifier`. Range 35–70 %, **step 5** (DP 2), no modes (`supported_features: 0`) and no `action` attribute.
- Config: `entity` (required), `name`, `step` (5), `history`, `hours`, `ranges`, `tolerance` (2 %), `color`, `dial_size`, `show_name`. Overrides: `humidity_entity`, `temperature_entity`, `timer_entity`, `tank_entity`, `problem_entities`, `controls` (`false` switches a feature off).
- Related entities are found through the humidifier's `device_id` in `hass.entities`, or by object-id prefix if there is no registry entry. Tiles: tank (`/tank/` binary sensor), the timer (`/countdown|timer/` select) first, then other switches, selects and numbers on the device. Banners: every `device_class: problem` binary sensor that is on (tank and faults red, defrost amber).
- Dial: the fill runs from the target to max (the band it dries out). The label is "Drying" when humidity > target, or uses the `action` attribute if a newer integration provides it. −/+ are debounced 1 s and turn the unit on first if it is off.
- Tuya's countdown select (`cancel`/`1h`/`2h`/`3h`) has no time-left entity (DP 18 `countdown_left` isn't exposed), so the end is `last_changed` + hours. After an HA restart this is wrong.
- The device's `fan.*` entity only turns on and off (features 48), the same as the humidifier, so the card doesn't use it. The fault bitmap labels are tankfull, defrost, E1, E2, L2, L3, L4 and wet. HA exposes tank full, defrost, wet and temperature error; what "wet" means isn't documented, so its banner just shows the entity name.
- History: one `history_during_period` call for the humidifier (state, `humidity`, `current_humidity` attributes), the humidity sensor and the tank sensor. Stats: running time, humidity range (dew point if `temperature_entity`), on target (share of running time ≤ target + tolerance) and tank-full count.

### `lighting-card.js` (v4)
Replaces the auto-generated Lights dashboard. It needs no config, because everything comes from `hass.entities` / `hass.devices` / `hass.areas` / `hass.floors`.

Options:
- Filters: `areas`, `floors` (floor IDs plus `outside` / `other`), `outside_areas`, `outside_name`, `include` (e.g. `switch.*` plugs), `exclude` (v3: `*` wildcards, applies to scenes too).
- Per entity: `entities: {id: {name, icon, area, hide}}`.
- Features: `presets` (list or `false`), `scenes`, `history`, `history_hours`, `show_summary`, `title`.

How it works:
- **Rooms and groups.** One room per area with lights, in registry order. A group light is a Hue group (`is_hue_group`) or an HA group (`entity_id` list).
  - A group in an area becomes the room's header tile. If an area has two groups, the one that **covers** the other wins (v3: the other is a nested member, or its bulbs are a strict subset); otherwise the Hue `hue_type: room` one, or the one named like the area. The loser becomes a tile. v2 had no covers rule, so the Living Room header picked Front (first in state order) and only controlled half the room.
  - v3: room tiles are groups first (by name), then single lights, unavailable last. A group tile carries `leaves` (bulbs, through nested groups) and `members`; its sheet lists the members, even ones hidden with `hide`. Switch groups (`switch.christmas_lights`) get `leaves` too.
  - An unavailable HA light group has no `entity_id` attribute, so it looks like a plain light; give it an area in the registry so it still lands in the right room (done for `light.standing_lamp`).
  - Members come from `entity_id`, else from Hue's `lights` (friendly names).
  - A group with no area takes its members' area. A group spanning one floor, or named like a floor, becomes that floor's group (tune button on the floor header). Otherwise it goes under Other.
  - A room with no group and one light makes the header control that light directly, with no tile grid.
- **Sections.** Floors in `hass.floors` order, then Outside (`outside_areas`, default: areas with no floor), then Other areas / Other lights. v2: an outside area never falls into Other areas, even when `floors` leaves out `outside` (needed for the House tab).
- **Tiles.** The colour is `rgb_color`, leaned to warm white when near white. Tap the icon to toggle; tap elsewhere for the `<dialog>` control sheet. Unavailable tiles open more-info instead.
  - Dragging sideways sets brightness (0 turns the light off). It starts after 8 px horizontal, with `touch-action: pan-y`.
  - Arrow keys change brightness by 10, Space toggles, Enter opens the sheet.
- **Sheet.** Shows only supported controls (from `supported_color_modes`): brightness, a colour-temperature slider over that bulb's (or the group's union) Kelvin range, a hue/saturation wheel (conic gradient from 90deg, so hue = atan2 angle) plus 8 swatches, effects, presets/scenes and today's strip, with member tiles for rooms. On phones it is a bottom sheet.
- **Service calls** (`_call` / `_control`). Params are trimmed per entity to its capabilities, Kelvin is clamped to each bulb's range, and calls with the same data are grouped into one call.
  - `switch.*` uses `homeassistant.turn_on/off`.
  - While dragging, calls are throttled to one per 300 ms. A final call on release is skipped if it repeats the last one within 1 s.
  - Values show at once and stay until the state matches (brightness ±2 %, Kelvin ±max(60, 3 %), hue/sat ±8) or 15 s pass.
- **Counting (v3).** By bulbs and plugs (`leaves`), deduplicated: the summary counts unique on IDs, a room counts its tiles' leaves. Before, a group tile and its bulbs were counted twice.
- **Room on/off (v3).** The header reads as on if its group or anything in the room is on (not while its own Off is pending, or it flashes back on). Turning it off sends off to the group plus `extra` (tiles the group doesn't cover: floor lamp, plugs); turning it on turns on the group only.
- **Auto chip (v4).** A room gets it when an Adaptive Lighting switch (found by `attributes.configuration.lights` + `manual_control`, so it needs `include_config_in_attributes`) adapts any of its bulbs. Lit while that switch is on and none of its lit lights is in `manual_control`. Tap: `adaptive_lighting.set_manual_control` (false) then `adaptive_lighting.apply` (`turn_on_lights: true`, transition 1) on the lit adapted lights, or the room group's adapted bulbs if nothing is on. `adaptive: false` turns it off.
- **Presets.** v3: they target the room's lights that are on, or the room group (else all lights) if none are, the same rule as the Living Room remote's scenes; never plugs. A chip is "active" when every light that's on matches. Room panels show presets plus one **Scenes · N** chip that opens the sheet; the sheet has separate Presets and Scenes rows. Chips wrap (v2's sideways scroll had a hidden scrollbar, unusable with a mouse wheel).
- **Scenes.** A scene belongs to a room if it is in the area, or if its Hue `group_name` matches the area or group name.
- **History.** One `history_during_period` call (`minimal_response`, `no_attributes`) for every shown entity, since midnight, refetched every 5 min. Runs are brought up to date from `last_changed` between fetches. A room's on-time is the union of its members and its group, so Hue rooms whose bulbs aren't in HA still count.
- **Tested.** v3 was run against a live snapshot (`get_states` + entity/device/area/floor registries over WS) in Node with a stub `HTMLElement`, then screenshotted on the real dashboard with headless Chrome at 1400 and 400 px, including opening the Front sheet.

### `fuel-prices-card.js` (v1)
For the **Fuel Prices** integration (HACS, domain `fuel_prices`, config entry `01M948HYPJSZ3DZD5PXCXFFX1V`, set up 5 Dec 2026, about 22:47). 18 station sensors around three search points: Colchester, Rivenhall/Witham and Ipswich/Capel. Each sensor's state is the station name. Attributes: `available_fuels` (£/L: E10, E5, B7, SDV = B7_PREMIUM, HVO), `fuel_details.<fuel>.last_updated` (when the station reported it), `latitude`/`longitude`, `brand`, `address`, `postal_code`, `area` (the search point) and `next_update`. `props` holds `opening_times.usual_days.<day>` (`open`, `close`, `is_24_hours`), `bank_holiday`, `amenities`, `is_supermarket_service_station`, `is_motorway_service_station`, `temporary_closure` and `public_phone_number`. The integration refreshes once a day.
- Stations are auto-discovered: any `sensor.*` with an `available_fuels` dict and a latitude. Names in ALL CAPS are title-cased (acronyms like MFG and BP are kept). Brand colour and name come from keywords in `brand` + name. Supermarkets get a cart icon, motorway services a highway icon.
- Data quirks: 24-hour stations report `00:00–23:59`; a day with `open == close` that is not 24-hour counts as closed (Great Horkesley on Sunday). Some prices are months old (Gulf Witham SDV from 17 Sep), so prices older than `stale_days` (7) are faded, flagged and left out of the tile picks and the average.
- Distances are straight-line (haversine) from `zone.home`, in miles when the country is GB. Best value = price × (tank + trip litres), where trip litres = 2 × distance × `road_factor` (1.3) ÷ mpg (45) × 4.546. The break-even line on the scatter is the price at each distance that costs the same as the closest station.
- Trend and "last change" arrows: one `history_during_period` call **with attributes** (the state never changes, only attributes, so `significant_changes_only: false` and `minimal_response: false`) for `history_days` (10, the recorder's default retention), refetched every 30 min. It needs 36 h of history before drawing.
- Possible next step: template sensors for the cheapest/average price per fuel (state_class measurement) to get long-term statistics beyond the recorder's 10 days, and a notification when a price drops.

---

## 5. Dashboards

**Fuel dashboard** (URL `dashboard-fuel`, from `fuel-dashboard.yaml`, created 6 Dec 2026): one panel view (`prices`) with `fuel-prices-card`, `radii: [3, 10]`, tank 50 L, 45 mpg (a guess; Tom to set the real car figures).

**Floorplan dashboard** (URL `dashboard-floorplan`, from `floorplan-dashboard.yaml`, created 12 Dec 2026): one panel view of `custom:floorplan-card` (ha-floorplan 1.1.5, HACS) on `floorplan/house.svg` + `house.css`. SVG left zone = `light.living_room_front_downlights`, right zone = Rear. The per-bulb positions are a guess from the bulb names (the YAML header has the table); Tom to confirm by tapping each one. Doors and the Wi-Fi AP have no entities, so they're static.

**House view** (`House`, sections, 4 columns): Appliances (two appliance dials) | Heating (`heating-dial-card`, `show_name: false`) | Household (waste card, climate overview, energy stats graph, wifi users history) | Weather, media, gateway.

**House view, Weather section** (in `main-dashboard.yaml`): weather forecast card with `local` (House + Annex), then the outdoor sensors card (House, Annex, reference `sensor.bergholt_road_temperature`), then Travel. The Weather view is unchanged (forecast | air quality).

**Weather view** (`bergholt-road/weather`, 27 Nov 2026): forecast card with `local` (House, Annex) and the outdoor sensors card (3 days) | air quality.

**Annex view** (`bergholt-road/annex`, 27 Nov 2026): Annex (camera, desk lamp) | Heating (annex thermostat dial, Mode tile, Office/Bedroom temperature and humidity tiles) | Climate (annex climate overview, annex heating-stats-card) | Decking Porch Light | Sonos. The Garden Decking tile points at `light.driveway_floodlight` (set by Tom in the UI); the decking light itself is `light.annex_garden_light`, so this is probably a mistake — asked, not changed.

**Lighting dashboard** (URL `dashboard-lighting`, from `lighting-dashboard.yaml`, deployed 28 Nov 2026, Living Room rework 17 Dec 2026): three panel tabs of `custom:lighting-card`, sharing `outside_areas` [front_door, front_garden, alleyway, driveway, garden], `exclude` and `entities` via YAML anchors.
- Living Room: header = `light.living_room_downlights`; tiles Front, Rear, Rear Standing Lamp, Lamp. The 8 bulbs are `hide: true` and reachable from the Front / Rear sheets (and the floorplan).
- `exclude`: `scene.living_room_*` (13 Hue scenes from the bridge's "Living Room" room, which has none of the Living Room's lights, all ZHA; HA put the scenes in the Library area, so they cluttered both rooms. Tom can delete that Hue room, then drop the line) and the Samsung dryer drum light.
- *House* (`lights`, icon `mdi:lamps`): `floors: [ground_floor, first_floor, other]`.
- *Annex* (`annex`): `floors: [annex]` plus `include: switch.annex_christmas_star_light`.
- *Outside* (`outside`): `floors: [outside]`.
- `light.desk_lamp` (→ annex_office) and `light.driveway_floodlight` (→ driveway) have no area in HA, so every tab sets their area under `entities:`. These can go once the devices get areas.

**Living Room lighting** (reworked 17 Dec 2026, after Tom found it "all over the place"). One rule for every control: **On = the downlights, Off = the whole room** (downlights, `light.standing_lamp`, `switch.christmas_tree`).
- Lamps moved 1 Jan 2027, entity IDs unchanged: `switch.christmas_tree` now powers an ordinary (non-smart) lamp in the Living Room and left `switch.christmas_lights`; `light.living_room_floor_lamp` is in the Library; `light.standing_lamp` (three Hue bulbs) went from the Kitchen to the rear of the Living Room. The lighting dashboard sets their rooms with `area:` and excludes `light.kitchen_kitchen`, the Hue room that holds only the standing lamp's bulbs.
- Remote (IKEA STYRBAR, `living_room_switch.yaml` v3): On / Off act on the first press. v2 counted presses (1 Front, 2 Rear, 3 both) with a 550 ms wait, so one press of Off left the Rear on; Tom had copied the rocker split onto the remote and agreed one press for everything is more intuitive. The automation is `automation.living_room_switch_on_off`; the v2 on/off automations and the `input_number.living_room_switch_*_presses` counters are gone (registry entries removed). A hold sends no `press_end` (checked: hold-Off at 17:30 16 Dec didn't fire the Off automation).
- Wall switch (`living_room_wall_switch.yaml` v3): every flip toggles its half. v2 set the half to the rocker's position, so after the remote changed things a flip could do nothing.
- Entity IDs renamed 17 Dec 2026 (WS `config/entity_registry/update` with `new_entity_id`; the recorder keeps history across renames): `front_left_downlight`, `tv_downlight` (→ `front_tv`), `rear_front_left_downlight`, `rear_front_right_downlight` all became `light.living_room_<half>_<spot>_downlight`, and `light.signify_netherlands_b_v_lwo001` became `light.living_room_floor_lamp`. Friendly names still come from the device names (e.g. "Black Filament Bulb Floor Light"; the dashboard shows "Floor Lamp"). Only the downlights package and the floorplan dashboard used the old IDs.
- The three downlight groups have area `living_room` in the registry (set 17 Dec 2026); before that `light.living_room_downlights` had no area and ended up under Other lights.
- **Time-of-day lighting** (17 Dec 2026): Adaptive Lighting (custom component v1.35.1, already on the Pi, first configured now) entry "Living Room" `01MA331X7CYAFKPPTAKN0728P0`, made through the config flow over REST so no restart was needed (YAML instances need a restart). All its settings, and why (IKEA TRADFRI: separate brightness/colour commands, no long fades because they ignore commands, even Off, mid-colour-fade), are in the header of `packages/living_room_adaptive_lighting.yaml`; keep that list in step with the UI. Tom chose: Living Room only for now, night mode at 22:00, winter evenings held until 18:00 (`min_sunset_time`). Entities are `switch.adaptive_lighting_living_room` and `switch.adaptive_lighting_living_room_sleep_mode` (the docs' `switch.adaptive_lighting_sleep_mode_<name>` pattern is wrong for this version). Remote: On = clear manual control + `adaptive_lighting.apply` on the 8 bulbs (`expand()` of the group); scene cycle has Auto first. Wall rockers send explicit `light.turn_on/off` because AL only intercepts `light.turn_on`, not `light.toggle` (the floorplan's tap still toggles, so it comes on at the old level and adapts a second later). Possible next steps: other rooms; in summer, night mode at 22:00 is a bigger step down because the evening ramp follows the later sunset.
- Scenes on the remote: Read and Bright both cap at 4000 K on these bulbs, and Night (2000 K) caps at 2200 K, the same colour as Relax, so the four mostly differ in brightness. Not changed; the values match the card's presets.

**Heating dashboard** (URL `dashboard-heating`, from `heating-dashboard.yaml`):
- *Whole house* (2 columns): house dial | History stats card, then Boiler tiles (Hive, Rooms calling, Pause boiler control), then the Dehumidifier heading and `dehumidifier-card` (name "Landing").
- *Rooms*: `heating-rooms-card` with `history: true`. **TODO:** set `outdoor_entity: sensor.driveway_motion_sensor_temperature` (the annex sensor; the old `annex_parking` ID is gone) to enable the heat-loss figures.
- *Rooms* also has an **Annex** section (second `heating-rooms-card` with an explicit `rooms:` list, so the annex stays out of house auto-discovery and heat demand). The Annex Thermostat's area is Annex Office (set by Tom 27 Nov 2026).
- *Annex* (path `annex`, 2 columns, added 27 Nov 2026): `heating-dial-card` room mode on `climate.annex_thermostat` (Sonoff TP-WGZBA wall thermostat with relay to the annex heating; own weekly schedule in `auto`; not part of Hive / house presets / heat_demand) with humidity from `sensor.annex_average_humidity` and control tiles (open window, child lock, frost protection), a Mode tile (off/auto/heat) | `heating-stats-card` room mode with the annex-mounted outdoor sensor, then tiles for Office, Bedroom, thermostat temperature and window-open.
- *Dehumidifier* (path `dehumidifier`, 2 columns): `dehumidifier-card` with `history: false`, `dial_size: 280` | the same card with `show_controls: false` (72 h, ranges 24/72/168 h), then Diagnostics tiles for the four fault binary sensors.

**Property view** (`property`): motion activity cards for
- Front door: `camera.front_door_high_resolution_channel`, `binary_sensor.front_door_motion`, `binary_sensor.front_door_person_detected`
- Car park: `camera.parking_high_resolution_channel`, `binary_sensor.parking_motion`, `_person_detected`, `_vehicle_detected`, plus the floodlight tile
- Back gate: `camera.back_gate_high_resolution_channel`, `binary_sensor.back_gate_person_detected`

**Load balancer dashboard** (URL `dashboard-pis`, from `pi-dashboard.yaml`, created 30 Dec 2026): `pi-load-balancer-card` | 72 h availability history, SD card tiles | `mail-server-card` | mail tiles | `pi-topology-card` across the full width.

---

## 6. Decisions and why

- **HA is the single scheduler.** Hive and HA schedules together made rooms fight each other.
- **Hive gets 25 °C / 12 °C, not on/off.** 25 always fires the boiler wherever the Hive thermostat sits (it is in the Library); 12 keeps frost protection if HA fails.
- **Demand uses `hvac_action` OR "below target − 0.3".** It still works if BT's action attribute lags.
- **House presets set temperatures directly** rather than BT presets, which are per room and inconsistent. Room-level BT presets stay available on the Rooms view.
- **Manual is a real preset with its own temperature,** so Boost can restore it and −/+ is just "set Manual".
- **No `initial:` on helpers,** because it would reset them every restart; the seed automation handles first install instead.
- **Debounced −/+** (1 s dial, 0.7 s tiles) so rapid taps send one change.
- **Dew point from the inside temperature** on the overview, and the room's own temperature in room panels.
- **Two outdoor sensors, compared rather than averaged.** The house sensor (Nexus-TH) and annex sensor (parking) read differently because of where they're mounted (wall warmth, sun, shelter), so the outdoor sensors card shows both and their bias against Google rather than merging them. The weather card keeps Google as the hero by default so feels-like, high/low and the graph stay consistent.
- **Pi load balancer: each Pi is asked about itself**, so its sensors go unavailable with it and `binary_sensor.<pi>_online` is just "has a temperature". Shared values (sites, database, alerts) come from Trixy, or from Ziggy while `sensor.trixy_temperature` is unavailable. Sites travel as one string (`herkules:1 …`) because REST sensors can't build list attributes.
- **Mail numbers: 0 and "no answer" are kept apart.** Stalwart's counters do not exist until something happens, so the query adds a 0 while the server answers (`z`), and the sensors go unavailable when it does not. Stalwart does not publish its queue length, hence `sensor.pi_mail_retries`.

## 7. Gotchas already hit

- Card editor YAML must not start with `- ` (that is section list syntax). Error: `can't access property "startsWith"`.
- "Entity not found" on helpers means the package was not loaded: wrong folder, duplicate `homeassistant:` key, or no full restart.
- Dashboard URLs need a hyphen (`dashboard-heating`).
- New helpers need a full restart the first time, not just a YAML reload.
- The Nexus-TH reported **Battery Low = Low** on the day it was added (9 Nov 2026). Either the batteries really are low, or the bridge maps rtl_433's `battery_ok` (1 = OK) straight to a `battery` binary sensor and inverts it. Check the raw `battery_ok` in the rtl-haos/rtl_433 output before buying batteries; if it is inverted, set `battery: false` on the card until the bridge is fixed.
- Cheap 433 MHz sensors like the Nexus often pick a new random ID when the batteries are changed. If rtl-haos keys the device on that ID, a battery swap creates a new device with new entity IDs, and the cards show "Not found" until the YAML is updated.
- **ha-floorplan** (1.1.5): `style_set` only adds properties (an empty style removes nothing, so an "on → off → on" light stays grey); `class_set` replaces the whole class list and drops the SVG's own classes; a rule's tap handler goes on the element *and every child* (two rules on nested elements both fire); `more-info` ignores `entity_id` and always opens the rule's entity; templates run in sval at ES2019 (no `?.` / `??`). Hence: `dataset_set` + CSS in `house.css`, zone rules on the dashed rect not the `<g>`.
- The floorplan dashboard can be checked headless: Chrome `--headless=new` over CDP with `localStorage.hassTokens` set to the long-lived token, then read `data-*` attributes through the shadow roots and screenshot.

## 8. Testing approach

Cards are tested outside HA with a plain HTML page, stub `ha-card`/`ha-icon` elements and a mock `hass` object (`states`, `entities`, `locale`, `callWS` returning compressed history `{s, a, lu}`, `callService` logging), rendered with Playwright at desktop and phone widths. Run `node --check` on every JS change and validate YAML with `yaml.safe_load` (no custom tags in these files).

## 9. Open items / ideas

- Set `outdoor_entity` on the Rooms view (see section 5). The house-mounted Nexus-TH may be the better choice for heat-loss figures now that it exists.
- Check whether the front door doorbell is `event.front_door_doorbell` and add it to the front door card.
- Offered but not built: evening bin reminder notification listing the bins due tomorrow.
- Possible: per-room schedules (weekday/weekend) driving the house preset; presence-based Away.
