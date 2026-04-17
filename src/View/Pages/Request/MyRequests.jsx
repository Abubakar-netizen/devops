import React, { useState, useEffect } from "react";
import axios from "axios";
import { useTheme } from "../../../context/ThemeContext";
import {
    FaPlus,
    FaPaperPlane,
    FaHistory,
    FaClock,
    FaCheckCircle,
    FaTimesCircle,
    FaInfoCircle,
    FaArrowLeft
} from "react-icons/fa";

import { API_BASE_URL } from "../../../config";

const MyRequests = () => {
    const { isDarkMode } = useTheme();
    const user = JSON.parse(localStorage.getItem("user"));
    const [requests, setRequests] = useState([]);
    const [loading, setLoading] = useState(true);
    const [showModal, setShowModal] = useState(false);

    // Form State
    const [formData, setFormData] = useState({
        type: "Support",
        subject: "",
        description: "",
        priority: "Medium"
    });
    const [submitting, setSubmitting] = useState(false);

    useEffect(() => {
        fetchRequests();
    }, []);

    const fetchRequests = async () => {
        try {
            setLoading(true);
            const res = await axios.get(`${API_BASE_URL}/api/requests/employee/${user._id}`);
            setRequests(res.data);
        } catch (err) {
            console.error("Error fetching requests:", err);
        } finally {
            setLoading(false);
        }
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        if (!formData.subject || !formData.description) return;

        try {
            setSubmitting(true);
            await axios.post(`${API_BASE_URL}/api/requests/submit`, {
                ...formData,
                employeeId: user._id
            });
            setShowModal(false);
            setFormData({ type: "Support", subject: "", description: "", priority: "Medium" });
            fetchRequests();
        } catch (err) {
            console.error("Error submitting request:", err);
            alert("Failed to submit request");
        } finally {
            setSubmitting(false);
        }
    };

    const getStatusStyle = (status) => {
        switch (status) {
            case "Approved": return isDarkMode ? "bg-emerald-500/10 text-emerald-400 border-emerald-500/20" : "bg-emerald-50 text-emerald-600 border-emerald-100";
            case "Rejected": return isDarkMode ? "bg-rose-500/10 text-rose-400 border-rose-500/20" : "bg-rose-50 text-rose-600 border-rose-100";
            default: return isDarkMode ? "bg-amber-500/10 text-amber-400 border-amber-500/20" : "bg-amber-50 text-amber-600 border-amber-100";
        }
    };

    return (
        <div className={`min-h-screen p-4 lg:p-6 transition-colors duration-500 ${isDarkMode ? "bg-slate-950 text-white" : "bg-gray-50 text-slate-900"}`}>
            <div className="max-w-[1400px] mx-auto">
                <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-6 mb-8">
                    <div className="flex items-center gap-4">
                        <div className={`w-12 h-12 rounded-2xl flex-none flex items-center justify-center text-blue-500 border-2 transition-all duration-500 ${isDarkMode ? 'bg-slate-900 border-slate-800 shadow-xl' : 'bg-white border-blue-50 shadow-md shadow-blue-900/5'}`}>
                            <FaPaperPlane size={20} />
                        </div>
                        <div>
                            <h1 className={`text-2xl sm:text-3xl font-black tracking-tighter leading-none ${isDarkMode ? 'text-white' : 'text-slate-900'}`}>My Requests</h1>
                            <p className="text-[9px] sm:text-[10px] font-black text-gray-500 uppercase tracking-[0.2em] mt-2 italic">Submit and track organizational requests</p>
                        </div>
                    </div>

                    <button
                        onClick={() => setShowModal(true)}
                        className="w-full md:w-auto group relative flex items-center justify-center gap-2.5 px-6 py-3 bg-blue-600 hover:bg-blue-700 text-white rounded-xl font-black text-[10px] uppercase tracking-[0.2em] shadow-lg shadow-blue-900/40 transition-all active:scale-95 border-none cursor-pointer"
                    >
                        <FaPlus className="text-xs group-hover:rotate-90 transition-transform duration-300" />
                        New Request
                    </button>
                </div>

                {/* Stats Summary Area */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-5 mb-8">
                    {[
                        { label: "Pending", count: requests.filter(r => r.status === "Pending").length, color: "amber", icon: <FaClock /> },
                        { label: "Approved", count: requests.filter(r => r.status === "Approved").length, color: "emerald", icon: <FaCheckCircle /> },
                        { label: "History", count: requests.length, color: "blue", icon: <FaHistory /> }
                    ].map((stat, i) => (
                        <div key={i} className={`p-5 rounded-2xl border transition-all duration-500 ${isDarkMode ? 'bg-slate-900 border-slate-800' : 'bg-white border-gray-100 shadow-md shadow-blue-900/5'}`}>
                            <div className="flex items-center justify-between">
                                <div className={`text-${stat.color}-500 opacity-80`}>{stat.icon}</div>
                                <span className="text-[9px] font-black text-gray-500 uppercase tracking-widest italic">{stat.label}</span>
                            </div>
                            <div className="text-3xl font-black mt-3 tracking-tighter">{stat.count}</div>
                        </div>
                    ))}
                </div>

                {/* Request List Section */}
                <div className={`rounded-2xl border transition-all duration-500 overflow-hidden ${isDarkMode ? 'bg-slate-900 border-slate-800 shadow-xl' : 'bg-white border-gray-50 shadow-xl shadow-blue-900/5'}`}>
                    {/* Desktop Table */}
                    <div className="hidden md:block overflow-x-auto">
                        <table className="w-full text-left border-collapse">
                            <thead>
                                <tr className={`text-[9px] font-black uppercase tracking-[0.2em] text-gray-400 border-b ${isDarkMode ? 'border-slate-800' : 'border-gray-50'}`}>
                                    <th className="px-6 py-4">Request Detail</th>
                                    <th className="px-6 py-4">Priority</th>
                                    <th className="px-6 py-4">Status</th>
                                    <th className="px-6 py-4">Date</th>
                                    <th className="px-6 py-4 text-right">Feedback</th>
                                </tr>
                            </thead>
                            <tbody className={`divide-y ${isDarkMode ? 'divide-slate-800/50' : 'divide-gray-50'}`}>
                                {loading ? (
                                    <tr><td colSpan="5" className="p-16 text-center text-gray-400 font-bold animate-pulse uppercase tracking-widest text-[10px]">Loading Requests...</td></tr>
                                ) : requests.length === 0 ? (
                                    <tr><td colSpan="5" className="p-16 text-center text-gray-400 font-bold uppercase tracking-widest italic text-[10px]">No Requests Found</td></tr>
                                ) : (
                                    requests.map((req) => (
                                        <tr key={req._id} className={`group transition-all duration-300 ${isDarkMode ? 'hover:bg-slate-800/40' : 'hover:bg-blue-50/30'}`}>
                                            <td className="px-6 py-4">
                                                <div className="flex flex-col gap-1">
                                                    <span className={`text-[9px] font-black uppercase tracking-widest text-blue-500 mb-0.5`}>{req.type}</span>
                                                    <span className={`font-black text-sm tracking-tight ${isDarkMode ? 'text-white' : 'text-slate-900'}`}>{req.subject}</span>
                                                    <span className="text-[10px] text-gray-500 font-medium line-clamp-1 italic">"{req.description}"</span>
                                                </div>
                                            </td>
                                            <td className="px-6 py-4">
                                                <span className={`text-[8px] font-black uppercase tracking-widest px-2.5 py-1 rounded-full border ${req.priority === "Urgent" ? "bg-rose-500/10 text-rose-500 border-rose-500/20" :
                                                    req.priority === "High" ? "bg-orange-500/10 text-orange-500 border-orange-500/20" :
                                                        "bg-slate-500/10 text-slate-500 border-slate-500/20"
                                                    }`}>
                                                    {req.priority}
                                                </span>
                                            </td>
                                            <td className="px-6 py-4">
                                                <div className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full border text-[8px] font-black uppercase tracking-[0.2em] shadow-sm ${getStatusStyle(req.status)}`}>
                                                    <span className={`w-1.5 h-1.5 rounded-full ${req.status === 'Approved' ? 'bg-emerald-500' : req.status === 'Rejected' ? 'bg-rose-500' : 'bg-amber-500 animate-pulse'}`}></span>
                                                    {req.status}
                                                </div>
                                            </td>
                                            <td className="px-6 py-4 text-[10px] font-black text-gray-500 uppercase tracking-widest">
                                                {new Date(req.createdAt).toLocaleDateString()}
                                            </td>
                                            <td className="px-6 py-4 text-right">
                                                {req.feedback ? (
                                                    <div className="flex items-center justify-end gap-2 group/tip relative">
                                                        <FaInfoCircle className="text-blue-500 cursor-help" />
                                                        <span className="text-[10px] font-medium text-gray-500 italic max-w-[150px] truncate">{req.feedback}</span>
                                                        <div className={`absolute bottom-full right-0 mb-2 w-56 p-3 rounded-xl border text-left text-[11px] italic leading-relaxed shadow-lg opacity-0 group-hover/tip:opacity-100 transition-opacity z-10 pointer-events-none ${isDarkMode ? 'bg-slate-900 border-slate-800 text-slate-300' : 'bg-white border-gray-100 text-gray-600'}`}>
                                                            "{req.feedback}"
                                                        </div>
                                                    </div>
                                                ) : <span className="text-[9px] text-gray-300 italic font-medium uppercase tracking-widest">Awaiting feedback</span>}
                                            </td>
                                        </tr>
                                    ))
                                )}
                            </tbody>
                        </table>
                    </div>

                    {/* Mobile Card View */}
                    <div className="md:hidden p-4 space-y-4">
                        {loading ? (
                            <div className="py-20 text-center text-gray-400 font-bold animate-pulse uppercase tracking-widest text-[10px]">Syncing requests...</div>
                        ) : requests.length === 0 ? (
                            <div className="py-20 text-center text-gray-400 font-bold uppercase tracking-widest italic text-[10px]">No Active Requests</div>
                        ) : (
                            requests.map((req) => (
                                <div key={req._id} className={`p-5 rounded-2xl border transition-all ${isDarkMode ? 'bg-slate-950/40 border-slate-800/50' : 'bg-white border-gray-100 shadow-sm'}`}>
                                    <div className="flex justify-between items-start mb-4">
                                        <div className="min-w-0">
                                            <span className="text-[8px] font-black uppercase text-blue-500 tracking-widest block mb-1">{req.type}</span>
                                            <p className="text-sm font-black tracking-tight truncate">{req.subject}</p>
                                        </div>
                                        <div className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border text-[7px] font-black uppercase tracking-widest shadow-sm ${getStatusStyle(req.status)}`}>
                                            <span className={`w-1 h-1 rounded-full ${req.status === 'Approved' ? 'bg-emerald-500' : req.status === 'Rejected' ? 'bg-rose-500' : 'bg-amber-500'}`}></span>
                                            {req.status}
                                        </div>
                                    </div>

                                    <div className="py-3 border-y border-dashed border-slate-800/20 mb-4 overflow-hidden">
                                        <p className="text-[9px] text-gray-500 italic line-clamp-2">"{req.description}"</p>
                                    </div>

                                    <div className="flex justify-between items-center">
                                        <div className="flex gap-2">
                                            <span className={`text-[7px] font-black uppercase tracking-widest px-2 py-0.5 rounded border ${req.priority === "Urgent" ? "bg-rose-500/10 text-rose-500 border-rose-500/20" :
                                                req.priority === "High" ? "bg-orange-500/10 text-orange-500 border-orange-500/20" :
                                                    "bg-slate-500/10 text-slate-500 border-slate-500/20"
                                                }`}>
                                                {req.priority}
                                            </span>
                                            <span className="text-[8px] font-black text-gray-500 uppercase tracking-widest py-0.5">
                                                {new Date(req.createdAt).toLocaleDateString()}
                                            </span>
                                        </div>
                                        {req.feedback && (
                                            <div className="flex items-center gap-2 group/tip relative">
                                                <FaInfoCircle className={`text-blue-500 ${isDarkMode ? 'opacity-80' : ''}`} size={14} />
                                                <span className="text-[9px] font-bold text-blue-400 uppercase tracking-widest">Feedback</span>
                                            </div>
                                        )}
                                    </div>
                                    {req.feedback && (
                                        <div className={`mt-3 p-3 rounded-xl border italic text-[10px] leading-relaxed ${isDarkMode ? 'bg-slate-900 border-slate-800 text-slate-400' : 'bg-blue-50/50 border-blue-100 text-gray-600'}`}>
                                            "{req.feedback}"
                                        </div>
                                    )}
                                </div>
                            ))
                        )}
                    </div>
                </div>
            </div>

            {/* Request Modal */}
            {showModal && (
                <div className="fixed inset-0 z-[200] flex items-start sm:items-center justify-center p-4 bg-slate-950/80 backdrop-blur-md animate-in fade-in duration-300 overflow-y-auto">
                    <div className={`w-full max-w-lg rounded-[24px] border shadow-2xl animate-in zoom-in duration-300 my-8 ${isDarkMode ? 'bg-slate-900 border-slate-800' : 'bg-white border-gray-100'}`}>
                        <div className={`p-5 sm:p-6 border-b transition-colors duration-500 flex justify-between items-center ${isDarkMode ? 'border-slate-800 bg-slate-950/40' : 'border-gray-50 bg-gray-50/40'}`}>
                            <div>
                                <p className="text-[9px] font-black text-blue-500 uppercase tracking-[0.3em] mb-1">New Directive</p>
                                <h2 className={`text-lg sm:text-xl font-black tracking-tighter ${isDarkMode ? 'text-white' : 'text-slate-900'}`}>Request Submission</h2>
                            </div>
                            <button onClick={() => setShowModal(false)} className={`p-2.5 rounded-xl transition-all hover:rotate-90 ${isDarkMode ? 'bg-slate-800 text-slate-400 hover:text-white' : 'bg-gray-100 text-gray-500'}`}><FaArrowLeft /></button>
                        </div>

                        <form onSubmit={handleSubmit} className="p-5 sm:p-6 space-y-5">
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                <div className="space-y-1.5">
                                    <label className="text-[8px] font-black text-gray-500 uppercase tracking-widest ml-1">Type</label>
                                    <select
                                        value={formData.type}
                                        onChange={(e) => setFormData({ ...formData, type: e.target.value })}
                                        className={`w-full px-3 py-2.5 rounded-xl text-xs font-black outline-none border transition-all ${isDarkMode ? 'bg-slate-950 border-slate-800 focus:border-blue-500' : 'bg-gray-50 border-gray-200 focus:border-blue-500'}`}
                                    >
                                        {["Permission", "RD", "Support", "Productive Timer", "Subscription", "Device", "Other"].map(t => <option key={t} value={t}>{t}</option>)}
                                    </select>
                                </div>
                                <div className="space-y-1.5">
                                    <label className="text-[8px] font-black text-gray-500 uppercase tracking-widest ml-1">Priority</label>
                                    <select
                                        value={formData.priority}
                                        onChange={(e) => setFormData({ ...formData, priority: e.target.value })}
                                        className={`w-full px-3 py-2.5 rounded-xl text-xs font-black outline-none border transition-all ${isDarkMode ? 'bg-slate-950 border-slate-800 focus:border-blue-500' : 'bg-gray-50 border-gray-200 focus:border-blue-500'}`}
                                    >
                                        {["Low", "Medium", "High", "Urgent"].map(p => <option key={p} value={p}>{p}</option>)}
                                    </select>
                                </div>
                            </div>

                            <div className="space-y-1.5">
                                <label className="text-[8px] font-black text-gray-500 uppercase tracking-widest ml-1">Subject</label>
                                <input
                                    type="text"
                                    required
                                    placeholder="Brief title of your request..."
                                    value={formData.subject}
                                    onChange={(e) => setFormData({ ...formData, subject: e.target.value })}
                                    className={`w-full px-3 py-2.5 rounded-xl text-xs font-black outline-none border transition-all ${isDarkMode ? 'bg-slate-950 border-slate-800 focus:border-blue-500' : 'bg-gray-50 border-gray-200 focus:border-blue-500'}`}
                                />
                            </div>

                            <div className="space-y-1.5">
                                <label className="text-[8px] font-black text-gray-500 uppercase tracking-widest ml-1">Description</label>
                                <textarea
                                    required
                                    rows="3"
                                    placeholder="Explain your request in detail..."
                                    value={formData.description}
                                    onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                                    className={`w-full px-3 py-2.5 rounded-xl text-xs font-black outline-none border transition-all resize-none ${isDarkMode ? 'bg-slate-950 border-slate-800 focus:border-blue-500' : 'bg-gray-50 border-gray-200 focus:border-blue-500'}`}
                                />
                            </div>

                            <button
                                type="submit"
                                disabled={submitting}
                                className={`w-full py-3 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-black text-[9px] uppercase tracking-[0.3em] shadow-lg active:scale-95 transition-all outline-none border-none cursor-pointer mt-4 ${submitting ? 'opacity-50 cursor-not-allowed' : ''}`}
                            >
                                {submitting ? "SUBMITTING..." : "SUBMIT REQUEST"}
                            </button>
                        </form>
                    </div>
                </div>
            )}
        </div>
    );
};

export default MyRequests;
