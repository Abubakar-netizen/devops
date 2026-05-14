import { io } from "socket.io-client";
import { API_BASE_URL } from "./config";

// Ensure the socket connects to the root domain, even if API_BASE_URL has /api
// Ensure the socket connects to the root domain correctly
const socketUrl = window.location.origin;

export const socket = io(socketUrl, {
  path: "/sync",
  transports: ["polling", "websocket"], // Allow both but engine.io will start with polling
  reconnection: true,
  reconnectionAttempts: 20, // Increased attempts
  reconnectionDelay: 2000,
  reconnectionDelayMax: 10000,
  timeout: 60000,
  autoConnect: true,
  withCredentials: true,
  forceNew: true, // Help ensure fresh connection on deploy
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
