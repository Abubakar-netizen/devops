import express from "express";
import {
    createDepartment,
    getAllDepartments,
    getDepartmentById,
    updateDepartment,
    deleteDepartment,
    addMembersToDepartment,
    removeMembersFromDepartment,
    getDepartmentMembers,
    getDepartmentProjects,
} from "../Controller/departmentController.js";

const router = express.Router();

router.post("/", createDepartment);
router.get("/", getAllDepartments);
router.get("/:id", getDepartmentById);
router.put("/:id", updateDepartment);
router.delete("/:id", deleteDepartment);

// Member Management
router.post("/:id/members", addMembersToDepartment);
router.delete("/:id/members", removeMembersFromDepartment);
router.get("/:id/members", getDepartmentMembers);
router.get("/:id/projects", getDepartmentProjects);

export default router;
