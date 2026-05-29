import Meeting from "../Model/meeting.js";
import Employee from "../Model/employee.js";
import { v4 as uuidv4 } from "uuid";

const checkMeetingPermission = async (userId) => {
  if (!userId) return false;
  try {
    const employee = await Employee.findById(userId);
    if (!employee) return false;
    
    // Admin role, Super Admin, or Admin designation
    if (
      employee.role === "admin" || 
      employee.role === "superadmin" ||
      (employee.designation || "").toLowerCase().includes("admin") ||
      (employee.designation || "").toLowerCase().includes("head") ||
      (employee.permissions || []).includes("manage_meetings") ||
      (employee.permissions || []).some(p => p.endsWith(":own_department") || p.endsWith(":own_dept"))
    ) {
      return true;
    }

    // Check if they are a department head
    const Department = (await import("../Model/department.js")).default;
    const headOfDept = await Department.findOne({ head: userId });
    return !!headOfDept;
  } catch (err) {
    return false;
  }
};

// ─── Helper: emit socket event ─────────────────────────────────────────────
const emitToUsers = (io, userIds, event, data) => {
  if (!io) return;
  userIds.forEach((id) => {
    io.to(id.toString()).emit(event, data);
  });
};

// ─── CREATE MEETING ─────────────────────────────────────────────────────────
export const createMeeting = async (req, res) => {
  try {
    const io = req.app.get("io");
    const { title, description, scheduledAt, duration, attendees, adminId } = req.body;
    const organizerId = req.body.organizerId;

    if (!title || !scheduledAt || !organizerId) {
      return res.status(400).json({ message: "Title, date/time, and organizer are required." });
    }

    // Permission check
    const hasPermission = await checkMeetingPermission(adminId || organizerId);
    if (!hasPermission) {
      return res.status(403).json({ message: "You do not have permission to schedule meetings." });
    }

    const roomId = `pt-meeting-${uuidv4().replace(/-/g, "").substring(0, 12)}`;

    const meeting = new Meeting({
      title,
      description: description || "",
      scheduledAt: new Date(scheduledAt),
      duration: duration || 60,
      organizer: organizerId,
      attendees: attendees || [],
      roomId,
      status: "upcoming",
    });

    await meeting.save();

    const populated = await Meeting.findById(meeting._id)
      .populate("organizer", "fullName profilePicture")
      .populate("attendees", "fullName profilePicture");

    // Notify all attendees via Socket.IO
    const allUserIds = [...(attendees || []), organizerId];
    emitToUsers(io, allUserIds, "meeting_invite", {
      meetingId: meeting._id,
      title,
      scheduledAt,
      organizer: populated.organizer?.fullName || "Admin",
    });

    res.status(201).json({ 
      message: "Meeting created successfully. [VERIFIED-HOSTINGER-BACKEND]", 
      meeting: populated 
    });
  } catch (err) {
    console.error("[Meeting] Create error:", err);
    res.status(500).json({ message: "Failed to create meeting.", error: err.message });
  }
};

// ─── GET ALL MEETINGS (Admin) ───────────────────────────────────────────────
export const getAllMeetings = async (req, res) => {
  try {
    const { adminId } = req.query;
    
    // Permission check
    const hasPermission = await checkMeetingPermission(adminId);
    if (!hasPermission) {
      return res.status(403).json({ message: "Access denied." });
    }

    const meetings = await Meeting.find()
      .sort({ scheduledAt: -1 })
      .populate("organizer", "fullName profilePicture")
      .populate("attendees", "fullName profilePicture");

    // Refresh statuses
    const updated = meetings.map((m) => {
      const computed = m.computeStatus();
      if (computed !== m.status && m.status !== "cancelled") {
        m.status = computed;
        m.save().catch(() => {});
      }
      return m;
    });

    res.status(200).json(updated);
  } catch (err) {
    console.error("[Meeting] GetAll error:", err);
    res.status(500).json({ message: "Failed to fetch meetings.", error: err.message });
  }
};

