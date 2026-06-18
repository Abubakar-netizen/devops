import mongoose from "mongoose";

const attendanceSchema = new mongoose.Schema(
  {
    employee: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Employee",
      required: true,
    },
    date: {
      type: Date,
      required: true,
      default: () => {
        const d = new Date();
        d.setUTCHours(0, 0, 0, 0);
        return d;
      },
    },
    firstCheckIn: { type: Date },
    lastCheckOut: { type: Date },
    workDuration: { type: Number, default: 0 }, // cumulative seconds
    breakDuration: { type: Number, default: 0 }, // cumulative seconds
    idleDuration: { type: Number, default: 0 }, // cumulative idle seconds
    approvedIdleDuration: { type: Number, default: 0 }, // justified/cleared idle seconds
    productiveDuration: { type: Number, default: 0 }, // cumulative task work seconds
    awaitingAssignmentDuration: { type: Number, default: 0 }, // cumulative idle waiting for task seconds
    doseOffDuration: { type: Number, default: 0 }, // cumulative unproductive/unapproved idle seconds
    isDoseOffOverridden: { type: Boolean, default: false }, // whether this record was manually adjusted by admin
    namazDuration: { type: Number, default: 0 }, // cumulative seconds in namaz break
    status: {
      type: String,
      enum: ["working", "break", "idle", "none", "stopped", "checked-out", "leave", "absent", "Weekly Off", "Holiday", "namaz", "WFH"],
      default: "none",
    },
    lastStatusChange: { type: Date, default: Date.now },
    requiredHours: { type: Number, default: 8 }, // Snapshot of requirement for this day
    hoursShortage: { type: Number, default: 0 }, // Positive = Shortage, Negative = Surname
    cumulativeShortage: { type: Number, default: 0 }, // Running total
    lastDashboardActivity: { type: Date, default: Date.now },
    taskProductivity: [{
      taskId: { type: mongoose.Schema.Types.ObjectId, required: true },
      taskType: { type: String, enum: ["Task", "KanbanItem"], default: "Task" },
      duration: { type: Number, default: 0 } // seconds spent on this task today
    }],
    lastMachinePunch: { type: Date }, // Stores the timestamp of the latest processed biometric event
    activeTasksBeforeNamaz: [{ type: mongoose.Schema.Types.ObjectId, ref: "Task" }], // Temporary storage for auto-resuming tasks
  },
  { timestamps: true }
);

// Ensure one record per employee per day
attendanceSchema.index({ employee: 1, date: 1 }, { unique: true });

export default mongoose.model("Attendance", attendanceSchema);
