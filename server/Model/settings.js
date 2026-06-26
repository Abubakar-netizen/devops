import mongoose from "mongoose";

const settingsSchema = new mongoose.Schema(
  {
    weeklyOffs: {
      type: [Number], // 0 = Sunday, 1 = Monday, ..., 6 = Saturday
      default: [0], // Default Sunday off
    },
    machineIp: {
      type: String,
      default: "192.168.1.222",
    },
    machinePort: {
      type: Number,
      default: 4370,
    },
    effectiveFrom: {
      type: Date,
      required: true,
      default: Date.now,
    },
    effectiveTo: {
      type: Date,
      default: null, // null means currently active
    },
    idleThreshold: {
      type: Number,
      default: 1200, // 20 minutes in seconds
    },
    namazTime: {
      type: String,
      default: "14:00", // Legacy single time
    },
    namazDuration: {
      type: Number,
      default: 900, // Legacy single duration
    },
    namazSettings: [
      {
        time: { type: String, required: true },
        duration: { type: Number, required: true, default: 900 },
      },
    ],
    breakAllowance: {
      type: Number,
      default: 3600, // 1 hour in seconds
    },
    dayShiftResetHour: {
      type: Number,
      default: 0, // midnight
    },
    nightShiftResetHour: {
      type: Number,
      default: 10, // 10 AM
    },
    nightShiftStartThreshold: {
      type: Number,
      default: 18, // 6 PM
    },
    broadcastSettings: {
      type: [
        {
          screen: { type: String, enum: ['Projects', 'Employees', 'Blockers', 'Pending'] },
          enabled: { type: Boolean, default: true },
          duration: { type: Number, default: 15 } // in seconds
        }
      ],
      default: [
        { screen: 'Projects', enabled: true, duration: 15 },
        { screen: 'Employees', enabled: true, duration: 15 },
        { screen: 'Blockers', enabled: true, duration: 15 },
        { screen: 'Pending', enabled: true, duration: 15 }
      ]
    },
  },
  { timestamps: true }
);

// We strictly want only one settings document.
// In controller we will ensure we always update the first one found or create one if none.

const Settings = mongoose.model("Settings", settingsSchema);
export default Settings;
