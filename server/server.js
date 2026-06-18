import express from "express";
import mongoose from "mongoose";
import cors from "cors";
import path from "path";
import { fileURLToPath } from "url";
import dns from "dns";
import os from "os";
import cron from "node-cron";
import dotenv from "dotenv";



const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Load environment variables
dotenv.config({ path: path.join(__dirname, ".env") });

import Employee from "./Model/employee.js";
import employeeRoutes from "./Routes/employeeRoutes.js";
import attendanceRoutes from "./Routes/attendanceRoutes.js";
import taskRoutes from "./Routes/taskRoutes.js";

import meetingRoutes from "./Routes/meetingRoutes.js";
import leaveRoutes from "./Routes/leaveRoutes.js";
import settingsRoutes from "./Routes/settingsRoutes.js";
import workHourRoutes from "./Routes/workHourRoutes.js";
import projectRoutes from "./Routes/projectRoutes.js";
import adminRoutes from "./Routes/adminRoutes.js";
import clientRoutes from "./Routes/clientRoutes.js";
import departmentRoutes from "./Routes/departmentRoutes.js";
import requestRoutes from "./Routes/requestRoutes.js";
import kanbanRoutes from "./Routes/kanbanRoutes.js";
import notificationRoutes from "./Routes/notificationRoutes.js";
import companyOverviewRoutes from "./Routes/companyOverviewRoutes.js";
import kpiRoutes from "./Routes/kpiRoutes.js";
import permissionRoutes from "./Routes/permissionRoutes.js";
import documentRoutes from "./Routes/documentRoutes.js";
import chatRoutes from "./Routes/chatRoutes.js";
import rosterRoutes from "./Routes/rosterRoutes.js";
import { initRealtimeService } from "./Services/zkRealtimeService.js";
import { checkAndRunShiftResets } from "./Controller/attendanceController.js";
import {
  initReportingCron,
  sendMonthlyReports,
  sendSingleReport,
} from "./Controller/mailController.js";

import { createServer } from "http";
import { Server } from "socket.io";

const app = express();
const httpServer = createServer(app);
export const API_BASE_URL = (
  process.env.API_BASE_URL ||
  "https://lightgray-falcon-903686.hostingersite.com"
).replace(/\/$/, "");

// Initialize Socket.IO with unified CORS and custom path to bypass firewall
const io = new Server(httpServer, {
  path: "/sync",
  cors: {
    origin: (origin, callback) => {
      callback(null, origin || true);
    },
    credentials: true,
    methods: ["GET", "POST", "PUT", "DELETE", "PATCH", "OPTIONS"],
  },
  transports: ["polling", "websocket"],
});
app.set("io", io);

io.on("connection", (socket) => {
  console.log(`[Socket] New connection attempt: ${socket.id} from ${socket.handshake.address}`);

  socket.on("join", (userId) => {
    if (userId) {
      socket.join(userId.toString());
    }
  });

  socket.on("meeting_join", (data) => {
    if (data.roomId) {
      socket.join(data.roomId);
      // Associate socket with user info for room tracking
      socket.userInfo = {
        userId: data.userId,
        userName: data.userName,
        socketId: socket.id,
      };

      // Notify others in the room
      socket.to(data.roomId).emit("participant_joined", {
        userId: data.userId,
        userName: data.userName,
        socketId: socket.id,
      });

      // Send the current list of participants to the new joiner
      const clients = io.sockets.adapter.rooms.get(data.roomId);
      const participants = [];
      if (clients) {
        for (const clientId of clients) {
          if (clientId !== socket.id) {
            const clientSocket = io.sockets.sockets.get(clientId);
            if (clientSocket && clientSocket.userInfo) {
              participants.push(clientSocket.userInfo);
            }
          }
        }
      }
      socket.emit("room_participants", participants);
    }
  });

  socket.on("webrtc_signal", (data) => {
    // Relay signal to specific peer
    if (data.to) {
      io.to(data.to).emit("webrtc_signal", {
        from: socket.id,
        signal: data.signal,
        userName: socket.userInfo?.userName,
      });
    }
  });

  socket.on("meeting_chat", (data) => {
    const { roomId, message } = data;
    io.to(roomId).emit("meeting_chat", message);
  });

  // Global Chat System Events
  socket.on("chat_join_room", (roomId) => {
    if (roomId) socket.join(roomId);
  });

  socket.on("chat_leave_room", (roomId) => {
    if (roomId) socket.leave(roomId);
  });

  socket.on("chat_send_message", (data) => {
    const { roomId, message } = data;
    io.to(roomId).emit("chat_receive_message", message);
  });

  socket.on("chat_typing", (data) => {
    const { roomId, userId, userName, isTyping } = data;
    socket.to(roomId).emit("chat_typing", { userId, userName, isTyping });
  });

  socket.on("meeting_transcript", (data) => {
    const { roomId, text } = data;
    socket.to(roomId).emit("meeting_transcript_sync", text);
  });

  socket.on("leave_meeting", (roomId) => {
    if (roomId) {
      socket.leave(roomId);
      socket.to(roomId).emit("participant_left", socket.id);
    }
  });

  socket.on("disconnect", () => {
    // Cleanup: notify any rooms this socket was in
    socket.rooms.forEach((roomId) => {
      socket.to(roomId).emit("participant_left", socket.id);
    });
  });
});

