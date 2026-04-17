import mongoose from "mongoose";

const assignmentRequestSchema = new mongoose.Schema(
    {
        employee: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Employee",
            required: true,
        },
        status: {
            type: String,
            enum: ["pending", "resolved"],
            default: "pending",
        },
        resolvedAt: { type: Date, default: null },
    },
    { timestamps: true }
);

export default mongoose.model("AssignmentRequest", assignmentRequestSchema);
