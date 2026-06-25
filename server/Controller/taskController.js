import mongoose from "mongoose";
import Task from "../Model/task.js";
import Employee from "../Model/employee.js";
import Project from "../Model/project.js";
import Department from "../Model/department.js";
import AssignmentRequest from "../Model/AssignmentRequest.js";
import Idle from "../Model/idle.js";
import KanbanItem from "../Model/KanbanItem.js";
import Attendance from "../Model/attendance.js";
import { sendPushToEmployee } from "../Services/pushService.js";

export const updateTaskTime = async (task, employeeId = null, endTime = null) => {
  console.log(`[updateTaskTime] Called for task: ${task._id}, employeeId: ${employeeId}`);
  let now = endTime ? new Date(endTime) : new Date();
  let elapsed = 0;
  let actualSessionStart = null;

  // 1. Handle Top-level session (Legacy/Individual)
  if (task.activeSessionStart) {
    actualSessionStart = new Date(task.activeSessionStart);
    // Truncate based on lastMachinePunch if applicable
    const Attendance = mongoose.model("Attendance");
    const todayStart = new Date(now);
    todayStart.setHours(0, 0, 0, 0);
    const att = await Attendance.findOne({ employee: employeeId || task.employee || task.assignedTo, date: todayStart });
    
    if (att && att.lastMachinePunch && !endTime) {
      const punchTime = new Date(att.lastMachinePunch);
      // If punch is after session start and before 'now', use punch as the effective end
      if (punchTime > actualSessionStart && punchTime < now) {
        console.log(`[updateTaskTime] Truncating session at lastMachinePunch: ${punchTime.toISOString()}`);
        now = punchTime;
      }
    }

    elapsed = (now - actualSessionStart) / 1000;
    if (!isNaN(elapsed) && elapsed > 0) {
      task.totalWorkedSeconds += elapsed;
      task.activeSessionStart = null;
    } else {
      elapsed = 0;
    }
  }

  // 2. Handle Individual Contribution session (Collaborative/Chunk-based)
  if (employeeId && task.contributions && task.contributions.length > 0) {
    const contribution = task.contributions.find(c => c.employee.toString() === employeeId.toString());
    if (contribution && contribution.activeSessionStart) {
      const contribStart = new Date(contribution.activeSessionStart);
      // For collaborative tasks, we prioritize the contributor's start time
      actualSessionStart = contribStart;
      const contribElapsed = (now - contribStart) / 1000;
      if (!isNaN(contribElapsed) && contribElapsed > 0) {
        contribution.timeContributed += contribElapsed;
        contribution.activeSessionStart = null;
        contribution.lastActive = now;

        // If no top-level elapsed was calculated (e.g. only contribution was running)
        if (elapsed === 0) elapsed = contribElapsed;
      }
    }
  }

  if (!isNaN(elapsed) && elapsed > 0) {
    const s = Math.floor(task.totalWorkedSeconds);
    const h = Math.floor(s / 3600);
    const m = Math.floor((s % 3600) / 60);
    const sec = s % 60;
    task.time = `${h}h ${m}m ${sec}s`;

    try {
      const isKanban = task.constructor.modelName === 'KanbanItem';
      const Model = isKanban ? KanbanItem : Task;
      
      await Model.updateOne(
        { _id: task._id },
        {
          $set: {
            totalWorkedSeconds: task.totalWorkedSeconds,
            activeSessionStart: task.activeSessionStart,
            contributions: task.contributions,
            time: task.time
          }
        }
      );
    } catch (err) {
      console.error(`Error updating ${task.constructor.modelName || 'Task'} DB in updateTaskTime:`, err);
    }

    // Update Attendance's productiveDuration (Daily Isolation)
    try {
      let targetIdsRaw = employeeId ? [employeeId] : (task.employee ? [task.employee] : (task.employees || (task.assignedTo ? [task.assignedTo] : [])));
      const targetIds = [...new Set(targetIdsRaw.filter(Boolean).map(id => new mongoose.Types.ObjectId(id.toString())))]; 
      const taskIdObj = new mongoose.Types.ObjectId(task._id.toString());
      
      console.log(`[updateTaskTime] targetIds: ${targetIds.join(', ')}, actualSessionStart: ${actualSessionStart ? actualSessionStart.toISOString() : 'NULL'}, now: ${now.toISOString()}`);

      if (targetIds.length > 0 && actualSessionStart) {
        const sessionStart = actualSessionStart;
        const sessionEnd = now;

        // Iterate through all days the session spanned
        let currentDay = new Date(sessionStart);
        currentDay.setHours(0, 0, 0, 0);

        while (currentDay <= sessionEnd) {
          const dayStart = new Date(currentDay);
          const dayEnd = new Date(currentDay);
          dayEnd.setHours(23, 59, 59, 999);

          const overlapStart = Math.max(sessionStart.getTime(), dayStart.getTime());
          const overlapEnd = Math.min(sessionEnd.getTime(), dayEnd.getTime());
          const overlapElapsed = Math.max(0, (overlapEnd - overlapStart) / 1000);

          if (overlapElapsed > 0) {
            console.log(`[updateTaskTime] Updating Attendance for ${dayStart.toISOString()} - overlap: ${overlapElapsed}s, task: ${task.title}`);
            const updateResult = await Attendance.collection.updateMany(
              {
                employee: { $in: targetIds },
                date: dayStart,
                status: { $ne: "checked-out" }
              },
              [
                {
                  $set: {
                    productiveDuration: { $add: [{ $ifNull: ["$productiveDuration", 0] }, overlapElapsed] },
                    taskProductivity: {
                      $cond: {
                        if: { $in: [taskIdObj, { $ifNull: ["$taskProductivity.taskId", []] }] },
                        then: {
                          $map: {
                            input: { $ifNull: ["$taskProductivity", []] },
                            as: "tp",
                            in: {
                              $cond: {
                                if: { $eq: ["$$tp.taskId", taskIdObj] },
                                then: {
                                  taskId: "$$tp.taskId",
                                  taskType: { $ifNull: ["$$tp.taskType", (task.constructor.modelName === 'KanbanItem' ? 'KanbanItem' : 'Task')] },
                                  duration: { $add: ["$$tp.duration", overlapElapsed] }
                                },
                                else: "$$tp"
                              }
                            }
                          }
                        },
                        else: {
                          $concatArrays: [
                            { $ifNull: ["$taskProductivity", []] },
                            [{ 
                               taskId: taskIdObj, 
                               taskType: (task.constructor.modelName === 'KanbanItem' ? 'KanbanItem' : 'Task'),
                               duration: overlapElapsed 
                            }]
                          ]
                        }
                      }
                    }
                  }
                }
              ]
            );
            console.log(`[updateTaskTime] Attendance.collection.updateMany result: ${JSON.stringify(updateResult)}`);
          }
          currentDay.setDate(currentDay.getDate() + 1);
        }
      } else {
        console.warn(`[updateTaskTime] Skipping Attendance update: targetIds empty or no actualSessionStart`);
      }
    } catch (err) {
      console.error(`Error updating Attendance in updateTaskTime:`, err);
    }
  }
};
export const forceStopAllTaskTimers = async (task) => {
  if (task.activeSessionStart) {
    await updateTaskTime(task, null);
  }
  if (task.contributions) {
    for (const c of task.contributions) {
      if (c.activeSessionStart) {
        await updateTaskTime(task, c.employee);
      }
    }
  }
};

export const stopActiveTask = async (employeeId, reason = "", endTime = null) => {
  try {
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

    const activeTasks = [...activeRegularTasks, ...activeKanbanTasks];

    for (const task of activeTasks) {
      await updateTaskTime(task, employeeId, endTime);
      
      const isKanban = task.constructor.modelName === 'KanbanItem';
      const Model = isKanban ? KanbanItem : Task;

      const updateFields = { activeSessionStart: null };
      
      // If collaborative, also clear individual contribution session
      if (task.contributions) {
        task.contributions.forEach(c => {
          if (c.employee.toString() === employeeId.toString()) {
            c.activeSessionStart = null;
          }
        });
        updateFields.contributions = task.contributions;
      }

      await Model.updateOne({ _id: task._id }, { $set: updateFields });

      if (task.status === "Completed") continue;

      if (reason === "Inactivity") {
        // Drop the task to Pending instead of keeping it In Progress
        const someOneElseWorking = task.contributions.some(c => c.activeSessionStart !== null && c.employee.toString() !== employeeId.toString());
        if (!someOneElseWorking) {
          await Model.updateOne({ _id: task._id }, { $set: { status: "Pending" } });
        }
      } else {
        // Revert to Pending for other forced stops ONLY if nobody else is working on it
        const someOneElseWorking = task.contributions.some(c => c.activeSessionStart !== null && c.employee.toString() !== employeeId.toString());
        if (!someOneElseWorking) {
          await Model.updateOne({ _id: task._id }, { $set: { status: "Pending" } });
        }
      }

      if (task.project && task.milestoneId) {
        await recalculateMilestoneProgress(task.project, task.milestoneId);
      }
    }
    return activeTasks.length;
  } catch (error) {
    console.error(`Error forcing stop on tasks for ${employeeId}:`, error);
    return 0;
  }
};

const recalculateMilestoneProgress = async (projectId, milestoneId) => {
  if (!projectId || !milestoneId) return;

  try {
    const tasks = await Task.find({ project: projectId, milestoneId: milestoneId });

    // Sum weightage of ONLY 100% completed tasks
    const completedTasks = tasks.filter(t => t.status === "Completed");
    const totalCompletedWeightage = completedTasks.reduce((acc, t) => acc + (t.weightage || 0), 0);

    // Sum total assigned weightage across ALL tasks (including pending/in-progress)
    const totalAssignedWeightage = tasks.reduce((acc, t) => acc + (t.weightage || 0), 0);

    const progress = Math.round(totalCompletedWeightage);

    await Project.updateOne(
      { _id: projectId, "milestones._id": milestoneId },
      {
        $set: {
          "milestones.$.progress": progress,
          "milestones.$.totalWeightage": Math.round(totalAssignedWeightage)
        }
      }
    );
  } catch (error) {
    console.error("Error recalculating milestone progress:", error);
  }
};

