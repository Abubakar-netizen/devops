import mongoose from "mongoose";

const rosterSchema = new mongoose.Schema(
  {
    employee: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Employee",
      required: true,
    },
    date: {
      type: Date,
      required: true,
    },
    shiftStart: {
      type: String, // e.g., "09:00"
      required: true,
    },
    shiftEnd: {
      type: String, // e.g., "18:00"
      required: true,
    },
    requiredHours: {
      type: Number,
      required: true,
      default: 8,
    },
    allowedBreakMinutes: {
      type: Number,
      default: 60,
    },
    status: {
      type: String,
      enum: ["Working", "Off", "Holiday", "Leave"],
      default: "Working",
    },
  },
  { timestamps: true }
);

// Ensure one roster record per employee per day
rosterSchema.index({ employee: 1, date: 1 }, { unique: true });

export default mongoose.model("Roster", rosterSchema);
