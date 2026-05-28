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

    const handleAction = async (status) => {
        if (!selectedRequest) return;

        try {
            setActionLoading(true);
            await axios.patch(`${API_BASE_URL}/requests/${selectedRequest._id}/status`, {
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
            req.employee?.name?.toLowerCase().includes(searchTerm.toLowerCase());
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
        <div className={`min-h-screen p-4 lg:p-6 transition-colors duration-500 ${isDarkMode ? "bg-slate-950 text-white" : "bg-gray-50 text-slate-900"}`}>
            <div className="max-w-[1400px] mx-auto">
                {/* Header & Controls */}
                <div className="flex flex-col xl:flex-row justify-between items-start xl:items-center gap-6 mb-8">
                    <div className="flex items-center gap-4">
                        <div className={`w-12 h-12 rounded-2xl flex items-center justify-center text-orange-500 border-2 transition-all duration-500 shadow-xl ${isDarkMode ? 'bg-slate-900 border-slate-800' : 'bg-white border-orange-50'}`}>
                            <FaExclamationTriangle size={20} />
                        </div>
                        <div>
                            <h1 className={`text-3xl font-black tracking-tighter leading-none ${isDarkMode ? 'text-white' : 'text-slate-900'}`}>Manage Requests</h1>
                            <p className="text-[10px] font-black text-gray-500 uppercase tracking-[0.2em] mt-2 italic">Review and respond to organizational tickets</p>
                        </div>
                    </div>

                    <div className="flex flex-col md:flex-row items-center gap-4 w-full xl:w-auto">
                        {/* Search */}
                        <div className={`relative w-full md:w-72 group`}>
                            <FaSearch className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-500 group-focus-within:text-blue-500 transition-colors size-3" />
                            <input
                                type="text"
                                placeholder="Search by name or subject..."
                                value={searchTerm}
                                onChange={(e) => setSearchTerm(e.target.value)}
                                className={`w-full pl-10 pr-4 py-2.5 rounded-xl text-xs font-black outline-none border transition-all shadow-md ${isDarkMode ? 'bg-slate-900 border-slate-800 focus:border-blue-500 text-white' : 'bg-white border-gray-100 focus:border-blue-500'}`}
                            />
                        </div>

                        {/* Filter Tabs */}
                        <div className={`flex p-1 rounded-xl border ${isDarkMode ? 'bg-slate-900 border-slate-800' : 'bg-white border-gray-100 shadow-md shadow-blue-900/5'}`}>
                            {["Pending", "Approved", "Rejected", "All"].map(status => (
                                <button
                                    key={status}
                                    onClick={() => setFilter(status)}
                                    className={`px-4 py-1.5 rounded-lg text-[9px] font-black uppercase tracking-widest transition-all cursor-pointer border-none ${filter === status
                                        ? "bg-blue-600 text-white shadow-md"
                                        : "text-gray-500 hover:text-blue-500 bg-transparent"
                                        }`}
                                >
                                    {status}
                                </button>
                            ))}
                        </div>
                    </div>
                </div>

                {/* Main List */}
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5">
                    {loading ? (
                        <div className="col-span-full py-16 text-center font-black uppercase tracking-widest text-gray-500 animate-pulse text-xs">Scanning Requests System...</div>
                    ) : filteredRequests.length === 0 ? (
                        <div className="col-span-full py-16 text-center flex flex-col items-center gap-3">
                            <div className="w-16 h-16 rounded-full bg-blue-500/5 flex items-center justify-center text-gray-300 border-2 border-dashed border-gray-100">
                                <FaFilter size={20} />
                            </div>
                            <p className="text-xs font-black uppercase tracking-widest text-gray-400 italic">No {filter !== 'All' ? filter.toLowerCase() : ''} requests found</p>
                        </div>
                    ) : (
                        filteredRequests.map((req) => (
                            <div
                                key={req._id}
                                className={`group p-5 rounded-2xl border transition-all duration-300 flex flex-col justify-between ${isDarkMode ? 'bg-slate-900 border-slate-800 hover:border-blue-900/50' : 'bg-white border-gray-100 shadow-lg shadow-blue-900/5 hover:shadow-blue-900/10 hover:border-blue-200'}`}
                            >
                                <div>
                                    <div className="flex justify-between items-start mb-4">
                                        <div className={`px-3 py-1 rounded-full border text-[8px] font-black uppercase tracking-widest ${getPriorityStyle(req.priority)}`}>
                                            {req.priority}
                                        </div>
                                        <span className={`text-[9px] font-black tracking-widest uppercase ${req.status === 'Approved' ? 'text-emerald-500' : req.status === 'Rejected' ? 'text-rose-500' : 'text-amber-500'
                                            }`}>
                                            {req.status}
                                        </span>
                                        <button
                                            onClick={() => handleDelete(req._id)}
                                            className={`p-2 rounded-lg transition-colors border-none cursor-pointer ${isDarkMode ? 'hover:bg-slate-800 text-slate-500 hover:text-rose-500' : 'hover:bg-rose-50 text-gray-400 hover:text-rose-600'}`}
                                            title="Delete Request"
                                        >
                                            <FaTrashAlt size={10} />
                                        </button>
                                    </div>

                                    <h3 className={`text-lg font-black mb-1.5 tracking-tighter line-clamp-2 ${isDarkMode ? 'text-white' : 'text-slate-900'}`}>
                                        {req.subject}
                                    </h3>
                                    <p className={`text-[11px] font-medium leading-relaxed mb-4 italic line-clamp-3 ${isDarkMode ? 'text-slate-400' : 'text-gray-500'}`}>
                                        "{req.description}"
                                    </p>

                                    <div className="space-y-3 mb-5">
                                        <div className="flex items-center gap-2.5">
                                            <div className={`w-7 h-7 rounded-lg flex items-center justify-center ${isDarkMode ? 'bg-slate-950 text-blue-400' : 'bg-blue-50 text-blue-600'}`}>
                                                <FaUserCircle size={12} />
                                            </div>
                                            <div>
                                                <p className={`text-[10px] font-black tracking-tight ${isDarkMode ? 'text-white' : 'text-slate-900'}`}>{req.employee?.name || "Unknown"}</p>
                                                <p className="text-[8px] font-bold text-gray-500 uppercase tracking-widest">{req.employee?.department || "General"}</p>
                                            </div>
                                        </div>
                                        <div className="flex items-center gap-2.5">
                                            <div className={`w-7 h-7 rounded-lg flex items-center justify-center ${isDarkMode ? 'bg-slate-950 text-purple-400' : 'bg-purple-50 text-purple-600'}`}>
                                                <FaCalendarAlt size={12} />
                                            </div>
                                            <p className="text-[9px] font-black text-gray-500 uppercase tracking-widest">
                                                {new Date(req.createdAt).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })}
                                            </p>
                                        </div>
                                    </div>
                                </div>

                                {req.status === "Pending" ? (
                                    <div className="flex gap-2 mt-auto">
                                        <button
                                            onClick={() => setSelectedRequest(req)}
                                            className="flex-1 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-black text-[9px] uppercase tracking-[0.2em] shadow-md active:scale-95 transition-all border-none cursor-pointer"
                                        >
                                            Take Action
                                        </button>
                                    </div>
                                ) : (
                                    <div className={`p-3 rounded-xl border italic text-[10px] mt-auto ${isDarkMode ? 'bg-slate-950/40 border-slate-800 text-slate-400' : 'bg-gray-50 border-gray-100 text-gray-500'}`}>
                                        <span className="font-black uppercase text-[8px] block mb-0.5">Feedback:</span>
                                        {req.feedback || "Approved without comments."}
                                    </div>
                                )}
                            </div>
                        ))
                    )}
                </div>
            </div>

            {/* Action Modal */}
            {selectedRequest && (
                <div className="fixed inset-0 z-[200] flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-md animate-in fade-in duration-300">
                    <div className={`w-full max-w-lg rounded-[24px] border shadow-2xl animate-in zoom-in duration-300 ${isDarkMode ? 'bg-slate-900 border-slate-800' : 'bg-white border-gray-100'}`}>
                        <div className={`p-6 border-b flex justify-between items-center ${isDarkMode ? 'bg-slate-950/40 border-slate-800' : 'bg-gray-50/40 border-gray-50'}`}>
                            <div>
                                <p className="text-[9px] font-black text-blue-500 uppercase tracking-[0.3em] mb-1">Request Review</p>
                                <h2 className={`text-xl font-black tracking-tighter ${isDarkMode ? 'text-white' : 'text-slate-900'}`}>{selectedRequest.type}: {selectedRequest.subject}</h2>
                            </div>
                            <button onClick={() => setSelectedRequest(null)} className={`p-2 rounded-xl transition-all ${isDarkMode ? 'bg-slate-800 text-slate-400 hover:text-white' : 'bg-gray-100 text-gray-500 hover:bg-gray-200'}`}><FaTimes /></button>
                        </div>

                        <div className="p-6 space-y-5">
                            <div className={`p-4 rounded-xl border leading-relaxed text-[11px] italic font-medium ${isDarkMode ? 'bg-slate-950/40 border-slate-800 text-slate-300' : 'bg-gray-50/60 border-gray-100 text-gray-600'}`}>
                                "{selectedRequest.description}"
                            </div>

                            <div className="space-y-1.5">
                                <label className="text-[8px] font-black text-gray-500 uppercase tracking-widest ml-1 text-center block">ADMIN FEEDBACK (OPTIONAL)</label>
                                <textarea
                                    rows="3"
                                    placeholder="Provide context for your decision..."
                                    value={feedback}
                                    onChange={(e) => setFeedback(e.target.value)}
                                    className={`w-full px-4 py-3 rounded-xl text-xs font-medium outline-none border transition-all resize-none ${isDarkMode ? 'bg-slate-950 border-slate-800 focus:border-blue-500 text-white' : 'bg-white border-gray-200 focus:border-blue-500 shadow-sm'}`}
                                />
                            </div>

                            <div className="flex gap-3 pt-2">
                                <button
                                    onClick={() => handleAction("Approved")}
                                    disabled={actionLoading}
                                    className="flex-1 py-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-black text-[9px] uppercase tracking-[0.3em] shadow-lg active:scale-95 transition-all outline-none border-none cursor-pointer flex items-center justify-center gap-2"
                                >
                                    <FaCheck /> Approve
                                </button>
                                <button
                                    onClick={() => handleAction("Rejected")}
                                    disabled={actionLoading}
                                    className="flex-1 py-3 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-black text-[9px] uppercase tracking-[0.3em] shadow-lg active:scale-95 transition-all outline-none border-none cursor-pointer flex items-center justify-center gap-2"
                                >
                                    <FaTimes /> Reject
                                </button>
                            </div>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};

export default ManageRequests;
