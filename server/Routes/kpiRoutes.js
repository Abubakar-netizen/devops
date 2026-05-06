import express from "express";
import { getKPIOverview, updateEmployeeKPI } from "../Controller/kpiController.js";

const router = express.Router();

// KPI Hub Endpoints
router.get("/kpi/overview", getKPIOverview);
router.patch("/kpi/employee/:employeeId", updateEmployeeKPI);

export default router;
