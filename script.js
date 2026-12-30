"use strict";

import * as db from "./db.js";

/* =========================================================
   State
   ========================================================= */
const state = {
  role: "user",
  headers: [],
  notes: [],
  activeNoteId: null,
  draftNote: null,
  hasUnsavedChanges: false,
  openHeaderIds: new Set(),
  activeTextEditor: null,
  editingHeaderId: null,
  editingHeaderPhoto: "",
  menuHeaderId: null,
  menuTriggerEl: null,
  pendingConfirmAction: null,
  pendingPhotoBlockId: null,
};

function isAdmin() {
  return state.role === "admin";
}

const BADGE_COLORS = [
  "linear-gradient(135deg, #6366f1, #8b5cf6)",
  "linear-gradient(135deg, #0ea5e9, #2563eb)",
  "linear-gradient(135deg, #10b981, #059669)",
  "linear-gradient(135deg, #f59e0b, #d97706)",
  "linear-gradient(135deg, #ef4444, #dc2626)",
  "linear-gradient(135deg, #ec4899, #db2777)",
];

function getHeaderGradient(name) {
  let hash = 0;
  for (let i = 0; i < name.length; i++) {
    hash = (hash * 31 + name.charCodeAt(i)) | 0;
  }
  return BADGE_COLORS[Math.abs(hash) % BADGE_COLORS.length];
}

function createHeaderThumb(header, className) {
  if (header.photo) {
    const img = document.createElement("img");
    img.className = className;
    img.src = header.photo;
    img.alt = "";
    return img;
  }
  const badge = document.createElement("span");
  badge.className = className;
  badge.style.background = getHeaderGradient(header.name || "N");
  badge.textContent = (header.name || "N").slice(0, 2).toUpperCase();
  badge.setAttribute("aria-hidden", "true");
  return badge;
}

/* =========================================================
   DOM References
   ========================================================= */
const sidebar = document.getElementById("sidebar");
const sidebarBackdrop = document.getElementById("sidebar-backdrop");
const menuToggle = document.getElementById("menu-toggle");
const networkBadge = document.getElementById("network-badge");
const mobileNetworkBadge = document.getElementById("mobile-network-badge");

const navDashboard = document.getElementById("nav-dashboard");
const headersNavList = document.getElementById("headers-nav-list");
const btnSidebarNewNote = document.getElementById("btn-sidebar-new-note");
const btnExport = document.getElementById("btn-export");
const btnImport = document.getElementById("btn-import");
const importFileInput = document.getElementById("import-file-input");

const headerActionsMenu = document.getElementById("header-actions-menu");
const menuAddNote = document.getElementById("menu-add-note");
const menuEditHeader = document.getElementById("menu-edit-header");
const menuDeleteHeader = document.getElementById("menu-delete-header");

const themeToggle = document.getElementById("theme-toggle");
const quickTips = document.getElementById("quick-tips");
const btnDismissTips = document.getElementById("btn-dismiss-tips");

const dashboardView = document.getElementById("dashboard-view");
const editorView = document.getElementById("editor-view");
const searchInput = document.getElementById("search-input");
const searchResultsSection = document.getElementById("search-results-section");
const searchResultsGrid = document.getElementById("search-results-grid");
const categoriesGrid = document.getElementById("categories-grid");

const btnBackDashboard = document.getElementById("btn-back-dashboard");
const editorHeaderBadge = document.getElementById("editor-header-badge");
const saveStatus = document.getElementById("save-status");
const btnSaveNote = document.getElementById("btn-save-note");
const btnDeleteNote = document.getElementById("btn-delete-note");
const noteTitleInput = document.getElementById("note-title-input");
const blocksContainer = document.getElementById("blocks-container");

const styleToolbar = document.getElementById("style-toolbar");
const tbBlockFormat = document.getElementById("tb-block-format");
const tbFontSize = document.getElementById("tb-font-size");
const tbTextColor = document.getElementById("tb-text-color");
const tbHighlightColor = document.getElementById("tb-highlight-color");

const btnAddText = document.getElementById("btn-add-text");
const btnAddCode = document.getElementById("btn-add-code");
const btnAddPhoto = document.getElementById("btn-add-photo");
const photoUploadInput = document.getElementById("photo-upload-input");

const headerDialog = document.getElementById("header-dialog");
const headerDialogTitle = document.getElementById("header-dialog-title");
const headerNameInput = document.getElementById("header-name-input");
const headerDescInput = document.getElementById("header-desc-input");
const headerPhotoPreviewBox = document.getElementById("header-photo-preview-box");
const btnChooseHeaderPhoto = document.getElementById("btn-choose-header-photo");
const btnRemoveHeaderPhoto = document.getElementById("btn-remove-header-photo");
const headerPhotoInput = document.getElementById("header-photo-input");

const noteDialog = document.getElementById("note-dialog");
const newNoteHeaderSelect = document.getElementById("new-note-header-select");
const newNoteTitleInput = document.getElementById("new-note-title-input");

const confirmDialog = document.getElementById("confirm-dialog");
const confirmDialogMessage = document.getElementById("confirm-dialog-message");
const roleBadge = document.getElementById("role-badge");
const btnLogoutAdmin = document.getElementById("btn-logout-admin");
const btnSwitchAcc = document.getElementById("btn-switch-acc");
const avatarMenuTrigger = document.getElementById("avatar-menu-trigger");
const avatarMenu = document.getElementById("avatar-menu");
const menuSwitchAdmin = document.getElementById("menu-switch-admin");
const menuSwitchUser = document.getElementById("menu-switch-user");
const avatarMenuSep = document.getElementById("avatar-menu-sep");
const menuLogoutAdmin = document.getElementById("menu-logout-admin");
const toastEl = document.getElementById("toast");

/* =========================================================
   Theme Toggle (Light / Dark Mode)
   ========================================================= */
function getSystemDark() {
  return window.matchMedia("(prefers-color-scheme: dark)").matches;
}

function getRenderedScheme() {
  const meta = document.querySelector('meta[name="color-scheme"]');
  const val = meta?.content || "light dark";
  if (val === "dark" || val === "light") return val;
  return getSystemDark() ? "dark" : "light";
}

themeToggle.addEventListener("click", () => {
  const target = getRenderedScheme() === "dark" ? "light" : "dark";
  const systemScheme = getSystemDark() ? "dark" : "light";
  const meta = document.querySelector('meta[name="color-scheme"]');

  if (target === systemScheme) {
    try {
      localStorage.removeItem("color-scheme");
    } catch {}
    if (meta) meta.content = "light dark";
  } else {
    try {
      localStorage.setItem("color-scheme", target);
    } catch {}
    if (meta) meta.content = target;
  }
});