export const createTask = async (req, res) => {
  try {
    const {
      employeeId,
      employeeIds, // New field for multi-assignment
      title,
      description,
      client, // New field for client linkage
      time,
      date,
      projectId,
      milestoneId,
      weightage,
      assignedBy,
      checklist, // New field for checklist bullets
      isPool,
      poolType,
      isTemplate,
      department,
      isResetable,
      subscriptionTasks
    } = req.body;

    if (projectId && !milestoneId) {
      console.warn("[createTask] 400: Project task missing milestoneId");
      return res.status(400).json({ message: "Tasks within a project must be linked to a specific milestone." });
    }

    // Department-based validation
    if (projectId && milestoneId) {
      const project = await Project.findById(projectId);
      if (!project) return res.status(404).json({ message: "Project not found" });

      const milestone = project.milestones.id(milestoneId);
      if (!milestone) return res.status(404).json({ message: "Milestone not found" });

      const deptId = milestone.departmentId;

      // Find project-specific department config
      // Note: project.departments is array of { department: ObjectId, teamLead: ObjectId }
      const projectDeptConfig = project.departments.find(
        (d) => (d.department?._id || d.department)?.toString() === deptId?.toString()
      );

      // Check permissions
      // Allow: Admin (role or designation), Team Lead (designation), or Specific Task/Project permissions
      const actingUserId = assignedBy?.toString();
      const actingUser = await Employee.findById(assignedBy);

      let hasAuthority = false;
      if (actingUser) {
        const role = actingUser.role || "";
        const designation = (actingUser.designation || "").toLowerCase();
        const permissions = actingUser.permissions || [];

        const isAdmin = role === "admin" || designation.includes("admin");
        const isTeamLead = designation.includes("team lead");
        const hasSpecificPermission = permissions.some(p =>
          ["manage_tasks", "assign_tasks", "manage_projects", "view_admin_dashboard", "manage_clients"].includes(p)
        );

        hasAuthority = isAdmin || isTeamLead || hasSpecificPermission;
      }

      // Contextual lead checks
      const isProjectTeamLead = project.teamLead?.toString() === actingUserId;
      const isProjectDeptLead = projectDeptConfig?.teamLead?.toString() === actingUserId;

      if (!hasAuthority && !isProjectTeamLead && !isProjectDeptLead) {
        return res.status(403).json({
          message: "Permission Denied: You do not have authority (Admin/Lead/Specific Permission) to assign tasks here.",
          details: {
            user: actingUser?.fullName || "Unknown",
            hasAuthority,
            isProjectTeamLead,
            isProjectDeptLead
          }
        });
      }

      // Validate assignees belong to the department
      const targetIds = employeeIds && employeeIds.length > 0 ? employeeIds : [employeeId];
      const employees = await Employee.find({ _id: { $in: targetIds } });

      for (const emp of employees) {
        // Only validate if BOTH the milestone AND the employee have a department assigned
        if (deptId && emp.department && emp.department.toString() !== deptId.toString()) {
          console.warn(`[createTask] 400: Employee ${emp.fullName} department mismatch. Expected ${deptId}, got ${emp.department}`);
          return res.status(400).json({
            message: `Employee ${emp.fullName} does not belong to the milestone's department.`
          });
        }
      }
    }

    // Determine target employees: Prioritize employeeIds array, fallback to single employeeId
    let ids = [];
    if (Array.isArray(employeeIds) && employeeIds.length > 0) {
      ids = [...new Set(employeeIds)]; // Ensure unique IDs
    } else if (employeeId) {
      ids = [employeeId];
    }

    if (!title) {
      console.warn("[createTask] 400: Missing title");
      return res
        .status(400)
        .json({ message: "Task title is required." });
    }

    if (!isTemplate && ids.length === 0) {
      console.warn("[createTask] 400: No employees assigned");
      return res
        .status(400)
        .json({ message: "At least one employee is required for direct assignments." });
    }

    // Create ONE collaborative task with multiple employees
    const task = new Task({
      employees: ids, // Array of all assigned employees
      employee: ids[0], // Keep for backward compatibility
      project: projectId || undefined,
      milestoneId: milestoneId || undefined,
      client: client || undefined,
      weightage: weightage || 0,
      assignedBy: assignedBy,
      title,
      description,
      time: time || "0h 0m 0s",
      date: date || undefined,
      // Initialize contributions for each employee
      contributions: ids.map(empId => ({
        employee: empId,
        progressUpdates: [],
        timeContributed: 0,
        lastActive: new Date()
      })),
      checklist: checklist || [],
      isPool: isPool || false,
      poolType: poolType || "collaborative",
      isTemplate: isTemplate || false,
      department: department || undefined,
      isResetable: isResetable || false,
      subscriptionTasks: subscriptionTasks || [],
    });

    await task.save();

    // Fetch project context for targeted notification
    let teamLeadId = null;
    let pName = "";
    if (task.project) {
      const project = await Project.findById(task.project);
      teamLeadId = project?.teamLead?.toString();
      pName = project?.name;
    }

    // Real-time update for each assigned employee
    const io = req.app.get("io");
    if (io) {
      ids.forEach(uid => {
        io.emit("task_update", {
          employeeId: uid.toString(),
          teamLeadId: teamLeadId,
          projectName: pName
        });
        io.emit("new_task", {
          employeeId: uid.toString(),
          teamLeadId: teamLeadId,
          projectName: pName,
          task
        });

        // Send Push Notification
        sendPushToEmployee(
          uid.toString(),
          "New Directive Assigned",
          `You have a new task: ${task.title}${pName ? ` for project ${pName}` : ''}`,
          { taskId: task._id.toString(), type: "task_assigned" }
        );
      });
    }

    // Single recalculation if milestone/project bound
    if (projectId && milestoneId) {
      await recalculateMilestoneProgress(projectId, milestoneId);
    }

    res.status(201).json({
      message: ids.length > 1
        ? `Collaborative task assigned to ${ids.length} team members`
        : "Task assigned successfully",
      task
    });
  } catch (error) {
    res.status(500).json({ message: "Server error", error: error.message });
  }
};

export const createManualTask = async (req, res) => {
  try {
    const {
      employeeId,
      title,
      description,
      projectId,
      milestoneId,
      weightage,
      totalWorkedSeconds,
      date,
      assignedBy,
      assignDate
    } = req.body;

    if (!employeeId || !title || !totalWorkedSeconds || !date) {
      return res.status(400).json({ message: "Employee, title, duration, and date are required." });
    }

    const h = Math.floor(totalWorkedSeconds / 3600);
    const m = Math.floor((totalWorkedSeconds % 3600) / 60);
    const s = Math.floor(totalWorkedSeconds % 60);
    const timeStr = `${h}h ${m}m ${s}s`;

    const task = new Task({
      employees: Array.isArray(employeeId) ? employeeId : [employeeId],
      employee: Array.isArray(employeeId) ? employeeId[0] : employeeId, // fallback
      project: projectId || undefined,
      client: req.body.client || undefined,
      milestoneId: milestoneId || undefined,
      weightage: weightage || 0,
      assignedBy: assignedBy,
      title,
      description,
      status: "Completed",
      poolType: "individual",
      progress: 100,
      totalWorkedSeconds: totalWorkedSeconds,
      time: timeStr,
      date: new Date(date),
      createdAt: assignDate ? new Date(assignDate) : new Date(), // Set custom creation date
      checklist: req.body.checklist || [],
      createdBy: {
        userId: assignedBy,
        userName: req.body.assignedByName || "Admin",
        timestamp: assignDate ? new Date(assignDate) : new Date()
      },
      assignedByInfo: {
        userId: assignedBy,
        userName: req.body.assignedByName || "Admin",
        timestamp: assignDate ? new Date(assignDate) : new Date()
      }
    });

    await task.save();

    if (projectId && milestoneId) {
      await recalculateMilestoneProgress(projectId, milestoneId);
    }

    // Fetch project context for targeted notification
    let teamLeadId = null;
    let pName = "";
    if (projectId) {
      const project = await Project.findById(projectId);
      teamLeadId = project?.teamLead?.toString();
      pName = project?.name;
    }

    const io = req.app.get("io");
    if (io) {
      const employeeIds = Array.isArray(employeeId) ? employeeId : [employeeId];
      employeeIds.forEach(id => {
        io.emit("task_update", {
          employeeId: id.toString(),
          teamLeadId,
          projectName: pName
        });
        io.emit("new_task", {
          employeeId: id.toString(),
          teamLeadId,
          projectName: pName,
          task
        });
      });

      io.emit("notification_update", {
        type: "task",
        taskId: task._id,
        employeeId: Array.isArray(employeeId) ? employeeId[0].toString() : employeeId.toString(),
        teamLeadId: teamLeadId,
        title: task.title,
        projectName: pName,
        status: task.status
      });
    }

    res.status(201).json({ message: "Manual task recorded successfully", task });
  } catch (error) {
    res.status(500).json({ message: "Server error", error: error.message });
  }
};

export const createBulkTasks = async (req, res) => {
  try {
    const {
      employeeIds,
      assignments, // Array of { client, title }
      description,
      dueDate,
      weightage,
      assignedBy,
      assignedByName,
    } = req.body;

    if (!employeeIds || employeeIds.length === 0) {
      return res.status(400).json({ message: "At least one employee is required." });
    }
    if (!assignments || assignments.length === 0) {
      return res.status(400).json({ message: "At least one client assignment is required." });
    }

    const createdTasks = [];
    const io = req.app.get("io");

    for (const empId of employeeIds) {
      for (const assign of assignments) {
        const newTask = new Task({
          employees: [empId],
          employee: empId,
          client: assign.client,
          title: assign.title,
          description: description || "",
          date: dueDate || undefined,
          weightage: weightage || 0,
          assignedBy: assignedBy,
          isPool: false,
          poolType: "individual",
          progress: 0,
          checklist: [],
          contributions: [{
            employee: empId,
            progressUpdates: [],
            timeContributed: 0,
            lastActive: new Date()
          }],
          createdBy: {
            userId: assignedBy,
            userName: assignedByName || "Admin",
            timestamp: new Date()
          },
          assignedByInfo: {
            userId: assignedBy,
            userName: assignedByName || "Admin",
            timestamp: new Date()
          }
        });

        await newTask.save();
        createdTasks.push(newTask);

        if (io) {
          io.emit("task_update", { employeeId: empId.toString() });
          io.emit("new_task", {
            employeeId: empId.toString(),
            task: newTask
          });
        }
      }
    }

    res.status(201).json({
      message: `${createdTasks.length} tasks created successfully across ${employeeIds.length} employees.`,
      tasks: createdTasks
    });
  } catch (error) {
    console.error("Error creating bulk tasks:", error);
    res.status(500).json({ message: "Server error", error: error.message });
  }
};

