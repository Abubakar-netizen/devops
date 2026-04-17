import mongoose from "mongoose";

const fcmTokenSchema = new mongoose.Schema({
  employeeId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "Employee",
    required: true,
  },
  token: {
    type: String,
    required: true,
  },
  platform: {
    type: String,
    enum: ["android", "ios", "web"],
    default: "android",
  },
  lastUpdated: {
    type: Date,
    default: Date.now,
  },
});

// One token per employee for now, or you can allow multiple devices
fcmTokenSchema.index({ employeeId: 1, token: 1 }, { unique: true });

const FcmToken = mongoose.model("FcmToken", fcmTokenSchema);
export default FcmToken;
