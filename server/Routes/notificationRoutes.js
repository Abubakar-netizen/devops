import express from "express";
import FcmToken from "../Model/fcmToken.js";

const router = express.Router();

/**
 * Register or update an FCM token for an employee
 */
router.post("/register-token", async (req, res) => {
  const { employeeId, token, platform } = req.body;

  if (!employeeId || !token) {
    return res.status(400).json({ message: "Employee ID and token are required" });
  }

  try {
    // Update or create the token entry
    await FcmToken.findOneAndUpdate(
      { employeeId, token },
      { employeeId, token, platform: platform || "android", lastUpdated: new Date() },
      { upsert: true, new: true }
    );

    res.status(200).json({ message: "Token registered successfully" });
  } catch (error) {
    console.error("❌ Error registering FCM token:", error);
    res.status(500).json({ message: "Server error" });
  }
});

/**
 * Remove an FCM token (e.g. on logout)
 */
router.post("/deregister-token", async (req, res) => {
  const { token } = req.body;

  if (!token) {
    return res.status(400).json({ message: "Token is required" });
  }

  try {
    await FcmToken.deleteOne({ token });
    res.status(200).json({ message: "Token removed" });
  } catch (error) {
    console.error("❌ Error deregistering FCM token:", error);
    res.status(500).json({ message: "Server error" });
  }
});

export default router;
