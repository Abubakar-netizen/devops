import { useTheme } from "../../context/ThemeContext";

const AttendenceCard = ({ title, value, color }) => {
  const { isDarkMode } = useTheme();

  return (
    <div className={`w-full rounded-lg p-3 shadow-lg flex items-center gap-2 border transition-all hover:scale-[1.01] duration-300 ${isDarkMode ? "bg-slate-900 border-slate-800 shadow-blue-950/20" : "bg-white border-gray-100 shadow-blue-900/5"
      }`}>
      {/* Left Icon/Value Box */}
      <div
        className={`w-12 h-12 rounded-lg flex flex-col items-center justify-center text-xl font-bold shadow-sm border ${color} ${isDarkMode ? "border-slate-700/50" : "border-gray-50"
          }`}
      >
        {value}
      </div>

      {/* Right Content */}
      <div>
        <h3 className={`text-xs font-medium uppercase tracking-wider ${isDarkMode ? "text-white" : "text-gray-900"}`}>{title}</h3>
        {/* <p className={`text-sm font-black tracking-tight ${isDarkMode ? 'text-slate-300' : 'text-gray-900'}`}>Active Operation Log</p> */}
      </div>
    </div>
  );
};

export default AttendenceCard;
