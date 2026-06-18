import express from "express";
import {
  upsertRoster,
  getEmployeeRoster,
  getAllRosters,
} from "../Controller/rosterController.js";

const router = express.Router();

// Update or create rosters
router.post("/", upsertRoster);

// Get a specific employee's roster
router.get("/employee/:id", getEmployeeRoster);

// Get all rosters
router.get("/", getAllRosters);

export default router;