window.addEventListener("storage", (e) => {
  if (e.key === "color-scheme") {
    const meta = document.querySelector('meta[name="color-scheme"]');
    if (meta) meta.content = e.newValue ?? "light dark";
  }
});

/* Quick Tips */
try {
  if (localStorage.getItem("devnotes-hide-tips") === "1") {
    quickTips.hidden = true;
  }
} catch {}

btnDismissTips.addEventListener("click", () => {
  quickTips.hidden = true;
  try {
    localStorage.setItem("devnotes-hide-tips", "1");
  } catch {}
});

/* =========================================================
   Sanitizer (Strict DOM Allowlist -> DocumentFragment)
   ========================================================= */
const ALLOWED_TAGS = new Set([
  "P", "B", "I", "U", "S", "STRONG", "EM", "SPAN",
  "H1", "H2", "H3", "UL", "OL", "LI", "BR", "DIV", "BLOCKQUOTE", "CODE"
]);
const ALLOWED_CLASS_PREFIXES = ["fs-", "tc-", "hl-"];
const ALLOWED_ALIGN = new Set(["left", "center", "right", "justify"]);

function sanitizeToFragment(rawHtml) {
  const parser = new DOMParser();
  const doc = parser.parseFromString(rawHtml || "", "text/html");
  const fragment = document.createDocumentFragment();

  function cleanNode(node) {
    if (node.nodeType === Node.TEXT_NODE) {
      return document.createTextNode(node.textContent);
    }
    if (node.nodeType !== Node.ELEMENT_NODE) {
      return null;
    }
    if (!ALLOWED_TAGS.has(node.tagName)) {
      if (node.tagName === "SCRIPT" || node.tagName === "STYLE") return null;
      const wrapper = document.createDocumentFragment();
      for (const child of node.childNodes) {
        const cleaned = cleanNode(child);
        if (cleaned) wrapper.appendChild(cleaned);
      }
      return wrapper;
    }

    const el = document.createElement(node.tagName.toLowerCase());
    if (node.classList.length > 0) {
      const safeClasses = [...node.classList].filter((cls) =>
        ALLOWED_CLASS_PREFIXES.some((prefix) => cls.startsWith(prefix))
      );
      if (safeClasses.length > 0) {
        el.className = safeClasses.join(" ");
      }
    }
    if (node.style && node.style.textAlign && ALLOWED_ALIGN.has(node.style.textAlign)) {
      el.style.textAlign = node.style.textAlign;
    }
    for (const child of node.childNodes) {
      const cleaned = cleanNode(child);
      if (cleaned) el.appendChild(cleaned);
    }
    return el;
  }

  for (const child of doc.body.childNodes) {
    const cleaned = cleanNode(child);
    if (cleaned) fragment.appendChild(cleaned);
  }
  return fragment;
}

function getPlainTextFromHtml(html) {
  const frag = sanitizeToFragment(html);
  const div = document.createElement("div");
  div.appendChild(frag);
  return div.textContent || "";
}

/* =========================================================
   Toast & Network Status
   ========================================================= */
let toastTimer = null;
function showToast(message) {
  toastEl.textContent = message;
  toastEl.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    toastEl.classList.remove("show");
  }, 2400);
}

function updateNetworkStatus() {
  const online = navigator.onLine;
  for (const badge of [networkBadge, mobileNetworkBadge]) {
    if (!badge) continue;
    badge.textContent = online ? "Online" : "Offline";
    badge.classList.toggle("offline", !online);
  }
}

/* =========================================================
   Service Worker Registration
   ========================================================= */
async function registerServiceWorker() {
  if (!("serviceWorker" in navigator)) return;
  try {
    await navigator.serviceWorker.register("./sw.js");
  } catch (err) {
    console.warn("Service worker registration failed:", err);
  }
}

/* =========================================================
   Mobile Sidebar Drawer
   ========================================================= */
function setMobileSidebar(open) {
  sidebar.classList.toggle("open", open);
  sidebarBackdrop.classList.toggle("open", open);
  sidebarBackdrop.hidden = !open;
  menuToggle.setAttribute("aria-expanded", String(open));
}

menuToggle.addEventListener("click", () => {
  const isOpen = sidebar.classList.contains("open");
  setMobileSidebar(!isOpen);
});

sidebarBackdrop.addEventListener("click", () => setMobileSidebar(false));

/* =========================================================
   SVG Helpers (Modern Chevron & Three-dot)
   ========================================================= */
function createChevronSvg(className = "chevron-icon") {
  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  svg.setAttribute("class", className);
  svg.setAttribute("viewBox", "0 0 24 24");
  svg.setAttribute("fill", "none");
  svg.setAttribute("stroke", "currentColor");
  svg.setAttribute("stroke-width", "2.2");
  svg.setAttribute("stroke-linecap", "round");
  svg.setAttribute("stroke-linejoin", "round");
  svg.setAttribute("aria-hidden", "true");
  const path = document.createElementNS("http://www.w3.org/2000/svg", "polyline");
  path.setAttribute("points", "6 9 12 15 18 9");
  svg.appendChild(path);
  return svg;
}

function createMoreDotsSvg() {
  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  svg.setAttribute("width", "15");
  svg.setAttribute("height", "15");
  svg.setAttribute("viewBox", "0 0 24 24");
  svg.setAttribute("fill", "currentColor");
  svg.setAttribute("aria-hidden", "true");
  for (const cy of [5, 12, 19]) {
    const c = document.createElementNS("http://www.w3.org/2000/svg", "circle");
    c.setAttribute("cx", "12");
    c.setAttribute("cy", String(cy));
    c.setAttribute("r", "2");
    svg.appendChild(c);
  }
  return svg;
}

function createRightChevronSvg() {
  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  svg.setAttribute("width", "16");
  svg.setAttribute("height", "16");
  svg.setAttribute("viewBox", "0 0 24 24");
  svg.setAttribute("fill", "none");
  svg.setAttribute("stroke", "currentColor");
  svg.setAttribute("stroke-width", "2.2");
  svg.setAttribute("stroke-linecap", "round");
  svg.setAttribute("stroke-linejoin", "round");
  svg.setAttribute("aria-hidden", "true");
  const path = document.createElementNS("http://www.w3.org/2000/svg", "polyline");
  path.setAttribute("points", "9 18 15 12 9 6");
  svg.appendChild(path);
  return svg;
}

/* =========================================================
   Header Actions Popover Menu
   ========================================================= */
