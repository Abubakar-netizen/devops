import express from "express";
import {
  startTimer,
  stopTimer,
  pauseTimer,
  checkout,
  getActiveTimer,
  getActiveBreak,
  getActiveIdle,
  getIdleHistory,
  getCurrentStatus,
  getStatsToday,
  getAllAttendanceAdmin,
  getStatsWeek,
  logoutStop,
  getAdminStats,
  getEmployeeReportStats,
  getMyAttendance,
  syncMachineAttendance,
  startIdleTimer,
  resumeFromIdle,
  manualAttendanceUpdate,
  requestAssignment,
  startNamazTimer,
  stopNamazTimer,
  importAttendanceCsv,
} from "../Controller/attendanceController.js";
import { getSystemSettings } from "../Controller/adminController.js";

const router = express.Router();

router.post("/timer/start", startTimer);
router.post("/timer/stop", stopTimer);
router.post("/timer/pause", pauseTimer);
router.post("/timer/checkout", checkout);
router.post("/timer/logout-stop", logoutStop);
router.post("/attendance/sync", syncMachineAttendance);
router.post("/attendance/manual-override", manualAttendanceUpdate);
router.post("/attendance/import-csv", importAttendanceCsv);
router.post("/timer/idle/start", startIdleTimer);
router.post("/timer/idle/resume", resumeFromIdle);
router.post("/timer/assignment/request", requestAssignment);
router.post("/timer/namaz/start", startNamazTimer);
router.post("/timer/namaz/stop", stopNamazTimer);
router.get("/system/settings", getSystemSettings);

// Test Trigger for Namaz
router.post("/admin/test-namaz", async (req, res) => {
  try {
    const io = req.app.get("io");
    if (io) {
      io.emit("namaz_start", {
        time: "TEST",
        duration: req.body.duration || 60 // 1 minute default for test
      });
      res.json({ message: "Namaz test event triggered" });
    } else {
      res.status(500).json({ message: "Socket.IO not initialized" });
    }
  } catch (err) {
    res.status(500).json({ message: "Error triggering namaz", error: err.message });
  }
});

router.get("/timer/active/:employeeId", getActiveTimer);
router.get("/break/active/:employeeId", getActiveBreak);
router.get("/idle/active/:employeeId", getActiveIdle);
router.get("/idle/history/:employeeId", getIdleHistory);
router.get("/timer/status/:employeeId", getCurrentStatus);
router.get("/stats/today/:employeeId", getStatsToday);
router.get("/stats/week/:employeeId", getStatsWeek);
router.get("/attendance/all", getAllAttendanceAdmin);
router.get("/admin/stats", getAdminStats);
router.get("/stats/report/:employeeId", getEmployeeReportStats);
router.get("/attendance/my/:employeeId", getMyAttendance);

export default router;
