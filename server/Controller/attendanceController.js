import mongoose from "mongoose";
import Attendance from "../Model/attendance.js";
import Employee from "../Model/employee.js";
import Task from "../Model/task.js";
import Leave from "../Model/leave.js";
import Settings from "../Model/settings.js";
import Holiday from "../Model/holiday.js";
import Idle from "../Model/idle.js";
import Client from "../Model/client.js";
import Project from "../Model/project.js";
import { getTodayStart } from "../utils/dateUtils.js";
import AssignmentRequest from "../Model/AssignmentRequest.js";
import { stopActiveTask } from "./taskController.js";
import KanbanItem from "../Model/KanbanItem.js";
import Department from "../Model/department.js";

// --- Constants ---
const STALE_THRESHOLD_SECONDS = 1800; // Increased to 30 minutes for unstable WiFi recovery

// --- Helper Functions ---
const findActiveTaskOrKanban = async (query) => {
  let item = await Task.findOne(query);
  if (!item) {
    item = await KanbanItem.findOne(query);
  }
  return item;
};

const findTasksAndKanbans = async (query, populateOptions = []) => {
  let tq = Task.find(query);
  let kq = KanbanItem.find(query);

  populateOptions.forEach((opt) => {
    tq = tq.populate(opt);
    kq = kq.populate(opt);
  });

  const [tasks, kanbans] = await Promise.all([tq, kq]);
  return [...tasks, ...kanbans];
};
export const calculateLiveAttendanceStats = (record, activeIdleSessions = [], tasks = [], effectiveNow, isStale, breakAllowance = 3600) => {
  if (!record) return null;

  const status = record.status;
  const effectiveNowVal = effectiveNow || Date.now();

  // 1. Total Span in Company (Working Hours)
  const checkInTime = record.firstCheckIn ? new Date(record.firstCheckIn).getTime() : 0;
  const checkOutTime = record.lastCheckOut ? new Date(record.lastCheckOut).getTime() : effectiveNowVal;
  const workDuration = (checkInTime > 0) ? Math.floor((checkOutTime - checkInTime) / 1000) : 0;

  // 2. Base metrics from DB
  let baseProductive = (record.productiveDuration || 0);
  let breakDuration = (record.breakDuration || 0);
  let liveNamaz = 0;
  let liveAwaiting = 0;
  let liveIdle = 0;

  const statusChangeTime = record.lastStatusChange ? new Date(record.lastStatusChange).getTime() : record.date.getTime();
  const elapsed = Math.max(0, (effectiveNowVal - statusChangeTime) / 1000);

  // 3. Live increments for current status
  if (!record.lastCheckOut) {
    if (status === "namaz") {
      liveNamaz = elapsed;
    } else if (status === "break") {
      const remainingBreak = Math.max(0, breakAllowance - breakDuration);
      const addedBreak = Math.min(elapsed, remainingBreak);
      breakDuration += addedBreak;
      liveIdle += Math.max(0, elapsed - addedBreak);
    } else if (status === "idle") {
      const activeIdle = activeIdleSessions.find(i => i.employee?.toString() === record.employee?.toString());
      if (activeIdle && activeIdle.isAwaitingAssignment) {
        liveAwaiting = elapsed;
      } else {
        liveIdle = elapsed;
      }
    }
  }

  // 4. Live increments for active tasks
  const activeTask = tasks.find(t => {
    if (t.status !== "In Progress") return false;
    const empId = record.employee?.toString();
    if (t.poolType === 'collaborative') {
      const myC = t.contributions?.find(c => c.employee.toString() === empId);
      return myC && myC.activeSessionStart != null;
    }
    return t.employee?.toString() === empId && t.activeSessionStart != null;
  });

  let liveTaskTime = 0;
  if (activeTask && !record.lastCheckOut) {
    let sessionStart = activeTask.activeSessionStart;
    if (activeTask.poolType === 'collaborative') {
      const myC = activeTask.contributions.find(c => c.employee.toString() === record.employee?.toString());
      sessionStart = myC.activeSessionStart;
    }
    const recordMidnight = new Date(record.date).getTime();
    const effectiveStart = Math.max(new Date(sessionStart).getTime(), recordMidnight);
    liveTaskTime = Math.max(0, (effectiveNowVal - effectiveStart) / 1000);
  }

  // 5. Productive = Base + LiveTask + StoredNamaz + LiveNamaz
  const totalProductive = baseProductive + liveTaskTime + (record.namazDuration || 0) + liveNamaz;
  const totalAwaiting = (record.awaitingAssignmentDuration || 0) + liveAwaiting;
  const approvedIdle = (record.approvedIdleDuration || 0);

  // 6. Dose Off Calculation
  let doseOffDuration = 0;
  if (record.isDoseOffOverridden) {
    doseOffDuration = (record.doseOffDuration || 0) + liveIdle;
  } else {
    // Dose Off = Total Span - (Productive + Break + ApprovedIdle + Awaiting)
    doseOffDuration = Math.max(0, workDuration - (totalProductive + breakDuration + approvedIdle + totalAwaiting));
  }

  return {
    workDuration,
    productiveDuration: Math.round(totalProductive),
    breakDuration: Math.round(breakDuration),
    doseOffDuration: Math.round(doseOffDuration),
    awaitingAssignmentDuration: Math.round(totalAwaiting),
    approvedIdleDuration: Math.round(approvedIdle),
    namazDuration: Math.round((record.namazDuration || 0) + liveNamaz),
    status,
    firstCheckIn: record.firstCheckIn,
    lastCheckOut: record.lastCheckOut,
    inOffice: !!record.firstCheckIn && !record.lastCheckOut && !isStale,
    isDoseOffOverridden: !!record.isDoseOffOverridden
  };
};

const getActiveOffDays = (emp, date, globalWeeklyOffs) => {
  if (!emp || !emp.rosterHistory || emp.rosterHistory.length === 0) {
    return globalWeeklyOffs || [0];
  }

  // Find the last roster entry that was effective ON or BEFORE the given date
  // Assumes rosterHistory is sorted chronologically by effectiveFrom (which it naturally is via push)
  let activeRoster = null;
  for (let i = emp.rosterHistory.length - 1; i >= 0; i--) {
    if (new Date(emp.rosterHistory[i].effectiveFrom).getTime() <= date.getTime()) {
      activeRoster = emp.rosterHistory[i];
      break;
    }
  }

  // If no roster was effective yet (e.g. looking at a date before they had any roster),
  // fallback to the global weekly offs which was the behavior before they had custom ones.
  if (!activeRoster) {
    return globalWeeklyOffs || [0];
  }

  return activeRoster.daysOff;
};

export const startTimer = async (req, res) => {
  try {
    const { employeeId } = req.body;
    const today = getTodayStart();

    let attendance = await Attendance.findOne({
      employee: employeeId,
      date: today,
    });
    if (!attendance) {
      attendance = new Attendance({
        employee: employeeId,
        date: today,
        firstCheckIn: new Date(),
        productiveDuration: 900, // 15 minutes productivity bonus
      });

      // Snapshot required hours from Roster or fallback to employee profile
      const Roster = (await import("../Model/roster.js")).default;
      const rosterToday = await Roster.findOne({ employee: employeeId, date: today });
      
      if (rosterToday && rosterToday.requiredHours) {
        attendance.requiredHours = rosterToday.requiredHours;
      } else {
        const emp = await Employee.findById(employeeId);
        if (emp) {
          attendance.requiredHours = emp.currentDailyRequiredHours || 8;
        }
      }
    }

    if (attendance.status === "working") {
      return res.json({ message: "Already working", attendance });
    }

    if (attendance.status === "checked-out") {
      return res.status(403).json({
        message:
          "You have already checked out for today. Please wait until tomorrow.",
      });
    }

    if (attendance.status === "break" || attendance.status === "stopped" || attendance.status === "idle") {
      const statusChangeTime = attendance.lastStatusChange ? attendance.lastStatusChange.getTime() : (attendance.createdAt?.getTime() || Date.now());
      const elapsed = Math.max(0, (Date.now() - statusChangeTime) / 1000);
      attendance.workDuration = Math.max(0, (Date.now() - attendance.firstCheckIn.getTime()) / 1000);
      if (attendance.status === "break") {
        const breakAllowance = (await Settings.findOne({ effectiveTo: null }))?.breakAllowance || 3600;
        const remaining = breakAllowance - attendance.breakDuration;
        const addedBreak = Math.max(0, Math.min(elapsed, remaining));
        const addedIdle = Math.max(0, elapsed - addedBreak);

        attendance.breakDuration += addedBreak;
        attendance.idleDuration = (attendance.idleDuration || 0) + addedIdle;
      } else if (attendance.status === "idle") {
        attendance.idleDuration = (attendance.idleDuration || 0) + elapsed;
        // Close running idle records if resuming via start (uncommon but possible)
        await Idle.updateMany(
          { employee: employeeId, status: "running" },
          { $set: { status: "stopped", endTime: new Date(), duration: Math.floor(elapsed), reason: "System: Resumed via startTimer" } }
        );
      }
    }

    attendance.status = "working";
    attendance.lastStatusChange = new Date();
    await attendance.save();

    res.json({ message: "Work started/resumed", attendance });
  } catch (error) {
    res.status(500).json({ message: "Server error" });
  }
};

export const stopTimer = async (req, res) => {
  try {
    const { employeeId } = req.body;
    const today = getTodayStart();

    let attendance = await Attendance.findOne({
      employee: employeeId,
      date: today,
    });
    if (!attendance || attendance.status !== "working") {
      return res.status(400).json({ message: "Not working" });
    }

    const now = new Date();
    attendance.workDuration = Math.max(0, (now.getTime() - attendance.firstCheckIn.getTime()) / 1000);

    attendance.status = "break";
    attendance.lastStatusChange = new Date();
    await attendance.save();

    res.json({ message: "Break started", attendance });
  } catch (error) {
    res.status(500).json({ message: "Server error" });
  }
};

// Start Idle Timer (triggered by auto-idle after 15 min)
export const startIdleTimer = async (req, res) => {
  try {
    const { employeeId, duration } = req.body;
    const today = getTodayStart();

    let attendance = await Attendance.findOne({
      employee: employeeId,
      date: today,
    });
    if (!attendance) {
      return res.status(404).json({ message: "Attendance record not found" });
    }

    if (attendance.status === "idle") {
      // If already idle, find the existing running record and return 200
      const existingIdle = await Idle.findOne({ employee: employeeId, status: "running" });
      return res.status(200).json({ message: "Already in idle", attendance, idleId: existingIdle?._id });
    }

    if (attendance.status !== "working") {
      return res.status(400).json({ message: `Cannot start idle from status: ${attendance.status}` });
    }

    const now = new Date();
    // Update workDuration to the full span from check-in to now (User's 'unstopped' rule)
    attendance.workDuration = Math.max(0, (now.getTime() - attendance.firstCheckIn.getTime()) / 1000);
    // Note: We don't add to attendance.idleDuration here; it will be added in resumeFromIdle or getStatsToday live.

    attendance.status = "idle";
    attendance.lastStatusChange = duration ? new Date(Date.now() - duration * 1000) : new Date();
    await attendance.save();

    // Stop any active tasks for this employee with reason "Inactivity" (Pauses them)
    await stopActiveTask(employeeId, "Inactivity");

    // Close any stray 'running' idle records for this employee to prevent duplicate key error
    const strayIdles = await Idle.find({ employee: employeeId, status: "running" });
    const nowForStray = new Date();
    for (const stray of strayIdles) {
      stray.status = "stopped";
      stray.endTime = nowForStray;
      stray.duration = Math.max(0, Math.floor((nowForStray - stray.startTime.getTime()) / 1000));
      if (!stray.reason) stray.reason = "System: Forced stop on new idle start";
      await stray.save();
    }

    // Create a new Idle document to track this idle session
    // Backdate start time if duration provided
    const idleRecord = new Idle({
      employee: employeeId,
      startTime: duration ? new Date(Date.now() - duration * 1000) : new Date(),
      status: "running",
    });
    await idleRecord.save();

    // Emit socket event for real-time update
    const io = req.app.get("io");
    if (io) {
      io.emit("attendance_update", {
        employeeId: employeeId.toString(),
        status: "idle",
        type: "idle",
        serverTime: new Date(),
        statusChangedAt: duration ? new Date(Date.now() - duration * 1000) : new Date(),
      });
    }

    res.json({ message: "Idle started", attendance, idleId: idleRecord._id });
  } catch (error) {
    console.error("Error in startIdleTimer:", error);
    res.status(500).json({ message: "Server error" });
  }
};


// Resume from Idle (when employee provides a reason)
export const resumeFromIdle = async (req, res) => {
  try {
    const { employeeId, reason } = req.body;
    const today = getTodayStart();

    // Validate reason
    if (!reason || reason.trim().length === 0) {
      return res.status(400).json({ message: "Reason is required to resume from idle" });
    }

    let attendance = await Attendance.findOne({
      employee: employeeId,
      date: today,
    });

    // Idempotent: if already resumed (working), treat as success to handle race conditions
    // (e.g. socket auto-resume fires just before manual modal close)
    if (!attendance) {
      return res.status(404).json({ message: "Attendance record not found" });
    }
    if (attendance.status !== "idle") {
      return res.status(200).json({ message: "Already resumed from idle", alreadyResumed: true });
    }

    // Find the active idle session
    const idleRecord = await Idle.findOne({
      employee: employeeId,
      status: "running",
    }).sort({ startTime: -1 });

    if (!idleRecord) {
      // If attendance is "idle" but no running session, self-correct the attendance and treat as success
      attendance.status = "working";
      attendance.lastStatusChange = new Date();
      await attendance.save();
      return res.status(200).json({ message: "Already resumed or no active idle session found", alreadyResumed: true });
    }

    // Calculate idle duration
    const now = new Date();
    let idleDuration = req.body.duration || Math.floor((now - idleRecord.startTime.getTime()) / 1000);

    // Update idle record
    idleRecord.endTime = now;
    idleRecord.duration = idleDuration;
    idleRecord.status = "stopped";
    idleRecord.reason = reason.trim();
    // Don't overwrite approval status for awaiting-assignment idles (already auto-approved)
    if (!idleRecord.isAwaitingAssignment) {
      idleRecord.approvalStatus = "pending";
    }
    await idleRecord.save();

    // Update attendance - add idle duration to idleDuration field
    attendance.idleDuration = (attendance.idleDuration || 0) + idleDuration;

    // IF this was an 'Awaiting Assignment' request, track it separately too
    if (idleRecord.isAwaitingAssignment) {
      attendance.awaitingAssignmentDuration = (attendance.awaitingAssignmentDuration || 0) + idleDuration;
    }

    // Resume working status
    attendance.status = "working";
    attendance.lastStatusChange = now;
    await attendance.save();

    // Emit socket event for real-time update
    const io = req.app.get("io");
    if (io) {
      io.emit("attendance_update", {
        employeeId: employeeId.toString(),
        status: "working",
        type: "resume",
        serverTime: now,
        statusChangedAt: now,
      });

      // If resolving an assignment request, mark it resolved
      await AssignmentRequest.updateMany(
        { employee: employeeId, status: "pending" },
        { status: "resolved", resolvedAt: now }
      );

      // Notify admins of new pending idle request
      io.emit("idle_request_created", {
        idleId: idleRecord._id,
        employeeId: employeeId.toString(),
        duration: idleDuration,
        reason: reason.trim(),
        timestamp: now,
      });
    }

    res.json({
      message: "Resumed from idle",
      attendance,
      idleId: idleRecord._id,
      pendingApproval: true
    });
  } catch (error) {
    console.error("Resume from idle error:", error);
    res.status(500).json({ message: "Server error" });
  }
};

