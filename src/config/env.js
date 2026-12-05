// Single place where the frontend reads its environment (.env / .env.production).
// Every API file imports from here: nothing else should touch import.meta.env or hardcode a host.
//
//   VITE_API_URL       Backend API root, ending in /api   e.g. https://api.imcbs.com/api
//   VITE_REGISTER_URL  "Register" link on the login page
//
// Vite only exposes variables that start with VITE_, and bakes them in at build time:
// change a value, then restart `npm run dev` or re-run `npm run build`.

const clean = (v) => String(v ?? "").trim().replace(/\/+$/, "");

const apiUrl = clean(import.meta.env.VITE_API_URL);

// In development a missing value falls back to the local Django server.
// In a production build it is an error, so a deploy can never silently call localhost.
if (!apiUrl && import.meta.env.PROD) {
  throw new Error("VITE_API_URL is not set. Add it to .env.production and rebuild.");
}

export const API_URL = apiUrl || "http://localhost:8000/api";

// Django mounts (see backend urls.py): api/central-users/, api/authentication/, api/organizations/
export const CENTRAL_USERS_API = `${API_URL}/central-users`;
export const AUTHENTICATION_API = `${API_URL}/authentication`;
export const ORGANIZATIONS_API = `${API_URL}/organizations`;

export const REGISTER_URL = import.meta.env.VITE_REGISTER_URL || "https://trelliscoerp.com/";