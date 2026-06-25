import React, { useState, useEffect } from "react";
import axios from "axios";
import { API_BASE_URL } from "../../../../config";
import { useAuth } from "../../../../context/AuthContext";
import { useTheme } from "../../../../context/ThemeContext";
import { useToast } from "../../../../context/ToastContext";
import { 
  IoMdPeople, 
  IoMdCheckmarkCircle, 
  IoMdStar, 
  IoMdTrendingUp, 
  IoMdWarning, 
  IoMdLogOut 
} from "react-icons/io";
import KPIOverviewCards from "./KPIOverviewCards";
import KPISpotlight from "./KPISpotlight";
import DepartmentBreakdown from "./DepartmentBreakdown";
import EmployeeTable from "./EmployeeTable";

const KPIHub = () => {
    const { user } = useAuth();
    const { isDarkMode } = useTheme();
    const { showToast } = useToast();
    const [loading, setLoading] = useState(true);
    const [data, setData] = useState({
        summary: {},
        departmentBreakdown: [],
        tierBreakdown: [],
        skillDistribution: [],
        employees: []
    });

    const fetchKPIData = async () => {
        try {
            setLoading(true);
            const res = await axios.get(`${API_BASE_URL}/kpi/overview`);
            if (res.data.success) {
                setData(res.data);
            }
        } catch (error) {
            console.error("Error fetching KPI data:", error);
            showToast("Failed to load KPI data", "error");
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchKPIData();
    }, []);

    if (user?.role !== "superadmin" && user?.role !== "admin") {
        return (
            <div className="flex items-center justify-center h-screen">
                <div className="text-center p-8 bg-red-500/10 rounded-2xl border border-red-500/20">
                    <IoMdWarning className="text-red-500 text-5xl mx-auto mb-4" />
                    <h1 className="text-2xl font-bold text-red-500">Access Denied</h1>
                    <p className="text-slate-500 mt-2">Only Admins and Superadmins can access the KPI Hub.</p>
                </div>
            </div>
        );
    }

    return (
        <div className={`p-3 min-h-screen transition-colors duration-300 ${isDarkMode ? "bg-slate-950" : "bg-slate-50"}`}>
            {/* Header */}
            <div className="mb-4 flex flex-col md:flex-row justify-between items-start md:items-end gap-3">
                <div>
                    <div className="flex items-center gap-2 mb-1">
                        <div className="px-2 py-0.5 rounded-full bg-indigo-500/10 border border-indigo-500/20 text-indigo-500 text-[9px] font-bold uppercase tracking-wider">
                            Strategic Intelligence
                        </div>
                        <div className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse shadow-[0_0_8px_rgba(16,185,129,0.5)]"></div>
                    </div>
                    <h1 className={`text-2xl font-bold tracking-tight ${isDarkMode ? "text-white" : "text-slate-900"}`}>
                        KPI <span className="bg-gradient-to-r from-indigo-500 to-purple-500 bg-clip-text text-transparent">HUB</span>
                    </h1>
                    <p className={`mt-1 text-xs ${isDarkMode ? "text-slate-400" : "text-slate-500"}`}>
                        Performance Intelligence & Organizational Analytics platform for real-time talent optimization.
                    </p>
                </div>
                <button 
                    onClick={fetchKPIData}
                    className={`px-3 py-1.5 rounded-lg font-semibold text-xs transition-all active:scale-95 ${
                        isDarkMode ? "bg-indigo-600 text-white" : "bg-indigo-500 text-white"
                    } hover:shadow-md hover:shadow-indigo-500/20`}
                >
                    Refresh Dashboard
                </button>
            </div>

            {loading ? (
                <div className="flex flex-col items-center justify-center h-[50vh]">
                    <div className="w-10 h-10 border-3 border-indigo-500/30 border-t-indigo-500 rounded-full animate-spin"></div>
                    <p className="mt-3 font-semibold text-slate-500">Aggregating real-time data...</p>
                </div>
            ) : (
                <div className="space-y-4 animate-in fade-in duration-700">
                    {/* Top Stats */}
                    <KPIOverviewCards summary={data.summary} isDarkMode={isDarkMode} />

                    {/* Performance Spotlight */}
                    <KPISpotlight employees={data.employees} isDarkMode={isDarkMode} />

                    {/* Middle Section: Department & Tiers */}
                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
                        <DepartmentBreakdown 
                            departments={data.departmentBreakdown} 
                            tiers={data.tierBreakdown}
                            isDarkMode={isDarkMode} 
                        />
                        <div className={`rounded-lg border p-3 ${isDarkMode ? "bg-slate-900/50 border-slate-800" : "bg-white border-slate-200 shadow-sm"}`}>
                            <h3 className={`text-sm font-semibold mb-3 flex items-center gap-2 ${isDarkMode ? "text-white" : "text-slate-900"}`}>
                                <IoMdStar className="text-yellow-500" />
                                Talent Skill Matrix
                            </h3>
                            <div className="space-y-3">
                                {data.skillDistribution.map((skill, index) => (
                                    <div key={index} className="space-y-1">
                                        <div className="flex justify-between items-end">
                                            <span className={`text-[9px] font-semibold uppercase ${isDarkMode ? "text-slate-400" : "text-slate-500"}`}>
                                                {skill.domain}
                                            </span>
                                            <span className={`text-[9px] font-medium ${isDarkMode ? "text-indigo-400" : "text-indigo-600"}`}>
                                                {skill.practitioners} Practitioners ({skill.coverage}%)
                                            </span>
                                        </div>
                                        <div className={`h-1.5 rounded-full overflow-hidden ${isDarkMode ? "bg-slate-800" : "bg-slate-100"}`}>
                                            <div 
                                                className="h-full bg-indigo-500 rounded-full transition-all duration-1000"
                                                style={{ width: `${skill.coverage}%` }}
                                            ></div>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        </div>
                    </div>

                    {/* Bottom Section: Main Table */}
                    <EmployeeTable 
                        employees={data.employees} 
                        isDarkMode={isDarkMode} 
                        onUpdate={fetchKPIData}
                    />
                </div>
            )}
        </div>
    );
};

export default KPIHub;
