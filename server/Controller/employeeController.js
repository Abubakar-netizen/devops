import Employee from "../Model/employee.js";
import Task from "../Model/task.js";
import WorkHourRequirement from "../Model/workHourRequirement.js";
import Department from "../Model/department.js";
import { getTodayStart } from "../utils/dateUtils.js";

export const login = async (req, res) => {
  const { username, password } = req.body;
  console.log(`[Login Attempt] Username: ${username}, Time: ${new Date().toISOString()}`);
  console.log(`[Login Headers] ${JSON.stringify(req.headers, null, 2)}`);
  try {
    const employee = await Employee.findOne({ username });
    if (!employee) {
      console.log(`[Login Failed] User not found: ${username}`);
      return res.status(404).json({ message: "User not found" });
    }

    const isMatch = await employee.comparePassword(password);
    if (!isMatch) {
      console.log(`[Login Failed] Invalid password for user: ${username}`);
      return res.status(400).json({ message: "Invalid credentials" });
    }

    if (employee.isActive === false) {
      console.log(`[Login Failed] Inactive user: ${username}`);
      return res.status(403).json({ message: "Your account is inactive. Please contact administration." });
    }

    const isDepartmentHead = await Department.exists({ head: employee._id });
    const { password: _, ...userData } = employee.toObject();
    userData.isDepartmentHead = !!isDepartmentHead;
    console.log(`[Login Success] User: ${username}, Role: ${employee.role}`);
    res.status(200).json({ employee: userData, tokenVersion: employee.tokenVersion });
  } catch (error) {
    console.error(`[Login Error] ${username}:`, error);
    res.status(500).json({ message: "Server error", error: error.message, stack: error.stack });
  }
};

export const createEmployee = async (req, res) => {
  try {
    const { fullName, username, password, designation, email, phoneNumber, emergencyContactName, emergencyContactPhone } = req.body;
    if (!fullName || !username || !password)
      return res.status(400).json({ message: "All fields required" });

    const exists = await Employee.findOne({ username });
    if (exists) return res.status(400).json({ message: "Username exists" });

    // Handle machineId: convert empty string to undefined, otherwise number
    let machineId = req.body.machineId;
    if (machineId === "" || machineId === null) {
      machineId = undefined;
    } else {
      machineId = Number(machineId);
      if (isNaN(machineId)) machineId = undefined;
    }

    const employee = new Employee({
      fullName,
      username,
      password,
      designation,
      department: req.body.department === "" ? null : req.body.department,
      currentDailyRequiredHours: req.body.dailyRequiredHours || 8,
      machineId: machineId,
      isActive: req.body.isActive !== undefined ? req.body.isActive : true,
      permissions: req.body.permissions || [
        "view_dashboard",
        "view_tasks",
        "view_task_pool",
        "view_projects",
        "view_attendance",
        "view_reports",
        "view_leave",
        "view_settings",
      ],
      createdBy: req.body.createdBy || undefined,
      email: email || undefined,
      phoneNumber: phoneNumber || undefined,
      rosterHistory: req.body.weeklyOffs ? [
        { daysOff: req.body.weeklyOffs, effectiveFrom: new Date() }
      ] : [],
      emergencyContact: (emergencyContactName || emergencyContactPhone) ? {
        name: emergencyContactName,
        phone: emergencyContactPhone
      } : undefined
    });
    await employee.save();

    // Create initial work hour requirement
    const workReq = new WorkHourRequirement({
      employee: employee._id,
      dailyRequiredHours: req.body.dailyRequiredHours || 8,
      effectiveFrom: getTodayStart(),
    });
    await workReq.save();

    res.status(201).json({ message: "Employee added" });
  } catch (error) {
    console.error("Error creating employee:", error);
    res.status(500).json({ message: "Server error: " + error.message, error: error.message });
  }
};

