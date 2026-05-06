import { io } from "socket.io-client";
import { API_BASE_URL } from "./config";

// Ensure the socket connects to the root domain, even if API_BASE_URL has /api
const socketUrl = API_BASE_URL.replace(/\/api$/, "");

export const socket = io(socketUrl, {
  withCredentials: true,
  autoConnect: true,
  reconnection: true,
  reconnectionAttempts: 10,
  reconnectionDelay: 1000,
  transports: ["websocket", "polling"], // Explicitly allow both for Hostinger compatibility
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
