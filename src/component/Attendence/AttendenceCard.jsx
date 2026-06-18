import { useTheme } from "../../context/ThemeContext";

const AttendenceCard = ({ title, value, color }) => {
  const { isDarkMode } = useTheme();

  return (
    <div className={`w-full rounded p-2 shadow flex items-center gap-1.5 border transition-all hover:scale-[1.01] duration-300 ${isDarkMode ? "bg-slate-900 border-slate-800 shadow-blue-950/10" : "bg-white border-gray-100 shadow-blue-900/5"
      }`}>
      <div
        className={`w-10 h-10 rounded flex flex-col items-center justify-center text-base font-bold shadow-sm border ${color} ${isDarkMode ? "border-slate-700/50" : "border-gray-50"
          }`}
      >
        {value}
      </div>

      <div>
        <h3 className={`text-[11px] font-bold uppercase tracking-wider ${isDarkMode ? "text-white" : "text-gray-900"}`}>{title}</h3>
      </div>
    </div>
  );
};

export default AttendenceCard;
