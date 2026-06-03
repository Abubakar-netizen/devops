import Task from "../Model/task.js";
import Project from "../Model/project.js";
import mongoose from "mongoose";
import Settings from "../Model/settings.js";
import KanbanItem from "../Model/KanbanItem.js";

export const getPendingReviews = async (req, res) => {
  try {
    const { userId } = req.query;
    let taskQuery = { status: { $in: ["Under Review", "Late Submission"] } };
    let projectSelectionQuery = { "milestones.status": "Under Review" };
    let isGlobalAdmin = false;
    let uid = null;
    let employeeDept = null;
    let userPermissions = [];

    if (userId && mongoose.Types.ObjectId.isValid(userId)) {
      const Employee = (await import("../Model/employee.js")).default;
      uid = new mongoose.Types.ObjectId(userId);
      const employee = await Employee.findById(uid);

      userPermissions = employee?.permissions || [];
      employeeDept = employee?.department;
      const role = (employee?.role?.toLowerCase() || "").trim();

      // Master Admin: role must be 'superadmin'/'admin', or they have :all scope for tasks:approve
      isGlobalAdmin = role === "superadmin" || role === "admin" || (employee?.designation?.toLowerCase()?.trim() === "admin") || userPermissions.includes("tasks:approve:all");

      console.log(`[getPendingReviews] User: ${userId}, role: ${role}, isGlobalAdmin: ${isGlobalAdmin}`);

      if (!isGlobalAdmin) {
        // Find projects where this user is the Team Lead
        const managedProjects = await Project.find({ teamLead: uid }).select("_id members");
        const managedProjectIds = managedProjects.map(p => p._id);
        const memberIds = [...new Set(managedProjects.flatMap(p => p.members || []))].map(id => new mongoose.Types.ObjectId(id));

        // If they have own_dept permission OR they are the head of a department
        let deptMemberIds = [];
        const Department = (await import("../Model/department.js")).default;
        const managedDepts = await Department.find({ head: uid });
        const hasOwnDept = managedDepts.length > 0 || userPermissions.includes("tasks:approve:own_department");

        if (hasOwnDept) {
            let deptIds = [];
            if (managedDepts.length > 0) {
              deptIds = managedDepts.map(d => d._id);
            } else if (employeeDept) {
              deptIds = [employeeDept];
            }
            
            if (deptIds.length > 0) {
              const deptEmps = await Employee.find({ department: { $in: deptIds } }).select("_id");
              deptMemberIds = deptEmps.map(e => e._id);
            }
        }

        const visibleMemberSet = new Set([...deptMemberIds.map(id => id.toString())]);
        visibleMemberSet.delete(uid.toString());
        const allVisibleMembers = [...visibleMemberSet];

        console.log(`[getPendingReviews] Managed Projects: ${managedProjectIds.length}, Team Members: ${memberIds.length}, Dept Members: ${deptMemberIds.length}`);

        const taskOr = [
          { assignedBy: uid },
          { assignedBy: null, employees: { $in: [uid] } } // Allow approving own self-assigned tasks
        ];
        if (allVisibleMembers.length > 0) taskOr.push({ employees: { $in: allVisibleMembers } });
        if (managedProjectIds.length > 0) taskOr.push({ project: { $in: managedProjectIds } });

        taskQuery = {
          ...taskQuery,
          $or: taskOr
        };
        projectSelectionQuery._id = { $in: managedProjectIds };
      }
    }

    console.log("[getPendingReviews] Executing queries with taskQuery:", JSON.stringify(taskQuery));

    // 1. Fetch Tasks & Kanban Items Under Review
    const kanbanQuery = { status: "Review" };
    if (!isGlobalAdmin && uid) {
        const managedProjects = await Project.find({ teamLead: uid }).select("_id members");
        const managedProjectIds = managedProjects.map(p => p._id);
        const memberIds = [...new Set(managedProjects.flatMap(p => p.members || []))].map(id => new mongoose.Types.ObjectId(id));
        
        let deptMemberIds = [];
        if (employeeDept && userPermissions.includes("tasks:approve:own_department")) {
            const Employee = (await import("../Model/employee.js")).default;
            const deptEmps = await Employee.find({ department: employeeDept }).select("_id");
            deptMemberIds = deptEmps.map(e => e._id);
        }

        const allVisibleMembers = [...memberIds, ...deptMemberIds, uid];

        kanbanQuery.$or = [
          { project: { $in: managedProjectIds } },
          { createdBy: uid },
          { assignedTo: { $in: allVisibleMembers } }
        ];
    }

    const [tasks, kanbanItems] = await Promise.all([
      Task.find(taskQuery).populate("employee", "fullName").sort({ updatedAt: -1 }),
      KanbanItem.find(kanbanQuery).populate("assignedTo", "fullName").sort({ updatedAt: -1 })
    ]);

    // 2. Fetch Projects with Milestones Under Review
    const projects = await Project.find(projectSelectionQuery).populate("teamLead", "fullName");

    // Format Milestones for notification
    const milestoneReviews = [];
    projects.forEach((project) => {
      project.milestones.forEach((milestone) => {
        if (milestone.status === "Under Review") {
          milestoneReviews.push({
            _id: milestone._id,
            projectId: project._id,
            projectName: project.name,
            title: milestone.title,
            type: "milestone",
            updatedAt: milestone.updatedAt || project.updatedAt,
          });
        }
      });
    });

    const taskReviews = tasks.map((task) => ({
      _id: task._id,
      title: task.title,
      employeeName: task.employee?.fullName,
      employeeId: task.employee?._id || task.employee,
      type: "task",
      status: task.status,
      updatedAt: task.updatedAt,
    }));

    const kanbanReviews = kanbanItems.map((k) => ({
      _id: k._id,
      title: k.title,
      employeeName: k.assignedTo?.fullName,
      employeeId: k.assignedTo?._id || k.assignedTo,
      type: "task",
      isKanban: true,
      status: "Under Review", // Map "Review" to "Under Review" for UI consistency
      updatedAt: k.updatedAt,
    }));

    // 3. Fetch Pending Assignment Requests
    const AssignmentRequest = (await import("../Model/AssignmentRequest.js")).default;
    let assignmentQuery = { status: "pending" };

    if (!isGlobalAdmin && uid) {
        const managedProjects = await Project.find({ teamLead: uid }).select("members");
        const memberIds = [...new Set(managedProjects.flatMap(p => p.members || []))].map(id => new mongoose.Types.ObjectId(id));
        
        let deptMemberIds = [];
        if (employeeDept && userPermissions.includes("tasks:approve:own_department")) {
            const Employee = (await import("../Model/employee.js")).default;
            const deptEmps = await Employee.find({ department: employeeDept }).select("_id");
            deptMemberIds = deptEmps.map(e => e._id);
        }

        const allVisibleMembers = [...memberIds, ...deptMemberIds];
        assignmentQuery.employee = { $in: allVisibleMembers };
    }

    const assignmentRequests = await AssignmentRequest.find(assignmentQuery).populate("employee", "fullName").sort({ createdAt: -1 });

    const assignmentReviews = assignmentRequests.map(req => ({
      _id: req._id,
      title: "Task Assignment Needed",
      employeeName: req.employee?.fullName,
      employeeId: req.employee?._id || req.employee,
      type: "availability_request",
      status: req.status,
      updatedAt: req.createdAt, // Use createdAt since they don't have updates until resolved
    }));

    // Combine and sort by date
    const allReviews = [...taskReviews, ...kanbanReviews, ...milestoneReviews, ...assignmentReviews].sort(
      (a, b) => new Date(b.updatedAt) - new Date(a.updatedAt)
    );

    res.json(allReviews);
  } catch (error) {
    res.status(500).json({ message: "Server error", error: error.message });
  }
};

