import KanbanItem from "../Model/KanbanItem.js";
import Client from "../Model/client.js";
import { forceStopAllTaskTimers } from "./taskController.js";

// Fetch Kanban items (grouped by status)
export const getKanbanTasks = async (req, res) => {
    try {
        const { clientId } = req.query;
        let query = {};

        if (clientId) {
            query.client = clientId;
        }

        const items = await KanbanItem.find(query)
            .populate("client", "companyName name")
            .populate("assignedTo", "fullName")
            .populate("createdBy", "fullName")
            .populate("parentId", "title")
            .sort({ order: 1, createdAt: -1 });

        // Group items by status
        const board = {
            "Raw Data": [],
            "Filter Data": [],
            "Requirements": [],
            "Assigned to": [],
            "Review": [],
            "Complete": []
        };

        items.forEach(item => {
            if (board[item.status]) {
                board[item.status].push(item);
            } else {
                // Default to Raw Data if status doesn't match
                board["Raw Data"].push(item);
            }
        });

        res.status(200).json(board);
    } catch (error) {
        console.error("Error fetching Kanban items:", error);
        res.status(500).json({ message: "Internal server error" });
    }
};

// Create a new Kanban item
export const createKanbanItem = async (req, res) => {
    try {
        const { title, description, status, clientId, assignedTo, createdBy, priority, deadline, bulletPoints } = req.body;

        const newItem = new KanbanItem({
            title,
            description,
            status: status || "Raw Data",
            client: clientId && clientId !== "" ? clientId : undefined,
            assignedTo: assignedTo && assignedTo !== "" ? assignedTo : undefined,
            createdBy: createdBy && createdBy !== "" ? createdBy : undefined,
            priority: priority || "Medium",
            deadline: deadline || undefined,
            bulletPoints: bulletPoints || []
        });

        await newItem.save();
        
        const populatedItem = await KanbanItem.findById(newItem._id)
            .populate("client", "companyName name")
            .populate("assignedTo", "fullName");

        res.status(201).json(populatedItem);
    } catch (error) {
        console.error("Error creating Kanban item:", error);
        res.status(500).json({ message: "Internal server error" });
    }
};

// Update item details (edit modal)
export const updateKanbanItem = async (req, res) => {
    try {
        const { taskId } = req.params;
        const { title, description, priority, bulletPoints } = req.body;

        const updateFields = {};
        if (title !== undefined) updateFields.title = title;
        if (description !== undefined) updateFields.description = description;
        if (priority !== undefined) updateFields.priority = priority;
        if (bulletPoints !== undefined) updateFields.bulletPoints = bulletPoints;

        const updated = await KanbanItem.findByIdAndUpdate(taskId, { $set: updateFields }, { new: true })
            .populate("assignedTo", "fullName")
            .populate("client", "companyName name");

        if (!updated) return res.status(404).json({ message: "Item not found" });

        res.status(200).json(updated);
    } catch (error) {
        console.error("Error updating Kanban item:", error);
        res.status(500).json({ message: "Internal server error" });
    }
};

