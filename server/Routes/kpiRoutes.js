import express from "express";
import { getKPIOverview, updateEmployeeKPI } from "../Controller/kpiController.js";

const router = express.Router();

// KPI Hub Endpoints
router.get("/overview", getKPIOverview);
router.patch("/employee/:employeeId", updateEmployeeKPI);

export default router;
