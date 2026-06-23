import mongoose from "mongoose";

const projectSchema = new mongoose.Schema(
  {
    name: { type: String, required: true },
    description: { type: String },
    client: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Client",
    },
    teamLead: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Employee",
      required: true,
    },
    members: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: "Employee",
      },
    ],
    departments: [
      {
        department: {
          type: mongoose.Schema.Types.ObjectId,
          ref: "Department",
        },
        teamLead: {
          type: mongoose.Schema.Types.ObjectId,
          ref: "Employee",
        },
      },
    ],
    milestones: [
      {
        title: { type: String, required: true },
        description: { type: String },
        departmentId: {
          type: mongoose.Schema.Types.ObjectId,
          ref: "Department",
        },
        progress: { type: Number, default: 0, min: 0 },
        status: {
          type: String,
          enum: ["Pending", "Under Review", "Completed", "Rejected"],
          default: "Pending",
        },
        link: { type: String, default: "" },
        feedback: { type: String, default: "" },
        weightage: { type: Number, default: 0, min: 0, max: 100 },
        totalWeightage: { type: Number, default: 0 },
      },
    ],
    // New hierarchical structure: Deliverables -> Departments -> Milestones -> Employees
    deliverables: [
      {
        title: { type: String, required: true },
        description: { type: String },
        departments: [
          { type: mongoose.Schema.Types.ObjectId, ref: "Department" }
        ],
        departmentAssignments: [
          {
            departmentId: { type: mongoose.Schema.Types.ObjectId, ref: "Department" },
            assignedEmployees: [{ type: mongoose.Schema.Types.ObjectId, ref: "Employee" }]
          }
        ],
        milestones: [
          {
            title: { type: String, required: true },
            description: { type: String },
            departmentId: {
              type: mongoose.Schema.Types.ObjectId,
              ref: "Department",
            },
            assignedEmployees: [
              { type: mongoose.Schema.Types.ObjectId, ref: "Employee" }
            ],
            progress: { type: Number, default: 0, min: 0 },
            status: {
              type: String,
              enum: ["Pending", "Under Review", "Completed", "Rejected"],
              default: "Pending",
            },
            link: { type: String, default: "" },
            feedback: { type: String, default: "" },
            weightage: { type: Number, default: 0, min: 0, max: 100 },
            totalWeightage: { type: Number, default: 0 },
            createdBy: { type: mongoose.Schema.Types.ObjectId, ref: "Employee" },
            createdAt: { type: Date, default: Date.now }
          }
        ],
        status: {
          type: String,
          enum: ["Pending", "In Progress", "Completed"],
          default: "Pending",
        },
        createdBy: { type: mongoose.Schema.Types.ObjectId, ref: "Employee" },
        createdAt: { type: Date, default: Date.now }
      }
    ],
    status: {
      type: String,
      enum: ["active", "completed", "on hold"],
      default: "active",
    },
    startDate: { type: Date },
    endDate: { type: Date },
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
    sprintPhases: [
      {
        entityType: { type: String, enum: ["Client", "Department", "Executive"], required: true },
        reason: { type: String, required: true },
        startDate: { type: Date, default: Date.now },
        executionDate: { type: Date },
        endDate: { type: Date },
        notes: { type: String },
        entityName: { type: String },
        createdBy: { type: mongoose.Schema.Types.ObjectId, ref: "Employee" }
      }
    ]
  },
  { timestamps: true }
);

export default mongoose.model("Project", projectSchema);
