const btn = document.getElementById("find-btn");
const statusEl = document.getElementById("status");
const list = document.getElementById("results");
const chips = document.querySelectorAll(".chip");

const OVERPASS_SERVERS = [
  "https://overpass-api.de/api/interpreter",
  "https://overpass.kumi.systems/api/interpreter",
  "https://overpass.private.coffee/api/interpreter",
];

let radius = 2000; // metres, changed by the chips

/* ---------- UI helpers ---------- */
function setStatus(text, type = "") {
  statusEl.textContent = text;
  statusEl.className = type;
}

function showSkeletons(n = 4) {
  list.innerHTML = "";
  for (let i = 0; i < n; i++) {
    const li = document.createElement("li");
    li.className = "skeleton";
    list.appendChild(li);
  }
}

chips.forEach((chip) => {
  chip.addEventListener("click", () => {
    chips.forEach((c) => c.classList.remove("active"));
    chip.classList.add("active");
    radius = Number(chip.dataset.radius);
  });
});

btn.addEventListener("click", findCafes);

/* ---------- Location ---------- */
function findCafes() {
  if (!navigator.geolocation) {
    setStatus("Your browser doesn't support location.", "error");
    return;
  }
  btn.disabled = true;
  btn.textContent = "Brewing results...";
  setStatus("Getting your location...");
  showSkeletons();
  navigator.geolocation.getCurrentPosition(onLocation, onLocationError, {
    enableHighAccuracy: false,
    timeout: 20000,
    maximumAge: 60000,
  });
}

async function onLocation(pos) {
  const { latitude: lat, longitude: lon } = pos.coords;
  setStatus("Searching for cafes nearby...");
  try {
    const cafes = await fetchCafes(lat, lon, radius);
    if (cafes.length === 0) {
      list.innerHTML = "";
      setStatus(`No cafes found within ${formatRadius(radius)}. Try a wider distance.`, "error");
    } else {
      setStatus(`Found ${cafes.length} cafes within ${formatRadius(radius)} ☕`, "ok");
      showCafes(cafes);
    }
  } catch (err) {
    list.innerHTML = "";
    setStatus("Couldn't load cafes: " + err.message, "error");
    console.error(err);
  }
  resetButton();
}

function onLocationError(err) {
  const messages = {
    1: "Permission denied. Allow location access for this site and try again.",
    2: "Your device couldn't determine its position. Check that location/Wi-Fi is on.",
    3: "Location request timed out. Try again.",
  };
  list.innerHTML = "";
  setStatus(messages[err.code] || "Couldn't get your location.", "error");
  console.error("Geolocation error:", err.code, err.message);
  resetButton();
}

function resetButton() {
  btn.disabled = false;
  btn.innerHTML = '<span class="pin" aria-hidden="true">📍</span> Find cafes near me';
}

/* ---------- Data ---------- */
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// Overpass sometimes replies with an XML error page (busy / rate limited / timeout).
function explainBadReply(text) {
  const plain = text.replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim();
  return plain.slice(0, 140) || "empty reply";
}

async function fetchFromOverpass(lat, lon, radius) {
  const query = `[out:json][timeout:20];
    (node["amenity"="cafe"](around:${radius},${lat},${lon});
     way["amenity"="cafe"](around:${radius},${lat},${lon}););
    out center tags;`;

  const problems = [];
  for (let round = 1; round <= 2; round++) {
    for (const url of OVERPASS_SERVERS) {
      const host = new URL(url).hostname;
      try {
        const res = await fetch(url, {
          method: "POST",
          headers: { "Content-Type": "application/x-www-form-urlencoded" },
          body: "data=" + encodeURIComponent(query),
          signal: AbortSignal.timeout(25000),
        });
        const text = await res.text();

        if (!res.ok || text.trim().startsWith("<")) {
          throw new Error(`${res.status} ${explainBadReply(text)}`);
        }
        const data = JSON.parse(text);
        if (!Array.isArray(data.elements)) throw new Error("unexpected reply");
        return parseCafes(data, lat, lon);
      } catch (err) {
        console.warn(`${host} failed:`, err);
        problems.push(`${host}: ${err.message}`);
      }
    }
    if (round === 1) {
      setStatus("Servers are busy, trying again...");
      await sleep(2500);
    }
  }
  throw new Error("All map servers are busy right now. Please try again in a minute. (" + problems.slice(-3).join(" | ") + ")");
}

