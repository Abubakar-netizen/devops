const storedUrl = localStorage.getItem("API_BASE_URL");
const rawUrl = (storedUrl || "http://localhost:5000").replace(/\/$/, "");
export const API_BASE_URL = rawUrl.endsWith("/api") ? rawUrl : rawUrl + "/api";
