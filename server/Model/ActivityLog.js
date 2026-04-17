const mongoose = require("mongoose");

const activityLogSchema = new mongoose.Schema(
    {
        userId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Employee",
            required: true,
        },
        userName: {
            type: String,
            required: true,
        },
        action: {
            type: String,
            required: true,
            enum: [
                "created",
                "updated",
                "assigned",
                "approved",
                "rejected",
                "deleted",
                "status_changed",
                "permission_changed",
            ],
        },
        entityType: {
            type: String,
            required: true,
            enum: ["task", "project", "leave", "attendance", "employee", "idle"],
        },
        entityId: {
            type: mongoose.Schema.Types.ObjectId,
            required: true,
        },
        entityName: {
            type: String,
            required: true,
        },
        changes: {
            type: Object,
            default: {},
        },
        ipAddress: {
            type: String,
        },
    },
    {
        timestamps: true,
    }
);

// Index for faster queries
activityLogSchema.index({ userId: 1, createdAt: -1 });
activityLogSchema.index({ entityType: 1, entityId: 1, createdAt: -1 });
activityLogSchema.index({ createdAt: -1 });

module.exports = mongoose.model("ActivityLog", activityLogSchema);