// Update item status (column move)
export const updateTaskStatus = async (req, res) => {
    try {
        const { taskId } = req.params;
        const { status, assignedTo, chunks, deadline, bulletPoints, requirements } = req.body;

        const validStatuses = ["Raw Data", "Filter Data", "Requirements", "Assigned to", "Review", "Complete"];

        if (status && !validStatuses.includes(status)) {
            return res.status(400).json({ message: "Invalid status" });
        }

        // Gate: block assignment if requirements aren't all completed
        if (status === "Assigned to" && assignedTo) {
            const current = await KanbanItem.findById(taskId);
            if (current && current.requirements && current.requirements.length > 0) {
                const allDone = current.requirements.every(r => r.isCompleted);
                if (!allDone) {
                    return res.status(400).json({ message: "All requirements must be completed before assigning this task." });
                }
            }
        }

        const updateFields = {};
        const pushFields = {};

        if (status) {
            updateFields.status = status;
            pushFields.stageHistory = { stage: status, enteredAt: new Date() };

            if (status !== "Assigned to") {
                const current = await KanbanItem.findById(taskId);
                if (current) await forceStopAllTaskTimers(current);
            }
        }
        if (assignedTo !== undefined) updateFields.assignedTo = assignedTo || null;
        if (chunks !== undefined) updateFields.chunks = chunks || [];
        if (deadline !== undefined) updateFields.deadline = deadline || null;
        if (bulletPoints !== undefined) updateFields.bulletPoints = bulletPoints || [];
        if (requirements !== undefined) updateFields.requirements = requirements || [];

        const mongoUpdate = { $set: updateFields };
        if (pushFields.stageHistory) {
            mongoUpdate.$push = { stageHistory: pushFields.stageHistory };
        }

        const item = await KanbanItem.findByIdAndUpdate(
            taskId,
            mongoUpdate,
            { new: true }
        ).populate("assignedTo", "fullName").populate("client", "companyName");

        if (!item) {
            return res.status(404).json({ message: "Item not found" });
        }

        res.status(200).json(item);
    } catch (error) {
        console.error("Error updating Kanban item status:", error);
        res.status(500).json({ message: "Internal server error" });
    }
};

// Delete a Kanban item
export const deleteKanbanItem = async (req, res) => {
    try {
        const { taskId } = req.params;
        const item = await KanbanItem.findById(taskId);

        if (!item) {
            return res.status(404).json({ message: "Item not found" });
        }

        const deleteDescendants = async (id) => {
            const children = await KanbanItem.find({ parentId: id });
            for (const child of children) {
                await deleteDescendants(child._id);
                await KanbanItem.findByIdAndDelete(child._id);
            }
        };

        // Deep Cascade Delete
        await deleteDescendants(taskId);

        // If this item has a parent and it's a chunk, remove it from the parent's 'chunks' list
        if (item.parentId) {
            const parent = await KanbanItem.findById(item.parentId);
            if (parent && Array.isArray(parent.chunks)) {
                parent.chunks = parent.chunks.filter(c => {
                    const chunkText = (c.text || "").trim();
                    const itemTitle = (item.title || "").trim();
                    const itemDesc = (item.description || "").trim();
                    return chunkText !== itemTitle && chunkText !== itemDesc;
                });
                await parent.save();
            }
        }

        await KanbanItem.findByIdAndDelete(taskId);

        res.status(200).json({ message: "Item and its related records deleted successfully" });
    } catch (error) {
        console.error("Error deleting Kanban item:", error);
        res.status(500).json({ message: "Internal server error" });
    }
};
// Split Raw Data into multiple Filter Data chunks
export const splitToChunks = async (req, res) => {
    try {
        const { taskId } = req.params;
        const { chunks, targetStatus, overrideData, isClone } = req.body;
        console.log(`[SplitToChunks] Task: ${taskId}, Target: ${targetStatus}, isClone: ${isClone}`, { chunks, overrideData });

        if (!Array.isArray(chunks)) {
            return res.status(400).json({ message: "Invalid chunks format: expected an array" });
        }

        const parentItem = await KanbanItem.findById(taskId);
        if (!parentItem) {
            return res.status(404).json({ message: "Raw Data item not found" });
        }

        const existingChunks = await KanbanItem.find({ parentId: taskId });
        const existingTitles = existingChunks.map(c => (c.title || "").trim());

        // Sync parent item's chunks array with the latest list
        parentItem.chunks = chunks.map(c => {
            const text = (typeof c === 'string' ? c : c.text) || "";
            const priority = typeof c === 'string' ? (overrideData?.priority || parentItem.priority) : (c.priority || parentItem.priority);
            return { text, priority, status: "Split" };
        });
        
        // Apply global priority from overrideData if present
        if (overrideData && overrideData.priority) {
            parentItem.priority = overrideData.priority;
        }
        await parentItem.save();

        const createdChunks = [];
        for (const c of chunks) {
            const chunkText = (typeof c === 'string' ? c : (c.text || "")).trim();
            if (!chunkText) continue;

            const chunkPriority = (typeof c === 'string' ? (overrideData?.priority || parentItem.priority) : (c.priority || parentItem.priority));

            // If it's NOT a phase clone, we skip duplicates. Phase clones bypass this.
            if (!isClone && existingTitles.includes(chunkText)) continue;

            const newChunk = new KanbanItem({
                title: chunkText,
                description: parentItem.title,
                status: targetStatus || "Filter Data",
                client: parentItem.client,
                parentId: parentItem._id,
                createdBy: parentItem.createdBy,
                priority: chunkPriority,
                ...(overrideData || {})
            });
            await newChunk.save();
            createdChunks.push(newChunk);
        }

        res.status(201).json({ message: "Successfully split into chunks", chunks: createdChunks });
    } catch (error) {
        console.error("Error splitting to chunks:", error);
        res.status(500).json({ 
            message: "Internal server error during split", 
            error: error.message,
            details: error.errors ? Object.keys(error.errors).map(k => error.errors[k].message).join(', ') : undefined
        });
    }
};

