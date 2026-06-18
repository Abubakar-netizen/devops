import express from "express";
import {
  createTask,
  createManualTask,
  getEmployeeTasks,
  getTaskById,
  updateTask,
  startTask,
  stopTask,
  reviewTask,
  addTaskComment,
  deleteTaskComment,
  markTaskCommentsAsRead,
  deleteTask,
  adminUpdateTask,
  getMilestoneTasks,
  getProjectTasks,
  claimPoolTask,
  getPoolTasks,
  approveSelfAssignedTask,
  getTasksWaitingApproval,
  createSelfAssignedTask,
  rejectSelfAssignedTask,
  createBulkTasks,
  getAllActiveTasks,
  importTasksCsv,
} from "../Controller/taskController.js";


const router = express.Router();

router.post("/tasks", createTask);
router.post("/tasks/manual", createManualTask);
router.post("/tasks/bulk", createBulkTasks);
router.post("/tasks/import-csv", importTasksCsv);
router.get("/tasks/all/active", getAllActiveTasks);
router.get("/tasks/pool", getPoolTasks);
router.get("/tasks/:employeeId", getEmployeeTasks);
router.get("/tasks/project/:projectId", getProjectTasks);
router.get("/tasks/milestone/:projectId/:milestoneId", getMilestoneTasks);
router.get("/tasks/single/:taskId", getTaskById);
router.patch("/tasks/:taskId", updateTask);
router.patch("/tasks/admin/:taskId", adminUpdateTask);
router.delete("/tasks/:taskId", deleteTask);
router.post("/tasks/:taskId/start", startTask);
router.post("/tasks/:taskId/stop", stopTask);
router.post("/tasks/:taskId/review", reviewTask);
router.post("/tasks/:taskId/claim", claimPoolTask);
router.post("/tasks/:taskId/comments", addTaskComment);
router.delete("/tasks/:taskId/comments/:commentId", deleteTaskComment);
router.patch("/tasks/:taskId/read-comments", markTaskCommentsAsRead);
router.post("/tasks/self-assign", createSelfAssignedTask);
router.get("/admin/approvals/tasks", getTasksWaitingApproval);
router.patch("/admin/approve/tasks/:taskId", approveSelfAssignedTask);
router.delete("/admin/approve/tasks/:taskId", rejectSelfAssignedTask);

export default router;
