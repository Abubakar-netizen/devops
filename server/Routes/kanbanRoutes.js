import express from "express";
import { getKanbanTasks, updateTaskStatus, updateKanbanItem, createKanbanItem, deleteKanbanItem, splitToChunks, toggleBulletPoint, updateRequirements, toggleRequirement, reorderTasks } from "../Controller/kanbanController.js";

const router = express.Router();

router.get("/", getKanbanTasks);
router.post("/", createKanbanItem);
router.post("/task/:taskId/split", splitToChunks);
router.patch("/task/:taskId", updateKanbanItem);
router.patch("/task/:taskId/status", updateTaskStatus);
router.patch("/task/:taskId/bullet/:bulletId/toggle", toggleBulletPoint);
router.patch("/task/:taskId/requirements", updateRequirements);
router.patch("/task/:taskId/requirement/:reqId/toggle", toggleRequirement);
router.delete("/task/:taskId", deleteKanbanItem);
router.post("/reorder", reorderTasks);

export default router;
