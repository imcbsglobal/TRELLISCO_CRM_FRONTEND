import { useCallback, useEffect, useState } from "react";
import { authedRequest } from "../components/loginpage/crmAuth";

// Base path of the user_management urls, as authedRequest expects it
// (it adds the VITE_API_URL base and "/central-users" itself).
const API = "/user-management";

// Resolves to the parsed JSON body, or throws an Error with a readable message
// (plus .status and .data). A 401 also tells the shell to send the user to /login.
export async function api(path, { method = "GET", body } = {}) {
  const res = await authedRequest(`${API}${path}`, { method, body });
  if (res.status === 401) window.dispatchEvent(new Event("crm:unauthorized"));
  if (!res.ok) {
    const data = res.data;
    const message =
      data?.detail ||
      (data && typeof data === "object" && Object.values(data).flat().join(" ")) ||
      `Request failed (HTTP ${res.status}).`;
    throw Object.assign(new Error(message), { data, status: res.status });
  }
  return res.data;
}

// Loads data on mount and whenever `deps` change. { data, error, loading, reload }
export function useLoad(fn, deps = []) {
  const [state, setState] = useState({ data: null, error: "", loading: true });
  const run = useCallback(() => {
    let live = true;
    setState((s) => ({ ...s, loading: true, error: "" }));
    fn()
      .then((data) => live && setState({ data, error: "", loading: false }))
      .catch((e) => live && setState({ data: null, error: e.message, loading: false }));
    return () => { live = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);
  useEffect(() => run(), [run]);
  return { ...state, reload: run };
}

export function useDebounced(value, ms = 300) {
  const [v, setV] = useState(value);
  useEffect(() => {
    const t = setTimeout(() => setV(value), ms);
    return () => clearTimeout(t);
  }, [value, ms]);
  return v;
}

export const list = (d) => (Array.isArray(d) ? d : d?.results || []);
export const fullName = (e) => `${e.first_name || ""} ${e.last_name || ""}`.trim() || e.username;
export const fmtDate = (s) => (s ? new Date(s).toLocaleDateString() : "");
export const fmtDateTime = (s) => (s ? new Date(s).toLocaleString() : "");
export const actionLabel = (a) => {
  const t = String(a || "").replace(/_/g, " ");
  return t.charAt(0).toUpperCase() + t.slice(1);
};