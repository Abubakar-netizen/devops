import React from "react";
import { 
  IoMdPeople, 
  IoMdCheckmarkCircle, 
  IoMdStar, 
  IoMdTrendingUp, 
  IoMdWarning, 
  IoMdLogOut 
} from "react-icons/io";

const KPIOverviewCards = ({ summary, isDarkMode }) => {
    const cards = [
        { 
            label: "Total Members", 
            value: summary.totalMembers || 0, 
            icon: <IoMdPeople />, 
            color: "blue" 
        },
        { 
            label: "Active Now", 
            value: summary.activeNow || 0, 
            icon: <IoMdCheckmarkCircle />, 
            color: "emerald" 
        },
        { 
            label: "Top Performers", 
            value: summary.topPerformers || 0, 
            icon: <IoMdStar />, 
            color: "amber" 
        },
        { 
            label: "Promotion Ready", 
            value: summary.promotionReady || 0, 
            icon: <IoMdTrendingUp />, 
            color: "purple" 
        },
        { 
            label: "High Risk", 
            value: summary.highRisk || 0, 
            icon: <IoMdWarning />, 
            color: "rose" 
        },
        { 
            label: "On Leave", 
            value: summary.onLeave || 0, 
            icon: <IoMdLogOut />, 
            color: "orange" 
        },
    ];

    const getColorClass = (color) => {
        const maps = {
            blue: "bg-gradient-to-br from-blue-500 to-indigo-600 shadow-blue-500/30",
            emerald: "bg-gradient-to-br from-emerald-500 to-teal-600 shadow-emerald-500/30",
            amber: "bg-gradient-to-br from-amber-400 to-orange-500 shadow-amber-500/30",
            purple: "bg-gradient-to-br from-purple-500 to-indigo-700 shadow-purple-500/30",
            rose: "bg-gradient-to-br from-rose-500 to-pink-600 shadow-rose-500/30",
            orange: "bg-gradient-to-br from-orange-400 to-red-500 shadow-orange-500/30"
        };
        return maps[color] || "bg-gradient-to-br from-indigo-500 to-indigo-700 shadow-indigo-500/30";
    };

    return (
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-2">
            {cards.map((card, index) => (
                <div 
                    key={index} 
                    className={`rounded-lg p-3 border transition-all duration-300 hover:-translate-y-0.5 ${
                        isDarkMode 
                        ? "bg-slate-900 border-slate-800 shadow-md shadow-black/20" 
                        : "bg-white border-slate-200 shadow-sm"
                    }`}
                >
                    <div className="flex flex-col items-center text-center">
                        <div className={`w-7 h-7 rounded-md mb-1 flex items-center justify-center text-white text-base shadow ${getColorClass(card.color)}`}>
                            {card.icon}
                        </div>
                        <h4 className={`text-[9px] font-semibold uppercase ${isDarkMode ? "text-slate-500" : "text-slate-400"}`}>
                            {card.label}
                        </h4>
                        <p className={`text-lg font-bold mt-0.5 ${isDarkMode ? "text-white" : "text-slate-900"}`}>
                            {card.value}
                        </p>
                    </div>
                </div>
            ))}
        </div>
    );
};

export default KPIOverviewCards;