function openHeaderMenu(headerId, triggerEl) {
  state.menuHeaderId = headerId;
  state.menuTriggerEl = triggerEl;

  try {
    headerActionsMenu.showPopover({ source: triggerEl });
  } catch {
    headerActionsMenu.showPopover();
  }

  // Fallback positioning when CSS anchor positioning is unavailable
  if (!CSS.supports("position-area", "block-end")) {
    const rect = triggerEl.getBoundingClientRect();
    headerActionsMenu.style.position = "fixed";
    headerActionsMenu.style.top = `${Math.min(rect.bottom + 4, window.innerHeight - 140)}px`;
    headerActionsMenu.style.left = `${Math.min(rect.left, window.innerWidth - 180)}px`;
  }
}

headerActionsMenu.addEventListener("toggle", (e) => {
  if (state.menuTriggerEl) {
    state.menuTriggerEl.setAttribute("aria-expanded", String(e.newState === "open"));
    if (e.newState === "closed") {
      state.menuTriggerEl = null;
    }
  }
});

menuAddNote.addEventListener("click", () => {
  const headerId = state.menuHeaderId;
  headerActionsMenu.hidePopover();
  if (headerId) openNewNoteDialog(headerId);
});

menuEditHeader.addEventListener("click", () => {
  const header = state.headers.find((h) => h.id === state.menuHeaderId);
  headerActionsMenu.hidePopover();
  if (header) openHeaderDialog(header);
});

menuDeleteHeader.addEventListener("click", () => {
  const header = state.headers.find((h) => h.id === state.menuHeaderId);
  headerActionsMenu.hidePopover();
  if (header) confirmDeleteHeader(header);
});

/* =========================================================
   Data Loading & Rendering
   ========================================================= */
async function loadData() {
  await db.seedIfEmpty();
  const [headers, notes] = await Promise.all([db.getAllHeaders(), db.getAllNotes()]);
  state.headers = headers;
  state.notes = notes;
  renderSidebar();
  renderDashboard();
  if (state.activeNoteId) {
    const exists = state.notes.find((n) => n.id === state.activeNoteId);
    if (!exists) {
      showDashboard();
    }
  }
}

function renderSidebar() {
  navDashboard.classList.toggle("active", !state.activeNoteId);
  const notesByHeader = Object.groupBy(state.notes, (n) => n.headerId);

  const fragment = document.createDocumentFragment();
  for (const header of state.headers) {
    const headerNotes = (notesByHeader[header.id] ?? []).toSorted(
      (a, b) => (a.createdAt ?? 0) - (b.createdAt ?? 0)
    );
    const isOpen =
      state.openHeaderIds.has(header.id) ||
      headerNotes.some((n) => n.id === state.activeNoteId);

    const dropdown = document.createElement("div");
    dropdown.className = `nav-dropdown${isOpen ? " open" : ""}`;

    const row = document.createElement("div");
    row.className = "dropdown-row";

    const toggleBtn = document.createElement("button");
    toggleBtn.type = "button";
    toggleBtn.className = "dropdown-btn";
    toggleBtn.setAttribute("aria-expanded", String(isOpen));

    const thumb = createHeaderThumb(header, "nav-header-thumb");

    const label = document.createElement("span");
    label.className = "dropdown-label";
    label.textContent = header.name;

    const chevron = createChevronSvg("chevron-icon");

    toggleBtn.append(thumb, label, chevron);
    toggleBtn.addEventListener("click", () => {
      if (state.openHeaderIds.has(header.id)) {
        state.openHeaderIds.delete(header.id);
      } else {
        state.openHeaderIds.add(header.id);
      }
      renderSidebar();
    });

    if (isAdmin()) {
      const moreBtn = document.createElement("button");
      moreBtn.type = "button";
      moreBtn.className = "header-more-btn";
      moreBtn.setAttribute("aria-haspopup", "menu");
      moreBtn.setAttribute("aria-expanded", "false");
      moreBtn.setAttribute("aria-label", `Actions for ${header.name}`);
      moreBtn.title = "Header actions";
      moreBtn.appendChild(createMoreDotsSvg());
      moreBtn.addEventListener("click", (e) => {
        e.stopPropagation();
        openHeaderMenu(header.id, moreBtn);
      });
      row.append(toggleBtn, moreBtn);
    } else {
      row.append(toggleBtn);
    }

    const content = document.createElement("div");
    content.className = "dropdown-content";

    if (headerNotes.length === 0) {
      const empty = document.createElement("div");
      empty.className = "empty-subnotes";
      empty.textContent = "No notes yet";
      content.appendChild(empty);
    } else {
      for (const note of headerNotes) {
        const noteBtn = document.createElement("button");
        noteBtn.type = "button";
        noteBtn.className = `note-nav-item${note.id === state.activeNoteId ? " active" : ""}`;
        noteBtn.textContent = note.title || "Untitled Note";
        noteBtn.addEventListener("click", () => {
          openNote(note.id);
          setMobileSidebar(false);
        });
        content.appendChild(noteBtn);
      }
    }

    dropdown.append(row, content);
    fragment.appendChild(dropdown);
  }

  headersNavList.replaceChildren(fragment);
}

function renderDashboard() {
  const notesByHeader = Object.groupBy(state.notes, (n) => n.headerId);
  const fragment = document.createDocumentFragment();

  for (const header of state.headers) {
    const headerNotes = notesByHeader[header.id] ?? [];
    const card = document.createElement("button");
    card.type = "button";
    card.className = "category-card";

    const photoBox = document.createElement("div");
    photoBox.className = "card-photo-box";
    if (header.photo) {
      const img = document.createElement("img");
      img.src = header.photo;
      img.alt = "";
      photoBox.appendChild(img);
    } else {
      photoBox.style.background = getHeaderGradient(header.name || "N");
      photoBox.textContent = (header.name || "N").slice(0, 2).toUpperCase();
    }

    const body = document.createElement("div");
    body.className = "card-body";

    const h3 = document.createElement("h3");
    h3.textContent = header.name;

    const p = document.createElement("p");
    p.textContent = header.description || "Custom note header";

    const meta = document.createElement("span");
    meta.className = "category-meta";
    meta.textContent = `📄 ${headerNotes.length} ${headerNotes.length === 1 ? "note" : "notes"}`;

    body.append(h3, p, meta);

    const arrow = document.createElement("span");
    arrow.className = "card-arrow";
    arrow.appendChild(createRightChevronSvg());

    card.append(photoBox, body, arrow);
    card.addEventListener("click", () => {
      state.openHeaderIds.add(header.id);
      if (headerNotes.length > 0) {
        openNote(headerNotes[0].id);
      } else if (isAdmin()) {
        openNewNoteDialog(header.id);
      } else {
        showToast("No notes in this header yet");
      }
    });
    fragment.appendChild(card);
  }

  if (isAdmin()) {
    const addCard = document.createElement("button");
    addCard.type = "button";
    addCard.className = "category-card add-card";

    const plusCircle = document.createElement("span");
    plusCircle.className = "add-card-plus";
    plusCircle.textContent = "+";
    plusCircle.setAttribute("aria-hidden", "true");

    const addTitle = document.createElement("span");
    addTitle.className = "add-card-title";
    addTitle.textContent = "Create Custom Header";

    const addSub = document.createElement("span");
    addSub.className = "add-card-sub";
    addSub.textContent = "Add header name & photo";

    addCard.append(plusCircle, addTitle, addSub);
    addCard.addEventListener("click", () => openHeaderDialog());
    fragment.appendChild(addCard);
  }

  categoriesGrid.replaceChildren(fragment);
  handleSearch();
}

