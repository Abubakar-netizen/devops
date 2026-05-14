import mongoose from "mongoose";

const meetingSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: true,
      trim: true,
    },
    description: {
      type: String,
      default: "",
      trim: true,
    },
    scheduledAt: {
      type: Date,
      required: true,
    },
    duration: {
      type: Number, // in minutes
      default: 60,
    },
    organizer: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Employee",
      required: true,
    },
    attendees: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: "Employee",
      },
    ],
    roomId: {
      type: String,
      required: true,
      unique: true,
    },
    status: {
      type: String,
      enum: ["upcoming", "ongoing", "completed", "cancelled"],
      default: "upcoming",
    },
    notes: {
      type: String,
      default: "",
    },
    transcript: {
      type: String,
      default: "",
    },
    aiSummary: {
      type: String,
      default: "",
    },
    chatHistory: [
      {
        sender: { type: mongoose.Schema.Types.ObjectId, ref: "Employee" },
        userName: String,
        text: String,
        timestamp: { type: Date, default: Date.now },
      },
    ],
  },
  { timestamps: true }
);

// Auto-update status based on scheduledAt + duration
meetingSchema.methods.computeStatus = function () {
  const now = new Date();
  const start = new Date(this.scheduledAt);
  const end = new Date(start.getTime() + this.duration * 60 * 1000);

  if (this.status === "cancelled") return "cancelled";
  if (now < start) return "upcoming";
  if (now >= start && now <= end) return "ongoing";
  return "completed";
};

const Meeting = mongoose.model("Meeting", meetingSchema);
export default Meeting;
