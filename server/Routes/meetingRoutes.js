import express from "express";
import {
  createMeeting,
  getAllMeetings,
  getMyMeetings,
  getMeetingById,
  updateMeeting,
  cancelMeeting,
  addNotes,
  deleteMeeting,
  saveChatMessage,
  saveTranscript,
  generateAiSummary,
} from "../Controller/meetingController.js";

const router = express.Router();

// Admin routes
router.post("/meetings", createMeeting);                        // POST   /api/meetings
router.get("/meetings", getAllMeetings);                         // GET    /api/meetings
router.put("/meetings/:id", updateMeeting);                      // PUT    /api/meetings/:id
router.patch("/meetings/:id/cancel", cancelMeeting);             // PATCH  /api/meetings/:id/cancel
router.patch("/meetings/:id/notes", addNotes);                   // PATCH  /api/meetings/:id/notes
router.delete("/meetings/:id", deleteMeeting);                   // DELETE /api/meetings/:id

// AI & Chat routes
router.post("/meetings/:id/chat", saveChatMessage);
router.post("/meetings/:id/transcript", saveTranscript);
router.post("/meetings/:id/summarize", generateAiSummary);

// Shared routes
router.get("/meetings/mine/:employeeId", getMyMeetings);         // GET    /api/meetings/mine/:employeeId
router.get("/meetings/:id", getMeetingById);                     // GET    /api/meetings/:id

export default router;
