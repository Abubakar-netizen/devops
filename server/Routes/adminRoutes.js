import express from "express";
import {
    getPendingReviews,
    getPendingIdleRequests,
    approveIdleRequest,
    getIdleHistory,
    forceReload,
    getSystemSettings,
    updateSystemSettings
} from "../Controller/adminController.js";

const router = express.Router();

router.get("/admin/pending-reviews", getPendingReviews);
router.get("/admin/idle/pending", getPendingIdleRequests);
router.post("/admin/idle/approve/:idleId", approveIdleRequest);
router.get("/admin/idle/history/:employeeId", getIdleHistory);
router.post("/admin/force-reload", forceReload);

// System Settings
router.get("/admin/settings", getSystemSettings);
router.post("/admin/settings", updateSystemSettings);

export default router;
