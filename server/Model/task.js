import mongoose from "mongoose";

const taskSchema = new mongoose.Schema(
  {
    // Collaborative multi-employee support
    employees: [{
      type: mongoose.Schema.Types.ObjectId,
      ref: "Employee",
      required: true,
    }],
    // Keep old employee field for backward compatibility during migration
    employee: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Employee",
    },
    project: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Project",
    },
    client: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Client",
    },
    assignedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Employee",
    },
    milestoneId: {
      type: mongoose.Schema.Types.ObjectId,
    },
    // Remove assignmentGroup - no longer needed with employees array
    weightage: { type: Number, default: 0 },
    title: { type: String, required: true },
    description: { type: String },
    status: {
      type: String,
      enum: [
        "Pending",
        "In Progress",
        "Under Review",
        "Revision Required",
        "Completed",
        "Late Submission",
        "Waiting Approval",
      ],
      default: "Pending",
    },
    feedback: { type: String, default: "" },
    time: { type: String }, // Display string like "2 hrs"
    totalWorkedSeconds: { type: Number, default: 0 },
    activeSessionStart: { type: Date, default: null },
    progress: { type: Number, default: 0, min: 0, max: 100 },
    submissionLink: { type: String, default: "" },
    date: {
      type: Date,
      default: () => {
        const d = new Date();
        d.setHours(0, 0, 0, 0);
        return d;
      },
    },
    comments: [
      {
        sender: {
          type: mongoose.Schema.Types.ObjectId,
          ref: "Employee",
          required: true,
        },
        text: { type: String, required: true },
        createdAt: { type: Date, default: Date.now },
      },
    ],
    unreadAdmin: { type: Boolean, default: false },
    unreadEmployee: { type: Boolean, default: false },
    // Collaborative task features
    contributions: [{
      employee: { type: mongoose.Schema.Types.ObjectId, ref: "Employee" },
      progressUpdates: [{
        oldProgress: Number,
        newProgress: Number,
        timestamp: { type: Date, default: Date.now }
      }],
      timeContributed: { type: Number, default: 0 }, // seconds
      activeSessionStart: { type: Date, default: null }, // Track individual session for collaborative tasks
      lastActive: Date,
      deadline: Date
    }],
    // Track who submitted the task (for collaborative tasks)
    submittedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Employee"
    },
    submittedAt: Date,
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
    assignedByInfo: {
      userId: { type: mongoose.Schema.Types.ObjectId, ref: "Employee" },
      userName: { type: String },
      timestamp: { type: Date },
    },
    wasOriginallyLate: { type: Boolean, default: false },
    submissionComment: { type: String, default: "" },
    revisionCount: { type: Number, default: 0 },
    checklist: [
      {
        text: { type: String, required: true },
        completed: { type: Boolean, default: false },
        days: { type: Number, default: 0 },
        assignedTo: { type: mongoose.Schema.Types.ObjectId, ref: "Employee" },
        assignedAt: { type: Date },
        completedBy: { type: mongoose.Schema.Types.ObjectId, ref: "Employee" },
        completedAt: { type: Date },
        // Subscription fields
        status: { type: String, enum: ['pending', 'active', 'under_review', 'completed', 'overdue'], default: 'pending' },
        deadline: { type: Date }
      },
    ],
    chunkHistory: [
      {
        chunkText: { type: String, required: true },
        assignedTo: { type: mongoose.Schema.Types.ObjectId, ref: "Employee" },
        assignedAt: { type: Date },
        completedBy: { type: mongoose.Schema.Types.ObjectId, ref: "Employee" },
        completedAt: { type: Date },
        iteration: { type: Number, required: true },
      }
    ],
    currentIteration: { type: Number, default: 1 },
    overdueTime: { type: String, default: "" },
    // Pool functionality
    isPool: { type: Boolean, default: false },
    poolType: { type: String, enum: ["collaborative", "individual", "subscription"], default: "collaborative" },
    isTemplate: { type: Boolean, default: false },
    department: { type: mongoose.Schema.Types.ObjectId, ref: 'Department' },
    isResetable: { type: Boolean, default: false },
    // Subscription functionality
    currentSubscriptionIndex: { type: Number, default: 0 },
    
    // NEW Spawned Subscription functionality
    subscriptionMaster: { type: mongoose.Schema.Types.ObjectId, ref: "Task" },
    subscriptionStageIndex: { type: Number }, // Which index in the master's collection this instantiation represents
    
    // NEW Collection-based Subscription functionality
    subscriptionTasks: [
      {
        title: { type: String, required: true },
        description: { type: String },
        checklist: [
          {
            text: { type: String },
            days: { type: Number, default: 0 }
          }
        ],
        daysToComplete: { type: Number, default: 1 },
        weightage: { type: Number, default: 0 }
      }
    ]
  },
  { timestamps: true }
);

export default mongoose.model("Task", taskSchema);
