const storedUrl = localStorage.getItem("API_BASE_URL");
export const API_BASE_URL = (storedUrl || window.location.origin).replace(/\/$/, "");
// Note: Components add /api/ themselves, so we don't add it here to avoid double-prefixing.
