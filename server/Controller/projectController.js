import Project from "../Model/project.js";
import Task from "../Model/task.js";
import Employee from "../Model/employee.js";
import Department from "../Model/department.js";

export const createProject = async (req, res) => {
  try {
    const { name, description, client, teamLead, members, departments, startDate, endDate } =
      req.body;

    if (!client) {
      return res.status(400).json({ message: "Client selection is mandatory for all projects." });
    }

    const project = new Project({
      name,
      description,
      client,
      teamLead,
      members,
      departments,
      startDate,
      endDate,
      createdBy: req.body.createdBy || undefined,
    });
    await project.save();
    res.status(201).json({ message: "Project created successfully", project });
  } catch (error) {
    res.status(500).json({ message: "Server error", error: error.message });
  }
};

export const getAllProjects = async (req, res) => {
  try {
    const { userId } = req.query;
    let projectQuery = {};

    if (userId) {
      const currentUser = await Employee.findById(userId).populate("department");
      if (currentUser) {
        const role = (currentUser.role || "").toLowerCase();
        const designation = (currentUser.designation || "").toLowerCase().replace(/\s+/g, "");
        const isSuperAdmin = role === "superadmin" || designation === "superadmin";

        if (!isSuperAdmin) {
          const permissions = currentUser.permissions || [];
          const hasNewPerms = permissions.some(p => p.startsWith("projects:"));
          let canViewAll = false;
          let canViewOwn = false;

          if (hasNewPerms) {
            canViewAll = permissions.some(p => p.startsWith("projects:view:all_dept"));
            canViewOwn = permissions.some(p => p.startsWith("projects:view:own_dept"));
          } else {
            canViewAll = permissions.includes("manage_projects") || role === "admin";
          }

          if (!canViewAll && canViewOwn) {
            const managedDepts = await Department.find({ head: userId });
            const hasOwnDept = managedDepts.length > 0;
            let deptIds = [];
            if (hasOwnDept) {
              deptIds = managedDepts.map(d => d._id);
            } else if (currentUser.department) {
              deptIds = [currentUser.department];
            }

            if (deptIds.length > 0) {
              projectQuery.$or = [
                { "departments.department": { $in: deptIds } },
                { members: currentUser._id },
                { teamLead: currentUser._id }
              ];
            }
          } else if (!canViewAll && !canViewOwn) {
            projectQuery.$or = [
              { members: currentUser._id },
              { teamLead: currentUser._id }
            ];
          }
        }
      }
    }

    const projects = await Project.find(projectQuery)
      .populate("client", "name companyName")
      .populate("teamLead", "fullName")
      .populate("members", "fullName")
      .populate("createdBy.userId", "fullName")
      .populate("comments.sender", "fullName");
    res.json(projects);
  } catch (error) {
    console.error("GET_ALL_PROJECTS_ERROR:", error);
    res.status(500).json({ message: "Server error", error: error.message, stack: error.stack });
  }
};

export const getTeamLeadProjects = async (req, res) => {
  try {
    const projects = await Project.find({ teamLead: req.params.teamLeadId })
      .populate("client", "name companyName")
      .populate("teamLead", "fullName")
      .populate("members", "fullName")
      .populate("comments.sender", "fullName");
    res.json(projects);
  } catch (error) {
    res.status(500).json({ message: "Server error" });
  }
};

export const getEmployeeProjects = async (req, res) => {
  try {
    const projects = await Project.find({
      $or: [
        { members: req.params.employeeId },
        { teamLead: req.params.employeeId },
      ],
    })
      .populate("client", "name companyName")
      .populate("teamLead", "fullName")
      .populate("members", "fullName");
    res.json(projects);
  } catch (error) {
    res.status(500).json({ message: "Server error" });
  }
};

export const updateProject = async (req, res) => {
  try {
    const project = await Project.findByIdAndUpdate(
      req.params.projectId,
      req.body,
      {
        new: true,
      }
    );
    res.json(project);
  } catch (error) {
    res.status(500).json({ message: "Server error" });
  }
};