function handleSearch() {
  const query = searchInput.value.trim().toLowerCase();
  if (!query) {
    searchResultsSection.hidden = true;
    searchResultsGrid.replaceChildren();
    return;
  }

  const headerMap = new Map(state.headers.map((h) => [h.id, h]));
  const matches = state.notes.filter((note) => {
    const hdr = headerMap.get(note.headerId);
    const headerName = (hdr?.name || "").toLowerCase();
    if ((note.title || "").toLowerCase().includes(query)) return true;
    if (headerName.includes(query)) return true;
    return (note.blocks || []).some((b) => {
      if (b.type === "text") return getPlainTextFromHtml(b.html).toLowerCase().includes(query);
      if (b.type === "code") return (b.code || "").toLowerCase().includes(query) || (b.caption || "").toLowerCase().includes(query);
      if (b.type === "image") return (b.caption || "").toLowerCase().includes(query);
      return false;
    });
  });

  const fragment = document.createDocumentFragment();
  if (matches.length === 0) {
    const empty = document.createElement("p");
    empty.textContent = `No notes matching "${searchInput.value.trim()}".`;
    fragment.appendChild(empty);
  } else {
    for (const note of matches) {
      const hdr = headerMap.get(note.headerId);
      const card = document.createElement("button");
      card.type = "button";
      card.className = "category-card";

      const photoBox = document.createElement("div");
      photoBox.className = "card-photo-box";
      if (hdr?.photo) {
        const img = document.createElement("img");
        img.src = hdr.photo;
        img.alt = "";
        photoBox.appendChild(img);
      } else {
        photoBox.style.background = getHeaderGradient(hdr?.name || "N");
        photoBox.textContent = (hdr?.name || "N").slice(0, 2).toUpperCase();
      }

      const body = document.createElement("div");
      body.className = "card-body";

      const h3 = document.createElement("h3");
      h3.textContent = note.title || "Untitled Note";

      const p = document.createElement("p");
      p.textContent = hdr?.name || "Note";

      body.append(h3, p);

      const arrow = document.createElement("span");
      arrow.className = "card-arrow";
      arrow.appendChild(createRightChevronSvg());

      card.append(photoBox, body, arrow);
      card.addEventListener("click", () => openNote(note.id));
      fragment.appendChild(card);
    }
  }

  searchResultsGrid.replaceChildren(fragment);
  searchResultsSection.hidden = false;
}

searchInput.addEventListener("input", handleSearch);

/* =========================================================
   Views & Note Editor
   ========================================================= */
function showDashboard() {
  state.activeNoteId = null;
  state.draftNote = null;
  state.hasUnsavedChanges = false;
  state.activeTextEditor = null;
  dashboardView.hidden = false;
  editorView.hidden = true;
  renderSidebar();
  renderDashboard();
}

navDashboard.addEventListener("click", () => {
  showDashboard();
  setMobileSidebar(false);
});
btnBackDashboard.addEventListener("click", showDashboard);

function openNote(noteId) {
  const note = state.notes.find((n) => n.id === noteId);
  if (!note) return;

  state.activeNoteId = note.id;
  state.draftNote = structuredClone(note);
  state.hasUnsavedChanges = false;
  state.openHeaderIds.add(note.headerId);
  dashboardView.hidden = true;
  editorView.hidden = false;

  const header = state.headers.find((h) => h.id === note.headerId);
  editorHeaderBadge.textContent = header ? header.name : "Note";
  noteTitleInput.value = state.draftNote.title || "";
  noteTitleInput.readOnly = !isAdmin();
  saveStatus.textContent = "Saved";
  saveStatus.classList.remove("unsaved");

  renderSidebar();
  renderBlocks(state.draftNote);
}

function getActiveNote() {
  return state.draftNote;
}

function scheduleSave() {
  if (!isAdmin() || !state.draftNote) return;
  state.hasUnsavedChanges = true;
  saveStatus.textContent = "Unsaved changes";
  saveStatus.classList.add("unsaved");
}

async function saveCurrentNote() {
  if (!isAdmin() || !state.draftNote) return;
  saveStatus.textContent = "Saving...";
  saveStatus.classList.remove("unsaved");
  const saved = await db.saveNote(state.draftNote);
  const idx = state.notes.findIndex((n) => n.id === saved.id);
  if (idx !== -1) state.notes[idx] = saved;
  state.draftNote = structuredClone(saved);
  state.hasUnsavedChanges = false;
  saveStatus.textContent = "Saved";
  renderSidebar();
  showToast("Note saved to IndexedDB");
}

btnSaveNote.addEventListener("click", saveCurrentNote);

document.addEventListener("keydown", (e) => {
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "s") {
    if (isAdmin() && !editorView.hidden && state.draftNote) {
      e.preventDefault();
      saveCurrentNote();
    }
  }
});

noteTitleInput.addEventListener("input", () => {
  const note = getActiveNote();
  if (!note) return;
  note.title = noteTitleInput.value;
  scheduleSave();
});

btnDeleteNote.addEventListener("click", () => {
  const note = getActiveNote();
  if (!note) return;
  confirmDialogMessage.textContent = `Delete note "${note.title || "Untitled Note"}"? This cannot be undone.`;
  state.pendingConfirmAction = async () => {
    await db.deleteNote(note.id);
    state.notes = state.notes.filter((n) => n.id !== note.id);
    showToast("Note deleted");
    showDashboard();
  };
  confirmDialog.showModal();
});

/* =========================================================
   Blocks Rendering (Text, Code, Photo)
   ========================================================= */
