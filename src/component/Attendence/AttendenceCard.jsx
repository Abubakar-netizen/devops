import { useTheme } from "../../context/ThemeContext";

const AttendenceCard = ({ title, value, color }) => {
  const { isDarkMode } = useTheme();

  return (
    <div className={`w-full rounded-[24px] p-4 shadow-xl flex items-center gap-3 border transition-all hover:scale-[1.02] duration-300 ${isDarkMode ? "bg-slate-900 border-slate-800 shadow-blue-950/20" : "bg-white border-gray-100 shadow-blue-900/5"
      }`}>
      {/* Left Icon/Value Box */}
      <div
        className={`w-12 h-12 rounded-xl flex flex-col items-center justify-center text-lg font-black shadow-sm border ${color} ${isDarkMode ? "border-slate-700/50" : "border-gray-50"
          }`}
      >
        {value}
      </div>

      {/* Right Content */}
      <div>
        <h3 className="text-[9px] font-black text-gray-400 uppercase tracking-[0.2em] mb-1">{title}</h3>
        {/* <p className={`text-sm font-black tracking-tight ${isDarkMode ? 'text-slate-300' : 'text-gray-900'}`}>Active Operation Log</p> */}
      </div>
    </div>
  );
};

export default AttendenceCard;