export const requestAssignment = async (req, res) => {
  console.log("[requestAssignment] Started for employee:", req.body.employeeId);
  try {
    const { employeeId } = req.body;
    const today = getTodayStart();

    // 1. Validate employee has zero active tasks that are NOT completed or under review
    const blockingTasksCount = await Task.countDocuments({
      $or: [{ employees: employeeId }, { employee: employeeId }],
      status: { $in: ["In Progress", "Pending", "Revision Required", "Late Submission"] }
    });

    if (blockingTasksCount > 0) {
      console.log("[requestAssignment] Validation failed: active blocking tasks found");
      return res.status(400).json({
        message: "You cannot signal availability because you still have active tasks to finish."
      });
    }

    let attendance = await Attendance.findOne({ employee: employeeId, date: today });
    if (!attendance) {
      console.log("[requestAssignment] Error: Attendance not found");
      return res.status(404).json({ message: "Attendance record not found" });
    }

    if (attendance.status === "idle") {
      console.log("[requestAssignment] Error: Already idle");
      return res.status(400).json({ message: "Already in idle status" });
    }

    const now = new Date();
    attendance.workDuration = Math.max(0, (now.getTime() - attendance.firstCheckIn.getTime()) / 1000);

    attendance.status = "idle";
    attendance.lastStatusChange = now;
    await attendance.save();

    // Create AssignmentRequest
    const assignmentRequest = new AssignmentRequest({
      employee: employeeId,
      status: "pending"
    });
    await assignmentRequest.save();

    // Prevent E11000 duplicate key error by stopping any existing running Idles
    const existingIdles = await Idle.find({ employee: employeeId, status: "running" });
    for (const idle of existingIdles) {
      idle.status = "stopped";
      idle.endTime = now;
      idle.duration = Math.floor((now - idle.startTime) / 1000);
      await idle.save();
    }

    // Create Idle record (Auto-Approved for Availability Signaling)
    const idleRecord = new Idle({
      employee: employeeId,
      startTime: now,
      status: "running",
      isAwaitingAssignment: true,
      reason: "I dont have Task to do so i am waiting for my new Assignment.",
      approvalStatus: "approved"
    });
    await idleRecord.save();

    console.log("[requestAssignment] Records created. Starting notification flow...");

    // Notify Hierarchy in a separate try-catch to prevent 500 if notification fails
    try {
      const employee = await Employee.findById(employeeId).populate("department");
      const io = req.app.get("io");
      if (io && employee) {
        const headsToNotify = new Set();

        // Dept Head
        if (employee.department?.head) {
          headsToNotify.add(employee.department.head.toString());
        }

        // Notify all global admins and superadmins
        const globalAdmins = await Employee.find({ role: { $in: ["admin", "superadmin"] } });
        globalAdmins.forEach(admin => {
          headsToNotify.add(admin._id.toString());
        });

        // Project Lead/Team Lead of active projects employee is in
        const activeProjects = await Project.find({
          members: employeeId,
          status: "active"
        });

        activeProjects.forEach(p => {
          if (p.teamLead) {
            headsToNotify.add(p.teamLead.toString());
          }
        });

        // Notify all identified heads
        headsToNotify.forEach(id => {
          io.to(id).emit("notification", {
            type: "AWAITING_ASSIGNMENT",
            title: "Task Request",
            message: `${employee.fullName} is awaiting a new task assignment.`,
            employeeId: employeeId,
            timestamp: now
          });
        });

        // Also general update for admin dashboard
        io.emit("attendance_update", {
          employeeId: employeeId.toString(),
          status: "idle",
          type: "awaiting_assignment",
          serverTime: now,
          statusChangedAt: now,
        });
      }
    } catch (notifError) {
      console.error("[requestAssignment] Notification error (non-fatal):", notifError);
    }

    res.json({ message: "Assignment request signaled", attendance, idleId: idleRecord._id });
  } catch (error) {
    console.error("requestAssignment error:", error);
    try {
      const fs = await import("fs");
      fs.writeFileSync("/tmp/my_backend_error.log", error.stack || String(error));
    } catch (fsErr) {
      console.error("Failed to write error log:", fsErr);
    }
    res.status(500).json({ message: "Server error", details: error.message, stack: error.stack });
  }
};
export const pauseTimer = async (req, res) => {
  try {
    const { employeeId } = req.body;
    const today = getTodayStart();

    let attendance = await Attendance.findOne({
      employee: employeeId,
      date: today,
    });
    if (
      !attendance ||
      (attendance.status !== "working" && attendance.status !== "break")
    ) {
      return res.status(400).json({ message: "No active session to stop" });
    }

    const now = new Date();
    // Update workDuration to the full span from check-in to now (User's 'unstopped' rule)
    attendance.workDuration = Math.max(0, (now.getTime() - attendance.firstCheckIn.getTime()) / 1000);

    const statusChangeTime = attendance.lastStatusChange ? attendance.lastStatusChange.getTime() : (attendance.createdAt?.getTime() || now.getTime());
    const elapsed = Math.max(0, (now.getTime() - statusChangeTime) / 1000);
    if (attendance.status === "break") {
      const breakAllowance = (await Settings.findOne({ effectiveTo: null }))?.breakAllowance || 3600;
      const remaining = breakAllowance - attendance.breakDuration;
      const addedBreak = Math.max(0, Math.min(elapsed, remaining));
      const addedIdle = Math.max(0, elapsed - addedBreak);

      attendance.breakDuration += addedBreak;
      attendance.idleDuration = (attendance.idleDuration || 0) + addedIdle;
    }

    attendance.status = "stopped";
    attendance.lastStatusChange = new Date();
    await attendance.save();

    // Stop any active tasks for this employee
    await stopActiveTask(employeeId);

    res.json({ message: "Timer stopped", attendance });
  } catch (error) {
    res.status(500).json({ message: "Server error" });
  }
};

export const startNamazTimer = async (req, res) => {
  try {
    const { employeeId } = req.body;
    const today = getTodayStart();

    let attendance = await Attendance.findOne({ employee: employeeId, date: today });
    if (!attendance) return res.status(404).json({ message: "Attendance not found" });

    // Transition logic: Close current state
    const now = new Date();
    attendance.workDuration = Math.max(0, (now.getTime() - attendance.firstCheckIn.getTime()) / 1000);
    
    const statusChangeTime = attendance.lastStatusChange ? attendance.lastStatusChange.getTime() : (attendance.createdAt?.getTime() || now.getTime());
    const elapsed = (now - statusChangeTime) / 1000;
    if (attendance.status === "break") {
      const breakAllowance = (await Settings.findOne({ effectiveTo: null }))?.breakAllowance || 3600;
      const remaining = breakAllowance - attendance.breakDuration;
      const addedBreak = Math.max(0, Math.min(elapsed, remaining));
      const addedIdle = Math.max(0, elapsed - addedBreak);
      attendance.breakDuration += addedBreak;
      attendance.idleDuration = (attendance.idleDuration || 0) + addedIdle;
    } else if (attendance.status === "idle") {
      const activeIdle = await Idle.findOne({ employee: employeeId, status: "running" }).sort({ startTime: -1 });
      if (activeIdle) {
        activeIdle.status = "stopped";
        activeIdle.endTime = now;
        activeIdle.duration = Math.floor((now - activeIdle.startTime.getTime()) / 1000);
        await activeIdle.save();
        attendance.idleDuration = (attendance.idleDuration || 0) + activeIdle.duration;
      }
    }

    // Save active tasks to resume later
    const activeRegularTasks = await Task.find({
      $or: [
        { activeSessionStart: { $ne: null }, employee: employeeId },
        { activeSessionStart: { $ne: null }, employees: employeeId },
        { "contributions.activeSessionStart": { $ne: null }, "contributions.employee": employeeId }
      ]
    });

    const activeKanbanTasks = await KanbanItem.find({
      $or: [
        { activeSessionStart: { $ne: null }, assignedTo: employeeId },
        { "contributions.activeSessionStart": { $ne: null }, "contributions.employee": employeeId }
      ]
    });

    attendance.activeTasksBeforeNamaz = [...activeRegularTasks, ...activeKanbanTasks].map(t => t._id);
    attendance.status = "namaz";
    attendance.lastStatusChange = now;
    await attendance.save();

    // Stop the tasks
    await stopActiveTask(employeeId, "Namaz");

    // Emit socket event for real-time update
    const io = req.app.get("io");
    if (io) {
      io.emit("attendance_update", {
        employeeId: employeeId.toString(),
        status: "namaz",
        type: "namaz",
        serverTime: now,
        statusChangedAt: now,
      });
    }

    res.json({ message: "Namaz started", attendance });
  } catch (error) {
    res.status(500).json({ message: "Server error" });
  }
};

export const stopNamazTimer = async (req, res) => {
  try {
    const { employeeId, isTimeout } = req.body;
    const today = getTodayStart();

    let attendance = await Attendance.findOne({ employee: employeeId, date: today });
    if (!attendance || attendance.status !== "namaz") {
      return res.status(400).json({ message: "Not in namaz status" });
    }

    const now = new Date();
    const statusChangeTime = attendance.lastStatusChange ? attendance.lastStatusChange.getTime() : (attendance.createdAt?.getTime() || now.getTime());
    const elapsed = (now - statusChangeTime) / 1000;
    attendance.namazDuration = (attendance.namazDuration || 0) + elapsed;

    if (isTimeout) {
      // If timeout, go to idle (Dose Off)
      attendance.status = "idle";
      attendance.lastStatusChange = now;
      await attendance.save();

      // Drop any active task for this employee
      const activeTask = await findActiveTaskOrKanban({
        employee: employeeId,
        activeSessionStart: { $ne: null }
      });

      if (activeTask) {
        // Calculate accrued time before dropping
        const sessionElapsed = (now - activeTask.activeSessionStart.getTime()) / 1000;
        activeTask.totalTime = (activeTask.totalTime || 0) + sessionElapsed;

        // Update contributions if collaborative
        if (activeTask.poolType === 'collaborative') {
          const myC = activeTask.contributions.find(c => c.employee.toString() === employeeId.toString());
          if (myC) {
            myC.totalTime = (myC.totalTime || 0) + sessionElapsed;
            myC.activeSessionStart = null;
          }
        }

        activeTask.status = "Pending";
        activeTask.activeSessionStart = null;
        await activeTask.save();

        // Emit task_update for the employee
        const io = req.app.get("io");
        if (io) {
          io.emit("task_update", { employeeId });
        }
      }

      const idleRecord = new Idle({
        employee: employeeId,
        startTime: now,
        status: "running",
        reason: "Namaz Timeout Auto-Pause"
      });
      await idleRecord.save();
      res.json({ message: "Namaz timeout, task dropped, moved to idle", attendance, isIdle: true });
    } else {
      // Regular resume - restart any tasks that were running before Namaz
      if (attendance.activeTasksBeforeNamaz && attendance.activeTasksBeforeNamaz.length > 0) {
        for (const taskId of attendance.activeTasksBeforeNamaz) {
          // Try regular Task first
          let task = await Task.findById(taskId);
          let Model = Task;
          if (!task) {
            task = await KanbanItem.findById(taskId);
            Model = KanbanItem;
          }

          if (task && (task.status === "Pending" || task.status === "In Progress" || task.status === "Assigned to")) {
            const updateFields = { 
              status: task.isKanban ? "Assigned to" : "In Progress", 
              activeSessionStart: now 
            };

            if (task.contributions) {
              task.contributions.forEach(c => {
                if (c.employee.toString() === employeeId.toString()) {
                  c.activeSessionStart = now;
                }
              });
              updateFields.contributions = task.contributions;
            }

            await Model.updateOne({ _id: task._id }, { $set: updateFields });
          }
        }
        attendance.activeTasksBeforeNamaz = []; // Clear the list
      }

      attendance.status = "working";
      attendance.lastStatusChange = now;
      await attendance.save();

      // Emit socket event for real-time update
      const io = req.app.get("io");
      if (io) {
        io.emit("attendance_update", {
          employeeId: employeeId.toString(),
          status: "working",
          type: "resume",
          serverTime: now,
          statusChangedAt: now,
        });
        io.emit("task_update", { employeeId }); // Notify frontend to refresh tasks
      }

      res.json({ message: "Namaz ended, resumed work and tasks", attendance });
    }
  } catch (error) {
    res.status(500).json({ message: "Server error" });
  }
};

export const checkout = async (req, res) => {
  try {
    const { employeeId } = req.body;
    const today = getTodayStart();

    let attendance = await Attendance.findOne({
      employee: employeeId,
      date: today,
    });
    if (!attendance)
      return res.status(404).json({ message: "No attendance today" });

    if (attendance.status !== "none" && attendance.status !== "checked-out") {
      const now = new Date();
      // 1. RECOVERY LOGIC: Refresh activity BEFORE performing calculations
      // This allows the user to "recover" elapsed time if they reconnect within the stale threshold.
      attendance.lastDashboardActivity = new Date();
      
      // 2. Perform Duration Calculations
      const lastActivity = attendance.lastDashboardActivity ? new Date(attendance.lastDashboardActivity) : new Date(attendance.lastStatusChange);
      const staleThresholdMs = STALE_THRESHOLD_SECONDS * 1000;
      const isStale = (now.getTime() - lastActivity.getTime()) > staleThresholdMs;

      const effectiveNow = isStale ? lastActivity : now;
      const elapsedSinceLastChange = Math.max(0, (effectiveNow.getTime() - new Date(attendance.lastStatusChange).getTime()) / 1000);

      const nowDate = new Date();
      const statusChangeTime = attendance.lastStatusChange ? attendance.lastStatusChange.getTime() : attendance.createdAt?.getTime() || nowDate.getTime();
      const elapsed = Math.max(0, (nowDate.getTime() - statusChangeTime) / 1000);
      const nowDateValue = nowDate.getTime();
      // Update workDuration to the full span from check-in to now (User's 'unstopped' rule)
      attendance.workDuration = Math.max(0, (nowDateValue - attendance.firstCheckIn.getTime()) / 1000);
      if (attendance.status === "break") {
        const breakAllowance = (await Settings.findOne({ effectiveTo: null }))?.breakAllowance || 3600;
        const remaining = breakAllowance - attendance.breakDuration;
        const addedBreak = Math.max(0, Math.min(elapsed, remaining));
        const addedIdle = Math.max(0, elapsed - addedBreak);

        attendance.breakDuration += addedBreak;
        attendance.idleDuration = (attendance.idleDuration || 0) + addedIdle;
      }
    }

    attendance.status = "checked-out";
    attendance.lastStatusChange = new Date();
    attendance.lastCheckOut = new Date();

    // Stop any active tasks for this employee
    await stopActiveTask(employeeId);

    // --- Shortage Calculation ---
    // Only calculate if we are genuinely checking out for the day
    const requiredSeconds = (attendance.requiredHours || 8) * 3600;
    const totalWorkedSeconds = attendance.workDuration; // Updated above
    const shortageSeconds = requiredSeconds - totalWorkedSeconds;
    const shortageHours = shortageSeconds / 3600;

    attendance.hoursShortage = shortageHours;

    // Calculate Cumulative
    // Find latest previous record
    const lastRecord = await Attendance.findOne({
      employee: employeeId,
      date: { $lt: today },
    }).sort({ date: -1 });

    const prevCumulative = lastRecord ? lastRecord.cumulativeShortage || 0 : 0;
    attendance.cumulativeShortage = prevCumulative + shortageHours;

    await attendance.save();

    res.json({ message: "Checked out", attendance });
  } catch (error) {
    res.status(500).json({ message: "Server error" });
  }
};

export const getActiveTimer = async (req, res) => {
  const today = getTodayStart();
  const attendance = await Attendance.findOne({
    employee: req.params.employeeId,
    date: today,
    status: "working",
  });
  if (!attendance) return res.json(null);
  const statusChangeTime = attendance.lastStatusChange ? attendance.lastStatusChange.getTime() : (attendance.createdAt?.getTime() || Date.now());
  const elapsedSeconds = Math.floor(
    (Date.now() - statusChangeTime) / 1000
  );
  res.json({ elapsedSeconds });
};

export const getActiveBreak = async (req, res) => {
  const today = getTodayStart();
  const attendance = await Attendance.findOne({
    employee: req.params.employeeId,
    date: today,
    status: "break",
  });
  if (!attendance) return res.json(null);
  const statusChangeTime = attendance.lastStatusChange ? attendance.lastStatusChange.getTime() : (attendance.createdAt?.getTime() || Date.now());
  const elapsedSeconds = Math.floor(
    (Date.now() - statusChangeTime) / 1000
  );
  res.json({ elapsedSeconds: Math.min(elapsedSeconds, 3600) });
};

export const getActiveIdle = async (req, res) => {
  try {
    const today = getTodayStart();
    const employeeId = req.params.employeeId;

    // First ensure they are in idle status
    const attendance = await Attendance.findOne({ employee: employeeId, date: today, status: "idle" });
    if (!attendance) return res.json(null);

    // Find the actual running Idle record
    const idleRecord = await Idle.findOne({ employee: employeeId, status: "running" }).sort({ startTime: -1 });
    if (!idleRecord) {
      // Fallback to attendance timestamp if record missing
      const statusChangeTime = attendance.lastStatusChange ? attendance.lastStatusChange.getTime() : attendance.createdAt?.getTime() || Date.now();
      const elapsedSeconds = Math.max(0, Math.floor((Date.now() - statusChangeTime) / 1000));
      return res.json({ elapsedSeconds, isAwaitingAssignment: false });
    }

    const elapsedSeconds = Math.max(0, Math.floor((Date.now() - idleRecord.startTime.getTime()) / 1000));
    res.json({
      elapsedSeconds,
      isAwaitingAssignment: !!idleRecord.isAwaitingAssignment,
      startTime: idleRecord.startTime,
      status: idleRecord.status
    });
  } catch (error) {
    res.status(500).json(null);
  }
};

