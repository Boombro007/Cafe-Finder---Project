# ☕ Cafe Finder — *Your Next Cozy Cup*

A lightweight, cinematic web application that finds the closest cafes around you—sorted nearest first—complete with walking times, street details, and one-click directions. No accounts, no ads, and no API keys required.

---

## 🎯 What is Built?

**Cafe Finder** is a single-page, location-aware web app designed to get you from "I need coffee" to a warm cup as fast as possible.

### Key Features
* **Custom Search Radius:** Quickly toggle between **500 m**, **1 km**, **2 km**, and **5 km** using interactive filter chips.
* **Nearest-First Ranking:** Automatically calculates exact distances using the Haversine formula and highlights the closest spot with a **Nearest** badge.
* **Walking Time Estimates:** Converts distance into realistic walking times (~80 meters/minute).
* **Rich Cafe Details:** Displays street/neighborhood info, cuisine tags, and opening hours when available.
* **One-Click Directions:** Opens turn-by-turn navigation directly in Google Maps.
* **Cinematic UI & Accessibility:** Features a glassmorphic dark theme, animated bokeh lighting, a CSS-animated steaming coffee cup, loading skeletons, and full support for `prefers-reduced-motion`.

---

## 💡 Why Was It Built?

Most map apps are bloated with ads, sponsored pins, and complex menus when all you want is a simple answer to *"Where is the closest cafe?"*

Cafe Finder was built to:
1. **Keep it fast and frictionless:** One tap to locate, one tap for directions.
2. **Stay 100% free & open:** Built entirely on open-source **OpenStreetMap** data—no paid Google Places API keys, no paywalls, and no user tracking.
3. **Showcase resilient frontend engineering:** Demonstrate how far pure HTML, CSS, and Vanilla JavaScript can go with atmospheric design and fault-tolerant API handling.

---

## 🛠️ How It's Built

This project is built with **zero frameworks, zero build tools, and zero external JS dependencies**.

### Tech Stack
* **HTML5:** Semantic structure with ARIA live regions (`aria-live="polite"`) for accessible status updates.
* **CSS3:** Custom properties, glassmorphism (`backdrop-filter`), CSS keyframe animations (drifting bokeh, rising steam, card pop-ins, shimmer skeletons), and responsive mobile-first layout.
* **Vanilla JavaScript (ES6+):** Handles geolocation, asynchronous data fetching, distance math, and dynamic DOM rendering.
* **Typography:** `Fraunces` (serif display) and `DM Sans` (clean body) via Google Fonts.

### Resilient Data Architecture
Because free public map APIs can occasionally be slow or rate-limited, `script.js` implements a **multi-tier fallback system**:
1. **Primary Source (Nominatim):** Queries OpenStreetMap's Nominatim search API using a calculated bounding box (`viewbox`) for fast, lightweight JSON responses.
2. **Automatic Fallback (Overpass API):** If Nominatim fails or returns no results, the app seamlessly falls back to the Overpass API, cycling through **3 different mirror servers** (`overpass-api.de`, `overpass.kumi.systems`, `overpass.private.coffee`) with automatic retries and timeouts.
3. **Client-Side Math:** Computes exact distances in meters between your coordinates and each cafe using the **Haversine formula**, then sorts the results locally.

---

## 📁 Project Structure

```text
cafe-finder/
├── index.html   # Page structure, cinematic background layers, and hero UI
├── style.css    # Glassmorphic styling, animations, and responsive rules
├── script.js    # Geolocation, Nominatim/Overpass fallback logic, and rendering
└── README.md    # Project documentation
```

---

## 🚀 Getting Started

Because the app uses the browser's **Geolocation API**, it must be served over **HTTPS** or **`localhost`** (opening `index.html` directly via `file://` may block location access in some browsers).

1. **Clone or download** this repository:
   ```bash
   git clone https://github.com/your-username/cafe-finder.git
   cd cafe-finder
   ```
2. **Run a local server** (pick any option you prefer):
   * **VS Code:** Install the *Live Server* extension and click **Go Live**.
   * **Python:**
     ```bash
     python3 -m http.server 8000
     ```
   * **Node.js:**
     ```bash
     npx serve .
     ```
3. Open `http://localhost:8000` in your browser, allow location access, and find your next cup!

---

## 🙏 Attribution

Map and cafe data © [OpenStreetMap](https://www.openstreetmap.org/copyright) contributors, powered by Nominatim and Overpass API.