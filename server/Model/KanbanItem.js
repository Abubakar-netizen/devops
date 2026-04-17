import mongoose from "mongoose";

const kanbanItemSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: true,
    },
    description: {
      type: String,
    },
    status: {
      type: String,
      enum: ["Raw Data", "Filter Data", "Requirements", "Assigned to", "Review", "Complete"],
      default: "Raw Data",
    },
    client: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Client",
    },
    assignedTo: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "Employee",
    },
    parentId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "KanbanItem",
    },
    chunks: [
        {
            text: String,
            priority: { type: String, enum: ["Low", "Medium", "High", "Urgent"], default: "Medium" },
            status: { type: String, default: "Pending" }
        }
    ],
    deadline: {
      type: Date,
    },
    bulletPoints: [
      {
        text: { type: String, required: true },
        isCompleted: { type: Boolean, default: false }
      }
    ],
    requirements: [
      {
        text: { type: String, required: true },
        isCompleted: { type: Boolean, default: false }
      }
    ],
    stageHistory: [
      {
        stage: { type: String },
        enteredAt: { type: Date, default: Date.now }
      }
    ],
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Employee",
    },
    priority: {
      type: String,
      enum: ["Low", "Medium", "High", "Urgent"],
      default: "Medium",
    },
    activeSessionStart: {
      type: Date,
    },
    totalWorkedSeconds: {
      type: Number,
      default: 0,
    },
    contributions: [
      {
        employee: { type: mongoose.Schema.Types.ObjectId, ref: "Employee" },
        timeContributed: { type: Number, default: 0 },
        lastActive: { type: Date },
        activeSessionStart: { type: Date },
      },
    ],
    order: {
      type: Number,
      default: 0,
    },
  },
  { timestamps: true }
);

export default mongoose.model("KanbanItem", kanbanItemSchema);
