import express from "express";
import { getCompanyOverview } from "../Controller/companyOverviewController.js";

const router = express.Router();

// Fetch fully aggregated data for the company overview page
router.get("/", getCompanyOverview);

export default router;
