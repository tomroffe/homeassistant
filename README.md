# Home Assistant dashboards and heating control

Custom Lovelace cards, dashboard YAML and packages for this house: Hive heating with
Better Thermostat radiator valves, appliances, bins, cameras, weather, air quality,
travel times and energy.

All the cards share one look: dark rounded panels, coloured icon discs, tabular
numbers, and graphs you can hover over or drag across. They adapt to the card width,
so they work on the phone app as well as on desktop.

`MEMORY.md` has the full background: how the heating logic works, design decisions,
and problems already solved. Read it before changing anything substantial.

## Contents

- [Repo layout](#repo-layout)
- [Requirements](#requirements)
- [Installing a card](#installing-a-card)
- [Installing a package](#installing-a-package)
- [Cards](#cards)
- [Dashboards](#dashboards)
- [Packages and automations](#packages-and-automations)
- [Updating](#updating)
- [Troubleshooting](#troubleshooting)

## Repo layout

The folders mirror where each file goes in Home Assistant.

```text
cards/        custom card JavaScript      → /config/www/
floorplan/    floorplan SVG and CSS       → /config/www/floorplan/
dashboards/   dashboard and card YAML     → pasted into the dashboard editors
packages/     YAML packages               → /config/packages/
MEMORY.md     background, decisions and gotchas
```

| Card | File | Resource URL | Dashboard YAML | Needs |
|---|---|---|---|---|
| Appliance dial | `cards/appliance-dial-card.js` | `/local/appliance-dial-card.js?v=7` | (Appliances view) | Washing machine / dryer integration (LocalThings) |
| Heating dial, rooms and stats | `cards/heating-dial-card.js` | `/local/heating-dial-card.js?v=10` | `dashboards/heating-dashboard.yaml` | `packages/hive_call_for_heat.yaml`, Better Thermostat, Hive |
| Waste collection | `cards/waste-collection-card.js` | `/local/waste-collection-card.js?v=3` | `dashboards/waste-section.yaml` | Waste Collection Schedule |
| Motion activity | `cards/motion-activity-card.js` | `/local/motion-activity-card.js?v=3` | `dashboards/camera-cards.yaml` | UniFi Protect |
| Climate overview | `cards/climate-overview-card.js` | `/local/climate-overview-card.js?v=1` | (House view) | Temperature, humidity and lux sensors |
| Weather forecast | `cards/weather-forecast-card.js` | `/local/weather-forecast-card.js?v=2` | `dashboards/outdoor-cards.yaml` | Google Weather |
| Outdoor sensors | `cards/outdoor-sensors-card.js` | `/local/outdoor-sensors-card.js?v=1` | `dashboards/outdoor-cards.yaml` | Outdoor temperature sensors (house Nexus-TH, annex parking sensor) |
| Air quality | `cards/air-quality-card.js` | `/local/air-quality-card.js?v=1` | `dashboards/outdoor-cards.yaml` | Google Air Quality |
| Travel time | `cards/travel-time-card.js` | `/local/travel-time-card.js?v=1` | `dashboards/outdoor-cards.yaml` | Google Maps Travel Time, `packages/travel_time_refresh.yaml` |
| Energy usage | `cards/energy-usage-card.js` | `/local/energy-usage-card.js?v=1` | `dashboards/energy-card.yaml` | Energy sensors with long-term statistics |
| Dehumidifier | `cards/dehumidifier-card.js` | `/local/dehumidifier-card.js?v=2` | `dashboards/dehumidifier-card.yaml` | A `humidifier.*` entity (Tuya Arete Two here) |
| Lighting | `cards/lighting-card.js` | `/local/lighting-card.js?v=5` | `dashboards/lighting-dashboard.yaml` | Lights assigned to areas (and areas to floors) |
| Fuel prices | `cards/fuel-prices-card.js` | `/local/fuel-prices-card.js?v=1` | `dashboards/fuel-dashboard.yaml` | Fuel Prices (HACS, `fuel_prices`) |
| Pi load balancer | `cards/pi-load-balancer-card.js` | `/local/pi-load-balancer-card.js?v=1` | `dashboards/pi-dashboard.yaml` | `packages/pi_load_balancer.yaml` |
| Pi topology | `cards/pi-topology-card.js` | `/local/pi-topology-card.js?v=1` | `dashboards/pi-dashboard.yaml` | `packages/pi_load_balancer.yaml` (v2) |
| Mail server | `cards/mail-server-card.js` | `/local/mail-server-card.js?v=1` | `dashboards/pi-dashboard.yaml` | `packages/pi_load_balancer.yaml` (v3) |

| Package | File | What it does |
|---|---|---|
| Hive call for heat | `packages/hive_call_for_heat.yaml` | Fires the boiler when any room needs heat; whole-house presets and Boost |
| Travel time refresh | `packages/travel_time_refresh.yaml` | Refreshes the travel sensors every 15 min, 06:00–20:00, to stay in Google's free tier |
| Annex climate | `packages/annex_climate.yaml` | Annex average temperature and humidity (office + bedroom sensors) for the Annex climate overview card |
| Driveway floodlight | `packages/driveway_floodlight.yaml` | Driveway floodlight on with motion after dark, off a few minutes after motion clears (Zigbee2MQTT) |
| Christmas lights | `packages/christmas_lights.yaml` | `switch.christmas_lights`: one switch for the Annex, Kitchen and Library smart plugs with Christmas lights in |
| Standing lamp | `packages/standing_lamp.yaml` | `light.standing_lamp`: the three Hue bulbs of the standing lamp at the rear of the Living Room, as one light |
| Living Room downlights | `packages/living_room_downlights.yaml` | `light.living_room_front_downlights` (Front + TV), `light.living_room_rear_downlights` (Rear), and `light.living_room_downlights` for both. Bulbs are `light.living_room_<half>_<spot>_downlight` |
| Living Room switch | `packages/living_room_switch.yaml` | IKEA Remote Control N2: On = all downlights on at the time-of-day level, Off = everything off (downlights, standing lamp, lamp on the smart plug), both instant; Left/Right cycle Auto, Relax, Read, Bright, Night; hold On/Off to dim, Left/Right for warmer/cooler |
| Living Room adaptive lighting | `packages/living_room_adaptive_lighting.yaml` | Time-of-day brightness and warmth for the Living Room (Adaptive Lighting integration, set up in the UI; the file lists its settings): 100 % / 4000 K by day, warmer from 16:00 and dimmer from 17:00 in winter, night mode 5 % / 2200 K from 22:00 to 06:00 |
| Living Room wall switch | `packages/living_room_wall_switch.yaml` | Two-gang Sonoff MINI-ZB2GS in detach relay mode: every flip of rocker 1 toggles Front, rocker 2 toggles Rear |
| Annex garden light switch | `packages/annex_garden_light_switch.yaml` | The Annex garden wall switch (Sonoff ZBMINIR2 in detach relay mode) toggles the Hue bulb `light.annex_garden_light` |
| Pi load balancer | `packages/pi_load_balancer.yaml` | Sensors and phone alerts for the two Raspberry Pis that serve the roffe.uk sites and mail |

## Requirements

- Home Assistant with the **recorder** running (the default). Every graph reads
  history or long-term statistics from it.
- Integrations, depending on the cards you use:
  - **Hive** (core) and **Better Thermostat** (HACS) for heating
  - **Waste Collection Schedule** (HACS) for bins
  - **UniFi Protect** (core) for cameras and detections
  - **Google Weather**, **Google Air Quality** and **Google Maps Travel Time** (core)
    for the outdoor cards
  - **MQTT** with the **rtl-haos** bridge for the Nexus-TH 433 MHz sensor on the house
  - **Fuel Prices** (HACS) for the fuel card: one sensor per station, prices from the
    UK Fuel Finder scheme
- A way to copy files into `/config`: the **File editor** or **Samba share** add-on,
  or SSH. In File editor, `/config` is shown as `/homeassistant`.

## Installing a card

Do this once per card file.

1. Copy the file from `cards/` to `/config/www/`. Create the `www` folder if it doesn't
   exist, then restart Home Assistant once so it starts serving `/local/`.
2. Go to **Settings → Dashboards → ⋮ (top right) → Resources → Add resource**.
3. Enter the URL from the table above, e.g. `/local/weather-forecast-card.js?v=1`,
   choose **JavaScript module**, and save.
4. Refresh the browser (on the phone app: **Settings → Companion app → Debugging →
   Reset frontend cache**, then close and reopen the app).
5. Add the card. Edit a dashboard → **Add card** → **Manual**, and paste the YAML from
   the card's section below or from the matching file in `dashboards/`.

Always use the relative `/local/...` URL. An absolute one such as
`http://homeassistant.local:8123/local/...` only works on your home network, so the
card shows "Configuration error" on the phone when you're away.

## Installing a package

1. Make sure `configuration.yaml` has this, once, under a single `homeassistant:` key:

   ```yaml
   homeassistant:
     packages: !include_dir_named packages
   ```

2. Copy the file from `packages/` to `/config/packages/`.
3. **Developer tools → YAML → Check configuration**, then restart Home Assistant.
   New helpers (`input_*`, `timer`) need a full restart the first time, not just a
   YAML reload.

## Cards

### Appliance dial (`custom:appliance-dial-card`)

A thermostat-style dial for the washing machine and tumble dryer: cycle progress on
the arc, phase and time left in the middle, and start / pause / stop buttons.
Optional control tiles and an energy graph. Every other card copies its look.

The buttons press `start_entity` / `stop_entity` / `pause_entity` (button
entities, as LocalThings has). Without those they pick the matching option on
`state_entity` when that is a select (the older SmartThings style).

```yaml
type: custom:appliance-dial-card
name: Washing Machine
state_entity: sensor.kitchen_samsung_washer_da_wm_tp2_20_common_machine_state            # required: idle / active / pause
job_entity: sensor.kitchen_samsung_washer_da_wm_tp2_20_common_progress                   # phase shown while running
completion_entity: sensor.kitchen_samsung_washer_da_wm_tp2_20_common_estimated_finish    # timestamp
progress_entity: sensor.kitchen_samsung_washer_da_wm_tp2_20_common_progress_percent      # % for the arc
start_entity: button.kitchen_samsung_washer_da_wm_tp2_20_common_start
stop_entity: button.kitchen_samsung_washer_da_wm_tp2_20_common_stop
pause_entity: button.kitchen_samsung_washer_da_wm_tp2_20_common_pause
remote_entity: binary_sensor.kitchen_samsung_washer_da_wm_tp2_20_common_smart_control    # Start disabled while off
select_entity: select.kitchen_samsung_washer_da_wm_tp2_20_common_cycle                   # bottom pill: the programme
# controls:                                        # optional tiles: switches, selects, numbers, sensors
#   - switch.kitchen_samsung_washer_da_wm_tp2_20_common_bubble_soak
# graph:                                           # optional energy chart
#   entity: sensor.kitchen_samsung_washer_da_wm_tp2_20_common_energy
#   period: day                                    # hour, day, week or month
```

The LocalThings cycle select stores a hex course code (`1c`); the frontend shows
its name ("Eco 40-60") from the integration's per-board course table, and the
card displays it the same way.

### Heating (`custom:heating-dial-card`, `custom:heating-rooms-card`, `custom:heating-stats-card`)

Three cards in one file. They need `packages/hive_call_for_heat.yaml`.

- **heating-dial-card**, whole-house mode (no `entity`): one dial sets every Better
  Thermostat room. Coloured preset tiles (Comfort, Eco, Sleep, Away, Boost, Off),
  each with its own −/+. Boost also has −/+ for its length. Below them are the boiler
  status and the room list.
- **heating-dial-card**, room mode (`entity: climate.<room>`): that room's dial,
  temperature, humidity, power and preset picker.
- **heating-rooms-card**: a dial for every Better Thermostat room. With `history: true`,
  each dial gets a history panel beside it.
- **heating-stats-card**: house or room history with boiler-on or valve-open periods
  shaded, cycle stats, warm-up and cool-down rates, and heat-loss coefficient (needs
  `outdoor_entity`).

```yaml
type: custom:heating-dial-card
show_name: false
boiler_entity: climate.turnuptheheat
# preset_colors: { eco: "#43a047" }   # optional, override a preset colour
```

The full dashboard (Whole house, Rooms and Dehumidifier views) is in
`dashboards/heating-dashboard.yaml`.

### Waste collection (`custom:waste-collection-card`)

The next collection day with every bin going out, a countdown and a "Put out tonight"
pill. Below that, each other bin with its next date. It finds Waste Collection
Schedule sensors by itself, or reads a calendar.

```yaml
type: custom:waste-collection-card
entities:
  - entity: sensor.waste_collection_schedule_food_waste
    name: Food Waste
  - entity: sensor.waste_collection_schedule_non_recyclable_rubbish
    name: Non-recyclable rubbish
    color: "#9aa0a6"
# calendar: calendar.waste_collection_schedule   # alternative to entities
# reminder_text: Put out tonight
```

The full section is in `dashboards/waste-section.yaml`.

### Motion activity (`custom:motion-activity-card`)

UniFi Protect detections as activity rather than a thin timeline. It shows a camera
snapshot (tap for live), what is being detected now, counts per type, an hourly chart
or heat strip, and recent detections.

```yaml
type: custom:motion-activity-card
title: Front door
camera_entity: camera.front_door_high_resolution_channel
url: https://cloud-key.mothership.sm4rt.io/protect/
hours: 24
entities:
  - binary_sensor.front_door_motion
  - binary_sensor.front_door_person_detected
```

`lights:` adds the lights (or switches) the detections turn on. Each gets its own
row under the detections, a count of times it came on, and chips in the recent list,
so you can see which detections lit it. Lights never count as a detection: the status
line just adds "Floodlight on". The car park and back gate cards in
`dashboards/main-dashboard.yaml` use it:

```yaml
lights:
  - entity: light.driveway_floodlight
    name: Floodlight
```

The front door and car park cards are in `dashboards/camera-cards.yaml`.

### Climate overview (`custom:climate-overview-card`)

Inside and outside temperature, humidity and light in one card. Each tile shows a
1-hour trend, low and high, comfort level and dew point, or sunrise and sunset. One
graph combines them all.

```yaml
type: custom:climate-overview-card
inside: sensor.house_average_temperature
outside: sensor.driveway_motion_sensor_temperature
humidity: sensor.house_average_humidity
light: sensor.driveway_motion_sensor_illuminance
```

### Weather forecast (`custom:weather-forecast-card`)

Current conditions with a plain-English outlook ("Rain likely from 15:00", frost risk)
and six stats: wind, rain, UV, humidity, pressure trend and visibility. The hourly
graph shows temperature coloured by warmth, feels-like, rain-chance bars, and icons
and wind arrows. The daily view shows range bars. It reads `sensor.<prefix>_*`
sensors when they exist, otherwise the weather entity's own attributes.

With `local`, an **On site** row under the hero shows your own outdoor sensors
(temperature and humidity) next to Google's figures. Tap one for its history.
`hero: local` puts the first local sensor's temperature in the hero instead, with
Google's figure as "Forecast" beside it. "Feels like" is still Google's.

```yaml
type: custom:weather-forecast-card
entity: weather.bergholt_road
# prefix: sensor.bergholt_road   # default: sensor.<weather object id>
# hours: 24
# view: hourly                   # or daily
# local:                         # your own outdoor sensors
#   - name: House
#     temperature: sensor.nexus_th_4_temperature
#   - name: Annex
#     temperature: sensor.driveway_motion_sensor_temperature
# hero: local
```

### Outdoor sensors (`custom:outdoor-sensors-card`)

The house and annex outdoor sensors side by side. Each tile shows the temperature
with its 1-hour trend, humidity and dew point, and today's low and high. It also
warns about freezing, ground frost (3° or below) and condensation (within 1° of the
dew point). A red flag shows a low battery, and an amber one shows how long since
the last reading (after `stale_minutes`, default 60). Notes underneath say how
the two sensors compare, how they compare with Google, and how long it was below
0° in the range. The graph shows each sensor's temperature (solid) and humidity
(dashed), with Google's reading dotted. Below it are the average difference, the
lowest and highest readings, and how far the first sensor reads from Google on
average.

```yaml
type: custom:outdoor-sensors-card
sensors:
  - name: House
    temperature: sensor.nexus_th_4_temperature
  - name: Annex
    icon: mdi:garage-variant
    temperature: sensor.driveway_motion_sensor_temperature
reference: sensor.bergholt_road_temperature   # optional
reference_name: Google
# ranges: [24, 72, 168]
# stale_minutes: 60
```

Only `temperature` is needed per sensor. Humidity, dew point and battery come from
the same device. To override one, set it to an entity (`humidity:`,
`dew_point:`, `battery:`); to hide it, set it to `false`.

### Air quality (`custom:air-quality-card`)

A UK DAQI gauge (1–10) with health advice, Universal AQI and the main pollutant.
Pollutant tiles each show a value, its DAQI band and a sparkline. The history graph
shows DAQI columns and a UAQI line; dragging across it rewinds the tiles to that
time. The bands use the current reading rather than the official running averages,
so treat them as a guide.

```yaml
type: custom:air-quality-card
prefix: sensor.bergholt_road
# ranges: [24, 72, 168]
```

### Travel time (`custom:travel-time-card`)

A tile per route with time now, the difference from usual for this time of day,
arrival time and distance. The Today graph compares today against the usual range
from the last 14 days of the same kind (weekday or weekend) and suggests the best
time to leave in the next 3 hours. The Week graph shows every route. Install
`packages/travel_time_refresh.yaml` too (see below).

```yaml
type: custom:travel-time-card
entities:
  - entity: sensor.google_travel_time
    name: Work
  - entity: sensor.work_besafety
    name: BeSafety
days: 14
```

Usual times need a couple of days of history before they appear.

### Energy usage (`custom:energy-usage-card`)

Energy and cost per period with the change against the previous period, and a share
per appliance. Each appliance tile shows its runs and energy per run, last run, and a
"running now" badge when a power sensor is found. The stacked bar graph covers 24 h,
7 d, 30 d or 12 months. "When they run" shows usage by hour of day and by weekday,
with the off-peak share. The sensors need state class `total` or `total_increasing`,
as the energy dashboard does.

```yaml
type: custom:energy-usage-card
entities:
  - entity: sensor.kitchen_samsung_washer_da_wm_tp2_20_common_energy
    name: Washing Machine
  - entity: sensor.kitchen_samsung_dryer_da_wm_tp1_21_common_energy
    name: Tumble Dryer
# price: 0.245                    # £/kWh, or a rate sensor
# off_peak: ["00:30", "07:30"]
# range: 30d                      # 24h, 7d, 30d or 12m
```

### Dehumidifier (`custom:dehumidifier-card`)

A dial like the heating one: the big number is the target humidity, the dot is the
room's humidity now, and the arc fills from the target to the top of the range.
−/+ change the target (taps are grouped, so several quick taps send one change),
and the middle button turns it on or off. Red banners appear for a full tank or a
fault, and an amber one while it defrosts. Tiles show the water tank, the timer
(with an estimated end time) and the child lock. The graph shows humidity, target
and running periods, with red marks when the tank was full. Below it are running
time, humidity range, time on target and how often the tank filled.

```yaml
type: custom:dehumidifier-card
entity: humidifier.landing_arete_r_two_12l_dehumidifier_air_purifier
name: Landing dehumidifier
# step: 5                 # this model only takes multiples of 5
# temperature_entity: sensor.landing_temperature   # adds the dew point
# history: false          # dial and tiles only
# show_controls: false    # graph and stats only
```

The heating dashboard has a **Dehumidifier** view that uses both: the dial and tiles
on the left, a 3-day history and the fault sensors on the right.

The other entities (humidity sensor, timer, child lock, tank and fault sensors) are
found from the same device. The Tuya timer doesn't report the time left, so the end
time is worked out from when the timer was set and is wrong after a Home Assistant
restart.

### Lighting (`custom:lighting-card`)

Every light in the house, grouped by floor and room. A strip at the top shows how
many lights are on, how many are unavailable, and an **All off** button. Each floor
has its own **Off** button, and the Outside section shows the next sunset or sunrise.

Each room panel has:

- **A header tile for the room.** It controls the room's Hue room or HA light group
  if there is one (when there are several, the one that contains the others, e.g.
  all downlights over Front / Rear), otherwise all of the room's lights. It shows
  "2 of 3 on" and the brightness, and reads as on while anything in the room is.
  Turning it **off** turns off everything in the room, lamps and plugs included;
  turning it on turns on the group.
- **Preset chips**: Relax, Read, Bright and Night. They change the lights that are
  on, or the whole room if none are, and never switch plugs. Presets set each bulb's
  white to the nearest temperature it supports. The chip lights up when the lights
  that are on match it. Rooms whose bulbs are in an Adaptive Lighting switch also
  get **Auto**: lit while the time of day is in charge, and tapping it hands the
  lights back to it (the switch needs `include_config_in_attributes: true`;
  `adaptive: false` hides the chip). Rooms with Hue scenes get a **Scenes · N** chip that opens
  the sheet with them.
- **A tile per light or group**, tinted with the bulb's real colour and filled to its
  brightness. Groups come first.
- **Today's on-time**: a labelled strip showing when any light in the room was on,
  and the total.

On a tile or the room header:

- **Tap the icon** to toggle.
- **Drag sideways** to dim. Vertical swipes still scroll the page.
- **Tap anywhere else** to open the control sheet. It shows brightness, white
  temperature across that bulb's own Kelvin range, a colour wheel and swatches,
  effects and today's on-time, with only the controls the bulb supports. A room's
  sheet also lists its lights, and a group's sheet lists its own bulbs (even ones
  hidden from the grid with `hide`).

Counts are of bulbs and plugs, so a group shown next to its own bulbs, or a plug
that is also in a group of plugs, counts once.

Unavailable lights are dimmed with an orange dot and sorted last. Tapping one opens
Home Assistant's more-info dialog.

Nothing has to be configured. Lights come from the area registry and rooms from the
floor registry, both in registry order. Areas with no floor go under **Outside**.

```yaml
type: custom:lighting-card
# outside_areas: [front_garden, front_door, alleyway, garden, driveway]
# areas: [library]                 # one room (no summary or floor header)
# floors: [ground_floor, outside]  # some floors; also accepts outside and other
# include: [switch.reading_lamp_plug]
# exclude: [light.hue_smart_plug_1, scene.living_room_*]   # * matches anything
# entities:                        # per light: name, icon, area, hide
#   switch.reading_lamp_plug: { area: library, icon: mdi:floor-lamp }
# presets: false                   # or a list of { name, icon, brightness, kelvin | hs_color }
# scenes: false
# history_hours: 24                # rolling window instead of "since midnight"
# history: false
```

Groups are worked out like this:

- A Hue room or zone (`is_hue_group`), or an HA light group (`entity_id` list),
  inside an area becomes that room's header.
- A group with no area takes the area of its members.
- A group that spans one floor, or is named after a floor (e.g. "Annex"), puts a
  tune button on that floor's header.
- Any other group is shown as an ordinary tile under **Other**.

### Fuel prices (`custom:fuel-prices-card`)

Local petrol and diesel prices from the Fuel Prices integration. It finds every
station sensor by itself (state = station name, prices in `available_fuels`).

- **Fuel picker**, distance filter (`radii`, plus All) and **Open now**. The choices
  are remembered on each device.
- **Four tiles**: Cheapest, Closest, **Best value** and Average. Best value is the
  fill-up plus the fuel burnt driving there and back, compared with filling at the
  closest station. The Average tile shows the range, the spread per tank, and how
  supermarkets compare.
- **Price against distance**: every station as a dot. The dashed green line is
  break-even with the closest station; anything below it saves money even after
  the drive.
- **Price trend**: cheapest, average, closest and the open station over the last
  `history_days`, from the recorder. It fills in as prices change.
- **Station list**, sorted by price, distance or value. Each row shows open or
  closed now, the gap to the cheapest, and the last price change. Tap a row for
  every fuel it sells with its rank and age, the cost breakdown, this week's
  opening hours, amenities, phone and directions.
- Prices older than `stale_days` are faded, flagged and left out of the tiles.

```yaml
type: custom:fuel-prices-card
fuel: E10                 # E10, E5, B7, SDV (premium diesel), HVO
home: zone.home
radii: [3, 10]
tank: 50                  # litres
mpg: 45                   # or l_per_100km: 6.3
road_factor: 1.3          # road distance ÷ straight-line distance
stale_days: 7
history_days: 10
# fuels: [E10, B7]        # limit and order the fuel picker
# entities: [...]         # instead of finding every station
# exclude: [sensor.x]
# unit: km                # default mi in the UK
# title: false            # hide the title
```

### Pi load balancer (`custom:pi-load-balancer-card`)

The two Raspberry Pis (Trixy and Ziggy) that serve the roffe.uk sites. A status line
in plain English, a red banner per alert, a tile per Pi (temperature, CPU, memory,
requests, fan, and whether it is taking traffic), a chip per site, then the database
copy, last backup and certificate. The graph has a line per Pi for temperature,
requests, CPU or memory.

```yaml
type: custom:pi-load-balancer-card
url: http://192.168.254.11:8428/vmui/#/dashboards   # optional link to all the graphs
# title: Load balancer     # false hides it
# hours: 24
# ranges: [6, 24, 72]
```

It needs `packages/pi_load_balancer.yaml`. The sensors work in any other card too, e.g.
`sensor.trixy_temperature`, `binary_sensor.ziggy_online`, `sensor.pi_sites_online`.

### Pi topology (`custom:pi-topology-card`)

A live diagram of the path to the roffe.uk sites: visitors, Cloudflare, pfSense, then
IPVS, HAProxy, the sites and PostgreSQL on each Pi. Moving lines carry traffic now,
plain lines are ready, dashed red lines are broken. Tap a box for its history.

| Layer | Data | Health checks |
|---|---|---|
| pfSense | How many Pis share the service address | BGP session to each Pi |
| Each Pi | Temperature, CPU, memory, disk, fan | |
| IPVS | New connections a minute | keepalived, fit to announce (`anycast-lb-health`), FRR, connection sync |
| HAProxy | Requests a minute | Service, `/healthz` as keepalived sees it, certificate (14 days or more) |
| Sites | Requests and server errors in 24 h, per site | HAProxy's HTTP checks, containers (every container on the Pi) |
| PostgreSQL | Main or copy | Answers, replication, last backup (36 h or less) |

Cloudflare is drawn but not checked. The layout is fixed: a new Pi or layer needs a change
to the card or its config. A new site appears by itself.

```yaml
type: custom:pi-topology-card
# title: How traffic flows     # false hides it
# service: 192.168.254.193
# firewall: { name: pfSense, address: 192.168.254.1 }
# database_sites: [herkules, mini-coaching]   # sites that use PostgreSQL
```

### Mail server (`custom:mail-server-card`)

The roffe.uk mail server, which runs on one of the Pis. A status line in plain English, a
chip per service, messages received and sent, failed deliveries that are being retried,
spam put in Junk or refused, and failed logins. The graph shows messages per hour.
Orange numbers need a look: many retries mean mail cannot get out, many failed logins
mean someone is guessing passwords.

```yaml
type: custom:mail-server-card
url: https://mothership.roffe.uk/account   # optional link to the account page
# title: Mail              # false hides it
# hours: 24
# ranges: [6, 24, 72]
```

"Received" includes Junk. The spam numbers cover mail from outside only.

## Dashboards

| File | How to use it |
|---|---|
| `dashboards/main-dashboard.yaml` | The main dashboard (House, Appliances, Weather, Annex, Property). Open it → ✏️ → ⋮ → **Raw configuration editor** → replace everything with this file. The House view's Weather section has the forecast (with the On site row) and the outdoor sensors card. |
| `dashboards/lighting-dashboard.yaml` | Create a dashboard (e.g. URL `dashboard-lighting`) → ✏️ → ⋮ → **Raw configuration editor** → replace everything with this file. Three panel tabs, each the lighting card filtered: **House** (Ground and First floor, plus lights with no area), **Annex** (the Annex floor, plus the Christmas star plug) and **Outside** (Front door, Front garden, Alleyway, Driveway, Garden). |
| `dashboards/fuel-dashboard.yaml` | Create a dashboard (title Fuel, icon `mdi:gas-station`, URL `dashboard-fuel`) → ✏️ → ⋮ → **Raw configuration editor** → replace everything with this file. One panel view with the fuel prices card. |
| `dashboards/floorplan-dashboard.yaml` | Copy `floorplan/house.svg` and `floorplan/house.css` to `/config/www/floorplan/`, then create a dashboard (title Floorplan, icon `mdi:floor-plan`, URL `dashboard-floorplan`) → ✏️ → ⋮ → **Raw configuration editor** → replace everything with this file. Needs **ha-floorplan** (HACS). One panel view with the ground floor plan: tap a downlight, the Front/Rear zone or the wall switch to toggle (hold for more-info); live temperature and humidity; camera cones pulse on motion; the doorbell chime pulses on a ring; the Hive chip is orange while the boiler fires; a room's floor warms while it calls for heat. The rules only set `data-*` attributes; how each state looks is in `house.css`. |
| `dashboards/pi-dashboard.yaml` | Create a dashboard (title Load balancer, icon `mdi:server-network`, URL `dashboard-pis`) → ✏️ → ⋮ → **Raw configuration editor** → replace everything with this file. |
| `dashboards/dehumidifier-card.yaml` | One **Manual** card. The heating dashboard also includes it, under Boiler and in its Dehumidifier view. |
| `dashboards/heating-dashboard.yaml` | Create a dashboard (URL must contain a hyphen, e.g. `dashboard-heating`) → ✏️ → ⋮ → **Raw configuration editor** → replace everything with this file. |
| `dashboards/outdoor-cards.yaml` | Four cards separated by `---` (weather, outdoor sensors, air quality, travel). Paste each one as a **Manual** card. |
| `dashboards/energy-card.yaml` | One **Manual** card. Replaces the statistics graph for the washing machine and dryer. |
| `dashboards/waste-section.yaml` | A section for the House view (Edit section → ⋮ → Edit in YAML). Kept for reference; the House view YAML now includes it. |
| `dashboards/camera-cards.yaml` | Two cards for the Property view. Kept for reference; the Property view YAML now includes them. |

When pasting into the card editor, don't start with `- ` (that is section list
syntax). The editor fails with `can't access property "startsWith"`.

## Packages and automations

### `packages/hive_call_for_heat.yaml` (v2.1)

Better Thermostat controls each radiator valve but never talks to the boiler. This
package fills the gap. When any room needs heat it sets Hive to 25 °C so the boiler
fires; otherwise it sets Hive to 12 °C, which also keeps frost protection if Home
Assistant stops. It also adds the whole-house presets, Boost with its own timer, and
a switch to pause boiler control.

- Turn **off** the schedule in the Hive app. Home Assistant must be the only scheduler.
- The first install sets every room to 21 °C (the Comfort default).
- Install as in [Installing a package](#installing-a-package); a full restart is needed.

### `packages/travel_time_refresh.yaml`

Google Maps Travel Time polls every 10 minutes per sensor, about 4,400 calls a month
each, and the Routes API gives 5,000 free calls a month. This automation updates both
sensors every 15 minutes from 06:00 to 20:00 instead, about 1,700 a month each.

1. Install as in [Installing a package](#installing-a-package).
2. Turn off the built-in polling, or both will run: **Settings → Devices & services →
   Google Maps Travel Time → ⋮ → System options → Enable polling for changes: off**.
3. Optionally set a daily cap of 161 or fewer requests for the Routes API in the
   Google Cloud console.

To change the hours or the interval, edit `minutes: "/15"` and the `after`/`before`
times.

### `packages/driveway_floodlight.yaml` (v1)

Replaces the Hue bridge's motion behaviour now that the driveway devices are on
Zigbee2MQTT. Uses `light.driveway_floodlight`,
`binary_sensor.driveway_motion_sensor_occupancy` and
`sensor.driveway_motion_sensor_illuminance` (confirmed 27 Nov 2026). It replaces the
UI automation "Annex parking floodlight on motion", which drove the same devices
through the Hue bridge; delete that automation after installing.

- Motion while dark (sun below the horizon, or illuminance below the threshold) and
  the light is not on: the light turns on.
- Motion clears: a timer starts, and new motion cancels it. When it ends, the light
  turns off, but only if motion turned it on. A light switched on by hand stays on.
- Helpers: `input_number.driveway_floodlight_minutes` (default 3),
  `input_number.driveway_floodlight_lux` (default 20 lx; Zigbee2MQTT's lux scale differs
  from the Hue bridge's, so check it at dusk),
  `input_number.driveway_floodlight_brightness` (default 100 %) and
  `input_boolean.driveway_floodlight_pause_motion`.
- Install as in [Installing a package](#installing-a-package); a full restart is needed
  the first time.

### `packages/annex_garden_light_switch.yaml` (v1)

The Annex garden wall switch is wired to a Sonoff ZBMINIR2
(`switch.annex_garden_light_switch`, Zigbee2MQTT), whose relay powers the Hue bulb
`light.annex_garden_light`. The ZBMINIR2 is in **Detach relay mode** with External
trigger mode **edge**, so the relay stays on and the bulb keeps its power. Each flip
of the wall switch makes Zigbee2MQTT publish `toggle` on
`zigbee2mqtt/Annex Garden Light Switch/action`, and the package toggles the bulb.

- Zigbee2MQTT 2.x creates no action entity for this, so the package uses an MQTT
  trigger on the friendly-name topic. If you rename the device in Zigbee2MQTT, change
  the topic too.
- If the relay is off, the bulb has no power. A flip then turns the relay back on.
- Install as in [Installing a package](#installing-a-package), then reload Automations
  (no restart needed).

### `packages/pi_load_balancer.yaml` (v3)

Reads the metrics the Pis already keep (VictoriaMetrics, set up by the `household-infra`
repo), with one request a minute to each Pi, one for what they share and one for mail.
The mail numbers are unavailable while the mail server does not answer.

- In pfSense, allow Home Assistant (192.168.252.9) to reach 192.168.254.11 and
  192.168.254.12 on TCP 8428.
- Add `pi_lb_webhook` and `pi_lb_webhook_heartbeat` to `/config/secrets.yaml` first; the
  file's header says what they are. Without them Home Assistant rejects the package.
- Alerts arrive on the phone, and "Resolved" replaces them when they clear. If the Pis
  go silent for 15 minutes, that raises an alert too.
- When Trixy is down, the shared sensors switch to Ziggy within a minute or two.
- Install as in [Installing a package](#installing-a-package); a full restart is needed.

## Updating

1. Edit the file here, raise the version in its header comment, and copy it over the
   old one in `/config/www/` or `/config/packages/`.
2. For a card, change the resource URL's `?v=` number to match (Settings → Dashboards
   → Resources). Without this, browsers and the phone app keep the old cached copy.
3. Update the version in the tables above and in `MEMORY.md`.

## Troubleshooting

| Problem | Fix |
|---|---|
| "Configuration error" / "Custom element doesn't exist" on the phone only | Reset the app's frontend cache (Settings → Companion app → Debugging), and check the resource URL is relative (`/local/...`). |
| Card still looks old after an update | The `?v=` number in the resource URL wasn't changed. |
| "Entity not found" on heating helpers | The package didn't load: wrong folder, a second `homeassistant:` key in `configuration.yaml`, or no full restart. |
| Graph says "Couldn't load history/statistics" | The recorder is off, or (energy card) the sensor has no state class. |
| Travel card shows no usual times | Needs a couple of days of history. With the refresh package, there is no data outside 06:00–22:00. |