export const getIdleHistory = async (req, res) => {
  try {
    const { employeeId } = req.params;
    const idleSessions = await Idle.find({
      employee: employeeId,
      isAwaitingAssignment: { $ne: true }
    })
      .sort({ createdAt: -1 })
      .populate("reviewedBy", "name")
      .lean();

    const result = idleSessions.map((session) => ({
      _id: session._id,
      startTime: session.startTime,
      endTime: session.endTime,
      duration: session.duration,
      status: session.status,
      reason: session.reason || "",
      approvalStatus: session.approvalStatus,
      reviewNote: session.reviewNote || "",
      reviewedBy: session.reviewedBy ? session.reviewedBy.name : null,
      reviewedAt: session.reviewedAt,
      createdAt: session.createdAt,
    }));

    res.json(result);
  } catch (error) {
    console.error("Error fetching idle history:", error);
    res.status(500).json({ message: "Server error" });
  }
};

export const getCurrentStatus = async (req, res) => {
  try {
    const today = getTodayStart();
    const employeeId = req.params.employeeId;

    let attendance = await Attendance.findOne({
      employee: employeeId,
      date: today,
    });

    if (!attendance) {
      const yesterday = new Date(today);
      yesterday.setDate(yesterday.getDate() - 1);
      attendance = await Attendance.findOne({
        employee: employeeId,
        date: yesterday,
        status: { $ne: "checked-out" }
      });

      if (attendance) {
        const currentHour = new Date().getHours();
        const checkInHour = attendance.firstCheckIn ? new Date(attendance.firstCheckIn).getHours() : 0;
        const isNightShift = checkInHour >= 18;

        if (!isNightShift || (isNightShift && currentHour >= 14)) {
            // Use the smart finalize helper to determine the real checkout time
            await finalizeAttendanceRecord(attendance);
            attendance = null;
        }
      }
    }

    if (!attendance) return res.json({ status: "none" });
    res.json({ status: attendance.status });
  } catch (error) {
    res.status(500).json({ status: "none", message: "Error fetching status" });
  }
};

export const getStatsToday = async (req, res) => {
  try {
    const today = getTodayStart();
    const employeeId = req.params.employeeId;

    // 1. Primary: Find TODAY'S record
    let attendance = await Attendance.findOne({
      employee: employeeId,
      date: today,
    });

    // 2. Secondary: If no today record, check for an ACTIVE record from YESTERDAY
    // (This handles night shifts that haven't synchronized a new day yet)
    if (!attendance) {
      const yesterday = new Date(today);
      yesterday.setDate(yesterday.getDate() - 1);

      attendance = await Attendance.findOne({
        employee: employeeId,
        date: yesterday,
        status: { $ne: "checked-out" }
      });

      if (attendance) {
        const currentHour = new Date().getHours();
        const checkInHour = attendance.firstCheckIn ? new Date(attendance.firstCheckIn).getHours() : 0;
        const isNightShift = checkInHour >= 18;

        if (!isNightShift || (isNightShift && currentHour >= 14)) {
            // Use the smart finalize helper to determine the real checkout time
            await finalizeAttendanceRecord(attendance);
            attendance = null;
        }
      }
    }

    if (!attendance) {
        return res.json({
            totalWorkSeconds: 0,
            totalBreakSeconds: 0,
            cumulativeWorkSeconds: 0,
            cumulativeBreakSeconds: 0,
            totalDailySeconds: 0,
            remainingBreakSeconds: (await Settings.findOne({ effectiveTo: null }))?.breakAllowance || 3600,
            cumulativeShortage: 0,
            todayRequiredSeconds: 8 * 3600,
        });
    }

    // --- Stale Detection & Heartbeat Refresh ---
    const now = Date.now();
    const lastActivity = attendance.lastDashboardActivity ? attendance.lastDashboardActivity.getTime() : now;
    const isStale = (now - lastActivity) > (STALE_THRESHOLD_SECONDS * 1000);

    // IMPORTANT: Refresh dashboard heartbeat IMMEDIATELY.
    // If the user successfully reached the server, they are ACTIVE for this calculation.
    attendance.lastDashboardActivity = new Date();
    await attendance.save();

    let liveWork = attendance.workDuration;
    let liveBreak = attendance.breakDuration;
    let liveIdle = attendance.idleDuration || 0;
    let liveAwaiting = attendance.awaitingAssignmentDuration || 0;
    let runningIdleDuration = 0;
    let isLiveAwaiting = false;

    // Use capped 'current' time ONLY if the user is TRULY stale (i.e. this request didn't happen)
    // But since this request IS happening, we should arguably use 'now' for the calculation
    // to "recover" the gap since the last successful heartbeat.
    const effectiveNow = now; // Switch to using 'now' for live requests to recover time gaps.

    const statusChangeTime = attendance.lastStatusChange ? attendance.lastStatusChange.getTime() : attendance.createdAt?.getTime() || effectiveNow;
    const elapsed = Math.max(0, (effectiveNow - statusChangeTime) / 1000);

    if (attendance.status === "working") {
      liveWork += elapsed;
    } else if (attendance.status === "break") {
      const breakAllowance = settings?.breakAllowance || 3600;
      const remaining = Math.max(0, breakAllowance - attendance.breakDuration);
      const addedBreak = Math.min(elapsed, remaining);
      const addedIdle = Math.max(0, elapsed - addedBreak);
      liveBreak += addedBreak;
      liveIdle += addedIdle;
    } else if (attendance.status === "idle") {
      const activeIdle = await Idle.findOne({ employee: req.params.employeeId, status: "running" }).sort({ startTime: -1 });
      if (activeIdle) {
        runningIdleDuration = Math.max(0, (effectiveNow - activeIdle.startTime.getTime()) / 1000);
        liveIdle += runningIdleDuration;
        if (activeIdle.isAwaitingAssignment) {
          liveAwaiting += runningIdleDuration;
          isLiveAwaiting = true;
        }
      } else {
        runningIdleDuration = elapsed;
        liveIdle += elapsed;
        // Fallback for awaiting assignment if no active record found but status is idle
        const wasAwaiting = await Idle.findOne({ 
          employee: req.params.employeeId, 
          date: today, 
          isAwaitingAssignment: true,
          status: "running"
        });
        if (wasAwaiting) isLiveAwaiting = true;
      }
    } else if (attendance.status === "namaz") {
      liveWork += elapsed; // Namaz time is productive, add to work
    }

    // Include Namaz status info if active
    const isNamazActive = attendance.status === "namaz";
    const namazStartTime = isNamazActive ? attendance.lastStatusChange : null;
    const settings = await Settings.findOne({ effectiveTo: null });
    
    let namazDuration = settings?.namazDuration || 900; // Legacy default
    
    // If we have multiple namaz settings, try to find the one that matches the current time/window
    if (settings?.namazSettings && settings.namazSettings.length > 0) {
       const nowTimeObj = new Date();
       const currentMinutes = nowTimeObj.getHours() * 60 + nowTimeObj.getMinutes();
       
       for (const ns of settings.namazSettings) {
         const [h, m] = ns.time.split(":").map(Number);
         const nsStartMinutes = h * 60 + m;
         const nsEndMinutes = nsStartMinutes + Math.ceil(ns.duration / 60);
         
         // If current time is within this namaz window (allow 2 min slack before)
         if (currentMinutes >= nsStartMinutes - 2 && currentMinutes <= nsEndMinutes + 5) {
           namazDuration = ns.duration;
           break;
         }
       }
    }


    // Calculate live productive duration if a task is running
    let liveProd = attendance.productiveDuration || 0;
    const activeTask = await findActiveTaskOrKanban({
      $or: [
        {
          employee: req.params.employeeId,
          status: "In Progress",
          activeSessionStart: { $ne: null }
        },
        {
          contributions: {
            $elemMatch: {
              employee: req.params.employeeId,
              activeSessionStart: { $ne: null }
            }
          },
          status: "In Progress"
        }
      ]
    });
    let isActiveAndRunning = false;
    if (activeTask) {
      let sessionStart = activeTask.activeSessionStart;
      if (activeTask.poolType === 'collaborative') {
        const myContrib = activeTask.contributions.find(c => c.employee.toString() === req.params.employeeId.toString());
        sessionStart = myContrib ? myContrib.activeSessionStart : null;
      }
      if (sessionStart) {
        isActiveAndRunning = true;
        // CRITICAL: Cap task start at today's midnight to ensure today's stats are today-only
        const todayAtMidnight = getTodayStart().getTime();
        const effectiveStart = Math.max(new Date(sessionStart).getTime(), todayAtMidnight);
        
        // MATURE SYSTEM: Truncate task at the last machine punch if the employee is stale
        // or if the punch is a better representation of departure than current time.
        let effectiveEnd = effectiveNow;
        if (attendance.lastMachinePunch) {
          const punchTime = new Date(attendance.lastMachinePunch).getTime();
          // If they punched out AFTER starting the task, and we are considered stale, 
          // use the punch as the definitive end.
          if (punchTime > effectiveStart && (isStale || punchTime < effectiveNow)) {
             effectiveEnd = Math.min(effectiveNow, punchTime);
          }
        }

        const taskElapsed = Math.max(0, (effectiveEnd - effectiveStart) / 1000);
        liveProd += taskElapsed;
      }
    }

    const liveNamaz = (attendance.namazDuration || 0) + (attendance.status === "namaz" ? elapsed : 0);
    liveWork += (attendance.namazDuration || 0);
    liveProd += liveNamaz; // Include both completed and current namaz time

    // Total Working Hours = Full span from Check-In to Checkout/Now (User's 'unstopped' rule)
    // CRITICAL: We use literal Date.now() here, NOT effectiveNow, to honor the 'unstopped' rule
    // GUARD: If no check-in exists, span is 0
    const literalNow = Date.now();
    const firstCheckInTime = attendance.firstCheckIn ? new Date(attendance.firstCheckIn).getTime() : 0;
    const lastCheckOutTime = attendance.lastCheckOut ? new Date(attendance.lastCheckOut).getTime() : literalNow;
    const totalInCompanySeconds = (firstCheckInTime > 0) ? Math.floor((lastCheckOutTime - firstCheckInTime) / 1000) : 0;

    const doseOffSeconds = (attendance.isDoseOffOverridden)
      ? attendance.doseOffDuration + (
        ((attendance.status === 'idle' && !isLiveAwaiting) || 
         (attendance.status === 'working' && !isActiveAndRunning) || 
         (attendance.status === 'break' && (liveBreak + elapsed) > (settings?.breakAllowance || 3600)))
        ? elapsed : 0
      )
      : Math.max(0, totalInCompanySeconds - (liveProd + (attendance.approvedIdleDuration || 0) + (attendance.awaitingAssignmentDuration || 0) + liveBreak));

    const totalWorkingSeconds = totalInCompanySeconds;

    const requiredSeconds = (attendance.requiredHours || 8) * 3600;

    // Get previous cumulative shortage (from last record before today)
    const lastRecord = await Attendance.findOne({
      employee: req.params.employeeId,
      date: { $lt: today },
    }).sort({ date: -1 });
    const prevCumulative = lastRecord ? lastRecord.cumulativeShortage || 0 : 0;


    res.json({
      totalWorkSeconds: totalWorkingSeconds,
      totalBreakSeconds: liveBreak,
      idleDuration: liveIdle,
      awaitingAssignmentDuration: liveAwaiting,
      isAwaitingAssignment: isLiveAwaiting,
      approvedIdleDuration: attendance.approvedIdleDuration || 0,
      runningIdleDuration: runningIdleDuration,
      productiveDuration: liveProd,
      totalInCompanySeconds: totalInCompanySeconds,
      doseOffSeconds: doseOffSeconds,
      isDoseOffOverridden: !!attendance.isDoseOffOverridden,
      firstCheckIn: attendance.firstCheckIn,
      isTaskRunning: isActiveAndRunning,
      cumulativeWorkSeconds: totalWorkingSeconds,
      cumulativeBreakSeconds: attendance.breakDuration,
      totalDailySeconds: totalInCompanySeconds,
      remainingBreakSeconds: Math.max(0, (settings?.breakAllowance || 3600) - liveBreak),
      breakAllowance: settings?.breakAllowance || 3600,
      todayRequiredSeconds: requiredSeconds,
      prevCumulativeShortage: Number(prevCumulative) || 0,
      isNamazActive,
      namazStartTime,
      namazDuration,
      serverTime: Date.now(),
      isStale: isStale,
    });
  } catch (error) {
    res.status(500).json({ message: "Server error" });
  }
};

export const getAllAttendanceAdmin = async (req, res) => {
  try {
    const { userId } = req.query;
    const today = getTodayStart();
    const dayOfWeek = today.getDay();

    // 1. Fetch Config & Holidays for today
    const [settings, holiday] = await Promise.all([
      Settings.findOne({ effectiveTo: null }),
      Holiday.findOne({
        date: { $lte: today },
        endDate: { $gte: today },
        effectiveFrom: { $lte: today },
      }),
    ]);
    const globalWeeklyOffs = settings?.weeklyOffs || [0];

    // 2. Fetch Employees, Records & Active Idle Sessions
    // Build scoped query
    let empQuery = { designation: { $ne: "Admin" }, role: { $nin: ["superadmin"] } };

    if (userId) {
      const currentUser = await Employee.findById(userId).populate("department");
      if (currentUser) {
        const role = (currentUser.role || "").toLowerCase();
        const designation = (currentUser.designation || "").toLowerCase().replace(/\s+/g, "");
        const isSuperAdmin = role === "superadmin" || designation === "superadmin";

        if (!isSuperAdmin) {
          const permissions = currentUser.permissions || [];
          
          const hasNewPerms = permissions.some(p => p.startsWith("attendance:"));
          let canViewAll = false;
          let canViewOwn = false;

          if (hasNewPerms) {
            // New scoped system
            canViewAll = permissions.some(p => p.startsWith("attendance:view:all_dept"));
            canViewOwn = permissions.some(p => p.startsWith("attendance:view:own_dept"));
          } else {
            // Legacy system
            canViewAll = permissions.includes("manage_attendance") || role === "admin";
            canViewOwn = false;
          }

          if (!canViewAll) {
            const managedDepts = await Department.find({ head: userId });
            const hasOwnDept = managedDepts.length > 0 || canViewOwn;
            
            if (hasOwnDept) {
              let deptIds = [];
              if (managedDepts.length > 0) {
                deptIds = managedDepts.map(d => d._id);
              } else if (currentUser.department) {
                deptIds = [currentUser.department];
              }
              
              if (deptIds.length > 0) {
                empQuery.department = { $in: deptIds };
              }
            } else {
              // No permission to view other employees
              empQuery._id = currentUser._id;
            }
          }
        }
      }
    }

    // Exclude admins from the report and apply scope
    const employees = await Employee.find(empQuery);

    // Fetch today's records AND yesterday's active records
    const yesterday = new Date(today);
    yesterday.setDate(yesterday.getDate() - 1);

    const attendanceRecords = await Attendance.find({
      $or: [
        { date: today },
        { date: yesterday, status: { $ne: "checked-out" } }
      ]
    });
    const activeIdleSessions = await Idle.find({ status: "running" });

    // Fetch all tasks for all employees
    const allItems = await findTasksAndKanbans({});
    const tasks = allItems.sort((a,b) => b.createdAt - a.createdAt);

    const data = employees.map((emp) => {
      // Find the most relevant record: today's record first, then yesterday's active one
      let record = attendanceRecords.find(
        (r) => r.employee.toString() === emp._id.toString() && r.date.getTime() === today.getTime()
      );

      if (!record) {
        const yesterdayRecord = attendanceRecords.find(
          (r) => r.employee.toString() === emp._id.toString() && r.date.getTime() === yesterday.getTime()
        );
        if (yesterdayRecord) {
          const now = Date.now();
          const lastActivity = yesterdayRecord.lastDashboardActivity ? yesterdayRecord.lastDashboardActivity.getTime() : now;
          const isStale = (now - lastActivity) > (STALE_THRESHOLD_SECONDS * 1000);
          if (!isStale) {
            record = yesterdayRecord;
          }
        }
      }

      // --- Calculate Employee's Task Stats ---
      const empTasks = tasks.filter(
        (t) => t.employee?.toString() === emp._id.toString() || (t.poolType === 'collaborative' && t.employees?.some(e => e.toString() === emp._id.toString()))
      );
      const totalTasks = empTasks.length;
      const completedTasks = empTasks.filter(
        (t) => t.status === "Completed"
      ).length;
      const completionPercentage =
        totalTasks > 0 ? Math.round((completedTasks / totalTasks) * 100) : 0;

      const currentTaskObj = empTasks.find((t) => {
        if (t.status !== "In Progress") return false;
        if (t.poolType === 'collaborative') {
          const myC = t.contributions.find(c => c.employee.toString() === emp._id.toString());
          return myC && myC.activeSessionStart != null;
        }
        return t.activeSessionStart != null;
      });
      const currentTask = currentTaskObj
        ? currentTaskObj.title
        : "No active task";

      // --- Use Shared Calculation Logic ---
      const now = Date.now();
      const lastActivity = record?.lastDashboardActivity ? record.lastDashboardActivity.getTime() : now;
      const isStale = (now - lastActivity) > (STALE_THRESHOLD_SECONDS * 1000);
      const effectiveNow = isStale ? lastActivity : now;

      const stats = record ? calculateLiveAttendanceStats(record, activeIdleSessions, tasks, effectiveNow, isStale, settings?.breakAllowance || 3600) : null;

      const isWeeklyOff = getActiveOffDays(emp, today, globalWeeklyOffs).includes(dayOfWeek);

      // Determine display status (attendance field)
      let displayStatus = "";
      if (record && (['leave', 'absent', 'Absent', 'WFH', 'wfh', 'Holiday', 'Weekly Off'].includes(record.status))) {
        displayStatus = record.status.charAt(0).toUpperCase() + record.status.slice(1);
      } else if (holiday) {
        displayStatus = "Holiday";
      } else if (isWeeklyOff) {
        displayStatus = "Weekly Off";
      } else if (!record) {
        displayStatus = "Absent";
      } else if (record.status === "none") {
        displayStatus = "Not Started";
      } else {
        displayStatus = record.status.charAt(0).toUpperCase() + record.status.slice(1);
      }

      // Override display status if stale
      if (isStale && record && !['checked-out', 'none', 'absent', 'Absent', 'leave', 'Holiday', 'Weekly Off'].includes(record.status)) {
        displayStatus = "Offline (Inactive)";
      }

      return {
        id: emp._id,
        name: emp.fullName,
        department: emp.department || "N/A",
        currentTask,
        present: !!record,
        inOffice: stats ? stats.inOffice : false,
        completed: completionPercentage,
        today: stats ? `${Math.floor(stats.workDuration / 3600)}h ${Math.floor((stats.workDuration % 3600) / 60)}m` : "0h 0m",
        week: "0h",
        month: "0h",
        attendance: displayStatus,
        workingHours: stats ? stats.workDuration : 0,
        status: stats ? stats.status : "none",
        workDuration: stats ? stats.workDuration : 0,
        breakDuration: stats ? stats.breakDuration : 0,
        firstCheckIn: stats ? stats.firstCheckIn : null,
        lastCheckOut: stats ? stats.lastCheckOut : null,
        productiveDuration: stats ? stats.productiveDuration : 0,
        idleDuration: stats ? (record.idleDuration || 0) : 0,
        approvedIdleDuration: stats ? stats.approvedIdleDuration : 0,
        awaitingAssignmentDuration: stats ? stats.awaitingAssignmentDuration : 0,
        doseOffDuration: stats ? stats.doseOffDuration : 0,
        isDoseOffOverridden: stats ? stats.isDoseOffOverridden : false,
        runningIdleDuration: record && record.status === 'idle' ? Math.floor((effectiveNow - new Date(record.lastStatusChange).getTime()) / 1000) : 0,
        totalInCompanySeconds: stats ? stats.workDuration : 0,
        isTaskRunning: !!currentTaskObj && !isStale,
        requiredHours: record ? record.requiredHours : emp.currentDailyRequiredHours || 8,
        shiftStart: emp.shiftStart || "09:30",
        shiftEnd: emp.shiftEnd || "18:30",
      };
    });

    res.json(data);
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Server error" });
  }
};

