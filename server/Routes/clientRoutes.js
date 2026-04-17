import express from "express";
import {
    createClient,
    getAllClients,
    updateClient,
    deleteClient,
    getClientDetails,
    getClientReport,
} from "../Controller/clientController.js";

const router = express.Router();

router.post("/clients", createClient);
router.get("/clients", getAllClients);
router.get("/clients/:clientId", getClientDetails);
router.get("/clients/:clientId/report", getClientReport);
router.patch("/clients/:clientId", updateClient);
router.delete("/clients/:clientId", deleteClient);

export default router;