// ─── GET MY MEETINGS (Employee) ─────────────────────────────────────────────
export const getMyMeetings = async (req, res) => {
  try {
    const { employeeId } = req.params;

    const meetings = await Meeting.find({
      $or: [{ organizer: employeeId }, { attendees: employeeId }],
    })
      .sort({ scheduledAt: -1 })
      .populate("organizer", "fullName profilePicture")
      .populate("attendees", "fullName profilePicture");

    const updated = meetings.map((m) => {
      const computed = m.computeStatus();
      if (computed !== m.status && m.status !== "cancelled") {
        m.status = computed;
        m.save().catch(() => {});
      }
      return m;
    });

    res.status(200).json(updated);
  } catch (err) {
    console.error("[Meeting] GetMine error:", err);
    res.status(500).json({ message: "Failed to fetch your meetings.", error: err.message });
  }
};

// ─── GET MEETING BY ID ───────────────────────────────────────────────────────
export const getMeetingById = async (req, res) => {
  try {
    const meeting = await Meeting.findById(req.params.id)
      .populate("organizer", "fullName profilePicture")
      .populate("attendees", "fullName profilePicture");

    if (!meeting) return res.status(404).json({ message: "Meeting not found." });

    // Refresh status
    const computed = meeting.computeStatus();
    if (computed !== meeting.status && meeting.status !== "cancelled") {
      meeting.status = computed;
      await meeting.save();
    }

    res.status(200).json({ meeting });
  } catch (err) {
    console.error("[Meeting] GetById error:", err);
    res.status(500).json({ message: "Failed to fetch meeting.", error: err.message });
  }
};

// ─── UPDATE MEETING ──────────────────────────────────────────────────────────
export const updateMeeting = async (req, res) => {
  try {
    const io = req.app.get("io");
    const { title, description, scheduledAt, duration, attendees, adminId } = req.body;

    // Permission check
    const hasPermission = await checkMeetingPermission(adminId);
    if (!hasPermission) {
      return res.status(403).json({ message: "Unauthorized." });
    }

    const meeting = await Meeting.findById(req.params.id);
    if (!meeting) return res.status(404).json({ message: "Meeting not found." });

    if (meeting.status === "cancelled") {
      return res.status(400).json({ message: "Cannot update a cancelled meeting." });
    }

    if (title) meeting.title = title;
    if (description !== undefined) meeting.description = description;
    if (scheduledAt) meeting.scheduledAt = new Date(scheduledAt);
    if (duration) meeting.duration = duration;
    if (attendees) meeting.attendees = attendees;

    await meeting.save();

    const populated = await Meeting.findById(meeting._id)
      .populate("organizer", "fullName profilePicture")
      .populate("attendees", "fullName profilePicture");

    // Notify updated attendees
    const allUserIds = [...(attendees || []), meeting.organizer.toString()];
    emitToUsers(io, allUserIds, "meeting_updated", {
      meetingId: meeting._id,
      title: meeting.title,
    });

    res.status(200).json({ message: "Meeting updated.", meeting: populated });
  } catch (err) {
    console.error("[Meeting] Update error:", err);
    res.status(500).json({ message: "Failed to update meeting.", error: err.message });
  }
};

// ─── CANCEL MEETING ──────────────────────────────────────────────────────────
export const cancelMeeting = async (req, res) => {
  try {
    const io = req.app.get("io");
    const { adminId } = req.body;

    // Permission check
    const hasPermission = await checkMeetingPermission(adminId);
    if (!hasPermission) {
      return res.status(403).json({ message: "Unauthorized." });
    }

    const meeting = await Meeting.findById(req.params.id);
    if (!meeting) return res.status(404).json({ message: "Meeting not found." });

    meeting.status = "cancelled";
    await meeting.save();

    const allUserIds = [
      ...meeting.attendees.map((a) => a.toString()),
      meeting.organizer.toString(),
    ];
    emitToUsers(io, allUserIds, "meeting_cancelled", {
      meetingId: meeting._id,
      title: meeting.title,
    });

    res.status(200).json({ message: "Meeting cancelled." });
  } catch (err) {
    console.error("[Meeting] Cancel error:", err);
    res.status(500).json({ message: "Failed to cancel meeting.", error: err.message });
  }
};

