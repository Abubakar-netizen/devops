import mongoose from "mongoose";

const departmentSchema = new mongoose.Schema(
    {
        name: {
            type: String,
            required: true,
            unique: true,
            trim: true,
        },
        head: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Employee",
            default: null,
        },
        description: {
            type: String,
            trim: true,
        },
        designations: {
            type: [String],
            default: [],
        },
        // Audit tracking fields
        createdBy: {
            userId: { type: mongoose.Schema.Types.ObjectId, ref: "Employee" },
            userName: { type: String },
            timestamp: { type: Date, default: Date.now },
        },
        lastModifiedBy: {
            userId: { type: mongoose.Schema.Types.ObjectId, ref: "Employee" },
            userName: { type: String },
            timestamp: { type: Date },
        },
    },
    { timestamps: true }
);

// Virtual for members
departmentSchema.virtual("members", {
    ref: "Employee",
    localField: "_id",
    foreignField: "department",
});

export default mongoose.model("Department", departmentSchema);
