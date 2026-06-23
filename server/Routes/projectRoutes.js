import express from "express";
import {
  createProject,
  getAllProjects,
  getTeamLeadProjects,
  updateProject,
  addDeliverable,
  updateDeliverable,
  deleteDeliverable,
  assignEmployeesToDeliverableDept,
  addMilestone,
  updateMilestone,
  deleteMilestone,
  getProjectStats,
  getEmployeeProjects,
  getProjectById,
  addProjectComment,
  deleteProjectComment,
  markProjectCommentsAsRead,
  getDetailedProjectReport,
  deleteProject,
  addSprintPhase,
  updateSprintPhase,
  deleteSprintPhase,
} from "../Controller/projectController.js";

const router = express.Router();

router.post("/projects", createProject);
router.get("/projects", getAllProjects);
router.get("/projects/tl/:teamLeadId", getTeamLeadProjects);
router.get("/projects/employee/:employeeId", getEmployeeProjects);
router.get("/projects/:projectId", getProjectById);
router.patch("/projects/:projectId", updateProject);
router.delete("/projects/:projectId", deleteProject);
router.post("/projects/:projectId/deliverables", addDeliverable);
router.patch("/projects/:projectId/deliverables/:deliverableId", updateDeliverable);
router.delete("/projects/:projectId/deliverables/:deliverableId", deleteDeliverable);
router.put("/projects/:projectId/deliverables/:deliverableId/departments/:deptId/assign", assignEmployeesToDeliverableDept);

router.post("/projects/:projectId/deliverables/:deliverableId/milestones", addMilestone);
router.patch("/projects/:projectId/deliverables/:deliverableId/milestones/:milestoneId", updateMilestone);
router.delete("/projects/:projectId/deliverables/:deliverableId/milestones/:milestoneId", deleteMilestone);
router.get("/projects/:projectId/stats", getProjectStats);
router.post("/projects/:projectId/comments", addProjectComment);
router.delete("/projects/:projectId/comments/:commentId", deleteProjectComment);
router.patch("/projects/:projectId/read-comments", markProjectCommentsAsRead);
router.get("/projects/:projectId/detailed-report", getDetailedProjectReport);
router.post("/projects/:projectId/sprint-phases", addSprintPhase);
router.patch("/projects/:projectId/sprint-phases/:phaseId", updateSprintPhase);
router.delete("/projects/:projectId/sprint-phases/:phaseId", deleteSprintPhase);

export default router;
