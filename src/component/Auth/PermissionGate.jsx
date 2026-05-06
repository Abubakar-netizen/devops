import React from "react";
import { useAuth } from "../../context/AuthContext";

const PermissionGate = ({ children, permissions = [], requireAll = false }) => {
    const { user } = useAuth();

    if (!user) return null;

    // Admin and Team Lead have all permissions for management tools
    const checkIsAdmin = (u) => {
        if (!u) return false;
        const designation = (u.designation || "").toLowerCase();
        const role = (u.role || "").toLowerCase();
        const userPermissions = u.permissions || [];

        return (
            designation.includes("admin") ||
            designation.includes("team lead") ||
            role === "admin" ||
            userPermissions.includes("view_admin_dashboard") ||
            userPermissions.includes("manage_tasks") ||
            userPermissions.includes("manage_projects")
        );
    };

    if (checkIsAdmin(user)) return <>{children}</>;

    const userPermissions = user.permissions || [];

    const hasPermission = (required) => {
        if (userPermissions.includes(required)) return true;
        
        // Handle hierarchical permissions (e.g., tasks:full_access implies tasks:view, tasks:edit)
        if (required.includes(':')) {
            const [page, action] = required.split(':');
            if (userPermissions.includes(`${page}:full_access`)) return true;
            if (action === 'view' && userPermissions.includes(`${page}:team_access`)) return true;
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
