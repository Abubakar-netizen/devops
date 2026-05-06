import express from "express";
import { getManageableEmployees, updateEmployeePermissions } from "../Controller/permissionController.js";

const router = express.Router();

router.get("/manageable/:userId", getManageableEmployees);
router.post("/update", updateEmployeePermissions);

export default router;