// Global request logger for debugging mobile connectivity
// Verbose Request Logging (Disabled for production stability)
/*
app.use((req, res, next) => {
  const now = new Date().toISOString();
  console.log(
    `[Request Log] [${now}] ${req.method} ${req.url} - Origin: ${req.headers.origin || "No Origin"} - User-Agent: ${req.headers["user-agent"]}`,
  );
  next();
});
*/

// Unified Middleware Stack
app.use(
  cors({
    origin: (origin, callback) => {
      if (!origin) return callback(null, true);
      callback(null, true);
    },
    credentials: true,
    methods: ["GET", "POST", "PUT", "DELETE", "PATCH", "OPTIONS"],
    allowedHeaders: ["Content-Type", "Authorization"],
  }),
);

app.use(express.json());

// Optimized Static Asset Serving
const staticOptions = {
  maxAge: "1d",
  etag: true,
  setHeaders: (res, path) => {
    if (path.endsWith('.html')) {
      res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
      res.setHeader('Pragma', 'no-cache');
      res.setHeader('Expires', '0');
    }
  }
};

app.use(
  "/uploads",
  express.static(path.join(__dirname, "uploads"), { maxAge: "1d" }),
);

// Manual image serving to bypass potential 422 errors
app.get("/api/uploads/:filename", (req, res) => {
  const filePath = path.join(__dirname, "uploads", req.params.filename);
  res.sendFile(filePath, (err) => {
    if (err) {
      if (err.status === 404) {
        res.status(404).send("File not found");
      } else {
        res.status(err.status || 500).send(err.message);
      }
    }
  });
});
// Middleware to normalize double /api prefixes from inconsistent frontend requests
app.use((req, res, next) => {
  if (req.url.startsWith('/api/api/')) {
    req.url = req.url.replace('/api/api/', '/api/');
  }
  next();
});

// API Routes - Registered BEFORE static files to ensure they are handled first
app.use("/service", employeeRoutes);
app.use("/service", attendanceRoutes);
app.use("/service", taskRoutes);
app.use("/service", meetingRoutes);
app.use("/service", leaveRoutes);
app.use("/service", settingsRoutes);
app.use("/service", workHourRoutes);
app.use("/service", projectRoutes);
app.use("/service", adminRoutes);
app.use("/service", clientRoutes);
app.use("/service/departments", departmentRoutes);
app.use("/service/requests", requestRoutes);
app.use("/service/kanban", kanbanRoutes);
app.use("/service/notifications", notificationRoutes);
app.use("/service/company-overview", companyOverviewRoutes);
app.use("/service/kpi", kpiRoutes); // Unified to /service/kpi
app.use("/service/permissions", permissionRoutes);
app.use("/service/documents", documentRoutes);
app.use("/service/chat", chatRoutes);
app.use("/service/roster", rosterRoutes);

// Static Asset Serving
app.use(express.static(path.join(__dirname, "../dist"), staticOptions));

// APK Download Route
app.get("/download/app", (req, res) => {
  const apkPath = path.join(
    __dirname,
    "../android/app/build/outputs/apk/debug/app-debug.apk",
  );
  res.download(apkPath, "ProductiveTimer.apk", (err) => {
    if (err) {
      console.error("[APK Download] Error:", err.message);
      res.status(404).send("APK not found. Please build the app first.");
    }
  });
});

// Static files moved after routes to avoid 404s on API calls
// app.use(express.static(path.join(__dirname, "../dist")));

