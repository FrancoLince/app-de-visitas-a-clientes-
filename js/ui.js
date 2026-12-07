import { isSupabaseConfigured } from "./config.js";
import { requireAuth, getCurrentProfile, signOut } from "./auth.js";
import { fetchVisits, fetchSellers, createVisit, updateVisit, deleteVisit, subscribeToVisits } from "./db.js";
import { initMap, renderVisits, getMapCenter, statusLabel } from "./map.js";

const modal = document.getElementById("visit-modal");
const form = document.getElementById("visit-form");
let allVisits = [];
let subscription = null;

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
  modal.classList.add("open");
  modal.setAttribute("aria-hidden", "false");
  document.body.classList.add("modal-open");

  document.getElementById("visit-id").value = visit?.id || "";
  document.getElementById("visit-lat").value = visit ? visit.lat : coords.lat.toFixed(6);
  document.getElementById("visit-lng").value = visit ? visit.lng : coords.lng.toFixed(6);
  document.getElementById("visit-name").value = visit?.name || "";
  document.getElementById("visit-address").value = visit?.address || "";
  document.getElementById("visit-phone").value = visit?.phone || "";
  document.getElementById("visit-interested").value =
    visit?.interested == null ? "" : String(visit.interested);
  document.getElementById("visit-status").value = visit?.status || "visitado";
  document.getElementById("visit-notes").value = visit?.notes || "";
  document.getElementById("modal-kicker").textContent = visit ? "Detalle de visita" : "Nueva visita";
  document.getElementById("modal-title").textContent = visit ? "Editar comercio" : "Registrar comercio";

  const deleteButton = document.getElementById("delete-visit-button");
  deleteButton.hidden = !visit;

  const meta = document.getElementById("visit-meta");
  if (visit) {
    meta.hidden = false;
    meta.textContent = `Estado: ${statusLabel(visit.status)} · Vendedor: ${visit.vendedor?.nombre || "Sin asignar"}`;
  } else {
    meta.hidden = true;
  }

  window.setTimeout(() => document.getElementById("visit-name").focus(), 100);
}

export function closeVisitModal() {
  modal.classList.remove("open");
  modal.setAttribute("aria-hidden", "true");
  document.body.classList.remove("modal-open");
  form.reset();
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
  renderVisits(getFilteredVisits(), (visit) =>
    openVisitModal({ lat: visit.lat, lng: visit.lng }, visit),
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

  const session = await requireAuth();
  if (!session) return;

  try {
    await getCurrentProfile();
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
      if (visit) {
        openVisitModal({ lat: visit.lat, lng: visit.lng }, visit);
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
      interested: document.getElementById("visit-interested").value === "true",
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