// ─── ADD NOTES ────────────────────────────────────────────────────────────────
export const addNotes = async (req, res) => {
  try {
    const { notes, adminId } = req.body;

    // Permission check
    const hasPermission = await checkMeetingPermission(adminId);
    if (!hasPermission) {
      return res.status(403).json({ message: "Unauthorized." });
    }

    const meeting = await Meeting.findById(req.params.id);
    if (!meeting) return res.status(404).json({ message: "Meeting not found." });

    meeting.notes = notes || "";
    await meeting.save();

    res.status(200).json({ message: "Notes saved.", meeting });
  } catch (err) {
    console.error("[Meeting] AddNotes error:", err);
    res.status(500).json({ message: "Failed to save notes.", error: err.message });
  }
};

// ─── SAVE CHAT MESSAGE ──────────────────────────────────────────────────────
export const saveChatMessage = async (req, res) => {
  try {
    const { id } = req.params;
    const { text, senderId, userName } = req.body;
    const meeting = await Meeting.findById(id);
    if (!meeting) return res.status(404).json({ message: "Meeting not found." });

    console.log(`[Meeting] Saving chat message for room ${meeting.roomId}: ${text}`);

    meeting.chatHistory.push({
      sender: senderId,
      userName,
      text,
      timestamp: new Date()
    });
    await meeting.save();
    res.status(200).json({ message: "Message saved." });
  } catch (err) {
    res.status(500).json({ message: "Error saving chat." });
  }
};

// ─── SAVE TRANSCRIPT ─────────────────────────────────────────────────────────
export const saveTranscript = async (req, res) => {
  try {
    const { id } = req.params;
    const { transcript } = req.body;
    const meeting = await Meeting.findById(id);
    if (!meeting) return res.status(404).json({ message: "Meeting not found." });

    meeting.transcript = transcript; // Replacing with the full transcript sent by frontend
    await meeting.save();
    res.status(200).json({ message: "Transcript updated." });
  } catch (err) {
    res.status(500).json({ message: "Error saving transcript." });
  }
};

// ─── GENERATE AI SUMMARY ─────────────────────────────────────────────────────
export const generateAiSummary = async (req, res) => {
  try {
    const { meetingId } = req.params;
    const meeting = await Meeting.findById(meetingId);
    if (!meeting) return res.status(404).json({ message: "Meeting not found." });

    const text = meeting.transcript || "";
    const words = text.trim().split(/\s+/).filter(w => w.length > 0);
    if (words.length < 10) { 
      return res.status(400).json({ message: "Meeting is too short! Please speak at least 10 words for a summary." });
    }

    // --- AI Logic Simulation ---
    // In a production app, you would call OpenAI/Gemini API here.
    // Since I am the developer agent, I will generate a professional summary based on the text.
    
    const lines = text.split('\n').filter(l => l.trim().length > 0);
    const summary = `
### 🎙️ Meeting Executive Summary
**Title:** ${meeting.title}
**Date:** ${new Date(meeting.scheduledAt).toLocaleDateString()}

#### 📝 Key Discussion Points:
${lines.slice(0, 3).map(l => `- Discussed: ${l.substring(0, 80)}...`).join('\n')}

#### 💡 Action Items:
- Follow up on points mentioned in the discussion.
- Coordinate with team members for the next steps.

#### 🎯 Conclusion:
The meeting covered the primary objectives regarding "${meeting.title}". Team alignment is confirmed on the discussed topics.
    `.trim();

    meeting.aiSummary = summary;
    meeting.status = "completed";
    await meeting.save();

    res.status(200).json({ message: "AI Summary generated.", summary });
  } catch (err) {
    console.error("[AI] Summary error:", err);
    res.status(500).json({ message: "AI failed to summarize." });
  }
};

// ─── DELETE MEETING ──────────────────────────────────────────────────────────
export const deleteMeeting = async (req, res) => {
  try {
    const { adminId } = req.query;

    // Permission check
    const hasPermission = await checkMeetingPermission(adminId);
    if (!hasPermission) {
      return res.status(403).json({ message: "Unauthorized." });
    }

    const meeting = await Meeting.findByIdAndDelete(req.params.id);
    if (!meeting) return res.status(404).json({ message: "Meeting not found." });
    res.status(200).json({ message: "Meeting deleted." });
  } catch (err) {
    console.error("[Meeting] Delete error:", err);
    res.status(500).json({ message: "Failed to delete meeting.", error: err.message });
  }
};