export const getEmployeeReportStats = async (req, res) => {
  try {
    const { employeeId } = req.params;
    if (!mongoose.Types.ObjectId.isValid(employeeId)) {
      return res.status(400).json({ message: "Invalid Employee ID" });
    }
    const { startDate, endDate, month, year } = req.query; // e.g. startDate=2024-01-01, endDate=2024-01-31

    const now = new Date();
    let rangeStart, rangeEnd;

    if (startDate && endDate) {
      rangeStart = new Date(startDate);
      rangeStart.setHours(0, 0, 0, 0);
      rangeEnd = new Date(endDate);
      rangeEnd.setHours(23, 59, 59, 999);
    } else {
      const targetMonth = month !== undefined ? parseInt(month) : now.getMonth();
      const targetYear = year !== undefined ? parseInt(year) : now.getFullYear();
      rangeStart = new Date(targetYear, targetMonth, 1);
      rangeEnd = new Date(targetYear, targetMonth + 1, 0, 23, 59, 59, 999);
    }

    console.log(`[DEBUG] getEmployeeReportStats called for ${employeeId}, range: ${rangeStart.toISOString()} to ${rangeEnd.toISOString()}`);

    const today = getTodayStart();

    // --- Helper for live durations (Capped to 24h per record) ---
    const getLiveWork = (record) => {
      if (!record) return 0;
      let work = (record.workDuration || 0) + (record.namazDuration || 0);
      if (record.status === "working" || record.status === "namaz") {
        const lastChange = record.lastStatusChange ? new Date(record.lastStatusChange) : new Date();
        const endOfDay = new Date(record.date);
        endOfDay.setHours(23, 59, 59, 999);
        
        // CRITICAL: For reports, 'unstopped' Working Hours use literal now or end-of-day
        const limit = Math.min(Date.now(), endOfDay.getTime());
        
        const elapsed = Math.max(0, (limit - lastChange.getTime()) / 1000);
        work += elapsed;
      }
      return work;
    };

    const getLiveProductive = (record) => {
      if (!record) return 0;
      let prod = (record.productiveDuration || 0) + (record.namazDuration || 0);

      // Add live time if record is for today
      if (record.date.toDateString() === today.toDateString()) {
        const activeTask = tasks.find(t => 
          (t.status === "In Progress" && t.activeSessionStart) || 
          (t.contributions && t.contributions.some(c => c.employee.toString() === employeeId.toString() && c.activeSessionStart))
        );

        if (activeTask) {
          let sessionStart = activeTask.activeSessionStart;
          if (activeTask.poolType === 'collaborative') {
            const myContrib = activeTask.contributions.find(c => c.employee.toString() === employeeId.toString());
            sessionStart = myContrib ? myContrib.activeSessionStart : null;
          }
          if (sessionStart) {
            // CRITICAL: Cap task start at today's midnight to ensure daily isolation in reports
            const todayAtMidnight = today.getTime();
            const effectiveStart = Math.max(new Date(sessionStart).getTime(), todayAtMidnight);
            const taskElapsed = (Date.now() - effectiveStart) / 1000;
            prod += taskElapsed;
          }
        }

        if (record.status === "namaz") {
          const lastChange = record.lastStatusChange ? new Date(record.lastStatusChange) : new Date();
          const lastActivity = record.lastDashboardActivity ? record.lastDashboardActivity.getTime() : Date.now();
          const effectiveNow = Math.min(Date.now(), lastActivity + (STALE_THRESHOLD_SECONDS * 1000));
          const elapsed = Math.max(0, (effectiveNow - lastChange.getTime()) / 1000);
          prod += elapsed;
        }
      }
      return prod;
    };

    const getLiveIdle = (record) => {
      if (!record) return 0;
      let idle = record.idleDuration || 0;
      if (record.status === "idle") {
        const lastChange = record.lastStatusChange ? new Date(record.lastStatusChange) : new Date();
        const endOfDay = new Date(record.date);
        endOfDay.setHours(23, 59, 59, 999);
        
        const lastActivity = record.lastDashboardActivity ? record.lastDashboardActivity.getTime() : Date.now();
        const limit = Math.min(Date.now(), endOfDay.getTime(), lastActivity + (STALE_THRESHOLD_SECONDS * 1000));
        
        const elapsed = Math.max(0, (limit - lastChange.getTime()) / 1000);
        idle += elapsed;
      }
      return idle;
    };

    const getShiftDuration = (record) => {
      if (!record || !record.firstCheckIn) return 0;
      const start = new Date(record.firstCheckIn);
      let end = record.lastCheckOut ? new Date(record.lastCheckOut) : null;

      if (!end) {
        if (record.date.toDateString() === today.toDateString()) {
          end = new Date();
        } else {
          // If past day and no checkout, cap at end of day
          end = new Date(record.date);
          end.setHours(23, 59, 59, 999);
        }
      }
      return Math.max(0, (end.getTime() - start.getTime()) / 1000);
    };

    // --- Resource Fetching ---
    console.log("[DEBUG] Fetching resources...");
    const [emp, attendanceRecords, approvedLeaves, settings, activeIdle] =
      await Promise.all([
        Employee.findById(employeeId).populate("department", "name"),
        Attendance.find({
          employee: employeeId,
          date: { $gte: rangeStart, $lte: rangeEnd }
        }),
        Leave.find({
          employee: employeeId,
          status: "Approved",
          $or: [
            { fromDate: { $gte: rangeStart, $lte: rangeEnd } },
            { toDate: { $gte: rangeStart, $lte: rangeEnd } },
            { fromDate: { $lte: rangeStart }, toDate: { $gte: rangeEnd } }
          ]
        }),
        Settings.findOne({ effectiveTo: null }),
        Idle.findOne({ employee: employeeId, status: "running" })
      ]);
    console.log(`[DEBUG] Resources fetched. Records: ${attendanceRecords.length}, Leaves: ${approvedLeaves.length}`);

    if (!emp) {
      console.log("[DEBUG] Employee not found");
      return res.status(404).json({ message: "Employee not found" });
    }

    const joiningDate = emp?.joiningDate || emp?.createdAt || new Date();
    const startDateEffective = joiningDate > rangeStart ? new Date(joiningDate) : rangeStart;
    startDateEffective.setHours(0, 0, 0, 0);

    // Iterate end: if range includes today, cap at today for working days logic.
    const iterateEnd = rangeEnd > now ? new Date(today) : new Date(rangeEnd);
    iterateEnd.setHours(0, 0, 0, 0);

    const holidays = await Holiday.find({
      $or: [
        { date: { $gte: startDateEffective, $lte: iterateEnd } },
        { endDate: { $gte: startDateEffective, $lte: iterateEnd } },
        { date: { $lte: startDateEffective }, endDate: { $gte: iterateEnd } }
      ]
    });
    console.log(`[DEBUG] Holidays fetched: ${holidays.length}`);

    const globalWeeklyOffs = settings?.weeklyOffs || [0];

    // --- Task Stats ---
    // (Tasks are harder to filter by just month if they span months, 
    // but we can filter by completion date or creation date in that month)
    const tasks = await findTasksAndKanbans(
      {
        $and: [
          {
            $or: [{ employee: employeeId }, { employees: employeeId }],
          },
          {
            $or: [
              // Case 1: Created within or before the period AND (not completed OR completed after period started)
              {
                createdAt: { $lte: rangeEnd },
                $or: [
                  { status: { $ne: "Completed" } },
                  { updatedAt: { $gte: rangeStart } },
                ],
              },
              // Case 2: Explicitly assigned to this date range
              { date: { $gte: rangeStart, $lte: rangeEnd } },
            ],
          },
        ],
      },
      ["project", "client", { path: "assignedBy", select: "fullName" }]
    );

    // Strictly period-based task counts
    const completedTasksPeriod = tasks.filter(
      (t) => t.status === "Completed" && t.updatedAt >= rangeStart && t.updatedAt <= rangeEnd
    ).length;

    const underReviewTasksPeriod = tasks.filter(
      (t) => (t.status === "Under Review" || t.status === "Late Submission") &&
        t.updatedAt >= rangeStart && t.updatedAt <= rangeEnd
    ).length;

    const revisionRequiredTasksPeriod = tasks.filter(
      (t) => t.status === "Revision Required" && t.updatedAt >= rangeStart && t.updatedAt <= rangeEnd
    ).length;

    const pendingTasksPeriod = tasks.filter(
      (t) => (t.status === "Pending" || t.status === "In Progress")
    ).length;

    // Tasks reviewed by this employee (if they are a lead/admin)
    const reviewedByMe = await Task.countDocuments({
      assignedBy: employeeId,
      status: { $in: ["Completed", "Revision Required"] },
      updatedAt: { $gte: rangeStart, $lte: rangeEnd }
    });

    // Use current week instead of month if filter is current
    const startOfWeek = new Date(now);
    startOfWeek.setDate(now.getDate() - now.getDay());
    startOfWeek.setHours(0, 0, 0, 0);
    const completedWeek = tasks.filter(
      (t) => t.status === "Completed" && t.updatedAt >= startOfWeek && t.updatedAt <= now
    ).length;

    const pendingTasks = tasks.filter((t) => t.status !== "Completed").length;

    // --- Project-wise Allocation (Refined for Range) ---
    const projectAllocationMap = {};
    const taskRangeTimeMap = {};
    
    // Sum up time spent on each task from attendance records in this range
    attendanceRecords.forEach(record => {
      if (record.taskProductivity && record.taskProductivity.length > 0) {
        record.taskProductivity.forEach(tp => {
          const tid = tp.taskId.toString();
          taskRangeTimeMap[tid] = (taskRangeTimeMap[tid] || 0) + tp.duration;
        });
      }
    });

    tasks.forEach((t) => {
      const projectName = t.project?.name || "Independent Tasks";
      const tid = t._id.toString();
      
      // Use time from range-specific tracking
      let myTime = taskRangeTimeMap[tid] || 0;

      // Fallback to cumulative time if no range tracking exists (legacy tasks)
      if (myTime === 0) {
        if (t.contributions && t.contributions.length > 0) {
          const myContrib = t.contributions.find(c => c.employee.toString() === employeeId.toString());
          if (myContrib) {
            myTime = myContrib.timeContributed;
          } else {
            myTime = t.totalWorkedSeconds || 0;
          }
        } else {
          myTime = t.totalWorkedSeconds || 0;
        }
      }

      if (myTime > 0) {
        if (!projectAllocationMap[projectName]) {
          projectAllocationMap[projectName] = { totalSeconds: 0, tasks: [] };
        }

        projectAllocationMap[projectName].totalSeconds += myTime;

        // Group by task title
        const existingTask = projectAllocationMap[projectName].tasks.find(x => x.title === t.title);
        if (existingTask) {
          existingTask.time += myTime;
        } else {
          projectAllocationMap[projectName].tasks.push({ title: t.title, time: myTime });
        }
      }
    });

    // totalProductiveSeconds moved to after customRecords deduplication

    const projectAllocation = Object.entries(projectAllocationMap)
      .filter(([name, data]) => data.totalSeconds > 0)
      .map(([name, data]) => ({
        name,
        totalSeconds: data.totalSeconds,
        tasks: data.tasks.sort((a, b) => b.time - a.time),
        percentage: 0,
      }));

    let totalProjectSeconds = projectAllocation.reduce(
      (acc, p) => acc + p.totalSeconds,
      0
    );

    // --- Stats with Live calculation (Deduplicated) ---
    const uniqueRecordsMap = new Map();
    attendanceRecords.forEach(r => {
      const dStr = r.date.toDateString();
      if (!uniqueRecordsMap.has(dStr)) {
        uniqueRecordsMap.set(dStr, { ...r.toObject(), date: r.date });
      } else {
        const existing = uniqueRecordsMap.get(dStr);
        existing.workDuration = (existing.workDuration || 0) + (r.workDuration || 0);
        existing.idleDuration = (existing.idleDuration || 0) + (r.idleDuration || 0);
        existing.approvedIdleDuration = (existing.approvedIdleDuration || 0) + (r.approvedIdleDuration || 0);
        existing.awaitingAssignmentDuration = (existing.awaitingAssignmentDuration || 0) + (r.awaitingAssignmentDuration || 0);
        existing.breakDuration = (existing.breakDuration || 0) + (r.breakDuration || 0);
        existing.productiveDuration = (existing.productiveDuration || 0) + (r.productiveDuration || 0);
        existing.namazDuration = (existing.namazDuration || 0) + (r.namazDuration || 0);

        if (r.status !== "checked-out" && r.status !== "none") {
          existing.status = r.status;
          existing.lastStatusChange = r.lastStatusChange;
        }

        if (r.firstCheckIn && (!existing.firstCheckIn || r.firstCheckIn < existing.firstCheckIn)) {
          existing.firstCheckIn = r.firstCheckIn;
        }
        if (r.lastCheckOut && (!existing.lastCheckOut || r.lastCheckOut > existing.lastCheckOut)) {
          existing.lastCheckOut = r.lastCheckOut;
        }
      }
    });

    const customRecords = Array.from(uniqueRecordsMap.values());
    const totalProductiveSeconds = customRecords.reduce((acc, r) => acc + getLiveProductive(r), 0);

    // Add Namaz time to breakdown
    const totalNamazSeconds = customRecords.reduce((acc, r) => {
      let stored = r.namazDuration || 0;
      if (r.date.toDateString() === today.toDateString() && r.status === 'namaz') {
        stored += Math.max(0, (Date.now() - new Date(r.lastStatusChange).getTime()) / 1000);
      }
      return acc + stored;
    }, 0);

    if (totalNamazSeconds > 0) {
      projectAllocation.push({
        name: "Prayer/Namaz",
        totalSeconds: totalNamazSeconds,
        tasks: [{ title: "Daily Prayers", time: totalNamazSeconds }],
        percentage: 0
      });
      totalProjectSeconds += totalNamazSeconds;
    }

    // Add Unallocated (Legacy) time if missing from breakdown
    const unallocated = Math.max(0, totalProductiveSeconds - totalProjectSeconds);
    if (unallocated > 60) {
      projectAllocation.push({
        name: "Legacy/Unallocated",
        totalSeconds: unallocated,
        tasks: [{ title: "Previous Task Sessions", time: unallocated }],
        percentage: 0
      });
      totalProjectSeconds += unallocated;
    }
    projectAllocation.forEach((p) => {
      p.percentage =
        totalProjectSeconds > 0
          ? Math.round((p.totalSeconds / totalProjectSeconds) * 100)
          : 0;
    });

    // Helpers moved to top of function to avoid initialization issues

    // Deduplicated statistics already calculated above
    const periodShiftSeconds = customRecords.reduce(
      (acc, r) => acc + getShiftDuration(r),
      0
    );
    const periodWorkStatusSeconds = customRecords.reduce(
      (acc, r) => acc + getLiveWork(r),
      0
    );
    const periodIdleStatusSeconds = customRecords.reduce(
      (acc, r) => acc + getLiveIdle(r),
      0
    );
    const periodApprovedSeconds = customRecords.reduce(
      (acc, r) => acc + (r.approvedIdleDuration || 0),
      0
    );
    const periodBreakSeconds = customRecords.reduce(
      (acc, r) => acc + (r.breakDuration || 0),
      0
    );

    // Calculate period-wide Awaiting Assignment including live time
    const periodAwaitingSeconds = customRecords.reduce((acc, r) => {
      let stored = r.awaitingAssignmentDuration || 0;
      if (r.status === "idle" && activeIdle?.isAwaitingAssignment && r.date.toDateString() === today.toDateString()) {
        const lastChange = r.lastStatusChange ? new Date(r.lastStatusChange) : new Date();
        const elapsed = Math.max(0, (Date.now() - lastChange.getTime()) / 1000);
        stored += elapsed;
      }
      return acc + stored;
    }, 0);

    const doseOffSeconds = customRecords.reduce((acc, r) => {
      if (r.isDoseOffOverridden) {
        return acc + r.doseOffDuration + ((r.status === 'idle' && !activeIdle?.isAwaitingAssignment && r.date.toDateString() === today.toDateString()) ? Math.max(0, (Date.now() - new Date(r.lastStatusChange).getTime()) / 1000) : 0);
      }
      return acc + Math.max(0, (getLiveWork(r) - getLiveProductive(r)) + (getLiveIdle(r) - (r.approvedIdleDuration || 0) - ((r.status === 'idle' && activeIdle?.isAwaitingAssignment && r.date.toDateString() === today.toDateString()) ? ((Date.now() - new Date(r.lastStatusChange).getTime()) / 1000 + (r.awaitingAssignmentDuration || 0)) : (r.awaitingAssignmentDuration || 0))));
    }, 0);
    const totalWorkingSeconds = periodWorkStatusSeconds + Math.max(0, periodIdleStatusSeconds - periodApprovedSeconds);
    // Wait, naming consistency... let's use totalWorkingSeconds for the response.

    // --- Calculate Required Hours for Period ---
    let monthlyRequiredDays = 0;
    for (
      let d = new Date(startDateEffective);
      d <= iterateEnd;
      d.setDate(d.getDate() + 1)
    ) {
      const isOff = getActiveOffDays(emp, d, globalWeeklyOffs).includes(d.getDay());
      const isHoliday = holidays.some((h) => {
        const start = new Date(h.date);
        const end = new Date(h.endDate || h.date);
        start.setHours(0, 0, 0, 0);
        end.setHours(23, 59, 59, 999);
        return d >= start && d <= end;
      });

      if (!isOff && !isHoliday) {
        monthlyRequiredDays++;
      }
    }
    const avgRequiredHours = emp.currentDailyRequiredHours || 8;
    const monthlyRequiredSeconds =
      monthlyRequiredDays * avgRequiredHours * 3600;

    // --- Dynamic Activity Trends ---
    const diffDays = Math.ceil(Math.abs(rangeEnd - rangeStart) / (1000 * 60 * 60 * 24));
    let trendData = [];

    if (diffDays <= 31) {
      // Daily Breakdown
      for (let d = new Date(startDateEffective); d <= rangeEnd; d.setDate(d.getDate() + 1)) {
        const dateStr = d.toDateString();
        const record = customRecords.find(r => r.date.toDateString() === dateStr);
        const liveWork = getLiveWork(record);
        const liveIdle = getLiveIdle(record);
        const clearedIdle = record?.approvedIdleDuration || 0;

        const dailyTasksCompleted = tasks.filter(
          (t) => t.status === "Completed" && t.updatedAt >= d && t.updatedAt <= new Date(d.getFullYear(), d.getMonth(), d.getDate(), 23, 59, 59)
        ).length;
        const dailyTasksActive = tasks.filter(
          (t) => (t.status === "Pending" || t.status === "In Progress" || t.status === "Revision Required" || t.status === "Under Review" || t.status === "Late Submission") &&
            (t.createdAt <= new Date(d.getFullYear(), d.getMonth(), d.getDate(), 23, 59, 59) &&
              (t.status !== "Completed" || t.updatedAt > new Date(d.getFullYear(), d.getMonth(), d.getDate(), 23, 59, 59)))
        ).length;

        const isOff = getActiveOffDays(emp, d, globalWeeklyOffs).includes(d.getDay());
        const isHoliday = holidays.some((h) => {
          const start = new Date(h.date);
          const end = new Date(h.endDate || h.date);
          start.setHours(0, 0, 0, 0);
          end.setHours(23, 59, 59, 999);
          return d >= start && d <= end;
        });
        const isAbsent = (record?.status === "absent" || (!record && !isOff && !isHoliday)) && d < now;

        const awaitingIdle = record ? (record.awaitingAssignmentDuration || 0) + ((record.status === 'idle' && activeIdle?.isAwaitingAssignment && d.toDateString() === today.toDateString()) ? ((Date.now() - new Date(record.lastStatusChange).getTime()) / 1000) : 0) : 0;
        const workHrsForDeduction = (liveWork + liveIdle) / 3600;

        trendData.push({
          label: d.toLocaleDateString("en-US", { month: "short", day: "numeric" }),
          workHrs: Number((liveWork / 3600).toFixed(1)),
          shiftHrs: Number((getShiftDuration(record) / 3600).toFixed(1)),
          breakHrs: record ? Number((record.breakDuration / 3600).toFixed(1)) : 0,
          idleHrs: Number((Math.max(0, liveIdle - clearedIdle - awaitingIdle) / 3600).toFixed(1)),
          doseOffHrs: Number((Math.max(0, (liveWork - getLiveProductive(record)) + (liveIdle - clearedIdle - awaitingIdle)) / 3600).toFixed(1)),
          clearedIdleHrs: Number((clearedIdle / 3600).toFixed(1)),
          awaitingHrs: Number((awaitingIdle / 3600).toFixed(1)),
          absentHrs: isAbsent ? Number((record?.requiredHours || 8).toFixed(1)) : 0,
          weeklyOffHrs: isOff ? Number(Math.max(0, (record?.requiredHours || 8) - workHrsForDeduction).toFixed(1)) : 0,
          holidayHrs: isHoliday ? Number(Math.max(0, (record?.requiredHours || 8) - workHrsForDeduction).toFixed(1)) : 0,
          absentDays: isAbsent ? 1 : 0,
          weeklyOffDays: isOff ? 1 : 0,
          holidayDays: isHoliday ? 1 : 0,
          requiredHrs: record ? (record.requiredHours || 8) : 8,
          tasksCompleted: dailyTasksCompleted,
          tasksActive: dailyTasksActive,
        });
      }
    } else if (diffDays <= 365) {
      // Monthly Breakdown
      const months = [];
      let current = new Date(rangeStart.getFullYear(), rangeStart.getMonth(), 1);
      while (current <= rangeEnd) {
        months.push(new Date(current));
        current.setMonth(current.getMonth() + 1);
      }

      trendData = months.map(m => {
        const mStart = new Date(m.getFullYear(), m.getMonth(), 1);
        const mEnd = new Date(m.getFullYear(), m.getMonth() + 1, 0, 23, 59, 59);
        const records = customRecords.filter(r => r.date >= mStart && r.date <= mEnd);

        const work = records.reduce((acc, r) => acc + getLiveWork(r), 0);
        const shift = records.reduce((acc, r) => acc + getShiftDuration(r), 0);
        const breakTime = records.reduce((acc, r) => acc + (r.breakDuration || 0), 0);
        const idle = records.reduce((acc, r) => acc + getLiveIdle(r), 0);
        const cleared = records.reduce((acc, r) => acc + (r.approvedIdleDuration || 0), 0);

        const monthlyTasksCompleted = tasks.filter(
          (t) => t.status === "Completed" && t.updatedAt >= mStart && t.updatedAt <= mEnd
        ).length;
        const monthlyTasksActive = tasks.filter(
          (t) => (t.status === "Pending" || t.status === "In Progress" || t.status === "Revision Required" || t.status === "Under Review" || t.status === "Late Submission") &&
            (t.createdAt <= mEnd && (t.status !== "Completed" || t.updatedAt > mEnd))
        ).length;

        let totalAbsentHrs = 0;
        let totalWeeklyOffHrs = 0;
        let totalHolidayHrs = 0;
        let totalRequiredHrs = 0;
        let totalAbsentDays = 0;
        let totalWeeklyOffDays = 0;
        let totalHolidayDays = 0;

        // Clip the iteration to the actual requested range boundaries AND joining date
        const iterStart = new Date(Math.max(mStart, startDateEffective));
        const iterEnd = new Date(Math.min(mEnd, rangeEnd, now));

        for (let d = new Date(iterStart); d <= iterEnd; d.setDate(d.getDate() + 1)) {
          const dateStr = d.toDateString();
          const record = records.find(r => r.date.toDateString() === dateStr);
          const isOff = getActiveOffDays(emp, d, globalWeeklyOffs).includes(d.getDay());
          const isHoliday = holidays.some((h) => {
            const start = new Date(h.date);
            const end = new Date(h.endDate || h.date);
            start.setHours(0, 0, 0, 0);
            end.setHours(23, 59, 59, 999);
            return d >= start && d <= end;
          });

          const liveWork = getLiveWork(record);
          const liveIdle = getLiveIdle(record);
          const awaitingIdle = record ? (record.awaitingAssignmentDuration || 0) + ((record.status === 'idle' && activeIdle?.isAwaitingAssignment && d.toDateString() === today.toDateString()) ? ((Date.now() - new Date(record.lastStatusChange).getTime()) / 1000) : 0) : 0;
          const workHrsComp = (liveWork + liveIdle) / 3600;

          if (record?.status === "absent" || (!record && !isOff && !isHoliday)) {
            totalAbsentHrs += (record?.requiredHours || 8);
            totalAbsentDays++;
          }
          if (isHoliday) {
            totalHolidayHrs += Math.max(0, (record?.requiredHours || 8) - workHrsComp);
            totalHolidayDays++;
          } else if (isOff) {
            totalWeeklyOffHrs += Math.max(0, (record?.requiredHours || 8) - workHrsComp);
            totalWeeklyOffDays++;
          }

          if (!isOff && !isHoliday) {
            totalRequiredHrs += (record?.requiredHours || 8);
          }
        }

        const monthlyAwaiting = records.reduce((acc, r) => {
          let stored = r.awaitingAssignmentDuration || 0;
          if (r.status === "idle" && activeIdle?.isAwaitingAssignment && r.date.toDateString() === today.toDateString()) {
            stored += (Date.now() - new Date(r.lastStatusChange).getTime()) / 1000;
          }
          return acc + stored;
        }, 0);

        return {
          label: m.toLocaleDateString("en-US", { month: "short", year: "2-digit" }),
          workHrs: Number((work / 3600).toFixed(1)),
          shiftHrs: Number((shift / 3600).toFixed(1)),
          breakHrs: Number((breakTime / 3600).toFixed(1)),
          idleHrs: Number((Math.max(0, idle - cleared - monthlyAwaiting) / 3600).toFixed(1)),
          clearedIdleHrs: Number((cleared / 3600).toFixed(1)),
          awaitingHrs: Number((monthlyAwaiting / 3600).toFixed(1)),
          absentHrs: Number(totalAbsentHrs.toFixed(1)),
          weeklyOffHrs: Number(totalWeeklyOffHrs.toFixed(1)),
          holidayHrs: Number(totalHolidayHrs.toFixed(1)),
          absentDays: totalAbsentDays,
          weeklyOffDays: totalWeeklyOffDays,
          holidayDays: totalHolidayDays,
          requiredHrs: Number(totalRequiredHrs.toFixed(1)),
          tasksCompleted: monthlyTasksCompleted,
          tasksActive: monthlyTasksActive,
        };
      });
    } else {
      // Yearly Breakdown
      const years = [];
      let current = new Date(rangeStart.getFullYear(), 0, 1);
      while (current <= rangeEnd) {
        years.push(new Date(current));
        current.setFullYear(current.getFullYear() + 1);
      }

      trendData = years.map(y => {
        const yStart = new Date(y.getFullYear(), 0, 1);
        const yEnd = new Date(y.getFullYear(), 11, 31, 23, 59, 59);
        const records = customRecords.filter(r => r.date >= yStart && r.date <= yEnd);

        const work = records.reduce((acc, r) => acc + getLiveWork(r), 0);
        const shift = records.reduce((acc, r) => acc + getShiftDuration(r), 0);
        const breakTime = records.reduce((acc, r) => acc + (r.breakDuration || 0), 0);
        const idle = records.reduce((acc, r) => acc + getLiveIdle(r), 0);
        const cleared = records.reduce((acc, r) => acc + (r.approvedIdleDuration || 0), 0);

        const yearlyTasksCompleted = tasks.filter(
          (t) => t.status === "Completed" && t.updatedAt >= yStart && t.updatedAt <= yEnd
        ).length;
        const yearlyTasksActive = tasks.filter(
          (t) => (t.status === "Pending" || t.status === "In Progress" || t.status === "Revision Required" || t.status === "Under Review" || t.status === "Late Submission") &&
            (t.createdAt <= yEnd && (t.status !== "Completed" || t.updatedAt > yEnd))
        ).length;

        let totalAbsentHrsYearly = 0;
        let totalWeeklyOffHrsYearly = 0;
        let totalHolidayHrsYearly = 0;
        let totalRequiredHrsYearly = 0;
        let totalAbsentDaysYearly = 0;
        let totalWeeklyOffDaysYearly = 0;
        let totalHolidayDaysYearly = 0;

        // Clip the iteration to the actual requested range boundaries AND joining date
        const iterStart = new Date(Math.max(yStart, startDateEffective));
        const iterEnd = new Date(Math.min(yEnd, rangeEnd, now));

        for (let d = new Date(iterStart); d <= iterEnd; d.setDate(d.getDate() + 1)) {
          const dateStr = d.toDateString();
          const record = records.find(r => r.date.toDateString() === dateStr);
          const isOff = getActiveOffDays(emp, d, globalWeeklyOffs).includes(d.getDay());
          const isHoliday = holidays.some((h) => {
            const start = new Date(h.date);
            const end = new Date(h.endDate || h.date);
            start.setHours(0, 0, 0, 0);
            end.setHours(23, 59, 59, 999);
            return d >= start && d <= end;
          });

          const liveWork = getLiveWork(record);
          const liveIdle = getLiveIdle(record);
          const awaitingIdle = record ? (record.awaitingAssignmentDuration || 0) + ((record.status === 'idle' && activeIdle?.isAwaitingAssignment && d.toDateString() === today.toDateString()) ? ((Date.now() - new Date(record.lastStatusChange).getTime()) / 1000) : 0) : 0;
          const workHrsComp = (liveWork + liveIdle) / 3600;

          if (record?.status === "absent" || (!record && !isOff && !isHoliday)) {
            totalAbsentHrsYearly += (record?.requiredHours || 8);
            totalAbsentDaysYearly++;
          }
          if (isHoliday) {
            totalHolidayHrsYearly += Math.max(0, (record?.requiredHours || 8) - workHrsComp);
            totalHolidayDaysYearly++;
          } else if (isOff) {
            totalWeeklyOffHrsYearly += Math.max(0, (record?.requiredHours || 8) - workHrsComp);
            totalWeeklyOffDaysYearly++;
          }

          if (!isOff && !isHoliday) {
            totalRequiredHrsYearly += (record?.requiredHours || 8);
          }
        }

        const yearlyAwaiting = records.reduce((acc, r) => {
          let stored = r.awaitingAssignmentDuration || 0;
          if (r.status === "idle" && activeIdle?.isAwaitingAssignment && r.date.toDateString() === today.toDateString()) {
            stored += (Date.now() - new Date(r.lastStatusChange).getTime()) / 1000;
          }
          return acc + stored;
        }, 0);

        return {
          label: String(y.getFullYear()),
          workHrs: Number((work / 3600).toFixed(1)),
          shiftHrs: Number((shift / 3600).toFixed(1)),
          breakHrs: Number((breakTime / 3600).toFixed(1)),
          idleHrs: Number((Math.max(0, idle - cleared - yearlyAwaiting) / 3600).toFixed(1)),
          clearedIdleHrs: Number((cleared / 3600).toFixed(1)),
          awaitingHrs: Number((yearlyAwaiting / 3600).toFixed(1)),
          absentHrs: Number(totalAbsentHrsYearly.toFixed(1)),
          weeklyOffHrs: Number(totalWeeklyOffHrsYearly.toFixed(1)),
          holidayHrs: Number(totalHolidayHrsYearly.toFixed(1)),
          absentDays: totalAbsentDaysYearly,
          weeklyOffDays: totalWeeklyOffDaysYearly,
          holidayDays: totalHolidayDaysYearly,
          requiredHrs: Number(totalRequiredHrsYearly.toFixed(1)),
          tasksCompleted: yearlyTasksCompleted,
          tasksActive: yearlyTasksActive,
        };
      });
    }

    // --- Attendance Stats Calculation ---
    const totalPresentDays = customRecords.filter(
      (r) => getLiveWork(r) > 0 || r.status === "leave" || r.status === "checked-out" || r.status === "break" || r.status === "WFH"
    ).length;

    let workingDaysTotal = 0;
    for (
      let d = new Date(startDateEffective);
      d <= iterateEnd;
      d.setDate(d.getDate() + 1)
    ) {
      const isOff = getActiveOffDays(emp, d, globalWeeklyOffs).includes(d.getDay());
      const isHoliday = holidays.some(
        (h) => new Date(h.date).toDateString() === d.toDateString()
      );
      if (!isOff && !isHoliday) {
        workingDaysTotal++;
      }
    }

    const attendancePercentage =
      workingDaysTotal > 0
        ? Math.round((totalPresentDays / workingDaysTotal) * 100)
        : 100;

    let totalLeavesCount = 0;
    approvedLeaves.forEach((leave) => {
      const start = new Date(leave.fromDate);
      const end = new Date(leave.toDate);
      const diffTime = Math.abs(end - start);
      const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24)) + 1;
      totalLeavesCount += diffDays;
    });

    const totalAllocatedLeaves = 18;
    const remainingLeaves = Math.max(
      0,
      totalAllocatedLeaves - totalLeavesCount
    );

    const [shiftH, shiftM] = (emp.shiftStart || "09:30").split(":").map(Number);
    let daysLate = 0;
    attendanceRecords.forEach((record) => {
      if (record.firstCheckIn) {
        const checkIn = new Date(record.firstCheckIn);
        const checkInH = checkIn.getHours();
        const checkInM = checkIn.getMinutes();
        const shiftMinutes = shiftH * 60 + shiftM;
        const checkInMinutes = checkInH * 60 + checkInM;

        if (checkInMinutes > shiftMinutes + 15) {
          daysLate++;
        }
      }
    });

    // Find today's record specifically for the response
    const todayRecord = attendanceRecords.find(
      (r) => r.date.toDateString() === today.toDateString()
    );

    res.json({
      employee: emp,
      tasks: {
        all: tasks.sort((a, b) => {
          const dateA = a.date ? new Date(a.date).getTime() : new Date(a.createdAt).getTime();
          const dateB = b.date ? new Date(b.date).getTime() : new Date(b.createdAt).getTime();
          return dateB - dateA;
        }).map(t => {
          const taskObj = t.toObject();
          const tid = t._id.toString();
          let rangeTime = taskRangeTimeMap[tid] || 0;
          
          if (rangeTime === 0) {
            if (taskObj.contributions && taskObj.contributions.length > 0) {
              const myContrib = taskObj.contributions.find(c => c.employee.toString() === employeeId.toString());
              if (myContrib) {
                rangeTime = myContrib.timeContributed;
              } else {
                rangeTime = taskObj.totalWorkedSeconds || 0;
              }
            } else {
              rangeTime = taskObj.totalWorkedSeconds || 0;
            }
          }
          
          // Override duration for the report view to reflect only this range (or fallback)
          taskObj.totalWorkedSeconds = rangeTime;
          if (taskObj.contributions) {
            taskObj.contributions.forEach(c => {
              if (c.employee.toString() === employeeId.toString()) {
                c.timeContributed = rangeTime;
              }
            });
          }
          return taskObj;
        }),
        completedInPeriod: completedTasksPeriod,
        pendingInPeriod: pendingTasksPeriod,
        underReviewInPeriod: underReviewTasksPeriod,
        revisionRequiredInPeriod: revisionRequiredTasksPeriod,
        reviewedByMeInPeriod: reviewedByMe,
        projectAllocation,
      },
      attendance: {
        leaves: totalLeavesCount,
        remainingLeaves,
        late: daysLate,
        leftEarly: 0,
        percentage: Math.min(100, attendancePercentage),
        presentDays: totalPresentDays,
        absentDays: workingDaysTotal - totalPresentDays,
        cumulativeShortage:
          attendanceRecords[attendanceRecords.length - 1]?.cumulativeShortage ||
          0,
        trend: trendData,
        todayRequired: todayRecord?.requiredHours || 8,
        todayWork: getLiveWork(todayRecord) + Math.max(0, getLiveIdle(todayRecord) - (todayRecord?.approvedIdleDuration || 0)),
        todayIdle: Math.max(0, getLiveIdle(todayRecord) - (todayRecord?.approvedIdleDuration || 0) - ((todayRecord?.status === 'idle' && activeIdle?.isAwaitingAssignment) ? ((Date.now() - new Date(todayRecord.lastStatusChange).getTime()) / 1000 + (todayRecord.awaitingAssignmentDuration || 0)) : (todayRecord?.awaitingAssignmentDuration || 0))),
        todayDoseOff: todayRecord ? (todayRecord.isDoseOffOverridden ? todayRecord.doseOffDuration + ((todayRecord.status === 'idle' && !activeIdle?.isAwaitingAssignment) ? ((Date.now() - new Date(todayRecord.lastStatusChange).getTime()) / 1000) : 0) : Math.max(0, (getLiveWork(todayRecord) - getLiveProductive(todayRecord)) + (getLiveIdle(todayRecord) - (todayRecord.approvedIdleDuration || 0) - ((todayRecord.status === 'idle' && activeIdle?.isAwaitingAssignment) ? ((Date.now() - new Date(todayRecord.lastStatusChange).getTime()) / 1000 + (todayRecord.awaitingAssignmentDuration || 0)) : (todayRecord.awaitingAssignmentDuration || 0))))) : 0,
        monthly: {
          workSeconds: totalWorkingSeconds,
          breakSeconds: periodBreakSeconds,
          idleSeconds: periodIdleStatusSeconds,
          clearedIdleSeconds: periodApprovedSeconds,
          awaitingAssignmentSeconds: periodAwaitingSeconds,
          doseOffSeconds: doseOffSeconds,
          shiftSeconds: periodShiftSeconds,
          productiveSeconds: totalProductiveSeconds,
          requiredSeconds: monthlyRequiredSeconds,
          deficitSeconds: Math.max(
            0,
            monthlyRequiredSeconds - periodShiftSeconds
          ),
        },
      },
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Server error" });
  }
};