const resetTaskTemplate = (task) => {
  if (!task.isPool || !task.isTemplate || !task.isResetable) return;

  // 1. Archive current chunks to history before wiping (Collaborative specific)
  if (task.poolType === "collaborative") {
    if (!task.chunkHistory) task.chunkHistory = [];
    const currentIter = task.currentIteration || 1;

    if (task.checklist && task.checklist.length > 0) {
      task.checklist.forEach(chunk => {
        if (chunk.completed || chunk.assignedTo) {
          task.chunkHistory.push({
            chunkText: chunk.text,
            assignedTo: chunk.assignedTo,
            assignedAt: chunk.assignedAt,
            completedBy: chunk.completedBy,
            completedAt: chunk.completedAt,
            iteration: currentIter
          });
        }
      });
    }
    task.currentIteration = currentIter + 1;
  }

  // 2. Global Reset fields
  task.status = "Pending";
  task.progress = 0;
  task.employees = [];
  task.employee = undefined; // Force clear singular assignment
  task.contributions = [];
  task.activeSessionStart = null;
  task.totalWorkedSeconds = 0;
  task.time = "0h 0m 0s";
  task.feedback = ""; // Clear feedback for new iteration

  // 3. Reset Checklist
  if (task.checklist && task.checklist.length > 0) {
    task.checklist.forEach(chunk => {
      chunk.assignedTo = undefined;
      chunk.assignedAt = undefined;
      chunk.completed = false;
      chunk.completedBy = undefined;
      chunk.completedAt = undefined;
    });
    task.markModified('checklist');
  }

  console.log(`[TaskPool] Template Reset applied to "${task.title}".`);
};


export const getEmployeeTasks = async (req, res) => {
  try {
    const { employeeId } = req.params;

    const [regularTasks, kanbanTasks] = await Promise.all([
      Task.find({
        status: { $ne: "Waiting Approval" },
        $or: [
          { isTemplate: { $ne: true }, employees: employeeId },
          { isTemplate: { $ne: true }, employee: employeeId },
          { isTemplate: true, isPool: true, poolType: 'collaborative', employees: employeeId }
        ]
      })
        .populate("employees", "fullName designation")
        .populate("client", "name companyName")
        .populate("assignedBy", "fullName")
        .populate("submittedBy", "fullName")
        .populate("checklist.assignedTo", "fullName")
        .populate("checklist.completedBy", "fullName")
        .sort({ createdAt: -1 }),

      KanbanItem.find({
        assignedTo: employeeId,
        status: { $in: ["Assigned to", "Review"] }
      })
        .populate("client", "name companyName")
        .populate("createdBy", "fullName")
        .sort({ updatedAt: -1 })
    ]);

    // Map Kanban tasks to match regular Task structure for the dashboard
    const mappedKanban = kanbanTasks.map(k => {
      const obj = k.toObject();
      
      let mappedStatus = k.status;
      if (k.status === "Assigned to") {
          const isRunning = k.activeSessionStart || (k.contributions && k.contributions.some(c => c.activeSessionStart));
          mappedStatus = isRunning ? "In Progress" : "Pending";
      } else if (k.status === "Review") {
          mappedStatus = "Under Review";
      }

      return {
        ...obj,
        date: k.deadline, // Map deadline to date
        // Map bulletPoints to checklist
        checklist: k.bulletPoints.map(bp => ({
          _id: bp._id,
          text: bp.text,
          completed: bp.isCompleted
        })),
        isKanban: true, // Flag to identify this as a Kanban item
        status: mappedStatus
      };
    });

    const combinedTasks = [...regularTasks, ...mappedKanban]
      .map(t => {
        const taskObj = (t.toObject ? t.toObject() : t);
        
        // Personal Deadline Override for Collaborative Tasks
        if (taskObj.poolType === 'collaborative' && taskObj.contributions) {
          const myContribution = taskObj.contributions.find(c => c.employee?.toString() === employeeId.toString());
          if (myContribution && myContribution.deadline) {
            taskObj.date = myContribution.deadline;
          }
        }
        return taskObj;
      })
      .sort((a, b) => new Date(b.updatedAt || b.createdAt) - new Date(a.updatedAt || a.createdAt));

    res.json(combinedTasks);
  } catch (error) {
    console.error("Error in getEmployeeTasks:", error);
    res.status(500).json({ message: "Server error" });
  }
};

export const getTaskById = async (req, res) => {
  try {
    const task = await Task.findById(req.params.taskId)
      .populate("client", "name companyName")
      .populate("assignedBy", "fullName")
      .populate("comments.sender", "fullName");
    if (!task) return res.status(404).json({ message: "Task not found" });
    res.json(task);
  } catch (error) {
    res.status(500).json({ message: "Server error", error: error.message });
  }
};

export const updateTask = async (req, res) => {
  try {
    const { status, progress, feedback, employeeId, checklist } = req.body;
    let task = await Task.findById(req.params.taskId);
    let isKanban = false;

    if (!task) {
      task = await KanbanItem.findById(req.params.taskId);
      isKanban = true;
    }

    if (!task) return res.status(404).json({ message: "Task not found" });

    const Model = isKanban ? KanbanItem : Task;

    // Only update time (stop session) if status was explicitly changed
    if (status !== undefined) {
      if (["Completed", "Under Review", "Review", "Late Submission"].includes(status)) {
        await forceStopAllTaskTimers(task);
      } else {
        await updateTaskTime(task, employeeId);
      }
    }

    if (status !== undefined) task.status = status;

    // Record submission timestamp when employee submits task
    if (["Under Review", "Late Submission", "Review"].includes(status)) {
      task.submittedAt = new Date();
      if (employeeId) task.submittedBy = employeeId;
    }
    if (feedback !== undefined) task.feedback = feedback;
    if (req.body.submissionLink !== undefined)
      task.submissionLink = req.body.submissionLink;
    if (req.body.submissionComment !== undefined)
      task.submissionComment = req.body.submissionComment;

    // Auto-log submission comment (for PATCH/submission from Task.jsx)
    if (status === "Under Review" && (req.body.submissionComment || req.body.submissionLink)) {
      // Avoid duplicate comments if we already have one from stopTask (which uses POST)
      // But this is PATCH, so it's likely distinct.
      // Use task.employee as sender (assuming only assignee submits)
      // If it's collaborative, we might need specific ID, but for now task.employee is safe fallback or primary.
      // If employeeId is passed in body, use it.
      const senderId = employeeId || task.employee;

      const lastComment = task.comments[task.comments.length - 1];
      const isExactlySame = lastComment &&
        lastComment.sender?.toString() === senderId.toString() &&
        lastComment.text.includes("Task Submitted") &&
        lastComment.text.includes(req.body.submissionComment || 'N/A') &&
        lastComment.text.includes(req.body.submissionLink || 'N/A');

      if (!isExactlySame) {
        const newComment = {
          sender: senderId,
          text: `Task Submitted.\nLink: ${req.body.submissionLink || task.submissionLink || 'N/A'}\nNote: ${req.body.submissionComment || 'N/A'}`,
          createdAt: new Date() // Ensure createdAt is present if schema doesn't auto-add it immediately on push? Schema usually handles it.
        };
        task.comments.push(newComment);
        task.unreadAdmin = true;

        // Emit socket event for new comment immediately
        const io = req.app.get("io");
        if (io) {
          const addedComment = task.comments[task.comments.length - 1];

          io.emit("task_comment", {
            taskId: task._id,
            comment: addedComment
          });
          console.log(`[Socket] Emitted task_comment for task ${task._id}`);
        }
      }
    }

    // --- Admin Approval Auto-Reset Logic for Collaborative Pools ---
    if (status === "Completed" && !isKanban && task.isPool && task.isTemplate && task.isResetable) {
      resetTaskTemplate(task);
    }

    // Track progress updates for collaborative tasks
    if (progress !== undefined) {
      const oldProgress = task.progress;
      task.progress = progress;

      // Track contribution if employeeId is provided
      if (employeeId && task.contributions) {
        const contribution = task.contributions.find(
          c => c.employee.toString() === employeeId
        );
        if (contribution) {
          contribution.progressUpdates.push({
            oldProgress,
            newProgress: progress,
            timestamp: new Date()
          });
          contribution.lastActive = new Date();
        }
      }
    }

    if (checklist !== undefined) {
      if (isKanban) {
        task.bulletPoints = checklist.map(b => ({
          _id: b._id,
          text: b.text,
          isCompleted: b.completed
        }));
      } else {
        task.checklist = checklist;

        // Propagate checklist updates to claimed "individual" pool copies
        if (task.isPool && task.isTemplate && task.poolType === "individual") {
          const clones = await Task.find({
            title: task.title,
            isPool: true,
            isTemplate: false,
            status: { $nin: ["Completed", "Under Review", "Revision Required", "Late Submission"] }
          });

          for (const clone of clones) {
            const newChecklist = [];
            for (const templateItem of checklist) {
              const existingItem = clone.checklist.find(c => 
                c.text === templateItem.text || 
                (c._id && templateItem._id && c._id.toString() === templateItem._id.toString())
              );
              
              if (existingItem) {
                // Keep completion status but sync the text
                existingItem.text = templateItem.text;
                newChecklist.push(existingItem);
              } else {
                newChecklist.push({ text: templateItem.text, completed: false });
              }
            }
            clone.checklist = newChecklist;
            await clone.save();
            const io = req.app.get("io");
            if (io && clone.employee) {
              io.emit("task_update", { employeeId: clone.employee.toString(), taskId: clone._id });
            }
          }
        }
      }
    }

    await task.save();

    if (!isKanban && task.project && task.milestoneId) {
      await recalculateMilestoneProgress(task.project, task.milestoneId);
    }

    const io = req.app.get("io");
    if (io) {
      // Notify all relevant assignees
      const employeeIdsToNotify = new Set();
      if (task.employee) employeeIdsToNotify.add(task.employee.toString());
      if (Array.isArray(task.employees)) {
        task.employees.forEach(id => employeeIdsToNotify.add(id.toString()));
      }

      employeeIdsToNotify.forEach(empId => {
        console.log(`[Socket] Emitting task_update for employee (updateTask): ${empId}`);
        io.emit("task_update", { employeeId: empId });
      });

      if (task.status === "Under Review" || task.status === "Late Submission" || task.status === "Revision Required") {
        // Fetch project to get teamLeadId
        let teamLeadId = null;
        let projectName = "";
        if (task.project) {
          const project = await Project.findById(task.project);
          teamLeadId = project?.teamLead?.toString();
          projectName = project?.name;
        }

        io.emit("notification_update", {
          type: "task",
          taskId: task._id,
          employeeId: task.employee ? task.employee.toString() : null,
          teamLeadId: teamLeadId,
          title: task.title,
          projectName: projectName,
          status: task.status
        });
      }
    }
    res.json(task);
  } catch (error) {
    res.status(500).json({ message: "Server error" });
  }
};

