import Employee from "../Model/employee.js";
import Task from "../Model/task.js";
import Project from "../Model/project.js";
import Department from "../Model/department.js";
import Attendance from "../Model/attendance.js";
import { getTodayStart } from "../utils/dateUtils.js";

export const getKPIOverview = async (req, res) => {
    try {
        const todayStart = getTodayStart();

        // 1. Fetch All Core Data
        const [employees, allTasks, allProjects, allDepartments, todayAttendance] = await Promise.all([
            Employee.find().select("-password").populate("department").lean(),
            Task.find().select("status employees project").lean(),
            Project.find().select("name members status").lean(),
            Department.find().select("name").lean(),
            Attendance.find({ date: todayStart }).select("employee status").lean()
        ]);

        const totalMembers = employees.length;
        const activeStatuses = ["working", "break", "idle", "namaz", "WFH"];
        const activeNowCount = todayAttendance.filter(a => activeStatuses.includes(a.status)).length;
        const onLeaveCount = todayAttendance.filter(a => a.status === "leave" || a.status === "absent").length;

        // 1.5. Pre-group tasks by employee for performance
        const tasksByEmployee = {};
        allTasks.forEach(task => {
            (task.employees || []).forEach(empRef => {
                const empId = (empRef._id || empRef).toString();
                if (!tasksByEmployee[empId]) tasksByEmployee[empId] = [];
                tasksByEmployee[empId].push(task);
            });
        });

        // 2. Enrich Employees with Dynamic Metrics
        const enrichedEmployees = employees.map(emp => {
            const empIdStr = emp._id.toString();

            // Calculate Task completion % from pre-grouped map
            const empTasks = tasksByEmployee[empIdStr] || [];
            const completedTasks = empTasks.filter(t => t.status === "Completed").length;
            const taskCompletionRate = empTasks.length > 0 
                ? Math.round((completedTasks / empTasks.length) * 100) 
                : 0;

            // Resolve Current Project (Latest active project they are a member of)
            const currentProject = allProjects.find(p => 
                p.status === "active" && 
                p.members?.some(m => (m._id || m).toString() === empIdStr)
            );

            return {
                ...emp,
                taskCompletionRate,
                currentProjectName: currentProject ? currentProject.name : "N/A"
            };
        });

        // 3. Stats for Cards
        const topPerformers = enrichedEmployees.filter(e => (e.overallScore || 0) >= 8).length;
        const promotionReadyCount = enrichedEmployees.filter(e => e.promotionReady).length;
        const highRiskCount = enrichedEmployees.filter(e => e.riskLevel === "High").length;

        // 4. Department Breakdown
        const departmentBreakdown = allDepartments.map(dept => {
            const deptEmps = enrichedEmployees.filter(e => e.department && e.department._id?.toString() === dept._id.toString());
            const activeInDept = todayAttendance.filter(a => 
                deptEmps.some(e => e._id.toString() === a.employee.toString()) && activeStatuses.includes(a.status)
            ).length;
            
            const avgPerf = deptEmps.length > 0 
                ? (deptEmps.reduce((acc, curr) => acc + (curr.overallScore || 0), 0) / deptEmps.length).toFixed(1)
                : 0;

            return {
                name: dept.name,
                headcount: deptEmps.length,
                active: activeInDept,
                avgPerformance: avgPerf
            };
        });

        // 5. Performance Tier Breakdown
        const tiers = {
            top: enrichedEmployees.filter(e => (e.overallScore || 0) >= 8).length,
            average: enrichedEmployees.filter(e => (e.overallScore || 0) >= 5 && (e.overallScore || 0) < 8).length,
            needsAttention: enrichedEmployees.filter(e => (e.overallScore || 0) < 5).length
        };

        const tierBreakdown = [
            { tier: "Top Performer", threshold: "Score \u2265 8", count: tiers.top, percent: totalMembers > 0 ? ((tiers.top / totalMembers) * 100).toFixed(1) : 0 },
            { tier: "Average", threshold: "Score 5-7", count: tiers.average, percent: totalMembers > 0 ? ((tiers.average / totalMembers) * 100).toFixed(1) : 0 },
            { tier: "Needs Attention", threshold: "Score < 5", count: tiers.needsAttention, percent: totalMembers > 0 ? ((tiers.needsAttention / totalMembers) * 100).toFixed(1) : 0 }
        ];

        // 6. Skill Distribution
        const skillMap = {};
        enrichedEmployees.forEach(emp => {
            (emp.techStack || []).forEach(skill => {
                skillMap[skill] = (skillMap[skill] || 0) + 1;
            });
        });

        const skillDistribution = Object.keys(skillMap).map(skill => ({
            domain: skill,
            practitioners: skillMap[skill],
            coverage: totalMembers > 0 ? ((skillMap[skill] / totalMembers) * 100).toFixed(1) : 0
        })).sort((a, b) => b.practitioners - a.practitioners).slice(0, 8); // Top 8 skills

        res.status(200).json({
            success: true,
            summary: {
                totalMembers,
                activeNow: activeNowCount,
                topPerformers,
                promotionReady: promotionReadyCount,
                highRisk: highRiskCount,
                onLeave: onLeaveCount
            },
            departmentBreakdown,
            tierBreakdown,
            skillDistribution,
            employees: enrichedEmployees
        });

    } catch (error) {
        console.error("Error in getKPIOverview:", error);
        res.status(500).json({ success: false, message: "Internal server error" });
    }
};

export const updateEmployeeKPI = async (req, res) => {
    try {
        const { employeeId } = req.params;
        const updateData = req.body;

        const employee = await Employee.findByIdAndUpdate(
            employeeId,
            { $set: updateData },
            { new: true }
        ).select("-password");

        if (!employee) {
            return res.status(404).json({ success: false, message: "Employee not found" });
        }

        res.status(200).json({
            success: true,
            message: "Employee performance updated successfully",
            employee
        });

    } catch (error) {
        console.error("Error in updateEmployeeKPI:", error);
        res.status(500).json({ success: false, message: "Internal server error" });
    }
};
