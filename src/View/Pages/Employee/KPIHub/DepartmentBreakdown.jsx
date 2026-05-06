import React from "react";

const DepartmentBreakdown = ({ departments, tiers, isDarkMode }) => {
    return (
        <div className="space-y-8">
            {/* Dept Table */}
            <div className={`rounded-3xl border overflow-hidden ${isDarkMode ? "bg-slate-900/50 border-slate-800" : "bg-white border-slate-200 shadow-sm"}`}>
                <div className={`px-6 py-4 border-b flex items-center justify-between ${isDarkMode ? "bg-slate-900 border-slate-800" : "bg-slate-50 border-slate-200"}`}>
                    <h3 className={`text-sm font-black uppercase tracking-widest ${isDarkMode ? "text-slate-400" : "text-slate-500"}`}>
                        Department Breakdown
                    </h3>
                </div>
                <div className="overflow-x-auto">
                    <table className="w-full text-left">
                        <thead>
                            <tr className={`text-[10px] font-black uppercase tracking-tight ${isDarkMode ? "text-slate-500 bg-slate-900/50" : "text-slate-400 bg-slate-50"}`}>
                                <th className="px-6 py-3">Department</th>
                                <th className="px-6 py-3">Headcount</th>
                                <th className="px-6 py-3">Active</th>
                                <th className="px-6 py-3">Avg. Perf.</th>
                            </tr>
                        </thead>
                        <tbody className={`divide-y ${isDarkMode ? "divide-slate-800" : "divide-slate-100"}`}>
                            {Array.isArray(departments) && departments.map((dept, index) => (
                                <tr key={index} className="transition-colors hover:bg-indigo-500/5 group">
                                    <td className={`px-6 py-4 text-xs font-bold ${isDarkMode ? "text-white" : "text-slate-700"}`}>{dept.name}</td>
                                    <td className={`px-6 py-4 text-xs ${isDarkMode ? "text-slate-400" : "text-slate-500"}`}>{dept.headcount}</td>
                                    <td className={`px-6 py-4 text-xs ${isDarkMode ? "text-emerald-500 font-bold" : "text-emerald-600 font-bold"}`}>{dept.active}</td>
                                    <td className="px-6 py-4">
                                        <div className="flex items-center gap-2">
                                            <span className={`text-xs font-bold ${isDarkMode ? "text-indigo-400" : "text-indigo-600"}`}>
                                                {dept.avgPerformance}
                                            </span>
                                            <div className={`w-16 h-1 rounded-full ${isDarkMode ? "bg-slate-800" : "bg-slate-100"}`}>
                                                <div 
                                                    className={`h-full rounded-full transition-all duration-1000 ${
                                                        dept.avgPerformance >= 8 ? "bg-emerald-500" :
                                                        dept.avgPerformance >= 5 ? "bg-amber-500" :
                                                        "bg-rose-500"
                                                    }`}
                                                    style={{ width: `${(dept.avgPerformance / 10) * 100}%` }}
                                                ></div>
                                            </div>
                                        </div>
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            </div>

            {/* Performance Tier Table */}
            <div className={`rounded-3xl border overflow-hidden ${isDarkMode ? "bg-slate-900/50 border-slate-800" : "bg-white border-slate-200 shadow-sm"}`}>
                <div className={`px-6 py-4 border-b flex items-center justify-between ${isDarkMode ? "bg-slate-900 border-slate-800" : "bg-slate-50 border-slate-200"}`}>
                    <h3 className={`text-sm font-black uppercase tracking-widest ${isDarkMode ? "text-slate-400" : "text-slate-500"}`}>
                        Performance Tier Breakdown
                    </h3>
                </div>
                <div className="overflow-x-auto">
                    <table className="w-full text-left">
                        <thead>
                            <tr className={`text-[10px] font-black uppercase tracking-tight ${isDarkMode ? "text-slate-500 bg-slate-900/50" : "text-slate-400 bg-slate-50"}`}>
                                <th className="px-6 py-3">Tier</th>
                                <th className="px-6 py-3">Threshold</th>
                                <th className="px-6 py-3 text-center">Count</th>
                                <th className="px-6 py-3 text-right">% of Team</th>
                            </tr>
                        </thead>
                        <tbody className={`divide-y ${isDarkMode ? "divide-slate-800" : "divide-slate-100"}`}>
                            {Array.isArray(tiers) && tiers.map((tier, index) => (
                                <tr key={index} className="transition-colors hover:bg-indigo-500/5">
                                    <td className="px-6 py-4">
                                        <div className="flex items-center gap-2">
                                            <span className="text-lg">
                                                {tier.tier === "Top Performer" ? "🏆" : tier.tier === "Average" ? "✅" : "⚠️"}
                                            </span>
                                            <span className={`text-xs font-bold ${isDarkMode ? "text-white" : "text-slate-700"}`}>
                                                {tier.tier}
                                            </span>
                                        </div>
                                    </td>
                                    <td className={`px-6 py-4 text-[10px] font-mono ${isDarkMode ? "text-slate-500" : "text-slate-400"}`}>{tier.threshold}</td>
                                    <td className={`px-6 py-4 text-xs font-black text-center ${isDarkMode ? "text-indigo-400" : "text-indigo-600"}`}>{tier.count}</td>
                                    <td className="px-6 py-4 text-right">
                                        <span className={`px-2 py-1 rounded-lg text-[10px] font-black ${
                                            tier.tier === "Top Performer" ? "bg-indigo-500/10 text-indigo-500" :
                                            tier.tier === "Average" ? "bg-emerald-500/10 text-emerald-500" :
                                            "bg-rose-500/10 text-rose-500"
                                        }`}>
                                            {tier.percent}%
                                        </span>
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            </div>
        </div>
    );
};

export default DepartmentBreakdown;
