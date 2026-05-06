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
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 mb-8">
            {/* Star Performers */}
            <div className={`rounded-3xl border p-6 ${isDarkMode ? "bg-slate-900/50 border-slate-800" : "bg-white border-slate-200 shadow-sm"}`}>
                <div className="flex items-center justify-between mb-6">
                    <h3 className={`text-lg font-black flex items-center gap-2 ${isDarkMode ? "text-white" : "text-slate-900"}`}>
                        <IoMdStar className="text-yellow-500 text-xl" />
                        Top Rated Talent
                    </h3>
                    <span className="px-3 py-1 rounded-full bg-emerald-500/10 text-emerald-500 text-[10px] font-black uppercase tracking-widest">
                        Elite Performers
                    </span>
                </div>
                
                <div className="space-y-4">
                    {stars.length > 0 ? stars.map((emp, i) => (
                        <div key={i} className={`flex items-center justify-between p-4 rounded-2xl border transition-all hover:scale-[1.02] ${isDarkMode ? "bg-slate-950/50 border-slate-800/50 hover:border-indigo-500/30" : "bg-slate-50 border-slate-100 hover:border-indigo-200"}`}>
                            <div className="flex items-center gap-4">
                                <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-indigo-500 to-purple-500 flex items-center justify-center text-white font-black">
                                    {emp.fullName.charAt(0)}
                                </div>
                                <div>
                                    <h4 className={`text-sm font-black ${isDarkMode ? "text-white" : "text-slate-900"}`}>{emp.fullName}</h4>
                                    <p className="text-[10px] font-bold text-slate-500 uppercase tracking-tighter">{emp.role}</p>
                                </div>
                            </div>
                            <div className="text-right">
                                <div className={`text-lg font-black ${getScoreColor(emp.overallScore)}`}>
                                    {emp.overallScore} <span className="text-[10px] opacity-50">/10</span>
                                </div>
                                <div className="flex items-center gap-1 justify-end">
                                    <IoMdTrendingUp className="text-emerald-500 text-xs" />
                                    <span className="text-[9px] font-black text-emerald-500 uppercase tracking-widest">Ready</span>
                                </div>
                            </div>
                        </div>
                    )) : (
                        <div className="py-10 text-center text-slate-500 font-bold uppercase tracking-widest text-xs">
                            No elite performers identified yet
                        </div>
                    )}
                </div>
            </div>

            {/* Attention Required */}
            <div className={`rounded-3xl border p-6 ${isDarkMode ? "bg-slate-900/50 border-slate-800" : "bg-white border-slate-200 shadow-sm"}`}>
                <div className="flex items-center justify-between mb-6">
                    <h3 className={`text-lg font-black flex items-center gap-2 ${isDarkMode ? "text-white" : "text-slate-900"}`}>
                        <IoMdWarning className="text-rose-500 text-xl" />
                        Attention Required
                    </h3>
                    <span className="px-3 py-1 rounded-full bg-rose-500/10 text-rose-500 text-[10px] font-black uppercase tracking-widest">
                        Intervention Needed
                    </span>
                </div>
                
                <div className="space-y-4">
                    {attention.length > 0 ? attention.map((emp, i) => (
                        <div key={i} className={`flex items-center justify-between p-4 rounded-2xl border transition-all hover:scale-[1.02] ${isDarkMode ? "bg-slate-950/50 border-slate-800/50 hover:border-rose-500/30" : "bg-slate-50 border-slate-100 hover:border-rose-200"}`}>
                            <div className="flex items-center gap-4">
                                <div className={`w-10 h-10 rounded-xl flex items-center justify-center text-white font-black ${emp.riskLevel === 'High' ? 'bg-rose-500' : 'bg-slate-500'}`}>
                                    {emp.fullName.charAt(0)}
                                </div>
                                <div>
                                    <h4 className={`text-sm font-black ${isDarkMode ? "text-white" : "text-slate-900"}`}>{emp.fullName}</h4>
                                    <p className="text-[10px] font-bold text-slate-500 uppercase tracking-tighter">{emp.role}</p>
                                </div>
                            </div>
                            <div className="text-right">
                                <div className={`text-lg font-black ${getScoreColor(emp.overallScore)}`}>
                                    {emp.overallScore} <span className="text-[10px] opacity-50">/10</span>
                                </div>
                                <div className="flex items-center gap-1 justify-end">
                                    <IoMdFlash className="text-rose-500 text-xs" />
                                    <span className="text-[9px] font-black text-rose-500 uppercase tracking-widest">
                                        {emp.riskLevel === 'High' ? 'High Attrition Risk' : 'Low Performance'}
                                    </span>
                                </div>
                            </div>
                        </div>
                    )) : (
                        <div className="py-10 text-center text-emerald-500/50 font-bold uppercase tracking-widest text-xs">
                            No immediate interventions required
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
};

export default KPISpotlight;