export const startTask = async (req, res) => {
  try {
    const { taskId } = req.params;
    const { employeeId } = req.body; // Expect employeeId for collaborative tasks

    let task = await Task.findById(taskId);
    let isKanban = false;

    if (!task) {
      task = await KanbanItem.findById(taskId);
      isKanban = true;
    }

    if (!task) return res.status(404).json({ message: "Task not found" });

    if (task.status === "Waiting Approval") {
      return res.status(403).json({ message: "Cannot start a task that is waiting for approval" });
    }

    const now = new Date();

    // Always track who is starting/resuming for collaborative logic
    if (employeeId) {
      // Stop any other running tasks for this employee
      await stopActiveTask(employeeId, "Task Started elsewhere");

      if (!task.contributions) task.contributions = [];
      let contribution = task.contributions.find(c => c.employee.toString() === employeeId.toString());
      if (contribution) {
        contribution.activeSessionStart = now;
        contribution.lastActive = now;
      } else {
        task.contributions.push({
          employee: employeeId,
          activeSessionStart: now,
          lastActive: now,
          timeContributed: 0
        });
      }
    }

    // Set top-level session ONLY if not collaborative (standard/individual)
    if (task.poolType !== 'collaborative' || !task.isPool) {
      task.activeSessionStart = now;
    }

    const Model = isKanban ? KanbanItem : Task;
    await Model.updateOne(
      { _id: task._id },
      {
        $set: {
          status: isKanban ? task.status : "In Progress",
          contributions: task.contributions,
          activeSessionStart: task.activeSessionStart
        }
      }
    );

    // Auto-resolve any pending AssignmentRequests for this employee
    const employeeIds = task.employees?.length > 0
      ? task.employees
      : [task.employee].filter(Boolean);

    for (const empId of employeeIds) {
      if (!empId) continue;

      const now = new Date();
      await AssignmentRequest.updateMany(
        { employee: empId, status: "pending" },
        { status: "resolved", resolvedAt: now }
      );

      // Also stop ANY running idle sessions for this employee (including Awaiting Assignment and Dose Off)
      const runningIdles = await Idle.find({
        employee: empId,
        status: "running"
      });

      for (const runningIdle of runningIdles) {
        runningIdle.endTime = now;
        runningIdle.duration = Math.floor((now - runningIdle.startTime) / 1000);
        runningIdle.status = "stopped";
        runningIdle.reason = runningIdle.reason || "System: Task Started";
        await runningIdle.save();
      }

      // Update attendance to reflect resumed working status
      const Attendance = mongoose.model("Attendance");
      const attDate = new Date();
      attDate.setHours(0, 0, 0, 0);
      const attendance = await Attendance.findOne({ employee: empId, date: attDate });

      if (attendance && !["working", "namaz", "WFH", "checked-out"].includes(attendance.status)) {
        const elapsed = Math.max(0, (now - (attendance.lastStatusChange || attendance.firstCheckIn).getTime()) / 1000);
        
        if (attendance.status === "break") {
          const SettingsModel = mongoose.model("Settings");
          const breakAllowance = (await SettingsModel.findOne({ effectiveTo: null }))?.breakAllowance || 3600;
          const remaining = breakAllowance - (attendance.breakDuration || 0);
          const addedBreak = Math.max(0, Math.min(elapsed, remaining));
          const addedIdle = Math.max(0, elapsed - addedBreak);
          attendance.breakDuration = (attendance.breakDuration || 0) + addedBreak;
          attendance.idleDuration = (attendance.idleDuration || 0) + addedIdle;
        } else if (attendance.status === "idle") {
          attendance.idleDuration = (attendance.idleDuration || 0) + elapsed;
          // Check if any of the running idles we just closed were 'isAwaitingAssignment'
          if (runningIdles.some(ri => ri.isAwaitingAssignment)) {
            attendance.awaitingAssignmentDuration = (attendance.awaitingAssignmentDuration || 0) + elapsed;
          }
        }
        
        attendance.status = "working";
        attendance.lastStatusChange = now;
        await attendance.save();

        // Emit attendance update so DashTimer syncs immediately
        const io = req.app.get("io");
        if (io) {
          io.emit("attendance_update", {
            employeeId: empId.toString(),
            status: "working",
            type: "resume",
            serverTime: now,
            statusChangedAt: now,
          });
        }
      }
    }

    const io = req.app.get("io");
    if (io) {
      const targetIds = employeeId
        ? [employeeId]
        : (task.employees?.length > 0 ? task.employees : [task.employee].filter(Boolean));

      targetIds.forEach(empId => {
        if (!empId) return;
        console.log(`[Socket] Emitting task_update for employee (startTask): ${empId}`);
        io.emit("task_update", { employeeId: empId.toString(), taskId: task._id });
      });
    }

    res.json({ message: "Task started", task });
  } catch (error) {
    console.error("Error in startTask:", error);
    res.status(500).json({ message: "Server error" });
  }
};

const calculateOverdueTime = (task) => {
  if (!task.date) return "";
  const now = new Date();
  const deadline = new Date(task.date);
  if (now > deadline) {
    const diff = now - deadline;
    const hours = Math.floor(diff / (1000 * 60 * 60));
    const days = Math.floor(hours / 24);
    return days > 0 ? `${days}d ${hours % 24}h` : `${hours}h`;
  }
  return "";
};

export const stopTask = async (req, res) => {
  try {
    const { action, submissionLink, employeeId } = req.body;
    const { taskId } = req.params;

    let task = await Task.findById(taskId);
    let isKanban = false;

    if (!task) {
      task = await KanbanItem.findById(taskId);
      isKanban = true;
    }

    if (!task) return res.status(404).json({ message: "Task not found" });

    await updateTaskTime(task, employeeId);
    
    // Refresh task object after updateTaskTime might have modified it on disk
    const Model = isKanban ? KanbanItem : Task;
    task = await Model.findById(taskId);

    if (action === "Complete") {
      task.progress = 100;
      if (submissionLink) task.submissionLink = submissionLink;
      if (req.body.submissionComment) task.submissionComment = req.body.submissionComment;

      let taskIsFinalSubmission = true;

      // Subscription progression logic: check if this is a spawned subscription stage
      if (!isKanban && task.subscriptionMaster && task.subscriptionStageIndex !== undefined) {
        try {
          const masterTemplate = await Task.findById(task.subscriptionMaster);
          if (masterTemplate && masterTemplate.subscriptionTasks && masterTemplate.subscriptionTasks.length > task.subscriptionStageIndex + 1) {
            const nextStageIndex = task.subscriptionStageIndex + 1;
            taskIsFinalSubmission = false;
            task.status = "Completed";
            
            // Check if next stage has already been spawned for this user
            const existingNextStage = await Task.findOne({
              subscriptionMaster: task.subscriptionMaster,
              subscriptionStageIndex: nextStageIndex,
              employee: employeeId
            });

            if (!existingNextStage) {
              const nextStageMeta = masterTemplate.subscriptionTasks[nextStageIndex];
              
              if (nextStageMeta) {
                const days = nextStageMeta.daysToComplete || 1;
                const nextDeadline = new Date(Date.now() + days * 24 * 60 * 60 * 1000);

                const nextTask = new Task({
                  employees: [employeeId],
                  employee: employeeId,
                  project: masterTemplate.project,
                  milestoneId: masterTemplate.milestoneId,
                  client: masterTemplate.client,
                  weightage: nextStageMeta.weightage || masterTemplate.weightage,
                  assignedBy: masterTemplate.assignedBy,
                  title: `[Roadmap Stage] ${nextStageMeta.title}`,
                  description: nextStageMeta.description,
                  time: "0h 0m 0s",
                  date: nextDeadline,
                  department: masterTemplate.department,
                  isResetable: false,
                  checklist: (nextStageMeta.checklist || []).map(item => ({ 
                    text: item.text, 
                    days: item.days, 
                    completed: false 
                  })), 
                  isPool: false,
                  poolType: 'individual',
                  isTemplate: false,
                  subscriptionMaster: masterTemplate._id,
                  subscriptionStageIndex: nextStageIndex,
                  contributions: [{
                    employee: employeeId,
                    progressUpdates: [],
                    timeContributed: 0,
                    lastActive: new Date(),
                    deadline: nextDeadline
                  }]
                });

                await nextTask.save();

              // Socket and Push Notification for advanced stage
              const ioLocal = req.app.get("io");
              if (ioLocal) {
                ioLocal.emit("task_update", { employeeId: employeeId.toString(), taskId: nextTask._id });
                sendPushToEmployee(
                  employeeId,
                  "Next Stage Assigned",
                  `You have progressed to: ${nextTask.title}`,
                  { taskId: nextTask._id.toString(), type: "pool_task_assigned" }
                );
              }
            }
          }
        }
        } catch (err) {
          console.error("Error advancing subscription stage:", err);
        }
      }

      // Final stage (or non-subscription): go to Under Review for admin
      if (taskIsFinalSubmission) {
        if (employeeId && (submissionLink || req.body.submissionComment)) {
          if (!task.comments) task.comments = [];
          task.comments.push({
            sender: employeeId,
            text: `Task Submitted.\nLink: ${submissionLink || 'N/A'}\nNote: ${req.body.submissionComment || 'N/A'}`
          });
          task.unreadAdmin = true;
        }

        const now = new Date();
        const dueDate = (isKanban ? task.deadline : task.date) ? new Date(isKanban ? task.deadline : task.date) : null;
        const isLate = dueDate && now > dueDate;

        if (isLate) {
          if (isKanban) {
            task.status = "Review";
          } else {
            task.overdueTime = calculateOverdueTime(task);
            if (task.status === "Revision Required" && task.wasOriginallyLate) {
              task.status = "Late Submission";
            } else {
              task.wasOriginallyLate = true;
              task.status = "Under Review";
            }
          }
        } else {
          task.status = isKanban ? "Review" : "Under Review";
        }

        // Record submission timestamp
        task.submittedAt = new Date();
        if (employeeId) task.submittedBy = employeeId;

        // Notify Lead via Push
        if (employeeId) {
          const Project = mongoose.model("Project");
          const Employee = mongoose.model("Employee");
          const emp = await Employee.findById(employeeId);
          let teamLeadId = null;
          let projectName = isKanban ? "Kanban Board" : "";
          if (!isKanban && task.project) {
            const project = await Project.findById(task.project);
            teamLeadId = project?.teamLead?.toString();
            projectName = project?.name;
          }
          if (teamLeadId) {
            sendPushToEmployee(
              teamLeadId,
              "Task Submitted",
              `${emp?.fullName || 'An employee'} submitted a task for review: ${task.title}${projectName ? ` [${projectName}]` : ""}`,
              { taskId: task._id.toString(), type: "task_submitted" }
            );
          }
        }
      }
    } else if (action === "Pause" || action === "Drop") {
      task.status = isKanban ? "Assigned to" : (action === "Pause" ? "In Progress" : "Pending");
      task.activeSessionStart = null;
      if (employeeId && task.contributions) {
        const myC = task.contributions.find(c => c.employee.toString() === employeeId.toString());
        if (myC) myC.activeSessionStart = null;
      }
    }

    await task.save();

    if (!isKanban && task.project && task.milestoneId) {
      await recalculateMilestoneProgress(task.project, task.milestoneId);
    }

    const io = req.app.get("io");
    if (io) {
      const employeeIdsToNotify = new Set();
      if (isKanban) {
        if (task.assignedTo) employeeIdsToNotify.add(task.assignedTo.toString());
      } else {
        if (task.employee) employeeIdsToNotify.add(task.employee.toString());
        if (Array.isArray(task.employees)) {
          task.employees.forEach(id => employeeIdsToNotify.add(id.toString()));
        }
      }

      employeeIdsToNotify.forEach(empId => {
        io.emit("task_update", { employeeId: empId, taskId: task._id });
      });

      if (task.status === "Review" || task.status === "Under Review" || task.status === "Late Submission") {
        let teamLeadId = null;
        let projectName = isKanban ? "Kanban Board" : "";
        
        if (!isKanban && task.project) {
          const Project = mongoose.model("Project");
          const project = await Project.findById(task.project);
          teamLeadId = project?.teamLead?.toString();
          projectName = project?.name;
        }

        io.emit("notification_update", {
          type: "task",
          taskId: task._id,
          employeeId: employeeId,
          teamLeadId: teamLeadId,
          title: task.title,
          projectName: projectName,
          status: task.status
        });
      }
    }

    res.json({
      message: `Task ${action === "Complete" ? "sent for review" : "stopped"}`,
      task,
    });
  } catch (error) {
    console.error("Error in stopTask:", error);
    res.status(500).json({ message: "Server error" });
  }
};

