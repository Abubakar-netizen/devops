import mongoose from "mongoose";

const clientSchema = new mongoose.Schema(
    {
        name: { type: String, required: true },
        companyName: { type: String, required: true },
        email: { type: String },
        contactNumber: { type: String },
        address: { type: String },
        status: {
            type: String,
            enum: ["active", "inactive"],
            default: "active",
        },
        intelligence: { type: String }, // Strategic notes/notes
        createdBy: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Employee",
        },
    },
    { timestamps: true }
);

export default mongoose.model("Client", clientSchema);
