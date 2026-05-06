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
} from "../Controller/meetingController.js";

const router = express.Router();

// Admin routes
router.post("/", createMeeting);                        // POST   /api/meetings
router.get("/", getAllMeetings);                         // GET    /api/meetings
router.put("/:id", updateMeeting);                      // PUT    /api/meetings/:id
router.patch("/:id/cancel", cancelMeeting);             // PATCH  /api/meetings/:id/cancel
router.patch("/:id/notes", addNotes);                   // PATCH  /api/meetings/:id/notes
router.delete("/:id", deleteMeeting);                   // DELETE /api/meetings/:id

// Shared routes
router.get("/mine/:employeeId", getMyMeetings);         // GET    /api/meetings/mine/:employeeId
router.get("/:id", getMeetingById);                     // GET    /api/meetings/:id

export default router;