export const getProjectById = async (req, res) => {
  try {
    const project = await Project.findById(req.params.projectId)
      .populate("client", "name companyName")
      .populate("teamLead", "fullName")
      .populate("members", "fullName _id designation department profilePicture")
      .populate({
        path: "departments.department",
        select: "name"
      })
      .populate({
        path: "departments.teamLead",
        select: "fullName"
      })
      .populate({
        path: "members",
        populate: {
          path: "department",
          select: "name"
        }
      })
    if (!project) return res.status(404).json({ message: "Project not found" });

    const tasks = await Task.find({ project: project._id })
      .populate("employee", "fullName designation")
      .populate("assignedBy", "fullName");

    res.json({ ...project.toObject(), tasks });
  } catch (error) {
    res.status(500).json({ message: "Server error" });
  }
};

export const addDeliverable = async (req, res) => {
  try {
    const { title, description, departments } = req.body;
    const project = await Project.findById(req.params.projectId);
    if (!project) return res.status(404).json({ message: "Project not found" });

    project.deliverables.push({ title, description, departments, createdBy: req.body.userId });
    await project.save();
    res.json(project);
  } catch (error) {
    res.status(500).json({ message: "Server error", error: error.message });
  }
};

export const updateDeliverable = async (req, res) => {
  try {
    const { projectId, deliverableId } = req.params;
    const { title, description, departments, status } = req.body;

    const updateFields = {};
    if (title !== undefined) updateFields["deliverables.$.title"] = title;
    if (description !== undefined) updateFields["deliverables.$.description"] = description;
    if (departments !== undefined) updateFields["deliverables.$.departments"] = departments;
    if (status !== undefined) updateFields["deliverables.$.status"] = status;

    const project = await Project.findOneAndUpdate(
      { _id: projectId, "deliverables._id": deliverableId },
      { $set: updateFields },
      { new: true }
    );

    if (!project) return res.status(404).json({ message: "Project or Deliverable not found" });
    res.json(project);
  } catch (error) {
    res.status(500).json({ message: "Server error", error: error.message });
  }
};

export const deleteDeliverable = async (req, res) => {
  try {
    const { projectId, deliverableId } = req.params;
    const project = await Project.findByIdAndUpdate(
      projectId,
      { $pull: { deliverables: { _id: deliverableId } } },
      { new: true }
    );
    if (!project) return res.status(404).json({ message: "Project not found" });
    res.json(project);
  } catch (error) {
    res.status(500).json({ message: "Server error", error: error.message });
  }
};

export const addMilestone = async (req, res) => {
  try {
    const { title, description, weightage, departmentId, assignedEmployees } = req.body;
    const { projectId, deliverableId } = req.params;
    
    const project = await Project.findById(projectId);
    if (!project) return res.status(404).json({ message: "Project not found" });

    const deliverable = project.deliverables.id(deliverableId);
    if (!deliverable) return res.status(404).json({ message: "Deliverable not found" });

    deliverable.milestones.push({ title, description, weightage, departmentId, assignedEmployees, createdBy: req.body.userId });
    await project.save();
    res.json(project);
  } catch (error) {
    res.status(500).json({ message: "Server error", error: error.message });
  }
};

