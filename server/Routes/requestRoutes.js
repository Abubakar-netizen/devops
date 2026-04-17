import express from "express";
import {
    createRequest,
    getEmployeeRequests,
    getAllRequests,
    updateRequestStatus,
    deleteRequest,
} from "../Controller/requestController.js";

const router = express.Router();

router.post("/submit", createRequest);
router.get("/employee/:employeeId", getEmployeeRequests);
router.get("/all", getAllRequests);
router.patch("/:requestId/status", updateRequestStatus);
router.delete("/:requestId", deleteRequest);

export default router;