// Main source: Nominatim (OpenStreetMap's search service). One fast request, clear JSON errors.
async function fetchFromNominatim(lat, lon, radius) {
  const dLat = radius / 111320;
  const dLon = radius / (111320 * Math.cos((lat * Math.PI) / 180));
  const params = new URLSearchParams({
    format: "jsonv2",
    q: "cafe",
    viewbox: [lon - dLon, lat + dLat, lon + dLon, lat - dLat].join(","), // left,top,right,bottom
    bounded: "1",
    limit: "40",
    addressdetails: "1",
    extratags: "1",
    "accept-language": "en",
  });
  const res = await fetch("https://nominatim.openstreetmap.org/search?" + params, {
    signal: AbortSignal.timeout(15000),
  });
  const text = await res.text();
  if (!res.ok || text.trim().startsWith("<")) {
    throw new Error(`${res.status} ${explainBadReply(text)}`);
  }
  const rows = JSON.parse(text);
  if (!Array.isArray(rows)) throw new Error("unexpected reply");

  return rows
    .filter((r) => r.type === "cafe")
    .map((r) => {
      const a = r.address || {};
      const x = r.extratags || {};
      const cLat = parseFloat(r.lat);
      const cLon = parseFloat(r.lon);
      return {
        name: r.name || "Unnamed cafe",
        lat: cLat,
        lon: cLon,
        hours: x.opening_hours || "",
        cuisine: x.cuisine ? x.cuisine.replace(/;/g, ", ").replace(/_/g, " ") : "",
        street: [a.road, a.suburb || a.neighbourhood].filter(Boolean).join(", "),
        distance: distanceMeters(lat, lon, cLat, cLon),
      };
    })
    .filter((c) => Number.isFinite(c.lat) && Number.isFinite(c.lon) && c.distance <= radius)
    .sort((a, b) => a.distance - b.distance);
}

// Try Nominatim first; if it fails or finds nothing, fall back to Overpass.
async function fetchCafes(lat, lon, radius) {
  try {
    const cafes = await fetchFromNominatim(lat, lon, radius);
    if (cafes.length > 0) return cafes;
  } catch (err) {
    console.warn("Nominatim failed:", err);
  }
  setStatus("Checking a backup map server...");
  return fetchFromOverpass(lat, lon, radius);
}

function parseCafes(data, lat, lon) {
  return data.elements
    .map((el) => {
      const t = el.tags || {};
      const cLat = el.lat ?? el.center?.lat;
      const cLon = el.lon ?? el.center?.lon;
      return {
        name: t.name || "Unnamed cafe",
        lat: cLat,
        lon: cLon,
        hours: t.opening_hours || "",
        cuisine: t.cuisine ? t.cuisine.replace(/;/g, ", ").replace(/_/g, " ") : "",
        street: [t["addr:street"], t["addr:suburb"]].filter(Boolean).join(", "),
        distance: distanceMeters(lat, lon, cLat, cLon),
      };
    })
    .filter((c) => c.lat && c.lon)
    .sort((a, b) => a.distance - b.distance); // nearest first
}

// Haversine formula: distance between two lat/lon points in metres.
function distanceMeters(lat1, lon1, lat2, lon2) {
  const R = 6371000;
  const toRad = (d) => (d * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(a));
}

/* ---------- Formatting ---------- */
function formatDistance(m) {
  return m < 1000 ? `${Math.round(m)} m` : `${(m / 1000).toFixed(1)} km`;
}
function formatRadius(m) {
  return m < 1000 ? `${m} m` : `${m / 1000} km`;
}
function walkMinutes(m) {
  return Math.max(1, Math.round(m / 80)); // ~80 m per minute
}

/* ---------- Rendering ---------- */
function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text) node.textContent = text;
  return node;
}

function showCafes(cafes) {
  list.innerHTML = "";
  cafes.forEach((c, i) => {
    const li = el("li", "card" + (i === 0 ? " nearest" : ""));
    li.style.setProperty("--i", Math.min(i, 12));

    const rank = el("div", "rank", String(i + 1));

    const info = el("div", "info");
    const name = el("div", "name", c.name);
    if (i === 0) name.append(el("span", "badge", "Nearest"));

    const meta = el("div", "meta");
    meta.append(
      el("span", "", `📍 ${formatDistance(c.distance)} away`),
      el("span", "", `🚶 ~${walkMinutes(c.distance)} min walk`)
    );
    info.append(name, meta);

    const extras = [];
    if (c.street) extras.push(c.street);
    if (c.cuisine) extras.push(c.cuisine);
    if (c.hours) extras.push("Hours: " + c.hours);
    if (extras.length) info.append(el("div", "extra", extras.join(" · ")));

    const link = el("a", "go", "Directions →");
    link.href = `https://www.google.com/maps/dir/?api=1&destination=${c.lat},${c.lon}`;
    link.target = "_blank";
    link.rel = "noopener";

    li.append(rank, info, link);
    list.appendChild(li);
  });
}