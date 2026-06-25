import React, { useState, useEffect } from "react";
import axios from "axios";
import { API_BASE_URL } from "../../../config";
import { useTheme } from "../../../context/ThemeContext";
import { useToast } from "../../../context/ToastContext";
import { FaCalendarAlt, FaUserClock, FaTimes, FaSave, FaMagic } from "react-icons/fa";

const RosterModal = ({ isOpen, onClose, employees }) => {
  const { isDarkMode } = useTheme();
  const { showToast } = useToast();
  
  const [selectedEmployee, setSelectedEmployee] = useState("");
  const [selectedMonth, setSelectedMonth] = useState(
    new Date().toISOString().slice(0, 7) // "YYYY-MM"
  );
  const [rosters, setRosters] = useState({});
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);

  // Bulk Apply States
  const [bulkShiftStart, setBulkShiftStart] = useState("09:00");
  const [bulkShiftEnd, setBulkShiftEnd] = useState("18:00");
  const [bulkRequiredHours, setBulkRequiredHours] = useState(8);
  const [bulkBreakMinutes, setBulkBreakMinutes] = useState(60);

  useEffect(() => {
    if (isOpen && selectedEmployee && selectedMonth) {
      fetchRoster();
    }
  }, [isOpen, selectedEmployee, selectedMonth]);

  const fetchRoster = async () => {
    setLoading(true);
    try {
      const [year, month] = selectedMonth.split("-");
      const startDate = new Date(year, month - 1, 1).toISOString();
      const endDate = new Date(year, month, 0).toISOString();

      const res = await axios.get(
        `${API_BASE_URL}/roster/employee/${selectedEmployee}?startDate=${startDate}&endDate=${endDate}`
      );

      const rosterData = {};
      if (res.data && res.data.data) {
        res.data.data.forEach((r) => {
          const dateStr = r.date.split("T")[0];
          rosterData[dateStr] = {
            shiftStart: r.shiftStart,
            shiftEnd: r.shiftEnd,
            requiredHours: r.requiredHours,
            allowedBreakMinutes: r.allowedBreakMinutes,
            status: r.status,
          };
        });
      }
      setRosters(rosterData);
    } catch (err) {
      console.error("Error fetching roster:", err);
      showToast("Error loading roster data", "error");
    } finally {
      setLoading(false);
    }
  };

  const handleBulkApply = () => {
    if (!selectedEmployee) {
      showToast("Please select an employee first", "error");
      return;
    }
    const [year, month] = selectedMonth.split("-");
    const daysInMonth = new Date(year, month, 0).getDate();
    const newRosters = { ...rosters };

    for (let day = 1; day <= daysInMonth; day++) {
      const date = new Date(year, month - 1, day);
      const dateStr = date.toISOString().split("T")[0];
      const dayOfWeek = date.getDay(); // 0 is Sunday, 6 is Saturday

      if (dayOfWeek !== 0 && dayOfWeek !== 6) {
        newRosters[dateStr] = {
          shiftStart: bulkShiftStart,
          shiftEnd: bulkShiftEnd,
          requiredHours: bulkRequiredHours,
          allowedBreakMinutes: bulkBreakMinutes,
          status: "Working",
        };
      } else {
        newRosters[dateStr] = {
          shiftStart: bulkShiftStart,
          shiftEnd: bulkShiftEnd,
          requiredHours: 0,
          allowedBreakMinutes: 0,
          status: "Off",
        };
      }
    }
    setRosters(newRosters);
    showToast("Bulk schedule applied for weekdays", "success");
  };

  const handleSave = async () => {
    if (!selectedEmployee) {
      showToast("Select an employee first", "error");
      return;
    }

    setSaving(true);
    const payload = Object.keys(rosters).map((dateStr) => ({
      date: dateStr,
      ...rosters[dateStr],
    }));

    try {
      await axios.post(`${API_BASE_URL}/roster`, {
        employeeId: selectedEmployee,
        rosters: payload,
      });
      showToast("Roster saved successfully!", "success");
      onClose();
    } catch (err) {
      console.error("Error saving roster:", err);
      showToast("Failed to save roster", "error");
    } finally {
      setSaving(false);
    }
  };

  const getDaysInMonth = () => {
    const [year, month] = selectedMonth.split("-");
    const days = new Date(year, month, 0).getDate();
    return Array.from({ length: days }, (_, i) => {
      const d = new Date(year, month - 1, i + 1);
      return {
        dateStr: d.toISOString().split("T")[0],
        dayName: d.toLocaleDateString("en-US", { weekday: "long" }),
        isWeekend: d.getDay() === 0 || d.getDay() === 6
      };
    });
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black/80 backdrop-blur-md z-[100] flex items-center justify-center p-4 animate-fadeIn">
      <div className={`w-full max-w-5xl h-[95vh] rounded-2xl border shadow-2xl flex flex-col transition-all duration-500 transform ${isDarkMode ? 'bg-slate-900 border-slate-800' : 'bg-white border-gray-100 shadow-blue-900/10'}`}>
        
        {/* Modal Header */}
        <div className={`p-4 md:p-6 border-b flex-shrink-0 flex justify-between items-center ${isDarkMode ? 'border-slate-800 bg-slate-950/30' : 'border-gray-50 bg-gray-50/30'} rounded-t-2xl`}>
          <div className="flex items-center gap-4">
            <div className={`p-3 rounded-2xl ${isDarkMode ? 'bg-blue-500/10 text-blue-400' : 'bg-blue-50 text-blue-600'}`}>
              <FaCalendarAlt size={24} />
            </div>
            <div>
              <p className="text-blue-500 font-semibold text-[10px] tracking-wider mb-1 ml-1">Administrative Control</p>
              <h2 className="text-2xl font-semibold tracking-tight">Roster <span className="text-blue-600">Management</span></h2>
            </div>
          </div>
          <button onClick={onClose} className="p-2 rounded-lg bg-slate-800/10 hover:bg-slate-800/20 transition-all text-slate-500 cursor-pointer">
             <FaTimes size={18} />
           </button>
        </div>

        {/* Modal Body */}
        <div className="flex-1 overflow-y-auto custom-scrollbar p-4 md:p-6 space-y-6">
          
          {/* Controls Section */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className={`p-4 rounded-xl border ${isDarkMode ? 'bg-slate-950/50 border-slate-800' : 'bg-white border-gray-100 shadow-sm'}`}>
              <label className="block text-[10px] font-medium text-slate-500 tracking-wider mb-2 ml-1">Select Employee</label>
              <div className="relative">
                <FaUserClock className="absolute left-4 top-1/2 transform -translate-y-1/2 text-blue-500" />
                 <select
                   value={selectedEmployee}
                   onChange={(e) => setSelectedEmployee(e.target.value)}
                   className={`w-full pl-10 pr-4 py-2.5 rounded-lg border font-medium outline-none transition-all cursor-pointer ${isDarkMode ? 'bg-slate-900 border-slate-700 text-white focus:border-blue-500 focus:ring-1 focus:ring-blue-500' : 'bg-gray-50 border-gray-200 text-gray-800 focus:border-blue-500 focus:ring-2 focus:ring-blue-100'}`}
                 >
                  <option value="">-- Choose Employee --</option>
                  {employees && employees.map((emp) => (
                    <option key={emp.id || emp._id} value={emp.id || emp._id}>
                      {emp.name || emp.fullName}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className={`p-4 rounded-xl border ${isDarkMode ? 'bg-slate-950/50 border-slate-800' : 'bg-white border-gray-100 shadow-sm'}`}>
              <label className="block text-[10px] font-medium text-slate-500 tracking-wider mb-2 ml-1">Target Month</label>
              <input
                type="month"
                value={selectedMonth}
                onChange={(e) => setSelectedMonth(e.target.value)}
                className={`w-full px-4 py-2.5 rounded-lg border font-medium outline-none transition-all ${isDarkMode ? 'bg-slate-900 border-slate-700 text-white focus:border-blue-500' : 'bg-gray-50 border-gray-200 text-gray-800 focus:border-blue-500 focus:ring-2 focus:ring-blue-100'}`}
              />
            </div>
          </div>

          {/* Bulk Apply Section */}
          <div className={`p-4 rounded-xl border relative overflow-hidden ${isDarkMode ? 'bg-gradient-to-br from-indigo-900/20 to-purple-900/20 border-indigo-500/20' : 'bg-gradient-to-br from-blue-50 to-indigo-50 border-blue-100'}`}>
            <div className="absolute top-0 right-0 p-6 opacity-5">
               <FaMagic size={80} />
             </div>
             <h3 className={`text-base font-semibold tracking-tight mb-3 flex items-center gap-2 ${isDarkMode ? 'text-indigo-400' : 'text-indigo-600'}`}>
               <FaMagic /> Smart Bulk Fill (Weekdays)
             </h3>
             <div className="grid grid-cols-2 md:grid-cols-5 gap-3 items-end relative z-10">
               <div>
                 <label className="block text-[10px] font-medium text-slate-500 tracking-wider mb-1.5 ml-1">Shift Start</label>
                 <input type="time" value={bulkShiftStart} onChange={e => setBulkShiftStart(e.target.value)} className={`w-full p-2.5 rounded-lg font-medium text-sm ${isDarkMode ? 'bg-slate-900/80 border-slate-700 text-white' : 'bg-white border-indigo-100 text-gray-800 shadow-sm'}`} />
               </div>
               <div>
                 <label className="block text-[10px] font-medium text-slate-500 tracking-wider mb-1.5 ml-1">Shift End</label>
                 <input type="time" value={bulkShiftEnd} onChange={e => setBulkShiftEnd(e.target.value)} className={`w-full p-2.5 rounded-lg font-medium text-sm ${isDarkMode ? 'bg-slate-900/80 border-slate-700 text-white' : 'bg-white border-indigo-100 text-gray-800 shadow-sm'}`} />
               </div>
               <div>
                 <label className="block text-[10px] font-medium text-slate-500 tracking-wider mb-1.5 ml-1">Req. Hrs</label>
                 <input type="number" step="0.5" value={bulkRequiredHours} onChange={e => setBulkRequiredHours(Number(e.target.value))} className={`w-full p-2.5 rounded-lg font-medium text-sm ${isDarkMode ? 'bg-slate-900/80 border-slate-700 text-white' : 'bg-white border-indigo-100 text-gray-800 shadow-sm'}`} />
               </div>
               <div>
                 <label className="block text-[10px] font-medium text-slate-500 tracking-wider mb-1.5 ml-1">Break (Min)</label>
                 <input type="number" step="5" value={bulkBreakMinutes} onChange={e => setBulkBreakMinutes(Number(e.target.value))} className={`w-full p-2.5 rounded-lg font-medium text-sm ${isDarkMode ? 'bg-slate-900/80 border-slate-700 text-white' : 'bg-white border-indigo-100 text-gray-800 shadow-sm'}`} />
               </div>
               <div>
                 <button onClick={handleBulkApply} className="w-full py-2.5 px-4 bg-indigo-600 hover:bg-indigo-700 text-white font-semibold text-xs tracking-wider rounded-lg transition-all shadow-md hover:-translate-y-0.5 active:scale-95 flex items-center justify-center gap-2">
                   Auto Fill
                 </button>
               </div>
            </div>
          </div>

          {/* Table Section */}
          {loading ? (
            <div className="flex flex-col items-center justify-center py-20 opacity-50">
               <div className="w-10 h-10 border-4 border-blue-500 border-t-transparent rounded-full animate-spin mb-4"></div>
               <p className="font-medium text-sm tracking-wider">Loading Roster...</p>
             </div>
          ) : (
            selectedEmployee ? (
              <div className={`rounded-xl border overflow-hidden ${isDarkMode ? 'border-slate-800' : 'border-gray-200'}`}>
                <table className="w-full text-left border-collapse">
                  <thead className={`${isDarkMode ? 'bg-slate-900 text-slate-400' : 'bg-gray-50 text-gray-500'} text-[10px] tracking-wider font-medium`}>
                    <tr>
                      <th className="p-3 border-b border-r border-current/10">Date</th>
                      <th className="p-3 border-b border-r border-current/10">Day</th>
                      <th className="p-3 border-b border-r border-current/10">Status</th>
                      <th className="p-3 border-b border-r border-current/10 text-center">Start</th>
                      <th className="p-3 border-b border-r border-current/10 text-center">End</th>
                      <th className="p-3 border-b border-r border-current/10 text-center">Req Hrs</th>
                      <th className="p-3 border-b border-current/10 text-center">Break (m)</th>
                    </tr>
                  </thead>
                  <tbody className={`text-sm font-medium divide-y ${isDarkMode ? 'divide-slate-800' : 'divide-gray-100'}`}>
                    {getDaysInMonth().map(({ dateStr, dayName, isWeekend }) => {
                      const r = rosters[dateStr] || { status: "Off", shiftStart: "", shiftEnd: "", requiredHours: 0, allowedBreakMinutes: 0 };
                      const rowBg = isWeekend ? (isDarkMode ? 'bg-slate-900/30' : 'bg-gray-50') : '';
                      const isWorking = r.status === "Working";
                      
                      return (
                         <tr key={dateStr} className={`group hover:bg-blue-500/5 transition-colors ${rowBg}`}>
                           <td className="p-2.5 border-r border-current/5 whitespace-nowrap">
                             <span className={isDarkMode ? 'text-slate-300' : 'text-gray-700'}>{dateStr}</span>
                           </td>
                           <td className="p-2.5 border-r border-current/5">
                             <span className={`${isWeekend ? 'text-rose-500' : (isDarkMode ? 'text-slate-400' : 'text-gray-500')}`}>{dayName}</span>
                           </td>
                           <td className="p-2.5 border-r border-current/5">
                             <select
                               value={r.status}
                               onChange={(e) => setRosters({ ...rosters, [dateStr]: { ...r, status: e.target.value } })}
                               className={`w-full p-1.5 rounded-md text-[11px] font-medium border-none outline-none cursor-pointer
                                 ${r.status === 'Working' ? 'bg-emerald-500/10 text-emerald-600' : 
                                   r.status === 'Off' ? 'bg-slate-500/10 text-slate-500' : 
                                   'bg-amber-500/10 text-amber-600'}`}
                             >
                              <option className="bg-white text-black" value="Working">Working</option>
                              <option className="bg-white text-black" value="Off">Off</option>
                              <option className="bg-white text-black" value="Holiday">Holiday</option>
                              <option className="bg-white text-black" value="Leave">Leave</option>
                            </select>
                          </td>
                           <td className="p-2.5 border-r border-current/5 text-center">
                             <input
                               type="time"
                               value={r.shiftStart}
                               disabled={!isWorking}
                               onChange={(e) => setRosters({ ...rosters, [dateStr]: { ...r, shiftStart: e.target.value } })}
                               className={`w-full p-1.5 rounded-md text-center font-mono text-[11px] outline-none transition-all ${!isWorking ? 'opacity-30 cursor-not-allowed' : (isDarkMode ? 'bg-slate-950 focus:bg-slate-900' : 'bg-gray-100 focus:bg-white border')}`}
                             />
                           </td>
                           <td className="p-2.5 border-r border-current/5 text-center">
                             <input
                               type="time"
                               value={r.shiftEnd}
                               disabled={!isWorking}
                               onChange={(e) => setRosters({ ...rosters, [dateStr]: { ...r, shiftEnd: e.target.value } })}
                               className={`w-full p-1.5 rounded-md text-center font-mono text-[11px] outline-none transition-all ${!isWorking ? 'opacity-30 cursor-not-allowed' : (isDarkMode ? 'bg-slate-950 focus:bg-slate-900' : 'bg-gray-100 focus:bg-white border')}`}
                             />
                           </td>
                           <td className="p-2.5 border-r border-current/5 text-center w-20">
                             <input
                               type="number"
                               step="0.5"
                               value={r.requiredHours}
                               disabled={!isWorking}
                               onChange={(e) => setRosters({ ...rosters, [dateStr]: { ...r, requiredHours: Number(e.target.value) } })}
                               className={`w-full p-1.5 rounded-md text-center text-[11px] outline-none transition-all ${!isWorking ? 'opacity-30 cursor-not-allowed' : (isDarkMode ? 'bg-slate-950 focus:bg-slate-900' : 'bg-gray-100 focus:bg-white border')}`}
                             />
                           </td>
                           <td className="p-2.5 text-center w-20">
                             <input
                               type="number"
                               step="5"
                               value={r.allowedBreakMinutes}
                               disabled={!isWorking}
                               onChange={(e) => setRosters({ ...rosters, [dateStr]: { ...r, allowedBreakMinutes: Number(e.target.value) } })}
                               className={`w-full p-1.5 rounded-md text-center text-[11px] outline-none transition-all ${!isWorking ? 'opacity-30 cursor-not-allowed' : (isDarkMode ? 'bg-slate-950 focus:bg-slate-900' : 'bg-gray-100 focus:bg-white border')}`}
                             />
                           </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            ) : (
              <div className={`p-8 text-center rounded-xl border border-dashed ${isDarkMode ? 'border-slate-800 text-slate-500' : 'border-gray-300 text-gray-400'}`}>
                <FaUserClock size={40} className="mx-auto mb-3 opacity-20" />
                <p className="font-medium text-base">Select an employee to view or edit their roster.</p>
              </div>
            )
          )}
        </div>

        {/* Modal Footer */}
        <div className={`p-4 md:p-6 border-t flex justify-end gap-3 flex-shrink-0 ${isDarkMode ? 'border-slate-800 bg-slate-900' : 'border-gray-100 bg-white'} rounded-b-2xl`}>
          <button
            onClick={onClose}
            className={`px-5 py-2.5 rounded-lg font-medium text-xs tracking-wider transition-all ${isDarkMode ? 'bg-slate-800 hover:bg-slate-700 text-white' : 'bg-gray-100 hover:bg-gray-200 text-gray-700'}`}
          >
            Cancel
          </button>
          <button
            onClick={handleSave}
            disabled={saving || !selectedEmployee}
            className={`px-6 py-2.5 rounded-lg font-medium text-xs tracking-wider transition-all flex items-center gap-2 shadow-md shadow-blue-500/20 ${saving || !selectedEmployee ? 'opacity-50 cursor-not-allowed bg-blue-400 text-white' : 'bg-blue-600 hover:bg-blue-700 text-white hover:-translate-y-0.5 active:scale-95'}`}
          >
            {saving ? (
              <><div className="w-3 h-3 border-2 border-white border-t-transparent rounded-full animate-spin"></div> Saving...</>
            ) : (
              <><FaSave /> Save Changes</>
            )}
          </button>
        </div>
      </div>
    </div>
  );
};

export default RosterModal;