function renderBlocks(note) {
  const fragment = document.createDocumentFragment();
  const blocks = note.blocks || [];

  blocks.forEach((block, index) => {
    const card = document.createElement("article");
    card.className = "note-block";
    card.dataset.blockId = block.id;

    const header = document.createElement("div");
    header.className = "block-header";

    const controls = document.createElement("div");
    controls.className = "block-controls";

    const upBtn = document.createElement("button");
    upBtn.type = "button";
    upBtn.className = "block-ctrl-btn";
    upBtn.textContent = "↑";
    upBtn.title = "Move block up";
    upBtn.disabled = index === 0;
    upBtn.addEventListener("click", () => moveBlock(index, -1));

    const downBtn = document.createElement("button");
    downBtn.type = "button";
    downBtn.className = "block-ctrl-btn";
    downBtn.textContent = "↓";
    downBtn.title = "Move block down";
    downBtn.disabled = index === blocks.length - 1;
    downBtn.addEventListener("click", () => moveBlock(index, 1));

    const delBtn = document.createElement("button");
    delBtn.type = "button";
    delBtn.className = "block-ctrl-btn danger";
    delBtn.textContent = "Remove";
    delBtn.addEventListener("click", () => removeBlock(index));

    controls.append(upBtn, downBtn, delBtn);
    header.append(controls);
    card.appendChild(header);

    if (block.type === "text") {
      card.appendChild(buildTextBlock(block));
    } else if (block.type === "code") {
      card.appendChild(buildCodeBlock(block));
    } else if (block.type === "image") {
      card.appendChild(buildPhotoBlock(block));
    }

    fragment.appendChild(card);
  });

  blocksContainer.replaceChildren(fragment);
}

function buildTextBlock(block) {
  const editor = document.createElement("div");
  editor.className = "text-editor";
  editor.contentEditable = isAdmin() ? "true" : "false";
  editor.setAttribute("role", isAdmin() ? "textbox" : "article");
  if (isAdmin()) {
    editor.setAttribute("aria-multiline", "true");
  }
  editor.setAttribute("aria-label", "Note text block");
  editor.replaceChildren(sanitizeToFragment(block.html || ""));

  if (isAdmin()) {
    editor.addEventListener("focus", () => {
      state.activeTextEditor = editor;
      syncToolbarState();
    });

    editor.addEventListener("input", () => {
      block.html = editor.innerHTML;
      scheduleSave();
    });

    editor.addEventListener("keyup", syncToolbarState);
    editor.addEventListener("mouseup", syncToolbarState);
  }

  return editor;
}

/* =========================================================
   Lightweight Offline Syntax Highlighter (Safe DOM Nodes)
   ========================================================= */
