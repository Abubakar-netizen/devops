import React, { useState, useEffect } from "react";
import axios from "axios";
import { API_BASE_URL } from "../../../config";
import { useAuth } from "../../../context/AuthContext";
import { useTheme } from "../../../context/ThemeContext";
import AttendenceCard from "../../../component/Attendence/AttendenceCard";
import { getActiveOffDays } from "../../../utils/dateHelpers";
import { FaChevronLeft, FaChevronRight } from "react-icons/fa";

export const getStatusColors = (status, isDarkMode) => {
  const s = status?.toLowerCase();
  if (s === "wfh") return isDarkMode ? "bg-cyan-900/20 text-cyan-400 border-cyan-800" : "bg-cyan-50 text-cyan-600 border-cyan-100";
  if (s === "leave") return isDarkMode ? "bg-blue-900/20 text-blue-400 border-blue-800" : "bg-blue-50 text-blue-600 border-blue-100";
  if (s === "working" || s === "checked-out" || s === "present") return isDarkMode ? "bg-emerald-900/20 text-emerald-400 border-emerald-800" : "bg-emerald-50 text-emerald-600 border-emerald-100";
  if (s === "holiday") return isDarkMode ? "bg-pink-900/20 text-pink-400 border-pink-800" : "bg-pink-50 text-pink-600 border-pink-100";
  if (s === "weekly off") return isDarkMode ? "bg-indigo-900/20 text-indigo-400 border-indigo-800" : "bg-indigo-50 text-indigo-600 border-indigo-100";
  return isDarkMode ? "bg-rose-900/20 text-rose-400 border-rose-800" : "bg-rose-50 text-rose-600 border-rose-100";
};

export const getStatusDisplay = (status) => {
  const s = status?.toLowerCase() || "";
  if (s === "working" || s === "checked-out" || s === "present") return "Present";
  if (s === "wfh") return "WFH";
  if (s === "leave") return "Leave";
  if (s === "holiday") return "Holiday";
  if (s === "weekly off") return "Weekly Off";
  return status || "Absent";
};