// Get Pending Idle Requests for Admin Review
export const getPendingIdleRequests = async (req, res) => {
  try {
    const { userId } = req.query;
    let filterQuery = {
      approvalStatus: "pending",
      status: "stopped", // Only completed idle sessions
    };

    if (userId && mongoose.Types.ObjectId.isValid(userId)) {
      const Employee = (await import("../Model/employee.js")).default;
      const employee = await Employee.findById(userId);
      const userPermissions = employee?.permissions || [];
      const role = (employee?.role?.toLowerCase() || "").trim();

      const isGlobalAdmin = role === "superadmin" || role === "admin" || (employee?.designation?.toLowerCase()?.trim() === "admin") || userPermissions.includes("attendance:approve:all") || userPermissions.includes("manage_attendance");

      if (!isGlobalAdmin) {
        const Department = (await import("../Model/department.js")).default;
        const managedDepts = await Department.find({ head: userId });
        const hasOwnDept = managedDepts.length > 0 || userPermissions.includes("attendance:approve:own_department");

        if (hasOwnDept) {
           let deptIds = [];
           if (managedDepts.length > 0) {
             deptIds = managedDepts.map(d => d._id);
           } else if (employee.department) {
             deptIds = [employee.department];
           }

           if (deptIds.length > 0) {
             const deptEmps = await Employee.find({ department: { $in: deptIds } }).select("_id");
             const deptMemberIds = deptEmps.map(e => e._id);
             filterQuery.employee = { $in: deptMemberIds };
           }
        }

        // ALSO check if they are team leads of any projects
        const Project = (await import("../Model/project.js")).default;
        const managedProjects = await Project.find({ teamLead: userId }).select("members");
        const projectMemberIds = managedProjects.flatMap(p => p.members || []);

        let allVisibleIds = [];
        if (filterQuery.employee?.$in) {
            allVisibleIds = [...filterQuery.employee.$in];
        }
        
        allVisibleIds = [...new Set([...allVisibleIds.map(String), ...projectMemberIds.map(String)])];

        if (allVisibleIds.length > 0) {
           filterQuery.employee = { $in: allVisibleIds.map(id => new mongoose.Types.ObjectId(id)) };
        } else {
           // Not global admin, not own_dept manager, not team lead? They should see nothing.
           return res.json([]);
        }
      }
    }

    const Idle = (await import("../Model/idle.js")).default;
    const pendingRequests = await Idle.find(filterQuery)
      .populate("employee", "fullName department email")
      .sort({ createdAt: -1 });

    const formatted = pendingRequests.map((idle) => ({
      _id: idle._id,
      employeeId: idle.employee._id,
      employeeName: idle.employee.fullName,
      department: idle.employee.department || "N/A",
      reason: idle.reason,
      duration: idle.duration,
      startTime: idle.startTime,
      endTime: idle.endTime,
      createdAt: idle.createdAt,
    }));

    res.json(formatted);
  } catch (error) {
    console.error("Error fetching pending idle requests:", error);
    res.status(500).json({ message: "Server error", error: error.message });
  }
};