function highlightCodeToElement(codeEl, codeText) {
  const tokenRegex =
    /(\/\/.*$|\/\*[\s\S]*?\*\/|#.*$|--.*$|"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|`(?:\\.|[^`\\])*`|\b(?:const|let|var|function|return|if|else|for|while|class|import|export|from|async|await|try|catch|using|namespace|public|private|static|void|int|string|bool|def|print|SELECT|FROM|WHERE|JOIN|INSERT|UPDATE|DELETE|CREATE|TABLE|true|false|null|None)\b|\b\d+(?:\.\d+)?\b)/gm;

  const frag = document.createDocumentFragment();
  let lastIndex = 0;
  let match;

  while ((match = tokenRegex.exec(codeText)) !== null) {
    if (match.index > lastIndex) {
      frag.appendChild(document.createTextNode(codeText.slice(lastIndex, match.index)));
    }
    const tok = match[0];
    const span = document.createElement("span");
    if (tok.startsWith("//") || tok.startsWith("/*") || tok.startsWith("#") || tok.startsWith("--")) {
      span.className = "tok-com";
    } else if (tok.startsWith('"') || tok.startsWith("'") || tok.startsWith("`")) {
      span.className = "tok-str";
    } else if (/^\d/.test(tok)) {
      span.className = "tok-num";
    } else {
      span.className = "tok-kw";
    }
    span.textContent = tok;
    frag.appendChild(span);
    lastIndex = tokenRegex.lastIndex;
  }

  if (lastIndex < codeText.length) {
    frag.appendChild(document.createTextNode(codeText.slice(lastIndex)));
  }
  codeEl.replaceChildren(frag);
}

function buildCodeBlock(block) {
  const wrap = document.createElement("div");

  const metaRow = document.createElement("div");
  metaRow.className = "code-meta-row";

  const langSelect = document.createElement("select");
  langSelect.className = "tb-select";
  langSelect.setAttribute("aria-label", "Programming language");
  const languages = ["javascript", "csharp", "python", "html", "css", "sql", "bash", "json"];
  for (const lang of languages) {
    const opt = document.createElement("option");
    opt.value = lang;
    opt.textContent = lang.toUpperCase();
    langSelect.appendChild(opt);
  }
  langSelect.value = block.language || "javascript";
  langSelect.addEventListener("change", () => {
    block.language = langSelect.value;
    scheduleSave();
  });

  const captionInput = document.createElement("input");
  captionInput.type = "text";
  captionInput.className = "code-caption-input";
  captionInput.placeholder = "Code example title or description...";
  captionInput.value = block.caption || "";
  captionInput.addEventListener("input", () => {
    block.caption = captionInput.value;
    scheduleSave();
  });

  const modeBtn = document.createElement("button");
  modeBtn.type = "button";
  modeBtn.className = "block-ctrl-btn";
  modeBtn.textContent = "Preview";

  if (isAdmin()) {
    metaRow.append(langSelect, captionInput, modeBtn);
  } else {
    const langBadge = document.createElement("span");
    langBadge.className = "code-lang-badge";
    langBadge.textContent = (block.language || "javascript").toUpperCase();
    metaRow.appendChild(langBadge);
    if (block.caption) {
      const capText = document.createElement("span");
      capText.className = "code-caption-text";
      capText.textContent = block.caption;
      metaRow.appendChild(capText);
    }
  }

  const codeWrapper = document.createElement("div");
  codeWrapper.className = "code-wrapper";

  const codeId = `code_${block.id}`;
  const textarea = document.createElement("textarea");
  textarea.id = codeId;
  textarea.className = "code-textarea";
  textarea.placeholder = "Write or paste code example...";
  textarea.value = block.code || "";
  textarea.spellcheck = false;

  textarea.addEventListener("input", () => {
    block.code = textarea.value;
    scheduleSave();
  });

  textarea.addEventListener("keydown", (e) => {
    if (e.key === "Tab") {
      e.preventDefault();
      const start = textarea.selectionStart;
      const end = textarea.selectionEnd;
      textarea.value = `${textarea.value.slice(0, start)}  ${textarea.value.slice(end)}`;
      textarea.selectionStart = textarea.selectionEnd = start + 2;
      block.code = textarea.value;
      scheduleSave();
    }
  });

  const pre = document.createElement("pre");
  pre.className = "code-pre";
  pre.setAttribute("role", "region");
  pre.setAttribute("aria-label", block.caption || "Code example");
  pre.tabIndex = 0;
  pre.hidden = true;

  const codeEl = document.createElement("code");
  codeEl.id = `${codeId}_preview`;
  pre.appendChild(codeEl);

  const copyWrap = document.createElement("span");
  copyWrap.className = "copy";

  const copyBtn = document.createElement("button");
  copyBtn.type = "button";
  copyBtn.className = "copy-button";
  copyBtn.setAttribute("command", "--copy");
  copyBtn.setAttribute("commandfor", codeId);
  copyBtn.setAttribute("aria-label", "Copy code example");
  copyBtn.textContent = "Copy";

  const tip = document.createElement("span");
  tip.className = "tip";
  tip.setAttribute("role", "status");

  copyWrap.append(copyBtn, tip);

  modeBtn.addEventListener("click", () => {
    const showingPreview = !pre.hidden;
    if (showingPreview) {
      pre.hidden = true;
      textarea.hidden = false;
      copyBtn.setAttribute("commandfor", codeId);
      modeBtn.textContent = "Preview";
    } else {
      highlightCodeToElement(codeEl, textarea.value);
      textarea.hidden = true;
      pre.hidden = false;
      copyBtn.setAttribute("commandfor", `${codeId}_preview`);
      modeBtn.textContent = "Edit";
    }
  });

  if (!isAdmin()) {
    highlightCodeToElement(codeEl, block.code || "");
    textarea.hidden = true;
    pre.hidden = false;
    copyBtn.setAttribute("commandfor", `${codeId}_preview`);
  }

  codeWrapper.append(textarea, pre, copyWrap);
  wrap.append(metaRow, codeWrapper);
  return wrap;
}

function buildPhotoBlock(block) {
  const wrap = document.createElement("div");

  if (block.dataUrl) {
    const figure = document.createElement("figure");
    figure.className = "photo-figure";

    const img = document.createElement("img");
    img.className = "photo-preview";
    img.src = block.dataUrl;
    img.alt = block.caption || "Attached note photo";
    img.loading = "lazy";

    const figcaption = document.createElement("figcaption");
    if (isAdmin()) {
      const capInput = document.createElement("input");
      capInput.type = "text";
      capInput.className = "photo-caption-input";
      capInput.placeholder = "Add a photo caption...";
      capInput.value = block.caption || "";
      capInput.addEventListener("input", () => {
        block.caption = capInput.value;
        img.alt = capInput.value || "Attached note photo";
        scheduleSave();
      });

      const replaceBtn = document.createElement("button");
      replaceBtn.type = "button";
      replaceBtn.className = "btn-ghost";
      replaceBtn.textContent = "Replace Photo";
      replaceBtn.addEventListener("click", () => {
        state.pendingPhotoBlockId = block.id;
        photoUploadInput.click();
      });

      figcaption.appendChild(capInput);
      figure.append(img, figcaption, replaceBtn);
    } else {
      figure.append(img);
      if (block.caption) {
        figcaption.className = "read-caption-text";
        figcaption.textContent = block.caption;
        figure.append(figcaption);
      }
    }
    wrap.appendChild(figure);
  } else if (isAdmin()) {
    const dropzone = document.createElement("button");
    dropzone.type = "button";
    dropzone.className = "photo-dropzone";
    dropzone.textContent = "Click to choose a photo or drag & drop an image here";
    dropzone.addEventListener("click", () => {
      state.pendingPhotoBlockId = block.id;
      photoUploadInput.click();
    });
    dropzone.addEventListener("dragover", (e) => e.preventDefault());
    dropzone.addEventListener("drop", (e) => {
      e.preventDefault();
      const file = e.dataTransfer?.files?.[0];
      if (file && file.type.startsWith("image/")) {
        attachImageToBlock(block.id, file);
      }
    });
    wrap.appendChild(dropzone);
  }

  return wrap;
}

function moveBlock(index, delta) {
  const note = getActiveNote();
  if (!note) return;
  const target = index + delta;
  if (target < 0 || target >= note.blocks.length) return;
  const [item] = note.blocks.splice(index, 1);
  note.blocks.splice(target, 0, item);
  renderBlocks(note);
  scheduleSave();
}

function removeBlock(index) {
  const note = getActiveNote();
  if (!note) return;
  note.blocks.splice(index, 1);
  renderBlocks(note);
  scheduleSave();
}

btnAddText.addEventListener("click", () => {
  const note = getActiveNote();
  if (!note) return;
  const newBlock = { id: db.generateId("blk"), type: "text", html: "<p></p>" };
  note.blocks.push(newBlock);
  renderBlocks(note);
  scheduleSave();
  const el = blocksContainer.querySelector(`[data-block-id="${newBlock.id}"] .text-editor`);
  el?.focus();
});

btnAddCode.addEventListener("click", () => {
  const note = getActiveNote();
  if (!note) return;
  const newBlock = {
    id: db.generateId("blk"),
    type: "code",
    language: "javascript",
    caption: "",
    code: "",
  };
  note.blocks.push(newBlock);
  renderBlocks(note);
  scheduleSave();
  const el = blocksContainer.querySelector(`[data-block-id="${newBlock.id}"] .code-textarea`);
  el?.focus();
});

btnAddPhoto.addEventListener("click", () => {
  state.pendingPhotoBlockId = null;
  photoUploadInput.click();
});

photoUploadInput.addEventListener("change", () => {
  const file = photoUploadInput.files?.[0];
  photoUploadInput.value = "";
  if (!file || !file.type.startsWith("image/")) return;

  const note = getActiveNote();
  if (!note) return;

  if (state.pendingPhotoBlockId) {
    attachImageToBlock(state.pendingPhotoBlockId, file);
    state.pendingPhotoBlockId = null;
  } else {
    const newBlock = {
      id: db.generateId("blk"),
      type: "image",
      dataUrl: "",
      caption: "",
    };
    note.blocks.push(newBlock);
    attachImageToBlock(newBlock.id, file);
  }
});

function readFileAsDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(file);
  });
}

async function attachImageToBlock(blockId, file) {
  const note = getActiveNote();
  if (!note) return;
  const block = note.blocks.find((b) => b.id === blockId);
  if (!block) return;

  try {
    block.dataUrl = await readFileAsDataUrl(file);
    renderBlocks(note);
    scheduleSave();
    showToast("Photo added (saved offline)");
  } catch {
    showToast("Could not read image file");
  }
}

/* =========================================================
   Copy Button (Invoker Commands + Fallback)
   ========================================================= */
const copyTimers = new WeakMap();
let lastCopyMessage = "";

