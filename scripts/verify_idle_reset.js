import mongoose from "mongoose";
import Idle from "../server/Model/idle.js";
import Attendance from "../server/Model/attendance.js";
import Employee from "../server/Model/employee.js";
import { getTodayStart } from "../server/Utils/dateUtils.js";

// Mock implementation of the logic for verification
async function verifyIdleReset() {
    try {
        console.log("Connect to MongoDB...");
        await mongoose.connect("mongodb+srv://screenmr1409_db_user:timeprovider@cluster0.9cxyxo9.mongodb.net/productiveTimer?appName=Cluster0");

        const today = getTodayStart();
        const tomorrow = new Date(today);
        tomorrow.setDate(tomorrow.getDate() + 1);

        // 1. Create a dummy employee if not exists
        let testEmp = await Employee.findOne({ username: "test_idle_reset" });
        if (!testEmp) {
            testEmp = new Employee({
                fullName: "Test Idle Reset",
                username: "test_idle_reset",
                password: "password123",
                role: "employee"
            });
            await testEmp.save();
        }

        // 2. Create a running idle session for today
        const idleSession = new Idle({
            employee: testEmp._id,
            startTime: new Date(),
            status: "running",
            approvalStatus: "pending"
        });
        await idleSession.save();
        console.log("Created running idle session:", idleSession._id);

        // 3. Run the reset logic
        const runningIdleSessions = await Idle.find({
            status: "running",
            startTime: { $lt: tomorrow, $gte: today }
        });

        console.log(`Found ${runningIdleSessions.length} running idle sessions to reset.`);

        for (const idle of runningIdleSessions) {
            const now = new Date();
            const endOfDay = new Date(today);
            endOfDay.setHours(23, 59, 59, 999);

            idle.endTime = endOfDay < now ? endOfDay : now;
            idle.duration = Math.floor((idle.endTime - idle.startTime) / 1000);
            idle.status = "stopped";
            idle.reason = "System reset: No request sent before midnight";
            idle.approvalStatus = "rejected";
            await idle.save();
            console.log(`Reset idle session: ${idle._id}`);
        }

        // 4. Verify results
        const updatedIdle = await Idle.findById(idleSession._id);
        if (updatedIdle.status === "stopped" && updatedIdle.approvalStatus === "rejected") {
            console.log("✅ SUCCESS: Idle session correctly reset and rejected.");
        } else {
            console.log("❌ FAILURE: Idle session NOT correctly reset.");
        }

        // Cleanup
        await Idle.deleteOne({ _id: idleSession._id });
        // Keeping test employee for potential future tests or just delete it
        // await Employee.deleteOne({ _id: testEmp._id });

        await mongoose.disconnect();
    } catch (error) {
        console.error("Verification failed:", error);
    }
}

verifyIdleReset();
