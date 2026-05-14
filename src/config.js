const storedUrl = localStorage.getItem("API_BASE_URL");
// Ensure we have a clean base URL without trailing slashes or /api
const base = (storedUrl || window.location.origin).replace(/\/$/, "").replace(/\/service$/, "");
export const API_BASE_URL = `${base}/service`;