// Database Connection & Admin Initialization
console.log("📡 Attempting to connect to MongoDB...");
mongoose
  .connect(process.env.DATABASE_URL || process.env.MONGODB_URL, {
    dbName: "productiveTimer", // Explicitly force the correct database
    serverSelectionTimeoutMS: 5000,
    socketTimeoutMS: 45000,
  })
  .then(async () => {
    console.log("✅ MongoDB connected successfully to Atlas");

    // Initialize ZKTeco Realtime Service with Socket.IO
    initRealtimeService(io);

    console.log("🛠 Checking for default admin 'haris'...");
    try {
      const defaultAdmin = await Employee.findOne({ username: "haris" });
      if (!defaultAdmin) {
        console.log("🆕 Admin 'haris' not found. Creating now...");
        const adminEmployee = new Employee({
          fullName: "Haris",
          username: "haris",
          password: "haris",
          designation: "Admin",
          role: "admin",
          isActive: true,
          permissions: [
            "view_dashboard",
            "view_tasks",
            "view_task_pool",
            "view_projects",
            "view_attendance",
            "view_reports",
            "view_leave",
            "view_settings",
            "manage_employees",
            "manage_projects",
            "manage_departments",
          ],
        });
        await adminEmployee.save();
        console.log("✅ Default admin 'haris' created successfully.");
      } else {
        console.log("✅ Admin 'haris' already exists in the database.");
        if (defaultAdmin.role !== "admin") {
          defaultAdmin.role = "admin";
          await defaultAdmin.save();
          console.log("✅ Admin role verified.");
        }
      }
    } catch (initErr) {
      console.error("❌ Error during admin initialization:", initErr.message);
    }
    // Initialize Monthly Reporting Crons
    initReportingCron();
  })
  .catch((err) => {
    console.error("❌ MongoDB connection error details:");
    console.error("Error Name:", err.name);
    console.error("Error Message:", err.message);
    if (
      err.message.includes("IP not whitelisted") ||
      err.name.includes("MongooseServerSelectionError")
    ) {
      console.error(
        "👉 ACTION REQUIRED: Ensure Hostinger's IP is whitelisted in MongoDB Atlas (or set to 0.0.0.0/0)",
      );
    }
  });

// Sync Biometric Data from Admin Laptop
app.post("/api/attendance/sync-machine", async (req, res) => {
  try {
    const { logs } = req.body; // Array of { userId, timestamp }
    if (!logs || !Array.isArray(logs)) {
      return res.status(400).json({ message: "Invalid logs format" });
    }

    const { getTodayStart } = await import("./utils/dateUtils.js");
    const Attendance = (await import("./Model/attendance.js")).default;
    const Employee = (await import("./Model/employee.js")).default;

    let updatedCount = 0;
    let createdCount = 0;

    for (const log of logs) {
      const logDate = new Date(log.timestamp);
      const dayStart = new Date(logDate);
      dayStart.setHours(0, 0, 0, 0);

      // Find employee by their machine ID (deviceUserId)
      const emp = await Employee.findOne({
        deviceUserId: log.userId.toString(),
      });
      if (!emp) continue;

      let attendance = await Attendance.findOne({
        employee: emp._id,
        date: dayStart,
      });

      if (!attendance) {
        const Roster = (await import("./Model/roster.js")).default;
        const rosterToday = await Roster.findOne({ employee: emp._id, date: dayStart });
        const reqHours = rosterToday && rosterToday.requiredHours ? rosterToday.requiredHours : (emp.currentDailyRequiredHours || 8);
        
        // Create new record for the machine punch
        attendance = new Attendance({
          employee: emp._id,
          date: dayStart,
          firstCheckIn: logDate,
          lastMachinePunch: logDate,
          productiveDuration: 900, // Bonus
          status: "working",
          lastStatusChange: logDate,
          requiredHours: reqHours,
        });
        await attendance.save();
        createdCount++;
      } else {
        // Smart Consolidation: Take the EARLIEST punch
        const currentFirst = new Date(attendance.firstCheckIn);
        let changed = false;

        if (logDate < currentFirst) {
          attendance.firstCheckIn = logDate;
          changed = true;
        }

        // Always update last machine punch for audit
        attendance.lastMachinePunch = logDate;

        if (changed) {
          // Recalculate workDuration if firstCheckIn changed
          const now = attendance.lastCheckOut
            ? new Date(attendance.lastCheckOut)
            : new Date();
          attendance.workDuration = Math.max(
            0,
            (now.getTime() - attendance.firstCheckIn.getTime()) / 1000,
          );
          await attendance.save();
          updatedCount++;
        } else {
          await attendance.save();
        }
      }
    }

    res.json({ message: "Sync complete", updatedCount, createdCount });
  } catch (err) {
    console.error("Sync error:", err);
    res.status(500).json({ message: "Sync failed", error: err.message });
  }
});

