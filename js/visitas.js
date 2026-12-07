import { requireAuth, getCurrentProfile, signOut } from "./auth.js";
import { fetchVisits, deleteVisit } from "./db.js";

const tableBody = document.getElementById("visits-table-body");
const searchInput = document.getElementById("visit-search");
const countElement = document.getElementById("visit-count");
let visits = [];
let currentUserId = null;
let currentUserRole = null;

function showToast(message, type = "info") {
  const container = document.getElementById("toast-container");
  const toast = document.createElement("div");
  toast.className = `toast ${type}`;
  toast.textContent = message;
  container.appendChild(toast);
  window.setTimeout(() => toast.remove(), 3500);
}

function addCell(row, value, className = "") {
  const cell = document.createElement("td");
  if (className) cell.className = className;
  cell.textContent = value || "—";
  row.appendChild(cell);
  return cell;
}

function formatStatus(status) {
  return {
    interesado: "Interesado",
    no_interesado: "No interesado",
    venta_cerrada: "Venta cerrada",
  }[status] || status || "—";
}

function formatDate(value) {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return new Intl.DateTimeFormat("es-AR", {
    dateStyle: "short",
    timeStyle: "short",
  }).format(date);
}

function createBadge(text, className) {
  const badge = document.createElement("span");
  badge.className = `status-badge ${className}`;
  badge.textContent = text;
  return badge;
}

function renderVisits() {
  const query = searchInput.value.trim().toLocaleLowerCase("es");
  const filtered = visits.filter((visit) => {
    const searchable = [
      visit.name,
      visit.address,
      visit.phone,
      visit.vendedor?.nombre,
      visit.vendedor?.email,
    ].join(" ").toLocaleLowerCase("es");
    return searchable.includes(query);
  });

  countElement.textContent = `${filtered.length} ${filtered.length === 1 ? "visita" : "visitas"}`;
  tableBody.replaceChildren();

  if (filtered.length === 0) {
    const row = document.createElement("tr");
    const cell = document.createElement("td");
    cell.colSpan = 8;
    cell.className = "table-empty";
    cell.textContent = visits.length ? "No hay resultados para esa búsqueda." : "Todavía no hay visitas registradas.";
    row.appendChild(cell);
    tableBody.appendChild(row);
    return;
  }

  filtered.forEach((visit) => {
    const row = document.createElement("tr");
    addCell(row, visit.name, "table-business");
    addCell(row, visit.address);
    addCell(row, visit.vendedor?.nombre || visit.vendedor?.email || "Sin asignar");

    const phoneCell = document.createElement("td");
    if (visit.phone) {
      const phoneLink = document.createElement("a");
      phoneLink.href = `tel:${visit.phone.replace(/[^\d+]/g, "")}`;
      phoneLink.textContent = visit.phone;
      phoneCell.appendChild(phoneLink);
    } else {
      phoneCell.textContent = "—";
    }
    row.appendChild(phoneCell);

    const interestCell = document.createElement("td");
    const interest = visit.interested === true
      ? ["Sí", "interest-yes"]
      : visit.interested === false
        ? ["No", "interest-no"]
        : ["Sin indicar", "interest-unknown"];
    interestCell.appendChild(createBadge(interest[0], interest[1]));
    row.appendChild(interestCell);

    const statusCell = document.createElement("td");
    statusCell.appendChild(createBadge(formatStatus(visit.status), `status-${visit.status || "no_interesado"}`));
    row.appendChild(statusCell);

    addCell(row, formatDate(visit.created_at));

    const actionsCell = document.createElement("td");
    const actions = document.createElement("div");
    actions.className = "table-actions";

    const editButton = document.createElement("button");
    editButton.type = "button";
    editButton.className = "table-action";
    editButton.dataset.action = "edit";
    editButton.dataset.id = visit.id;
    editButton.textContent = "Editar";
    editButton.disabled =
      visit.vendedor_id !== currentUserId && currentUserRole !== "admin";
    editButton.title = editButton.disabled
      ? "Solo quien registró la visita o un administrador puede editarla"
      : "Editar visita";
    actions.appendChild(editButton);

    const deleteButton = document.createElement("button");
    deleteButton.type = "button";
    deleteButton.className = "table-action table-action-danger";
    deleteButton.dataset.action = "delete";
    deleteButton.dataset.id = visit.id;
    deleteButton.textContent = "Borrar";
    deleteButton.disabled =
      visit.vendedor_id !== currentUserId && currentUserRole !== "admin";
    deleteButton.title = deleteButton.disabled
      ? "Solo quien registró la visita o un administrador puede borrarla"
      : "Borrar visita";
    actions.appendChild(deleteButton);

    actionsCell.appendChild(actions);
    row.appendChild(actionsCell);
    tableBody.appendChild(row);
  });
}

async function loadVisits() {
  visits = await fetchVisits();
  renderVisits();
}

async function initialize() {
  try {
    const session = await requireAuth();
    if (!session) return;
    currentUserId = session.user.id;
    const profile = await getCurrentProfile();
    currentUserRole = profile?.rol || null;

    await loadVisits();
  } catch (error) {
    showToast(error.message || "No fue posible cargar las visitas", "error");
    const row = document.createElement("tr");
    const cell = document.createElement("td");
    cell.colSpan = 8;
    cell.className = "table-empty";
    cell.textContent = "No se pudieron cargar las visitas. Revisá la conexión e intentá de nuevo.";
    row.appendChild(cell);
    tableBody.replaceChildren(row);
  }

  searchInput.addEventListener("input", renderVisits);
  tableBody.addEventListener("click", async (event) => {
    const button = event.target.closest("button[data-action]");
    if (!button || button.disabled) return;

    const visit = visits.find((item) => item.id === button.dataset.id);
    if (!visit) return;

    if (button.dataset.action === "edit") {
      window.location.href = `./index.html?edit=${encodeURIComponent(visit.id)}`;
      return;
    }

    if (button.dataset.action === "delete") {
      if (!window.confirm(`¿Borrar la visita de "${visit.name}"?`)) return;
      button.disabled = true;
      try {
        await deleteVisit(visit.id);
        await loadVisits();
        showToast("Visita borrada", "success");
      } catch (error) {
        showToast(error.message || "No se pudo borrar la visita", "error");
        button.disabled = false;
      }
    }
  });

  document.getElementById("logout-button").addEventListener("click", async () => {
    try {
      await signOut();
    } catch (error) {
      showToast(error.message || "No fue posible cerrar sesión", "error");
    }
  });
}

initialize();
