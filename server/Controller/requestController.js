import GeneralRequest from "../Model/GeneralRequest.js";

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
        const requests = await GeneralRequest.find()
            .populate("employee", "name department role")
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