export const getStatsWeek = async (req, res) => {
  try {
    const startOfWeek = new Date();
    const day = startOfWeek.getDay();
    const diff = startOfWeek.getDate() - day + (day === 0 ? -6 : 1);
    startOfWeek.setDate(diff);
    startOfWeek.setHours(0, 0, 0, 0);

    const records = await Attendance.find({
      employee: req.params.employeeId,
      date: { $gte: startOfWeek },
    });

    let totalWorkSeconds = records.reduce(
      (acc, r) => {
        let work = (r.workDuration || 0);
        let idle = (r.idleDuration || 0);
        let approvedIdle = (r.approvedIdleDuration || 0);
        // If this record is for today and status is working, add live elapsed time
        const todayStr = new Date().toDateString();
        if (r.date.toDateString() === todayStr && r.status === "working") {
          const statusChangeTime = r.lastStatusChange ? r.lastStatusChange.getTime() : (r.createdAt?.getTime() || Date.now());
          const elapsed = (Date.now() - statusChangeTime) / 1000;
          work += elapsed;
        }
        // If this record is for today and status is idle, add live elapsed time
        if (r.date.toDateString() === todayStr && r.status === "idle") {
          const statusChangeTime = r.lastStatusChange ? r.lastStatusChange.getTime() : (r.createdAt?.getTime() || Date.now());
          const elapsed = (Date.now() - statusChangeTime) / 1000;
          idle += elapsed;
        }
        return acc + (work + (idle - approvedIdle));
      },
      0
    );
    res.json({ totalWorkSeconds });
  } catch (error) {
    res.status(500).json({ message: "Server error" });
  }
};