function reportCopy(button, ok) {
  const tip = button.nextElementSibling;
  clearTimeout(copyTimers.get(button));
  button.removeAttribute("data-copied");
  button.removeAttribute("data-failed");

  let message = ok ? "Copied" : "Copy failed";
  if (message === lastCopyMessage) message += "\u00A0";
  lastCopyMessage = message;

  tip.textContent = "";
  void button.offsetWidth;
  button.setAttribute(ok ? "data-copied" : "data-failed", "");
  requestAnimationFrame(() => {
    tip.textContent = message;
  });

  copyTimers.set(
    button,
    setTimeout(() => {
      button.removeAttribute("data-copied");
      button.removeAttribute("data-failed");
      tip.textContent = "";
    }, 2000)
  );
}

function legacyCopy(text) {
  const previousFocus = document.activeElement;
  const field = Object.assign(document.createElement("textarea"), { value: text });
  field.setAttribute("readonly", "");
  field.style.cssText = "position:fixed;inset-block-start:0;opacity:0";
  document.body.append(field);
  field.select();
  try {
    return document.execCommand("copy");
  } finally {
    field.remove();
    previousFocus?.focus({ preventScroll: true });
  }
}

async function performCopy(button, target) {
  const text = target.matches("input, textarea")
    ? target.value
    : target.innerText.trim();
  if (!text) return;
  try {
    await navigator.clipboard.writeText(text);
    reportCopy(button, true);
  } catch {
    if (legacyCopy(text)) {
      reportCopy(button, true);
    } else {
      reportCopy(button, false);
    }
  }
}

if ("CommandEvent" in window) {
  document.addEventListener(
    "command",
    (event) => {
      if (event.command === "--copy") {
        performCopy(event.source, event.target);
      }
    },
    true
  );
} else {
  document.addEventListener("click", (event) => {
    if (event.defaultPrevented) return;
    const button = event.target.closest('button[command="--copy"]');
    if (!button) return;
    const target = document.getElementById(button.getAttribute("commandfor"));
    if (target) performCopy(button, target);
  });
}

/* =========================================================
   Rich Text & Custom Style Toolbar
   ========================================================= */
function ensureEditorFocus() {
  if (state.activeTextEditor && document.contains(state.activeTextEditor)) {
    state.activeTextEditor.focus();
    return state.activeTextEditor;
  }
  const firstEditor = blocksContainer.querySelector(".text-editor");
  if (firstEditor) {
    firstEditor.focus();
    state.activeTextEditor = firstEditor;
    return firstEditor;
  }
  return null;
}

function wrapSelectionWithClass(className, prefix) {
  const editor = ensureEditorFocus();
  if (!editor) return;
  const sel = window.getSelection();
  if (!sel || sel.rangeCount === 0) return;

  const range = sel.getRangeAt(0);
  if (!editor.contains(range.commonAncestorContainer)) return;

  if (range.collapsed) {
    showToast("Select some text first to apply style");
    return;
  }

  const span = document.createElement("span");
  if (className) span.className = className;

  const extracted = range.extractContents();
  if (prefix) {
    extracted.querySelectorAll("span").forEach((s) => {
      [...s.classList].forEach((c) => {
        if (c.startsWith(prefix)) s.classList.remove(c);
      });
    });
  }
  span.appendChild(extracted);
  range.insertNode(span);
  sel.removeAllRanges();
  const newRange = document.createRange();
  newRange.selectNodeContents(span);
  sel.addRange(newRange);

  syncEditorInput(editor);
}

function syncEditorInput(editor) {
  const blockEl = editor.closest(".note-block");
  const note = getActiveNote();
  if (!blockEl || !note) return;
  const block = note.blocks.find((b) => b.id === blockEl.dataset.blockId);
  if (block) {
    block.html = editor.innerHTML;
    scheduleSave();
  }
}

function syncToolbarState() {
  const cmds = ["bold", "italic", "underline", "strikeThrough"];
  for (const cmd of cmds) {
    const btn = styleToolbar.querySelector(`[data-cmd="${cmd}"]`);
    if (btn) {
      let active = false;
      try {
        active = document.queryCommandState(cmd);
      } catch {
        active = false;
      }
      btn.setAttribute("aria-pressed", String(active));
    }
  }
}

styleToolbar.addEventListener("click", (e) => {
  const btn = e.target.closest("button[data-cmd]");
  if (!btn) return;
  const editor = ensureEditorFocus();
  if (!editor) return;

  const cmd = btn.dataset.cmd;
  document.execCommand(cmd, false, null);
  syncToolbarState();
  syncEditorInput(editor);
});

tbBlockFormat.addEventListener("change", () => {
  const editor = ensureEditorFocus();
  if (!editor) return;
  document.execCommand("formatBlock", false, `<${tbBlockFormat.value}>`);
  syncEditorInput(editor);
});

tbFontSize.addEventListener("change", () => {
  wrapSelectionWithClass(tbFontSize.value, "fs-");
  tbFontSize.value = "";
});

tbTextColor.addEventListener("change", () => {
  wrapSelectionWithClass(tbTextColor.value, "tc-");
  tbTextColor.value = "";
});

tbHighlightColor.addEventListener("change", () => {
  wrapSelectionWithClass(tbHighlightColor.value, "hl-");
  tbHighlightColor.value = "";
});

/* =========================================================
   Modals (Header with Photo, Note, Confirm)
   ========================================================= */
function renderHeaderPhotoPreview() {
  if (state.editingHeaderPhoto) {
    const img = document.createElement("img");
    img.src = state.editingHeaderPhoto;
    img.alt = "Header icon preview";
    headerPhotoPreviewBox.replaceChildren(img);
    btnRemoveHeaderPhoto.hidden = false;
  } else {
    const placeholder = document.createElement("span");
    placeholder.className = "header-photo-placeholder";
    placeholder.textContent = "IMG";
    headerPhotoPreviewBox.replaceChildren(placeholder);
    btnRemoveHeaderPhoto.hidden = true;
  }
}

btnChooseHeaderPhoto.addEventListener("click", () => headerPhotoInput.click());

btnRemoveHeaderPhoto.addEventListener("click", () => {
  state.editingHeaderPhoto = "";
  renderHeaderPhotoPreview();
});

headerPhotoInput.addEventListener("change", async () => {
  const file = headerPhotoInput.files?.[0];
  headerPhotoInput.value = "";
  if (!file || !file.type.startsWith("image/")) return;
  try {
    state.editingHeaderPhoto = await readFileAsDataUrl(file);
    renderHeaderPhotoPreview();
  } catch {
    showToast("Could not load photo");
  }
});

