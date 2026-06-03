import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { useParams, useNavigate } from 'react-router-dom';
import { API_BASE_URL } from '../../../config';
import { useAuth } from '../../../context/AuthContext';
import { useTheme } from '../../../context/ThemeContext';
import { useToast } from '../../../context/ToastContext';
import {
    FaTasks,
    FaUser,
    FaBuilding,
    FaSyncAlt,
    FaCheck,
    FaTrash,
    FaPlus,
    FaTimes,
    FaEye,
    FaArrowRight,
    FaFilter,
    FaCalendarAlt,
    FaStickyNote,
    FaClipboardList,
    FaEdit,
    FaFlag,
    FaExpand
} from 'react-icons/fa';

import { formatDateOnlyConsistent } from '../../../utils/dateHelpers';
import { polyfill } from "mobile-drag-drop";
import { scrollBehaviourDragImageTranslateOverride } from "mobile-drag-drop/scroll-behaviour";
import "mobile-drag-drop/default.css";

// Polyfill standard HTML5 drag and drop to work on mobile touchscreen devices
if (typeof window !== 'undefined' && ('ontouchstart' in window || navigator.maxTouchPoints > 0)) {
    polyfill({
        dragImageTranslateOverride: scrollBehaviourDragImageTranslateOverride,
        holdToDrag: 200
    });
}

// Listener to prevent scrolling only when an actual drag operation is initiated by the polyfill
// An empty listener is often required by mobile browsers to allow preventDefault() inside the polyfill
window.addEventListener('touchmove', function(e) {
    // The polyfill will call preventDefault() on this event if a drag is active
}, { passive: false });

