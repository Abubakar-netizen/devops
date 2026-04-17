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
        <div className={`min-h-screen p-8 lg:p-12 transition-all duration-500 ${isDarkMode ? 'bg-slate-950 text-white' : 'bg-gray-50 text-slate-900'}`}>
            <div className="max-w-full mx-auto space-y-12">

                {/* Header */}
                <div className="flex flex-col md:flex-row justify-between items-center gap-8">
                    <div>
                        <p className="text-emerald-500 font-black text-[10px] tracking-[0.4em] uppercase mb-3">Enterprise Hub</p>
                        <h1 className="text-5xl font-black tracking-tighter">Client <span className="text-emerald-500">Analytics</span></h1>
                        <p className={`mt-2 text-sm font-medium italic ${isDarkMode ? 'text-slate-500' : 'text-gray-400'}`}>Strategic performance diagnostics for partner entities</p>
                    </div>

                    <div className="relative w-full md:w-96 group">
                        <FaSearch className="absolute left-6 top-5 text-slate-600 group-focus-within:text-emerald-500 transition-colors" />
                        <input
                            type="text"
                            placeholder="Search partner database..."
                            className={`w-full pl-14 pr-6 py-4 rounded-2xl border font-bold outline-none transition-all shadow-xl ${isDarkMode ? 'bg-slate-900 border-slate-800 text-white focus:border-emerald-900' : 'bg-white border-gray-100 text-gray-800 focus:ring-4 focus:ring-emerald-50'}`}
                            value={search}
                            onChange={(e) => setSearch(e.target.value)}
                        />
                    </div>
                </div>

                {/* Client Selection Grid */}
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
                    {filteredClients.map(client => (
                        <div
                            key={client._id}
                            onClick={() => navigate(`/adminClient/${client._id}/report`)}
                            className={`group relative p-8 rounded-[40px] border transition-all duration-500 hover:-translate-y-2 cursor-pointer ${isDarkMode ? 'bg-slate-900 border-slate-800 hover:border-emerald-900 shadow-emerald-950/10' : 'bg-white border-gray-100 hover:border-emerald-100 shadow-xl'}`}
                        >
                            <div className="flex justify-between items-start mb-8">
                                <div className={`w-14 h-14 rounded-2xl flex items-center justify-center shadow-lg transition-all group-hover:rotate-12 ${isDarkMode ? 'bg-emerald-950/40 text-emerald-500' : 'bg-emerald-50 text-emerald-600'}`}>
                                    <FaBuilding size={24} />
                                </div>
                                <div className="w-10 h-10 rounded-full flex items-center justify-center bg-slate-800/20 opacity-0 group-hover:opacity-100 transition-all">
                                    <FaArrowRight size={14} className="text-emerald-500" />
                                </div>
                            </div>

                            <h3 className="text-xl font-black tracking-tight mb-2 group-hover:text-emerald-500 transition-colors">{client.companyName}</h3>
                            <p className="text-[10px] font-black uppercase tracking-[0.2em] text-slate-500 mb-6">{client.name}</p>

                            <div className="pt-6 border-t border-slate-800/50 flex justify-between items-center">
                                <div className="flex items-center gap-3">
                                    <FaChartPie className="text-emerald-500 opacity-50" size={14} />
                                    <span className="text-[10px] font-black uppercase tracking-widest text-slate-500">Analytics Active</span>
                                </div>
                                <span className={`px-3 py-1 rounded-lg text-[8px] font-black uppercase tracking-widest ${client.status === 'active' ? 'bg-emerald-900/20 text-emerald-500' : 'bg-rose-900/20 text-rose-500'}`}>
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
