import Employee from "../Model/employee.js";
import Department from "../Model/department.js";

/**
 * Get employees that the current user can manage permissions for.
 * - Admin: All employees.
 * - Department Head: Employees in their department.
 */
export const getManageableEmployees = async (req, res) => {
    try {
        const { userId } = req.params;
        const currentUser = await Employee.findById(userId).populate("department");

        if (!currentUser) {
            return res.status(404).json({ message: "User not found" });
        }

        const designation = (currentUser.designation || "").toLowerCase();
        const role = (currentUser.role || "").toLowerCase();
        const permissions = currentUser.permissions || [];

        const isAdmin = 
            role === "admin" || 
            role === "superadmin" ||
            role === "team-lead" ||
            role === "team lead" ||
            designation.includes("admin") ||
            designation.includes("lead") ||
            designation.includes("leader") ||
            designation.includes("manager") ||
            permissions.includes("manage_tasks") ||
            permissions.includes("manage_projects") ||
            permissions.includes("view_admin_dashboard") ||
            permissions.some(p => p.endsWith(":full_access"));

        if (isAdmin) {
            const employees = await Employee.find({ 
                role: { $ne: "superadmin" },
                designation: { $ne: "Super Admin" }
            }).populate("department", "name");
            return res.json(employees);
        }

        // Check if user is a department head
        const department = await Department.findOne({ head: userId });
        if (department) {
            const employees = await Employee.find({ 
                department: department._id,
                role: { $ne: "superadmin" },
                designation: { $ne: "Super Admin" }
            }).populate("department", "name");
            return res.json(employees);
        }

        return res.status(403).json({ message: "You don't have permission to manage any employees." });
    } catch (error) {
        console.error("Error in getManageableEmployees:", error);
        res.status(500).json({ message: "Server error" });
    }
};

/**
 * Update permissions for an employee.
 * Logic: Grantor can only give permissions they themselves have.
 */
export const updateEmployeePermissions = async (req, res) => {
    try {
        const { targetEmployeeId, permissions, designation, grantorId } = req.body;

        const grantor = await Employee.findById(grantorId);
        const target = await Employee.findById(targetEmployeeId);

        if (!grantor || !target) {
            return res.status(404).json({ message: "User not found" });
        }

        const isGrantorAdmin = grantor.role === "admin" || (grantor.designation || "").toLowerCase().includes("admin");

        if (!isGrantorAdmin) {
            // Check if grantor is the head of target's department
            const department = await Department.findOne({ _id: target.department, head: grantorId });
            if (!department) {
                return res.status(403).json({ message: "You can only manage permissions for employees in your department." });
            }

            // Validate permissions: grantor must have all permissions they are granting
            const grantorPermissions = grantor.permissions || [];
            const invalidPermissions = permissions.filter(p => !grantorPermissions.includes(p));

            if (invalidPermissions.length > 0) {
                return res.status(403).json({ 
                    message: "You cannot grant permissions you don't possess.",
                    invalidPermissions 
                });
            }
        }

        target.permissions = permissions;
        if (designation) {
            target.designation = designation;
        }
        await target.save();

        // Emit socket event
        const io = req.app.get("io");
        if (io) {
            io.emit("permissions_updated", {
                employeeId: target._id,
                permissions: target.permissions
            });
        }

        res.json({ message: "Permissions updated successfully", permissions: target.permissions });
    } catch (error) {
        console.error("Error in updateEmployeePermissions:", error);
        res.status(500).json({ message: "Server error" });
    }
};