export const updateMilestone = async (req, res) => {
  try {
    const { projectId, deliverableId, milestoneId } = req.params;
    const { progress, status, link, feedback, title, description, weightage, departmentId, assignedEmployees } = req.body;

    const project = await Project.findById(projectId);
    if (!project) return res.status(404).json({ message: "Project not found" });

    let deliverable = project.deliverables.id(deliverableId);
    if (!deliverable) return res.status(404).json({ message: "Deliverable not found" });

    let milestone = deliverable.milestones.id(milestoneId);
    if (!milestone) return res.status(404).json({ message: "Milestone not found" });

    if (progress !== undefined) milestone.progress = progress;
    if (status === "Rejected") milestone.progress = 90;
    if (status !== undefined) milestone.status = status;
    if (link !== undefined) milestone.link = link;
    if (feedback !== undefined) milestone.feedback = feedback;
    if (title !== undefined) milestone.title = title;
    if (description !== undefined) milestone.description = description;
    if (weightage !== undefined) milestone.weightage = weightage;
    if (departmentId !== undefined) milestone.departmentId = departmentId;
    if (assignedEmployees !== undefined) milestone.assignedEmployees = assignedEmployees;

    await project.save();

    if (status === "Under Review") {
      const io = req.app.get("io");
      if (io) {
        io.emit("notification_update", {
          type: "milestone",
          projectId,
          projectName: project.name,
          teamLeadId: project.teamLead?.toString(),
          status: "Under Review"
        });
      }
    }

    res.json(project);
  } catch (error) {
    res.status(500).json({ message: "Server error", error: error.message });
  }
};

export const deleteMilestone = async (req, res) => {
  try {
    const { projectId, deliverableId, milestoneId } = req.params;
    const project = await Project.findById(projectId);
    if (!project) return res.status(404).json({ message: "Project not found" });

    let deliverable = project.deliverables.id(deliverableId);
    if (!deliverable) return res.status(404).json({ message: "Deliverable not found" });

    deliverable.milestones.pull({ _id: milestoneId });
    await project.save();

    res.json(project);
  } catch (error) {
    res.status(500).json({ message: "Server error", error: error.message });
  }
};

export const getProjectStats = async (req, res) => {
  try {
    const project = await Project.findById(req.params.projectId);
    if (!project) return res.status(404).json({ message: "Project not found" });

    const tasks = await Task.find({ project: project._id });

    // Calculate total time from tasks
    const totalSeconds = tasks.reduce(
      (acc, task) => acc + (task.totalWorkedSeconds || 0),
      0
    );
    const h = Math.floor(totalSeconds / 3600);
    const m = Math.floor((totalSeconds % 3600) / 60);
    const s = Math.floor(totalSeconds % 60);
    const totalTime = `${h}h ${m}m ${s}s`;

    // Calculate average task progress
    const avgProgress =
      tasks.length > 0
        ? tasks.reduce((acc, task) => acc + (task.progress || 0), 0) /
        tasks.length
        : 0;

    res.json({
      totalTime,
      taskProgress: avgProgress,
      taskCount: tasks.length,
      milestoneProgress:
        project.milestones.length > 0
          ? project.milestones.reduce((acc, m) => acc + m.progress, 0) /
          project.milestones.length
          : 0,
    });
  } catch (error) {
    res.status(500).json({ message: "Server error" });
  }
};

export const addProjectComment = async (req, res) => {
  try {
    const { senderId, text } = req.body;
    const { projectId } = req.params;

    const project = await Project.findById(projectId);
    if (!project) return res.status(404).json({ message: "Project not found" });

    const newComment = { sender: senderId, text };
    project.comments.push(newComment);

    const sender = await Employee.findById(senderId);
    if (sender) {
      if (sender.designation === "Admin") {
        project.unreadEmployee = true;
      } else {
        project.unreadAdmin = true;
      }
    }

    await project.save();
    await project.populate("comments.sender", "fullName text createdAt");
    const latestComment = project.comments[project.comments.length - 1];

    const io = req.app.get("io");
    if (io) {
      io.emit("project_comment", { projectId, comment: latestComment });
    }

    res.status(201).json({ message: "Comment added", comment: latestComment });
  } catch (error) {
    res.status(500).json({ message: "Server error", error: error.message });
  }
};