export const getEmployees = async (req, res) => {
  try {
    const { userId } = req.query;
    let query = {
      // ALWAYS exclude the superadmin from manage pages so no one can modify them
      role: { $nin: ["superadmin"] },
      designation: { $not: { $regex: /^(super\s*admin)$/i } }
    };
    
    if (userId) {
      const currentUser = await Employee.findById(userId).populate("department");
      if (currentUser) {
        const role = (currentUser.role || "").toLowerCase();
        const designation = (currentUser.designation || "").toLowerCase().replace(/\s+/g, "");
        const isSuperAdmin = role === "superadmin" || designation === "superadmin";
        
        if (!isSuperAdmin) {
          const permissions = currentUser.permissions || [];
          
          const hasNewPerms = permissions.some(p => p.startsWith("employees:"));
          let canViewAll = false;
          let canViewOwn = false;

          if (hasNewPerms) {
            const mod = req.query.module || "employees";
            
            // Check permissions for the specific module requested
            canViewAll = permissions.some(p => p.startsWith(`${mod}:`) && p.endsWith(":all_dept"));
            canViewOwn = permissions.some(p => p.startsWith(`${mod}:`) && p.endsWith(":own_dept"));

            // If the specific module doesn't grant access, fallback to global Employee Database permissions
            if (!canViewAll) {
              canViewAll = permissions.some(p => p.startsWith("employees:") && p.endsWith(":all_dept"));
            }
            if (!canViewOwn) {
              canViewOwn = permissions.some(p => p.startsWith("employees:") && p.endsWith(":own_dept"));
            }
          } else {
            // Fallback for legacy data: Admins and legacy 'manage_employees' see all
            canViewAll = permissions.includes("manage_employees") || role === "admin";
            canViewOwn = false;
          }

          if (!canViewAll) {
            const headOfDepts = await Department.find({ head: userId });
            
            if (headOfDepts.length > 0 || canViewOwn) {
              const queryDepts = headOfDepts.map(d => d._id);
              if (currentUser.department) {
                queryDepts.push(currentUser.department);
              }
              if (queryDepts.length > 0) {
                query.department = { $in: queryDepts };
              }
            } else {
              // No permission to view other employees
              query._id = currentUser._id;
            }
          }
        }

      }
    }

    const employees = await Employee.find(query).populate("department", "name");
    res.status(200).json(employees);
  } catch (error) {
    console.error("Error fetching employees:", error);
    res.status(500).json({ message: "Server error" });
  }
};

export const updateProfile = async (req, res) => {
  try {
    const { fullName, username, password } = req.body;
    const employeeId = req.params.employeeId;

    const employee = await Employee.findById(employeeId);
    if (!employee)
      return res.status(404).json({ message: "Employee not found" });

    if (fullName) employee.fullName = fullName;
    if (username) {
      const exists = await Employee.findOne({
        username,
        _id: { $ne: employeeId },
      });
      if (exists)
        return res.status(400).json({ message: "Username already taken" });
      employee.username = username;
    }

    if (password) {
      if (req.body.currentPassword) {
        const isMatch = await employee.comparePassword(
          req.body.currentPassword
        );
        if (!isMatch) {
          return res
            .status(400)
            .json({ message: "Incorrect current password" });
        }
      }
      employee.password = password;
      employee.tokenVersion = (employee.tokenVersion || 0) + 1;

      // Emit socket event for forced logout
      const io = req.app.get("io");
      if (io) {
        io.emit("force_logout", {
          employeeId: employee._id,
          tokenVersion: employee.tokenVersion
        });
      }
    }
    if (req.body.department !== undefined) {
      employee.department = req.body.department === "" ? null : req.body.department;
    }
    if (req.body.joiningDate) employee.joiningDate = req.body.joiningDate;
    if (req.body.machineId) employee.machineId = req.body.machineId;
    if (req.body.permissions) employee.permissions = req.body.permissions;
    if (req.body.isActive !== undefined) employee.isActive = req.body.isActive;

    // Admin-only fields (Assuming the caller is admin, which middleware ensures usually,
    // but here we trust the endpoint usage for now or check user role if available in req)
    if (req.body.designation) employee.designation = req.body.designation;
    if (req.body.shiftStart) employee.shiftStart = req.body.shiftStart;
    if (req.body.shiftEnd) employee.shiftEnd = req.body.shiftEnd;

    if (req.body.dailyRequiredHours) {
      const newHours = Number(req.body.dailyRequiredHours);
      // If hours changed, create a new requirement version
      if (employee.currentDailyRequiredHours !== newHours) {
        employee.currentDailyRequiredHours = newHours;

        const workReq = new WorkHourRequirement({
          employee: employee._id,
          dailyRequiredHours: newHours,
          effectiveFrom: getTodayStart(),
        });
        await workReq.save();
      }
    }

    if (req.body.lastModifiedBy) employee.lastModifiedBy = req.body.lastModifiedBy;

    if (req.body.weeklyOffs) {
      const incomingOffs = req.body.weeklyOffs.sort().join(',');
      const currentRoster = employee.rosterHistory.length > 0
        ? employee.rosterHistory[employee.rosterHistory.length - 1]
        : null;
      const currentOffs = currentRoster ? currentRoster.daysOff.sort().join(',') : '';

      if (incomingOffs !== currentOffs) {
        employee.rosterHistory.push({
          daysOff: req.body.weeklyOffs,
          effectiveFrom: new Date()
        });
      }
    }

    if (req.body.email !== undefined) employee.email = req.body.email;
    if (req.body.phoneNumber !== undefined) employee.phoneNumber = req.body.phoneNumber;
    if (req.body.emergencyContact) {
      employee.emergencyContact = {
        name: req.body.emergencyContact.name,
        phone: req.body.emergencyContact.phone
      };
    } else if (req.body.emergencyContactName !== undefined || req.body.emergencyContactPhone !== undefined) {
      // Support flat structure as well for easier frontend integration if needed
      if (!employee.emergencyContact) employee.emergencyContact = {};
      if (req.body.emergencyContactName !== undefined) employee.emergencyContact.name = req.body.emergencyContactName;
      if (req.body.emergencyContactPhone !== undefined) employee.emergencyContact.phone = req.body.emergencyContactPhone;
    }

    await employee.save();

    // Emit socket event for instant permission and role sync
    const io = req.app.get("io");
    if (io) {
      io.emit("permissions_updated", {
        employeeId: employee._id,
        permissions: employee.permissions
      });
    }

    const { password: _, ...userData } = employee.toObject();
    res.status(200).json({ message: "Profile updated", employee: userData });
  } catch (error) {
    console.error("Profile update error:", error);
    res.status(500).json({ message: "Server error" });
  }
};

