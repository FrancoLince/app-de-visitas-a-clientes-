import { isSupabaseConfigured } from "./config.js";
import { requireAuth, getCurrentProfile, signOut } from "./auth.js";
import { fetchVisits, fetchSellers, createVisit, updateVisit, deleteVisit, subscribeToVisits } from "./db.js";
import { initMap, renderVisits, getMapCenter, statusLabel } from "./map.js";

const modal = document.getElementById("visit-modal");
const form = document.getElementById("visit-form");
let allVisits = [];
let subscription = null;
let currentProfile = null;
let addressLookupId = 0;
let lastAddressLookupAt = 0;

const addressInput = document.getElementById("visit-address");
addressInput.addEventListener("input", () => {
  addressInput.dataset.manualEntry = "true";
});

export function showToast(message, type = "info") {
  const container = document.getElementById("toast-container");
  if (!container) return;
  const toast = document.createElement("div");
  toast.className = `toast ${type}`;
  toast.textContent = message;
  container.appendChild(toast);
  window.setTimeout(() => toast.remove(), 3500);
}

export function openVisitModal(coords, visit = null) {
  addressLookupId += 1;
  const lookupId = addressLookupId;
  modal.classList.add("open");
  modal.setAttribute("aria-hidden", "false");
  document.body.classList.add("modal-open");

  document.getElementById("visit-id").value = visit?.id || "";
  document.getElementById("visit-lat").value = visit ? visit.lat : coords.lat.toFixed(6);
  document.getElementById("visit-lng").value = visit ? visit.lng : coords.lng.toFixed(6);
  document.getElementById("visit-name").value = visit?.name || "";
  addressInput.value = visit?.address || "";
  addressInput.dataset.manualEntry = "false";
  addressInput.placeholder = "Ej. Av. Libertador 123";
  document.getElementById("visit-phone").value = visit?.phone || "";
  document.getElementById("visit-status").value = visit?.status || "";
  document.getElementById("visit-notes").value = visit?.notes || "";
  document.getElementById("modal-kicker").textContent = visit ? "Detalle de visita" : "Nueva visita";
  document.getElementById("modal-title").textContent = visit ? "Editar comercio" : "Registrar comercio";

  const deleteButton = document.getElementById("delete-visit-button");
  deleteButton.hidden = !visit || !canManageVisit(visit);

  const meta = document.getElementById("visit-meta");
  if (visit) {
    meta.hidden = false;
    meta.textContent = `Estado: ${statusLabel(visit.status)} · Vendedor: ${visit.vendedor?.nombre || "Sin asignar"}`;
  } else {
    meta.hidden = true;
  }

  if (!visit) {
    void fillAddressFromCoordinates(coords, lookupId);
  }

  window.setTimeout(() => document.getElementById("visit-name").focus(), 100);
}

export function closeVisitModal() {
  addressLookupId += 1;
  modal.classList.remove("open");
  modal.setAttribute("aria-hidden", "true");
  document.body.classList.remove("modal-open");
  form.reset();
}

async function fillAddressFromCoordinates(coords, lookupId) {
  try {
    const wait = Math.max(0, 1000 - (Date.now() - lastAddressLookupAt));
    if (wait > 0) {
      await new Promise((resolve) => window.setTimeout(resolve, wait));
    }

    lastAddressLookupAt = Date.now();
    addressInput.placeholder = "Buscando dirección...";
    const url = new URL("https://nominatim.openstreetmap.org/reverse");
    url.search = new URLSearchParams({
      format: "jsonv2",
      addressdetails: "1",
      zoom: "18",
      lat: String(coords.lat),
      lon: String(coords.lng),
    }).toString();

    const response = await fetch(url);
    if (!response.ok) {
      throw new Error(`El servicio de direcciones respondió ${response.status}`);
    }
    const result = await response.json();
    const address = formatReverseGeocodedAddress(result);

    if (
      lookupId === addressLookupId &&
      modal.classList.contains("open") &&
      addressInput.dataset.manualEntry !== "true" &&
      !addressInput.value.trim()
    ) {
      if (address) {
        addressInput.value = address;
      } else {
        showToast("No encontramos una dirección cercana; podés ingresarla manualmente.", "warning");
      }
    }
  } catch (error) {
    if (lookupId === addressLookupId && addressInput.dataset.manualEntry !== "true") {
      showToast("No se pudo completar la dirección automáticamente. Podés ingresarla manualmente.", "warning");
    }
  } finally {
    if (lookupId === addressLookupId) {
      addressInput.placeholder = "Ej. Av. Libertador 123";
    }
  }
}