const Attendance = () => {
  const { user } = useAuth();
  const { isDarkMode } = useTheme();
  const [attendanceHistory, setAttendanceHistory] = useState([]);
  const [stats, setStats] = useState({
    present: 0,
    absent: 0,
    leaves: 0,
    late: 0,
  });

  // Calendar State
  const [viewMode, setViewMode] = useState("calendar"); // "ledger" or "calendar"
  const [currentMonth, setCurrentMonth] = useState(new Date());
  const [settings, setSettings] = useState({ weeklyOffs: [0] });
  const [holidays, setHolidays] = useState([]);

  // Detail Modal State
  const [selectedDayRecord, setSelectedDayRecord] = useState(null);
  const [isDetailsModalOpen, setIsDetailsModalOpen] = useState(false);

  useEffect(() => {
    if (user?._id) {
      fetchData();
      fetchSettings();
    }
  }, [user]);

  useEffect(() => {
    const ticker = setInterval(() => {
      setAttendanceHistory((prev) => {
        const todayStr = new Date().toLocaleDateString("en-CA");
        return prev.map((record) => {
          const rDateStr = new Date(record.date).toLocaleDateString("en-CA");
          if (rDateStr !== todayStr) return record;

          let newRecord = { ...record };
          if (record.status === "working") {
            newRecord.workDuration = (newRecord.workDuration || 0) + 1;
            newRecord.totalWorkingDuration = (newRecord.totalWorkingDuration || 0) + 1;
            newRecord.doseOffDuration = Math.max(0, (newRecord.totalWorkingDuration - (newRecord.productiveDuration || 0)));
          }
          if (record.isTaskRunning) {
            newRecord.productiveDuration = (newRecord.productiveDuration || 0) + 1;
            newRecord.doseOffDuration = Math.max(0, ((newRecord.workDuration || 0) - newRecord.productiveDuration) + ((newRecord.idleDuration || 0) - (newRecord.approvedIdleDuration || 0)));
          }
          if (record.status === "idle") {
            newRecord.idleDuration = (newRecord.idleDuration || 0) + 1;
            newRecord.totalWorkingDuration = (newRecord.workDuration || 0) + Math.max(0, newRecord.idleDuration - (newRecord.approvedIdleDuration || 0));
            newRecord.doseOffDuration = Math.max(0, ((newRecord.workDuration || 0) - (newRecord.productiveDuration || 0)) + (newRecord.idleDuration - (newRecord.approvedIdleDuration || 0)));
          }
          return newRecord;
        });
      });
    }, 1000);
    return () => clearInterval(ticker);
  }, []);

  const fetchSettings = async () => {
    try {
      const [settingsRes, holidaysRes] = await Promise.all([
        axios.get(`${API_BASE_URL}/config`),
        axios.get(`${API_BASE_URL}/holidays`),
      ]);
      setSettings(settingsRes.data);
      setHolidays(holidaysRes.data);
    } catch (err) {
      console.error("Error fetching settings:", err);
    }
  };

  const fetchData = async () => {
    try {
      // Fetch History
      const historyRes = await axios.get(
        `${API_BASE_URL}/attendance/my/${user._id}`
      );
      setAttendanceHistory(historyRes.data);

      // Fetch Stats
      const statsRes = await axios.get(
        `${API_BASE_URL}/stats/report/${user._id}`
      );

      setStats({
        present: historyRes.data.filter(
          (r) => r.status === "working" || r.status === "checked-out"
        ).length,
        absent: statsRes.data.attendance.leaves + statsRes.data.attendance.late > 0 ? statsRes.data.attendance.leaves : historyRes.data.filter(r => r.status === "absent").length, // Improved logic
        leaves: statsRes.data.attendance.leaves,
        late: statsRes.data.attendance.late,
      });
    } catch (error) {
      console.error("Error fetching attendance data:", error);
    }
  };

  const formatTime = (dateString) => {
    if (!dateString) return "-";
    return new Date(dateString).toLocaleTimeString([], {
      hour: "2-digit",
      minute: "2-digit",
    });
  };

  const formatDuration = (seconds) => {
    if (!seconds || seconds < 0) return "0h 0m 0s";
    const h = Math.floor(seconds / 3600);
    const m = Math.floor((seconds % 3600) / 60);
    const s = Math.floor(seconds % 60);
    return `${h}h ${m}m ${s}s`;
  };

  const formatDate = (dateString) => {
    return new Date(dateString).toLocaleDateString("en-CA");
  };

  const changeMonth = (offset) => {
    const newDate = new Date(currentMonth);
    newDate.setMonth(newDate.getMonth() + offset);
    setCurrentMonth(newDate);
  };

  const renderCalendar = () => {
    const year = currentMonth.getFullYear();
    const month = currentMonth.getMonth();

    const firstDayOfMonth = new Date(year, month, 1);
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const startDay = firstDayOfMonth.getDay();

    const days = [];
    for (let i = 0; i < startDay; i++) {
      days.push(
        <div key={`empty-${i}`} className={`h-28 border-b border-r ${isDarkMode ? 'bg-slate-950/30 border-slate-800' : 'bg-gray-50/50 border-gray-100'}`}></div>
      );
    }

    const today = new Date();
    today.setHours(0, 0, 0, 0);

    for (let d = 1; d <= daysInMonth; d++) {
      const currentDayDate = new Date(year, month, d);
      const isFuture = currentDayDate > today;
      const isToday = currentDayDate.getTime() === today.getTime();

      const record = attendanceHistory.find((r) => {
        const rDate = new Date(r.date);
        return (
          rDate.getFullYear() === year &&
          rDate.getMonth() === month &&
          rDate.getDate() === d
        );
      });

      const rStatus = record?.status?.toLowerCase();
      const dayOfWeek = currentDayDate.getDay();
      const isWeeklyOff = getActiveOffDays(user, currentDayDate, settings?.weeklyOffs).includes(dayOfWeek);

      const holiday = (holidays || []).find((h) => {
        const start = new Date(h.date);
        const end = new Date(h.endDate || h.date);
        start.setHours(0, 0, 0, 0);
        end.setHours(23, 59, 59, 999);
        return currentDayDate >= start && currentDayDate <= end;
      });

      // --- Logic Decision Tree (Priority Based) ---
      let statusColor = isDarkMode ? "bg-slate-900 border-slate-800 text-slate-500" : "bg-white border-gray-100 text-gray-400";
      let statusText = "";

      // 1. Explicit High-Priority Statuses (WFH/Leave)
      if (rStatus === "wfh") {
        statusColor = isDarkMode ? "bg-cyan-500/10 border-cyan-500/20 text-cyan-400" : "bg-cyan-50 border-cyan-100 text-cyan-700";
        statusText = "WFH";
      } 
      else if (rStatus === "leave") {
        statusColor = isDarkMode ? "bg-blue-500/10 border-blue-500/20 text-blue-400" : "bg-blue-50 border-blue-100 text-blue-700";
        statusText = "Leave";
      }
      // 2. Holiday
      else if (holiday) {
        statusColor = isDarkMode ? "bg-pink-500/10 border-pink-500/20 text-pink-400" : "bg-pink-50 border-pink-100 text-pink-700";
        statusText = holiday.name;
      }
      // 3. Weekly Off
      else if (isWeeklyOff && !record?.firstCheckIn && (record?.workDuration || 0) <= 0) {
        statusColor = isDarkMode ? "bg-indigo-500/10 border-indigo-500/20 text-indigo-400" : "bg-indigo-50 border-indigo-100 text-indigo-700";
        statusText = "Weekly Off";
      }
      // 4. Present / Late (Active or Recorded Work)
      else if (record && ((record.totalWorkingDuration || record.workDuration || 0) > 0 || record.firstCheckIn)) {
        statusColor = isDarkMode ? "bg-emerald-500/10 border-emerald-500/20 text-emerald-400" : "bg-emerald-50 border-emerald-100 text-emerald-700";
        statusText = "Present";

        if (record.firstCheckIn) {
          const checkIn = new Date(record.firstCheckIn);
          const [shiftH, shiftM] = (user?.shiftStart || "09:30").split(":").map(Number);
          if (checkIn.getHours() > shiftH || (checkIn.getHours() === shiftH && checkIn.getMinutes() > shiftM + 15)) {
            statusColor = isDarkMode ? "bg-amber-500/10 border-amber-500/20 text-amber-500" : "bg-amber-50 border-amber-100 text-amber-700";
            statusText = "Late";
          }
        }
      }
      // 5. Explicit Absent
      else if (rStatus === "absent") {
        statusColor = isDarkMode ? "bg-rose-500/10 border-rose-500/20 text-rose-500" : "bg-rose-50 border-rose-100 text-rose-700";
        statusText = "Absent";
      }
      // 6. Future
      else if (isFuture) {
        statusColor = isDarkMode ? "bg-slate-900 border-slate-800 text-slate-700" : "bg-white border-gray-100 text-gray-200";
        statusText = "";
      }
      // 7. Default Past Absent
      else {
        statusColor = isDarkMode ? "bg-rose-500/10 border-rose-500/20 text-rose-500" : "bg-rose-50 border-rose-100 text-rose-700";
        statusText = "Absent";
      }

      // Extract Data for rendering
      let checkInTime = record?.firstCheckIn ? formatTime(record.firstCheckIn) : "";
      let checkOutTime = record?.lastCheckOut ? formatTime(record.lastCheckOut) : "";
      let durationStr = "";
      const workSecs = record?.totalWorkingDuration || record?.workDuration || 0;
      if (workSecs > 0) {
        const h = Math.floor(workSecs / 3600);
        const m = Math.floor((workSecs % 3600) / 60);
        durationStr = `${h}h ${m}m`;
      }

      days.push(
        <div
          key={d}
          onClick={() => {
            if (record) {
              setSelectedDayRecord({ ...record, date: currentDayDate });
              setIsDetailsModalOpen(true);
            }
          }}
          className={`min-h-[110px] p-2 border rounded-2xl flex flex-col justify-between text-[10px] transition-all hover:shadow-lg hover:-translate-y-1 cursor-pointer ${statusColor} ${isToday
            ? `ring-2 ring-blue-500 ring-offset-2 scale-[1.02] z-10 ${isDarkMode ? "ring-offset-slate-900" : "ring-offset-white"}`
            : ""
            }`}
        >
          <div className="flex justify-between items-start">
            <span className={`font-black text-sm ${isToday ? "text-blue-600" : "opacity-60"}`}>{d}</span>
            {statusText && (
              <span className="font-black uppercase tracking-widest text-[7px] px-1.5 py-0.5 rounded-full bg-white/50 border border-current/10">
                {statusText}
              </span>
            )}
          </div>

          <div className="grid grid-cols-2 gap-x-1.5 gap-y-0.5 w-full border-t border-current/5 pt-1 mt-auto">
            {checkInTime && (
              <div className="flex justify-between items-center gap-1">
                <span className="opacity-40 font-bold uppercase text-[6px] tracking-tight">In</span>
                <span className={`font-mono font-bold text-[7px] ${isDarkMode ? 'text-slate-300' : 'text-gray-700'}`}>{checkInTime}</span>
              </div>
            )}
            {checkOutTime && (
              <div className="flex justify-between items-center gap-1">
                <span className="opacity-40 font-bold uppercase text-[6px] tracking-tight">Out</span>
                <span className={`font-mono font-bold text-[7px] ${isDarkMode ? 'text-slate-300' : 'text-gray-700'}`}>{checkOutTime}</span>
              </div>
            )}
            {durationStr && (
              <div className="flex justify-between items-center gap-1">
                <span className="opacity-40 font-bold uppercase text-[6px] tracking-tight">Work</span>
                <span className="font-black font-mono text-green-600 text-[8px]">{durationStr}</span>
              </div>
            )}
            {record?.productiveDuration > 0 && (
              <div className="flex justify-between items-center gap-1">
                <span className="opacity-40 font-bold uppercase text-[6px] tracking-tight">Prod</span>
                <span className="font-black font-mono text-blue-600 text-[8px]">
                  {formatDuration(record.productiveDuration).split(' ').slice(0, 2).join(' ')}
                </span>
              </div>
            )}
            {record?.breakDuration > 0 && (
              <div className="flex justify-between items-center gap-1">
                <span className="opacity-40 font-bold uppercase text-[6px] tracking-tight text-purple-500">Break</span>
                <span className="font-black font-mono text-purple-600 text-[8px]">
                  {formatDuration(record.breakDuration).split(' ').slice(0, 2).join(' ')}
                </span>
              </div>
            )}
            {record?.approvedIdleDuration > 0 && (
              <div className="flex justify-between items-center gap-1">
                <span className="opacity-40 font-bold uppercase text-[6px] tracking-tight text-emerald-500">Clear</span>
                <span className="font-black font-mono text-emerald-600 text-[8px]">
                  {formatDuration(record.approvedIdleDuration).split(' ').slice(0, 2).join(' ')}
                </span>
              </div>
            )}
            {record?.awaitingAssignmentDuration > 0 && (
              <div className="flex justify-between items-center gap-1">
                <span className="opacity-40 font-bold uppercase text-[6px] tracking-tight text-orange-500">Await</span>
                <span className="font-black font-mono text-orange-600 text-[8px]">
                  {formatDuration(record.awaitingAssignmentDuration).split(' ').slice(0, 2).join(' ')}
                </span>
              </div>
            )}
            {record?.doseOffDuration > 0 && (
              <div className="flex justify-between items-center gap-1">
                <span className="opacity-40 font-bold uppercase text-[6px] tracking-tight text-amber-500">Dose</span>
                <span className="font-black font-mono text-amber-600 text-[8px]">
                  {formatDuration(record.doseOffDuration).split(' ').slice(0, 2).join(' ')}
                </span>
              </div>
            )}
          </div>
        </div>
      );
    }
    return days;
  };

  return (
    <div className={`employee-attendance-page min-h-screen p-4 transition-colors duration-300 ${isDarkMode ? "bg-slate-950 text-slate-200" : "bg-slate-50 text-gray-800"}`}>
      <div className="mb-4">
        <h1 className={`text-4xl font-black tracking-tight ${isDarkMode ? 'text-blue-400' : 'text-blue-700'}`}>Attendance Logs</h1>
        <p className={`mt-1 font-medium italic ${isDarkMode ? 'text-slate-400' : 'text-blue-400'}`}>Your daily check-in and work duration history.</p>
      </div>

      <div className="w-full flex gap-3 mb-4 overflow-x-auto pb-2 custom-scrollbar">
        <AttendenceCard
          title="Present Days"
          value={stats.present}
          color={isDarkMode ? "bg-emerald-900/20 text-emerald-400 border border-emerald-900/40" : "bg-white text-blue-600 border border-blue-100 shadow-xl shadow-blue-900/5"}
        />

        <AttendenceCard
          title="Absent Days"
          value={stats.absent}
          color={isDarkMode ? "bg-rose-900/20 text-rose-400 border border-rose-900/40" : "bg-white text-rose-600 border border-rose-100 shadow-xl shadow-rose-900/5"}
        />

        <AttendenceCard
          title="Leaves"
          value={stats.leaves}
          color={isDarkMode ? "bg-blue-900/20 text-blue-400 border border-blue-900/40" : "bg-white text-purple-600 border border-purple-100 shadow-xl shadow-purple-900/5"}
        />

        <AttendenceCard
          title="Late Days"
          value={stats.late}
          color={isDarkMode ? "bg-amber-900/20 text-yellow-400 border border-amber-900/40" : "bg-white text-indigo-600 border border-indigo-100 shadow-xl shadow-indigo-900/5"}
        />
      </div>

      <div className={`rounded-2xl border overflow-hidden shadow-2xl transition-all duration-300 ${isDarkMode ? 'bg-slate-900 border-slate-800 shadow-blue-950/20' : 'bg-white border-gray-100 shadow-blue-900/5'}`}>
        <div className={`p-4 border-b flex justify-between items-center transition-colors duration-300 ${isDarkMode ? 'bg-slate-950/50 border-slate-800' : 'bg-gray-50/50 border-gray-50'}`}>
          <div>
            <h2 className={`text-xl font-black tracking-tight ${isDarkMode ? 'text-white' : 'text-gray-800'}`}>Attendance Details</h2>
            <span className={`text-[10px] font-black uppercase tracking-[0.2em] px-2 py-0.5 rounded-md ${isDarkMode ? 'bg-blue-900/20 text-blue-400' : 'bg-blue-50 text-blue-600'}`}>
              History Ledger
            </span>
          </div>

          <div className={`flex items-center gap-1 p-1 rounded-lg ${isDarkMode ? 'bg-slate-800' : 'bg-gray-100'}`}>
            <button
              onClick={() => setViewMode("ledger")}
              className={`px-3 py-1.5 rounded-lg text-[10px] font-black uppercase tracking-widest transition-all cursor-pointer ${viewMode === "ledger"
                ? "bg-blue-600 text-white shadow-lg"
                : isDarkMode ? "text-slate-400 hover:text-white" : "text-gray-500 hover:text-gray-900"
                }`}
            >
              Ledger
            </button>
            <button
              onClick={() => setViewMode("calendar")}
              className={`px-3 py-1.5 rounded-lg text-[10px] font-black uppercase tracking-widest transition-all cursor-pointer ${viewMode === "calendar"
                ? "bg-blue-600 text-white shadow-lg"
                : isDarkMode ? "text-slate-400 hover:text-white" : "text-gray-500 hover:text-gray-900"
                }`}
            >
              Calendar
            </button>
          </div>
        </div>

        {viewMode === "ledger" ? (
          <div className="overflow-x-auto">
            {/* Desktop Table View */}
            <div className="hidden md:block">
              <table className="w-full text-[13px]">
                <thead className={`${isDarkMode ? 'bg-slate-950' : 'bg-gray-50'} text-gray-400 font-black uppercase tracking-[0.2em] border-b ${isDarkMode ? 'border-slate-800' : 'border-gray-50'}`}>
                  <tr>
                    <th className="px-4 py-3 text-left">Date</th>
                    <th className="px-4 py-3 text-left">Check In</th>
                    <th className="px-4 py-3 text-left">Check Out</th>
                    <th className="px-4 py-3 text-left">Working Hours</th>
                    <th className="px-4 py-3 text-left">Productive Time</th>
                    <th className="px-4 py-3 text-left">Break Time</th>
                    <th className="px-4 py-3 text-left">Awaiting Task</th>
                    <th className="px-4 py-3 text-left">Dose Off Time</th>
                    <th className="px-4 py-3 text-center">Status</th>
                  </tr>
                </thead>
                <tbody className={`divide-y ${isDarkMode ? 'divide-slate-800/50' : 'divide-gray-50'}`}>
                  {attendanceHistory.length > 0 ? (
                    attendanceHistory.map((item, index) => (
                      <tr key={index} className={`transition-all ${isDarkMode ? 'hover:bg-slate-800/40' : 'hover:bg-gray-50/50'}`}>
                        <td className={`px-4 py-3 font-black ${isDarkMode ? 'text-slate-300' : 'text-gray-800'}`}>{formatDate(item.date)}</td>
                        <td className="px-4 py-3 text-gray-500 font-medium">{formatTime(item.firstCheckIn)}</td>
                        <td className="px-4 py-3 text-gray-500 font-medium">{formatTime(item.lastCheckOut)}</td>
                        <td className="px-4 py-3">
                          <span className={`font-black text-base tracking-tighter ${isDarkMode ? "text-white" : "text-slate-900"}`}>{formatDuration(item.totalWorkingDuration || item.workDuration)}</span>
                        </td>
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-2">
                            <span className="font-black text-base tracking-tighter text-blue-500">
                              {formatDuration(item.productiveDuration)}
                            </span>
                            {item.isTaskRunning && (
                              <span className="w-2 h-2 rounded-full bg-blue-500 animate-pulse shadow-[0_0_10px_rgba(59,130,246,0.5)]"></span>
                            )}
                          </div>
                        </td>
                        <td className="px-4 py-3">
                          <span className="font-black text-base tracking-tighter text-purple-600">
                            {formatDuration(item.breakDuration || 0)}
                          </span>
                        </td>
                        <td className="px-4 py-3">
                          <span className="font-black text-base tracking-tighter text-orange-500">
                            {formatDuration(item.awaitingAssignmentDuration || 0)}
                          </span>
                        </td>
                        <td className="px-4 py-3">
                          <span className="font-black text-base tracking-tighter text-amber-600">
                            {formatDuration(item.doseOffDuration || 0)}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-center">
                          <span className={`px-3 py-1 rounded-full text-[10px] font-black uppercase border tracking-tight ${getStatusColors(item.status, isDarkMode)}`}>
                            {getStatusDisplay(item.status)}
                          </span>
                        </td>
                      </tr>
                    ))
                  ) : (
                    <tr><td colSpan="9" className="py-20 text-center text-gray-400 font-bold uppercase tracking-widest">No Records Found</td></tr>
                  )}
                </tbody>
              </table>
            </div>

            {/* Mobile Card View */}
            <div className="md:hidden p-3 space-y-3">
              {attendanceHistory.length > 0 ? (
                attendanceHistory.map((item, index) => (
                  <div key={index} className={`rounded-xl p-4 border transition-all duration-300 ${isDarkMode ? 'bg-slate-950/40 border-slate-800 shadow-blue-950/10' : 'bg-white border-gray-100 shadow-sm'}`}>
                    <div className="flex justify-between items-start mb-4">
                      <div>
                        <p className="text-[10px] font-black text-blue-500 uppercase tracking-widest mb-1">{formatDate(item.date)}</p>
                        <span className={`px-3 py-1 rounded-full text-[9px] font-black uppercase border tracking-tight ${getStatusColors(item.status, isDarkMode)}`}>
                          {getStatusDisplay(item.status)}
                        </span>
                      </div>
                      <div className="text-right">
                        <p className="text-[9px] font-black text-slate-500 uppercase tracking-widest mb-1">Total Work</p>
                        <p className={`text-lg font-black tracking-tighter ${isDarkMode ? 'text-white' : 'text-slate-900'}`}>{formatDuration(item.totalWorkingDuration || item.workDuration)}</p>
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-2 mb-3 pt-3 border-t border-dashed border-gray-100 dark:border-slate-800">
                      <div>
                        <p className="text-[8px] font-black text-slate-500 uppercase tracking-widest">In / Out</p>
                        <p className={`text-[11px] font-bold ${isDarkMode ? 'text-slate-400' : 'text-gray-600'}`}>
                          {formatTime(item.firstCheckIn)} - {formatTime(item.lastCheckOut)}
                        </p>
                      </div>
                      <div className="text-right">
                        <p className="text-[8px] font-black text-blue-500 uppercase tracking-widest">Productive</p>
                        <div className="flex items-center justify-end gap-1">
                          <p className="text-[11px] font-black text-blue-500">{formatDuration(item.productiveDuration)}</p>
                          {item.isTaskRunning && <span className="w-1.5 h-1.5 rounded-full bg-blue-500 animate-pulse"></span>}
                        </div>
                      </div>
                    </div>

                    <div className="grid grid-cols-3 gap-2 p-2.5 rounded-xl bg-gray-50/50 dark:bg-slate-900/50">
                      <div className="text-center">
                        <p className="text-[7px] font-black text-purple-500 uppercase tracking-tighter mb-0.5">Break</p>
                        <p className="text-[9px] font-black text-purple-600">{formatDuration(item.breakDuration || 0).split(' ').slice(0, 2).join(' ')}</p>
                      </div>
                      <div className="text-center">
                        <p className="text-[7px] font-black text-orange-500 uppercase tracking-tighter mb-0.5">Await</p>
                        <p className="text-[9px] font-black text-orange-600">{formatDuration(item.awaitingAssignmentDuration || 0).split(' ').slice(0, 2).join(' ')}</p>
                      </div>
                      <div className="text-center">
                        <p className="text-[7px] font-black text-amber-500 uppercase tracking-tighter mb-0.5">Dose</p>
                        <p className="text-[9px] font-black text-amber-600">{formatDuration(item.doseOffDuration || 0).split(' ').slice(0, 2).join(' ')}</p>
                      </div>
                    </div>
                  </div>
                ))
              ) : (
                <div className="py-20 text-center text-gray-400 font-bold uppercase tracking-widest">No Records Found</div>
              )}
            </div>
          </div>
        ) : (
          <div className="p-4">
            <div className="flex items-center justify-between mb-10 px-2 mt-4">
              <h3 className={`text-4xl font-black tracking-tighter ${isDarkMode ? 'text-white' : 'text-slate-800'}`}>
                {currentMonth.toLocaleString("default", { month: "long", year: "numeric" })}
              </h3>
              <div className={`flex items-center gap-1.5 p-1.5 rounded-lg ${isDarkMode ? 'bg-slate-900/50 border border-slate-800/50' : 'bg-gray-100'}`}>
                <button
                  onClick={() => changeMonth(-1)}
                  className={`p-2.5 rounded-xl transition-all cursor-pointer ${isDarkMode ? 'hover:bg-slate-800 text-slate-400 hover:text-white' : 'hover:bg-white text-gray-500 hover:text-blue-600 shadow-sm'}`}
                >
                  <FaChevronLeft size={16} />
                </button>
                <button
                  onClick={() => changeMonth(1)}
                  className={`p-2.5 rounded-xl transition-all cursor-pointer ${isDarkMode ? 'hover:bg-slate-800 text-slate-400 hover:text-white' : 'hover:bg-white text-gray-500 hover:text-blue-600 shadow-sm'}`}
                >
                  <FaChevronRight size={16} />
                </button>
              </div>
            </div>

            <div className={`grid grid-cols-7 text-center py-4 text-[10px] font-black uppercase tracking-[0.3em] border-b ${isDarkMode ? 'bg-slate-950/50 text-slate-500 border-slate-800' : 'bg-gray-50/50 text-gray-400 border-gray-100'}`}>
              {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map(day => <div key={day}>{day}</div>)}
            </div>
            <div className="grid grid-cols-7 gap-3 mt-6">{renderCalendar()}</div>
            <div className={`mt-10 p-6 rounded-3xl border flex gap-6 text-[10px] font-black uppercase tracking-widest justify-center flex-wrap ${isDarkMode ? 'bg-slate-950/30 border-slate-800' : 'bg-gray-50/30 border-gray-100'}`}>
              <div className="flex items-center gap-2 text-emerald-500"><div className="w-2.5 h-2.5 rounded-full bg-emerald-500"></div> Present</div>
              <div className="flex items-center gap-2 text-yellow-500"><div className="w-2.5 h-2.5 rounded-full bg-yellow-500"></div> Late</div>
              <div className="flex items-center gap-2 text-blue-500"><div className="w-2.5 h-2.5 rounded-full bg-blue-500"></div> Leave</div>
              <div className="flex items-center gap-2 text-cyan-500"><div className="w-2.5 h-2.5 rounded-full bg-cyan-500"></div> WFH</div>
              <div className="flex items-center gap-2 text-pink-500"><div className="w-2.5 h-2.5 rounded-full bg-pink-500"></div> Holiday</div>
              <div className="flex items-center gap-2 text-indigo-400"><div className="w-2.5 h-2.5 rounded-full bg-indigo-400"></div> Weekly Off</div>
              <div className="flex items-center gap-2 text-rose-500"><div className="w-2.5 h-2.5 rounded-full bg-rose-500"></div> Absent</div>
            </div>
          </div>
        )}
      </div>

      {/* ================= DETAILS MODAL ================= */}
      {isDetailsModalOpen && selectedDayRecord && (
        <div className="fixed inset-0 bg-black/80 backdrop-blur-md z-[100] flex items-center justify-center p-4 animate-fadeIn">
          <div className={`w-full max-w-lg rounded-[32px] border shadow-2xl overflow-hidden flex flex-col transition-all duration-500 transform ${isDarkMode ? 'bg-slate-900 border-slate-800' : 'bg-white border-gray-100 shadow-blue-900/10'}`}>
            <div className={`p-8 border-b flex-shrink-0 ${isDarkMode ? 'border-slate-800 bg-slate-950/30' : 'border-gray-50 bg-gray-50/30'}`}>
              <div className="flex justify-between items-start">
                <div>
                  <p className="text-blue-500 font-black text-[10px] tracking-[0.4em] uppercase mb-1">Performance Overview</p>
                  <h2 className="text-3xl font-black tracking-tighter">Day <span className="text-blue-600">Summary</span></h2>
                  <p className={`text-xs font-bold mt-1 opacity-60 ${isDarkMode ? 'text-slate-400' : 'text-gray-500'}`}>
                    {new Date(selectedDayRecord.date).toLocaleDateString(undefined, { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })}
                  </p>
                </div>
                <button onClick={() => setIsDetailsModalOpen(false)} className="p-3 rounded-2xl bg-slate-800/10 hover:bg-slate-800/20 transition-all text-slate-500 cursor-pointer">✕</button>
              </div>
            </div>

            <div className="p-8 space-y-6 overflow-y-auto custom-scrollbar flex-1">
              <div className="grid grid-cols-2 gap-4">
                <div className={`p-4 rounded-3xl border ${isDarkMode ? 'bg-slate-950/50 border-slate-800' : 'bg-gray-50 border-gray-100'}`}>
                  <p className="text-[9px] font-black uppercase text-slate-500 tracking-widest mb-1">Check-In</p>
                  <p className={`text-xl font-black ${isDarkMode ? 'text-white' : 'text-slate-900'}`}>{formatTime(selectedDayRecord.firstCheckIn)}</p>
                </div>
                <div className={`p-4 rounded-3xl border ${isDarkMode ? 'bg-slate-950/50 border-slate-800' : 'bg-gray-50 border-gray-100'}`}>
                  <p className="text-[9px] font-black uppercase text-slate-500 tracking-widest mb-1">Check-Out</p>
                  <p className={`text-xl font-black ${isDarkMode ? 'text-white' : 'text-slate-900'}`}>{formatTime(selectedDayRecord.lastCheckOut)}</p>
                </div>
              </div>

              <div className="space-y-4">
                <div className={`p-5 rounded-3xl border flex items-center justify-between ${isDarkMode ? 'bg-emerald-950/20 border-emerald-900/30' : 'bg-emerald-50 border-emerald-100'}`}>
                  <div className="flex items-center gap-4">
                    <div className="w-10 h-10 rounded-2xl bg-emerald-500 flex items-center justify-center text-white shadow-lg shadow-emerald-500/20"><span className="text-lg">⚡</span></div>
                    <div>
                      <p className="text-[9px] font-black uppercase text-emerald-600 tracking-widest">Total Work Hours</p>
                      <p className="text-xl font-black text-emerald-600">{formatDuration(selectedDayRecord.totalWorkingDuration || selectedDayRecord.workDuration)}</p>
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div className={`p-5 rounded-3xl border ${isDarkMode ? 'bg-blue-950/20 border-blue-900/30 text-blue-400' : 'bg-blue-50 border-blue-100 text-blue-600'}`}>
                    <p className="text-[9px] font-black uppercase tracking-widest mb-1">Productive</p>
                    <p className="text-xl font-black">{formatDuration(selectedDayRecord.productiveDuration)}</p>
                  </div>
                  <div className={`p-5 rounded-3xl border ${isDarkMode ? 'bg-amber-950/20 border-amber-900/30 text-amber-500' : 'bg-amber-50 border-amber-100 text-amber-600'}`}>
                    <p className="text-[9px] font-black uppercase tracking-widest mb-1">Dose-Off</p>
                    <p className="text-xl font-black">{formatDuration(selectedDayRecord.doseOffDuration)}</p>
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-3">
                  <div className={`p-4 rounded-2xl border text-center ${isDarkMode ? 'bg-slate-950/30 border-slate-800' : 'bg-slate-50 border-gray-100'}`}>
                    <p className="text-[8px] font-black uppercase text-slate-500 mb-1">Break</p>
                    <p className={`text-sm font-black ${isDarkMode ? 'text-slate-300' : 'text-slate-700'}`}>{formatDuration(selectedDayRecord.breakDuration).split(' ').slice(0, 2).join(' ')}</p>
                  </div>
                  <div className={`p-4 rounded-2xl border text-center ${isDarkMode ? 'bg-slate-950/30 border-slate-800' : 'bg-slate-50 border-gray-100'}`}>
                    <p className="text-[8px] font-black uppercase text-slate-500 mb-1">Approved Idle</p>
                    <p className={`text-sm font-black ${isDarkMode ? 'text-slate-300' : 'text-slate-700'}`}>{formatDuration(selectedDayRecord.approvedIdleDuration).split(' ').slice(0, 2).join(' ')}</p>
                  </div>
                  <div className={`p-4 rounded-2xl border text-center ${isDarkMode ? 'bg-slate-950/30 border-slate-800' : 'bg-slate-50 border-gray-100'}`}>
                    <p className="text-[8px] font-black uppercase text-slate-500 mb-1">Awaiting</p>
                    <p className={`text-sm font-black ${isDarkMode ? 'text-slate-300' : 'text-slate-700'}`}>{formatDuration(selectedDayRecord.awaitingAssignmentDuration || 0).split(' ').slice(0, 2).join(' ')}</p>
                  </div>
                </div>
              </div>

              <div className={`p-6 rounded-[24px] flex items-center justify-between ${isDarkMode ? 'bg-slate-950/50 text-slate-400' : 'bg-gray-50 text-gray-400'}`}>
                <div className="flex flex-col">
                  <span className="text-[9px] font-black uppercase tracking-widest">Shift Required</span>
                  <span className="text-sm font-black text-blue-500">{selectedDayRecord.requiredHours || 8}h Goal</span>
                </div>
                <div className="w-16 h-16 rounded-full border-4 border-blue-500/20 flex items-center justify-center relative">
                  <span className="text-[10px] font-black text-blue-500">{Math.round(((selectedDayRecord.totalWorkingDuration || selectedDayRecord.workDuration) / ((selectedDayRecord.requiredHours || 8) * 3600)) * 100)}%</span>
                </div>
              </div>
            </div>

            <div className={`p-6 border-t flex-shrink-0 ${isDarkMode ? 'border-slate-800 bg-slate-950/50' : 'border-gray-50 bg-gray-50/50'}`}>
              <button onClick={() => setIsDetailsModalOpen(false)} className="w-full py-4 bg-blue-600 hover:bg-blue-700 text-white font-black uppercase text-[10px] tracking-[0.4em] rounded-[20px] transition-all active:scale-95">
                Close Summary
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default Attendance;