export const getEmployeeById = async (req, res) => {
  try {
    const employee = await Employee.findById(req.params.employeeId).select(
      "-password"
    );
    if (!employee)
      return res.status(404).json({ message: "Employee not found" });

    const isDepartmentHead = await Department.exists({ head: employee._id });
    const userData = employee.toObject();
    userData.isDepartmentHead = !!isDepartmentHead;

    res.json({ employee: userData });
  } catch (error) {
    res.status(500).json({ message: "Server error" });
  }
};

export const deleteEmployee = async (req, res) => {
  try {
    const { employeeId } = req.params;
    const employee = await Employee.findByIdAndDelete(employeeId);

    if (!employee) {
      return res.status(404).json({ message: "Employee not found" });
    }

    // Optional: Delete related data (Attendance, Tasks, etc.) if needed.
    // For now, we keep them or let DB rules handle it.
    // Usually, we might want to cascade delete or keep for records.
    // Given the request is simple "delete button", we just delete the user.

    res.status(200).json({ message: "Employee deleted successfully" });
  } catch (error) {
    console.error("Delete error:", error);
    res.status(500).json({ message: "Server error" });
  }
};

export const uploadProfilePicture = async (req, res) => {
  try {
    const { employeeId } = req.params;
    if (!req.file) {
      return res.status(400).json({ message: "No file uploaded" });
    }

    const imagePath = `/uploads/${req.file.filename}`;
    const employee = await Employee.findByIdAndUpdate(
      employeeId,
      { profilePicture: imagePath },
      { new: true }
    );

    if (!employee) {
      return res.status(404).json({ message: "Employee not found" });
    }

    res.status(200).json({
      message: "Profile picture updated",
      profilePicture: imagePath,
    });
  } catch (error) {
    console.error("Profile picture upload error:", error);
    res.status(500).json({ message: "Server error" });
  }
};

export const uploadTimeTablePicture = async (req, res) => {
  try {
    const { employeeId } = req.params;
    if (!req.file) {
      return res.status(400).json({ message: "No file uploaded" });
    }

    const imagePath = `/uploads/${req.file.filename}`;
    const employee = await Employee.findByIdAndUpdate(
      employeeId,
      { timeTablePicture: imagePath },
      { new: true }
    );

    if (!employee) {
      return res.status(404).json({ message: "Employee not found" });
    }

    res.status(200).json({
      message: "Time table picture updated",
      timeTablePicture: imagePath,
    });
  } catch (error) {
    console.error("Time table picture upload error:", error);
    res.status(500).json({ message: "Server error" });
  }
};

export const getEmployeeNotifications = async (req, res) => {
  try {
    const { employeeId } = req.params;
    console.log(`[getEmployeeNotifications] ID: ${employeeId}`);
    const notifications = await Task.find({
      employee: employeeId,
      status: "Revision Required",
    }).populate("employee", "fullName").sort({ updatedAt: -1 });
    console.log(`[getEmployeeNotifications] Found: ${notifications.length}`);

    const formatted = notifications.map((task) => ({
      _id: task._id,
      title: task.title,
      employeeId: task.employee?._id || task.employee,
      employeeName: task.employee?.fullName,
      type: "task",
      status: task.status,
      updatedAt: task.updatedAt,
      feedback: task.feedback,
    }));

    res.json(formatted);
  } catch (error) {
    res.status(500).json({ message: "Server error", error: error.message });
  }
};