// Simple debug route to confirm the API is working
app.get("/api/test-connection", (req, res) => {
  const io = req.app.get("io");
  res.json({ 
    message: "API is active and reachable", 
    timestamp: new Date(),
    socketInitialized: !!io,
    socketClients: io ? io.sockets.size : 0
  });
});

app.get("/api/debug-meetings", async (req, res) => {
  try {
    const Meeting = (await import("./Model/meeting.js")).default;
    const Task = (await import("./Model/task.js")).default;
    const meetings = await Meeting.find();
    const tasks = await Task.find();
    const employees = await Employee.find({}, "fullName role email");
    const collections = await mongoose.connection.db
      .listCollections()
      .toArray();

    const fs = (await import("fs")).default;
    const path = (await import("path")).default;
    const uploadPath = path.join(process.cwd(), "server", "uploads");
    const uploadExists = fs.existsSync(uploadPath);
    const uploadFiles = uploadExists ? fs.readdirSync(uploadPath) : [];

    res.json({
      count: meetings.length,
      taskCount: tasks.length,
      employees,
      uploadDir: {
        path: uploadPath,
        exists: uploadExists,
        count: uploadFiles.length,
        files: uploadFiles.slice(0, 10),
      },
      distDir: {
        path: path.join(process.cwd(), "dist"),
        exists: fs.existsSync(path.join(process.cwd(), "dist")),
        files: fs.existsSync(path.join(process.cwd(), "dist"))
          ? fs.readdirSync(path.join(process.cwd(), "dist"))
          : [],
      },
      database: mongoose.connection.name,
      host: mongoose.connection.host,
      collections: collections.map((c) => c.name),
      meetings,
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.get("/api/admin/fix-roles", async (req, res) => {
  try {
    const Employee = (await import("./Model/employee.js")).default;
    const result = await Employee.updateMany(
      { designation: { $regex: /admin/i }, role: { $exists: false } },
      { $set: { role: "admin" } },
    );
    // Also ensure existing 'admin' role accounts have it set even if role exists but is wrong
    const result2 = await Employee.updateMany(
      { designation: { $regex: /admin/i } },
      { $set: { role: "admin" } },
    );
    res.json({ message: "Roles fixed!", result, result2 });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.get("/api/create-test-meeting", async (req, res) => {
  try {
    const Meeting = (await import("./Model/meeting.js")).default;
    const Employee = (await import("./Model/employee.js")).default;

    const admin = await Employee.findOne({ role: "admin" });
    if (!admin)
      return res
        .status(404)
        .json({ error: "No admin found to organize meeting" });

    const meeting = new Meeting({
      title: "MANUAL TEST MEETING",
      description: "This was created manually via API to test display.",
      scheduledAt: new Date(Date.now() + 3600000), // 1 hour from now
      duration: 30,
      organizer: admin._id,
      attendees: [],
      roomId: "test-" + Math.random().toString(36).substring(7),
      status: "upcoming",
    });

    await meeting.save();
    res.json({ message: "Test meeting created!", meeting });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Manual endpoint to forcefully create the haris admin account and see any errors
app.get("/api/admin/create-haris", async (req, res) => {
  try {
    const Employee = (await import("./Model/employee.js")).default;
    let admin = await Employee.findOne({ username: "haris" });
    if (admin) {
      return res.json({
        message: "Admin 'haris' already exists in the database.",
        admin,
      });
    }

    admin = new Employee({
      fullName: "Haris",
      username: "haris",
      password: "haris",
      designation: "Admin",
      role: "admin",
      isActive: true,
      permissions: [
        "view_dashboard",
        "view_tasks",
        "view_task_pool",
        "view_projects",
        "view_attendance",
        "view_reports",
        "view_leave",
        "view_settings",
        "manage_employees",
        "manage_projects",
        "manage_departments",
      ],
    });
    await admin.save();
    res.json({
      message: "Successfully created the 'haris' admin account!",
      admin,
    });
  } catch (error) {
    res
      .status(500)
      .json({
        message: "Failed to create admin",
        error: error.message,
        stack: error.stack,
      });
  }
});

// Health Check & Diagnostics
app.get("/api/health", (req, res) => {
  const dbStatus = mongoose.connection.readyState;
  const statusMap = {
    0: "disconnected",
    1: "connected",
    2: "connecting",
    3: "disconnecting",
  };

  res.json({
    status: "online",
    database: {
      connection: statusMap[dbStatus] || "unknown",
      dbName: mongoose.connection.name,
      host: mongoose.connection.host,
    },
    environment: process.env.NODE_ENV,
    timestamp: new Date(),
  });
});

// Test Trigger for Monthly Reporting
app.get("/api/admin/test-monthly-report", async (req, res) => {
  try {
    const { id } = req.query;
    if (id) {
      // Synchronous single report for debugging
      const result = await sendSingleReport(id);
      return res.json(result);
    }
    // Background full batch run
    sendMonthlyReports();
    res.json({
      message:
        "Monthly report generation triggered in background. Check server logs.",
    });
  } catch (err) {
    console.error("[Test] Error:", err.message);
    res
      .status(500)
      .json({ message: "Error triggering reports", error: err.message });
  }
});

// Schedule hourly shift attendance reset check
cron.schedule("0 * * * *", () => {
  console.log("Checking for scheduled shift attendance resets...");
  checkAndRunShiftResets();
});

// Periodic Biometric Poll (Every 15 minutes)
// This catches any punches missed by the real-time service
cron.schedule("*/15 * * * *", async () => {
  try {
    const { pollMachineAttendance } =
      await import("./Controller/attendanceController.js");
    await pollMachineAttendance(app);
  } catch (err) {
    console.error("[Cron] Error in Biometric Poll:", err);
  }
});

// Periodic Subscription Task Progression Check (Every 5 minutes)
cron.schedule("*/5 * * * *", async () => {
  try {
    const { checkSubscriptionProgressions } =
      await import("./Controller/taskController.js");
    await checkSubscriptionProgressions(app);
  } catch (err) {
    console.error("[Cron] Error in Subscription Progression Check:", err);
  }
});

// Namaz Time Broadcast (Every minute check)
cron.schedule("* * * * *", async () => {
  try {
    const Settings = (await import("./Model/settings.js")).default;
    const settings = await Settings.findOne({ effectiveTo: null });
    if (!settings || !settings.namazTime) return;

    const now = new Date();
    const currentTime = now.toLocaleTimeString("en-GB", {
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
    });

    const io = app.get("io");
    if (!io) return;

    // TARGETED TRIGGER: We skip global broadcast to avoid "madness" (interrupting everyone at random times).
    // The frontend Dashboard.jsx now handles the local time trigger based on its own timezone and status.
    /*
    if (settings.namazSettings && settings.namazSettings.length > 0) {
      for (const namaz of settings.namazSettings) {
        if (currentTime === namaz.time) {
          console.log(`[Cron] Namaz Time Triggered (Multiple): ${currentTime}, Duration: ${namaz.duration}`);
          io.emit("namaz_start", {
            time: namaz.time,
            duration: namaz.duration
          });
        }
      }
    } else if (settings.namazTime && currentTime === settings.namazTime) {
      // Fallback to legacy single time
      console.log(`[Cron] Namaz Time Triggered (Legacy): ${currentTime}`);
      io.emit("namaz_start", {
        time: settings.namazTime,
        duration: settings.namazDuration || 900
      });
    }
    */
  } catch (err) {
    console.error("[Cron] Error in Namaz trigger:", err);
  }
});

// Serve static files from the React app
// Static serving moved to top

// The "catchall" handler: for any request that doesn't
// match one above, send back React's index.html file.
app.get("/*any", (req, res) => {
  res.setHeader("Cache-Control", "no-cache, no-store, must-revalidate");
  const indexPath = path.join(__dirname, "../dist/index.html");
  
  res.sendFile(indexPath, (err) => {
    if (err) {
      console.error("[Server] Error sending index.html:", err.message);
      // If index.html is missing (e.g. during build), send a simple fallback
      res.status(200).send("<html><body><h1>Loading...</h1><script>location.reload()</script></body></html>");
    }
  });
});

const PORT = process.env.TEST_PORT || process.env.PORT || 5000;

// Resolve local IP dynamically
const networkInterfaces = os.networkInterfaces();
const localIp =
  Object.values(networkInterfaces)
    .flat()
    .find((iface) => iface.family === "IPv4" && !iface.internal)?.address ||
  "localhost";

httpServer.listen(PORT, "0.0.0.0", () =>
  console.log(
    `✅ ${process.env.TEST_PORT ? "TEST" : "PRODUCTION"} Server running on http://${localIp}:${PORT} (Socket.IO Enabled)`,
  ),
);

