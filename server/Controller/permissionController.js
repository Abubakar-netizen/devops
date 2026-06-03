import Employee from "../Model/employee.js";
import Department from "../Model/department.js";

/**
 * Get employees that the current user can manage permissions for.
 * - Super Admin: All employees.
 * - Admin: All employees except Super Admins.
 * - Department Head: Employees in their department.
 * - Regular Employee: None.
 */
export const getManageableEmployees = async (req, res) => {
    try {
        const { userId } = req.params;
        const currentUser = await Employee.findById(userId).populate("department");

        if (!currentUser) {
            return res.status(404).json({ message: "User not found" });
        }

        const role = (currentUser.role || "").toLowerCase();
        const designation = (currentUser.designation || "").toLowerCase().replace(/\s+/g, "");
        const isSuperAdmin = role === "superadmin" || designation === "superadmin";

        // Query conditions to strictly exclude superadmins
        const excludeSuperAdmins = {
            role: { $ne: "superadmin" },
            designation: { $not: { $regex: /^super\s*admin$/i } }
        };

        if (isSuperAdmin) {
            const employees = await Employee.find({ 
                ...excludeSuperAdmins,
                _id: { $ne: currentUser._id }
            }).populate("department", "name");
            return res.json(employees);
        }

        if (role === "admin" || designation === "admin") {
            const employees = await Employee.find({ 
                ...excludeSuperAdmins,
                _id: { $ne: currentUser._id }
            }).populate("department", "name");
            return res.json(employees);
        }

        // Check granular permissions for non-admins
        const permissions = currentUser.permissions || [];
        const canManageAll = permissions.includes("employees:edit:all") || permissions.includes("employees:view:all");
        const canManageOwn = permissions.includes("employees:edit:own_department") || permissions.includes("employees:view:own_department");

        if (canManageAll) {
            // Can see all regular employees
            const employees = await Employee.find({ 
                role: { $nin: ["superadmin", "admin"] },
                designation: { $not: { $regex: /^(super\s*admin|admin)$/i } },
                _id: { $ne: currentUser._id }
            }).populate("department", "name");
            return res.json(employees);
        }

        // Check if user is a department head OR has own_department permission
        const managedDepts = await Department.find({ head: userId });
        
        if (managedDepts.length > 0 || canManageOwn) {
            let deptIds = [];
            if (managedDepts.length > 0) {
                deptIds = managedDepts.map(d => d._id);
            } else if (currentUser.department) {
                deptIds = [currentUser.department];
            }

            if (deptIds.length > 0) {
                const employees = await Employee.find({ 
                    department: { $in: deptIds },
                    role: { $nin: ["superadmin", "admin"] }, // Dept heads shouldn't manage admins
                    designation: { $not: { $regex: /^(super\s*admin|admin)$/i } },
                    _id: { $ne: currentUser._id }
                }).populate("department", "name");
                return res.json(employees);
            }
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
 * Super Admin > Admin > Dept Head > Employee
 */
export const updateEmployeePermissions = async (req, res) => {
    try {
        let { targetEmployeeId, permissions, role, grantorId } = req.body;

        const grantor = await Employee.findById(grantorId);
        const target = await Employee.findById(targetEmployeeId);

        if (!grantor || !target) {
            return res.status(404).json({ message: "User not found" });
        }

        const grantorRole = (grantor.role || "").toLowerCase();
        const targetRole = (target.role || "").toLowerCase();

        // 1. Strict Role Protection
        if (grantorRole !== "superadmin" && targetRole === "superadmin") {
            return res.status(403).json({ message: "Only a Super Admin can modify a Super Admin." });
        }

        if (grantorRole !== "superadmin" && grantorRole !== "admin") {
            const grantorPermissions = grantor.permissions || [];
            const canEditAll = grantorPermissions.includes("employees:edit:all");
            const canEditOwnDept = grantorPermissions.includes("employees:edit:own_department");
            
            let isAllowedToManageTarget = false;
            
            // Check if they are department head of the target's department
            const headOfDept = await Department.findOne({ _id: target.department, head: grantorId });

            if (canEditAll) {
                isAllowedToManageTarget = true;
            } else if (headOfDept) {
                isAllowedToManageTarget = true;
            } else if (canEditOwnDept) {
                if (grantor.department?.toString() === target.department?.toString()) {
                    isAllowedToManageTarget = true;
                }
            }

            if (!isAllowedToManageTarget) {
                return res.status(403).json({ message: "You can only manage permissions for employees in your allowed scope." });
            }

            // Department Heads/Managers cannot modify admins or superadmins
            if (targetRole === "admin" || targetRole === "superadmin") {
                return res.status(403).json({ message: "You cannot modify admin accounts." });
            }

            // Filter permissions: 
            // 1. The grantor can only grant permissions they themselves have.
            // 2. Any permissions the target already has that the grantor DOES NOT have must be preserved.

            // Filter out old legacy permission strings (they don't contain a colon) so they aren't preserved forever
            const targetExistingPermissions = (target.permissions || []).filter(p => p.includes(":"));
            
            // Permissions the target has that the grantor is NOT allowed to touch
            const untouchablePermissions = targetExistingPermissions.filter(p => !grantorPermissions.includes(p));
            
            // Permissions from the request that the grantor IS allowed to grant
            const validSubmittedPermissions = permissions.filter(p => grantorPermissions.includes(p));
            
            // Merge them
            permissions = [...new Set([...untouchablePermissions, ...validSubmittedPermissions])];
        }

        target.permissions = permissions;
        if (role) {
            target.role = role;
        }
        await target.save();

        // Emit socket event
        const io = req.app.get("io");
        if (io) {
            io.emit("permissions_updated", {
                employeeId: target._id,
                permissions: target.permissions,
                role: target.role
            });
        }

        res.json({ message: "Permissions updated successfully", permissions: target.permissions });
    } catch (error) {
        console.error("Error in updateEmployeePermissions:", error);
        res.status(500).json({ message: "Server error" });
    }
};
