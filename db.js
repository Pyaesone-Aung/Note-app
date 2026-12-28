"use strict";

const DB_NAME = "DevNotesDB";
const DB_VERSION = 1;

let dbPromise = null;

function openDB() {
  if (dbPromise) return dbPromise;
  dbPromise = new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);

    request.onupgradeneeded = (event) => {
      const db = event.target.result;
      if (!db.objectStoreNames.contains("headers")) {
        const headerStore = db.createObjectStore("headers", { keyPath: "id" });
        headerStore.createIndex("order", "order", { unique: false });
      }
      if (!db.objectStoreNames.contains("notes")) {
        const noteStore = db.createObjectStore("notes", { keyPath: "id" });
        noteStore.createIndex("headerId", "headerId", { unique: false });
      }
    };

    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
  return dbPromise;
}

function generateId(prefix = "id") {
  if (typeof crypto !== "undefined" && crypto.randomUUID) {
    return `${prefix}_${crypto.randomUUID()}`;
  }
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`;
}

async function withStore(storeName, mode, callback) {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, mode);
    const store = tx.objectStore(storeName);
    const result = callback(store, tx);

    tx.oncomplete = () => {
      if (result && "result" in result) {
        resolve(result.result);
      } else {
        resolve(result);
      }
    };
    tx.onerror = () => reject(tx.error);
  });
}

export async function getAllHeaders() {
  const headers = await withStore("headers", "readonly", (store) => store.getAll());
  return headers.toSorted((a, b) => (a.order ?? 0) - (b.order ?? 0));
}

export async function saveHeader(header) {
  const record = {
    id: header.id || generateId("hdr"),
    name: header.name.trim(),
    description: (header.description || "").trim(),
    photo: header.photo || "",
    order: header.order ?? Date.now(),
    createdAt: header.createdAt || Date.now(),
  };
  await withStore("headers", "readwrite", (store) => store.put(record));
  return record;
}

export async function deleteHeader(headerId) {
  const notes = await getNotesByHeader(headerId);
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(["headers", "notes"], "readwrite");
    tx.objectStore("headers").delete(headerId);
    const noteStore = tx.objectStore("notes");
    for (const note of notes) {
      noteStore.delete(note.id);
    }
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function getAllNotes() {
  const notes = await withStore("notes", "readonly", (store) => store.getAll());
  return notes.toSorted((a, b) => (b.updatedAt ?? 0) - (a.updatedAt ?? 0));
}

export async function getNotesByHeader(headerId) {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction("notes", "readonly");
    const index = tx.objectStore("notes").index("headerId");
    const req = index.getAll(headerId);
    req.onsuccess = () => {
      const sorted = req.result.toSorted((a, b) => (a.createdAt ?? 0) - (b.createdAt ?? 0));
      resolve(sorted);
    };
    req.onerror = () => reject(req.error);
  });
}

export async function getNote(noteId) {
  return withStore("notes", "readonly", (store) => store.get(noteId));
}

export async function saveNote(note) {
  const now = Date.now();
  const record = {
    id: note.id || generateId("note"),
    headerId: note.headerId,
    title: (note.title || "Untitled Note").trim(),
    blocks: structuredClone(note.blocks || []),
    createdAt: note.createdAt || now,
    updatedAt: now,
  };
  await withStore("notes", "readwrite", (store) => store.put(record));
  return record;
}

export async function deleteNote(noteId) {
  return withStore("notes", "readwrite", (store) => store.delete(noteId));
}

export async function seedIfEmpty() {
  const existingHeaders = await getAllHeaders();
  if (existingHeaders.length > 0) return;

  const starterHeaders = [
    { id: "hdr_csharp", name: "C#", description: "C# Programming Fundamentals", order: 1 },
    { id: "hdr_python", name: "Python", description: "Python Scripting & Data", order: 2 },
    { id: "hdr_html", name: "HTML", description: "Semantic Markup & Structure", order: 3 },
    { id: "hdr_js", name: "JavaScript", description: "Modern JS & Web APIs", order: 4 },
    { id: "hdr_sql", name: "SQL Server", description: "SQL Queries and Database", order: 5 },
    { id: "hdr_git", name: "Git & GitHub", description: "Version Control System", order: 6 },
  ];

  const starterNotes = [
    {
      id: "note_csharp_intro",
      headerId: "hdr_csharp",
      title: "Introduction",
      blocks: [
        {
          id: "blk_1",
          type: "text",
          html: "<p>Welcome to <strong>DevNotes</strong>! You can edit this text, apply custom colors and sizes, add code examples, or attach photos—even while <em>offline</em>.</p>",
        },
        {
          id: "blk_2",
          type: "code",
          language: "csharp",
          caption: "Hello World in C#",
          code: 'using System;\n\nclass Program {\n    static void Main() {\n        Console.WriteLine("Hello, DevNotes!");\n    }\n}',
        },
      ],
    },
    {
      id: "note_js_intro",
      headerId: "hdr_js",
      title: "Modern JavaScript",
      blocks: [
        {
          id: "blk_3",
          type: "text",
          html: "<p>Use the toolbar above to style your notes with <strong>bold</strong>, <em>italic</em>, custom text colors, highlights, and headings.</p>",
        },
        {
          id: "blk_4",
          type: "code",
          language: "javascript",
          caption: "Async/Await Example",
          code: 'async function fetchNotes() {\n  const status = navigator.onLine ? "Online" : "Offline";\n  console.log(`Running in ${status} mode`);\n}',
        },
      ],
    },
  ];

  for (const h of starterHeaders) {
    await saveHeader(h);
  }
  for (const n of starterNotes) {
    await saveNote(n);
  }
}

export async function exportAllData() {
  const [headers, notes] = await Promise.all([getAllHeaders(), getAllNotes()]);
  return {
    app: "DevNotes",
    version: 1,
    exportedAt: new Date().toISOString(),
    headers,
    notes,
  };
}

export async function importAllData(payload) {
  if (!payload || !Array.isArray(payload.headers) || !Array.isArray(payload.notes)) {
    throw new Error("Invalid backup file format.");
  }
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(["headers", "notes"], "readwrite");
    const headerStore = tx.objectStore("headers");
    const noteStore = tx.objectStore("notes");

    headerStore.clear();
    noteStore.clear();

    for (const h of payload.headers) {
      if (h && h.id && h.name) headerStore.put(h);
    }
    for (const n of payload.notes) {
      if (n && n.id && n.headerId) noteStore.put(n);
    }

    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export { generateId };
