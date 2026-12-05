import { API_URL as BASE } from "../config/env";   // VITE_API_URL, set in .env
// The Django project mounts these apps at api/authentication/ and api/organizations/
const AUTH = "/authentication";
const ORG = "/organizations";
const KEY = "suser_token";

export const getToken = () => sessionStorage.getItem(KEY);
export const setToken = (t) => sessionStorage.setItem(KEY, t);
export const clearToken = () => sessionStorage.removeItem(KEY);

export class ApiError extends Error {
  constructor(message, status) {
    super(message);
    this.status = status;
  }
}

// Turns {"detail": "..."} or {"field": ["msg"]} into readable text
function messageFrom(data) {
  if (!data || typeof data !== "object") return "Something went wrong.";
  if (data.detail) return data.detail;
  return Object.entries(data)
    .map(([field, msgs]) => {
      const label = field.replace(/_/g, " ");
      return `${label.charAt(0).toUpperCase()}${label.slice(1)}: ${[].concat(msgs).join(" ")}`;
    })
    .join("\n");
}

async function request(path, { method = "GET", body, auth = false } = {}) {
  const headers = { "Content-Type": "application/json" };
  if (auth && getToken()) headers.Authorization = `Bearer ${getToken()}`;

  const res = await fetch(`${BASE}${path}`, {
    method,
    headers,
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await res.json().catch(() => null);
  if (!res.ok) throw new ApiError(messageFrom(data), res.status);
  return data;
}

// ---- login
export const login = (username, password) =>
  request(`${AUTH}/suser/login/`, { method: "POST", body: { username, password } });

export const me = () => request(`${AUTH}/suser/me/`, { auth: true });

// ---- companies
export const lookupClient = (clientId) =>
  request(`${ORG}/client-lookup/?client_id=${encodeURIComponent(clientId)}`, { auth: true });

export const listCompanies = () => request(`${ORG}/companies/`, { auth: true });

const createCompanyOnly = (payload) =>
  request(`${ORG}/companies/`, { method: "POST", body: payload, auth: true });

const deleteCompanyOnly = (id) =>
  request(`${ORG}/companies/${id}/`, { method: "DELETE", auth: true });

// ---- company + its first sign-in account ------------------------------------
// The backend creates the company AND its first sign-in account (the Organization
// owner) in one request, and removes the company again if the account fails.
// payload: { client_id, name, contact_person, email, phone, address, username, password }
// Returns the company. `warning` is set when something needs attention afterwards.
export const createCompany = createCompanyOnly;

export const updateCompany = (id, body) =>
  request(`${ORG}/companies/${id}/`, { method: "PATCH", body, auth: true });

// The backend removes every sign-in account of the company (in Central Master and
// locally) before deleting it. If that fails the company is left untouched.
export const deleteCompany = deleteCompanyOnly;

// ---- Trellisco CRM users (trellisco_crm = true) --------------------------------
export const listCrmUsers = (search = "") =>
  request(`${ORG}/crm-users/?search=${encodeURIComponent(search)}`, { auth: true });

// Changes the password in Central Master, then stores the hash locally.
export const setCrmUserPassword = (id, password) =>
  request(`${ORG}/crm-users/${id}/password/`, { method: "POST", body: { password }, auth: true });