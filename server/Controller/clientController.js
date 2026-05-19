import Client from "../Model/client.js";
import Project from "../Model/project.js";
import Task from "../Model/task.js";

export const createClient = async (req, res) => {
    try {
        const { name, companyName, email, contactNumber, address, intelligence, createdBy } = req.body;
        const client = new Client({
            name,
            companyName,
            email,
            contactNumber,
            address,
            intelligence,
            createdBy,
        });
        await client.save();
        res.status(201).json({ message: "Client profile initialized successfully", client });
    } catch (error) {
        res.status(500).json({ message: "Server error during client initialization", error: error.message });
    }
};

export const getAllClients = async (req, res) => {
    try {
        const clients = await Client.find().populate("createdBy", "fullName").sort({ createdAt: -1 }).lean();

        const clientsWithCounts = await Promise.all(clients.map(async (c) => {
            const projectCount = await Project.countDocuments({ client: c._id });
            const activeProjectCount = await Project.countDocuments({ client: c._id, status: 'active' });
            return { ...c, projectCount, activeProjectCount };
        }));

        res.json(clientsWithCounts);
    } catch (error) {
        res.status(500).json({ message: "Server error", error: error.message });
    }
};

export const updateClient = async (req, res) => {
    try {
        const client = await Client.findByIdAndUpdate(req.params.clientId, req.body, { new: true });
        if (!client) return res.status(404).json({ message: "Client profile not found" });
        res.json({ message: "Client profile updated", client });
    } catch (error) {
        res.status(500).json({ message: "Server error", error: error.message });
    }
};

export const deleteClient = async (req, res) => {
    try {
        const client = await Client.findByIdAndDelete(req.params.clientId);
        if (!client) return res.status(404).json({ message: "Client profile not found" });
        res.json({ message: "Client profile archived and removed" });
    } catch (error) {
        res.status(500).json({ message: "Server error", error: error.message });
    }
};

export const getClientDetails = async (req, res) => {
    try {
        const client = await Client.findById(req.params.clientId).populate("createdBy", "fullName");
        if (!client) return res.status(404).json({ message: "Client profile not found" });

        const projects = await Project.find({ client: client._id });
        const projectIds = projects.map(p => p._id);

        // "Special Tasks" = related to client but NOT associated with any Project
        const specialTasks = await Task.find({
            client: client._id,
            $or: [{ project: { $exists: false } }, { project: null }]
        }).populate("employee", "fullName profilePicture");

        const allTasks = await Task.find({
            $or: [
                { client: client._id },
                { project: { $in: projectIds } }
            ]
        }).populate("employee", "fullName profilePicture").populate("project", "name");

        res.json({ client, projects, specialTasks, allTasks });
    } catch (error) {
        // Log to file for debugging
        try {
            const fs = await import('fs');
            fs.appendFileSync('error_log.txt', `${new Date().toISOString()} - GET /clients/${req.params.clientId} - ${error.stack}\n`);
        } catch (e) { }
        res.status(500).json({ message: "Server error", error: error.message });
    }
};
export const getClientReport = async (req, res) => {
    try {
        const clientId = req.params.clientId;
        const client = await Client.findById(clientId).populate("createdBy", "fullName");
        if (!client) return res.status(404).json({ message: "Client not found" });

        const projects = await Project.find({ client: clientId }).populate("members", "fullName designation");
        const projectIds = projects.map(p => p._id);

        const tasks = await Task.find({
            $or: [
                { project: { $in: projectIds } },
                { client: clientId }
            ]
        }).populate({
            path: "employee",
            select: "fullName profilePicture department",
            populate: {
                path: "department",
                select: "name"
            }
        });

        // Aggregated Performance Statistics
        const totalProjects = projects.length;
        const activeProjects = projects.filter(p => p.status === 'active').length;
        const totalTasks = tasks.length;
        const completedTasks = tasks.filter(t => t.status === 'Completed').length;
        const totalWorkedSeconds = tasks.reduce((acc, t) => acc + (t.totalWorkedSeconds || 0), 0);

        // Distribution per project
        const projectBreakdown = projects.map(p => {
            const pTasks = tasks.filter(t => String(t.project) === String(p._id));
            const pSeconds = pTasks.reduce((acc, t) => acc + (t.totalWorkedSeconds || 0), 0);
            return {
                _id: p._id,
                name: p.name,
                status: p.status,
                progress: p.milestones?.length > 0
                    ? Math.round(p.milestones.reduce((acc, m) => acc + (m.progress || 0), 0) / p.milestones.length)
                    : 0,
                taskVolume: pTasks.length,
                completedTaskVolume: pTasks.filter(t => t.status === 'Completed').length,
                hoursInvested: (pSeconds / 3600).toFixed(1)
            };
        });

        // Team load contribution for this client
        const teamStats = {};
        const departmentStats = {};

        tasks.forEach(t => {
            if (t.employee) {
                const eid = String(t.employee._id);
                if (!teamStats[eid]) {
                    teamStats[eid] = {
                        name: t.employee.fullName,
                        totalTasks: 0,
                        completedTasks: 0,
                        seconds: 0
                    };
                }
                teamStats[eid].totalTasks++;
                if (t.status === 'Completed') teamStats[eid].completedTasks++;
                teamStats[eid].seconds += (t.totalWorkedSeconds || 0);

                const deptName = t.employee.department?.name || 'Unassigned';
                if (!departmentStats[deptName]) {
                    departmentStats[deptName] = {
                        name: deptName,
                        seconds: 0
                    };
                }
                departmentStats[deptName].seconds += (t.totalWorkedSeconds || 0);
            }
        });

        res.json({
            clientIdentity: {
                name: client.name,
                company: client.companyName,
                email: client.email,
                phone: client.contactNumber,
                address: client.address,
                status: client.status,
                intelligence: client.intelligence,
                joined: client.createdAt
            },
            enterpriseStats: {
                totalProjects,
                activeProjects,
                totalTasks,
                completedTasks,
                totalManHours: (totalWorkedSeconds / 3600).toFixed(1),
                avgProjectHealth: totalProjects > 0 ? (projectBreakdown.reduce((acc, p) => acc + p.progress, 0) / totalProjects).toFixed(1) : 0,
                teamReach: Object.keys(teamStats).length
            },
            projectBreakdown,
            departmentAllocation: Object.values(departmentStats).sort((a, b) => b.seconds - a.seconds).map(s => ({
                name: s.name,
                hours: (s.seconds / 3600).toFixed(1)
            })),
            resourceAllocation: Object.values(teamStats).sort((a, b) => b.seconds - a.seconds).map(s => ({
                ...s,
                hours: (s.seconds / 3600).toFixed(1)
            })),
            allTasks: tasks.map(t => ({
                _id: t._id,
                title: t.title,
                status: t.status,
                description: t.description,
                submissionLink: t.submissionLink,
                submissionComment: t.submissionComment,
                feedback: t.feedback,
                progress: t.progress,
                wasOriginallyLate: t.wasOriginallyLate,
                employee: t.employee ? {
                    _id: t.employee._id,
                    fullName: t.employee.fullName,
                    profilePicture: t.employee.profilePicture,
                    department: t.employee.department?.name || 'Unassigned'
                } : null,
                project: projects.find(p => String(p._id) === String(t.project))?.name || 'Special Task',
                hours: (t.totalWorkedSeconds / 3600).toFixed(1),
                date: t.date
            }))
        });
    } catch (error) {
        res.status(500).json({ message: "Enterprise aggregation failure", error: error.message });
    }
};
