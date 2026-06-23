import React from "react";
import { IoMdStar, IoMdWarning, IoMdTrendingUp, IoMdFlash } from "react-icons/io";

const KPISpotlight = ({ employees, isDarkMode }) => {
    // 1. High Rated (Stars)
    const stars = [...employees]
        .filter(e => (e.overallScore || 0) >= 8)
        .sort((a, b) => b.overallScore - a.overallScore)
        .slice(0, 4);

    // 2. Needs Attention (At Risk or Low Score)
    const attention = [...employees]
        .filter(e => (e.overallScore || 0) < 5 || e.riskLevel === "High")
        .sort((a, b) => (a.overallScore || 0) - (b.overallScore || 0))
        .slice(0, 4);

    const getScoreColor = (score) => {
        if (score >= 8) return "text-emerald-500";
        if (score >= 5) return "text-amber-500";
        return "text-rose-500";
    };

    return (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-6">
            {/* Star Performers */}
            <div className={`rounded-2xl border p-4 ${isDarkMode ? "bg-slate-900/50 border-slate-800" : "bg-white border-slate-200 shadow-sm"}`}>
                <div className="flex items-center justify-between mb-4">
                    <h3 className={`text-base font-bold flex items-center gap-2 ${isDarkMode ? "text-white" : "text-slate-900"}`}>
                        <IoMdStar className="text-yellow-500 text-lg" />
                        Top Rated Talent
                    </h3>
                    <span className="px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-500 text-[9px] font-semibold uppercase">
                        Elite Performers
                    </span>
                </div>
                
                <div className="space-y-3">
                    {stars.length > 0 ? stars.map((emp, i) => (
                        <div key={i} className={`flex items-center justify-between p-3 rounded-xl border transition-all hover:scale-[1.01] ${isDarkMode ? "bg-slate-950/50 border-slate-800/50 hover:border-indigo-500/30" : "bg-slate-50 border-slate-100 hover:border-indigo-200"}`}>
                            <div className="flex items-center gap-3">
                                <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-indigo-500 to-purple-500 flex items-center justify-center text-white font-bold text-sm">
                                    {emp.fullName.charAt(0)}
                                </div>
                                <div>
                                    <h4 className={`text-xs font-bold ${isDarkMode ? "text-white" : "text-slate-900"}`}>{emp.fullName}</h4>
                                    <p className="text-[9px] font-medium text-slate-500 uppercase">{emp.role}</p>
                                </div>
                            </div>
                            <div className="text-right">
                                <div className={`text-base font-bold ${getScoreColor(emp.overallScore)}`}>
                                    {emp.overallScore} <span className="text-[9px] opacity-50">/10</span>
                                </div>
                                <div className="flex items-center gap-1 justify-end">
                                    <IoMdTrendingUp className="text-emerald-500 text-[10px]" />
                                    <span className="text-[8px] font-medium text-emerald-500">
                                        Ready
                                    </span>
                                </div>
                            </div>
                        </div>
                    )) : (
                        <div className="py-8 text-center text-slate-500 font-medium uppercase text-[9px]">
                            No elite performers identified yet
                        </div>
                    )}
                </div>
            </div>

            {/* Attention Required */}
            <div className={`rounded-2xl border p-4 ${isDarkMode ? "bg-slate-900/50 border-slate-800" : "bg-white border-slate-200 shadow-sm"}`}>
                <div className="flex items-center justify-between mb-4">
                    <h3 className={`text-base font-bold flex items-center gap-2 ${isDarkMode ? "text-white" : "text-slate-900"}`}>
                        <IoMdWarning className="text-rose-500 text-lg" />
                        Attention Required
                    </h3>
                    <span className="px-2 py-0.5 rounded-full bg-rose-500/10 text-rose-500 text-[9px] font-semibold uppercase">
                        Intervention Needed
                    </span>
                </div>
                
                <div className="space-y-3">
                    {attention.length > 0 ? attention.map((emp, i) => (
                        <div key={i} className={`flex items-center justify-between p-3 rounded-xl border transition-all hover:scale-[1.01] ${isDarkMode ? "bg-slate-950/50 border-slate-800/50 hover:border-rose-500/30" : "bg-slate-50 border-slate-100 hover:border-rose-200"}`}>
                            <div className="flex items-center gap-3">
                                <div className={`w-8 h-8 rounded-lg flex items-center justify-center text-white font-bold text-sm ${emp.riskLevel === 'High' ? 'bg-rose-500' : 'bg-slate-500'}`}>
                                    {emp.fullName.charAt(0)}
                                </div>
                                <div>
                                    <h4 className={`text-xs font-bold ${isDarkMode ? "text-white" : "text-slate-900"}`}>{emp.fullName}</h4>
                                    <p className="text-[9px] font-medium text-slate-500 uppercase">{emp.role}</p>
                                </div>
                            </div>
                            <div className="text-right">
                                <div className={`text-base font-bold ${getScoreColor(emp.overallScore)}`}>
                                    {emp.overallScore} <span className="text-[9px] opacity-50">/10</span>
                                </div>
                                <div className="flex items-center gap-1 justify-end">
                                    <IoMdFlash className="text-rose-500 text-[10px]" />
                                    <span className="text-[8px] font-medium text-rose-500">
                                        {emp.riskLevel === 'High' ? 'High Attrition Risk' : 'Low Performance'}
                                    </span>
                                </div>
                            </div>
                        </div>
                    )) : (
                        <div className="py-8 text-center text-emerald-500/50 font-medium uppercase text-[9px]">
                            No immediate interventions required
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
};

export default KPISpotlight;
