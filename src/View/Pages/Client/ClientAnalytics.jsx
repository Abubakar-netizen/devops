import React, { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import axios from "axios";
import { API_BASE_URL } from "../../../config";
import { useTheme } from "../../../context/ThemeContext";
import { useToast } from "../../../context/ToastContext";
import {
    FaBuilding,
    FaChartPie,
    FaRocket,
    FaArrowRight,
    FaSearch,
    FaInfoCircle,
    FaCheckCircle,
    FaTasks
} from "react-icons/fa";

const ClientAnalytics = () => {
    const navigate = useNavigate();
    const { isDarkMode } = useTheme();
    const { showToast } = useToast();
    const [clients, setClients] = useState([]);
    const [loading, setLoading] = useState(true);
    const [search, setSearch] = useState("");

    useEffect(() => {
        fetchClients();
    }, []);

    const fetchClients = async () => {
        try {
            const res = await axios.get(`${API_BASE_URL}/clients`);
            setClients(res.data);
            setLoading(false);
        } catch (err) {
            console.error(err);
            showToast("Failed to load client analytical matrix", "error");
            setLoading(false);
        }
    };

    const filteredClients = clients.filter(c =>
        (c.companyName?.toLowerCase() || "").includes(search.toLowerCase()) ||
        (c.name?.toLowerCase() || "").includes(search.toLowerCase())
    );

    if (loading) return (
        <div className="flex h-screen items-center justify-center bg-slate-950">
            <div className="flex flex-col items-center gap-6">
                <div className="w-16 h-16 border-4 border-emerald-600 border-t-transparent rounded-full animate-spin"></div>
                <p className="text-[10px] font-black uppercase tracking-[0.4em] text-emerald-500 animate-pulse">Aggregating Partner Intelligence...</p>
            </div>
        </div>
    );

    return (
        <div className={`min-h-screen p-4 lg:p-6 transition-all duration-500 ${isDarkMode ? 'bg-slate-950 text-white' : 'bg-gray-50 text-slate-900'}`}>
            <div className="max-w-full mx-auto space-y-6">

                {/* Header */}
                <div className="flex flex-col md:flex-row justify-between items-center gap-4">
                    <div>
                        <p className="text-emerald-500 font-medium text-[10px] tracking-[0.4em] uppercase mb-1">Enterprise Hub</p>
                        <h1 className="text-2xl font-bold tracking-tighter">Client <span className="text-emerald-500">Analytics</span></h1>
                        <p className={`mt-1 text-xs font-normal italic ${isDarkMode ? 'text-slate-500' : 'text-gray-400'}`}>Strategic performance diagnostics for partner entities</p>
                    </div>

                    <div className="relative w-full md:w-80 group">
                        <FaSearch className="absolute left-4 top-3 text-slate-600 group-focus-within:text-emerald-500 transition-colors" />
                        <input
                            type="text"
                            placeholder="Search partner database..."
                            className={`w-full pl-10 pr-4 py-2.5 rounded-xl border text-sm font-medium outline-none transition-all shadow-md ${isDarkMode ? 'bg-slate-900 border-slate-800 text-white focus:border-emerald-900' : 'bg-white border-gray-100 text-gray-800 focus:ring-2 focus:ring-emerald-50'}`}
                            value={search}
                            onChange={(e) => setSearch(e.target.value)}
                        />
                    </div>
                </div>

                {/* Client Selection Grid */}
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
                    {filteredClients.map(client => (
                        <div
                            key={client._id}
                            onClick={() => navigate(`/adminClient/${client._id}/report`)}
                            className={`group relative p-5 rounded-2xl border transition-all duration-300 hover:-translate-y-1 cursor-pointer ${isDarkMode ? 'bg-slate-900 border-slate-800 hover:border-emerald-900 shadow-md' : 'bg-white border-gray-100 hover:border-emerald-100 shadow-md'}`}
                        >
                            <div className="flex justify-between items-start mb-4">
                                <div className={`w-10 h-10 rounded-xl flex items-center justify-center shadow-md transition-all group-hover:rotate-6 ${isDarkMode ? 'bg-emerald-950/40 text-emerald-500' : 'bg-emerald-50 text-emerald-600'}`}>
                                    <FaBuilding size={18} />
                                </div>
                                <div className="w-8 h-8 rounded-full flex items-center justify-center bg-slate-800/10 opacity-0 group-hover:opacity-100 transition-all">
                                    <FaArrowRight size={12} className="text-emerald-500" />
                                </div>
                            </div>

                            <h3 className="text-base font-semibold tracking-tight mb-1 group-hover:text-emerald-500 transition-colors line-clamp-1">{client.companyName}</h3>
                            <p className="text-[9px] font-medium uppercase tracking-[0.15em] text-slate-500 mb-4 line-clamp-1">{client.name}</p>

                            <div className="pt-4 border-t border-slate-800/20 flex justify-between items-center">
                                <div className="flex items-center gap-2">
                                    <FaChartPie className="text-emerald-500 opacity-50" size={12} />
                                    <span className="text-[9px] font-normal uppercase tracking-wider text-slate-500">Analytics Active</span>
                                </div>
                                <span className={`px-3 py-1 rounded-lg text-[8px] font-medium uppercase tracking-widest ${client.status === 'active' ? 'bg-emerald-900/20 text-emerald-500' : 'bg-rose-900/20 text-rose-500'}`}>
                                    {client.status}
                                </span>
                            </div>
                        </div>
                    ))}

                    {filteredClients.length === 0 && (
                        <div className="col-span-full py-20 text-center opacity-30 italic">
                            No entities found matching your search parameters.
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
};

export default ClientAnalytics;