export const logoutStop = async (req, res) => {
  try {
    const { employeeId } = req.body;
    const today = getTodayStart();

    const attendance = await Attendance.findOne({
      employee: employeeId,
      date: today,
    });

    if (
      attendance &&
      (attendance.status === "working" || attendance.status === "break" || attendance.status === "namaz")
    ) {
      const now = new Date();
      // Update workDuration to the full span from check-in to now (User's 'unstopped' rule)
      if (attendance.firstCheckIn) {
        attendance.workDuration = Math.max(0, (now.getTime() - new Date(attendance.firstCheckIn).getTime()) / 1000);
      }
      
      const elapsed = (now - new Date(attendance.lastStatusChange)) / 1000;
      if (attendance.status === "break") {
        attendance.breakDuration += elapsed;
      } else if (attendance.status === "namaz") {
        attendance.namazDuration += elapsed;
      }
      attendance.status = "stopped";
      attendance.lastStatusChange = now;
      await attendance.save();
    }

    // 2. Stop Task Timer (Modularized call)
    await stopActiveTask(employeeId);

    res.json({ message: "All timers stopped successfully" });
  } catch (error) {
    res.status(500).json({ message: "Server error during logout stop" });
  }
};

export const getAdminStats = async (req, res) => {
  try {
    const { userId } = req.query;
    let employeeFilter = { designation: { $ne: "Admin" } };
    let taskFilter = {};
    let reviewFilter = { status: { $in: ["Under Review", "Late Submission"] } };
    let projectFilter = { "milestones.status": "Under Review" };
    let idleFilter = { status: "running" };
    let isGlobalAdmin = true;
    let deptMemberIds = null;

    if (userId && mongoose.Types.ObjectId.isValid(userId)) {
      const employee = await Employee.findById(userId);
      const userPermissions = employee?.permissions || [];
      const role = (employee?.role?.toLowerCase() || "").trim();

      isGlobalAdmin = role === "superadmin" || role === "admin" || (employee?.designation?.toLowerCase()?.trim() === "admin") || 
        userPermissions.some(p => p.startsWith("attendance:") && p.endsWith(":all")) ||
        userPermissions.some(p => p.startsWith("tasks:") && p.endsWith(":all"));

      if (!isGlobalAdmin) {
        const Department = (await import("../Model/department.js")).default;
        const Project = (await import("../Model/project.js")).default;
        const managedDepts = await Department.find({ head: userId });
        const hasOwnDept = managedDepts.length > 0 || userPermissions.some(p => p.endsWith(":own_department"));

        const managedProjects = await Project.find({ teamLead: userId }).select("_id members");
        const managedProjectIds = managedProjects.map(p => p._id);
        const projectMemberIds = [...new Set(managedProjects.flatMap(p => p.members || []))].map(id => new mongoose.Types.ObjectId(id));

        deptMemberIds = [];
        if (hasOwnDept) {
          let deptIds = [];
          if (managedDepts.length > 0) {
            deptIds = managedDepts.map(d => d._id);
          } else if (employee.department) {
            deptIds = [employee.department];
          }

          if (deptIds.length > 0) {
            const deptEmps = await Employee.find({ department: { $in: deptIds } }).select("_id");
            deptMemberIds = deptEmps.map(e => e._id);
          }
        }

        const visibleMemberSet = new Set([
          ...deptMemberIds.map(id => id.toString()), 
          ...projectMemberIds.map(id => id.toString()),
          userId.toString()
        ]);
        const allVisibleMembers = [...visibleMemberSet];

        const reviewMemberSet = new Set([...deptMemberIds.map(id => id.toString())]);
        reviewMemberSet.delete(userId.toString());
        const reviewMembers = [...reviewMemberSet];

        if (allVisibleMembers.length > 0 || managedProjectIds.length > 0) {
          if (allVisibleMembers.length > 0) {
            employeeFilter._id = { $in: allVisibleMembers };
            idleFilter.employee = { $in: allVisibleMembers };
          } else {
            employeeFilter._id = { $in: [] };
            idleFilter.employee = { $in: [] };
          }
          
          const taskOr = [
            { assignedBy: userId }
          ];
          if (allVisibleMembers.length > 0) taskOr.push({ employees: { $in: allVisibleMembers } });
          if (managedProjectIds.length > 0) taskOr.push({ project: { $in: managedProjectIds } });
          
          taskFilter.$or = taskOr;

          const reviewOr = [
            { assignedBy: userId },
            { assignedBy: null, employees: { $in: [userId] } } // Allow approving own self-assigned tasks
          ];
          if (reviewMembers.length > 0) reviewOr.push({ employees: { $in: reviewMembers } });
          if (managedProjectIds.length > 0) reviewOr.push({ project: { $in: managedProjectIds } });

          reviewFilter.$or = reviewOr;
        } else {
          // No scope
          return res.json({
             totalEnrollments: 0, active: 0, idle: 0, offline: 0, totalTasks: 0, tasksUnderReview: 0,
             totalClients: 0, absent: 0, suspended: 0, totalProductiveHours: 0, totalClearedIdleHours: 0,
             totalDoseOffIdleHours: 0, totalAwaitingAssignmentHours: 0
          });
        }
      }
    }

    const today = getTodayStart();
    const totalEnrollments = await Employee.countDocuments(employeeFilter);

    const attendanceQuery = { date: today };
    if (!isGlobalAdmin) {
      // Use employeeFilter._id which holds allVisibleMembers if set
      if (employeeFilter._id) {
        attendanceQuery.employee = employeeFilter._id;
      }
    }
    const attendanceToday = await Attendance.find(attendanceQuery);

    let active = 0;
    let idle = 0;
    let offline = 0;

    // Active = working or break
    // Idle = stopped
    // Offline = checked-out or not started (not in attendanceToday)

    attendanceToday.forEach((record) => {
      if (record.status === "working" || record.status === "break") {
        active++;
      } else if (record.status === "stopped" || record.status === "idle") {
        idle++;
      } else if (record.status === "checked-out") {
        offline++;
      }
    });

    // Offline also includes those who have no record for today
    const employeesWithRecord = attendanceToday.length;
    offline += totalEnrollments - employeesWithRecord;

    const [tasksUnderReview, projectsWithMilestones, totalTasksCount, activeTasks, activeIdleSessions] = await Promise.all([
      Task.countDocuments(reviewFilter),
      isGlobalAdmin ? Project.countDocuments(projectFilter) : 0, // Only global admins see milestone reviews in global stats for now
      Task.countDocuments(taskFilter),
      findTasksAndKanbans({ status: "In Progress", activeSessionStart: { $ne: null }, ...taskFilter }),
      Idle.find(idleFilter)
    ]);

    // Calculate total productive and idle hours today (stored + live)
    let totalProductiveSeconds = 0;
    let totalClearedIdleSeconds = 0;
    let totalDoseOffIdleSeconds = 0;
    let totalAwaitingAssignmentSeconds = 0;

    attendanceToday.forEach(record => {
      // 1. Stored Productive time
      let recordProductive = record.productiveDuration || 0;

      // 2. Stored Work/Idle
      let recordWork = record.workDuration || 0;
      let recordIdle = record.idleDuration || 0;
      let recordApproved = record.approvedIdleDuration || 0;
      let recordAwaitingAssignment = record.awaitingAssignmentDuration || 0;

      // 3. Live additions
      if (record.firstCheckIn) {
        const checkInTime = new Date(record.firstCheckIn).getTime();
        if (checkInTime > 0) {
          const checkOutTime = record.lastCheckOut ? new Date(record.lastCheckOut).getTime() : Date.now();
          recordWork = Math.max(0, (checkOutTime - checkInTime) / 1000);
        } else {
          recordWork = 0;
        }
      } else {
        recordWork = 0;
      }

      // Add live task time if applicable
      const recordActiveTask = activeTasks.find(t => {
        if (t.status !== "In Progress") return false;
        if (t.poolType === 'collaborative') {
          const myC = t.contributions.find(c => c.employee.toString() === record.employee.toString());
          return myC && myC.activeSessionStart != null;
        }
        return t.employee?.toString() === record.employee.toString() && t.activeSessionStart != null;
      });
      if (recordActiveTask) {
        let sessionStart = recordActiveTask.activeSessionStart;
        if (recordActiveTask.poolType === 'collaborative') {
          const myC = recordActiveTask.contributions.find(c => c.employee.toString() === record.employee.toString());
          sessionStart = myC ? myC.activeSessionStart : null;
        }
        if (sessionStart) {
          // CRITICAL: Cap task start at today's midnight for admin dashboard cards
          const todayAtMidnight = getTodayStart().getTime();
          const effectiveStart = Math.max(new Date(sessionStart).getTime(), todayAtMidnight);
          const taskElapsed = (Date.now() - effectiveStart) / 1000;
          if (!isNaN(taskElapsed) && taskElapsed > 0) {
            recordProductive += taskElapsed;
          }
        }
      }

      // Unified Formula:
      // Total Working Hours = Work + (Idle - Approved)
      // Dose Off = (Work - Productive) + (Idle - Approved - Awaiting)

      const recordBreak = record.breakDuration || 0;

      // Compute live elapsed seconds since last status change (for live idle/dose-off tracking)
      const recordStatusChangeTime = record.lastStatusChange
        ? new Date(record.lastStatusChange).getTime()
        : Date.now();
      const elapsed = Math.max(0, (Date.now() - recordStatusChangeTime) / 1000);

      const isActivelyIdle = record.status === 'idle';
      const isAwaitingIdle = isActivelyIdle && activeIdleSessions.some(
        i => i.employee.toString() === record.employee.toString() && i.isAwaitingAssignment
      );
      const liveIdleElapsed = isActivelyIdle && !isAwaitingIdle ? elapsed : 0;
      const liveAwaitingElapsed = isAwaitingIdle ? elapsed : 0;

      const currentDoseOff = record.isDoseOffOverridden
        ? (record.doseOffDuration || 0) + liveIdleElapsed
        : Math.max(0, recordWork - (recordProductive + recordApproved + recordBreak + recordAwaitingAssignment + liveAwaitingElapsed));
      const currentTotalWorking = recordWork;

      totalProductiveSeconds += recordProductive;
      totalClearedIdleSeconds += recordApproved;
      totalDoseOffIdleSeconds += currentDoseOff;
      totalAwaitingAssignmentSeconds += recordAwaitingAssignment;
    });

    // Live additions from active tasks for employees NOT in attendanceToday (edge case)
    activeTasks.forEach(task => {
      let activeEmployees = [];
      if (task.poolType === 'collaborative') {
        activeEmployees = task.contributions.filter(c => c.activeSessionStart != null).map(c => ({ id: c.employee, start: c.activeSessionStart }));
      } else if (task.activeSessionStart != null) {
        activeEmployees = [{ id: task.employee, start: task.activeSessionStart }];
      }

      activeEmployees.forEach(empSession => {
        const hasRecord = attendanceToday.some(r => r.employee.toString() === empSession.id.toString());
        if (!hasRecord) {
          const taskElapsed = (Date.now() - new Date(empSession.start).getTime()) / 1000;
          totalProductiveSeconds += (task.duration || 0) + taskElapsed; // Need to accumulate correctly if missing record
        }
      });
    });

    const totalReviewsPending = tasksUnderReview + projectsWithMilestones;
    let clientQuery = {};
    if (!isGlobalAdmin && (employeeFilter._id || managedProjectIds.length > 0)) {
        // Find all projects these visible members are part of, or tasks they have, and get unique clients
        const Project = (await import("../Model/project.js")).default;
        const visibleProjects = await Project.find({
            $or: [
                { _id: { $in: managedProjectIds } },
                { members: employeeFilter._id }
            ]
        }).select("client");
        
        const visibleTasks = await Task.find({
            $or: [
                { project: { $in: managedProjectIds } },
                { employees: employeeFilter._id }
            ]
        }).select("client");

        const clientIdsSet = new Set();
        visibleProjects.forEach(p => { if(p.client) clientIdsSet.add(p.client.toString()) });
        visibleTasks.forEach(t => { if(t.client) clientIdsSet.add(t.client.toString()) });
        
        clientQuery._id = { $in: Array.from(clientIdsSet) };
    } else if (!isGlobalAdmin) {
        clientQuery._id = { $in: [] };
    }

    const totalClients = await Client.countDocuments(clientQuery);
    const totalTasks = totalTasksCount;

    res.json({
      totalEnrollments,
      active,
      idle,
      offline,
      totalTasks,
      tasksUnderReview: totalReviewsPending,
      totalClients,
      absent: 0, // Placeholder
      suspended: 0, // Placeholder
      totalProductiveHours: Number((totalProductiveSeconds / 3600).toFixed(1)),
      totalClearedIdleHours: Number((totalClearedIdleSeconds / 3600).toFixed(1)),
      totalDoseOffIdleHours: Number((totalDoseOffIdleSeconds / 3600).toFixed(1)),
      totalAwaitingAssignmentHours: Number((totalAwaitingAssignmentSeconds / 3600).toFixed(1)),
    });
  } catch (error) {
    res.status(500).json({ message: "Server error" });
  }
};

