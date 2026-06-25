import GeneralRequest from "../Model/GeneralRequest.js";
import Employee from "../Model/employee.js";
import Department from "../Model/department.js";

export const createRequest = async (req, res) => {
    try {
        const { employeeId, type, subject, description, priority } = req.body;

        const newRequest = new GeneralRequest({
            employee: employeeId,
            type,
            subject,
            description,
            priority,
        });

        await newRequest.save();

        // Use Socket.io to notify admins (optional but good)
        const io = req.app.get("io");
        if (io) {
            io.emit("new_general_request", { requestId: newRequest._id });
        }

        res.status(201).json({ message: "Request submitted successfully", request: newRequest });
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
};

export const getEmployeeRequests = async (req, res) => {
    try {
        const { employeeId } = req.params;
        const requests = await GeneralRequest.find({ employee: employeeId }).sort({ createdAt: -1 });
        res.status(200).json(requests);
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
};

export const getAllRequests = async (req, res) => {
    try {
        const { userId } = req.query;
        let filter = {};

        if (userId) {
            const currentUser = await Employee.findById(userId).populate("department");
            if (currentUser) {
                const role = (currentUser.role || "").toLowerCase();
                const designation = (currentUser.designation || "").toLowerCase().replace(/\s+/g, "");
                const isSuperAdmin = role === "superadmin" || designation === "superadmin";

                if (!isSuperAdmin) {
                    const permissions = currentUser.permissions || [];
                    const hasNewPerms = permissions.some(p => p.startsWith("requests:"));
                    let canViewAll = false;
                    let canViewOwn = false;

                    if (hasNewPerms) {
                        canViewAll = permissions.some(p => p.startsWith("requests:view:all_dept") || p.startsWith("requests:action:all_dept"));
                        canViewOwn = permissions.some(p => p.startsWith("requests:view:own_dept") || p.startsWith("requests:action:own_dept"));
                    } else {
                        canViewAll = permissions.includes("manage_requests") || role === "admin";
                    }

                    if (!canViewAll) {
                        const managedDepts = await Department.find({ head: userId });
                        const hasOwnDept = managedDepts.length > 0 || canViewOwn;
                        if (hasOwnDept) {
                            let deptIds = [];
                            if (managedDepts.length > 0) {
                                deptIds = managedDepts.map(d => d._id);
                            } else if (currentUser.department) {
                                deptIds = [currentUser.department];
                            }
                            if (deptIds.length > 0) {
                                const deptEmployees = await Employee.find({ department: { $in: deptIds } }).select("_id");
                                filter = { employee: { $in: deptEmployees.map(e => e._id) } };
                            }
                        } else {
                            filter = { employee: currentUser._id };
                        }
                    }
                }
            }
        }

        const requests = await GeneralRequest.find(filter)
            .populate("employee", "fullName department role")
            .sort({ createdAt: -1 });
        res.status(200).json(requests);
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
};

export const updateRequestStatus = async (req, res) => {
    try {
        const { requestId } = req.params;
        const { status, feedback, adminId } = req.body;

        const request = await GeneralRequest.findById(requestId);
        if (!request) return res.status(404).json({ message: "Request not found" });

        request.status = status;
        request.feedback = feedback;
        request.processedBy = adminId;
        request.processedAt = new Date();

        await request.save();

        // Notify employee via socket
        const io = req.app.get("io");
        if (io) {
            io.emit("request_status_update", {
                employeeId: request.employee.toString(),
                status: status,
                type: request.type
            });
        }

        res.status(200).json({ message: `Request ${status.toLowerCase()} successfully`, request });
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
};

export const deleteRequest = async (req, res) => {
    try {
        const { requestId } = req.params;
        const request = await GeneralRequest.findByIdAndDelete(requestId);
        if (!request) return res.status(404).json({ message: "Request not found" });

        res.status(200).json({ message: "Request deleted successfully" });
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
};
