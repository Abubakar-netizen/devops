const storedUrl = localStorage.getItem("API_BASE_URL");
export const API_BASE_URL = (storedUrl || "https://lightgray-falcon-903686.hostingersite.com").replace(/\/$/, "");
