const ActivityLog = require("../Model/ActivityLog");

/**
 * Helper function to log activities
 * @param {Object} params - Activity log parameters
 * @param {String} params.userId - ID of the user performing the action
 * @param {String} params.userName - Name of the user performing the action
 * @param {String} params.action - Action performed (created, updated, etc.)
 * @param {String} params.entityType - Type of entity (task, project, etc.)
 * @param {String} params.entityId - ID of the entity
 * @param {String} params.entityName - Name/title of the entity
 * @param {Object} params.changes - Changes made (optional)
 * @param {String} params.ipAddress - IP address (optional)
 */
async function logActivity({
    userId,
    userName,
    action,
    entityType,
    entityId,
    entityName,
    changes = {},
    ipAddress = null,
}) {
    try {
        await ActivityLog.create({
            userId,
            userName,
            action,
            entityType,
            entityId,
            entityName,
            changes,
            ipAddress,
        });
    } catch (error) {
        console.error("Error logging activity:", error);
        // Don't throw error - logging failure shouldn't break the main operation
    }
}

/**
 * Get user info for logging
 * @param {Object} req - Express request object
 * @returns {Object} - { userId, userName }
 */
function getUserInfo(req) {
    return {
        userId: req.user?._id || req.user?.id,
        userName: req.user?.fullName || req.user?.username || "Unknown User",
    };
}

/**
 * Get IP address from request
 * @param {Object} req - Express request object
 * @returns {String} - IP address
 */
function getIpAddress(req) {
    return (
        req.headers["x-forwarded-for"] ||
        req.connection.remoteAddress ||
        req.socket.remoteAddress ||
        null
    );
}

module.exports = {
    logActivity,
    getUserInfo,
    getIpAddress,
};
