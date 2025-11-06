const BASE_URL = import.meta.env.VITE_API_BASE_URL || "http://127.0.0.1:8000/api";
export const API_ROOT = BASE_URL.replace(/\/?api$/, "");

function getUserIdFromToken() {
  try {
    const token = localStorage.getItem('authToken');
    if (!token) return null;
    const parts = token.split('.');
    if (parts.length < 2) return null;
    const payload = JSON.parse(atob(parts[1].replace(/-/g, '+').replace(/_/g, '/')));
    // We set sub to email on backend
    return payload?.sub || payload?.email || null;
  } catch {}
  return null;
}

function jsonHeaders() {
  const uid = getUserIdFromToken() || 'demo';
  return {
    'Content-Type': 'application/json',
    'X-User-Id': uid,
  };
}

export async function getProfile() {
  const res = await fetch(`${BASE_URL}/profile`, { headers: jsonHeaders() });
  if (!res.ok) throw new Error(`Failed to load profile (${res.status})`);
  return await res.json();
}

export async function updateProfile(profile) {
  const res = await fetch(`${BASE_URL}/profile`, {
    method: 'PUT',
    headers: jsonHeaders(),
    body: JSON.stringify(profile),
  });
  if (!res.ok) throw new Error(`Failed to save profile (${res.status})`);
  const data = await res.json();
  return data.profile ?? profile;
}

export async function uploadAvatar(file) {
  const form = new FormData();
  form.append('file', file);
  const uid = getUserIdFromToken() || 'demo';
  const res = await fetch(`${BASE_URL}/profile/avatar`, {
    method: 'POST',
    headers: { 'X-User-Id': uid },
    body: form,
  });
  if (!res.ok) throw new Error(`Failed to upload avatar (${res.status})`);
  return await res.json();
}

// Calendar API
export async function listEvents() {
  const res = await fetch(`${BASE_URL}/events`, { headers: jsonHeaders() });
  if (!res.ok) throw new Error(`Failed to load events (${res.status})`);
  return await res.json();
}

export async function createEvent(evt) {
  const res = await fetch(`${BASE_URL}/event`, {
    method: 'POST',
    headers: jsonHeaders(),
    body: JSON.stringify(evt),
  });
  if (!res.ok) throw new Error(`Failed to create event (${res.status})`);
  return await res.json();
}

export async function updateEvent(eventId, evt) {
  const res = await fetch(`${BASE_URL}/event/${eventId}`, {
    method: 'PUT',
    headers: jsonHeaders(),
    body: JSON.stringify(evt),
  });
  if (!res.ok) throw new Error(`Failed to update event (${res.status})`);
  return await res.json();
}

export async function deleteEvent(eventId) {
  const res = await fetch(`${BASE_URL}/event/${eventId}`, {
    method: 'DELETE',
    headers: jsonHeaders(),
  });
  if (!res.ok) throw new Error(`Failed to delete event (${res.status})`);
  return await res.json();
}

// Dashboard API
export async function getDashboardUpcoming(limit = 8) {
  const res = await fetch(`${BASE_URL}/dashboard/upcoming-events?limit=${encodeURIComponent(limit)}`, {
    headers: jsonHeaders(),
  });
  if (!res.ok) throw new Error(`Failed to load upcoming events (${res.status})`);
  return await res.json(); // { events: [...] }
}

export async function getDashboardStats() {
  const res = await fetch(`${BASE_URL}/dashboard/stats`, { headers: jsonHeaders() });
  if (!res.ok) throw new Error(`Failed to load dashboard stats (${res.status})`);
  return await res.json();
}

// Productivity: Todos
export async function listTodos() {
  const res = await fetch(`${BASE_URL}/todos`, { headers: jsonHeaders() });
  if (!res.ok) throw new Error(`Failed to load todos (${res.status})`);
  return await res.json(); // { todos }
}

export async function createTodo(text, priority = 'medium') {
  const res = await fetch(`${BASE_URL}/todos`, {
    method: 'POST',
    headers: jsonHeaders(),
    body: JSON.stringify({ text, priority }),
  });
  if (!res.ok) throw new Error(`Failed to create todo (${res.status})`);
  return await res.json(); // { todo }
}

export async function updateTodo(id, patch) {
  const res = await fetch(`${BASE_URL}/todos/${encodeURIComponent(id)}`, {
    method: 'PUT',
    headers: jsonHeaders(),
    body: JSON.stringify(patch),
  });
  if (!res.ok) throw new Error(`Failed to update todo (${res.status})`);
  return await res.json(); // { todo }
}