export const deleteProjectComment = async (req, res) => {
  try {
    const { projectId, commentId } = req.params;
    const { userId } = req.body;

    const project = await Project.findById(projectId);
    if (!project) return res.status(404).json({ message: "Project not found" });

    const comment = project.comments.id(commentId);
    if (!comment) return res.status(404).json({ message: "Comment not found" });

    const requester = await Employee.findById(userId);
    const isAdmin = requester?.designation === "Admin";
    const isSender = String(comment.sender) === String(userId);

    if (!isAdmin && !isSender) {
      return res.status(403).json({ message: "Not authorized" });
    }

    project.comments.pull({ _id: commentId });
    await project.save();

    res.json({ message: "Comment deleted", projectId, commentId });
  } catch (error) {
    res.status(500).json({ message: "Server error", error: error.message });
  }
};

export const markProjectCommentsAsRead = async (req, res) => {
  try {
    const { side } = req.body;
    const project = await Project.findById(req.params.projectId);
    if (!project) return res.status(404).json({ message: "Project not found" });

    if (side === "admin") {
      project.unreadAdmin = false;
    } else {
      project.unreadEmployee = false;
    }

    await project.save();
    res.json({ message: "Comments marked as read" });
  } catch (error) {
    res.status(500).json({ message: "Server error" });
  }
};

export const getDetailedProjectReport = async (req, res) => {
  try {
    const project = await Project.findById(req.params.projectId)
      .populate("members", "fullName designation")
      .populate("client", "name companyName");
    if (!project) return res.status(404).json({ message: "Project not found" });

    const tasks = await Task.find({ project: project._id }).populate("employee", "fullName profilePicture");

    // Aggregated Metrics
    const totalTasks = tasks.length;
    const completedTasks = tasks.filter(t => t.status === 'Completed').length;
    const totalProjectSeconds = tasks.reduce((acc, t) => acc + (t.totalWorkedSeconds || 0), 0);
    const totalProjectHours = (totalProjectSeconds / 3600).toFixed(1);

    // Member Contribution Deep Dive
    const memberStatsMap = {};
    // Ensure all registered members are listed
    project.members.forEach(m => {
      memberStatsMap[m._id] = {
        _id: m._id,
        name: m.fullName,
        designation: m.designation,
        totalTasks: 0,
        completedTasks: 0,
        hours: 0
      };
    });

    tasks.forEach(t => {
      if (t.employee) {
        const empId = String(t.employee._id);
        if (!memberStatsMap[empId]) {
          memberStatsMap[empId] = {
            _id: t.employee._id,
            name: t.employee.fullName,
            designation: t.employee.designation || 'Specialist',
            totalTasks: 0,
            completedTasks: 0,
            hours: 0
          };
        }
        memberStatsMap[empId].totalTasks += 1;
        if (t.status === 'Completed') memberStatsMap[empId].completedTasks += 1;
        memberStatsMap[empId].hours += (t.totalWorkedSeconds || 0) / 3600;
      }
    });

    // Milestone Breakdown (Nested Tasks)
    const milestoneBreakdown = project.milestones.map(m => {
      const milestoneTasks = tasks.filter(t => String(t.milestoneId) === String(m._id));
      const mSeconds = milestoneTasks.reduce((acc, t) => acc + (t.totalWorkedSeconds || 0), 0);

      return {
        _id: m._id,
        title: m.title,
        description: m.description,
        progress: m.progress,
        weightage: m.weightage,
        totalWeightageAssigned: m.totalWeightage || 0, // From our recent update
        status: m.status,
        hoursWorked: (mSeconds / 3600).toFixed(1),
        tasks: milestoneTasks.map(t => ({
          title: t.title,
          status: t.status,
          assignedTo: t.employee?.fullName || 'Unassigned',
          workedHours: (t.totalWorkedSeconds / 3600).toFixed(1),
          progress: t.progress
        }))
      };
    });

    res.json({
      projectIdentity: {
        name: project.name,
        client: project.client?.companyName || 'Internal Organization',
        status: project.status,
        description: project.description,
        timeline: { start: project.startDate, end: project.endDate }
      },
      vitals: {
        totalTasks,
        completedTasks,
        completionRate: totalTasks > 0 ? Math.round((completedTasks / totalTasks) * 100) : 0,
        totalEmployees: project.members.length,
        totalManHours: totalProjectHours,
        overallMilestoneProgress: project.milestones.length > 0
          ? Math.round(project.milestones.reduce((acc, m) => acc + (m.progress || 0), 0) / project.milestones.length)
          : 0
      },
      milestones: milestoneBreakdown,
      teamContribution: Object.values(memberStatsMap).sort((a, b) => b.hours - a.hours)
    });
  } catch (error) {
    console.error("Detailed Report Error:", error);
    res.status(500).json({ message: "Strategic aggregation failure", error: error.message });
  }
};

