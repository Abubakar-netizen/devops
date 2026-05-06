const storedUrl = localStorage.getItem("API_BASE_URL");
const rawUrl = (storedUrl || "https://lightgray-falcon-903686.hostingersite.com").replace(/\/$/, "");
export const API_BASE_URL = rawUrl.endsWith("/api") ? rawUrl : rawUrl + "/api";
