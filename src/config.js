const storedUrl = localStorage.getItem("API_BASE_URL");
const base = (storedUrl || window.location.origin).replace(/\/$/, "");
// Force /api at the end if it's not already there
export const API_BASE_URL = base.endsWith('/api') ? base : `${base}/api`;
