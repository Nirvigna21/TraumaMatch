# TraumaMatch 🚑
### Find the right hospital. Not just the nearest.

**TraumaMatch** is a mobile-first road safety prototype that helps identify hospitals based on a patient's injuries, required medical facilities, estimated travel time and PM-RAHAT designation flags.

Instead of simply finding the closest hospital, it helps answer: **Where can this patient get the right care?**

> ⚠️ This is a prototype using illustrative hospital data, not a clinical tool. Hospital capabilities and PM-RAHAT designations are unverified. In a real emergency, call **108 or 112**.

## The Problem

After a road accident, people often choose the nearest hospital without knowing whether it has the facilities needed to treat the injuries.

This can lead to:
- Delayed treatment due to missing facilities.
- Unnecessary transfers between hospitals.
- Emergency rooms receiving no advance information about incoming patients.

## 💡 Approach

TraumaMatch matches reported injuries with hospital capabilities and estimated travel times.

If a suitable hospital is within an adjustable travel-time limit, it recommends going there directly. Otherwise, it suggests a **stabilise-and-transfer** approach.

## ✨ Key Features

- **Injury-based matching:** Considers requirements such as CT, ICU and blood bank.
- **Smarter hospital selection:** Considers capability, PM-RAHAT flags and travel time.
- **Explainable recommendations:** Shows why a hospital is recommended and compares it with the nearest option.
- **Stabilise & Transfer:** Provides a two-hospital transfer plan when direct travel exceeds the bypass limit.
- **ER Dashboard:** Displays incoming demo alerts, ETAs and status updates.
- **Simulation:** Compares nearest-hospital routing with TraumaMatch across 200 simulated crash locations.

## ⚙️ How It Works

1. Select the visible injuries.
2. Share the crash location or use demo mode.
3. TraumaMatch evaluates nearby hospitals.
4. View the recommendation, route and travel-time comparison.
5. Dispatch a demo alert to the ER dashboard.

## Application Routes

| Route | Purpose |
|---|---|
| `/` | Responder flow and hospital recommendations |
| `/er` | Emergency room dashboard |
| `/simulate` | Routing comparison and simulation |

## Tech Stack

- **Frontend:** Next.js 16, TypeScript, Tailwind CSS
- **UI:** Base UI, Framer Motion, Lucide React
- **Maps:** React Leaflet, OpenStreetMap
- **Routing:** OSRM with a modelled fallback
- **Testing:** Vitest

## Prototype Evaluation

Across 200 simulated crash locations using the demo injury profile:

| Metric | Nearest Hospital | TraumaMatch |
|---|---:|---:|
| Median time | 7.6 min | 6.4 min |
| 90th percentile | 14.6 min | 11.6 min |

**69%** of simulated points showed an earlier estimated arrival at definitive care.

These are modelled results using sample data, not real-world clinical outcomes.

## Run Locally

```bash
git clone <your-repository-url>
cd TraumaMatch
npm install
npm run dev
```

Open `http://localhost:3000`.

Run checks:

```bash
npm test
npm run typecheck
npm run lint
npm run build
```

## ⚠️ Current Limitations

- Hospital capabilities and PM-RAHAT flags are not verified.
- ER alerts sync only between tabs in the same browser.
- No live ambulance dispatch, hospital capacity or traffic integration.
- Routing uses a public OSRM demo service with a modelled fallback.

---

**TraumaMatch — Because the nearest hospital isn't always the right hospital.**
