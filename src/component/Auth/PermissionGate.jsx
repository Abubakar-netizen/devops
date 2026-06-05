import React from "react";
import { useAuth } from "../../context/AuthContext";

const PermissionGate = ({ children, permissions = [], requireAll = false, scope = null }) => {
    const { user } = useAuth();

    if (!user) return null;

    // SuperAdmin bypasses all permission checks
    const checkIsSuperAdmin = (u) => {
        if (!u) return false;
        const role = (u.role || "").toLowerCase();
        const designation = (u.designation || "").toLowerCase().replace(/\s+/g, "");
        return role === "superadmin" || designation === "superadmin";
    };

    if (checkIsSuperAdmin(user)) return <>{children}</>;

    const userPermissions = user.permissions || [];

    const hasPermission = (required) => {
        // If the required permission specifies a scope (e.g. tasks:view:own_dept)
        // Ensure the user has the EXACT permission or the broader all_dept scope
        if (required.includes(':')) {
            const parts = required.split(':');
            const module = parts[0];
            const action = parts[1];
            
            // Fallbacks for legacy full module access
            if (userPermissions.includes(`manage_${module}`)) return true;
            if (module === "clients" && action === "view" && userPermissions.includes("view_clients")) return true;
            if (module === "company_overview" && action === "view" && userPermissions.includes("view_admin_dashboard")) return true;

            // If the required string specifies a scope (e.g. tasks:view:own_dept)
            if (parts.length === 3) {
                const requiredScope = parts[2];
                if (userPermissions.includes(required)) return true;
                if (requiredScope === "own_dept" && userPermissions.includes(`${module}:${action}:all_dept`)) return true;
                if (userPermissions.includes(`${module}:full_access:all_dept`)) return true;
                if (requiredScope === "own_dept" && userPermissions.includes(`${module}:full_access:own_dept`)) return true;
            } else {
                // If the required string only specifies module:action (e.g. attendance:view)
                // ANY scope for that action is acceptable.
                if (userPermissions.includes(`${module}:${action}:own_dept`)) return true;
                if (userPermissions.includes(`${module}:${action}:all_dept`)) return true;
                if (userPermissions.includes(`${module}:full_access:all_dept`)) return true;
                if (userPermissions.includes(`${module}:full_access:own_dept`)) return true;
                if (userPermissions.includes(required)) return true;
            }
        }
        
        // Backward compatibility for old simple permissions
        return userPermissions.includes(required);
    };

    const isAllowed = requireAll
        ? permissions.every(hasPermission)
        : permissions.some(hasPermission);

    if (!isAllowed) return null;

    return <>{children}</>;
};

export default PermissionGate;