function openHeaderDialog(existingHeader = null) {
  if (!isAdmin()) return;
  state.editingHeaderId = existingHeader ? existingHeader.id : null;
  state.editingHeaderPhoto = existingHeader ? existingHeader.photo || "" : "";
  headerDialogTitle.textContent = existingHeader ? "Edit Header" : "New Custom Header";
  headerNameInput.value = existingHeader ? existingHeader.name : "";
  headerDescInput.value = existingHeader ? existingHeader.description || "" : "";
  renderHeaderPhotoPreview();
  headerDialog.showModal();
}

headerDialog.addEventListener("close", async () => {
  const action = headerDialog.returnValue;
  headerDialog.returnValue = "";
  if (action !== "save") return;

  const name = headerNameInput.value.trim();
  if (!name) return;

  const existing = state.headers.find((h) => h.id === state.editingHeaderId);
  const saved = await db.saveHeader({
    id: existing?.id,
    name,
    description: headerDescInput.value.trim(),
    photo: state.editingHeaderPhoto,
    order: existing?.order ?? Date.now(),
    createdAt: existing?.createdAt,
  });

  state.openHeaderIds.add(saved.id);
  await loadData();
  showToast(existing ? "Header updated" : "Custom header created");
});

function openNewNoteDialog(preselectedHeaderId = null) {
  if (!isAdmin()) return;
  if (state.headers.length === 0) {
    showToast("Create a header first");
    openHeaderDialog();
    return;
  }

  newNoteHeaderSelect.replaceChildren(
    ...state.headers.map((h) => {
      const opt = document.createElement("option");
      opt.value = h.id;
      opt.textContent = h.name;
      return opt;
    })
  );
  newNoteHeaderSelect.value = preselectedHeaderId || state.headers[0].id;
  newNoteTitleInput.value = "";
  noteDialog.showModal();
}

btnSidebarNewNote.addEventListener("click", () => {
  setMobileSidebar(false);
  openNewNoteDialog();
});

noteDialog.addEventListener("close", async () => {
  const action = noteDialog.returnValue;
  noteDialog.returnValue = "";
  if (action !== "create") return;

  const headerId = newNoteHeaderSelect.value;
  const title = newNoteTitleInput.value.trim() || "Untitled Note";
  const newNote = await db.saveNote({
    headerId,
    title,
    blocks: [{ id: db.generateId("blk"), type: "text", html: "<p></p>" }],
  });

  state.openHeaderIds.add(headerId);
  await loadData();
  openNote(newNote.id);
  showToast("Note created");
});

function confirmDeleteHeader(header) {
  confirmDialogMessage.textContent = `Delete header "${header.name}" and all notes inside it? This cannot be undone.`;
  state.pendingConfirmAction = async () => {
    await db.deleteHeader(header.id);
    await loadData();
    showToast(`Deleted "${header.name}"`);
  };
  confirmDialog.showModal();
}

confirmDialog.addEventListener("close", async () => {
  const action = confirmDialog.returnValue;
  confirmDialog.returnValue = "";
  const pending = state.pendingConfirmAction;
  state.pendingConfirmAction = null;
  if (action === "confirm" && pending) {
    await pending();
  }
});

/* =========================================================
   Export / Import Backup
   ========================================================= */
btnExport.addEventListener("click", async () => {
  const data = await db.exportAllData();
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `devnotes-backup-${new Date().toISOString().slice(0, 10)}.json`;
  a.click();
  URL.revokeObjectURL(url);
  showToast("Backup exported");
});

btnImport.addEventListener("click", () => importFileInput.click());

importFileInput.addEventListener("change", async () => {
  const file = importFileInput.files?.[0];
  importFileInput.value = "";
  if (!file) return;
  try {
    const text = await file.text();
    const json = JSON.parse(text);
    await db.importAllData(json);
    await loadData();
    showDashboard();
    showToast("Backup imported successfully");
  } catch {
    showToast("Invalid backup file");
  }
});

/* =========================================================
   Role Management (Admin Session vs User Read-Only)
   ========================================================= */
function applyRole(role) {
  state.role = role === "admin" ? "admin" : "user";
  document.body.dataset.role = state.role;
  try {
    localStorage.setItem("devnotes-role", state.role);
  } catch {}

  if (isAdmin()) {
    roleBadge.hidden = false;
    btnLogoutAdmin.hidden = false;
    btnSwitchAcc.hidden = true;
    menuSwitchAdmin.hidden = true;
    menuSwitchUser.hidden = false;
    avatarMenuSep.hidden = false;
    menuLogoutAdmin.hidden = false;
  } else {
    roleBadge.hidden = true;
    btnLogoutAdmin.hidden = true;
    btnSwitchAcc.hidden = false;
    menuSwitchAdmin.hidden = false;
    menuSwitchUser.hidden = true;
    avatarMenuSep.hidden = true;
    menuLogoutAdmin.hidden = true;
  }

  noteTitleInput.readOnly = !isAdmin();
  renderSidebar();
  renderDashboard();
  const activeNote = getActiveNote();
  if (activeNote && !editorView.hidden) {
    renderBlocks(activeNote);
  }
}

if (!("commandForElement" in HTMLButtonElement.prototype)) {
  avatarMenuTrigger.addEventListener("click", () => {
    avatarMenu.togglePopover();
  });
}

avatarMenu.addEventListener("toggle", (e) => {
  const isOpen = e.newState === "open";
  avatarMenuTrigger.setAttribute("aria-expanded", String(isOpen));
  if (isOpen && !CSS.supports("position-area", "block-end")) {
    const rect = avatarMenuTrigger.getBoundingClientRect();
    avatarMenu.style.position = "fixed";
    avatarMenu.style.top = `${rect.bottom + 8}px`;
    avatarMenu.style.right = `${Math.max(12, window.innerWidth - rect.right)}px`;
  }
});

menuSwitchUser.addEventListener("click", () => {
  avatarMenu.hidePopover();
  applyRole("user");
  showToast("Switched to User (Read-only) mode");
});

btnLogoutAdmin.addEventListener("click", () => {
  applyRole("user");
  showToast("Logged out (Read-only mode)");
});

menuLogoutAdmin.addEventListener("click", () => {
  avatarMenu.hidePopover();
  applyRole("user");
  showToast("Logged out (Read-only mode)");
});

/* =========================================================
   Init
   ========================================================= */
window.addEventListener("online", updateNetworkStatus);
window.addEventListener("offline", updateNetworkStatus);

let savedRole = "user";
try {
  savedRole = localStorage.getItem("devnotes-role") === "admin" ? "admin" : "user";
} catch {}

updateNetworkStatus();
registerServiceWorker();
applyRole(savedRole);
loadData();