export const getMyAttendance = async (req, res) => {
  try {
    const { employeeId } = req.params;
    if (!mongoose.Types.ObjectId.isValid(employeeId)) {
      return res.status(400).json({ message: "Invalid Employee ID" });
    }
    const records = await Attendance.find({ employee: employeeId }).sort({
      date: -1,
    });

    const today = getTodayStart();
    const [activeTasks, activeIdle] = await Promise.all([
      findTasksAndKanbans({
        status: "In Progress",
        $or: [
          { employee: req.params.employeeId },
          { "contributions.employee": req.params.employeeId }
        ],
        $or: [
          { activeSessionStart: { $ne: null } },
          { "contributions.activeSessionStart": { $ne: null } }
        ]
      }),
      Idle.findOne({ employee: req.params.employeeId, status: "running" }),
    ]);
    const activeTask = activeTasks.find(t => {
      if (t.poolType === 'collaborative') {
        const myC = t.contributions.find(c => c.employee.toString() === req.params.employeeId);
        return myC && myC.activeSessionStart != null;
      }
      return t.activeSessionStart != null;
    });


    const processedRecords = records.map((record) => {
      let r = record.toObject();
      const isToday = new Date(record.date).toDateString() === today.toDateString();

      // Ensure totalInCompanySeconds is calculated for all records
      if (record.firstCheckIn) {
        const firstCheckInTime = new Date(record.firstCheckIn).getTime();
        const lastCheckOutTime = record.lastCheckOut ? new Date(record.lastCheckOut).getTime() : (isToday ? Date.now() : null);
        if (lastCheckOutTime) {
          r.totalInCompanySeconds = Math.floor((lastCheckOutTime - firstCheckInTime) / 1000);
        }
      }

      if (isToday) {
        // Master Work Hours (Total span)
        const checkInTime = new Date(record.firstCheckIn).getTime();
        const checkOutTime = isToday ? Date.now() : (record.lastCheckOut ? new Date(record.lastCheckOut).getTime() : now.getTime());
        r.workDuration = Math.floor((checkOutTime - checkInTime) / 1000);

        const statusChangeTime = record.lastStatusChange ? record.lastStatusChange.getTime() : record.createdAt?.getTime() || Date.now();
        const elapsed = (Date.now() - statusChangeTime) / 1000;
        if (record.status === "working") {
          // No separate increment needed, covered by span above
        } else if (record.status === "break") {
          r.breakDuration += Math.min(elapsed, (settings?.breakAllowance || 3600) - record.breakDuration);
        } else if (record.status === "idle") {
          r.idleDuration = (r.idleDuration || 0) + elapsed;
          if (activeIdle && activeIdle.isAwaitingAssignment) {
            r.awaitingAssignmentDuration = (r.awaitingAssignmentDuration || 0) + elapsed;
          }
        }

        r.isTaskRunning = !!activeTask;
        if (activeTask) {
          let sessionStart = activeTask.activeSessionStart;
          if (activeTask.poolType === 'collaborative') {
            const myC = activeTask.contributions.find(c => c.employee.toString() === employeeId.toString());
            sessionStart = myC ? myC.activeSessionStart : null;
          }
          if (sessionStart) {
            const taskElapsed = (Date.now() - new Date(sessionStart).getTime()) / 1000;
            r.productiveDuration = (r.productiveDuration || 0) + taskElapsed;
          }
        }
      }

      r.approvedIdleDuration = record.approvedIdleDuration || 0;

      // Unified Formula per record
      const recordWork = r.workDuration || 0;
      const recordIdle = r.idleDuration || 0;
      const recordProd = r.productiveDuration || 0;
      const recordApproved = r.approvedIdleDuration || 0;

      const recordAwaiting = r.awaitingAssignmentDuration || 0;

      const recordBreak = r.breakDuration || 0;
      if (record.isDoseOffOverridden) {
        r.doseOffDuration = record.doseOffDuration + (
          isToday && (
            (record.status === "idle" && (!activeIdle || !activeIdle.isAwaitingAssignment)) ||
            (record.status === "working" && !activeTask) ||
            (record.status === "break" && (r.breakDuration + ((Date.now() - new Date(record.lastStatusChange).getTime()) / 1000)) > (settings?.breakAllowance || 3600))
          ) ? (Date.now() - new Date(record.lastStatusChange).getTime()) / 1000 : 0
        );
      } else {
        r.doseOffDuration = Math.max(0, recordWork - (recordProd + recordApproved + recordAwaiting + recordBreak));
      }
      r.totalWorkingDuration = recordWork;

      return r;
    });

    res.json(processedRecords);
  } catch (error) {
    console.error("getMyAttendance error:", error);
    res.status(500).json({ message: "Server error", error: error.message, stack: error.stack });
  }
};

export const processMachineEvent = async (deviceUserId, recordTime, io) => {
  try {
    // console.log(`[ZK Event] Processing event for User ID: ${deviceUserId} at ${recordTime}`);

    // 1. Find Employee
    const employee = await Employee.findOne({
      machineId: Number(deviceUserId),
    });
    if (!employee) {
      // console.log(`[ZK Event] ❌ No employee found for machine ID ${deviceUserId}`);
      return;
    }

    const employeeId = employee._id;
    const today = getTodayStart(); // 00:00:00 today

    // Ignore old events (older than 60 minutes to account for time drift)
    const now = Date.now();
    // Use the machine's time directly as it's already in the correct local format
    let parsedTime = new Date(recordTime);
    const eventTime = parsedTime.getTime();
    const timeDiffMinutes = (now - eventTime) / 1000 / 60;

    // RELAXED FILTER: Allow events up to 24 hours old to handle polling catch-ups
    if (timeDiffMinutes > 1440) {
      // console.log(`[ZK Event] ⚠️ Event too old (over 24h): User ${deviceUserId}`);
      return;
    }

    // 2. Determine target date (the calendar day the punch occurred)
    const punchDate = new Date(parsedTime);
    punchDate.setHours(0, 0, 0, 0);

    // 2. Find Attendance for the punch date itself first
    let attendance = await Attendance.findOne({
      employee: employeeId,
      date: punchDate,
    });

    // 3. Only look for a "previous day" crossover if no record exists for the punch date 
    // AND it's early (e.g. 0-6 AM) to handle night shift continuations.
    if (!attendance && parsedTime.getHours() < 6) {
      const prevDay = new Date(punchDate);
      prevDay.setDate(prevDay.getDate() - 1);
      attendance = await Attendance.findOne({
        employee: employeeId,
        date: prevDay,
        status: { $ne: "checked-out" }
      });
    }

    // Capture the record's primary date for creation (if new)
    const targetDate = attendance ? attendance.date : punchDate;

    // 3. Idempotency Check: Skip ONLY if this exact punch time was already processed
    if (attendance && attendance.lastMachinePunch && parsedTime.getTime() === new Date(attendance.lastMachinePunch).getTime()) {
      return;
    }

    if (!attendance) {
      // Before creating a new record for today, check if they have a stray open record from a previous day
      const strayRecord = await Attendance.findOne({
        employee: employeeId,
        date: { $lt: targetDate },
        status: { $ne: "checked-out" }
      }).sort({ date: -1 });

      if (strayRecord) {
        console.log(`[ZK Event] Found stray open record from ${strayRecord.date.toDateString()} for ${employee.fullName}. Auto-finalizing.`);
        // Note: logs not passed here as this event is for a DIFFERENT day, 
        // but finalizeAttendanceRecord will use the best available data from the record itself.
        await finalizeAttendanceRecord(strayRecord);
      }

      console.log(`[ZK Event] -> New Day Entry: Starting Work for ${employee.fullName}`);
      const machineTime = new Date(eventTime);
      attendance = new Attendance({
        employee: employeeId,
        date: targetDate,
        firstCheckIn: machineTime,
        status: "working",
        lastStatusChange: machineTime,
        productiveDuration: 900,
        lastMachinePunch: parsedTime,
      });
      await attendance.save();

      if (io) {
        io.emit("attendance_update", {
          employeeId: employeeId.toString(),
          status: "working",
          type: "start",
          serverTime: new Date(),
          statusChangedAt: machineTime,
        });
      }
    } else {
      // Update firstCheckIn if this punch is earlier than current record
      if (parsedTime < new Date(attendance.firstCheckIn)) {
        attendance.firstCheckIn = parsedTime;
      }

      // Logic: If they are not currently working, a machine punch resumes them
      attendance.lastMachinePunch = parsedTime;
      
      const activeIdle = await Idle.findOne({ employee: employeeId, status: "running" });

      if (attendance.status === "stopped" || attendance.status === "break" || attendance.status === "none" || (attendance.status === "idle" && !activeIdle)) {
          console.log(`[ZK Event] -> Resuming Work for ${employee.fullName} via machine punch`);
          attendance.status = "working";
          attendance.lastStatusChange = parsedTime;
          
          if (io) {
            io.emit("attendance_update", {
              employeeId: employeeId.toString(),
              status: "working",
              type: "resume",
              serverTime: new Date(),
              statusChangedAt: parsedTime,
            });
          }
      }
      await attendance.save();
    }

  } catch (error) {
    console.error(`[ZK Event] Error processing event:`, error);
  }
};

/**
 * Periodically polls the ZKTeco machine for recent logs to ensure 
 * punches are captured even if the real-time connection drops.
 */
export const pollMachineAttendance = async (app) => {
  try {
    const io = (typeof app === 'function' ? app : app?.get ? app.get("io") : null);
    console.log(`[ZK Poll] Starting periodic biometric poll...`);
    
    const settings = await Settings.findOne({ effectiveTo: null });
    if (!settings) return;

    const machineIp = settings.machineIp || "192.168.1.222";
    const machinePort = settings.machinePort || 4370;

    const logs = await getAttendanceLogs(machineIp, machinePort);
    if (!logs || !Array.isArray(logs)) {
      console.log(`[ZK Poll] No logs found on machine.`);
      return;
    }

    console.log(`[ZK Poll] Fetched ${logs.length} total logs. Processing recent ones...`);

    // Sort logs chronologically to ensure earliest punches are processed first
    const sortedLogs = [...logs].sort((a, b) => new Date(a.recordTime) - new Date(b.recordTime));

    // Only process the last 150 logs for catch-up
    const recentLogs = sortedLogs.slice(-150);

    for (const log of recentLogs) {
      // processMachineEvent handles its own employee matching and date filtering
      await processMachineEvent(log.deviceUserId, log.recordTime, io);
    }

    console.log(`[ZK Poll] Biometric catch-up complete.`);
  } catch (error) {
    console.error(`[ZK Poll] Failed to poll machine:`, error.message);
  }
};

import { getAttendanceLogs } from "../utils/zkTecoManager.js";

export const syncMachineAttendance = async (req, res) => {
  try {
    const settings = await Settings.findOne({ effectiveTo: null });

    const machineIp = settings?.machineIp || req.body.ip || "192.168.1.222";
    const machinePort = settings?.machinePort || req.body.port || 4370;

    console.log(`[Sync] Manual sync requested. Connecting to ZKTeco at ${machineIp}:${machinePort}...`);
    const logs = await getAttendanceLogs(machineIp, machinePort);

    if (!logs || !Array.isArray(logs)) {
      return res.json({ message: "No logs found on machine.", logsProcessed: 0 });
    }

    console.log(`[Sync] Fetched ${logs.length} logs. Processing last 500...`);

    // Sort chronologically for correctness
    const sortedLogs = [...logs].sort((a, b) => new Date(a.recordTime) - new Date(b.recordTime));
    const recentLogs = sortedLogs.slice(-500);

    const io = req.app.get("io");
    let processedCount = 0;

    for (const log of recentLogs) {
      await processMachineEvent(log.deviceUserId, log.recordTime, io);
      processedCount++;
    }

    return res.json({
      message: `Manual sync complete. Processed ${processedCount} recent logs.`,
      logsProcessed: processedCount
    });
  } catch (error) {
    console.error("[Sync] Manual sync failed:", error);
    res.status(500).json({ message: "Sync failed", error: error.message });
  }
};



