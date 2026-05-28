import mongoose from "mongoose";
import bcrypt from "bcryptjs";

const employeeSchema = new mongoose.Schema(
  {
    fullName: {
      type: String,
      required: true,
    },
    username: {
      type: String,
      required: true,
      unique: true,
    },
    password: {
      type: String,
      required: true,
    },
    designation: {
      type: String,
      // e.g., "Senior Developer", "Project Manager"
    },
    department: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Department",
    },
    role: {
      type: String,
      enum: ["admin", "employee", "superadmin"],
      default: "employee",
    },

    joiningDate: {
      type: Date,
    },
    currentDailyRequiredHours: {
      type: Number,
      default: 8,
    },
    shiftStart: {
      type: String,
      default: "09:30",
    },
    shiftEnd: {
      type: String,
      default: "18:30",
    },
    profilePicture: {
      type: String,
      default: "",
    },
    timeTablePicture: {
      type: String,
      default: "",
    },
    machineId: {
      type: Number,
      unique: true,
      sparse: true, // Allows null/undefined to not clash
    },

    email: {
      type: String,
      lowercase: true,
      trim: true,
    },
    isActive: {
      type: Boolean,
      default: true,
    },
    phoneNumber: {
      type: String,
      trim: true,
    },
    emergencyContact: {
      name: { type: String, trim: true },
      phone: { type: String, trim: true },
    },
    permissions: {
      type: [String],
      default: [
        "view_dashboard",
        "view_tasks",
        "view_task_pool",
        "view_projects",
        "view_attendance",
        "view_reports",
        "view_leave",
        "view_settings",
      ],
    },
    // Roster history for tracking custom days off without altering past records
    rosterHistory: {
      type: [
        {
          daysOff: { type: [Number], default: [] }, // 0=Sunday, ..., 6=Saturday
          effectiveFrom: { type: Date, default: Date.now }
        }
      ],
      default: []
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
    tokenVersion: {
      type: Number,
      default: 0,
    },
    // ================= KPI / PERFORMANCE FIELDS =================
    level: {
      type: String, // e.g., "Junior", "Senior", "Lead"
      default: "Junior",
    },
    codeQuality: {
      type: Number,
      default: 0,
      min: 0,
      max: 10,
    },
    problemSolving: {
      type: Number,
      default: 0,
      min: 0,
      max: 10,
    },
    communication: {
      type: Number,
      default: 0,
      min: 0,
      max: 10,
    },
    ownership: {
      type: Number,
      default: 0,
      min: 0,
      max: 10,
    },
    coreStrengths: {
      type: String,
      default: "",
    },
    weakAreas: {
      type: String,
      default: "",
    },
    techStack: {
      type: [String],
      default: [],
    },
    learningFocus: {
      type: String,
      default: "",
    },
    promotionReady: {
      type: Boolean,
      default: false,
    },
    recommendedShift: {
      type: String,
      default: "Morning",
    },
    riskLevel: {
      type: String,
      enum: ["Low", "Medium", "High"],
      default: "Low",
    },
    managerNotes: {
      type: String,
      default: "",
    },
    overallScore: {
      type: Number,
      default: 0,
      min: 0,
      max: 10,
    },
  },
  { timestamps: true }
);

// ----------------- PASSWORD HASHING -----------------
employeeSchema.pre("save", async function () {
  if (this.isModified("password")) {
    this.password = await bcrypt.hash(this.password, 10);
  }
});

// ----------------- COMPARE PASSWORD METHOD -----------------
employeeSchema.methods.comparePassword = async function (candidatePassword) {
  if (!this.password || !candidatePassword) return false;
  return await bcrypt.compare(candidatePassword, this.password);
};

const Employee = mongoose.model("Employee", employeeSchema);

export default Employee;
