import mongoose from "mongoose";

const GeneralRequestSchema = new mongoose.Schema(
    {
        employee: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Employee",
            required: true,
        },
        type: {
            type: String,
            enum: ["Permission", "RD", "Support", "Productive Timer", "Subscription", "Device", "Other"],
            required: true,
        },
        subject: {
            type: String,
            required: true,
        },
        description: {
            type: String,
            required: true,
        },
        priority: {
            type: String,
            enum: ["Low", "Medium", "High", "Urgent"],
            default: "Medium",
        },
        status: {
            type: String,
            enum: ["Pending", "Approved", "Rejected"],
            default: "Pending",
        },
        feedback: {
            type: String,
            default: "",
        },
        processedBy: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Employee",
        },
        processedAt: {
            type: Date,
        },
    },
    { timestamps: true }
);

const GeneralRequest = mongoose.model("GeneralRequest", GeneralRequestSchema);
export default GeneralRequest;