// Toggle a bullet point completion status
export const toggleBulletPoint = async (req, res) => {
    try {
        const { taskId, bulletId } = req.params;
        const item = await KanbanItem.findById(taskId);
        if (!item) return res.status(404).json({ message: "Item not found" });

        const bullet = item.bulletPoints.id(bulletId);
        if (!bullet) return res.status(404).json({ message: "Bullet point not found" });

        bullet.isCompleted = !bullet.isCompleted;
        await item.save();

        res.status(200).json(item);
    } catch (error) {
        console.error("Error toggling bullet point:", error);
        res.status(500).json({ message: "Internal server error" });
    }
};

// Update requirements list for a Filter Data item
export const updateRequirements = async (req, res) => {
    try {
        const { taskId } = req.params;
        const { requirements } = req.body; // Array of { text, isCompleted }

        const item = await KanbanItem.findByIdAndUpdate(
            taskId,
            { requirements: requirements || [] },
            { new: true }
        ).populate("client", "companyName").populate("assignedTo", "fullName");

        if (!item) return res.status(404).json({ message: "Item not found" });

        res.status(200).json(item);
    } catch (error) {
        console.error("Error updating requirements:", error);
        res.status(500).json({ message: "Internal server error" });
    }
};

// Toggle a single requirement's completion status
export const toggleRequirement = async (req, res) => {
    try {
        const { taskId, reqId } = req.params;
        const item = await KanbanItem.findById(taskId);
        if (!item) return res.status(404).json({ message: "Item not found" });

        const req_ = item.requirements.id(reqId);
        if (!req_) return res.status(404).json({ message: "Requirement not found" });

        req_.isCompleted = !req_.isCompleted;
        await item.save();

        res.status(200).json(item);
    } catch (error) {
        console.error("Error toggling requirement:", error);
        res.status(500).json({ message: "Internal server error" });
    }
};
import mongoose from "mongoose";

// Reorder tasks within a status
export const reorderTasks = async (req, res) => {
    try {
        const { itemIds } = req.body; // Array of IDs in the new order
        console.log(`[ReorderTasks] Received ${itemIds?.length} IDs to reorder`);

        if (!Array.isArray(itemIds)) {
            console.error("[ReorderTasks] itemIds is not an array");
            return res.status(400).json({ message: "itemIds must be an array" });
        }

        // Bulk update positions
        const operations = itemIds
            .filter(id => mongoose.Types.ObjectId.isValid(id))
            .map((id, index) => ({
                updateOne: {
                    filter: { _id: new mongoose.Types.ObjectId(id) },
                    update: { $set: { order: index } }
                }
            }));

        if (operations.length === 0) {
            console.warn("[ReorderTasks] No valid operations to perform");
            return res.status(200).json({ message: "No items to reorder" });
        }

        const result = await KanbanItem.bulkWrite(operations);
        console.log(`[ReorderTasks] Successfully updated ${result.modifiedCount} items`);

        res.status(200).json({ message: "Order updated successfully", modifiedCount: result.modifiedCount });
    } catch (error) {
        console.error("Error reordering Kanban items:", error);
        res.status(500).json({ message: "Internal server error during reorder", error: error.message });
    }
};