export const deleteProject = async (req, res) => {
  try {
    const { projectId } = req.params;

    // Check if project exists
    const project = await Project.findById(projectId);
    if (!project) return res.status(404).json({ message: "Project not found" });

    // Remove all tasks associated with this project
    await Task.deleteMany({ project: projectId });

    // Remove the project itself
    await Project.findByIdAndDelete(projectId);

    res.json({ message: "Project and all associated tasks removed successfully" });
  } catch (error) {
    res.status(500).json({ message: "Server error", error: error.message });
  }
};

export const addSprintPhase = async (req, res) => {
  try {
    const { entityType, entityName, reason, startDate, executionDate, endDate, notes, createdBy } = req.body;
    const project = await Project.findById(req.params.projectId);
    if (!project) return res.status(404).json({ message: "Project not found" });

    project.sprintPhases.push({
      entityType,
      entityName: entityName || "",
      reason,
      startDate: startDate || Date.now(),
      executionDate,
      endDate,
      notes,
      createdBy: createdBy || undefined
    });

    await project.save();
    res.json(project);
  } catch (error) {
    res.status(500).json({ message: "Server error", error: error.message });
  }
};

export const updateSprintPhase = async (req, res) => {
  try {
    const { projectId, phaseId } = req.params;
    const { entityType, entityName, reason, startDate, executionDate, endDate, notes } = req.body;

    const updateFields = {};
    if (entityType !== undefined) updateFields["sprintPhases.$.entityType"] = entityType;
    if (entityName !== undefined) updateFields["sprintPhases.$.entityName"] = entityName;
    if (reason !== undefined) updateFields["sprintPhases.$.reason"] = reason;
    if (startDate !== undefined) updateFields["sprintPhases.$.startDate"] = startDate;
    if (executionDate !== undefined) updateFields["sprintPhases.$.executionDate"] = executionDate;
    if (endDate !== undefined) updateFields["sprintPhases.$.endDate"] = endDate;
    if (notes !== undefined) updateFields["sprintPhases.$.notes"] = notes;

    const project = await Project.findOneAndUpdate(
      { _id: projectId, "sprintPhases._id": phaseId },
      { $set: updateFields },
      { new: true }
    );

    if (!project) return res.status(404).json({ message: "Project or Phase not found" });
    res.json(project);
  } catch (error) {
    res.status(500).json({ message: "Server error", error: error.message });
  }
};

export const deleteSprintPhase = async (req, res) => {
  try {
    const { projectId, phaseId } = req.params;
    const project = await Project.findByIdAndUpdate(
      projectId,
      { $pull: { sprintPhases: { _id: phaseId } } },
      { new: true }
    );
    if (!project) return res.status(404).json({ message: "Project not found" });
    res.json(project);
  } catch (error) {
    res.status(500).json({ message: "Server error", error: error.message });
  }
};

// ===================== DELIVERABLES CRUD =====================

export const addDeliverable = async (req, res) => {
  try {
    const { projectId } = req.params;
    const { title, description, departments, userId } = req.body;

    const project = await Project.findById(projectId);
    if (!project) return res.status(404).json({ message: "Project not found" });

    project.deliverables.push({
      title,
      description,
      departments: departments || [],
      milestones: [],
      createdBy: userId,
    });

    await project.save();
    res.status(201).json(project);
  } catch (error) {
    res.status(500).json({ message: "Server error", error: error.message });
  }
};

