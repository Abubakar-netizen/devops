import { io } from "socket.io-client";
import { API_BASE_URL } from "./config";

// Ensure the socket connects to the root domain, even if API_BASE_URL has /api
const socketUrl = API_BASE_URL.replace(/\/api$/, "");

export const socket = io(API_BASE_URL, {
  transports: ["polling", "websocket"], // Polling first for firewall bypass, then upgrade
  reconnection: true,
  reconnectionAttempts: 10,
  reconnectionDelay: 2000,
  timeout: 20000, // Increase timeout for slower VPS connections
  autoConnect: true,
  withCredentials: true,
});

socket.on("connect", () => {
  console.log("[Socket] Connected:", socket.id);
});

socket.on("connect_error", (err) => {
  console.error("[Socket] Connection Error:", err.message);
});

socket.on("disconnect", (reason) => {
  console.warn("[Socket] Disconnected:", reason);
});