export const reviewTask = async (req, res) => {
  try {
    const { action, feedback, progress, userId } = req.body; // userId is Admin ID
    let task = await Task.findById(req.params.taskId);
    let isKanban = false;

    if (!task) {
      task = await KanbanItem.findById(req.params.taskId);
      isKanban = true;
    }

    if (!task) return res.status(404).json({ message: "Task not found" });

    const Model = isKanban ? KanbanItem : Task;

    updateTaskTime(task);

    if (action === "approve") {
      task.status = isKanban ? "Complete" : "Completed";
      task.progress = 100;
      task.feedback = feedback || "Task approved";
      
      if (userId && req.body.userName) {
        task.lastModifiedBy = {
          userId,
          userName: req.body.userName,
          timestamp: new Date()
        };
      }

      // Reset logic for pool tasks
      if (task.isPool && task.isTemplate && task.isResetable) {
        const contributors = task.employees && task.employees.length > 0 ? task.employees : [task.employee];
        await Promise.all(contributors.map(async (empId) => {
          if (!empId) return;
          const historyTask = new Task({
            employee: empId,
            employees: [empId],
            project: task.project,
            milestoneId: task.milestoneId,
            client: task.client,
            weightage: task.weightage,
            assignedBy: task.assignedBy,
            title: `[Completed Pool] ${task.title}`,
            description: task.description,
            status: "Completed",
            progress: 100,
            time: task.time,
            date: task.date,
            checklist: task.checklist.map(item => ({ ...item, completed: true })),
            isPool: true,
            isTemplate: false,
            department: task.department
          });
          await historyTask.save();
        }));
        resetTaskTemplate(task);
      }
    } else if (action === "reject" || action === "reassign") {
      task.status = isKanban ? "Assigned to" : "Revision Required";
      if (progress !== undefined) {
        task.progress = progress;
      }
      task.feedback = feedback || (action === "reassign" ? "Task reassigned for corrections" : "Changes requested");

      // Increment revision count
      task.revisionCount = (task.revisionCount || 0) + 1;

      // Auto-log comment
      if (userId && feedback) {
        const commentPrefix = action === "reassign" ? "Task Reassigned" : "Task Rejected";
        task.comments.push({
          sender: userId,
          text: `${commentPrefix} (Revision #${task.revisionCount}).\nReason/Feedback: ${feedback}`
        });
        task.unreadEmployee = true;
      }
    }

    await task.save();

    if (!isKanban && task.project && task.milestoneId) {
      await recalculateMilestoneProgress(task.project, task.milestoneId);
    }

    const io = req.app.get("io");
    if (io) {
      // Fetch project context for targeted notification
      let teamLeadId = null;
      let pName = "";
      if (task.project) {
        const project = await Project.findById(task.project);
        teamLeadId = project?.teamLead?.toString();
        pName = project?.name;
      }

      // Notify all relevant assignees
      const employeeIdsToNotify = new Set();
      if (task.employee) employeeIdsToNotify.add(task.employee.toString());
      if (Array.isArray(task.employees)) {
        task.employees.forEach(id => employeeIdsToNotify.add(id.toString()));
      }

      employeeIdsToNotify.forEach(empId => {
        console.log(`[Socket] Emitting task_update for employee (reviewTask): ${empId}`);
        io.emit("task_update", {
          employeeId: empId,
          teamLeadId: teamLeadId,
          projectName: pName
        });

        // Notify Employee via Push
        const verb = action === "approve" ? "Approved" : "Revision Required";
        const emoji = action === "approve" ? "✅" : "⚠️";
        sendPushToEmployee(
          empId,
          `Task ${verb}`,
          `Your task "${task.title}" has been ${action === "approve" ? "approved" : "sent back for revision"}${pName ? ` in project [${pName}]` : ""}. ${emoji}`,
          { taskId: task._id.toString(), type: `task_${action}` }
        );
      });

      if (task.status === "Revision Required") {
        io.emit("notification_update", {
          type: "task",
          taskId: task._id,
          employeeId: task.employee ? task.employee.toString() : null,
          teamLeadId: teamLeadId,
          projectName: pName,
          title: task.title,
          status: task.status
        });
      }
    }

    res.json({ message: `Task ${action}d successfully`, task });
  } catch (error) {
    res.status(500).json({ message: "Server error" });
  }
};

export const addTaskComment = async (req, res) => {
  try {
    const { senderId, text } = req.body;
    const { taskId } = req.params;

    if (!senderId || !text) {
      return res.status(400).json({ message: "Sender and text are required" });
    }

    const task = await Task.findById(taskId).populate(
      "comments.sender",
      "fullName"
    );
    if (!task) return res.status(404).json({ message: "Task not found" });

    const newComment = { sender: senderId, text };
    task.comments.push(newComment);

    // Set unread flags based on sender
    const sender = await Employee.findById(senderId);
    if (sender) {
      if (sender.designation === "Admin") {
        task.unreadEmployee = true;
      } else {
        task.unreadAdmin = true;
      }
    }

    await task.save();

    // Re-populate to get the latest comment with sender details
    await task.populate("comments.sender", "fullName text createdAt");
    const latestComment = task.comments[task.comments.length - 1];

    const io = req.app.get("io");
    if (io) {
      io.emit("task_comment", {
        taskId,
        comment: latestComment,
      });

      if (task.unreadAdmin || task.unreadEmployee) {
        // Fetch project for teamLeadId
        let teamLeadId = null;
        let pName = "";
        if (task.project) {
          const project = await Project.findById(task.project);
          teamLeadId = project?.teamLead?.toString();
          pName = project?.name;
        }

        io.emit("task_notification", {
          taskId,
          employeeId: task.employee ? task.employee.toString() : null,
          teamLeadId: teamLeadId,
          projectName: pName,
          title: task.title,
          message: `New message on task: ${task.title}${pName ? ` [${pName}]` : ""}`,
        });
      }
    }

    res.status(201).json({ message: "Comment added", comment: latestComment });
  } catch (error) {
    res.status(500).json({ message: "Server error", error: error.message });
  }
};

export const deleteTaskComment = async (req, res) => {
  try {
    const { taskId, commentId } = req.params;
    const { userId } = req.body; // Requester's ID

    const task = await Task.findById(taskId);
    if (!task) return res.status(404).json({ message: "Task not found" });

    const comment = task.comments.id(commentId);
    if (!comment) return res.status(404).json({ message: "Comment not found" });

    // Check permissions: Admin or Sender
    const requester = await Employee.findById(userId);
    const isAdmin = requester?.designation === "Admin";
    const isSender = String(comment.sender) === String(userId);

    if (!isAdmin && !isSender) {
      return res
        .status(403)
        .json({ message: "Not authorized to delete this comment" });
    }

    task.comments.pull({ _id: commentId });
    await task.save();

    res.json({ message: "Comment deleted successfully", taskId, commentId });
  } catch (error) {
    res.status(500).json({ message: "Server error", error: error.message });
  }
};

export const markTaskCommentsAsRead = async (req, res) => {
  try {
    const { side } = req.body; // 'admin' or 'employee'
    const task = await Task.findById(req.params.taskId);
    if (!task) return res.status(404).json({ message: "Task not found" });

    if (side === "admin") {
      task.unreadAdmin = false;
    } else {
      task.unreadEmployee = false;
    }

    await task.save();
    res.json({ message: "Comments marked as read" });
  } catch (error) {
    res.status(500).json({ message: "Server error" });
  }
};