export const manualAttendanceUpdate = async (req, res) => {
  try {
    const {
      employeeId,
      date,
      status,
      firstCheckIn,
      lastCheckOut,
      workDurationSeconds,
      breakDurationSeconds,
      idleDurationSeconds,
      approvedIdleDurationSeconds,
      awaitingTaskDurationSeconds,
      productiveDurationSeconds,
      doseOffDurationSeconds,
      requiredHours
    } = req.body;

    if (!employeeId || !date) {
      return res.status(400).json({ message: "Employee and Date are required" });
    }

    const targetDate = new Date(date);
    targetDate.setHours(0, 0, 0, 0);

    let attendance = await Attendance.findOne({
      employee: employeeId,
      date: targetDate,
    });

    if (!attendance) {
      attendance = new Attendance({
        employee: employeeId,
        date: targetDate,
        productiveDuration: 900, // 15 minutes productivity bonus
      });

      // Snapshot required hours
      const emp = await Employee.findById(employeeId);
      if (emp) {
        attendance.requiredHours = requiredHours || emp.currentDailyRequiredHours || 8;
      }
    } else if (requiredHours !== undefined) {
      attendance.requiredHours = Number(requiredHours);
    }

    const isProvided = (val) => val !== undefined && val !== null && val !== "";

    if (status) attendance.status = status;

    // Allow clearing of dates if empty string or null is passed
    if (firstCheckIn !== undefined) {
      attendance.firstCheckIn = firstCheckIn ? new Date(firstCheckIn) : null;
      // If we are setting a new Check-In but NOT providing a work duration, 
      // reset workDuration so the live timer counts exactly from the new check-in.
      if (attendance.status === "working" && !isProvided(workDurationSeconds)) {
        attendance.workDuration = 0;
      }
    }
    if (lastCheckOut !== undefined) {
      attendance.lastCheckOut = lastCheckOut ? new Date(lastCheckOut) : null;
      // If we are setting a checkout but NOT providing a work duration,
      // the caller likely expects the system to use the existing workDuration.
    }

    if (isProvided(workDurationSeconds)) {
      attendance.workDuration = Number(workDurationSeconds);
    } else if (attendance.firstCheckIn && attendance.lastCheckOut) {
      attendance.workDuration = Math.max(0, (attendance.lastCheckOut.getTime() - attendance.firstCheckIn.getTime()) / 1000);
    }
    if (isProvided(breakDurationSeconds)) attendance.breakDuration = Number(breakDurationSeconds);
    if (isProvided(idleDurationSeconds)) attendance.idleDuration = Number(idleDurationSeconds);
    if (isProvided(approvedIdleDurationSeconds)) attendance.approvedIdleDuration = Number(approvedIdleDurationSeconds);
    if (isProvided(awaitingTaskDurationSeconds)) attendance.awaitingAssignmentDuration = Number(awaitingTaskDurationSeconds);
    if (isProvided(productiveDurationSeconds)) attendance.productiveDuration = Number(productiveDurationSeconds);
    
    if (isProvided(doseOffDurationSeconds)) {
      attendance.doseOffDuration = Number(doseOffDurationSeconds);
      attendance.isDoseOffOverridden = true;
    } else if (doseOffDurationSeconds === "" || doseOffDurationSeconds === null) {
      // Explicitly clearing the override if empty string passed
      attendance.isDoseOffOverridden = false;
    }

    // Set lastStatusChange correctly based on new status, so the live timer picks up the right start time
    if (status === "working") {
      // Timer should run from firstCheckIn (or now if not specified)
      attendance.lastStatusChange = attendance.firstCheckIn || new Date();
    } else if (status === "stopped" || status === "checked-out" || status === "break") {
      // Timer should show stopped at checkout time (or now if not specified)
      attendance.lastStatusChange = attendance.lastCheckOut || new Date();
    } else {
      attendance.lastStatusChange = new Date();
    }

    await attendance.save();

    // Emit a socket event to force the employee's dashboard to re-sync immediately
    const io = req.app.get("io");
    if (io) {
      io.emit("attendance_update", {
        employeeId: employeeId.toString(),
        status: attendance.status,
        type: "admin_override",
        serverTime: new Date(),
        statusChangedAt: attendance.lastStatusChange,
        firstCheckIn: attendance.firstCheckIn,
        workDuration: attendance.workDuration,
      });
    }

    res.json({ message: "Attendance overridden successfully", attendance });
  } catch (error) {
    console.error("Manual Update Error:", error);
    res.status(500).json({ message: "Strategic override failed", error: error.message });
  }
};


/**
 * Robustly finalizes an attendance record by determining the best checkout time.
 * Prioritizes: Latest Machine Punch > Latest Dashboard activity > Last status change.
 * @param {Object} attendance - The Attendance document
 * @param {Array} logs - Optional fresh biometric logs for more accurate punch detection
 */
export const finalizeAttendanceRecord = async (attendance, logs = []) => {
  if (!attendance || attendance.status === "checked-out") return attendance;

  // 1. Determine base checkout time from last status change
  let checkoutTime = attendance.lastStatusChange ? new Date(attendance.lastStatusChange) : new Date(attendance.firstCheckIn || attendance.date);
  let source = "Last Status Change";

  // 2. Check Machine Punches (Record vs Fresh Logs)
  let bestPunch = attendance.lastMachinePunch ? new Date(attendance.lastMachinePunch) : null;
  if (logs && logs.length > 0) {
    const employee = await Employee.findById(attendance.employee);
    if (employee && employee.machineId) {
       const offsetStr = process.env.ZKTECO_TIMEZONE_OFFSET;
       const baseTime = attendance.firstCheckIn ? new Date(attendance.firstCheckIn) : new Date(attendance.date);
       
       const empLogs = logs.filter(l => {
         if (Number(l.deviceUserId) !== employee.machineId) return false;
         
         let lTime = new Date(l.recordTime);
         if (offsetStr) {
           lTime = new Date(lTime.getTime() + Number(offsetStr) * 60000);
         } else {
           lTime = new Date(lTime.getTime() + lTime.getTimezoneOffset() * 60000);
         }

         const diffHours = (lTime.getTime() - baseTime.getTime()) / 1000 / 3600;
         return diffHours >= -1 && diffHours < 18; // Allow 1h before check-in and 18h after
       });
       
       if (empLogs.length > 0) {
         const latestLogPunch = new Date(empLogs[empLogs.length - 1].recordTime);
         let finalPunchTime = latestLogPunch;
         if (offsetStr) {
            finalPunchTime = new Date(latestLogPunch.getTime() + Number(offsetStr) * 60000);
         } else {
            finalPunchTime = new Date(latestLogPunch.getTime() + latestLogPunch.getTimezoneOffset() * 60000);
         }

         if (!bestPunch || finalPunchTime > bestPunch) {
           bestPunch = finalPunchTime;
         }
       }
    }
  }

  if (bestPunch && bestPunch > checkoutTime) {
    checkoutTime = bestPunch;
    source = "Machine Punch";
  }

  // 3. Check Dashboard Heartbeat
  if (attendance.lastDashboardActivity && new Date(attendance.lastDashboardActivity) > checkoutTime) {
    checkoutTime = new Date(attendance.lastDashboardActivity);
    source = "Dashboard Heartbeat";
  }

  // 4. Safety Cap: Checkout cannot be in the future
  if (checkoutTime > new Date()) {
    checkoutTime = new Date();
    source += " (Capped to NOW)";
  }

  console.log(`[Auto-Checkout] Finalizing ${attendance.employee} for ${attendance.date.toDateString()} at ${checkoutTime.toLocaleString()} [Source: ${source}]`);

  // 5. Update Duration (Smart spanning from first check-in to final checkout)
  if (attendance.firstCheckIn && checkoutTime > new Date(attendance.firstCheckIn)) {
    attendance.workDuration = Math.floor((checkoutTime.getTime() - new Date(attendance.firstCheckIn).getTime()) / 1000);
  }

  // 6. Close the record
  attendance.status = "checked-out";
  attendance.lastCheckOut = checkoutTime;
  attendance.lastStatusChange = checkoutTime;
  await attendance.save();

  // 7. Stop active tasks exactly at the checkout time
  await stopActiveTask(attendance.employee, `Auto-Checkout (${source})`, checkoutTime);

  // 8. Close any running idle/dose-off records
  await Idle.updateMany(
    { employee: attendance.employee, status: "running" },
    { $set: { status: "stopped", endTime: checkoutTime, reason: `System Auto-Checkout (${source})` } }
  );

  return attendance;
};

/**
 * Generalized shift attendance sync.
 * Handles both Day and Night shifts based on configurable reset triggers.
 * @param {string} shiftType - "day" or "night"
 */
export const syncShiftAttendance = async (shiftType = "day") => {
  try {
    const shiftLabel = shiftType.toUpperCase();
    console.log(`[Shift Sync] [${shiftLabel}] Starting sync...`);

    const settings = await Settings.findOne({ effectiveTo: null });
    if (!settings) {
      console.log(`[Shift Sync] [${shiftLabel}] No settings found. Aborting.`);
      return;
    }

    const machineIp = settings.machineIp || "192.168.1.222";
    const machinePort = settings.machinePort || 4370;
    const nightThreshold = settings.nightShiftStartThreshold ?? 18; // Default 6 PM

    let logs = [];
    try {
      logs = await getAttendanceLogs(machineIp, machinePort);
      if (!logs || !Array.isArray(logs)) {
        console.log(`[Shift Sync] [${shiftLabel}] No logs returned from machine.`);
        logs = [];
      }
    } catch (err) {
      console.log(`[Shift Sync] [${shiftLabel}] ⚠️ Biometric machine offline: ${err.message}. Proceeding with heartbeat fallback.`);
      logs = [];
    }

    const today = getTodayStart();
    const yesterday = new Date(today);
    yesterday.setDate(yesterday.getDate() - 1);

    // Dynamic search date based on reset window
    // If we're resetting DAY shift at midnight (hour 0), we want to close YESTERDAY's records.
    // If we're resetting at 10 PM (hour 22), we close TODAY's records.
    const currentHour = new Date().getHours();
    const resetHour = (shiftType === "day" ? settings.dayShiftResetHour : settings.nightShiftResetHour) ?? 0;

    let searchDate = today;
    // If reset happens in the early morning (0-11 AM), we are likely closing the previous calendar day's shift
    if (currentHour < 12) {
      searchDate = yesterday;
    }

    // Find active attendances that are NOT checked out
    const activeAttendances = await Attendance.find({
      date: { $lte: searchDate },
      status: { $ne: "checked-out" }
    });

    console.log(`[Shift Sync] [${shiftLabel}] Found ${activeAttendances.length} active employees for date ${searchDate.toDateString()}.`);

    let checkedOutCount = 0;

    for (const attendance of activeAttendances) {
      const employee = await Employee.findById(attendance.employee);
      if (!employee) continue;

      // Double check shift type based on first check-in
      const checkInHour = attendance.firstCheckIn ? new Date(attendance.firstCheckIn).getHours() : 0;
      const isNightShift = checkInHour >= nightThreshold;

      // Only process if it matches the current sync type
      if (shiftType === "day" && isNightShift) continue;
      if (shiftType === "night" && !isNightShift) continue;

      // Determine time range for machine logs
      // For night shifts, we look from yesterday 12:00 AM to today 11:59 PM to catch the full spread
      const logStart = new Date(searchDate);
      const logEnd = new Date(searchDate);
      logEnd.setHours(23, 59, 59, 999);
      if (shiftType === "night") {
        logEnd.setDate(logEnd.getDate() + 1); // Extend to today's end for night shifts
      }

      // Filter machine punches
      const empLogs = employee.machineId
        ? logs
          .filter(log => {
            let logTime = new Date(log.recordTime);
            const offsetStr = process.env.ZKTECO_TIMEZONE_OFFSET;
            if (offsetStr) {
               logTime = new Date(logTime.getTime() + Number(offsetStr) * 60000);
            } else {
               logTime = new Date(logTime.getTime() + logTime.getTimezoneOffset() * 60000);
            }
            return Number(log.deviceUserId) === employee.machineId &&
              logTime >= logStart && logTime <= logEnd;
          })
          .map(log => {
            let logTime = new Date(log.recordTime);
            const offsetStr = process.env.ZKTECO_TIMEZONE_OFFSET;
            if (offsetStr) {
               logTime = new Date(logTime.getTime() + Number(offsetStr) * 60000);
            } else {
               logTime = new Date(logTime.getTime() + logTime.getTimezoneOffset() * 60000);
            }
            return logTime;
          })
          .sort((a, b) => a - b)
        : [];

      // 1. Sync First Check-In (Biometric Rule: First punch of the day is official check-in)
      if (empLogs.length > 0) {
          const firstPunch = empLogs[0];
          if (!attendance.firstCheckIn || firstPunch < new Date(attendance.firstCheckIn)) {
              attendance.firstCheckIn = firstPunch;
          }
      }

      // 2. Online check: If they are active on Wi-Fi (heartbeat < 20 mins), skip auto-checkout
      const now = new Date();
      const heartbeatThreshold = 20 * 60 * 1000; 
      const lastActivity = attendance.lastDashboardActivity;
      const isOnline = lastActivity && (now - new Date(lastActivity)) < heartbeatThreshold;

      if (isOnline) {
          console.log(`[Shift Sync] [${shiftLabel}] ${employee.fullName} is still ONLINE (on Wi-Fi). Skipping to check again later.`);
          continue;
      }

      // 3. Finalize using the smart helper (processes machine punches from logs internally)
      await finalizeAttendanceRecord(attendance, logs);

      checkedOutCount++;
      console.log(`[Shift Sync] [${shiftLabel}] ✅ Completed ${employee.fullName}`);
    }

    console.log(`[Shift Sync] [${shiftLabel}] Summary: Checked out ${checkedOutCount} employees.`);
  } catch (error) {
    console.error(`[Shift Sync] Error:`, error);
  }
};

/**
 * Triggered hourly by cron.
 * Checks system settings and runs specific shift resets if hours match.
 */
export const checkAndRunShiftResets = async () => {
  try {
    const now = new Date();
    const currentHour = now.getHours();
    console.log(`[Shift Trigger] Checking triggers for Hour: ${currentHour}...`);

    const settings = await Settings.findOne({ effectiveTo: null });
    if (!settings) return;

    // Day Shift Reset
    if (currentHour === (settings.dayShiftResetHour ?? 0)) {
      console.log(`[Shift Trigger] Match! Running DAY shift reset.`);
      await syncShiftAttendance("day");
    }

    // Night Shift Reset
    if (currentHour === (settings.nightShiftResetHour ?? 10)) {
      console.log(`[Shift Trigger] Match! Running NIGHT shift reset.`);
      await syncShiftAttendance("night");
    }

  } catch (error) {
    console.error(`[Shift Trigger] Error checkAndRunShiftResets:`, error);
  }
};

// Legacy Export for Compatibility (calls Day sync)
export const syncMachineAttendanceMidnight = () => syncShiftAttendance("day");

export const importAttendanceCsv = async (req, res) => {
  try {
    const { employeeId, rows } = req.body;
    if (!employeeId || !rows || !Array.isArray(rows)) {
      return res.status(400).json({ message: "Employee ID and rows are required." });
    }

    const employee = await Employee.findById(employeeId);
    if (!employee) {
      return res.status(404).json({ message: "Employee not found." });
    }

    let importedCount = 0;

    for (const row of rows) {
      if (!row.Date) continue;
      
      const recordDate = new Date(row.Date);
      recordDate.setHours(0, 0, 0, 0);

      // Parse durations
      const workHours = parseFloat(row.WorkingTime) || 0;
      const workDuration = Math.floor(workHours * 3600);

      const prodHours = parseFloat(row.ProductiveTime) || 0;
      const productiveDuration = Math.floor(prodHours * 3600);

      const breakHours = parseFloat(row.Break) || 0;
      const breakDuration = Math.floor(breakHours * 3600);

      const idleDuration = Math.floor((parseFloat(row.IdleTime) || 0) * 3600);
      const approvedIdleDuration = Math.floor((parseFloat(row.ClearTime) || 0) * 3600);
      const awaitingAssignmentDuration = Math.floor((parseFloat(row.AwaitingAssignment) || 0) * 3600);
      const doseOffDuration = Math.floor((parseFloat(row.DoseOff) || 0) * 3600);
      const requiredHours = row.RequiredHours !== undefined ? parseFloat(row.RequiredHours) : 8;

      // Optional checkin checkout
      let firstCheckIn = null;
      let lastCheckOut = null;
      if (row.FirstCheckIn) {
        firstCheckIn = new Date(`${row.Date}T${row.FirstCheckIn}`);
      }
      if (row.LastCheckOut) {
        lastCheckOut = new Date(`${row.Date}T${row.LastCheckOut}`);
      }

      const status = row.Status || "checked-out";

      // Upsert record
      await Attendance.findOneAndUpdate(
        { employee: employeeId, date: recordDate },
        {
          $set: {
            firstCheckIn,
            lastCheckOut,
            workDuration,
            productiveDuration,
            breakDuration,
            idleDuration,
            approvedIdleDuration,
            awaitingAssignmentDuration,
            doseOffDuration,
            requiredHours,
            status,
            isDoseOffOverridden: true // mark as manually edited
          }
        },
        { upsert: true, new: true }
      );
      importedCount++;
    }

    res.status(200).json({ message: `Successfully imported ${importedCount} attendance records.` });
  } catch (error) {
    console.error("Error importing attendance CSV:", error);
    res.status(500).json({ message: "Server error importing attendance CSV.", error: error.message });
  }
};
