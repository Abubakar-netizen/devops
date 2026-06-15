import express from "express";
import {
  getUserRooms,
  getRoomMessages,
  createDirectMessage,
  createGroup,
  sendMessage,
  markMessagesAsRead,
} from "../Controller/chatController.js";

const router = express.Router();

router.get("/rooms/:userId", getUserRooms);
router.get("/rooms/:roomId/messages", getRoomMessages);
router.post("/rooms/direct", createDirectMessage);
router.post("/rooms/group", createGroup);
router.post("/messages", sendMessage);
router.put("/messages/read", markMessagesAsRead);

export default router;
