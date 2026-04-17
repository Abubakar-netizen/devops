import admin from "firebase-admin";
import path from "path";
import { fileURLToPath } from "url";
import FcmToken from "../Model/fcmToken.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Path to your service account key file
// You need to place your firebase-service-account.json in the server folder
const serviceAccountPath = path.join(__dirname, "..", "firebase-service-account.json");

let isFirebaseInitialized = false;

try {
  admin.initializeApp({
    credential: admin.credential.cert(serviceAccountPath),
  });
  isFirebaseInitialized = true;
  console.log("✅ Firebase Admin SDK initialized");
} catch (error) {
  console.error("❌ Firebase Admin initialization error:", error.message);
  console.log("⚠️  Push notifications will be disabled until firebase-service-account.json is provided.");
}

/**
 * Sends a push notification to all registered devices of an employee
 * @param {string} employeeId - ID of the employee
 * @param {string} title - Notification title
 * @param {string} body - Notification body
 * @param {object} data - Optional data payload
 */
export const sendPushToEmployee = async (employeeId, title, body, data = {}) => {
  if (!isFirebaseInitialized) return;

  try {
    const tokens = await FcmToken.find({ employeeId });
    if (tokens.length === 0) return;

    const messagePayloads = tokens.map((t) => ({
      notification: { title, body },
      data: {
        ...data,
      },
      android: {
        priority: "high",
        notification: {
          sound: "default",
          channelId: "default",
          clickAction: "TOP_STORY_ACTIVITY", // Generic action helper
        },
      },
      apns: {
        payload: {
          aps: {
            sound: "default",
            badge: 1,
            "content-available": 1,
          },
        },
      },
      token: t.token,
    }));

    // Send messages
    const responses = await Promise.allSettled(
      messagePayloads.map((payload) => admin.messaging().send(payload))
    );

    // Filter out invalid/expired tokens
    for (let i = 0; i < responses.length; i++) {
      if (responses[i].status === "rejected") {
        const error = responses[i].reason;
        if (
          error.code === "messaging/registration-token-not-registered" ||
          error.code === "messaging/invalid-registration-token"
        ) {
          console.log(`🗑️  Removing invalid token: ${tokens[i].token}`);
          await FcmToken.deleteOne({ _id: tokens[i]._id });
        } else {
          console.error("❌ FCM Error:", error.message);
        }
      }
    }
  } catch (error) {
    console.error("❌ Error sending push notification:", error);
  }
};
