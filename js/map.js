import { COORDS_DEFAULT } from "./config.js";

let map;
let markerLayer;
let userMarker;
let currentLocation = null;
let firstGpsFix = true;

export function initMap({ onMapClick, onEditVisit }) {
  map = L.map("map", {
    zoomControl: false,
    attributionControl: true,
  }).setView([COORDS_DEFAULT.lat, COORDS_DEFAULT.lng], COORDS_DEFAULT.zoom);

  L.tileLayer(
    "https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/{z}/{y}/{x}",
    {
      maxZoom: 23,
      attribution:
        'Tiles &copy; <a href="https://www.esri.com/">Esri</a>; Sources: Esri, HERE, Garmin, USGS, Intermap, NRCan, METI, NGCC, <a href="https://www.openstreetmap.org/copyright">OpenStreetMap contributors</a> and the GIS User Community',
    },
  ).addTo(map);

  L.control.zoom({ position: "bottomright" }).addTo(map);
  markerLayer = L.layerGroup().addTo(map);

  map.on("click", (event) => {
    if (event.originalEvent?.target?.closest?.(".leaflet-popup")) return;
    onMapClick({ lat: event.latlng.lat, lng: event.latlng.lng });
  });

  startGps();
  return map;
}

function startGps() {
  if (!("geolocation" in navigator)) {
    window.dispatchEvent(new CustomEvent("map:geolocation-error", {
      detail: "Este dispositivo no ofrece geolocalización.",
    }));
    return;
  }

  if (location.protocol !== "https:" && location.hostname !== "localhost") {
    window.dispatchEvent(new CustomEvent("map:geolocation-error", {
      detail: "La ubicación requiere HTTPS o localhost.",
    }));
  }

  navigator.geolocation.watchPosition(
    (position) => {
      const coords = {
        lat: position.coords.latitude,
        lng: position.coords.longitude,
      };
      currentLocation = coords;

      if (!userMarker) {
        userMarker = L.circleMarker([coords.lat, coords.lng], {
          radius: 8,
          color: "#ffffff",
          weight: 3,
          fillColor: "#2563eb",
          fillOpacity: 1,
        }).addTo(map);
        userMarker.bindTooltip("Tu ubicación");
      } else {
        userMarker.setLatLng([coords.lat, coords.lng]);
      }

      if (firstGpsFix) {
        map.setView([coords.lat, coords.lng], 16);
        firstGpsFix = false;
      }
    },
    (error) => {
      const messages = {
        1: "Permiso de ubicación denegado.",
        2: "No fue posible obtener tu ubicación.",
        3: "La ubicación tardó demasiado en responder.",
      };
      window.dispatchEvent(new CustomEvent("map:geolocation-error", {
        detail: messages[error.code] || "Error desconocido de geolocalización.",
      }));
    },
    { enableHighAccuracy: true, maximumAge: 15000, timeout: 10000 },
  );
}

export function getMapCenter() {
  if (currentLocation) return currentLocation;
  if (!map) return COORDS_DEFAULT;
  const center = map.getCenter();
  return { lat: center.lat, lng: center.lng };
}

export function renderVisits(visits, onEditVisit, canEditVisit = () => true) {
  markerLayer.clearLayers();

  visits.forEach((visit) => {
    const lat = Number(visit.lat);
    const lng = Number(visit.lng);
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) return;

    const icon = L.divIcon({
      className: "visit-marker",
      html: `<span class="marker-pin marker-${visit.status || "no_interesado"}"><span></span></span>`,
      iconSize: [38, 46],
      iconAnchor: [19, 46],
      popupAnchor: [0, -42],
    });

    const marker = L.marker([lat, lng], { icon });
    const sellerName = visit.vendedor?.nombre || "Vendedor";
    const address = visit.address ? `<p>${escapeHtml(visit.address)}</p>` : "";
    const popup = document.createElement("div");
    popup.className = "visit-popup";
    popup.innerHTML = `
      <span class="status-badge status-${escapeHtml(visit.status || "no_interesado")}">${statusLabel(visit.status)}</span>
      <strong>${escapeHtml(visit.name)}</strong>
      ${address}
      <small>${escapeHtml(sellerName)}</small>
    `;
    if (canEditVisit(visit)) {
      const editButton = document.createElement("button");
      editButton.type = "button";
      editButton.textContent = "Ver / editar";
      editButton.addEventListener("click", () => onEditVisit(visit));
      popup.appendChild(editButton);
    }
    marker.bindPopup(popup);
    marker.addTo(markerLayer);
  });
}

export function statusLabel(status) {
  return {
    interesado: "Interesado",
    no_interesado: "No interesado",
    venta_cerrada: "Venta cerrada",
  }[status] || "Sin estado";
}

function escapeHtml(value) {
  const div = document.createElement("div");
  div.textContent = String(value || "");
  return div.innerHTML;
}