export const deleteTask = async (req, res) => {
  try {
    const { taskId } = req.params;

    // First, try to find and delete in the Task collection
    let task = await Task.findById(taskId);
    let isKanban = false;

    if (!task) {
      // Fall back to KanbanItem collection (Kanban tasks appear in admin task lists)
      const kanbanTask = await KanbanItem.findById(taskId);
      if (!kanbanTask) {
        return res.status(404).json({ message: "Task not found" });
      }
      // Delete the Kanban item and its children
      await KanbanItem.deleteMany({ parentId: taskId });
      await KanbanItem.findByIdAndDelete(taskId);

      const io = req.app.get("io");
      if (io && kanbanTask.assignedTo) {
        io.emit("task_update", { employeeId: kanbanTask.assignedTo.toString() });
      }

      return res.json({ message: "Task deleted successfully" });
    }

    const { project, milestoneId, employee, employees } = task;

    await Task.findByIdAndDelete(taskId);

    if (project && milestoneId) {
      await recalculateMilestoneProgress(project, milestoneId);
    }

    const io = req.app.get("io");
    if (io) {
      // Fetch project context for targeted notification
      let teamLeadId = null;
      let pName = "";
      if (project) {
        const projDoc = await Project.findById(project);
        teamLeadId = projDoc?.teamLead?.toString();
        pName = projDoc?.name;
      }

      // Notify all relevant assignees
      const employeeIdsToNotify = new Set();
      if (employee) employeeIdsToNotify.add(employee.toString());
      if (Array.isArray(employees)) {
        employees.forEach(id => employeeIdsToNotify.add(id.toString()));
      }

      if (employeeIdsToNotify.size > 0) {
        employeeIdsToNotify.forEach(empId => {
          console.log(`[Socket] Emitting task_update for employee (deleteTask): ${empId}`);
          io.emit("task_update", {
            employeeId: empId,
            teamLeadId: teamLeadId,
            projectName: pName
          });
        });
      } else {
        console.log(`[Socket] No individual employees to notify for deleteTask (likely a pool template)`);
        io.emit("task_update", { type: "pool", teamLeadId, projectName: pName });
      }
    }

    res.json({ message: "Task deleted successfully" });
  } catch (error) {
    res.status(500).json({ message: "Server error", error: error.message });
  }
};

export const adminUpdateTask = async (req, res) => {
  try {
    const { title, description, date, project, projectId, checklist, employees, client, totalWorkedSeconds, milestoneId, weightage, isResetable, poolType, department, subscriptionTasks } = req.body;
    let task = await Task.findById(req.params.taskId);
    let isKanban = false;

    if (!task) {
      task = await KanbanItem.findById(req.params.taskId);
      isKanban = true;
    }

    if (!task) return res.status(404).json({ message: "Task not found" });

    const Model = isKanban ? KanbanItem : Task;

    if (title !== undefined) task.title = title;
    if (description !== undefined) task.description = description;
    if (date !== undefined) task.date = date ? new Date(date) : undefined;
    if (project !== undefined) task.project = project || undefined;
    if (projectId !== undefined) task.project = projectId || undefined;
    if (client !== undefined) task.client = client || undefined;
    if (milestoneId !== undefined) task.milestoneId = milestoneId || undefined;
    if (weightage !== undefined) task.weightage = weightage || 0;
    if (checklist !== undefined) {
      if (isKanban) {
        task.bulletPoints = checklist.map(b => ({
          _id: b._id,
          text: b.text,
          isCompleted: b.completed
        }));
      } else {
        task.checklist = checklist;

        // Propagate checklist updates to claimed "individual" pool copies
        if (task.isPool && task.isTemplate && task.poolType === "individual") {
          const clones = await Task.find({
            title: task.title,
            isPool: true,
            isTemplate: false,
            status: { $nin: ["Completed", "Under Review", "Revision Required", "Late Submission"] }
          });

          for (const clone of clones) {
            const newChecklist = [];
            for (const templateItem of checklist) {
              const existingItem = clone.checklist.find(c => 
                c.text === templateItem.text || 
                (c._id && templateItem._id && c._id.toString() === templateItem._id.toString())
              );
              
              if (existingItem) {
                // Keep completion status but sync the text
                existingItem.text = templateItem.text;
                newChecklist.push(existingItem);
              } else {
                newChecklist.push({ text: templateItem.text, completed: false });
              }
            }
            clone.checklist = newChecklist;
            await clone.save();
            const io = req.app.get("io");
            if (io && clone.employee) {
              io.emit("task_update", { employeeId: clone.employee.toString(), taskId: clone._id });
            }
          }
        }
      }
    }
    if (isResetable !== undefined) task.isResetable = isResetable;
    if (poolType !== undefined) task.poolType = poolType;
    if (department !== undefined) task.department = department || undefined;
    if (subscriptionTasks !== undefined) task.subscriptionTasks = subscriptionTasks;

    if (employees !== undefined && Array.isArray(employees)) {
      task.employees = employees;
      if (employees.length > 0) task.employee = employees[0];
    }

    if (totalWorkedSeconds !== undefined) {
      task.totalWorkedSeconds = totalWorkedSeconds;
      const h = Math.floor(totalWorkedSeconds / 3600);
      const m = Math.floor((totalWorkedSeconds % 3600) / 60);
      const s = Math.floor(totalWorkedSeconds % 60);
      task.time = `${h}h ${m}m ${s}s`;
    }

    await task.save();

    if (task.project && task.milestoneId) {
      await recalculateMilestoneProgress(task.project, task.milestoneId);
    }

    const io = req.app.get("io");
    if (io) {
      // Fetch project context for targeted notification
      let teamLeadId = null;
      let pName = "";
      if (task.project) {
        const projDoc = await Project.findById(task.project);
        teamLeadId = projDoc?.teamLead?.toString();
        pName = projDoc?.name;
      }

      console.log(`[Socket] Emitting task_update for assignees (adminUpdateTask)`);
      const employeeIdsToNotify = new Set();
      if (task.employee) employeeIdsToNotify.add(task.employee.toString());
      if (Array.isArray(task.employees)) {
        task.employees.forEach(id => employeeIdsToNotify.add(id.toString()));
      }

      if (employeeIdsToNotify.size > 0) {
        employeeIdsToNotify.forEach(empId => {
          io.emit("task_update", {
            employeeId: empId,
            teamLeadId: teamLeadId,
            projectName: pName
          });
        });
      } else {
        // For templates/pool tasks with no assignees
        io.emit("task_update", { type: "pool", teamLeadId, projectName: pName });
      }
    }

    res.json({ message: "Task updated successfully", task });
  } catch (error) {
    res.status(500).json({ message: "Server error", error: error.message });
  }
};


export const getProjectTasks = async (req, res) => {
  try {
    const { projectId } = req.params;
    const tasks = await Task.find({ project: projectId })
      .populate("employee", "fullName profilePicture")
      .populate("client", "name companyName")
      .populate("assignedBy", "fullName");
    res.json(tasks);
  } catch (error) {
    res.status(500).json({ message: "Server error", error: error.message });
  }
};

export const getMilestoneTasks = async (req, res) => {
  try {
    const { projectId, milestoneId } = req.params;
    const tasks = await Task.find({ project: projectId, milestoneId: milestoneId })
      .populate("employee", "fullName profilePicture")
      .populate("client", "name companyName")
      .populate("assignedBy", "fullName");
    res.json(tasks);
  } catch (error) {
    res.status(500).json({ message: "Server error", error: error.message });
  }
};
export const claimPoolTask = async (req, res) => {
  try {
    const { taskId } = req.params;
    const { employeeId, chunkIndices } = req.body;

    const templateTask = await Task.findById(taskId);
    if (!templateTask || !templateTask.isPool) {
      return res.status(404).json({ message: "Pool task not found" });
    }

    if (templateTask.poolType === "collaborative") {
      // For collaborative: Add employee to the existing task if not already there
      // Use proper ObjectId string comparison
      const alreadyEnrolled = templateTask.employees.some(e => e.toString() === employeeId.toString());
      if (!alreadyEnrolled) {
        templateTask.employees.push(employeeId);
        if (!templateTask.contributions) templateTask.contributions = [];
        const contribExists = templateTask.contributions.some(c => c.employee?.toString() === employeeId.toString());
        if (!contribExists) {
          templateTask.contributions.push({
            employee: employeeId,
            progressUpdates: [],
            timeContributed: 0,
            lastActive: new Date()
          });
        }
      }

      // Handle multiple chunk assignments
      if (Array.isArray(chunkIndices) && chunkIndices.length > 0) {
        for (const idx of chunkIndices) {
          if (templateTask.checklist && templateTask.checklist[idx]) {
            const chunk = templateTask.checklist[idx];
            if (chunk.assignedTo && chunk.assignedTo.toString() !== employeeId.toString()) {
              return res.status(400).json({ message: `Chunk "${chunk.text}" is already claimed by someone else` });
            }
            chunk.assignedTo = employeeId;
            chunk.assignedAt = new Date();
          }
        }

        // Calculate total days for ALL chunks currently assigned to this employee in this task
        const myActiveChunks = templateTask.checklist.filter(c =>
          c.assignedTo?.toString() === employeeId.toString() && !c.completed
        );
        const totalDays = myActiveChunks.reduce((acc, c) => acc + (c.days || 0), 0);

        if (totalDays > 0) {
          const contribution = templateTask.contributions.find(c => c.employee?.toString() === employeeId.toString());
          if (contribution) {
            contribution.deadline = new Date(Date.now() + totalDays * 24 * 60 * 60 * 1000);
          }
        }
      }

      // Persist using updateOne to avoid VersionError on concurrent requests
      await Task.updateOne(
        { _id: templateTask._id },
        {
          $set: {
            employees: templateTask.employees,
            contributions: templateTask.contributions,
            checklist: templateTask.checklist
          }
        }
      );

      const io = req.app.get("io");
      if (io) {
        io.emit("task_update", { employeeId: employeeId, taskId: templateTask._id });
        io.emit("pool_update", { taskId: templateTask._id });
      }

      return res.status(200).json({ message: "Joined collaborative task", task: templateTask });
    }

    // For individual and subscription: Clone the template task for this specific employee
    const isSubscription = templateTask.poolType === 'subscription';

      // Check if already claimed/cloned
      const existingCloneQuery = isSubscription 
        ? { subscriptionMaster: templateTask._id, employee: employeeId }
        : { title: templateTask.title, employee: employeeId, isPool: true, isTemplate: false };

      const existingClone = await Task.findOne(existingCloneQuery);

      if (existingClone) {
        return res.status(200).json({ message: "Task already claimed", task: existingClone });
      }

      let deadline = templateTask.date;
      let clonedChecklist = (templateTask.checklist || []).map(item => ({ ...item }));

      let clonedTask;

      if (isSubscription) {
          if (!templateTask.subscriptionTasks || templateTask.subscriptionTasks.length === 0) {
              return res.status(400).json({ message: "Subscription roadmap has no stages defined." });
          }
          
          // The user defined the stages IN-LINE
          const stage = templateTask.subscriptionTasks[0];
          const days = stage.daysToComplete || 1;
          deadline = new Date(Date.now() + days * 24 * 60 * 60 * 1000);
          
          clonedTask = new Task({
            employees: [employeeId],
            employee: employeeId,
            project: templateTask.project,
            milestoneId: templateTask.milestoneId,
            client: templateTask.client,
            weightage: stage.weightage || templateTask.weightage,
            assignedBy: templateTask.assignedBy,
            title: `[Roadmap Stage] ${stage.title}`,
            description: stage.description,
            time: "0h 0m 0s",
            date: deadline,
            department: templateTask.department,
            isResetable: false,
            // Copy the in-line checklist
            checklist: (stage.checklist || []).map(item => ({ 
              text: item.text, 
              days: item.days, 
              completed: false 
            })), 
            isPool: false,
            poolType: 'individual',
            isTemplate: false,
            subscriptionMaster: templateTask._id,
            subscriptionStageIndex: 0,
            contributions: [{
              employee: employeeId,
              progressUpdates: [],
              timeContributed: 0,
              lastActive: new Date(),
              deadline: deadline
            }]
          });
      } else {
          // Individual: Calculate sum of all chunks
          const totalDays = templateTask.checklist.reduce((acc, item) => acc + (item.days || 0), 0);
          deadline = totalDays > 0 ? new Date(Date.now() + totalDays * 24 * 60 * 60 * 1000) : templateTask.date;
          
          clonedTask = new Task({
            employees: [employeeId],
            employee: employeeId,
            project: templateTask.project,
            milestoneId: templateTask.milestoneId,
            client: templateTask.client,
            weightage: templateTask.weightage,
            assignedBy: templateTask.assignedBy,
            title: templateTask.title,
            description: templateTask.description,
            time: "0h 0m 0s",
            date: deadline,
            department: templateTask.department,
            isResetable: false,
            checklist: clonedChecklist,
            isPool: true,
            poolType: templateTask.poolType, // Will correctly copy 'individual'
            isTemplate: false,
            contributions: [{
              employee: employeeId,
              progressUpdates: [],
              timeContributed: 0,
              deadline: deadline,
              lastActive: new Date()
            }]
          });
      }

      await clonedTask.save();
      return res.status(201).json({ message: `${isSubscription ? 'Subscription' : 'Individual'} task version created`, task: clonedTask });
  } catch (error) {
    res.status(500).json({ message: "Server error", error: error.message });
  }
};

