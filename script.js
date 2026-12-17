const btn = document.getElementById("find-btn");
const statusEl = document.getElementById("status");
const list = document.getElementById("results");

btn.addEventListener("click", findCafes);

function findCafes() {
  if (!navigator.geolocation) {
    statusEl.textContent = "Your browser doesn't support location.";
    return;
  }
  btn.disabled = true;
  list.innerHTML = "";
  statusEl.textContent = "Getting your location...";
  navigator.geolocation.getCurrentPosition(onLocation, onLocationError, {
    enableHighAccuracy: true,
    timeout: 10000,
  });
}

async function onLocation(pos) {
  const { latitude: lat, longitude: lon } = pos.coords;
  statusEl.textContent = "Searching for cafes nearby...";
  try {
    const cafes = await fetchCafes(lat, lon, 2000);
    if (cafes.length === 0) {
      statusEl.textContent = "No cafes found within 2 km.";
    } else {
      statusEl.textContent = `Found ${cafes.length} cafes nearby.`;
      showCafes(cafes);
    }
  } catch (err) {
    statusEl.textContent = "Couldn't load cafes. Please try again.";
    console.error(err);
  }
  btn.disabled = false;
}

function onLocationError(err) {
  const msg = err.code === 1
    ? "Location permission denied. Please allow it and try again."
    : "Couldn't get your location.";
  statusEl.textContent = msg;
  btn.disabled = false;
}

// Ask OpenStreetMap (Overpass API) for cafes within `radius` metres.
async function fetchCafes(lat, lon, radius) {
  const query = `[out:json][timeout:25];
    (node["amenity"="cafe"](around:${radius},${lat},${lon});
     way["amenity"="cafe"](around:${radius},${lat},${lon}););
    out center;`;
  const res = await fetch("https://overpass-api.de/api/interpreter", {
    method: "POST",
    body: "data=" + encodeURIComponent(query),
  });
  if (!res.ok) throw new Error("Overpass error " + res.status);
  const data = await res.json();

  return data.elements
    .map((el) => {
      const cLat = el.lat ?? el.center?.lat;
      const cLon = el.lon ?? el.center?.lon;
      return {
        name: el.tags?.name || "Unnamed cafe",
        lat: cLat,
        lon: cLon,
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

function formatDistance(m) {
  return m < 1000 ? `${Math.round(m)} m away` : `${(m / 1000).toFixed(1)} km away`;
}

function showCafes(cafes) {
  list.innerHTML = "";
  cafes.forEach((c) => {
    const li = document.createElement("li");
    const info = document.createElement("div");

    const name = document.createElement("div");
    name.className = "name";
    name.textContent = c.name;

    const dist = document.createElement("div");
    dist.className = "dist";
    dist.textContent = formatDistance(c.distance);

    info.append(name, dist);

    const link = document.createElement("a");
    link.href = `https://www.google.com/maps/dir/?api=1&destination=${c.lat},${c.lon}`;
    link.target = "_blank";
    link.rel = "noopener";
    link.textContent = "Directions";

    li.append(info, link);
    list.appendChild(li);
  });
}