export const updateDeliverable = async (req, res) => {
  try {
    const { projectId, deliverableId } = req.params;
    const { title, description, departments } = req.body;

    const project = await Project.findById(projectId);
    if (!project) return res.status(404).json({ message: "Project not found" });

    const deliv = project.deliverables.id(deliverableId);
    if (!deliv) return res.status(404).json({ message: "Deliverable not found" });

    if (title !== undefined) deliv.title = title;
    if (description !== undefined) deliv.description = description;
    if (departments !== undefined) deliv.departments = departments;

    await project.save();
    res.json(project);
  } catch (error) {
    res.status(500).json({ message: "Server error", error: error.message });
  }
};

export const deleteDeliverable = async (req, res) => {
  try {
    const { projectId, deliverableId } = req.params;

    const project = await Project.findByIdAndUpdate(
      projectId,
      { $pull: { deliverables: { _id: deliverableId } } },
      { new: true }
    );
    if (!project) return res.status(404).json({ message: "Project not found" });
    res.json(project);
  } catch (error) {
    res.status(500).json({ message: "Server error", error: error.message });
  }
};

// ===================== MILESTONES CRUD (inside deliverables) =====================

export const addMilestone = async (req, res) => {
  try {
    const { projectId, deliverableId } = req.params;
    const { title, description, weightage, departmentId, assignedEmployees, userId } = req.body;

    const project = await Project.findById(projectId);
    if (!project) return res.status(404).json({ message: "Project not found" });

    const deliv = project.deliverables.id(deliverableId);
    if (!deliv) return res.status(404).json({ message: "Deliverable not found" });

    deliv.milestones.push({
      title,
      description,
      weightage: weightage || 0,
      departmentId,
      assignedEmployees: assignedEmployees || [],
      createdBy: userId,
    });

    await project.save();
    res.status(201).json(project);
  } catch (error) {
    res.status(500).json({ message: "Server error", error: error.message });
  }
};

export const updateMilestone = async (req, res) => {
  try {
    const { projectId, deliverableId, milestoneId } = req.params;
    const { title, description, weightage, departmentId, assignedEmployees, status, link, feedback } = req.body;

    const project = await Project.findById(projectId);
    if (!project) return res.status(404).json({ message: "Project not found" });

    const deliv = project.deliverables.id(deliverableId);
    if (!deliv) return res.status(404).json({ message: "Deliverable not found" });

    const milestone = deliv.milestones.id(milestoneId);
    if (!milestone) return res.status(404).json({ message: "Milestone not found" });

    if (title !== undefined) milestone.title = title;
    if (description !== undefined) milestone.description = description;
    if (weightage !== undefined) milestone.weightage = weightage;
    if (departmentId !== undefined) milestone.departmentId = departmentId;
    if (assignedEmployees !== undefined) milestone.assignedEmployees = assignedEmployees;
    if (status !== undefined) milestone.status = status;
    if (link !== undefined) milestone.link = link;
    if (feedback !== undefined) milestone.feedback = feedback;

    await project.save();
    res.json(project);
  } catch (error) {
    res.status(500).json({ message: "Server error", error: error.message });
  }
};

export const deleteMilestone = async (req, res) => {
  try {
    const { projectId, deliverableId, milestoneId } = req.params;

    const project = await Project.findById(projectId);
    if (!project) return res.status(404).json({ message: "Project not found" });

    const deliv = project.deliverables.id(deliverableId);
    if (!deliv) return res.status(404).json({ message: "Deliverable not found" });

    deliv.milestones.pull(milestoneId);

    await project.save();
    res.json(project);
  } catch (error) {
    res.status(500).json({ message: "Server error", error: error.message });
  }
};