export const getPoolTasks = async (req, res) => {
  try {
    const { employeeId } = req.query;
    let query = { isPool: true, isTemplate: true };

    if (employeeId) {
      // If employeeId is provided, filter by their department
      const employee = await Employee.findById(employeeId).populate("department");
      if (employee && employee.department) {
        query.department = employee.department._id;
      }
    }

    const tasks = await Task.find(query)
      .populate("client", "name companyName")
      .populate("project", "name")
      .populate("assignedBy", "fullName")
      .populate("department", "name")
      .populate("chunkHistory.assignedTo", "fullName")
      .populate("chunkHistory.completedBy", "fullName")
      .populate("checklist.assignedTo", "fullName")
      .populate("checklist.completedBy", "fullName")
      .sort({ createdAt: -1 });

    // For employees, check if they are already enrolled in each task
    if (employeeId) {
      const tasksWithEnrollment = await Promise.all(tasks.map(async (task) => {
        let enrollment = null;

        if (task.poolType === "collaborative") {
          if (task.employees.some(id => id.toString() === employeeId)) {
            enrollment = { status: task.status, taskId: task._id };
          }
        } else if (task.poolType === "subscription") {
          const clone = await Task.findOne({
            subscriptionMaster: task._id,
            employee: employeeId
          });
          if (clone) {
            enrollment = { status: clone.status, taskId: clone._id };
          }
        } else {
          // Check for individual clone
          const clone = await Task.findOne({
            title: task.title,
            employees: employeeId,
            isPool: true,
            isTemplate: false
          });
          if (clone) {
            enrollment = { status: clone.status, taskId: clone._id };
          }
        }

        return {
          ...task.toObject(),
          enrollment
        };
      }));
      return res.json(tasksWithEnrollment);
    }

    // For admins (no employeeId), calculate stats for each pool task
    if (!employeeId) {
      const tasksWithStats = await Promise.all(tasks.map(async (task) => {
        let completedCount = 0;
        let inProgressCount = 0;

        if (task.poolType === "subscription") {
          completedCount = await Task.countDocuments({
            subscriptionMaster: task._id,
            status: "Completed"
          });
          inProgressCount = await Task.countDocuments({
            subscriptionMaster: task._id,
            status: { $in: ["In Progress", "Under Review", "Revision Required"] }
          });
        } else {
          completedCount = await Task.countDocuments({
            title: task.title,
            isPool: true,
            isTemplate: false,
            status: "Completed"
          });
          inProgressCount = await Task.countDocuments({
            title: task.title,
            isPool: true,
            isTemplate: false,
            status: { $in: ["In Progress", "Under Review", "Revision Required"] }
          });
        }

        return {
          ...task.toObject(),
          stats: {
            completed: completedCount,
            inProgress: inProgressCount
          }
        };
      }));
      return res.json(tasksWithStats);
    }

    res.json(tasks);
  } catch (error) {
    res.status(500).json({ message: "Server error", error: error.message });
  }
};

// --- Self-Assignment Feature ---
export const createSelfAssignedTask = async (req, res) => {
  try {
    const { 
      employeeId, 
      title, 
      description, 
      projectId, 
      client,
      milestoneId, 
      department,
      weightage,
      checklist,
      date
    } = req.body;
    
    if (!title) return res.status(400).json({ message: "Task title is required." });
    
    const newTask = new Task({
      employee: employeeId,
      employees: [employeeId],
      title,
      description,
      project: projectId || null,
      client: client || null,
      milestoneId: milestoneId || null,
      department: department || null,
      weightage: weightage || 0,
      checklist: (checklist || []).map(item => ({
        ...item,
        assignedTo: employeeId
      })),
      status: "Waiting Approval",
      assignedBy: null, // Indicates self-assigned
      poolType: "individual",
      date: date || undefined,
      createdBy: {
        userId: employeeId,
        timestamp: new Date()
      }
    });

    await newTask.save();
    res.status(201).json({ message: "Task request sent for approval.", task: newTask });
  } catch (error) {
    console.error("createSelfAssignedTask error:", error);
    res.status(500).json({ message: "Server error", error: error.message });
  }
};

export const getTasksWaitingApproval = async (req, res) => {
  try {
    const { userId } = req.query;
    let filterQuery = { status: "Waiting Approval" };

    if (!userId || !mongoose.Types.ObjectId.isValid(userId)) {
      return res.status(400).json({ message: "Invalid or missing userId" });
    }

    const Employee = (await import("../Model/employee.js")).default;
    const employee = await Employee.findById(userId);
    if (!employee) return res.status(404).json({ message: "User not found" });

    const userPermissions = employee.permissions || [];
    const role = (employee.role?.toLowerCase() || "").trim();

    const isGlobalAdmin = role === "superadmin" || role === "admin" || (employee.designation?.toLowerCase()?.trim() === "admin")
      || userPermissions.includes("tasks:approve:all");

    if (!isGlobalAdmin) {
      const Department = (await import("../Model/department.js")).default;
      const Project = (await import("../Model/project.js")).default;

      const headOfDepts = await Department.find({ head: userId });
      const hasOwnDept = headOfDepts.length > 0 || userPermissions.includes("tasks:approve:own_department");

      const managedProjects = await Project.find({ teamLead: userId }).select("_id members");
      const managedProjectIds = managedProjects.map(p => p._id);
      const projectMemberIds = [...new Set(managedProjects.flatMap(p => p.members || []))].map(id => new mongoose.Types.ObjectId(id));

      let deptMemberIds = [];
      if (hasOwnDept) {
        let deptIds = headOfDepts.map(d => d._id);
        if (employee.department) {
           deptIds.push(employee.department);
        }
        if (deptIds.length > 0) {
          const deptEmps = await Employee.find({ department: { $in: deptIds } }).select("_id");
          deptMemberIds = deptEmps.map(e => e._id);
        }
      }

      const visibleMemberSet = new Set([...deptMemberIds.map(id => id.toString())]);
      visibleMemberSet.delete(userId.toString()); // Remove self to prevent approving tasks assigned by others
      const otherVisibleMembers = [...visibleMemberSet];

      if (hasOwnDept || managedProjectIds.length > 0) {
        const taskOr = [
          { assignedBy: userId },
          { assignedBy: null, employees: { $in: [userId] } } // Allow approving own self-assigned tasks
        ];
        if (otherVisibleMembers.length > 0) taskOr.push({ employees: { $in: otherVisibleMembers } });
        if (managedProjectIds.length > 0) taskOr.push({ project: { $in: managedProjectIds } });
        
        filterQuery.$or = taskOr;
      } else {
        return res.json([]);
      }
    }

    const tasks = await Task.find(filterQuery)
      .populate("employee", "fullName department")
      .populate("project", "name")
      .populate("client", "name")
      .sort({ createdAt: -1 });
    res.json(tasks);
  } catch (error) {
    console.error("getTasksWaitingApproval error:", error);
    res.status(500).json({ message: "Server error" });
  }
};