function formatReverseGeocodedAddress(result) {
  const parts = result.address || {};
  const street = parts.road || parts.pedestrian || parts.residential || parts.footway;
  const streetLine = [street, parts.house_number].filter(Boolean).join(" ");
  const locality = parts.city || parts.town || parts.village || parts.hamlet;
  const area = parts.neighbourhood || parts.suburb;
  const formatted = [...new Set([streetLine, area, locality].filter(Boolean))].join(", ");
  return formatted || result.display_name || "";
}

function getFilteredVisits() {
  const status = document.getElementById("status-filter").value;
  const seller = document.getElementById("seller-filter").value;
  return allVisits.filter((visit) => {
    const statusMatches = status === "todos" || visit.status === status;
    const sellerMatches = seller === "todos" || visit.vendedor_id === seller;
    return statusMatches && sellerMatches;
  });
}

function applyFilters() {
  renderVisits(
    getFilteredVisits(),
    (visit) => openVisitModal({ lat: visit.lat, lng: visit.lng }, visit),
    canManageVisit,
  );
}

function canManageVisit(visit) {
  return Boolean(
    currentProfile &&
      (visit.vendedor_id === currentProfile.id || currentProfile.rol === "admin"),
  );
}

async function reloadVisits() {
  allVisits = await fetchVisits();
  applyFilters();
}

async function initializeApp() {
  if (!document.getElementById("map")) return;
  if (!isSupabaseConfigured()) {
    showToast("Configurá las credenciales de Supabase en js/config.js", "error");
  }

  try {
    const session = await requireAuth();
    if (!session) return;
    currentProfile = await getCurrentProfile();
    if (!currentProfile?.activo) return;

    initMap({
      onMapClick: (coords) => openVisitModal(coords),
      onEditVisit: (visit) => openVisitModal({ lat: visit.lat, lng: visit.lng }, visit),
    });

    const sellers = await fetchSellers();
    const sellerFilter = document.getElementById("seller-filter");
    sellers.forEach((seller) => {
      const option = document.createElement("option");
      option.value = seller.id;
      option.textContent = seller.nombre || seller.email;
      sellerFilter.appendChild(option);
    });

    await reloadVisits();
    subscription = subscribeToVisits(reloadVisits);

    const editId = new URLSearchParams(window.location.search).get("edit");
    if (editId) {
      const visit = allVisits.find((item) => item.id === editId);
      if (visit && canManageVisit(visit)) {
        openVisitModal({ lat: visit.lat, lng: visit.lng }, visit);
      } else if (visit) {
        showToast("Solo quien registró la visita o un administrador puede editarla.", "error");
      } else {
        showToast("No se encontró esa visita", "warning");
      }
    }
  } catch (error) {
    showToast(error.message || "No fue posible cargar el mapa", "error");
  }

  document.getElementById("mark-button").addEventListener("click", () => {
    openVisitModal(getMapCenter());
  });
  document.getElementById("logout-button").addEventListener("click", async () => {
    try {
      await signOut();
    } catch (error) {
      showToast(error.message, "error");
    }
  });

  document.querySelectorAll("[data-close-modal]").forEach((element) => {
    element.addEventListener("click", closeVisitModal);
  });
  document.getElementById("status-filter").addEventListener("change", applyFilters);
  document.getElementById("seller-filter").addEventListener("change", applyFilters);

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    if (!form.reportValidity()) return;

    const id = document.getElementById("visit-id").value;
    const payload = {
      lat: Number(document.getElementById("visit-lat").value),
      lng: Number(document.getElementById("visit-lng").value),
      name: document.getElementById("visit-name").value.trim(),
      address: document.getElementById("visit-address").value.trim(),
      phone: document.getElementById("visit-phone").value.trim(),
      interested: document.getElementById("visit-status").value !== "no_interesado",
      status: document.getElementById("visit-status").value,
      notes: document.getElementById("visit-notes").value.trim(),
    };
    const submitButton = form.querySelector("[type='submit']");
    submitButton.disabled = true;

    try {
      if (id) await updateVisit(id, payload);
      else await createVisit(payload);
      closeVisitModal();
      await reloadVisits();
      showToast(id ? "Visita actualizada" : "Visita registrada", "success");
    } catch (error) {
      showToast(error.message || "No fue posible guardar", "error");
    } finally {
      submitButton.disabled = false;
    }
  });

  document.getElementById("delete-visit-button").addEventListener("click", async () => {
    const id = document.getElementById("visit-id").value;
    if (!id || !window.confirm("¿Eliminar esta visita?")) return;
    try {
      await deleteVisit(id);
      closeVisitModal();
      await reloadVisits();
      showToast("Visita eliminada", "success");
    } catch (error) {
      showToast(error.message || "No fue posible eliminar", "error");
    }
  });

  window.addEventListener("map:geolocation-error", (event) => {
    showToast(event.detail, "warning");
  });
}

initializeApp();
