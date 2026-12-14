// Small API layer for Reports & Analytics. It reuses crmAuth.authedRequest, so token refresh works as everywhere else.
// authedRequest puts "/central-users" in front of the path, so "/reports" lands on /api/central-users/reports/.
import { authedRequest, getSession, messageFrom } from "../components/loginpage/crmAuth";
import { CENTRAL_USERS_API } from "../config/env"; // backend host comes from env.js (VITE_API_URL), never hardcoded here
const ROOT = "/reports";

export function toQuery(params = {}) {
  const q = new URLSearchParams();
  Object.entries(params).forEach(([k, v]) => {
    if (v !== undefined && v !== null && String(v).trim() !== "") q.set(k, v);
  });
  return q.toString();
}

async function getJson(path, params) {
  const query = toQuery(params);
  const r = await authedRequest(`${ROOT}${path}${query ? `?${query}` : ""}`);
  if (!r.ok) {
    if (r.status === 401) window.dispatchEvent(new Event("crm:unauthorized")); // same signal the dashboard shell listens for
    const err = new Error(messageFrom(r.data, r.status));
    err.status = r.status;
    throw err;
  }
  return r.data;
}

export const getMeta = () => getJson("/meta/");
export const getReport = (category, params) => getJson(`/${category}/`, params);
export const getEmployee = (id, params) => getJson(`/employees/${id}/`, params);

// A token that is still valid needs no extra round trip. Only when the 15-minute access token is about to expire is a
// cheap authenticated call made, which refreshes it. (Before this, every download and every question paid for that call.)
function expiresSoon(token, seconds = 30) {
  try {
    const payload = JSON.parse(atob(token.split(".")[1].replace(/-/g, "+").replace(/_/g, "/")));
    return payload.exp * 1000 - Date.now() < seconds * 1000;
  } catch {
    return true;
  }
}

async function freshSession() {
  let session = getSession();
  if (!session || expiresSoon(session.access)) {
    await getMeta();
    session = getSession();
  }
  if (!session) throw new Error("Your session has ended. Sign in again.");
  return session;
}

// Downloads need the raw file, not JSON, so this one uses fetch directly (freshSession refreshes an expiring token first).
export async function downloadReport(category, params, kind) {
  const session = await freshSession();
  const res = await fetch(`${CENTRAL_USERS_API}/reports/${category}/export/?${toQuery({ ...params, as: kind })}`, {
    headers: { Authorization: `Bearer ${session.access}` },
  });
  if (!res.ok) {
    let data = null;
    try {
      data = await res.json();
    } catch {
      /* not JSON */
    }
    throw new Error(messageFrom(data, res.status));
  }
  const blob = await res.blob();
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `${category}-${new Date().toISOString().slice(0, 10)}.${kind}`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}
// Asks the AI assistant. Same pattern as downloadReport: freshSession refreshes an expiring token first.
export async function askAssistant({ category, id, filters, where, message, history, voice = false }) {
  const session = await freshSession();
  const res = await fetch(`${CENTRAL_USERS_API}/reports/assistant/`, {
    method: "POST",
    headers: { Authorization: `Bearer ${session.access}`, "Content-Type": "application/json" },
    body: JSON.stringify({ category, id, filters, where, message, history, voice }),
  });
  let data = null;
  try {
    data = await res.json();
  } catch {
    /* not JSON */
  }
  if (!res.ok) {
    if (res.status === 401) window.dispatchEvent(new Event("crm:unauthorized"));
    throw new Error(messageFrom(data, res.status));
  }
  return data;
}

// Streaming version of askAssistant: the answer arrives piece by piece. The first line of the stream is JSON meta
// ({screen}); a failure half way ends the stream with a marker and a message, which is thrown as an Error.
const ERROR_MARK = "\u0000ERROR:";
export async function askAssistantStream({ category, id, filters, where, message, history, voice = false, live = false, replyLang, signal, onMeta, onText }) {
  const session = await freshSession();
  const res = await fetch(`${CENTRAL_USERS_API}/reports/assistant/`, {
    method: "POST",
    headers: { Authorization: `Bearer ${session.access}`, "Content-Type": "application/json" },
    body: JSON.stringify({ category, id, filters, where, message, history, voice, live, reply_lang: replyLang, stream: true }),
    signal,
  });
  if (!res.ok) {
    let data = null;
    try {
      data = await res.json();
    } catch {
      /* not JSON */
    }
    if (res.status === 401) window.dispatchEvent(new Event("crm:unauthorized"));
    throw new Error(messageFrom(data, res.status));
  }
  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let head = "";
  let metaDone = false;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    let chunk = decoder.decode(value, { stream: true });
    if (!metaDone) {
      head += chunk;
      const nl = head.indexOf("\n");
      if (nl < 0) continue;
      try {
        onMeta?.(JSON.parse(head.slice(0, nl)));
      } catch {
        /* no meta */
      }
      chunk = head.slice(nl + 1);
      head = "";
      metaDone = true;
    }
    if (!chunk) continue;
    const at = chunk.indexOf(ERROR_MARK);
    if (at >= 0) {
      if (at > 0) onText?.(chunk.slice(0, at));
      throw new Error(chunk.slice(at + ERROR_MARK.length).trim() || "The assistant stopped before finishing.");
    }
    onText?.(chunk);
  }
}

// One sentence as MP3 from the server, for languages this browser has no speech voice for (Malayalam on Chrome).
export async function speakText(text, lang) {
  const session = await freshSession();
  const res = await fetch(`${CENTRAL_USERS_API}/reports/assistant/speak/`, {
    method: "POST",
    headers: { Authorization: `Bearer ${session.access}`, "Content-Type": "application/json" },
    body: JSON.stringify({ text, lang }),
  });
  if (!res.ok) {
    let data = null;
    try {
      data = await res.json();
    } catch {
      /* not JSON */
    }
    throw new Error(messageFrom(data, res.status));
  }
  return res.blob();
}

// Live conversation warm-up: the server builds the report context and primes the model's prompt cache, so the first
// spoken question is answered fast. Fire and forget.
export async function warmAssistant({ category, id, filters, where }) {
  const session = await freshSession();
  await fetch(`${CENTRAL_USERS_API}/reports/assistant/`, {
    method: "POST",
    headers: { Authorization: `Bearer ${session.access}`, "Content-Type": "application/json" },
    body: JSON.stringify({ category, id, filters, where, warm: true }),
  });
}