const KanbanBoard = () => {
    const { clientId: paramClientId } = useParams();
    const navigate = useNavigate();
    const { user } = useAuth();
    const { isDarkMode } = useTheme();
    const { showToast } = useToast();

    const [boardData, setBoardData] = useState({
        "Raw Data": [],
        "Filter Data": [],
        "Requirements": [],
        "Assigned to": [],
        "Review": [],
        "Complete": []
    });
    const [loading, setLoading] = useState(true);
    const [clientInfo, setClientInfo] = useState(null);
    const [employees, setEmployees] = useState([]);
    const [clients, setClients] = useState([]);
    const [currentClientId, setCurrentClientId] = useState(paramClientId || '');

    const [showAddModal, setShowAddModal] = useState(false);
    const [showSplitModal, setShowSplitModal] = useState(false);
    const [showAssignModal, setShowAssignModal] = useState(false);
    const [showEditModal, setShowEditModal] = useState(false);
    const [editingItem, setEditingItem] = useState(null);
    const [showRequirementsModal, setShowRequirementsModal] = useState(false);
    const [requirementsItem, setRequirementsItem] = useState(null);
    const [requirementsList, setRequirementsList] = useState([]);
    const [newRequirementText, setNewRequirementText] = useState('');
    const [inlineReqTexts, setInlineReqTexts] = useState({}); // keyed by item._id
    const [selectedItem, setSelectedItem] = useState(null);
    const [chunks, setChunks] = useState([{ text: '', priority: 'Medium' }]);
    const [selectedEmployee, setSelectedEmployee] = useState('');
    const [filterParentId, setFilterParentId] = useState(null);
    const [filterParentTitle, setFilterParentTitle] = useState('');
    const [targetStatus, setTargetStatus] = useState('');
    const [splitPriority, setSplitPriority] = useState('Medium');
    const [assignDeadline, setAssignDeadline] = useState('');
    const [bullets, setBullets] = useState(['']);
    const [dragOverCardId, setDragOverCardId] = useState(null);
    const [dragOverPosition, setDragOverPosition] = useState(null); // 'top' or 'bottom'
    const [showViewModal, setShowViewModal] = useState(false);
    const [viewItem, setViewItem] = useState(null);
    const [draggedTaskId, setDraggedTaskId] = useState(null);
    const [isDragging, setIsDragging] = useState(false);
    const [isMobile, setIsMobile] = useState(window.innerWidth <= 768);

    useEffect(() => {
        const handleResize = () => setIsMobile(window.innerWidth <= 768);
        window.addEventListener('resize', handleResize);
        return () => window.removeEventListener('resize', handleResize);
    }, []);

    const [allowedIds, setAllowedIds] = useState(new Set());

    const [formData, setFormData] = useState({
        title: '',
        description: '',
        status: 'Raw Data',
        assignedTo: '',
        clientId: paramClientId || '',
        priority: 'Medium'
    });

    const statuses = [
        "Raw Data",
        "Filter Data",
        "Requirements",
        "Assigned to",
        "Review",
        "Complete"
    ];

    const allItems = Object.values(boardData || {}).flat();
    const parentIdSet = new Set(allItems.map(i => i.parentId?._id || i.parentId).filter(Boolean));
    const parentItem = filterParentId ? allItems.find(i => i._id === filterParentId) : null;

    const statusRanks = {
        "Raw Data": 0,
        "Filter Data": 1,
        "Requirements": 2,
        "Assigned to": 3,
        "Review": 4,
        "Complete": 5
    };

    const fetchBoardData = async () => {
        setLoading(true);
        try {
            const params = currentClientId ? { clientId: currentClientId } : {};
            const response = await axios.get(`${API_BASE_URL}/kanban`, { params });
            setBoardData(response.data);

            if (currentClientId) {
                const clientRes = await axios.get(`${API_BASE_URL}/clients/${currentClientId}`);
                setClientInfo(clientRes.data);
            } else {
                setClientInfo(null);
            }
        } catch (error) {
            console.error("Error fetching Kanban data:", error);
            showToast("Failed to load Kanban board", "error");
        } finally {
            setLoading(false);
        }
    };

    const fetchDependencies = async () => {
        try {
            const [empRes, clientRes] = await Promise.all([
                axios.get(`${API_BASE_URL}/employees`),
                axios.get(`${API_BASE_URL}/clients`)
            ]);
            setEmployees(empRes.data);
            setClients(clientRes.data);
        } catch (error) {
            console.error("Error fetching dependencies:", error);
        }
    };

    useEffect(() => {
        fetchBoardData();
    }, [currentClientId]);

    useEffect(() => {
        fetchDependencies();
    }, []);

    useEffect(() => {
        if (paramClientId) {
            setCurrentClientId(paramClientId);
        }
    }, [paramClientId]);

    useEffect(() => {
        if (!filterParentId) {
            setAllowedIds(new Set());
            return;
        }

        const allItemsFlat = Object.values(boardData).flat();
        const descendants = new Set();
        descendants.add(String(filterParentId));

        let added = true;
        while (added) {
            added = false;
            allItemsFlat.forEach(item => {
                const sid = String(item._id);
                const pid = item.parentId ? String(item.parentId._id || item.parentId) : null;
                if (pid && descendants.has(pid) && !descendants.has(sid)) {
                    descendants.add(sid);
                    added = true;
                }
            });
        }
        setAllowedIds(descendants);
    }, [filterParentId, boardData]);

    const isSystemAdmin = user?.role === "admin" || (user?.designation?.toLowerCase() || "").includes("admin");
    const isTeamLead = (user?.designation?.toLowerCase() || "").includes("team lead");
    const userPermissions = user?.permissions || [];

    const checkPermission = (permission) => {
        return isSystemAdmin || isTeamLead || userPermissions.includes(permission);
    };

    const hasPermission = checkPermission("global_workflow");

    if (!hasPermission && !loading) {
        return (
            <div className="flex flex-col items-center justify-center min-h-[60vh] gap-6 p-8 bg-white/50 dark:bg-slate-900/50 backdrop-blur-xl rounded-3xl m-4 border border-white/20 dark:border-slate-800/20 shadow-2xl">
                <div className="w-20 h-20 bg-red-500/10 rounded-3xl flex items-center justify-center">
                    <FaFlag className="text-red-500 text-3xl" />
                </div>
                <div className="text-center">
                    <h2 className="text-2xl font-bold text-slate-800 dark:text-white mb-2">Access Restricted</h2>
                    <p className="text-slate-500 dark:text-slate-400 max-w-sm">
                        You do not have the required permissions to access the Workflow Board. Please contact your administrator for access.
                    </p>
                </div>
                <button
                    onClick={() => navigate(-1)}
                    className="px-8 py-3 bg-indigo-600 hover:bg-indigo-700 text-white font-bold rounded-2xl shadow-lg shadow-indigo-200 dark:shadow-none transition-all active:scale-95"
                >
                    Go Back
                </button>
            </div>
        );
    }

    const findItemById = (taskId) => {
        for (const status in boardData) {
            const item = boardData[status].find(i => i._id === taskId);
            if (item) return item;
        }
        return null;
    };

    const handleStatusChange = async (taskId, newStatus, additionalData = {}) => {
        try {
            // Data Cleanup Logic
            const updatePayload = { status: newStatus, ...additionalData };

            // If moving to Raw Data, clear chunks and assignedTo
            if (newStatus === "Raw Data") {
                updatePayload.chunks = [];
                updatePayload.assignedTo = null;
            }
            // If moving to Filter Data, clear assignedTo
            else if (newStatus === "Filter Data") {
                updatePayload.assignedTo = null;
            }

            await axios.patch(`${API_BASE_URL}/kanban/task/${taskId}/status`, updatePayload);
            showToast(`Status updated to ${newStatus}`, "success");
            fetchBoardData();
        } catch (error) {
            console.error("Error updating status:", error);
            showToast("Failed to update status", "error");
        }
    };

    const validateAndMove = (item, newStatus) => {
        const taskId = item._id;
        const statusRank = {
            "Raw Data": 0,
            "Filter Data": 1,
            "Requirements": 2,
            "Assigned to": 3,
            "Review": 4,
            "Complete": 5
        };

        const oldRank = statusRank[item.status] || 0;
        const newRank = statusRank[newStatus] || 0;

        // Skip if status is same
        if (item.status === newStatus) return true;

        // Strict Rule: No going back to Raw Data once progressed
        if (newStatus === "Raw Data" && item.status !== "Raw Data") {
            showToast("Items cannot be moved back to Raw Data once they enter the workflow", "error");
            return false;
        }

        // Smart Handling: Backward move logic
        if (newRank < oldRank) {
            // If we are rolling back from a phase that was a clone (1, 2, or 3), we DELETE.
            // Items in 1 (Filter), 2 (Req), and 3 (Assigned) were created as clones of their parents.
            // Items in 4 (Review) and 5 (Complete) were MOVED from phase 3, so we just MOVE them back.
            if (oldRank <= 3 && item.parentId) {
                handleDeleteItem(taskId);
                showToast("Phase move rolled back to parent.", "info");
                return false;
            }
            // Otherwise, it's a linear status update back to the previous column
            handleStatusChange(taskId, newStatus);
            return false;
        }

        // Workflow Progression (Linear Move): Once assigned, items MOVE instead of CLONE
        const isWorkflowMove = oldRank >= 3 && newRank > oldRank;
        if (isWorkflowMove) {
            handleStatusChange(taskId, newStatus);
            return true;
        }

        const isForwardCopy = oldRank >= 1 && newRank > oldRank;
        if (isForwardCopy) {
            const exists = Object.values(boardData).flat().some(child =>
                String(child.parentId?._id || child.parentId) === String(item._id) && child.status === newStatus
            );

            if (exists) {
                showToast(`This item is already in ${newStatus}.`, "info");
                return false;
            }

            if (["Assigned to", "Review", "Complete"].includes(newStatus)) {
                // If it already has an employee assigned, just auto-copy it to the next phase
                if (item.assignedTo) {
                    handleAutoCopy(item, newStatus);
                    return false;
                }
                setTargetStatus(newStatus);
                handleOpenAssignModal(item);
                return false;
            } else {
                handleAutoCopy(item, newStatus);
                return false;
            }
        }

        if (["Assigned to", "Review", "Complete"].includes(newStatus) && !item.assignedTo) {
            setTargetStatus(newStatus);
            handleOpenAssignModal(item);
            showToast(`Please assign to an employee to move to ${newStatus}`, "info");
            return false;
        }

        // Standard move if all validation passes
        handleStatusChange(taskId, newStatus);
        return true;
    };

    const handleDragStart = (e, taskId) => {
        // Ensure we don't re-render the entire board immediately if possible
        // But we need isDragging for the UI boxes.
        // Let's at least ensure the element itself stays somewhat stable.
        e.dataTransfer.effectAllowed = "move";
        e.dataTransfer.setData("taskId", taskId);
        setDraggedTaskId(taskId);
        
        // Use a slight delay for isDragging to let the browser initiate the drag operation properly
        setTimeout(() => {
            setIsDragging(true);
        }, 10);
    };

    const handleDragEnd = () => {
        setIsDragging(false);
    };

    const handleDragOver = (e) => {
        e.preventDefault();
        e.dataTransfer.dropEffect = "move";
        e.currentTarget.classList.add('bg-blue-50/50', 'dark:bg-blue-900/20', 'border-2', 'border-dashed', 'border-blue-500');
    };

    const handleDragLeave = (e) => {
        e.currentTarget.classList.remove('bg-blue-50/50', 'dark:bg-blue-900/20', 'border-2', 'border-dashed', 'border-blue-500');
    };

    const handleDrop = async (e, targetStatus, targetId = null, headerPriority = null) => {
        e.preventDefault();
        e.currentTarget.classList.remove('bg-blue-50/50', 'dark:bg-blue-900/20', 'border-2', 'border-dashed', 'border-blue-500');

        const taskId = e.dataTransfer.getData("taskId") || draggedTaskId;
        if (!taskId) return;

        const item = findItemById(taskId);
        if (!item) return;

        console.log(`[HandleDrop] Task: ${taskId}, Target: ${targetStatus}, TargetId: ${targetId}, Position: ${dragOverPosition}`);
        const sourceStatus = item.status;
        setDraggedTaskId(null);
        setIsDragging(false);
        setDragOverCardId(null);
        setDragOverPosition(null);

        // 1. Get full list for target column and sort it
        let targetItems = Array.isArray(boardData[targetStatus]) ? [...boardData[targetStatus]] : [];
        const priorityRank = { "Urgent": -1, "High": 0, "Medium": 1, "Low": 2 };
        targetItems.sort((a, b) => {
            const aPrio = priorityRank[a.priority] ?? 1;
            const bPrio = priorityRank[b.priority] ?? 1;
            if (aPrio !== bPrio) return aPrio - bPrio;
            
            if ((a.order ?? 0) !== (b.order ?? 0)) {
                return (a.order ?? 0) - (b.order ?? 0);
            }
            return new Date(b.createdAt || 0).getTime() - new Date(a.createdAt || 0).getTime();
        });

        let newPriority = item.priority;
        let finalInsertIdx = -1;

        if (headerPriority) {
            // Drop on a Section Header -> Top of that section
            newPriority = headerPriority;
            finalInsertIdx = targetItems.findIndex(i => priorityRank[i.priority] >= priorityRank[headerPriority]);
            if (finalInsertIdx === -1) finalInsertIdx = targetItems.length;
        } else if (targetId) {
            // Drop on a Card
            const targetIdx = targetItems.findIndex(i => i._id === targetId);
            if (targetIdx !== -1) {
                finalInsertIdx = dragOverPosition === 'bottom' ? targetIdx + 1 : targetIdx;
                
                // Priority inheritance: Always take the priority of the card we dropped on
                newPriority = targetItems[targetIdx].priority;
            }
        }
 else {
            // Drop on empty space -> Bottom of column
            finalInsertIdx = targetItems.length;
            if (targetItems.length > 0) {
                newPriority = targetItems[targetItems.length - 1].priority;
            }
        }

        // 2. Perform Movement
        if (sourceStatus !== targetStatus) {
            const canMove = validateAndMove(item, targetStatus);
            if (!canMove) return;

            const updatedItem = { ...item, status: targetStatus, priority: newPriority };
            
            // Re-build target list
            let nextTargetList = targetItems.filter(i => i._id !== taskId);
            const insertPos = finalInsertIdx === -1 ? nextTargetList.length : Math.min(finalInsertIdx, nextTargetList.length);
            nextTargetList.splice(insertPos, 0, updatedItem);

            const newBoardData = { ...boardData };
            newBoardData[sourceStatus] = newBoardData[sourceStatus].filter(i => i._id !== taskId);
            newBoardData[targetStatus] = nextTargetList;
            setBoardData(newBoardData);

            try {
                if (newPriority !== item.priority) {
                    await axios.patch(`${API_BASE_URL}/kanban/task/${taskId}`, { priority: newPriority });
                }
                await axios.post(`${API_BASE_URL}/kanban/reorder`, {
                    itemIds: nextTargetList.map(i => i._id)
                });
                fetchBoardData();
            } catch (err) {
                console.error("[HandleDrop] Save failed:", err);
                showToast("Failed to save new order. Please refresh.", "error");
                fetchBoardData();
            }
        } else {
            // Intra-column
            const oldIdx = targetItems.findIndex(i => i._id === taskId);
            if (oldIdx === -1) return;

            const updatedItem = { ...item, priority: newPriority };
            let nextTargetList = [...targetItems];
            nextTargetList.splice(oldIdx, 1);

            let insertPos = finalInsertIdx === -1 ? nextTargetList.length : finalInsertIdx;
            if (oldIdx < insertPos) insertPos -= 1;
            insertPos = Math.max(0, Math.min(insertPos, nextTargetList.length));
            
            nextTargetList.splice(insertPos, 0, updatedItem);

            const newBoardData = { ...boardData };
            newBoardData[targetStatus] = nextTargetList;
            setBoardData(newBoardData);

            try {
                if (newPriority !== item.priority) {
                    await axios.patch(`${API_BASE_URL}/kanban/task/${taskId}`, { priority: newPriority });
                }
                await axios.post(`${API_BASE_URL}/kanban/reorder`, {
                    itemIds: nextTargetList.map(i => i._id)
                });
                fetchBoardData();
            } catch (err) {
                console.error("[HandleDrop] Intra-column save failed:", err);
                showToast("Failed to save new order. Please refresh.", "error");
                fetchBoardData();
            }
        }
    };

    const handleOpenAssignModal = (item) => {
        setSelectedItem(item);
        setSelectedEmployee(item.assignedTo?._id || '');
        setAssignDeadline(item.deadline ? new Date(item.deadline).toISOString().split('T')[0] : '');
        setBullets(item.bulletPoints && item.bulletPoints.length > 0
            ? item.bulletPoints.map(bp => bp.text)
            : [""]);
        setShowAssignModal(true);
    };

    const handleToggleBullet = async (taskId, bulletId) => {
        try {
            await axios.patch(`${API_BASE_URL}/kanban/task/${taskId}/bullet/${bulletId}/toggle`);
            fetchBoardData();
        } catch (error) {
            console.error("Error toggling bullet:", error);
            showToast("Failed to update task progress", "error");
        }
    };

    const handleAssignSubmit = async (e) => {
        e.preventDefault();
        try {
            if (!selectedItem) {
                console.error("[KanbanBoard] handleAssignSubmit called but selectedItem is null");
                showToast("No item selected for assignment. Please try again.", "error");
                return;
            }
            const currentItem = selectedItem; // Capture closure
            // Frontend gate: block if requirements not completed
            if (currentItem.requirements && currentItem.requirements.length > 0) {
                const allDone = currentItem.requirements.every(r => r.isCompleted);
                if (!allDone) {
                    showToast("Complete all requirements before assigning this task.", "error");
                    return;
                }
            }
            const finalStatus = targetStatus || 'Assigned to';
            const bulletPoints = bullets.filter(b => b.trim() !== '').map(b => ({ text: b, isCompleted: false }));
            
            if (bulletPoints.length === 0) {
                showToast("Please add at least one bullet point before assigning this task.", "error");
                return;
            }

            // CLONE LOGIC: If moving forward from a persistent phase, create a NEW item
            const isPersistentPhase = ["Filter Data", "Requirements", "Assigned to", "Review"].includes(currentItem.status);

            if (isPersistentPhase) {
                await axios.post(`${API_BASE_URL}/kanban/task/${currentItem._id}/split`, {
                    chunks: [currentItem.title],
                    targetStatus: finalStatus,
                    isClone: true,
                    overrideData: {
                        assignedTo: selectedEmployee || undefined,
                        deadline: assignDeadline || undefined,
                        bulletPoints: bulletPoints
                    }
                });
                showToast(`Cloned to ${finalStatus}`, "success");
            } else {
                await axios.patch(`${API_BASE_URL}/kanban/task/${currentItem._id}/status`, {
                    assignedTo: selectedEmployee,
                    status: finalStatus,
                    deadline: assignDeadline || undefined,
                    bulletPoints: bulletPoints
                });
                showToast(`Status updated to ${finalStatus}`, "success");
            }
            setShowAssignModal(false);
            setTargetStatus('');
            setAssignDeadline('');
            setBullets(['']);
            fetchBoardData();
        } catch (error) {
            console.error("Error assigning item:", error);
            const msg = error.response?.data?.message || "Failed to assign item";
            showToast(msg, "error");
        }
    };

    const handleOpenRequirementsModal = (e, item) => {
        e.stopPropagation();
        setRequirementsItem(item);
        setRequirementsList(item.requirements ? [...item.requirements] : []);
        setNewRequirementText('');
        setShowRequirementsModal(true);
    };

    const handleAddRequirement = () => {
        if (!newRequirementText.trim()) return;
        setRequirementsList(prev => [...prev, { text: newRequirementText.trim(), isCompleted: false }]);
        setNewRequirementText('');
    };

    const handleToggleRequirementLocal = (idx) => {
        setRequirementsList(prev => prev.map((r, i) => i === idx ? { ...r, isCompleted: !r.isCompleted } : r));
    };

    const handleRemoveRequirement = (idx) => {
        setRequirementsList(prev => prev.filter((_, i) => i !== idx));
    };

    const handleSaveRequirements = async () => {
        try {
            await axios.patch(`${API_BASE_URL}/kanban/task/${requirementsItem._id}/requirements`, {
                requirements: requirementsList
            });
            showToast("Requirements saved!", "success");
            setShowRequirementsModal(false);
            fetchBoardData();
        } catch (error) {
            console.error("Error saving requirements:", error);
            showToast("Failed to save requirements", "error");
        }
    };

    const handleOpenAddModal = (status) => {
        setFormData({
            ...formData,
            status: status || 'Raw Data',
            clientId: currentClientId || '',
            priority: 'Medium',
            assignedTo: '',
            deadline: '',
            bulletPoints: ['']
        });
        setShowAddModal(true);
    };

    const handleAddItem = async (e) => {
        e.preventDefault();
        try {
            const payload = {
                ...formData,
                createdBy: user?._id
            };

            // Clean up empty assignedTo, deadline if not relevant for the status
            if (!["Assigned to", "Review", "Complete"].includes(payload.status)) {
                delete payload.assignedTo;
                delete payload.deadline;
            }

            // Always process and filter bullet points if they exist
            if (payload.bulletPoints) {
                payload.bulletPoints = payload.bulletPoints.filter(b => b.trim() !== '').map(text => ({ text, isCompleted: false }));
            }

            if (["Assigned to", "Review", "Complete"].includes(payload.status) && (!payload.bulletPoints || payload.bulletPoints.length === 0)) {
                showToast("Please add at least one bullet point before assigning this task.", "error");
                return;
            }

            await axios.post(`${API_BASE_URL}/kanban`, payload);
            showToast("Item added successfully", "success");
            setShowAddModal(false);
            setFormData({
                title: '',
                description: '',
                status: 'Raw Data',
                assignedTo: null, // Reset to null
                clientId: currentClientId || '',
                priority: 'Medium',
                deadline: null, // Reset to null
                bulletPoints: [] // Reset to empty array
            });
            fetchBoardData();
        } catch (error) {
            console.error("Error adding item:", error);
            showToast("Failed to add item", "error");
        }
    };

    const handleDeleteItem = async (taskId) => {
        if (!window.confirm("Are you sure you want to delete this item?")) return;
        try {
            await axios.delete(`${API_BASE_URL}/kanban/task/${taskId}`);
            showToast("Item deleted", "success");
            fetchBoardData();
        } catch (error) {
            console.error("Error deleting item:", error);
            showToast("Failed to delete item", "error");
        }
    };

    const handleAutoCopy = async (item, targetStatus) => {
        try {
            await axios.post(`${API_BASE_URL}/kanban/task/${item._id}/split`, {
                chunks: [item.title],
                targetStatus: targetStatus,
                isClone: true,
                overrideData: {
                    assignedTo: item.assignedTo?._id || item.assignedTo || undefined,
                    priority: item.priority || undefined,
                    deadline: item.deadline || undefined,
                    bulletPoints: item.bulletPoints || undefined
                }
            });
            showToast(`Task box copied to ${targetStatus}`, "success");
            fetchBoardData();
        } catch (error) {
            console.error("Error copying item:", error);
            showToast("Failed to copy task box", "error");
        }
    };

    const handleOpenEditModal = (item) => {
        setEditingItem(item);
        setFormData({
            title: item.title,
            description: item.description,
            priority: item.priority || 'Medium',
            status: item.status,
            assignedTo: item.assignedTo?._id || '', // Use assignedTo for KanbanItem
        });
        setBullets(item.bulletPoints && item.bulletPoints.length > 0 ? item.bulletPoints.map(b => b.text) : ['']);
        setShowEditModal(true);
    };

    const handleEditSubmit = async (e) => {
        e.preventDefault();
        try {
            const filteredBullets = bullets.filter(b => b.trim() !== "");
            const bulletPoints = filteredBullets.map(text => ({ text, isCompleted: false }));

            await axios.patch(`${API_BASE_URL}/kanban/task/${editingItem._id}`, { // Changed endpoint to update task details
                title: formData.title,
                description: formData.description,
                priority: formData.priority,
                bulletPoints: bulletPoints
            });

            setShowEditModal(false);
            showToast("Task updated successfully", "success");
            fetchBoardData();
        } catch (error) {
            console.error("Error updating task:", error);
            showToast("Failed to update task", "error");
        }
    };

    const handleOpenSplitModal = (item) => {
        setSelectedItem(item);
        setSplitPriority(item.priority || 'Medium');
        // If it's Filter Data, we are likely splitting into Requirements
        const defaultChunks = item.status === "Filter Data"
            ? (item.requirements?.length > 0
                ? item.requirements.map(r => ({ text: r.text, priority: item.priority || 'Medium' }))
                : [{ text: '', priority: item.priority || 'Medium' }])
            : (item.chunks?.length > 0
                ? item.chunks.map(c => ({ text: c.text, priority: c.priority || item.priority || 'Medium' }))
                : [{ text: '', priority: item.priority || 'Medium' }]);
        setChunks(defaultChunks);
        setShowSplitModal(true);
    };

    const handleAddChunk = () => {
        setChunks([...chunks, { text: '', priority: splitPriority || 'Medium' }]);
    };

    const handleChunkChange = (index, field, value) => {
        const newChunks = [...chunks];
        newChunks[index][field] = value;
        setChunks(newChunks);
    };

    const handleRemoveChunk = (index) => {
        const newChunks = chunks.filter((_, i) => i !== index);
        setChunks(newChunks);
    };

    const handleSplitSubmit = async (e) => {
        e.preventDefault();
        if (!selectedItem) {
            console.error("[KanbanBoard] handleSplitSubmit called but selectedItem is null");
            showToast("No item selected for splitting. Please try again.", "error");
            return;
        }

        const filteredChunks = chunks.filter(c => (c.text || '').trim() !== '');
        if (filteredChunks.length === 0) {
            showToast("Please add at least one chunk", "error");
            return;
        }

        try {
            const currentItem = selectedItem; // Capture closure
            const isRefining = currentItem.status === "Filter Data";
            const targetStatus = isRefining ? "Requirements" : "Filter Data";

            // 1. Create child items
            await axios.post(`${API_BASE_URL}/kanban/task/${currentItem._id}/split`, {
                chunks: filteredChunks,
                targetStatus: targetStatus,
                overrideData: {
                    priority: splitPriority
                }
            });

            // 2. Update parent item (stay in current status)
            const updatePayload = {
                status: currentItem.status,
            };

            if (isRefining) {
                updatePayload.requirements = filteredChunks.map(c => ({ text: c.text, isCompleted: false }));
            } else {
                updatePayload.chunks = filteredChunks.map(c => ({ text: c.text, priority: c.priority, status: 'Pending' }));
            }

            await axios.patch(`${API_BASE_URL}/kanban/task/${currentItem._id}/status`, updatePayload);

            showToast(isRefining ? "Requirements defined successfully!" : "Data divided into chunks", "success");
            setShowSplitModal(false);
            fetchBoardData();
        } catch (error) {
            console.error("Error splitting chunks:", error);
            showToast("Failed to process chunks", "error");
        }
    };

    const getStatusColorClass = (status) => {
        switch (status) {
            case "Raw Data": return "border-red-500";
            case "Filter Data": return "border-blue-500";
            case "Assigned to": return "border-green-500";
            case "Review": return "border-green-500";
            case "Complete": return "border-green-500";
            case "Requirements": return "border-red-500";
            default: return "border-gray-400";
        }
    };

    const getPriorityBadgeClass = (priority) => {
        switch (priority) {
            case "Urgent": return "bg-rose-100 text-rose-700 dark:bg-rose-900/40 dark:text-rose-400 border border-rose-200 dark:border-rose-800/50";
            case "High": return "bg-red-100 text-red-600 dark:bg-red-900/30 dark:text-red-400";
            case "Medium": return "bg-amber-100 text-amber-600 dark:bg-amber-900/30 dark:text-amber-400";
            case "Low": return "bg-emerald-100 text-emerald-600 dark:bg-emerald-900/30 dark:text-emerald-400";
            default: return "bg-gray-100 text-gray-600";
        }
    };


    if (loading && !Object.values(boardData).some(arr => Array.isArray(arr) && arr.length > 0)) {
        return (
            <div className="flex flex-col items-center justify-center h-screen bg-slate-50 dark:bg-slate-900">
                <div className="w-12 h-12 border-4 border-slate-200 border-t-blue-500 rounded-full animate-spin"></div>
                <p className="mt-4 text-slate-500 dark:text-slate-400 font-medium">Loading Workflow...</p>
            </div>
        );
    }

    return (
        <React.Fragment>
            <div className={`flex flex-col min-h-screen md:h-full md:max-h-full md:overflow-hidden p-3 md:p-4 transition-all duration-300 ${isDarkMode ? "bg-slate-950" : "bg-slate-50"}`}>

                {/* Controls Bar */}
                <div className={`flex flex-col md:flex-row items-stretch md:items-center ${filterParentId ? 'justify-between' : 'justify-end'} gap-3 mb-4 flex-shrink-0`}>
                    {filterParentId && (
                        <div className="flex items-center gap-2 md:gap-3 px-3 md:px-5 py-2 md:py-3 bg-indigo-50 dark:bg-indigo-900/20 border border-indigo-100 dark:border-indigo-800/30 rounded-xl text-indigo-700 dark:text-indigo-300 font-medium animate-in fade-in slide-in-from-top-2 w-full md:w-auto overflow-hidden">
                            <span className="text-xs md:text-sm truncate">Filtering by: <span className="font-bold underline decoration-2 underline-offset-2">{filterParentTitle}</span></span>
                            <button
                                className="ml-auto flex-shrink-0 px-3 py-1.5 bg-white dark:bg-slate-800 border border-indigo-200 dark:border-indigo-800 rounded-lg text-xs hover:bg-indigo-100 dark:hover:bg-indigo-900/40 transition-colors shadow-sm"
                                onClick={() => { setFilterParentId(null); setFilterParentTitle(''); }}
                            >
                                Clear Filter
                            </button>
                        </div>
                    )}

                    <select
                        value={currentClientId}
                        onChange={(e) => setCurrentClientId(e.target.value)}
                        className="w-full md:w-auto px-3 py-2 md:py-1.5 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm font-medium text-slate-700 dark:text-slate-200 focus:ring-2 focus:ring-indigo-500 outline-none shadow-sm transition-all"
                    >
                        <option value="">Global Board (All Clients)</option>
                        {Array.isArray(clients) && clients.map(c => (
                            <option key={c._id} value={c._id}>{c.companyName}</option>
                        ))}
                    </select>
                </div>

                {/* Board Container Wrapper */}
                <div className="relative flex-grow min-h-0 overflow-hidden">
                    {/* Scroll Button - Hidden on Mobile */}
                    <button
                        onClick={() => {
                            const container = document.getElementById("kanban-scroll-container");
                            if (container) container.scrollBy({ left: 300, behavior: 'smooth' });
                        }}
                        className="hidden md:flex absolute right-0 top-1/2 -translate-y-1/2 z-10 w-8 h-16 items-center justify-center bg-white/90 dark:bg-slate-800/90 backdrop-blur shadow-[0_0_15px_rgba(0,0,0,0.1)] rounded-l-xl border border-r-0 border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors cursor-pointer"
                    >
                        <FaArrowRight className="text-slate-400 dark:text-slate-500" />
                    </button>

                    {/* Board */}
                    <div
                        id="kanban-scroll-container"
                        className="flex flex-col md:flex-row gap-6 md:gap-3 h-auto md:h-full overflow-y-visible md:overflow-y-hidden md:overflow-x-auto pb-10 md:pb-4 scroll-smooth snap-none md:snap-x md:snap-mandatory pr-0 md:pr-10 scrollbar-hide"
                        onDragOver={(e) => { e.preventDefault(); e.dataTransfer.dropEffect = "move"; }}
                    >
                        {statuses.map(status => {
                            let items = Array.isArray(boardData?.[status]) ? [...boardData[status]] : [];



                            // Priority Ranking for sort: Urgent (-1), High (0), Medium (1), Low (2)
                            const priorityRank = { "Urgent": -1, "High": 0, "Medium": 1, "Low": 2 };

                            // Sort: Priority first, then position (order), then createdAt
                            items = [...items].sort((a, b) => {
                                const aPrio = priorityRank[a.priority] ?? 1;
                                const bPrio = priorityRank[b.priority] ?? 1;
                                if (aPrio !== bPrio) return aPrio - bPrio;
                                
                                if ((a.order ?? 0) !== (b.order ?? 0)) {
                                    return (a.order ?? 0) - (b.order ?? 0);
                                }
                                return new Date(b.createdAt || 0).getTime() - new Date(a.createdAt || 0).getTime();
                            });

                            let filteredItems = items;
                            if (filterParentId) {
                                filteredItems = filteredItems.filter(item =>
                                    allowedIds.has(String(item._id))
                                );
                            }

                            return (
                                <div
                                    key={status}
                                    className={`flex flex-col h-auto md:h-full w-full md:min-w-[280px] md:max-w-[280px] snap-center rounded-2xl border transition-colors flex-shrink-0 ${isDarkMode ? 'bg-slate-900/40 border-slate-800/50' : 'bg-slate-100 border-slate-200'}`}
                                    onDragOver={handleDragOver}
                                    onDragEnter={(e) => { e.preventDefault(); }}
                                    onDragLeave={handleDragLeave}
                                    onDrop={(e) => handleDrop(e, status)}
                                >
                                    <div className={`flex-shrink-0 p-4 rounded-t-2xl border-t-4 ${getStatusColorClass(status)}`}>
                                        <div className="flex items-center justify-between">
                                            <h3 className="flex items-center gap-2 font-bold text-sm text-slate-700 dark:text-slate-300">
                                                {status}
                                                <span className="px-2.5 py-0.5 bg-slate-200 dark:bg-slate-700 text-xs rounded-full text-slate-500 dark:text-slate-400">
                                                    {filteredItems.length}
                                                </span>
                                            </h3>
                                            {(status === "Raw Data" || status === "Filter Data" || status === "Requirements") && (
                                                <button
                                                    className="p-1.5 bg-white dark:bg-slate-700 rounded-lg shadow-sm hover:bg-indigo-500 hover:text-white dark:hover:bg-indigo-500 transition-all active:scale-95 flex items-center justify-center"
                                                    onClick={() => {
                                                        const count = filteredItems.length;
                                                        const defaultPriority = count === 0 ? "High" : count === 1 ? "Medium" : "Low";
                                                        setFormData(prev => ({ ...prev, priority: defaultPriority }));
                                                        handleOpenAddModal(status);
                                                    }}
                                                >
                                                    <FaPlus size={14} />
                                                </button>
                                            )}
                                        </div>
                                    </div>

                                    <div className="flex-[1_1_0%] flex flex-col gap-6 p-3 overflow-y-auto min-h-0 scrollbar-thin scrollbar-thumb-slate-300 dark:scrollbar-thumb-slate-600 scrollbar-track-transparent">
                                        {["Urgent", "High", "Medium", "Low"].map(prio => {
                                            const itemsInPrio = filteredItems.filter(i => i.priority === prio);
                                            const isRawData = status === "Raw Data";
                                            const isFilterData = status === "Filter Data";
                                            const isRequirements = status === "Requirements";
                                            const usePriorityHeaders = isRawData || isFilterData || isRequirements || isDragging;

                                            if (itemsInPrio.length === 0 && !usePriorityHeaders) return null;
                                            if (itemsInPrio.length === 0 && usePriorityHeaders && !isDragging) return null;

                                            return (
                                                <div key={prio} className="flex flex-col gap-3">
                                                    {usePriorityHeaders && (
                                                        <div 
                                                            className="flex items-center gap-2 py-1 px-1 cursor-default group/prio-header"
                                                            onDragOver={(e) => { e.preventDefault(); e.stopPropagation(); }}
                                                            onDrop={(e) => { e.preventDefault(); e.stopPropagation(); handleDrop(e, status, null, prio); }}
                                                        >
                                                            <div className="h-[1px] flex-grow bg-slate-300 dark:bg-slate-700 group-hover/prio-header:bg-indigo-400 transition-colors"></div>
                                                            <span className={`text-[9px] font-black capitalize tracking-[0.2em] transition-colors ${
                                                                prio === 'Urgent' ? 'text-rose-600 group-hover/prio-header:text-rose-700' :
                                                                prio === 'High' ? 'text-rose-500 group-hover/prio-header:text-rose-600' : 
                                                                prio === 'Medium' ? 'text-amber-500 group-hover/prio-header:text-amber-600' : 
                                                                'text-slate-400 group-hover/prio-header:text-indigo-500'
                                                            }`}>
                                                                {prio} Priority
                                                            </span>
                                                            <div className="h-[1px] flex-grow bg-slate-300 dark:bg-slate-700 group-hover/prio-header:bg-indigo-400 transition-colors"></div>
                                                        </div>
                                                    )}

                                                    {itemsInPrio.length === 0 && isDragging && (
                                                        <div 
                                                            className="h-12 border-2 border-dashed border-slate-300 dark:border-slate-700 rounded-xl flex items-center justify-center text-[8px] text-slate-400 font-black capitalize tracking-widest bg-slate-50/50 dark:bg-slate-900/20"
                                                            onDragOver={(e) => { e.preventDefault(); e.dataTransfer.dropEffect = "move"; }}
                                                            onDrop={(e) => { 
                                                                e.preventDefault(); 
                                                                e.stopPropagation(); 
                                                                handleDrop(e, status, null, prio); 
                                                            }}
                                                        >
                                                            Drop for {prio}
                                                        </div>
                                                    )}

                                                    {itemsInPrio.map((item, index) => {
                                                        const reqs = item.requirements || [];
                                                        const completedReqCount = reqs.filter(r => r.isCompleted).length;
                                                        const allReqsDone = reqs.length > 0 && completedReqCount === reqs.length;
                                                        const reqIndicatorColor = allReqsDone ? '#10b981' : '#ef4444';
                                                        const statusLabel = status === 'Raw Data' ? 'Discovery' : status === 'Filter Data' ? 'Filtered' : status;

                                                        // User logic: Green if has children, Red if not
                                                        const hasChildren = parentIdSet.has(item._id);
                                                        const statusIndicatorColor = hasChildren ? "#10b981" : "#ef4444";
                                                        
                                                        const borderClass = item.priority === 'Urgent' ? 'border-rose-500/50 dark:border-rose-500/30 ring-1 ring-rose-500/20' :
                                                                           item.priority === 'High' ? 'border-rose-400/30' : 
                                                                           item.priority === 'Medium' ? 'border-amber-400/30' : 
                                                                           'border-slate-200 dark:border-slate-700/50';
                                                        
                                                        const indicatorColor = item.priority === 'Urgent' ? '#e11d48' : 
                                                                              item.priority === 'High' ? '#ef4444' : 
                                                                              item.priority === 'Medium' ? '#f59e0b' : 
                                                                              '#64748b';

                                                        const statusBorderClass = getStatusColorClass(status);

                                                        return (
                                                            <div
                                                                key={item._id}
                                                        className={`group relative flex flex-col flex-shrink-0 p-3 pt-7 rounded-xl shadow-sm transition-colors ${isDragging ? '' : 'hover:-translate-y-0.5 hover:shadow-xl'} duration-300 cursor-pointer overflow-hidden select-none ${isDarkMode ? 'bg-slate-800' : 'bg-white'} ${item.priority === 'Urgent' ? 'ring-1 ring-rose-500/20' : ''}`}
                                                        style={{ touchAction: isMobile ? 'none' : 'auto' }}
                                                        draggable="true"
                                                        onDragStart={(e) => { handleDragStart(e, item._id); }}
                                                        onDragEnd={handleDragEnd}
                                                        onDragOver={(e) => {
                                                            e.preventDefault();
                                                            e.dataTransfer.dropEffect = "move";
                                                            const rect = e.currentTarget.getBoundingClientRect();
                                                            const y = e.clientY - rect.top;
                                                            const isTop = y < rect.height / 2;
                                                            const newPos = isTop ? 'top' : 'bottom';
                                                            
                                                            if (dragOverCardId !== item._id) setDragOverCardId(item._id);
                                                            if (dragOverPosition !== newPos) setDragOverPosition(newPos);
                                                        }}
                                                        onDragLeave={() => {
                                                            setDragOverCardId(null);
                                                            setDragOverPosition(null);
                                                        }}
                                                        onDrop={(e) => {
                                                            e.preventDefault();
                                                            e.stopPropagation();
                                                            handleDrop(e, status, item._id);
                                                        }}
                                                        onDoubleClick={(e) => {
                                                            e.stopPropagation();
                                                            if (filterParentId === item._id) {
                                                                setFilterParentId(null);
                                                                setFilterParentTitle('');
                                                            } else {
                                                                setFilterParentId(item._id);
                                                                setFilterParentTitle(item.title);
                                                                showToast(`Filtering by: ${item.title}`, "info");
                                                            }
                                                        }}
                                                    >
                                                    {/* Insertion Indicator (Blue Line) */}
                                                    {dragOverCardId === item._id && (
                                                        <div className={`absolute left-0 right-0 h-1 bg-indigo-500 z-50 rounded-full transition-all duration-150 ${dragOverPosition === 'top' ? 'top-0' : 'bottom-0'}`} />
                                                    )}
                                                    {/* Status Bar (left stripe) */}
                                                    <div
                                                        className="absolute left-0 top-0 bottom-0 w-1.5"
                                                        style={{ backgroundColor: statusIndicatorColor }}
                                                    />
                                                    {isRequirements && (
                                                        <div
                                                            className="absolute left-0 top-0 bottom-0 w-1.5 transition-colors duration-500"
                                                            style={{ backgroundColor: reqIndicatorColor }}
                                                        />
                                                    )}

                                                    {/* Status Badge - only for Raw Data */}
                                                    {isRawData && (
                                                        <div
                                                            className="absolute top-3 left-3 text-[9px] font-black capitalize px-2 py-0.5 rounded-full"
                                                            style={{ backgroundColor: `${statusIndicatorColor}15`, color: statusIndicatorColor }}
                                                        >
                                                            {statusLabel}
                                                        </div>
                                                    )}
                                                    {isRequirements && (
                                                        <div
                                                            className="absolute top-3 left-3 text-[9px] font-black capitalize px-2 py-0.5 rounded-full"
                                                            style={{ backgroundColor: `${reqIndicatorColor}15`, color: reqIndicatorColor }}
                                                        >
                                                            {reqs.length === 0 ? 'No Reqs' : allReqsDone ? 'Ready!' : `${completedReqCount}/${reqs.length} Done`}
                                                        </div>
                                                    )}



                                                    {/* Priority Badge */}
                                                    <div className={`absolute top-2 right-2 text-[9px] font-bold px-2 py-0.5 rounded capitalize tracking-wide ${getPriorityBadgeClass(item.priority)}`}>
                                                        {item.priority || 'Medium'}
                                                    </div>


                                                    <div className="flex justify-between items-start mb-1 pr-10 md:pr-14 relative group/card-header">
                                                        <div 
                                                            className="cursor-pointer hover:text-indigo-600 transition-colors flex-1 min-w-0"
                                                            onClick={(e) => { e.stopPropagation(); setViewItem(item); setShowViewModal(true); }}
                                                        >
                                                            <h4 className="text-sm md:text-base font-black text-indigo-600 dark:text-indigo-400 line-clamp-2 leading-tight break-words" title={item.title}>
                                                                {item.title || 'BOX WITHOUT TITLE'}
                                                            </h4>
                                                            {status !== "Raw Data" && item.parentId && (
                                                                <p className="text-[9px] md:text-[10px] font-bold text-indigo-400 capitalize tracking-widest mt-0.5 truncate max-w-full" title={item.parentId.title || ''}>
                                                                    {item.parentId.title || 'Parent'}
                                                                </p>
                                                            )}
                                                        </div>
                                                        {!isRequirements && (
                                                            <div className="absolute right-0 top-0 flex gap-0.5 items-center bg-transparent md:bg-white/90 dark:md:bg-slate-800/90 md:backdrop-blur-sm rounded-lg p-0.5 md:shadow-sm opacity-100 md:opacity-0 md:group-hover/card-header:opacity-100 transition-opacity z-10 border-none md:border border-slate-100 dark:border-slate-700">
                                                                <button
                                                                    onClick={(e) => { e.stopPropagation(); setViewItem(item); setShowViewModal(true); }}
                                                                    className="p-1.5 md:p-1.5 text-slate-400 hover:text-emerald-500 transition-all active:scale-95 bg-white/50 dark:bg-slate-700/50 md:bg-transparent rounded-md md:rounded-none shadow-sm md:shadow-none mr-1 md:mr-0"
                                                                    title="Full View"
                                                                >
                                                                    <FaExpand size={12} className="md:w-3 md:h-3" />
                                                                </button>
                                                                <button
                                                                    onClick={(e) => { e.stopPropagation(); handleOpenEditModal(item); }}
                                                                    className="p-1.5 md:p-1.5 text-slate-400 hover:text-indigo-500 transition-all active:scale-95 bg-white/50 dark:bg-slate-700/50 md:bg-transparent rounded-md md:rounded-none shadow-sm md:shadow-none"
                                                                    title="Edit Directive"
                                                                >
                                                                    <FaEdit size={12} className="md:w-3 md:h-3" />
                                                                </button>
                                                            </div>
                                                        )}
                                                    </div>

                                                    {status === "Raw Data" && (
                                                        <p 
                                                            className="text-[11px] text-slate-500 dark:text-slate-400 line-clamp-1 mb-2 cursor-pointer hover:text-indigo-400 transition-colors"
                                                            onClick={(e) => { e.stopPropagation(); setViewItem(item); setShowViewModal(true); }}
                                                        >
                                                            {item.description}
                                                        </p>
                                                    )}
                                                    {(status === "Assigned to" || status === "Review" || status === "Complete") && (
                                                        <div className="flex items-center gap-2 mt-auto pt-1">
                                                            <div className="flex-grow flex flex-col gap-0.5 text-[10px] font-medium text-slate-400">
                                                                <span className="flex items-center gap-1.5 truncate max-w-[150px]">
                                                                    <FaUser size={10} className="text-indigo-400" /> {item.assignedTo?.fullName || 'Unassigned'}
                                                                </span>
                                                                {item.deadline && (
                                                                    <span className="flex items-center gap-1.5 text-rose-400">
                                                                        <FaCalendarAlt size={10} /> {formatDateOnlyConsistent(item.deadline)}
                                                                    </span>
                                                                )}
                                                            </div>

                                                            {/* Circular Progress Bar for Assigned items */}
                                                            {status === "Assigned to" && item.bulletPoints && item.bulletPoints.length > 0 && (
                                                                <div className="relative w-10 h-10 flex items-center justify-center">
                                                                    <svg className="w-full h-full transform -rotate-90">
                                                                        <circle
                                                                            cx="20" cy="20" r="16"
                                                                            stroke="currentColor" strokeWidth="3" fill="transparent"
                                                                            className="text-slate-100 dark:text-slate-700"
                                                                        />
                                                                        <circle
                                                                            cx="20" cy="20" r="16"
                                                                            stroke="currentColor" strokeWidth="3" fill="transparent"
                                                                            strokeDasharray={2 * Math.PI * 16}
                                                                            strokeDashoffset={2 * Math.PI * 16 * (1 - item.bulletPoints.filter(b => b.isCompleted).length / item.bulletPoints.length)}
                                                                            strokeLinecap="round"
                                                                            className="text-indigo-500 transition-all duration-500"
                                                                        />
                                                                    </svg>
                                                                    <span className="absolute text-[9px] font-black text-slate-700 dark:text-slate-200">
                                                                        {Math.round((item.bulletPoints.filter(b => b.isCompleted).length / item.bulletPoints.length) * 100)}%
                                                                    </span>
                                                                </div>
                                                            )}
                                                        </div>
                                                    )}

                                                    {/* Unified Sub-Tasks / Requirements Section */}
                                                    {status !== "Raw Data" && ((item.bulletPoints && item.bulletPoints.length > 0) || isRequirements) && (
                                                        <div className="mt-2 space-y-1 pb-1">
                                                            <p className="text-[9px] font-black capitalize text-slate-400 tracking-wider">
                                                                {isRequirements ? 'Requirements' : 'Sub-Tasks'}
                                                            </p>
                                                            <div className="grid grid-cols-2 gap-x-2 gap-y-1 max-h-[80px] overflow-y-auto pr-1">
                                                                {isRequirements && item.requirements?.map((req, ridx) => (
                                                                    <div
                                                                        key={`req-${ridx}`}
                                                                        className="flex items-center justify-between gap-1.5 min-w-0 group/req rounded hover:bg-slate-100 dark:hover:bg-slate-800 pr-1 transition-colors"
                                                                        title={req.text}
                                                                    >
                                                                        <div
                                                                            className="flex items-center gap-1.5 min-w-0 cursor-pointer flex-1"
                                                                            onClick={async (e) => {
                                                                                e.stopPropagation();
                                                                                const newReqs = [...item.requirements];
                                                                                newReqs[ridx].isCompleted = !newReqs[ridx].isCompleted;
                                                                                try {
                                                                                    await axios.patch(`${API_BASE_URL}/kanban/task/${item._id}/requirements`, { requirements: newReqs });
                                                                                    fetchBoardData();
                                                                                } catch (err) { }
                                                                            }}
                                                                        >
                                                                            <div className={`w-1.5 h-1.5 rounded-full flex-shrink-0 ${req.isCompleted ? 'bg-emerald-500' : 'bg-indigo-400/50'}`} />
                                                                            <span className={`text-[10px] truncate ${req.isCompleted ? 'text-slate-400 line-through' : 'text-slate-600 dark:text-slate-400'}`}>{req.text}</span>
                                                                        </div>
                                                                        {isRequirements && (
                                                                            <button
                                                                                className="opacity-0 group-hover/req:opacity-100 p-1 text-red-400 hover:text-red-500 transition-opacity"
                                                                                onClick={async (e) => {
                                                                                    e.stopPropagation();
                                                                                    const newReqs = [...item.requirements];
                                                                                    newReqs.splice(ridx, 1);
                                                                                    try {
                                                                                        await axios.patch(`${API_BASE_URL}/kanban/task/${item._id}/requirements`, { requirements: newReqs });
                                                                                        fetchBoardData();
                                                                                    } catch (err) { }
                                                                                }}
                                                                            >
                                                                                <FaTrash size={8} />
                                                                            </button>
                                                                        )}
                                                                    </div>
                                                                ))}
                                                                {item.bulletPoints?.map((bullet) => (
                                                                    <div
                                                                        key={bullet._id}
                                                                        className="flex items-center gap-1.5 group/bullet cursor-pointer min-w-0"
                                                                        onClick={(e) => { e.stopPropagation(); handleToggleBullet(item._id, bullet._id); }}
                                                                        title={bullet.text}
                                                                    >
                                                                        <div className={`w-3 h-3 rounded-sm border flex-shrink-0 flex items-center justify-center transition-colors ${bullet.isCompleted ? 'bg-indigo-500 border-indigo-500' : 'border-slate-300 dark:border-slate-600'}`}>
                                                                            {bullet.isCompleted && <FaCheck size={7} className="text-white" />}
                                                                        </div>
                                                                        <span className={`text-[10px] transition-colors truncate ${bullet.isCompleted ? 'text-slate-400 line-through' : 'text-slate-600 dark:text-slate-300'}`}>
                                                                            {bullet.text}
                                                                        </span>
                                                                    </div>
                                                                ))}
                                                            </div>
                                                            {isRequirements && (
                                                                <div className="mt-1 pt-1" onClick={e => e.stopPropagation()}>
                                                                    <input
                                                                        type="text"
                                                                        placeholder="Add requirement & press enter..."
                                                                        value={inlineReqTexts[item._id] || ''}
                                                                        onChange={(e) => setInlineReqTexts(prev => ({ ...prev, [item._id]: e.target.value }))}
                                                                        onKeyDown={async (e) => {
                                                                            if (e.key === 'Enter' && e.target.value.trim()) {
                                                                                e.preventDefault();
                                                                                try {
                                                                                    const newReqs = [...(item.requirements || []), { text: e.target.value.trim(), isCompleted: false }];
                                                                                    await axios.patch(`${API_BASE_URL}/kanban/task/${item._id}/requirements`, { requirements: newReqs });
                                                                                    setInlineReqTexts(prev => ({ ...prev, [item._id]: '' }));
                                                                                    fetchBoardData();
                                                                                } catch (err) { }
                                                                            }
                                                                        }}
                                                                        className={`w-full text-[9px] px-2 py-1.5 rounded border outline-none transition-colors ${isDarkMode ? 'bg-slate-900 border-slate-700 text-white focus:border-indigo-500' : 'bg-slate-50 border-slate-200 focus:border-indigo-400'}`}
                                                                    />
                                                                </div>
                                                            )}
                                                        </div>
                                                    )}

                                                    <div className="flex items-center justify-between gap-1.5 mt-2 pt-2 border-t border-slate-50 dark:border-slate-700/30 opacity-100 transition-opacity">
                                                        {item.client && !currentClientId && (
                                                            <div className="flex items-center gap-1 text-[9px] font-black capitalize text-slate-400 truncate max-w-[130px]" title={item.client.companyName}>
                                                                <FaBuilding size={9} className="text-indigo-400 flex-shrink-0" />
                                                                <span className="truncate">{item.client.companyName}</span>
                                                            </div>
                                                        )}

                                                        <div className="flex gap-1 justify-end items-center ml-auto">
                                                            {status === "Raw Data" && (
                                                                <button
                                                                    className="p-1.5 bg-indigo-50 dark:bg-indigo-900/30 text-indigo-500 rounded-lg border border-indigo-100 dark:border-indigo-800/50 hover:bg-indigo-500 hover:text-white transition-all flex items-center justify-center shadow-sm active:scale-90"
                                                                    title="Split Chunks"
                                                                    onClick={(e) => { e.stopPropagation(); handleOpenSplitModal(item); }}
                                                                >
                                                                    <FaSyncAlt size={12} />
                                                                </button>
                                                            )}
                                                            {status === "Filter Data" && (
                                                                <button
                                                                    className="p-1.5 bg-purple-50 dark:bg-purple-900/30 text-purple-500 rounded-lg border border-purple-100 dark:border-purple-800/50 hover:bg-purple-500 hover:text-white transition-all flex items-center justify-center shadow-sm active:scale-90"
                                                                    title="Move to Requirements"
                                                                    onClick={(e) => { e.stopPropagation(); validateAndMove(item, "Requirements"); }}
                                                                >
                                                                    <FaClipboardList size={12} />
                                                                </button>
                                                            )}
                                                            {isRequirements && (
                                                                <button
                                                                    className={`px-2.5 py-1.5 rounded-lg border flex items-center gap-1.5 shadow-sm transition-all text-[9px] font-black capitalize tracking-widest ${allReqsDone ? 'bg-emerald-50 dark:bg-emerald-900/30 text-emerald-600 border-emerald-200 dark:border-emerald-800/50 hover:bg-emerald-500 hover:text-white active:scale-90' : 'bg-slate-100 dark:bg-slate-800 text-slate-400 border-slate-200 dark:border-slate-700 cursor-not-allowed opacity-60'}`}
                                                                    title={allReqsDone ? "Assign Task" : "Complete all requirements first"}
                                                                    disabled={!allReqsDone}
                                                                    onClick={(e) => { e.stopPropagation(); if (allReqsDone) { setTargetStatus('Assigned to'); handleOpenAssignModal(item); } }}
                                                                >
                                                                    <FaUser size={9} />
                                                                    Assign
                                                                </button>
                                                            )}
                                                            {status === "Assigned to" && (
                                                                <button
                                                                    className="px-3 py-1 bg-amber-50 dark:bg-amber-900/20 text-amber-600 dark:text-amber-400 rounded-lg border border-amber-200 dark:border-amber-800/50 hover:bg-amber-500 hover:text-white transition-colors flex items-center gap-2 shadow-sm"
                                                                    title="Apply for Review"
                                                                    onClick={(e) => { e.stopPropagation(); validateAndMove(item, "Review"); }}
                                                                >
                                                                    <span className="text-[10px] font-bold capitalize tracking-wider">Apply Review</span>
                                                                    <FaEye size={12} />
                                                                </button>
                                                            )}
                                                            {status === "Review" && (
                                                                <div className="flex gap-2">
                                                                    <button
                                                                        className="px-3 py-1 bg-red-50 dark:bg-red-900/20 text-red-600 dark:text-red-400 rounded-lg border border-red-200 dark:border-red-800/50 hover:bg-red-500 hover:text-white transition-colors flex items-center gap-2 shadow-sm"
                                                                        title="Reject & Send Back"
                                                                        onClick={(e) => {
                                                                            e.stopPropagation();
                                                                            validateAndMove(item, "Assigned to");
                                                                            showToast("Task rejected and returned to employee.", "info");
                                                                        }}
                                                                    >
                                                                        <span className="text-[10px] font-bold capitalize tracking-wider">Reject</span>
                                                                        <FaSyncAlt size={10} className="rotate-180" />
                                                                    </button>
                                                                    <button
                                                                        className="px-3 py-1 bg-emerald-50 dark:bg-emerald-900/20 text-emerald-600 dark:text-emerald-400 rounded-lg border border-emerald-200 dark:border-emerald-800/50 hover:bg-emerald-500 hover:text-white transition-colors flex items-center gap-2 shadow-sm"
                                                                        title="Approve & Complete"
                                                                        onClick={(e) => { e.stopPropagation(); validateAndMove(item, "Complete"); }}
                                                                    >
                                                                        <span className="text-[10px] font-bold capitalize tracking-wider">Approve</span>
                                                                        <FaCheck size={12} />
                                                                    </button>
                                                                </div>
                                                            )}
                                                        </div>
                                                        {(!["Assigned to", "Review", "Complete"].includes(status)) && (
                                                            <button
                                                                className="p-1.5 bg-rose-50 dark:bg-rose-900/30 text-rose-400 rounded-lg border border-rose-100 dark:border-rose-800/50 hover:bg-rose-500 hover:text-white transition-all flex items-center justify-center shadow-sm active:scale-90"
                                                                onClick={(e) => { e.stopPropagation(); handleDeleteItem(item._id); }}
                                                            >
                                                                <FaTrash size={12} />
                                                            </button>
                                                        )}
                                                            </div>
                                                        </div>
                                                    );
                                                })}
                                                </div>
                                            )
                                        })}
                                        {filteredItems.length === 0 && !isDragging && (
                                            <div className="flex flex-col items-center justify-center p-8 border-2 border-dashed border-slate-200 dark:border-slate-700/50 rounded-2xl text-slate-400 text-sm">
                                                Empty
                                            </div>
                                        )}
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                </div>
            </div>

            {/* Modals - Moved outside for clickability */}
            {showAddModal && (
                <div className="fixed inset-0 z-[9999] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-in fade-in duration-300">
                    <div className={`w-full max-w-lg rounded-3xl shadow-2xl border flex flex-col overflow-hidden animate-in zoom-in-95 duration-300 ${isDarkMode ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-100'}`}>
                        <div className={`flex items-center justify-between p-6 border-b ${isDarkMode ? 'bg-slate-950/50 border-slate-800' : 'bg-slate-50/50 border-slate-100'}`}>
                            <div>
                                <h3 className={`text-xl font-black ${isDarkMode ? 'text-white' : 'text-slate-900'}`}>{formData.status}</h3>
                                <p className="text-[10px] font-black text-blue-500 capitalize tracking-widest mt-0.5">Add New Workflow Element</p>
                            </div>
                            <button onClick={() => setShowAddModal(false)} className={`p-2 rounded-xl transition-all ${isDarkMode ? 'hover:bg-slate-800 text-slate-500' : 'hover:bg-slate-100 text-slate-400'}`}>
                                <FaTimes size={18} />
                            </button>
                        </div>
                        <form onSubmit={handleAddItem} className="p-8 space-y-6">
                            <div className="space-y-5 max-h-[70vh] overflow-y-auto pr-2 scrollbar-thin scrollbar-thumb-slate-200">
                                <div className="space-y-1.5">
                                    <label className={`text-sm font-semibold ${isDarkMode ? 'text-slate-300' : 'text-slate-700'}`}>Title</label>
                                    <input
                                        type="text" required placeholder="Task title..."
                                        className={`w-full px-4 py-2.5 rounded-xl border focus:ring-2 focus:ring-indigo-500 outline-none transition-all ${isDarkMode ? 'bg-slate-900 border-slate-700 text-white' : 'bg-slate-50 border-slate-200 text-slate-900'}`}
                                        value={formData.title} onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                                    />
                                </div>
                                <div className="space-y-1.5">
                                    <label className={`text-sm font-semibold ${isDarkMode ? 'text-slate-300' : 'text-slate-700'}`}>Description</label>
                                    <textarea
                                        rows="3" placeholder="Describe the work..."
                                        className={`w-full px-4 py-2.5 rounded-xl border focus:ring-2 focus:ring-indigo-500 outline-none transition-all resize-none ${isDarkMode ? 'bg-slate-900 border-slate-700 text-white' : 'bg-slate-50 border-slate-200 text-slate-900'}`}
                                        value={formData.description} onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                                    />
                                </div>
                                <div className="grid grid-cols-2 gap-4">
                                    <div className="space-y-1.5">
                                        <label className={`text-sm font-semibold ${isDarkMode ? 'text-slate-300' : 'text-slate-700'}`}>Status</label>
                                        <select
                                            className={`w-full px-4 py-2.5 rounded-xl border outline-none ${isDarkMode ? 'bg-slate-900 border-slate-700 text-white' : 'bg-slate-50 border-slate-200 text-slate-900'}`}
                                            value={formData.status} onChange={(e) => setFormData({ ...formData, status: e.target.value })}
                                        >
                                            {statuses.map(s => <option key={s} value={s}>{s}</option>)}
                                        </select>
                                    </div>
                                    <div className="space-y-1.5">
                                        <label className={`text-sm font-semibold ${isDarkMode ? 'text-slate-300' : 'text-slate-700'}`}>Client</label>
                                        <select
                                            className={`w-full px-4 py-2.5 rounded-xl border outline-none ${isDarkMode ? 'bg-slate-900 border-slate-700 text-white' : 'bg-slate-50 border-slate-200 text-slate-900'}`}
                                            value={formData.clientId} onChange={(e) => setFormData({ ...formData, clientId: e.target.value })}
                                            required
                                        >
                                            <option value="">Select Client...</option>
                                            {Array.isArray(clients) && clients.map(c => (
                                                <option key={c._id} value={c._id}>{c.companyName}</option>
                                            ))}
                                        </select>
                                    </div>
                                </div>
                                <div className="space-y-1.5">
                                    <label className={`text-sm font-semibold ${isDarkMode ? 'text-slate-300' : 'text-slate-700'}`}>Priority</label>
                                    <select
                                        className={`w-full px-4 py-2.5 rounded-xl border outline-none ${isDarkMode ? 'bg-slate-900 border-slate-700 text-white' : 'bg-slate-50 border-slate-200 text-slate-900'}`}
                                        value={formData.priority} onChange={(e) => setFormData({ ...formData, priority: e.target.value })}
                                    >
                                        <option value="Urgent">Urgent</option>
                                        <option value="High">High</option>
                                        <option value="Medium">Medium</option>
                                        <option value="Low">Low</option>
                                    </select>
                                </div>

                                {(formData.status !== "Raw Data") && ( // Sub-tasks/Assignment only for other statuses
                                    <div className={`space-y-5 pt-5 border-t mt-5 ${isDarkMode ? 'border-slate-800' : 'border-slate-100'}`}>
                                        <div className="space-y-1.5">
                                            <label className={`text-sm font-semibold ${isDarkMode ? 'text-slate-300' : 'text-slate-700'}`}>Assign To Employee</label>
                                            <select
                                                className={`w-full px-4 py-2.5 rounded-xl border focus:ring-2 focus:ring-indigo-500 outline-none transition-all font-bold ${isDarkMode ? 'bg-slate-900 border-slate-700 text-white' : 'bg-slate-50 border-slate-200 text-slate-900'}`}
                                                value={formData.assignedTo} onChange={(e) => setFormData({ ...formData, assignedTo: e.target.value })}
                                            >
                                                <option value="">Choose Employee...</option>
                                                {Array.isArray(employees) && employees.map(emp => (
                                                    <option key={emp._id} value={emp._id}>{emp.fullName}</option>
                                                ))}
                                            </select>
                                        </div>

                                        <div className="space-y-1.5">
                                            <label className={`text-sm font-semibold ${isDarkMode ? 'text-slate-300' : 'text-slate-700'}`}>Deadline</label>
                                            <input
                                                type="date"
                                                className={`w-full px-4 py-2.5 rounded-xl border focus:ring-2 focus:ring-indigo-500 outline-none transition-all ${isDarkMode ? 'bg-slate-900 border-slate-700 text-white' : 'bg-slate-50 border-slate-200 text-slate-900'}`}
                                                value={formData.deadline} onChange={(e) => setFormData({ ...formData, deadline: e.target.value })}
                                            />
                                        </div>

                                        <div className="space-y-3">
                                            <label className={`text-sm font-semibold flex items-center justify-between ${isDarkMode ? 'text-slate-300' : 'text-slate-700'}`}>
                                                Sub-Tasks (Bullet Points)
                                                <button type="button" onClick={() => setFormData({ ...formData, bulletPoints: [...formData.bulletPoints, ''] })} className="text-indigo-500 hover:text-indigo-600 transition-colors">
                                                    <FaPlus size={14} />
                                                </button>
                                            </label>
                                            {formData.bulletPoints.map((bullet, idx) => (
                                                <div key={idx} className="flex gap-2">
                                                    <input
                                                        type="text" placeholder={`Task detail ${idx + 1}...`}
                                                        className={`flex-grow px-4 py-2 rounded-xl border outline-none text-sm ${isDarkMode ? 'bg-slate-900 border-slate-700 text-white' : 'bg-slate-50 border-slate-200 text-slate-900'}`}
                                                        value={bullet} onChange={(e) => {
                                                            const newBullets = [...formData.bulletPoints];
                                                            newBullets[idx] = e.target.value;
                                                            setFormData({ ...formData, bulletPoints: newBullets });
                                                        }}
                                                    />
                                                    {formData.bulletPoints.length > 1 && (
                                                        <button type="button" onClick={() => setFormData({ ...formData, bulletPoints: formData.bulletPoints.filter((_, i) => i !== idx) })} className="text-red-400 hover:text-red-500">
                                                            <FaTrash size={14} />
                                                        </button>
                                                    )}
                                                </div>
                                            ))}
                                        </div>
                                    </div>
                                )}
                            </div>
                            <div className="flex gap-4 pt-4">
                                <button type="button" onClick={() => setShowAddModal(false)} className={`flex-1 px-6 py-3 font-bold rounded-2xl transition-all ${isDarkMode ? 'bg-slate-800 text-slate-300 hover:bg-slate-700' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'}`}>
                                    Cancel
                                </button>
                                <button type="submit" className="flex-1 px-6 py-3 bg-indigo-600 text-white font-bold rounded-2xl hover:bg-indigo-700 shadow-lg shadow-indigo-900/20 active:scale-95 transition-all">
                                    Create Item
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            {showSplitModal && (
                <div className="fixed inset-0 z-[9999] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-in fade-in duration-300">
                    <div className={`w-full max-w-3xl rounded-3xl shadow-2xl border flex flex-col overflow-hidden animate-in zoom-in-95 duration-300 ${isDarkMode ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-100'}`}>
                        <div className={`p-6 border-b transition-colors ${isDarkMode ? 'bg-indigo-950/20 border-slate-800' : 'bg-indigo-50/50 border-slate-100'}`}>
                            <div className="flex items-center justify-between mb-2">
                                <h3 className={`text-xl font-black capitalize tracking-tighter ${isDarkMode ? 'text-indigo-400' : 'text-indigo-600'}`}>Divide Raw Data</h3>
                                <button onClick={() => setShowSplitModal(false)} className={`p-2 rounded-xl transition-all ${isDarkMode ? 'hover:bg-slate-800 text-slate-500' : 'hover:bg-white text-slate-400'}`}>
                                    <FaTimes size={18} />
                                </button>
                            </div>
                            <p className={`font-bold text-lg line-clamp-1 ${isDarkMode ? 'text-slate-100' : 'text-slate-800'}`}>{selectedItem?.title}</p>
                            <div className={`mt-2 p-3 rounded-xl text-sm max-h-[100px] overflow-y-auto ${isDarkMode ? 'bg-slate-950/50 text-slate-400' : 'bg-white/50 text-slate-500'}`}>
                                {selectedItem?.description}
                            </div>
                        </div>
                        <form onSubmit={handleSplitSubmit} className="p-5 space-y-5">
                            <div className="space-y-4 max-h-[50vh] overflow-y-auto pr-2 scrollbar-thin scrollbar-thumb-slate-200">
                                <div className="space-y-1.5 mb-6">
                                    <label className={`text-[10px] font-black capitalize tracking-widest ${isDarkMode ? 'text-slate-500' : 'text-slate-400'}`}>Set Priority for Chunks</label>
                                    <select
                                        className={`w-full px-4 py-3 rounded-xl border outline-none font-bold transition-all focus:ring-2 focus:ring-indigo-500 ${isDarkMode ? 'bg-slate-900 border-slate-700 text-white' : 'bg-slate-50 border-slate-200 text-slate-900'}`}
                                        value={splitPriority} onChange={(e) => setSplitPriority(e.target.value)}
                                    >
                                        <option value="Low">Low - Baseline</option>
                                        <option value="Medium">Medium - Standard</option>
                                        <option value="High">High - Critical</option>
                                        <option value="Urgent">Urgent - Priority Alpha</option>
                                    </select>
                                </div>

                                <div className="grid grid-cols-2 gap-4">
                                    {chunks.map((chunk, index) => (
                                        <div key={index} className={`flex flex-col gap-2 p-3 rounded-2xl border ${isDarkMode ? 'bg-slate-950 border-slate-800' : 'bg-slate-50 border-slate-200'}`}>
                                            <div className="flex gap-2 items-center">
                                                <div className={`w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold shrink-0 ${isDarkMode ? 'bg-indigo-900 text-indigo-400' : 'bg-indigo-100 text-indigo-600'}`}>
                                                    {index + 1}
                                                </div>
                                                <textarea
                                                    rows="2" placeholder="Chunk text details..." required
                                                    className={`flex-grow bg-transparent border-none outline-none text-xs resize-none ${isDarkMode ? 'text-white' : 'text-slate-900'}`}
                                                    value={chunk.text} onChange={(e) => handleChunkChange(index, 'text', e.target.value)}
                                                    autoFocus={index === chunks.length - 1}
                                                />
                                                {chunks.length > 1 && (
                                                    <button type="button" onClick={() => handleRemoveChunk(index)} className="p-2 text-red-500 hover:bg-red-50 dark:hover:bg-red-900/10 rounded-lg transition-colors flex items-center justify-center">
                                                        <FaTrash size={16} />
                                                    </button>
                                                )}
                                            </div>
                                            <div className="flex items-center gap-3 pl-11">
                                                <span className={`text-[10px] font-black capitalize tracking-widest ${isDarkMode ? 'text-slate-500' : 'text-slate-400'}`}>Priority:</span>
                                                <select
                                                    className={`px-3 py-1.5 rounded-lg border outline-none text-xs font-bold transition-all focus:ring-2 focus:ring-indigo-500 ${isDarkMode ? 'bg-slate-900 border-slate-800 text-white' : 'bg-white border-slate-200 text-slate-900'}`}
                                                    value={chunk.priority} onChange={(e) => handleChunkChange(index, 'priority', e.target.value)}
                                                >
                                                    <option value="Low">Low</option>
                                                    <option value="Medium">Medium</option>
                                                    <option value="High">High</option>
                                                    <option value="Urgent">Urgent</option>
                                                </select>
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            </div>
                            <button type="button" onClick={handleAddChunk} className="flex items-center gap-2 text-indigo-600 dark:text-indigo-400 font-bold text-sm hover:underline">
                                <FaPlus size={14} /> Add Another Chunk
                            </button>
                            <div className="flex gap-4 pt-6">
                                <button type="button" onClick={() => setShowSplitModal(false)} className={`flex-1 px-6 py-3 font-bold rounded-2xl transition-all ${isDarkMode ? 'bg-slate-800 text-slate-300 hover:bg-slate-700' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'}`}>
                                    Cancel
                                </button>
                                <button type="submit" className="flex-1 px-6 py-3 bg-indigo-600 text-white font-bold rounded-2xl hover:bg-indigo-700 shadow-lg shadow-indigo-900/20 active:scale-95 transition-all">
                                    Create Workflow Chunks
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            {showAssignModal && (
                <div className="fixed inset-0 z-[9999] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-in fade-in duration-300">
                    <div className={`w-full max-w-md rounded-3xl shadow-2xl border flex flex-col overflow-hidden animate-in zoom-in-95 duration-300 ${isDarkMode ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-100'}`}>
                        <div className={`p-6 border-b ${isDarkMode ? 'bg-slate-950/50 border-slate-800' : 'bg-slate-50/50 border-slate-100'}`}>
                            <h3 className={`text-xl font-bold ${isDarkMode ? 'text-white' : 'text-slate-900'}`}>Assign Task</h3>
                            <p className="text-[10px] font-black text-blue-500 capitalize tracking-widest mt-0.5">Define Workflow Assignment</p>
                        </div>
                        <form onSubmit={handleAssignSubmit} className="p-8 space-y-6">
                            <div className={`p-4 rounded-2xl border scroll-m-2 transition-all ${isDarkMode ? 'bg-indigo-950/10 border-indigo-900/30' : 'bg-indigo-50/50 border-indigo-100/50'}`}>
                                <label className="text-[9px] capitalize tracking-[0.2em] font-black text-indigo-400 mb-1 block">Selected Task</label>
                                <p className={`font-black tracking-tight ${isDarkMode ? 'text-slate-100' : 'text-slate-800'}`}>{selectedItem?.title}</p>
                            </div>
                            <div className="space-y-4 max-h-[40vh] overflow-y-auto pr-2 scrollbar-thin">
                                <div className="space-y-1.5">
                                    <label className={`text-sm font-semibold ${isDarkMode ? 'text-slate-300' : 'text-slate-700'}`}>Assign To Employee</label>
                                    <select
                                        required
                                        className={`w-full px-4 py-3 rounded-xl border outline-none font-bold transition-all focus:ring-2 focus:ring-indigo-500 ${isDarkMode ? 'bg-slate-900 border-slate-700 text-white' : 'bg-slate-50 border-slate-200 text-slate-900'}`}
                                        value={selectedEmployee} onChange={(e) => setSelectedEmployee(e.target.value)}
                                    >
                                        <option value="">Choose Employee...</option>
                                        {Array.isArray(employees) && employees.map(emp => (
                                            <option key={emp._id} value={emp._id}>{emp.fullName}</option>
                                        ))}
                                    </select>
                                </div>

                                <div className="space-y-1.5">
                                    <label className={`text-sm font-semibold ${isDarkMode ? 'text-slate-300' : 'text-slate-700'}`}>Deadline</label>
                                    <input
                                        type="date"
                                        className={`w-full px-4 py-3 rounded-xl border outline-none font-bold transition-all focus:ring-2 focus:ring-indigo-500 ${isDarkMode ? 'bg-slate-900 border-slate-700 text-white' : 'bg-slate-50 border-slate-200 text-slate-900'}`}
                                        value={assignDeadline} onChange={(e) => setAssignDeadline(e.target.value)}
                                    />
                                </div>

                                <div className="space-y-3 pt-2">
                                    <label className={`text-sm font-semibold flex items-center justify-between ${isDarkMode ? 'text-slate-300' : 'text-slate-700'}`}>
                                        Sub-Tasks (Bullet Points)
                                        <button type="button" onClick={() => setBullets([...bullets, ''])} className="text-indigo-500 hover:text-indigo-600 transition-colors">
                                            <FaPlus size={14} />
                                        </button>
                                    </label>
                                    {bullets.map((bullet, idx) => (
                                        <div key={idx} className="flex gap-2">
                                            <input
                                                type="text" placeholder={`Task detail ${idx + 1}...`}
                                                className={`flex-grow px-4 py-2 rounded-xl border outline-none text-sm ${isDarkMode ? 'bg-slate-900 border-slate-700 text-white' : 'bg-slate-50 border-slate-200 text-slate-900'}`}
                                                value={bullet} onChange={(e) => {
                                                    const newBullets = [...bullets];
                                                    newBullets[idx] = e.target.value;
                                                    setBullets(newBullets);
                                                }}
                                            />
                                            {bullets.length > 1 && (
                                                <button type="button" onClick={() => setBullets(bullets.filter((_, i) => i !== idx))} className="text-red-400 hover:text-red-500">
                                                    <FaTrash size={14} />
                                                </button>
                                            )}
                                        </div>
                                    ))}
                                </div>
                            </div>
                            <div className="flex gap-4 pt-4">
                                <button type="button" onClick={() => setShowAssignModal(false)} className={`flex-1 px-6 py-3 font-bold rounded-2xl transition-all ${isDarkMode ? 'bg-slate-800 text-slate-300 hover:bg-slate-700' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'}`}>
                                    Cancel
                                </button>
                                <button type="submit" className="flex-1 px-6 py-3 bg-indigo-600 text-white font-bold rounded-2xl hover:bg-indigo-700 shadow-lg shadow-indigo-900/20 active:scale-95 transition-all">
                                    Assign & Move
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            {/* Edit Modal */}
            {showEditModal && (
                <div className="fixed inset-0 z-[9999] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-in fade-in duration-300">
                    <div className={`w-full max-w-md rounded-3xl shadow-2xl border flex flex-col overflow-hidden animate-in zoom-in-95 duration-300 ${isDarkMode ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-100'}`}>
                        <div className={`p-6 border-b ${isDarkMode ? 'bg-slate-950/50 border-slate-800' : 'bg-slate-50/50 border-slate-100'}`}>
                            <h3 className={`text-xl font-bold ${isDarkMode ? 'text-white' : 'text-slate-900'}`}>Modify Directive</h3>
                            <p className="text-[10px] font-black text-indigo-500 capitalize tracking-widest mt-0.5">Admin Update Terminal</p>
                        </div>
                        <form onSubmit={handleEditSubmit} className="p-8 space-y-6">
                            <div className="space-y-4 max-h-[50vh] overflow-y-auto pr-2 scrollbar-thin">
                                <div className="space-y-1.5">
                                    <label className={`text-[10px] font-black capitalize tracking-widest ${isDarkMode ? 'text-slate-500' : 'text-slate-400'}`}>Identifier</label>
                                    <input
                                        required
                                        className={`w-full px-4 py-3 rounded-xl border outline-none font-bold transition-all focus:ring-2 focus:ring-indigo-500 ${isDarkMode ? 'bg-slate-900 border-slate-700 text-white' : 'bg-slate-50 border-slate-200 text-slate-900'}`}
                                        value={formData.title} onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                                    />
                                </div>
                                <div className="space-y-1.5">
                                    <label className={`text-[10px] font-black capitalize tracking-widest ${isDarkMode ? 'text-slate-500' : 'text-slate-400'}`}>Description</label>
                                    <textarea
                                        className={`w-full px-4 py-3 rounded-xl border outline-none text-sm transition-all focus:ring-2 focus:ring-indigo-500 min-h-[80px] ${isDarkMode ? 'bg-slate-900 border-slate-700 text-white' : 'bg-slate-50 border-slate-200 text-slate-900'}`}
                                        value={formData.description} onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                                    />
                                </div>
                                <div className="space-y-1.5">
                                    <label className={`text-[10px] font-black capitalize tracking-widest ${isDarkMode ? 'text-slate-500' : 'text-slate-400'}`}>Priority Matrix</label>
                                    <select
                                        className={`w-full px-4 py-3 rounded-xl border outline-none font-bold transition-all focus:ring-2 focus:ring-indigo-500 ${isDarkMode ? 'bg-slate-900 border-slate-700 text-white' : 'bg-slate-50 border-slate-200 text-slate-900'}`}
                                        value={formData.priority} onChange={(e) => setFormData({ ...formData, priority: e.target.value })}
                                    >
                                        <option value="Low">Low - Baseline</option>
                                        <option value="Medium">Medium - Standard</option>
                                        <option value="High">High - Critical</option>
                                        <option value="Urgent">Urgent - Priority Alpha</option>
                                    </select>
                                </div>

                                {formData.status !== "Raw Data" && (
                                    <div className="space-y-3 pt-2">
                                        <label className={`text-[10px] font-black capitalize tracking-widest flex items-center justify-between ${isDarkMode ? 'text-slate-500' : 'text-slate-400'}`}>
                                            Sub-Tasks (Bullet Points)
                                            <button type="button" onClick={() => setBullets([...bullets, ''])} className="text-indigo-500 hover:text-indigo-600 transition-colors">
                                                <FaPlus size={14} />
                                            </button>
                                        </label>
                                        {bullets.map((bullet, idx) => (
                                            <div key={idx} className="flex gap-2">
                                                <input
                                                    type="text" placeholder={`Step ${idx + 1}...`}
                                                    className={`flex-grow px-4 py-2 rounded-xl border outline-none text-sm ${isDarkMode ? 'bg-slate-900 border-slate-700 text-white' : 'bg-slate-50 border-slate-200 text-slate-900'}`}
                                                    value={bullet} onChange={(e) => {
                                                        const newBullets = [...bullets];
                                                        newBullets[idx] = e.target.value;
                                                        setBullets(newBullets);
                                                    }}
                                                />
                                                <button type="button" onClick={() => setBullets(bullets.filter((_, i) => i !== idx))} className="text-red-400 hover:text-red-500">
                                                    <FaTrash size={14} />
                                                </button>
                                            </div>
                                        ))}
                                    </div>
                                )}
                            </div>
                            <div className="flex gap-4 pt-4">
                                <button type="button" onClick={() => setShowEditModal(false)} className={`flex-1 px-6 py-3 font-bold rounded-2xl transition-all ${isDarkMode ? 'bg-slate-800 text-slate-300 hover:bg-slate-700' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'}`}>
                                    Cancel
                                </button>
                                <button type="submit" className="flex-1 px-6 py-3 bg-amber-600 text-white font-bold rounded-2xl hover:bg-amber-700 shadow-lg shadow-amber-900/20 active:scale-95 transition-all">
                                    Save Update
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            {/* View Details Modal */}
            {showViewModal && viewItem && (
                <div className="fixed inset-0 z-[9999] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-in fade-in duration-300">
                    <div className={`w-full max-w-2xl rounded-3xl shadow-2xl border flex flex-col overflow-hidden animate-in zoom-in-95 duration-300 ${isDarkMode ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-100'}`}>
                        <div className={`flex items-center justify-between p-6 border-b ${isDarkMode ? 'bg-slate-950/50 border-slate-800' : 'bg-slate-50/50 border-slate-100'}`}>
                            <div className="flex items-center gap-3">
                                <div className={`p-2 rounded-xl ${isDarkMode ? 'bg-slate-800' : 'bg-slate-100'}`}>
                                    <FaStickyNote className="text-indigo-500" size={20} />
                                </div>
                                <div>
                                    <h3 className={`text-xl font-black ${isDarkMode ? 'text-white' : 'text-slate-900'}`}>{viewItem.title}</h3>
                                    <p className="text-[10px] font-black text-indigo-500 capitalize tracking-widest mt-0.5">Workflow Detail View</p>
                                </div>
                            </div>
                            <button onClick={() => setShowViewModal(false)} className={`p-2 rounded-xl transition-all ${isDarkMode ? 'hover:bg-slate-800 text-slate-500' : 'hover:bg-slate-100 text-slate-400'}`}>
                                <FaTimes size={18} />
                            </button>
                        </div>
                        
                        <div className="p-8 space-y-8 max-h-[70vh] overflow-y-auto scrollbar-thin">
                            {/* Metadata Grid */}
                            <div className="grid grid-cols-2 gap-6">
                                <div className="space-y-1">
                                    <p className="text-[10px] font-black text-slate-400 capitalize tracking-widest">Priority Status</p>
                                    <div className="flex">
                                        <span className={`px-3 py-1 rounded-lg text-[10px] font-bold capitalize tracking-wider ${getPriorityBadgeClass(viewItem.priority)}`}>
                                            {viewItem.priority || 'Medium'}
                                        </span>
                                    </div>
                                </div>
                                <div className="space-y-1">
                                    <p className="text-[10px] font-black text-slate-400 capitalize tracking-widest">Workflow Phase</p>
                                    <div className="flex items-center gap-1.5 font-bold text-slate-600 dark:text-slate-300">
                                        <div className="w-2 h-2 rounded-full bg-indigo-500" />
                                        {viewItem.status}
                                    </div>
                                </div>
                                {viewItem.client && (
                                    <div className="space-y-1">
                                        <p className="text-[10px] font-black text-slate-400 capitalize tracking-widest">Client Instance</p>
                                        <div className="flex items-center gap-2 text-slate-700 dark:text-slate-200 font-bold">
                                            <FaBuilding className="text-indigo-400" size={14} />
                                            {viewItem.client.companyName || viewItem.client.name}
                                        </div>
                                    </div>
                                )}
                                {viewItem.deadline && (
                                    <div className="space-y-1">
                                        <p className="text-[10px] font-black text-slate-400 capitalize tracking-widest">Timeline Target</p>
                                        <div className="flex items-center gap-2 text-rose-500 font-bold">
                                            <FaCalendarAlt size={14} />
                                            {formatDateOnlyConsistent(viewItem.deadline)}
                                        </div>
                                    </div>
                                )}
                            </div>

                            {/* Description Section */}
                            <div className="space-y-3">
                                <p className="text-[10px] font-black text-slate-400 capitalize tracking-widest flex items-center gap-2">
                                    Full Description
                                    <span className="h-[1px] flex-grow bg-slate-100 dark:bg-slate-800" />
                                </p>
                                <div className={`p-6 rounded-2xl border leading-relaxed text-sm ${isDarkMode ? 'bg-slate-950/30 border-slate-800 text-slate-300' : 'bg-slate-50/50 border-slate-100 text-slate-600'}`}>
                                    {viewItem.description || "No detailed description provided."}
                                </div>
                            </div>

                            {/* Parent Reference if applicable */}
                            {viewItem.parentId && (
                                <div className="p-4 rounded-2xl bg-indigo-50/50 dark:bg-indigo-900/10 border border-indigo-100/50 dark:border-indigo-900/20">
                                    <p className="text-[9px] font-black text-indigo-400 capitalize tracking-[0.2em] mb-1">Origin Reference</p>
                                    <p className="text-xs font-bold text-slate-700 dark:text-slate-300">Parent: {viewItem.parentId.title}</p>
                                </div>
                            )}
                        </div>

                        <div className={`p-6 border-t flex justify-end gap-4 ${isDarkMode ? 'bg-slate-950/20 border-slate-800' : 'bg-slate-50/20 border-slate-100'}`}>
                            <button
                                onClick={() => {
                                    setShowViewModal(false);
                                    handleOpenEditModal(viewItem);
                                }}
                                className="px-6 py-2.5 bg-indigo-600 text-white font-bold rounded-xl hover:bg-indigo-700 transition-all shadow-lg shadow-indigo-900/20 flex items-center gap-2 text-sm"
                            >
                                <FaEdit size={14} />
                                Edit Directive
                            </button>
                            <button
                                onClick={() => setShowViewModal(false)}
                                className={`px-6 py-2.5 font-bold rounded-xl transition-all text-sm ${isDarkMode ? 'bg-slate-800 text-slate-300' : 'bg-slate-100 text-slate-600'}`}
                            >
                                Close View
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* Requirements Modal */}
            {showRequirementsModal && requirementsItem && (
                <div className="fixed inset-0 z-[9999] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-in fade-in duration-300">
                    <div className={`w-full max-w-lg rounded-3xl shadow-2xl border flex flex-col overflow-hidden animate-in zoom-in-95 duration-300 ${isDarkMode ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-100'}`}>

                        {/* Header */}
                        <div className={`p-6 border-b ${isDarkMode ? 'bg-slate-950/50 border-slate-800' : 'bg-slate-50/50 border-slate-100'}`}>
                            <div className="flex items-start justify-between gap-4">
                                <div className="flex-1 min-w-0">
                                    <div className="flex items-center gap-2 mb-1">
                                        <FaClipboardList className="text-indigo-500 shrink-0" size={14} />
                                        <p className="text-[10px] font-black text-indigo-500 capitalize tracking-widest">Filter Data Requirements</p>
                                    </div>
                                    <h3 className={`text-lg font-black tracking-tight line-clamp-1 ${isDarkMode ? 'text-white' : 'text-slate-900'}`}>
                                        {requirementsItem.title}
                                    </h3>
                                    <p className={`text-[11px] mt-0.5 line-clamp-1 ${isDarkMode ? 'text-slate-400' : 'text-slate-500'}`}>
                                        {requirementsItem.description}
                                    </p>
                                </div>
                                <button onClick={() => setShowRequirementsModal(false)} className={`p-2 rounded-xl transition-all shrink-0 ${isDarkMode ? 'hover:bg-slate-800 text-slate-500' : 'hover:bg-slate-100 text-slate-400'}`}>
                                    <FaTimes size={16} />
                                </button>
                            </div>

                            {/* Progress Bar */}
                            {requirementsList.length > 0 && (() => {
                                const doneCount = requirementsList.filter(r => r.isCompleted).length;
                                const pct = Math.round((doneCount / requirementsList.length) * 100);
                                const barColor = pct === 100 ? '#10b981' : pct > 0 ? '#f97316' : '#ef4444';
                                return (
                                    <div className="mt-4">
                                        <div className="flex justify-between items-center mb-1.5">
                                            <span className={`text-[10px] font-bold capitalize tracking-widest ${isDarkMode ? 'text-slate-400' : 'text-slate-500'}`}>Progress</span>
                                            <span className="text-[10px] font-black" style={{ color: barColor }}>{doneCount}/{requirementsList.length} — {pct}%</span>
                                        </div>
                                        <div className={`h-2 rounded-full overflow-hidden ${isDarkMode ? 'bg-slate-800' : 'bg-slate-100'}`}>
                                            <div className="h-full rounded-full transition-all duration-500" style={{ width: `${pct}%`, backgroundColor: barColor }} />
                                        </div>
                                        {pct === 100
                                            ? <p className="text-[10px] font-black text-emerald-500 mt-1.5 flex items-center gap-1"><FaCheck size={9} /> All requirements complete — ready to assign!</p>
                                            : <p className="text-[10px] font-bold text-rose-400 mt-1.5">⚠ Complete all requirements before assigning</p>
                                        }
                                    </div>
                                );
                            })()}

                            {requirementsList.length === 0 && (
                                <div className={`mt-4 flex items-center gap-2 p-3 rounded-xl border ${isDarkMode ? 'bg-rose-950/10 border-rose-900/30 text-rose-400' : 'bg-rose-50 border-rose-100 text-rose-500'}`}>
                                    <span className="text-[10px] font-bold">⚠ No requirements added. Add at least one before assigning.</span>
                                </div>
                            )}
                        </div>

                        {/* Requirements List */}
                        <div className="p-6 space-y-3 max-h-[35vh] overflow-y-auto scrollbar-thin">
                            {requirementsList.length === 0 && (
                                <p className={`text-center text-sm font-medium py-4 ${isDarkMode ? 'text-slate-500' : 'text-slate-400'}`}>
                                    No requirements yet. Add one below.
                                </p>
                            )}
                            {requirementsList.map((req, idx) => (
                                <div key={idx} className={`flex items-center gap-3 p-3 rounded-xl border transition-all ${req.isCompleted
                                    ? isDarkMode ? 'bg-emerald-950/20 border-emerald-800/30' : 'bg-emerald-50 border-emerald-100'
                                    : isDarkMode ? 'bg-slate-800/50 border-slate-700/50' : 'bg-slate-50 border-slate-200'
                                    }`}>
                                    <button
                                        onClick={() => handleToggleRequirementLocal(idx)}
                                        className={`w-5 h-5 rounded-md border-2 flex items-center justify-center shrink-0 transition-all ${req.isCompleted ? 'bg-emerald-500 border-emerald-500 text-white' : isDarkMode ? 'border-slate-600 hover:border-emerald-500' : 'border-slate-300 hover:border-emerald-400'
                                            }`}
                                    >
                                        {req.isCompleted && <FaCheck size={9} />}
                                    </button>
                                    <span className={`flex-1 text-sm font-medium ${req.isCompleted ? 'line-through opacity-60' : ''} ${isDarkMode ? 'text-slate-200' : 'text-slate-700'}`}>
                                        {req.text}
                                    </span>
                                    <button
                                        onClick={() => handleRemoveRequirement(idx)}
                                        className={`p-1.5 rounded-lg transition-all ${isDarkMode ? 'hover:bg-rose-950/40 text-slate-500 hover:text-rose-400' : 'hover:bg-rose-50 text-slate-400 hover:text-rose-500'}`}
                                    >
                                        <FaTrash size={11} />
                                    </button>
                                </div>
                            ))}
                        </div>

                        {/* Add Requirement Input */}
                        <div className={`px-6 pb-4 border-t pt-4 ${isDarkMode ? 'border-slate-800' : 'border-slate-100'}`}>
                            <div className="flex gap-2">
                                <input
                                    type="text"
                                    placeholder="Add a requirement... (press Enter)"
                                    value={newRequirementText}
                                    onChange={(e) => setNewRequirementText(e.target.value)}
                                    onKeyDown={(e) => e.key === 'Enter' && (e.preventDefault(), handleAddRequirement())}
                                    className={`flex-1 px-4 py-2.5 rounded-xl border text-sm outline-none focus:ring-2 focus:ring-indigo-500 transition-all ${isDarkMode ? 'bg-slate-800 border-slate-700 text-white placeholder-slate-500' : 'bg-slate-50 border-slate-200 text-slate-900 placeholder-slate-400'}`}
                                />
                                <button
                                    onClick={handleAddRequirement}
                                    className="px-4 py-2.5 bg-indigo-600 text-white rounded-xl hover:bg-indigo-700 active:scale-95 transition-all"
                                >
                                    <FaPlus size={13} />
                                </button>
                            </div>
                        </div>

                        {/* Footer */}
                        <div className="px-6 pb-6 flex gap-3">
                            <button
                                onClick={() => setShowRequirementsModal(false)}
                                className={`flex-1 px-5 py-3 font-bold rounded-2xl transition-all ${isDarkMode ? 'bg-slate-800 text-slate-300 hover:bg-slate-700' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'}`}
                            >
                                Cancel
                            </button>
                            <button
                                onClick={handleSaveRequirements}
                                className="flex-1 px-5 py-3 bg-indigo-600 text-white font-bold rounded-2xl hover:bg-indigo-700 shadow-lg shadow-indigo-900/20 active:scale-95 transition-all"
                            >
                                Save Requirements
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </React.Fragment>
    );
};

export default KanbanBoard;