// Approve or Reject Idle Request
export const approveIdleRequest = async (req, res) => {
  try {
    const Idle = (await import("../Model/idle.js")).default;
    const Attendance = (await import("../Model/attendance.js")).default;
    const { getTodayStart } = await import("../utils/dateUtils.js");

    const { idleId } = req.params;
    const { approved, reviewNote, adminId } = req.body;

    const idleRecord = await Idle.findById(idleId).populate("employee");
    if (!idleRecord) {
      return res.status(404).json({ message: "Idle record not found" });
    }

    if (idleRecord.approvalStatus !== "pending") {
      return res.status(400).json({ message: "This idle request has already been reviewed" });
    }

    const now = new Date();
    idleRecord.approvalStatus = approved ? "approved" : "rejected";
    idleRecord.reviewedBy = adminId;
    idleRecord.reviewedAt = now;
    if (reviewNote) {
      idleRecord.reviewNote = reviewNote;
    }
    await idleRecord.save();

    // If approved, add idle duration to employee's work duration
    if (approved) {
      const idleDate = new Date(idleRecord.startTime);
      idleDate.setHours(0, 0, 0, 0);

      const attendance = await Attendance.findOne({
        employee: idleRecord.employee._id,
        date: idleDate,
      });

      if (attendance) {
        // Add approved idle time to work duration and approvedIdleDuration
        attendance.workDuration += idleRecord.duration;
        attendance.approvedIdleDuration = (attendance.approvedIdleDuration || 0) + idleRecord.duration;
        await attendance.save();
      }
    } else {
      // If rejected, subtract from idleDuration so it "resets" from the total and dose off bar
      const idleDate = new Date(idleRecord.startTime);
      idleDate.setHours(0, 0, 0, 0);

      const attendance = await Attendance.findOne({
        employee: idleRecord.employee._id,
        date: idleDate,
      });

      if (attendance) {
        attendance.idleDuration = Math.max(0, (attendance.idleDuration || 0) - idleRecord.duration);
        await attendance.save();
      }
    }

    // Emit socket event to notify employee and refresh admin dashboard
    const io = req.app.get("io");
    if (io) {
      io.emit("idle_approval_update", {
        idleId: idleRecord._id,
        employeeId: idleRecord.employee._id.toString(),
        approved,
        duration: idleRecord.duration,
        timestamp: now,
      });
    }

    res.json({
      message: approved ? "Idle time approved" : "Idle time rejected",
      idleRecord,
    });
  } catch (error) {
    console.error("Error approving idle request:", error);
    res.status(500).json({ message: "Server error", error: error.message });
  }
};