export const approveSelfAssignedTask = async (req, res) => {
  try {
    const { taskId } = req.params;
    const { approvedBy } = req.body;

    const task = await Task.findById(taskId);
    if (!task) return res.status(404).json({ message: "Task not found" });

    task.status = "Pending";
    task.assignedBy = approvedBy;
    task.assignedByInfo = {
      userId: approvedBy,
      timestamp: new Date()
    };

    await task.save();
    res.json({ message: "Task approved and assigned.", task });
  } catch (error) {
    console.error("approveSelfAssignedTask error:", error);
    res.status(500).json({ message: "Server error" });
  }
};

export const rejectSelfAssignedTask = async (req, res) => {
  try {
    const { taskId } = req.params;
    const task = await Task.findByIdAndDelete(taskId);
    if (!task) return res.status(404).json({ message: "Task not found" });

    res.json({ message: "Task request rejected and deleted" });
  } catch (error) {
    console.error("rejectSelfAssignedTask error:", error);
    res.status(500).json({ message: "Server error" });
  }
};

export const checkSubscriptionProgressions = async (app) => {
  try {
    const io = app.get("io");
    const now = new Date();
    const { sendPushToEmployee } = await import("../Services/pushService.js");
    
    // Find all tasks that are part of a subscription, currently active, and overdue
    const overdueSubscriptionTasks = await Task.find({
        subscriptionMaster: { $exists: true },
        status: { $in: ["pending", "active", "In Progress"] }, // Include common active statuses
        date: { $lt: now }
    }).populate("subscriptionMaster");

    for (const task of overdueSubscriptionTasks) {
        const masterTemplate = task.subscriptionMaster;
        if (!masterTemplate || !masterTemplate.subscriptionTasks) continue;

        const nextStageIndex = task.subscriptionStageIndex + 1;
        if (nextStageIndex < masterTemplate.subscriptionTasks.length) {
            const employeeId = task.employee || (task.employees && task.employees[0]);
            if (!employeeId) continue;

            // Check if next stage has already been spawned for this user
            const existingNextStage = await Task.findOne({
                subscriptionMaster: masterTemplate._id,
                subscriptionStageIndex: nextStageIndex,
                employee: employeeId
            });

            if (!existingNextStage) {
                const nextStepMeta = masterTemplate.subscriptionTasks[nextStageIndex];
                
                if (nextStepMeta) {
                    const days = nextStepMeta.daysToComplete || 1;
                    const nextDeadline = new Date(Date.now() + days * 24 * 60 * 60 * 1000);

                    const nextTask = new Task({
                        employees: [employeeId],
                        employee: employeeId,
                        project: masterTemplate.project,
                        milestoneId: masterTemplate.milestoneId,
                        client: masterTemplate.client,
                        weightage: nextStepMeta.weightage || masterTemplate.weightage,
                        assignedBy: masterTemplate.assignedBy,
                        title: `[Roadmap Stage] ${nextStepMeta.title}`,
                        description: nextStepMeta.description,
                        time: "0h 0m 0s",
                        date: nextDeadline,
                        department: masterTemplate.department,
                        isResetable: false,
                        checklist: (nextStepMeta.checklist || []).map(item => ({ 
                            text: item.text, 
                            days: item.days, 
                            completed: false 
                        })), 
                        isPool: false,
                        poolType: 'individual',
                        isTemplate: false,
                        subscriptionMaster: masterTemplate._id,
                        subscriptionStageIndex: nextStageIndex,
                        contributions: [{
                            employee: employeeId,
                            progressUpdates: [],
                            timeContributed: 0,
                            lastActive: new Date(),
                            deadline: nextDeadline
                        }]
                    });

                    await nextTask.save();

                    if (io) io.emit("task_update", { employeeId: employeeId.toString(), taskId: nextTask._id });
                    sendPushToEmployee(
                        employeeId.toString(),
                        "Subscription Overdue - Next Active",
                        `Previous task overdue. You've been assigned: ${nextTask.title}`,
                        { taskId: nextTask._id.toString(), type: "pool_task_assigned" }
                    );
                }
            }
        }
    }
  } catch (err) {
    console.error("[Cron] Error processing subscription progressions:", err);
  }
};
export const getAllActiveTasks = async (req, res) => {
  try {
    const { userId } = req.query;
    let taskQuery = { isTemplate: { $ne: true } };

    // Scope by department if user has own_dept permissions
    if (userId) {
      const currentUser = await Employee.findById(userId).populate("department");
      if (currentUser) {
        const role = (currentUser.role || "").toLowerCase();
        const designation = (currentUser.designation || "").toLowerCase().replace(/\s+/g, "");
        const isSuperAdmin = role === "superadmin" || designation === "superadmin";

        if (!isSuperAdmin) {
          const permissions = currentUser.permissions || [];
          const hasNewPerms = permissions.some(p => p.startsWith("tasks:"));
          let canViewAll = false;
          let canViewOwn = false;

          if (hasNewPerms) {
            canViewAll = permissions.some(p => p.startsWith("tasks:view:all_dept"));
            canViewOwn = permissions.some(p => p.startsWith("tasks:view:own_dept"));
          } else {
            canViewAll = permissions.includes("manage_tasks") || role === "admin";
          }

          if (!canViewAll && canViewOwn) {
            const Department = (await import("../Model/department.js")).default;
            const headOfDepts = await Department.find({ head: userId });
            let deptIds = headOfDepts.map(d => d._id);
            if (currentUser.department) {
               deptIds.push(currentUser.department);
            }
            if (deptIds.length > 0) {
              // Find employees in this department, then filter tasks by those employees
              const deptEmployees = await Employee.find({ department: { $in: deptIds } }).select("_id");
              const deptEmpIds = deptEmployees.map(e => e._id);
              taskQuery.$or = [
                { employee: { $in: deptEmpIds } },
                { employees: { $in: deptEmpIds } }
              ];
            }
          } else if (!canViewAll && !canViewOwn) {
            // Can only see own tasks
            taskQuery.$or = [
              { employee: currentUser._id },
              { employees: currentUser._id }
            ];
          }
        }
      }
    }

    const tasks = await Task.find(taskQuery)
    .populate("employees", "fullName")
    .populate("employee", "fullName")
    .populate("client", "name companyName")
    .populate("assignedBy", "fullName")
    .sort({ updatedAt: -1 });

    res.json(tasks);
  } catch (error) {
    console.error("Error in getAllActiveTasks:", error);
    res.status(500).json({ message: "Server error" });
  }
};

export const importTasksCsv = async (req, res) => {
  try {
    const { employeeId, rows, assignedBy } = req.body;
    if (!employeeId || !rows || !Array.isArray(rows)) {
      return res.status(400).json({ message: "Employee ID and rows are required." });
    }

    const employee = await Employee.findById(employeeId);
    if (!employee) {
      return res.status(404).json({ message: "Employee not found." });
    }

    const Project = (await import("../Model/project.js")).default;
    const Client = (await import("../Model/client.js")).default;
    const Department = (await import("../Model/department.js")).default;

    const projects = await Project.find();
    const clients = await Client.find();
    const departments = await Department.find();
    const employeesList = await Employee.find();

    const projMap = {}; projects.forEach(p => projMap[p.name.toLowerCase()] = p._id);
    const cliMap = {}; clients.forEach(c => cliMap[c.name.toLowerCase()] = c._id);
    const deptMap = {}; departments.forEach(d => deptMap[d.name.toLowerCase()] = d._id);
    const empMap = {}; employeesList.forEach(e => empMap[e.fullName.toLowerCase()] = e._id);

    let importedCount = 0;

    for (const row of rows) {
      if (!row.Title) continue;
      
      const checklist = [];
      if (row.Checklist) {
        const items = row.Checklist.split('|');
        for (const item of items) {
          if (item.trim()) {
            checklist.push({ text: item.trim(), completed: false, assignedTo: employeeId });
          }
        }
      }
      if (row.CompletedChecklist) {
        const compItems = row.CompletedChecklist.split('|');
        for (const item of compItems) {
          if (item.trim()) {
            checklist.push({ text: item.trim(), completed: true, assignedTo: employeeId, completedBy: employeeId, completedAt: new Date() });
          }
        }
      }

      let date = undefined;
      if (row.DueDate) {
        date = new Date(row.DueDate);
      }

      const weightage = parseFloat(row.Weightage) || 0;
      const status = row.Status || "Pending";

      let project = undefined;
      if (row.Project) {
        if (mongoose.Types.ObjectId.isValid(row.Project)) project = row.Project;
        else project = projMap[row.Project.toLowerCase().trim()] || undefined;
      }

      let client = undefined;
      if (row.Client) {
        if (mongoose.Types.ObjectId.isValid(row.Client)) client = row.Client;
        else client = cliMap[row.Client.toLowerCase().trim()] || undefined;
      }

      let department = undefined;
      if (row.Department) {
        if (mongoose.Types.ObjectId.isValid(row.Department)) department = row.Department;
        else department = deptMap[row.Department.toLowerCase().trim()] || undefined;
      }

      let rowAssignedBy = assignedBy || null;
      if (row.AssignedBy) {
        if (mongoose.Types.ObjectId.isValid(row.AssignedBy)) rowAssignedBy = row.AssignedBy;
        else rowAssignedBy = empMap[row.AssignedBy.toLowerCase().trim()] || rowAssignedBy;
      }

      const isPool = row.IsPool ? row.IsPool.toLowerCase() === 'true' : false;
      const isTemplate = row.IsTemplate ? row.IsTemplate.toLowerCase() === 'true' : false;
      const isResetable = row.IsResetable ? row.IsResetable.toLowerCase() === 'true' : false;

      const newTask = new Task({
        employee: employeeId,
        employees: [employeeId],
        title: row.Title,
        description: row.Description || "",
        date: date,
        weightage: weightage,
        status: status,
        checklist: checklist,
        assignedBy: rowAssignedBy,
        project: project,
        client: client,
        department: department,
        isPool: isPool,
        poolType: row.PoolType || "individual",
        isTemplate: isTemplate,
        isResetable: isResetable,
        progress: parseInt(row.Progress) || 0,
        time: row.TimeSpent || row.Time || "",
        submissionLink: row.SubmissionLink || "",
        feedback: row.Feedback || ""
      });

      if (row.AssignDate) {
        newTask.createdAt = new Date(row.AssignDate);
      }

      await newTask.save();
      importedCount++;
    }

    res.status(200).json({ message: `Successfully imported ${importedCount} tasks.` });
  } catch (error) {
    console.error("Error importing tasks CSV:", error);
    res.status(500).json({ message: "Server error importing tasks CSV.", error: error.message });
  }
};
