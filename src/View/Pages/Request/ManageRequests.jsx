import React, { useState, useEffect } from "react";
import axios from "axios";
import { useTheme } from "../../../context/ThemeContext";
import {
    FaCheck,
    FaTimes,
    FaInfoCircle,
    FaFilter,
    FaSearch,
    FaUserCircle,
    FaCalendarAlt,
    FaExclamationTriangle,
    FaTrashAlt
} from "react-icons/fa"; 
import { IoCheckmarkCircle, IoCloseCircle } from "react-icons/io5";

import { API_BASE_URL } from "../../../config";

const ManageRequests = () => {
    const { isDarkMode } = useTheme();
    const adminUser = JSON.parse(localStorage.getItem("user"));
    const [requests, setRequests] = useState([]);
    const [loading, setLoading] = useState(true);
    const [filter, setFilter] = useState("Pending");
    const [searchTerm, setSearchTerm] = useState("");

    // Action Modal State
    const [selectedRequest, setSelectedRequest] = useState(null);
    const [feedback, setFeedback] = useState("");
    const [actionLoading, setActionLoading] = useState(false);
    const [viewRequestDetails, setViewRequestDetails] = useState(false);
    const [detailedRequest, setDetailedRequest] = useState(null);

    useEffect(() => {
        fetchAllRequests();
    }, []);

    const fetchAllRequests = async () => {
        try {
            setLoading(true);
            const res = await axios.get(`${API_BASE_URL}/requests/all?userId=${adminUser._id}`);
            setRequests(res.data);
        } catch (err) {
            console.error("Error fetching all requests:", err);
        } finally {
            setLoading(false);
        }
    };

    const handleAction = async (status, reqId = null) => {
        const id = reqId || selectedRequest?._id;
        if (!id) return;

        try {
            setActionLoading(true);
            await axios.patch(`${API_BASE_URL}/requests/${id}/status`, {
                status,
                feedback,
                adminId: adminUser._id
            });
            setSelectedRequest(null);
            setFeedback("");
            fetchAllRequests();
        } catch (err) {
            console.error(`Error ${status.toLowerCase()}ing request:`, err);
            alert("Action failed");
        } finally {
            setActionLoading(false);
        }
    };

    const handleDelete = async (requestId) => {
        if (!window.confirm("Are you sure you want to delete this request permanently?")) return;

        try {
            setActionLoading(true);
            await axios.delete(`${API_BASE_URL}/requests/${requestId}`);
            fetchAllRequests();
        } catch (err) {
            console.error("Error deleting request:", err);
            alert("Delete failed");
        } finally {
            setActionLoading(false);
        }
    };

    const filteredRequests = requests.filter(req => {
        const matchesFilter = filter === "All" || req.status === filter;
        const matchesSearch =
            req.subject.toLowerCase().includes(searchTerm.toLowerCase()) ||
            req.employee?.fullName?.toLowerCase().includes(searchTerm.toLowerCase());
        return matchesFilter && matchesSearch;
    });

    const getPriorityStyle = (p) => {
        switch (p) {
            case "Urgent": return "text-rose-500 bg-rose-500/10 border-rose-500/20";
            case "High": return "text-orange-500 bg-orange-500/10 border-orange-500/20";
            case "Medium": return "text-blue-500 bg-blue-500/10 border-blue-500/20";
            default: return "text-slate-500 bg-slate-500/10 border-slate-500/20";
        }
    };

    return (
        <div className={`p-4 min-h-screen transition-colors duration-300 ${isDarkMode ? "bg-slate-950 text-slate-200" : "bg-slate-50 text-gray-800"}`}>
            {/* Header & Controls */}
            <div className="mb-6 flex flex-col md:flex-row md:justify-between md:items-end gap-4">
                <div>
                    <h1 className={`text-xl font-bold tracking-tight ${isDarkMode ? 'text-blue-400' : 'text-blue-900'}`}>
                        Manage <span className={isDarkMode ? 'text-slate-100' : 'text-slate-900'}>Requests</span>
                    </h1>
                    <p className={`mt-1 text-[10px] font-medium uppercase tracking-widest opacity-60 ${isDarkMode ? 'text-slate-400' : 'text-blue-400'}`}>
                        Review and respond to organizational tickets
                    </p>
                </div>
                
                <div className="flex flex-col md:flex-row items-center gap-4 w-full md:w-auto">
                    {/* Search */}
                    <div className={`relative w-full md:w-72 group`}>
                        <FaSearch className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-500 group-focus-within:text-blue-500 transition-colors size-3" />
                        <input
                            type="text"
                            placeholder="Search by name or subject..."
                            value={searchTerm}
                            onChange={(e) => setSearchTerm(e.target.value)}
                            className={`w-full pl-10 pr-4 py-2 rounded-sm text-xs outline-none border transition-all shadow-md ${isDarkMode ? 'bg-slate-900 border-slate-800 focus:border-blue-500 text-white' : 'bg-white border-gray-100 focus:border-blue-500'}`}
                        />
                    </div>

                    {/* Filter Tabs */}
                    <div className={`flex p-1 rounded-md border ${isDarkMode ? 'bg-slate-900 border-slate-800' : 'bg-white border-gray-100 shadow-md shadow-blue-900/5'}`}>
                        {["Pending", "Approved", "Rejected", "All"].map(status => (
                            <button
                                key={status}
                                onClick={() => setFilter(status)}
                                className={`px-3 py-1 transition-all cursor-pointer border-none ${filter === status
                                    ? "bg-blue-600 text-white shadow-md rounded-sm"
                                    : "text-gray-500 hover:text-blue-500 bg-transparent"
                                    }`}
                            >
                                {status}
                            </button>
                        ))}
                    </div>
                </div>
            </div>

            <div className={`rounded-lg shadow overflow-hidden border transition-all duration-300 ${isDarkMode ? 'bg-slate-900 border-slate-800 shadow-blue-950/10' : 'bg-white border-gray-100 shadow-blue-900/5'}`}>
                {/* Desktop Table View */}
                <div className="hidden md:block overflow-x-auto">
                    <table className="w-full text-left border-collapse">
                        <thead className={`${isDarkMode ? 'bg-slate-950 text-slate-500' : 'bg-gray-50 text-gray-400'} border-b ${isDarkMode ? 'border-slate-800' : 'border-gray-100'} uppercase text-[10px] tracking-widest font-medium`}>
                            <tr>
                                <th className="px-3 py-2.5 text-center">#</th>
                                <th className="px-3 py-2.5 text-left">Employee</th>
                                <th className="px-3 py-2.5 text-center">Priority</th>
                                <th className="px-3 py-2.5 text-center">Date</th>
                                <th className="px-3 py-2.5 text-left">Subject & Description</th>
                                <th className="px-3 py-2.5 text-center">Status</th>
                                <th className="px-3 py-2.5 text-center">Delete</th>
                            </tr>
                        </thead>
                        <tbody className={`divide-y ${isDarkMode ? 'divide-slate-800/50' : 'divide-gray-50'}`}>
                            {filteredRequests.map((req, index) => (
                                <tr
                                    key={req._id}
                                    onClick={() => { setDetailedRequest(req); setViewRequestDetails(true); }}
                                    className={`cursor-pointer transition-colors ${isDarkMode ? 'hover:bg-slate-800/40' : 'hover:bg-blue-50/50'}`}
                                >
                                    <td className="px-3 py-2.5 text-center font-medium text-xs text-slate-500">
                                        {index + 1}
                                    </td>
                                    <td className="px-3 py-2.5">
                                        <div className={`font-medium text-xs ${isDarkMode ? 'text-white' : 'text-gray-900'}`}>
                                            {req.employee?.fullName || "Unknown"}
                                        </div>
                                        
                                    </td>
                                    <td className="px-3 py-2.5 text-center">
                                        <span className={`px-2 py-0.5 rounded border text-[10px] ${getPriorityStyle(req.priority)}`}>
                                            {req.priority}
                                        </span>
                                    </td>
                                    <td className="px-3 py-2.5 text-center text-xs text-gray-500">
                                        {new Date(req.createdAt).toLocaleDateString()}
                                    </td>
                                    <td className="px-3 py-2.5">
                                        <div className={`text-xs font-bold line-clamp-1 mb-0.5 ${isDarkMode ? 'text-slate-300' : 'text-gray-700'}`}>
                                            {req.subject}
                                        </div>
                                        <div className={`text-[10px] line-clamp-1 italic ${isDarkMode ? 'text-slate-500' : 'text-gray-500'}`}>
                                            "{req.description}"
                                        </div>
                                        {req.feedback && req.status !== "Pending" && (
                                            <div className={`mt-1 text-[9px] line-clamp-1 ${isDarkMode ? 'text-blue-400' : 'text-blue-600'}`}>
                                                Feedback: {req.feedback}
                                            </div>
                                        )}
                                    </td>
                                    <td className="px-3 py-2.5 text-center">
                                        <div className="flex flex-col items-center gap-2">
                                            {req.status !== "Pending" && (
                                                <span
                                                    className={`px-2 py-0.5 rounded-full text-[8px] font-bold uppercase border 
                                                                ${req.status === "Approved"
                                                        ? (isDarkMode ? "bg-emerald-900/20 text-emerald-400 border-emerald-900/40" : "bg-green-100 text-green-700 border-green-200")
                                                        : (isDarkMode ? "bg-rose-900/20 text-rose-400 border-rose-900/40" : "bg-red-100 text-red-700 border-red-200")
                                                        }`}
                                                >
                                                    {req.status}
                                                </span>
                                            )}

                                            {req.status === "Pending" ? (
                                                <div className="flex justify-center gap-2">
                                                    <button
                                                        onClick={(e) => { e.stopPropagation(); handleAction("Approved", req._id); }}
                                                        className={`p-1 border-none rounded-full transition-all hover:scale-110 cursor-pointer ${isDarkMode ? 'text-emerald-400 bg-emerald-900/30 hover:bg-emerald-800/40' : 'text-green-500 bg-green-50 hover:text-green-600 shadow-sm'}`}
                                                        title="Approve"
                                                    >
                                                        <IoCheckmarkCircle size={18} />
                                                    </button>
                                                    <button
                                                        onClick={(e) => { e.stopPropagation(); handleAction("Rejected", req._id); }}
                                                        className={`p-1 border-none rounded-full transition-all hover:scale-110 cursor-pointer ${isDarkMode ? 'text-rose-400 bg-rose-900/30 hover:bg-rose-800/40' : 'text-red-500 bg-red-50 hover:text-red-600 shadow-sm'}`}
                                                        title="Reject"
                                                    >
                                                        <IoCloseCircle size={18} />
                                                    </button>
                                                </div>
                                            ) : null}
                                        </div>
                                    </td>
                                    <td className="px-3 py-2.5 text-center">
                                        <button
                                            onClick={(e) => { e.stopPropagation(); handleDelete(req._id); }}
                                            className={`p-1.5 rounded-md transition-colors border-none cursor-pointer ${isDarkMode ? 'hover:bg-slate-800 text-slate-500 hover:text-rose-500' : 'hover:bg-rose-50 text-gray-400 hover:text-rose-600'}`}
                                            title="Delete Request"
                                        >
                                            <FaTrashAlt size={12} />
                                        </button>
                                    </td>
                                </tr>
                            ))}
                            {filteredRequests.length === 0 && !loading && (
                                <tr>
                                    <td colSpan="7" className="px-3 py-8 text-center text-xs text-gray-500 font-medium uppercase tracking-widest">
                                        No requests found.
                                    </td>
                                </tr>
                            )}
                        </tbody>
                    </table>
                </div>

                {/* Mobile Card View */}
                <div className="md:hidden p-3 space-y-3">
                    {filteredRequests.map((req) => (
                        <div key={req._id} onClick={() => { setDetailedRequest(req); setViewRequestDetails(true); }} className={`cursor-pointer rounded-lg p-3 border transition-all duration-300 ${isDarkMode ? 'bg-slate-950/40 border-slate-800' : 'bg-white border-gray-100'}`}>
                            <div className="flex justify-between items-start mb-3">
                                <div>
                                    <h4 className={`font-bold text-xs tracking-tight ${isDarkMode ? 'text-white' : 'text-gray-900'}`}>
                                        {req.employee?.fullName || "Unknown"}
                                    </h4>
                                    
                                </div>
                                {req.status !== "Pending" && (
                                <span
                                    className={`px-2 py-0.5 rounded-full text-[8px] font-bold uppercase border tracking-tight 
                                        ${req.status === "Approved"
                                            ? (isDarkMode ? "bg-emerald-900/20 text-emerald-400 border-emerald-900/40" : "bg-green-100 text-green-700 border-green-200")
                                            : (isDarkMode ? "bg-rose-900/20 text-rose-400 border-rose-900/40" : "bg-red-100 text-red-700 border-red-200")
                                        }`}
                                >
                                    {req.status}
                                </span>
                                )}
                            </div>

                            <div className="flex items-center gap-3 py-3 border-y border-dashed border-gray-100 dark:border-slate-800 mb-3">
                                <div className="flex-1">
                                    <p className="text-[8px] font-medium text-slate-500 uppercase tracking-widest mb-0.5">Date</p>
                                    <p className={`text-[11px] font-medium ${isDarkMode ? 'text-slate-300' : 'text-gray-700'}`}>{new Date(req.createdAt).toLocaleDateString()}</p>
                                </div>
                                <div className="flex-none">
                                    <span className={`px-2 py-0.5 rounded-md text-[8px] font-medium uppercase tracking-widest ${getPriorityStyle(req.priority)}`}>
                                        {req.priority}
                                    </span>
                                </div>
                                <div className="flex-none text-right">
                                    <button
                                        onClick={(e) => { e.stopPropagation(); handleDelete(req._id); }}
                                        className={`p-1 rounded-md transition-colors border-none cursor-pointer ${isDarkMode ? 'hover:bg-slate-800 text-slate-500 hover:text-rose-500' : 'hover:bg-rose-50 text-gray-400 hover:text-rose-600'}`}
                                        title="Delete Request"
                                    >
                                        <FaTrashAlt size={12} />
                                    </button>
                                </div>
                            </div>

                            <div className="mb-3">
                                <p className="text-[10px] font-bold mb-0.5 text-blue-500">{req.subject}</p>
                                <p className={`text-[11px] italic font-medium leading-relaxed line-clamp-1 ${isDarkMode ? 'text-slate-400' : 'text-gray-600'}`}>"{req.description}"</p>
                            </div>

                            {req.status === "Pending" ? (
                                <div className="flex gap-2">
                                    <button
                                        onClick={(e) => { e.stopPropagation(); handleAction("Approved", req._id); }}
                                        className="flex-1 flex items-center justify-center border-none gap-2 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg font-bold uppercase text-[9px] tracking-widest active:scale-95 transition-all"
                                    >
                                        <IoCheckmarkCircle size={14} /> Approve
                                    </button>
                                    <button
                                        onClick={(e) => { e.stopPropagation(); handleAction("Rejected", req._id); }}
                                        className="flex-1 flex items-center justify-center border-none gap-2 py-2.5 bg-rose-600 hover:bg-rose-700 text-white rounded-lg font-bold uppercase text-[9px] tracking-widest active:scale-95 transition-all"
                                    >
                                        <IoCloseCircle size={14} /> Reject
                                    </button>
                                </div>
                            ) : req.feedback ? (
                                <div className={`p-2 mt-2 rounded border text-[10px] ${isDarkMode ? 'bg-slate-900 border-slate-800 text-slate-400' : 'bg-gray-50 border-gray-100 text-gray-600'}`}>
                                    <span className="font-bold text-blue-500">Feedback: </span>{req.feedback}
                                </div>
                            ) : null}
                        </div>
                    ))}
                    {filteredRequests.length === 0 && !loading && (
                        <div className="py-12 text-center text-xs text-gray-500 font-medium uppercase tracking-widest">No Requests Found</div>
                    )}
                </div>
            </div>

            {/* Action Modal */}
            {selectedRequest && (
                <div className="fixed inset-0 z-[200] flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-md animate-fadeIn">
                    <div className={`w-full max-w-lg rounded-xl border shadow-2xl animate-zoomIn ${isDarkMode ? 'bg-slate-900 border-slate-800' : 'bg-white border-gray-100'}`}>
                        <div className={`p-6 border-b flex justify-between items-center ${isDarkMode ? 'bg-slate-950/40 border-slate-800' : 'bg-gray-50/40 border-gray-50'}`}>
                            <div>
                                <p className="text-[10px] text-blue-500 tracking-wider mb-1">Request Review</p>
                                <h2 className={`text-lg tracking-tight ${isDarkMode ? 'text-white' : 'text-slate-900'}`}>{selectedRequest.subject}</h2>
                            </div>
                            <button onClick={() => {setSelectedRequest(null); setFeedback("");}} className={`p-2 border-none rounded-md transition-all cursor-pointer ${isDarkMode ? 'bg-slate-800 text-slate-400 hover:text-white' : 'bg-gray-100 text-gray-500 hover:bg-gray-200'}`}><FaTimes /></button>
                        </div>

                        <div className="p-6 space-y-5">
                            <div className={`p-4 rounded-md border leading-relaxed text-xs font-medium ${isDarkMode ? 'bg-slate-950/40 border-slate-800 text-slate-300' : 'bg-gray-50/60 border-gray-100 text-gray-600'}`}>
                                "{selectedRequest.description}"
                            </div>

                            <div className="space-y-1.5">
                                <label className="text-[9px] text-gray-500 tracking-wider ml-1 text-center block">Admin Feedback (Optional)</label>
                                <textarea
                                    rows="3"
                                    placeholder="Provide context for your decision..."
                                    value={feedback}
                                    onChange={(e) => setFeedback(e.target.value)}
                                    className={`w-full px-4 py-3 rounded-md text-xs outline-none border transition-all resize-none ${isDarkMode ? 'bg-slate-950 border-slate-800 focus:border-blue-500 text-white' : 'bg-white border-gray-200 focus:border-blue-500 shadow-sm'}`}
                                />
                            </div>

                            <div className="flex gap-3 pt-2">
                                <button
                                    onClick={() => handleAction("Approved")}
                                    disabled={actionLoading}
                                    className="flex-1 py-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[10px] shadow-lg active:scale-95 transition-all outline-none border-none cursor-pointer flex items-center justify-center gap-2"
                                >
                                    <IoCheckmarkCircle size={14} /> Approve
                                </button>
                                <button
                                    onClick={() => handleAction("Rejected")}
                                    disabled={actionLoading}
                                    className="flex-1 py-2.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-[10px] shadow-lg active:scale-95 transition-all outline-none border-none cursor-pointer flex items-center justify-center gap-2"
                                >
                                    <IoCloseCircle size={14} /> Reject
                                </button>
                            </div>
                        </div>
                    </div>
                </div>
            )}
        
            {/* Details Modal */}
            {viewRequestDetails && detailedRequest && (
                <div className="fixed inset-0 z-[300] flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-md animate-fadeIn" onClick={() => setViewRequestDetails(false)}>
                    <div className={`w-full max-w-lg rounded-xl border shadow-2xl animate-zoomIn ${isDarkMode ? 'bg-slate-900 border-slate-800' : 'bg-white border-gray-100'}`} onClick={(e) => e.stopPropagation()}>
                        <div className={`p-6 border-b flex justify-between items-center ${isDarkMode ? 'bg-slate-950/40 border-slate-800' : 'bg-gray-50/40 border-gray-50'}`}>
                            <div>
                                <p className="text-[10px] text-blue-500 tracking-wider mb-1">Request Details</p>
                                <h2 className={`text-lg font-bold tracking-tight ${isDarkMode ? 'text-white' : 'text-slate-900'}`}>{detailedRequest.subject}</h2>
                            </div>
                            <button onClick={() => setViewRequestDetails(false)} className={`p-2 border-none rounded-md transition-all cursor-pointer ${isDarkMode ? 'bg-slate-800 text-slate-400 hover:text-white' : 'bg-gray-100 text-gray-500 hover:bg-gray-200'}`}><FaTimes /></button>
                        </div>
                        <div className="p-6 space-y-4">
                            <div className="grid grid-cols-2 gap-4">
                                <div>
                                    <p className="text-[9px] text-gray-500 uppercase tracking-widest">Employee</p>
                                    <p className={`text-xs font-bold ${isDarkMode ? 'text-white' : 'text-gray-900'}`}>{detailedRequest.employee?.fullName || 'Unknown'}</p>
                                </div>
                                <div>
                                    <p className="text-[9px] text-gray-500 uppercase tracking-widest">Date</p>
                                    <p className={`text-xs font-bold ${isDarkMode ? 'text-white' : 'text-gray-900'}`}>{new Date(detailedRequest.createdAt).toLocaleDateString()}</p>
                                </div>
                                <div>
                                    <p className="text-[9px] text-gray-500 uppercase tracking-widest">Priority</p>
                                    <span className={`px-2 py-0.5 rounded border text-[10px] ${getPriorityStyle(detailedRequest.priority)}`}>{detailedRequest.priority}</span>
                                </div>
                                <div>
                                    <p className="text-[9px] text-gray-500 uppercase tracking-widest">Status</p>
                                    <span className={`px-2 py-0.5 rounded-full text-[8px] font-bold uppercase border ${detailedRequest.status === "Pending" ? (isDarkMode ? "bg-amber-900/20 text-yellow-400 border-amber-900/40" : "bg-yellow-100 text-yellow-700 border-yellow-200") : detailedRequest.status === "Approved" ? (isDarkMode ? "bg-emerald-900/20 text-emerald-400 border-emerald-900/40" : "bg-green-100 text-green-700 border-green-200") : (isDarkMode ? "bg-rose-900/20 text-rose-400 border-rose-900/40" : "bg-red-100 text-red-700 border-red-200")}`}>{detailedRequest.status}</span>
                                </div>
                            </div>
                            <div className={`p-4 rounded-md border leading-relaxed text-xs font-medium ${isDarkMode ? 'bg-slate-950/40 border-slate-800 text-slate-300' : 'bg-gray-50/60 border-gray-100 text-gray-600'}`}>
                                {detailedRequest.description}
                            </div>
                            {detailedRequest.feedback && detailedRequest.status !== "Pending" && (
                                <div className={`p-3 rounded border text-[11px] ${isDarkMode ? 'bg-blue-900/20 border-blue-900/40 text-blue-300' : 'bg-blue-50 border-blue-100 text-blue-700'}`}>
                                    <span className="font-bold">Admin Feedback: </span>{detailedRequest.feedback}
                                </div>
                            )}
                        </div>
                    </div>
                </div>
            )}

        </div>
    );
};
export default ManageRequests;