// Get Idle History for an Employee
export const getIdleHistory = async (req, res) => {
  try {
    const Idle = (await import("../Model/idle.js")).default;
    const { employeeId } = req.params;
    const { startDate, endDate } = req.query;

    const query = { employee: employeeId, status: "stopped", isAwaitingAssignment: { $ne: true } };

    if (startDate || endDate) {
      query.startTime = {};
      if (startDate) query.startTime.$gte = new Date(startDate);
      if (endDate) query.startTime.$lte = new Date(endDate);
    }

    const idleHistory = await Idle.find(query)
      .populate("reviewedBy", "fullName")
      .sort({ startTime: -1 });

    res.json(idleHistory);
  } catch (error) {
    console.error("Error fetching idle history:", error);
    res.status(500).json({ message: "Server error", error: error.message });
  }
};

// Force Reload All Clients
export const forceReload = async (req, res) => {
  try {
    const io = req.app.get("io");
    if (io) {
      console.log("[Admin] Force reload initiated by:", req.body.adminId || "Unknown");
      io.emit("force_reload", {
        timestamp: Date.now(),
        initiatedBy: req.body.adminId,
      });
      res.status(200).json({ message: "Force reload command sent to all clients." });
    } else {
      res.status(500).json({ message: "Socket.IO not initialized." });
    }
  } catch (error) {
    console.error("Error executing force reload:", error);
    res.status(500).json({ message: "Server error", error: error.message });
  }
};

// Get Global System Settings
export const getSystemSettings = async (req, res) => {
  try {
    let settings = await Settings.findOne({ effectiveTo: null });
    if (!settings) {
      settings = await Settings.create({ effectiveFrom: new Date() });
    }
    res.json(settings);
  } catch (error) {
    console.error("Error fetching system settings:", error);
    res.status(500).json({ message: "Server error", error: error.message });
  }
};

// Update Global System Settings
export const updateSystemSettings = async (req, res) => {
  try {
    const { idleThreshold, namazTime, namazDuration, namazSettings, breakAllowance, dayShiftResetHour, nightShiftResetHour, nightShiftStartThreshold } = req.body;
    let settings = await Settings.findOne({ effectiveTo: null });

    if (!settings) {
      settings = new Settings({ effectiveFrom: new Date() });
    }

    if (idleThreshold !== undefined) settings.idleThreshold = idleThreshold;
    if (namazTime !== undefined) settings.namazTime = namazTime;
    if (namazDuration !== undefined) settings.namazDuration = namazDuration;
    if (namazSettings !== undefined) {
      settings.namazSettings = namazSettings;
      settings.markModified('namazSettings');
    }
    if (breakAllowance !== undefined) settings.breakAllowance = breakAllowance;
    if (dayShiftResetHour !== undefined) settings.dayShiftResetHour = dayShiftResetHour;
    if (nightShiftResetHour !== undefined) settings.nightShiftResetHour = nightShiftResetHour;
    if (nightShiftStartThreshold !== undefined) settings.nightShiftStartThreshold = nightShiftStartThreshold;

    await settings.save();
    res.json({ message: "Settings updated successfully", settings });
  } catch (error) {
    console.error("Error updating system settings:", error);
    res.status(500).json({ message: "Server error", error: error.message });
  }
};