export async function deleteTodo(id) {
  const res = await fetch(`${BASE_URL}/todos/${encodeURIComponent(id)}`, {
    method: 'DELETE',
    headers: jsonHeaders(),
  });
  if (!res.ok) throw new Error(`Failed to delete todo (${res.status})`);
  return await res.json(); // { ok }
}

// Productivity: Sessions
export async function listSessions() {
  const res = await fetch(`${BASE_URL}/sessions`, { headers: jsonHeaders() });
  if (!res.ok) throw new Error(`Failed to load sessions (${res.status})`);
  return await res.json(); // { sessions }
}

export async function addSession(session) {
  const res = await fetch(`${BASE_URL}/sessions`, {
    method: 'POST',
    headers: jsonHeaders(),
    body: JSON.stringify(session),
  });
  if (!res.ok) throw new Error(`Failed to add session (${res.status})`);
  return await res.json(); // { session }
}

export async function getSessionsSummary(days = 7) {
  const res = await fetch(`${BASE_URL}/sessions/summary?days=${encodeURIComponent(days)}`, {
    headers: jsonHeaders(),
  });
  if (!res.ok) throw new Error(`Failed to load sessions summary (${res.status})`);
  return await res.json();
}

// -------- Document Library: Upload helper --------
export async function uploadDocument(file, filename) {
  const form = new FormData();
  if (filename) form.append('file', file, filename); else form.append('file', file);
  const uid = getUserIdFromToken() || 'demo';
  const res = await fetch(`${BASE_URL}/upload`, {
    method: 'POST',
    headers: { 'X-User-Id': uid },
    body: form,
  });
  if (!res.ok) throw new Error(`Failed to upload file (${res.status})`);
  return await res.json(); // { file_path }
}

// -------- Document Library: Categories --------
export async function listDocCategories() {
  const res = await fetch(`${BASE_URL}/doc-categories`, { headers: jsonHeaders() });
  if (!res.ok) throw new Error(`Failed to load categories (${res.status})`);
  return await res.json(); // { categories }
}

export async function createDocCategory(name) {
  const res = await fetch(`${BASE_URL}/doc-categories`, {
    method: 'POST',
    headers: jsonHeaders(),
    body: JSON.stringify({ name }),
  });
  if (!res.ok) throw new Error(`Failed to create category (${res.status})`);
  return await res.json(); // { category }
}

export async function updateDocCategory(id, patch) {
  const res = await fetch(`${BASE_URL}/doc-categories/${encodeURIComponent(id)}`, {
    method: 'PUT',
    headers: jsonHeaders(),
    body: JSON.stringify(patch),
  });
  if (!res.ok) throw new Error(`Failed to update category (${res.status})`);
  return await res.json(); // { category }
}

export async function deleteDocCategory(id) {
  const res = await fetch(`${BASE_URL}/doc-categories/${encodeURIComponent(id)}`, {
    method: 'DELETE',
    headers: jsonHeaders(),
  });
  if (!res.ok) throw new Error(`Failed to delete category (${res.status})`);
  return await res.json(); // { ok }
}

// -------- Document Library: Documents --------
export async function listDocuments() {
  const res = await fetch(`${BASE_URL}/documents`, { headers: jsonHeaders() });
  if (!res.ok) throw new Error(`Failed to load documents (${res.status})`);
  return await res.json(); // { documents }
}

export async function createDocument(doc) {
  const res = await fetch(`${BASE_URL}/documents`, {
    method: 'POST',
    headers: jsonHeaders(),
    body: JSON.stringify(doc),
  });
  if (!res.ok) throw new Error(`Failed to create document (${res.status})`);
  return await res.json(); // { document }
}

export async function updateDocument(id, patch) {
  const res = await fetch(`${BASE_URL}/documents/${encodeURIComponent(id)}`, {
    method: 'PUT',
    headers: jsonHeaders(),
    body: JSON.stringify(patch),
  });
  if (!res.ok) throw new Error(`Failed to update document (${res.status})`);
  return await res.json(); // { document }
}

export async function deleteDocument(id) {
  const res = await fetch(`${BASE_URL}/documents/${encodeURIComponent(id)}`, {
    method: 'DELETE',
    headers: jsonHeaders(),
  });
  if (!res.ok) throw new Error(`Failed to delete document (${res.status})`);
  return await res.json(); // { ok }
}

export function getDocumentDownloadUrl(id) {
  return `${BASE_URL}/documents/${encodeURIComponent(id)}/download`;
}

export async function getDocumentText(id) {
  const res = await fetch(`${BASE_URL}/documents/${encodeURIComponent(id)}/text`, { headers: jsonHeaders() });
  if (!res.ok) throw new Error(`Failed to load document text (${res.status})`);
  return await res.json(); // { id, text }
}
