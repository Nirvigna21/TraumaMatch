# TraumaMatch

**Find the right hospital. Not just the nearest.**

TraumaMatch is a mobile-first prototype that helps a road-crash bystander find a hospital that can actually treat the visible injuries — and is listed as PM-RAHAT designated — then alerts the emergency room before the patient arrives.

> **Sample prototype data, not for clinical use.** Hospital names and locations in the pilot file are real, but capability flags, trauma levels, PM-RAHAT designations, routes and alerts in this build are illustrative demo assumptions (not verified for clinical use). In a real emergency, call **108** (ambulance) or **112**.

- Responder flow: [`/`](http://localhost:3000/) — injuries → location → explainable recommendation, map and one-tap ER alert.
- ER dashboard: [`/er`](http://localhost:3000/er) — incoming patients with live countdowns, status updates and linked transfer alerts.
- Simulation: [`/simulate`](http://localhost:3000/simulate) — 200 simulated crash points comparing nearest-hospital routing with TraumaMatch.

Built with Next.js 16 (App Router), TypeScript, Tailwind CSS v4, Base UI, framer-motion, react-leaflet (OpenStreetMap tiles) and lucide-react. No paid APIs or API keys.

---

## Theme

**Road safety and emergency trauma access.** Road crashes are time-critical: for severe injuries, the sooner a patient reaches a hospital that can provide definitive trauma care, the better the chance of survival and recovery. TraumaMatch focuses on the first decision after a crash — *which hospital should this patient go to?* — and on closing the loop with the receiving emergency room.

## Problem definition

In an emergency, bystanders, families and even ambulance crews often default to the **nearest hospital**. But the nearest facility may not be able to treat the injuries:

- it may lack a CT scanner, ICU or blood bank, or a trauma centre of the required level;
- it may not be **PM-RAHAT designated**, so cashless treatment under the scheme is not assured;
- the patient may be stabilised there and then transferred again, adding a second journey and delay.

Two information gaps make this worse:

1. **On scene**, nobody can reliably compare nearby hospitals by capability, designation and drive time under pressure.
2. **At the hospital**, the receiving ER often learns about the patient only when they arrive, and a transfer hospital has no advance warning.

Most maps answer "what is closest?" or "what is fastest?". TraumaMatch answers "which hospital can treat these injuries, is listed as designated for cashless care, and is reachable within a sensible detour — or should we stabilise first and transfer?".

## Road users and place

**Road users at the centre**

- **Bystanders and Good Samaritans** — first people on scene, often on foot or two-wheelers, using a phone in a hurry.
- **Crash victims** — vulnerable road users (two-wheeler riders, pedestrians, cyclists) and car occupants with visible injuries such as head injury, heavy bleeding, unconsciousness, fracture or chest injury.
- **Family members** travelling with the patient.
- **Ambulance and ER staff** — 108 responders who can use the same recommendation, and ER teams who receive the pre-arrival alert.

**Place**

- Pilot area: **Hyderabad pilot area** (Gachibowli–HITEC City), bounding box 17.40–17.50° N, 78.33–78.42° E (centre 17.4400, 78.3650).
- Scripted demo crash: **Gachibowli demo point** (17.4380, 78.3660).
- Hospital list: **10 Hyderabad hospitals** with real names and locations, but prototype capability/designation flags:
  - **KIMS Hospitals, Gachibowli** — CT, ICU, blood bank flagged; trauma level 1; PM-RAHAT flagged; designation unverified.
  - **Medicover Hospitals, HITEC City** — CT, ICU, blood bank flagged; trauma level 1; PM-RAHAT flagged; designation unverified.
  - **STAR Hospitals, Nanakramguda** — CT, ICU, blood bank flagged; trauma level 1; PM-RAHAT flagged; designation unverified.
  - **CARE Hospitals, HITEC City** — CT and blood bank flagged, ICU not confirmed; trauma level 2; PM-RAHAT flagged; designation unverified.
  - **AIG Hospitals, Gachibowli** — CT flagged, ICU and blood bank not confirmed; trauma level 2; not PM-RAHAT flagged; designation unverified.
  - **Omega Multi-speciality Hospital, Gachibowli** — no capability flags confirmed; trauma level 3; not PM-RAHAT flagged; designation unverified.
  - **Sravani Hospitals, Madhapur** — no capability flags confirmed; trauma level 3; not PM-RAHAT flagged; designation unverified.
  - **Sree Manju Hospitals, Kondapur** — no capability flags confirmed; trauma level 3; not PM-RAHAT flagged; designation unverified.
  - **My Doctor Hospital, Kondapur** — no capability flags confirmed; trauma level 3; not PM-RAHAT flagged; designation unverified.
  - **Care Nest Multi Speciality Hospital, Gachibowli** — no capability flags confirmed; trauma level 3; not PM-RAHAT flagged; designation unverified.

For the demo injuries (head injury + heavy bleeding → CT + ICU + blood bank + trauma level 1 or 2), the three capable and PM-RAHAT-flagged hospitals are KIMS, Medicover and STAR. CARE lacks a confirmed ICU; AIG lacks a confirmed ICU and blood bank. The nearest hospital to the demo point is Omega Multi-speciality Hospital.

The area, demo location and hospital list are all configuration in [`data/hospitals.json`](data/hospitals.json), so the pilot city can be swapped without changing application code (see [Swap the pilot city](#swap-the-pilot-city)).

## Data note

- **Real names, prototype flags.** Hospital names and coordinates are real listings in the Gachibowli/HITEC City/Kondapur/Madhapur area. All capability flags (`has_ct`, `has_icu`, `has_blood_bank`), trauma levels and `pm_rahat_designated` values are prototype demo assumptions and are not confirmed against a live source.
- **Unknown means unavailable.** Capabilities that were not confirmed from a public source are set to `false` and treated as unavailable by the matching engine. This can understate a hospital's real services; a `false` flag means "not confirmed", not "proven absent". Each hospital entry carries a short `capabilities_note` describing what was flagged and what was treated as unavailable.
- **Trauma levels follow a stated rule**, not an official accreditation: level 1 = CT + ICU + blood bank all flagged true; level 2 = at least one of CT, ICU or blood bank flagged true; level 3 = none flagged true (treated as unavailable).
- **PM-RAHAT designations are demo assumptions.** Every pilot entry has `designation_verified: false` and the UI shows a **designation unverified** label on hospital cards. The field is optional in a dataset and defaults to `false` if omitted. Set it to `true` only after checking the entry against an official PM-RAHAT/MoRTH/NHA source.
- **Dataset status.** `meta.data_status` remains `"SAMPLE"` while any flag is unverified. Switching to `"VERIFIED"` should only happen when every hospital entry has been checked and individually marked `designation_verified: true`.

## Proposed solution

TraumaMatch is three connected surfaces sharing one decision engine.

### 1. Responder flow (`/`)

A three-step, mobile-first flow with 56 px touch targets, skeletons, error states and reduced-motion support:

1. **Injuries** — tap the visible injuries (up to 3). Each injury maps to required hospital capabilities (for example, head injury → CT scanner + ICU + trauma level 1 or 2).
2. **Location** — use device GPS, or the scripted demo location when GPS is unavailable or outside the pilot area.
3. **Result** — an explainable recommendation with a route map, the nearest-hospital comparison and an alert dispatch button.

**Decision rule**

1. Filter hospitals to those that can treat every selected injury **and** are PM-RAHAT flagged, and rank them by estimated drive time.
2. Compare the fastest qualifying hospital with the nearest hospital of any kind:
   - If the nearest hospital already qualifies, recommend it.
   - If going directly to the qualifying hospital adds **no more than the bypass cap** of extra drive time over the nearest hospital, recommend it directly.
   - Otherwise recommend **stabilise and transfer**: go to the nearest hospital first, and alert the fastest qualifying hospital to expect the transfer.
   - If no hospital qualifies, say so honestly and fall back to the nearest hospital.
3. The **bypass cap** defaults to **20 minutes** and is adjustable from 0 to 60 minutes in the settings drawer. It is explicitly labelled an **illustrative assumption**, not a clinical or policy threshold. Changing it re-runs the recommendation immediately (reusing already-fetched route times).

**Routing** uses the public OSRM demo server for road routes and ETAs. If OSRM fails or times out, TraumaMatch falls back to a modelled estimate (straight-line distance × 1.4 road factor at 40 km/h) and clearly labels the result as modelled, so the user is never left without an answer.

**Alerts** are sent on-device: the responder prepares one alert (direct) or two linked alerts sharing the same `incidentId` (stabilise and transfer — the nearest ER is asked to stabilise, the transfer hospital is told to expect the patient after stabilisation). Alerts travel between browser tabs via `BroadcastChannel` with a `localStorage` snapshot, so they survive a page refresh. No real hospital is contacted.

**Prototype controls** at the top of the responder screen:

- **Demo mode** — preloads the scripted injuries and crash location and jumps straight to the recommendation, with no GPS needed. Alerts dispatched from Demo mode are marked **Demo alert** on the ER board. Editing the injuries or location leaves Demo mode.
- **Bypass cap settings** — opens the right-side drawer with a slider, −/+ stepper, reset to default and the illustrative-assumption note.

### 2. ER dashboard (`/er`)

A live board for receiving emergency rooms:

- Incoming patient cards with a pulsing **Incoming** badge, ticking ETA countdown and arrival clock time.
- Injury chips, routing source (OSRM vs modelled) and crash location.
- **Stabilise and transfer** incidents show both linked alerts: the stabilising ER sees which hospital will receive the transfer, and the transfer hospital sees where the patient is being stabilised. Both share one incident ID.
- Status buttons — **Acknowledged**, **Team ready**, **Arrived** — sync back to the responder's dispatch panel.
- Cards are ordered by urgency: incoming first (soonest arrival first), then acknowledged, team ready and arrived.
- Empty state explains how to send a test alert; the board also states that delivery is a browser demo only.

### 3. Simulation (`/simulate`)

A reproducible comparison of **nearest-hospital routing** versus **TraumaMatch** across 200 random crash points in the pilot area, with summary cards for median and 90th-percentile minutes, sooner/same/later counts, one grouped bar chart and a full method note. The bypass cap can be adjusted in place. Results are **simulated on prototype data, not real-world outcomes** — see [Evidence](#evidence).

## Novelty

**Honest framing first:** hospital directories and prehospital notification systems already exist. Maps and government lists can tell you where hospitals are, and the BMJ Open study cited below evaluated a prehospital notification app at an Indian trauma centre. TraumaMatch does not claim to invent either category. Its contribution is narrower: it combines **injury-specific capability matching**, **PM-RAHAT-aware destination choice** and an **explicit, adjustable bypass trade-off rule** into one explainable recommendation, with a linked stabilise-and-transfer fallback. It is a prototype, not a validated clinical tool.

- **Capability-aware recommendation with an explicit, transparent detour limit.** Instead of "nearest" or "fastest", TraumaMatch combines clinical capability, PM-RAHAT designation flags and drive time, and exposes the one value judgement — the bypass cap — as a visible, adjustable assumption rather than hiding it in code.
- **Stabilise-and-transfer as a first-class outcome, not an error.** When the detour is too long, TraumaMatch still helps: it routes to the nearest hospital and sends **two linked alerts** that share an incident ID, so both ERs understand their role in the transfer.
- **Explainable by default.** Every result shows the nearest hospital side by side with the TraumaMatch choice, the extra minutes traded, the bypass limit and a plain-language reason.
- **No-backend live coordination.** Responder and ER dashboard sync across tabs with `BroadcastChannel` and a persistent `localStorage` snapshot, including alert statuses flowing back to the responder.
- **Reproducible built-in evaluation.** The `/simulate` page runs a seeded 200-point comparison in the browser and reports sooner, same and later outcomes honestly — including cases where TraumaMatch would be later if they exist. For the current demo injury profile there are none, but the model and UI count and display them (see Evidence).
- **Resilient routing.** OSRM road routes with a clearly labelled modelled fallback, so a network failure degrades accuracy instead of breaking the flow.
- **Explicit verification state.** Each hospital carries a `designation_verified` flag (default `false`) and a `capabilities_note`, and unverified designations are labelled in the UI instead of being presented as fact.
- **Config-driven pilot.** Pilot area, demo crash scenario and hospital list live in one validated JSON file; swapping the city is a data edit.

## Road safety impact

- **Faster definitive care.** Avoiding an incapable first destination — or choosing a stabilise-then-transfer plan when a capable hospital is beyond the bypass cap — can shorten the time to trauma care. On the demo injury profile the simulation estimates a **1.2-minute reduction in median time** and a **3.0-minute reduction at the 90th percentile** on the pilot network (simulated on prototype data).
- **Right destination the first time.** Matching injuries to CT, ICU, blood bank and trauma-level requirements avoids sending a patient to a hospital that must immediately transfer them.
- **Cashless care access.** PM-RAHAT designation is part of the match, supporting access to cashless treatment and reducing financial shock for crash victims.
- **Pre-arrival preparation.** Alerting the ER with the injury summary, crash location and ETA lets the team prepare before the patient arrives; the transfer alert warns the receiving hospital in advance.
- **Supports bystanders.** The 3-step flow is understandable without medical training; Demo mode lets responders, students and reviewers try the system without a real emergency or GPS.
- **Policy learning.** Because the bypass cap is adjustable and its effect is quantified in `/simulate`, planners can explore how different detour limits trade off directness against speed.

These are plausible mechanisms and modelled estimates on prototype data, not measured clinical outcomes. A real deployment would need evaluation with verified hospital data and ambulance/hospital partners.

## Evidence

### What the research and policy landscape says

1. **Going to the nearest hospital is not always the fastest route to trauma care.**
   Ahuja R, Tiwari G, Bhalla K. *Going to the nearest hospital vs. designated trauma centre for road traffic crashes: estimating the time difference in Delhi, India.* International Journal of Injury Control and Safety Promotion. 2019;26(3):271–282. doi:10.1080/17457300.2019.1626443.
   In Delhi, the seven designated trauma centres were reachable within 45 minutes for most crashes, versus the nearest hospital within 30 minutes. For the most severely injured and time-sensitive patients, bypassing the nearest hospital for a designated trauma centre could substantially improve survival. This is the trade-off TraumaMatch makes explicit through the bypass cap.

2. **On Indian national highways, patients are often taken to the nearest hospital regardless of trauma capability.**
   Giribabu D, et al. *Road accidents on Indian National highways, ambulance reachability and transportation of injured to trauma facility: Survey-based introspection of golden hour.* Journal of Family Medicine and Primary Care. 2024;13(2):704–712. doi:10.4103/jfmpc.jfmpc_1832_23.
   In a survey of 225 participants, ambulance arrival on core highways took 25–35 minutes, and patients were taken to the nearest hospital (roughly 12–20 km, 15–25 minutes) irrespective of whether it had trauma facilities; many were later referred onward to specialty or trauma hospitals, with total emergency care time around 60 minutes or more. This motivates capability-aware destination choice instead of a nearest-only default.

3. **Prehospital notification is promising but not a solved problem.**
   Mitra B, et al. *Prehospital notification of injured patients presenting to a trauma centre in India: a prospective cohort study.* BMJ Open. 2020;10(6):e033236. doi:10.1136/bmjopen-2019-033236.
   With a prehospital notification app at an Indian trauma centre, notification rose from 0% to 11% (limited uptake), but notification was associated with more trauma call-outs (RR 1.30), a trauma bay ready on arrival (RR 1.47), a trauma team leader present (RR 1.50) and a lower risk of dying in the emergency department (RR 0.11, 95% CI 0.03–0.39). There was no significant difference in time to first chest X-ray or in-hospital mortality. TraumaMatch's on-device ER alerts are a prototype of this mechanism, not a proven outcome improvement.

4. **PM-RAHAT makes designated-hospital choice financially relevant.**
   Ministry of Road Transport and Highways / Press Information Bureau releases: *Government Launches "PM RAHAT" – Cashless Treatment of Road Accident Victims* (14 Feb 2026, Release ID 2228172); *MoRTH Sensitizes Stakeholders on "PM RAHAT"* (26 Feb 2026, Release ID 2233219); *PM RAHAT – Cashless Treatment of Road Accident Victims* (11 Mar 2026, Release ID 2238637).
   Under PM-RAHAT, eligible road-accident victims get cashless treatment up to **₹1.5 lakh per victim for 7 days** from the date of the accident, with stabilisation treatment up to **24 hours** (non-life-threatening) or **48 hours** (life-threatening). Dialling **112** (ERSS) is intended to give details of the **nearest designated hospital** and request an ambulance; designated hospitals include eligible AB PM-JAY empanelled hospitals complying with NHA guidelines. Policy commentary from IMPRI (*PM RAHAT (2026): Pradhan Mantri – Road Accident Victims' Hospitalisation and Assured Treatment*, 25 Aug 2026) notes that **non-designated hospitals may provide only stabilisation treatment**, while designated hospitals provide the broader PM-RAHAT treatment. TraumaMatch models this distinction with its PM-RAHAT flag and stabilise-and-transfer plan.

### What is tested

- **58 unit tests** (`npm test`) cover dataset validation (including the new `designation_verified` default and `capabilities_note`), capability matching, the recommendation rule (including cap edge cases and zero-cap behaviour), route fallback maths, OSRM client behaviour, alert building (direct and linked transfer alerts), alert store and sorting, countdowns, cross-tab snapshot sync, and the simulation model (seeded points, percentile maths, baseline transfer accounting, cap effects, determinism).
- **Browser verification** in headless Chrome covered the responder flow, ER dashboard sync across tabs, settings drawer, transfer mode, `/simulate` recomputation and mobile/desktop layouts.

### Simulation results on prototype data

**These results are simulated on prototype data, not real-world outcomes.** Configuration: 200 uniform points inside the Hyderabad pilot area (17.40–17.50° N, 78.33–78.42° E), seed `20261226`, reference injuries = the demo scenario (`Head injury + Heavy bleeding`), modelled drive times (haversine × 1.4 at 40 km/h), default bypass cap 20 minutes. Baseline: go to the nearest hospital; if it cannot treat both injuries, stabilise there and transfer to the fastest capable hospital. TraumaMatch: the rule in [Proposed solution](#1-responder-flow-).

| Metric (minutes to definitive care) | Nearest-hospital routing | TraumaMatch (cap 20 min) | Difference |
| --- | --- | --- | --- |
| Median | 7.6 | 6.4 | 1.2 min sooner |
| 90th percentile | 14.6 | 11.6 | 3.0 min sooner |

| Point-by-point outcome | Points | Share |
| --- | --- | --- |
| TraumaMatch sooner | 138 | 69% |
| Same time | 62 | 31% |
| TraumaMatch later | 0 | 0% |

- **TraumaMatch chose:** 200 direct, 0 stabilise + transfer, 0 no-match.
- **Nearest-routing baseline:** 62 direct, 138 stabilise + transfer, 0 no capable hospital.
- Changing the cap to **0 minutes** makes TraumaMatch identical to the baseline on every point (0 sooner, 200 same, 0 later; 62 direct + 138 stabilise + transfer), which confirms the cap rule.
- **Why no point is later for this injury profile.** Every hospital that can treat head injury + heavy bleeding in this pilot file is also PM-RAHAT flagged, so when the nearest hospital is capable both strategies choose it; when it is incapable, TraumaMatch either bypasses directly within the cap (saving the transfer) or stabilises and transfers exactly like the baseline. For other injury combinations a nearest hospital could be capable but not PM-RAHAT flagged (for example, a hospital with CT and level 2 but no ICU or blood bank flag), in which case TraumaMatch may go further to a designated hospital; `/simulate` counts and displays those **Later** outcomes honestly.

**Honest limitations of this evidence**

- The hospital flags and PM-RAHAT designations are prototype assumptions and the crash points are synthetic; these numbers validate the model and UI, not real-world outcomes.
- Drive times use the modelled formula, not OSRM or live traffic, and both strategies use the same formula so the comparison is fair but simplified.
- Time spent stabilising, assessing or handing over at the first hospital is not added, so stabilise-and-transfer times are lower bounds.
- Ambulance availability, road closures, traffic and hospital capacity are not modelled.

Reproduce it by opening `/simulate`, or run `npm test` for the underlying logic tests.

## Feasibility

**What exists today**

- Fully working client-side prototype: 3 routes, statically prerendered (`npm run build` outputs `/`, `/er`, `/simulate`, `/_not-found`).
- No backend, database, paid API or API key. Routing uses the free public OSRM demo server with an offline modelled fallback; map tiles come from OpenStreetMap.
- All prototype state — bypass cap, selected injuries, location, evaluation, alerts — is in-memory, local storage or URL-free client state; nothing leaves the device.
- Accessible, mobile-first UI: one red accent for critical actions (call 108, dispatch), teal for safe/recommended, 56 px minimum touch targets, keyboard-focus rings and reduced-motion support.
- Dataset schema and runtime validation keep bad hospital data from producing silent wrong answers.

**What a real pilot would need**

1. **Verified data.** Confirm CT, ICU, blood-bank availability and trauma levels for each facility from official sources, check PM-RAHAT designation against the NHA/MoRTH designated-hospital list, set `designation_verified: true` per checked entry with a `capabilities_note`, then flip `meta.data_status` to `VERIFIED` once every entry is verified; keep `updated_at`, an owner and a refresh cadence.
2. **Production routing.** Self-hosted or commercial OSRM-like routing with live or typical traffic, plus an SLA.
3. **Real alert transport.** A backend with authentication, audit logging, delivery guarantees and privacy safeguards (the current alert transport is an on-device demo between browser tabs).
4. **Clinical governance.** Review the injury-to-capability rules, the bypass cap and the recommendation wording with emergency physicians and EMRI/108 stakeholders; add local languages and offline/PWA support.
5. **Evaluation.** Run a retrospective or prospective study with partner hospitals and 108, measuring time to definitive care and appropriateness of destination.

**Risks and mitigations**

- *Stale or unverified capability data* → schema, `updated_at`, `designation_verified`, sample/verified status, per-hospital `capabilities_note` and a visible data notice with a "designation unverified" label.
- *Over-trust in a prototype* → persistent "not for clinical use" copy, emergency numbers on every screen, honest modelled/OSRM labels.
- *Network failure* → modelled fallback with explicit warning and retry.
- *Scope creep* → city-specific values are data, not code.

## Setup and run

### Prerequisites

- Node.js 20.9 or newer and npm.
- A modern browser with JavaScript. Optional: phone GPS over HTTPS or `localhost`.

### Install and run

```bash
npm install
npm run dev
```

Open <http://localhost:3000>. The app has three routes:

| Route | What it does |
| --- | --- |
| `/` | Responder flow: injuries → location → recommendation, map and ER alert dispatch |
| `/er` | ER dashboard: live incoming alerts, countdowns and status updates |
| `/simulate` | 200-point comparison of nearest-hospital routing vs TraumaMatch |

### Checks

```bash
npm test            # Vitest unit tests
npm run typecheck   # tsc --noEmit
npm run lint        # ESLint
npm run build       # production build (static routes)
npm run start       # serve the production build
```

### Demo script (2–3 minutes)

1. Open `/er` in one tab and `/` in another tab of the same browser.
2. On `/`, switch **Demo mode** on. The scripted scenario (Head injury + Heavy bleeding at Gachibowli demo point) is preloaded and the recommendation appears without GPS.
3. Review the recommendation: a capable, PM-RAHAT-flagged hospital is recommended over the nearest **Omega Multi-speciality Hospital, Gachibowli**, which has no confirmed CT, ICU or blood bank. The exact destination depends on routing: with public OSRM routing at the time of writing it was **STAR Hospitals, Nanakramguda**; with the modelled fallback it is **Medicover Hospitals, HITEC City**. Both cards carry a **designation unverified** label. The comparison strip shows the extra drive versus the nearest hospital, and the map shows the route.
4. Open **Settings** (next to "Bypass cap"), lower the cap to **0 min** and press **Done**. The result re-evaluates to **Stabilise, then transfer**: Omega Multi-speciality first, then the fastest capable designated hospital (STAR with the live OSRM route above; Medicover under the modelled fallback), with a two-leg route.
5. Press **Dispatch to ER**. Two linked alerts appear on the `/er` tab: Omega Multi-speciality is asked to stabilise and told about the transfer; the transfer hospital is told to expect the patient and where they are being stabilised. Both are flagged **Demo alert**.
6. On `/er`, press **Acknowledged**, **Team ready** and **Arrived** on a card. The responder tab updates to match. Reload `/er` to confirm alerts persist; close and reopen the tab to see both alerts restored.
7. Reset the bypass cap to 20 min to see the direct recommendation again.
8. Open `/simulate`, review median/90th-percentile cards and the chart, then move the cap slider to 0 to see the comparison converge to the baseline.

Without Demo mode, the standard flow is: choose injuries → Continue → use GPS or **Use demo location** → **Find trauma hospital** → **Dispatch to ER**.

### Swap the pilot city

Pilot area, demo crash location and hospital list are all data. Open [`data/hospitals.json`](data/hospitals.json) and edit:

1. `meta.area` — `name`, `center` and `bounds` (south, west, north, east) of the new pilot area.
2. `meta.demo_scenario` — `location` (`lat`, `lng`, `label`) inside the new bounds, and `injuries` (one to three supported injury ids: `head_injury`, `heavy_bleeding`, `unconscious`, `fracture`, `chest_injury`).
3. `hospitals` — the new hospital list. Each entry needs `id` (lowercase slug), `name`, `lat`, `lng`, `has_ct`, `has_icu`, `has_blood_bank`, `trauma_level` (1–3), `pm_rahat_designated`, `designation_verified` (optional, defaults to `false`) and `capabilities_note` (short string). Treat any unconfirmed capability as `false`, and set `designation_verified: true` only after checking PM-RAHAT designation against an official source. Set `meta.data_status` to `"VERIFIED"` only when every entry has been checked, and update `meta.disclaimer` and `meta.updated_at`.

No TypeScript changes are needed. The dataset is validated against [`data/hospitals.schema.json`](data/hospitals.schema.json) and the runtime validator in [`src/lib/hospitals.ts`](src/lib/hospitals.ts) (including that the demo location falls inside the pilot bounds). The responder flow, hospital cards ("designation unverified" label), Demo mode, `/simulate` reference injuries and the data notice all read from the dataset.

Simulation settings live in [`src/config/app.ts`](src/config/app.ts): `SIMULATION_POINT_COUNT` (200) and `SIMULATION_SEED` (20261226). The bypass cap default (20), minimum (0) and maximum (60) minutes are defined there too. After changing the dataset, run `npm test && npm run build`; the simulation numbers in this README will change with the data.

### Project structure

```text
data/
  hospitals.json            # Swappable pilot config (Hyderabad): meta.area, meta.demo_scenario, hospitals
  hospitals.schema.json     # JSON Schema for the dataset
src/
  app/
    page.tsx                # /
    er/page.tsx             # /er
    simulate/page.tsx       # /simulate (+ loading.tsx, error.tsx, not-found.tsx)
  components/
    responder/              # 3-step flow, hospital cards, map, dispatch, settings drawer
    er/                     # ER dashboard and alert cards
    simulate/               # Simulation dashboard and chart
    shared/                 # Bypass-cap control, sample-data notice
    layout/                 # Header, footer, desktop nav and mobile tab bar
  config/
    app.ts                  # Bypass cap limits, OSRM settings, simulation count/seed, emergency numbers
    injuries.ts             # Injury labels and required capabilities
  lib/
    capabilities.ts         # Injury → capability matching
    recommendation.ts       # Pure decision rule (direct / stabilise-transfer / no-match)
    recommendation-copy.ts  # Plain-language explanations
    geo.ts                  # Haversine, modelled ETA, formatters, bounds check
    routing.ts              # OSRM client with timeout and modelled fallback
    evaluate-response.ts    # Live evaluation with route caching
    hospitals.ts            # Dataset validation, loading and demo scenario helper
    simulation.ts           # Seeded 200-point comparison and statistics
    alerts/                 # Alert types, store, sorting, countdowns, sync, incident builder
```

### Configuration reference

| Setting | Where | Default |
| --- | --- | --- |
| Pilot area name, centre and bounds | `data/hospitals.json` → `meta.area` | Hyderabad pilot area; 17.40–17.50° N, 78.33–78.42° E; centre 17.4400, 78.3650 |
| Demo crash location and injuries | `data/hospitals.json` → `meta.demo_scenario` | Gachibowli demo point (17.4380, 78.3660); head injury + heavy bleeding |
| Hospital list | `data/hospitals.json` → `hospitals` | 10 Hyderabad hospitals with real names/locations; flags and designations unverified |
| Designation verification flag | `data/hospitals.json` → each hospital's `designation_verified` | `false` |
| Bypass cap default / range | `src/config/app.ts` | 20 min (0–60) |
| Fallback speed / road factor | `src/config/app.ts` | 40 km/h / 1.4× straight line |
| OSRM server and timeout | `src/config/app.ts` | public demo server, 3.5 s |
| Simulation count and seed | `src/config/app.ts` | 200 points, seed 20261226 |
| Browser alert storage key | `src/lib/alerts/broadcast-channel-sync.ts` | `traumamatch.er-alerts.v1` |

### Known limitations

- Hospital names and locations are real, but capability flags, trauma levels and PM-RAHAT designations are unverified prototype assumptions; there is no live hospital capacity, ambulance dispatch or traffic feed.
- `/simulate` results are simulated on prototype data, not real-world outcomes.
- Alerts and status updates only reach ER tabs in the same browser profile; there is no server or push notification.
- The bypass cap and injury-to-capability rules are illustrative assumptions, not clinical guidance.
- The public OSRM demo server is best-effort; when it is slow or unavailable the app falls back to modelled estimates.
- English only, single pilot area per build, no user accounts or offline install.

---

**Sample prototype data, not for clinical use.** In a real emergency, call **108** or **112**.
