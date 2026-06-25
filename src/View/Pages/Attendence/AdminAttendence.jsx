import React, { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom"; // eslint-disable-line no-unused-vars
import axios from "axios";
import { API_BASE_URL } from "../../../config";
import { useToast } from "../../../context/ToastContext";
import { useConfirm } from "../../../context/ConfirmContext";
import { useAuth } from "../../../context/AuthContext"; // eslint-disable-line no-unused-vars
import {
  FaTrash,
  FaCalendarPlus,
  FaClock,
  FaUserEdit,
  FaChevronLeft,
  FaChevronRight,
  FaCalendarAlt,
} from "react-icons/fa";
import PermissionGate from "../../../component/Auth/PermissionGate";
import { useTheme } from "../../../context/ThemeContext";
import { getActiveOffDays } from "../../../utils/dateHelpers";
import RosterModal from "./RosterModal";
import AttendanceCSVModal from "./AttendanceCSVModal";

const ManualOverrideModal = ({
  isOpen,
  onClose,
  initialData,
  employees,
  onSuccess,
}) => {
  const { isDarkMode } = useTheme();
  const { showToast } = useToast();
  const [formData, setFormData] = useState({
    employeeId: "",
    date: new Date().toLocaleDateString("en-CA"),
    status: "checked-out",
    firstCheckIn: "",
    lastCheckOut: "",
    workingHours: "8",
    productiveHours: "0",
    breakHours: "0",
    clearHours: "0",
    doseOffHours: "0",
    awaitingHours: "0",
    goalHours: "8",
  });
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (initialData) {
      setFormData({
        employeeId: initialData.employeeId || "",
        date: initialData.date
          ? new Date(initialData.date).toLocaleDateString("en-CA")
          : new Date().toLocaleDateString("en-CA"),
        status: initialData.status || "checked-out",
        firstCheckIn: initialData.firstCheckIn
          ? new Date(
              new Date(initialData.firstCheckIn).getTime() -
                new Date().getTimezoneOffset() * 60000,
            )
              .toISOString()
              .slice(0, 16)
          : "",
        lastCheckOut: initialData.lastCheckOut
          ? new Date(
              new Date(initialData.lastCheckOut).getTime() -
                new Date().getTimezoneOffset() * 60000,
            )
              .toISOString()
              .slice(0, 16)
          : "",
        workingHours:
          initialData.workDuration !== undefined &&
          initialData.workDuration !== null
            ? (initialData.workDuration / 3600).toFixed(1)
            : "8",
        productiveHours:
          initialData.productiveDuration !== undefined &&
          initialData.productiveDuration !== null
            ? (initialData.productiveDuration / 3600).toFixed(1)
            : "0",
        breakHours:
          initialData.breakDuration !== undefined &&
          initialData.breakDuration !== null
            ? (initialData.breakDuration / 3600).toFixed(1)
            : "0",
        clearHours:
          initialData.approvedIdleDuration !== undefined &&
          initialData.approvedIdleDuration !== null
            ? (initialData.approvedIdleDuration / 3600).toFixed(1)
            : "0",
        doseOffHours:
          initialData.doseOffDuration !== undefined &&
          initialData.doseOffDuration !== null
            ? (initialData.doseOffDuration / 3600).toFixed(1)
            : "0",
        awaitingHours:
          initialData.awaitingTaskDuration !== undefined &&
          initialData.awaitingTaskDuration !== null
            ? (initialData.awaitingTaskDuration / 3600).toFixed(1)
            : "0",
        goalHours:
          initialData.requiredHours !== undefined &&
          initialData.requiredHours !== null
            ? initialData.requiredHours.toString()
            : "8",
      });
    } else {
      // RESET FORM FOR NEW ENTRY
      setFormData({
        employeeId: "",
        date: new Date().toLocaleDateString("en-CA"),
        status: "checked-out",
        firstCheckIn: "",
        lastCheckOut: "",
        workingHours: "8",
        productiveHours: "0",
        breakHours: "0",
        clearHours: "0",
        doseOffHours: "0",
        awaitingHours: "0",
      });
    }
  }, [initialData]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      const workSecs = Number(formData.workingHours) * 3600;
      const prodSecs = Number(formData.productiveHours) * 3600;
      const breakSecs = Number(formData.breakHours) * 3600;
      const apprIdleSecs = Number(formData.clearHours) * 3600;
      const awaitSecs = Number(formData.awaitingHours) * 3600;
      const targetDoseOffSecs = Number(formData.doseOffHours) * 3600;

      // Dose Off = (Work + Break + Idle) - (Prod + ApprIdle + Await)
      // Idle = Dose Off + Prod + ApprIdle + Await - Work - Break
      const computedIdleSecs = Math.max(
        0,
        targetDoseOffSecs +
          prodSecs +
          apprIdleSecs +
          awaitSecs -
          workSecs -
          breakSecs,
      );

      const payload = {
        ...formData,
        firstCheckIn: formData.firstCheckIn
          ? new Date(formData.firstCheckIn).toISOString()
          : null,
        lastCheckOut: formData.lastCheckOut
          ? new Date(formData.lastCheckOut).toISOString()
          : null,
        workDurationSeconds: workSecs,
        productiveDurationSeconds: prodSecs,
        breakDurationSeconds: breakSecs,
        approvedIdleDurationSeconds: apprIdleSecs,
        awaitingTaskDurationSeconds: awaitSecs,
        doseOffDurationSeconds: targetDoseOffSecs,
        idleDurationSeconds: computedIdleSecs,
        requiredHours: Number(formData.goalHours),
      };
      await axios.post(`${API_BASE_URL}/attendance/manual-override`, payload);
      showToast("Attendance override finalized", "success");
      onSuccess();
      onClose();
    } catch (err) {
      console.error(err);
      showToast("Strategic override failed", "error");
    } finally {
      setLoading(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black/80 backdrop-blur-md z-[100] flex items-center justify-center p-4 animate-fadeIn">
      <div
        className={`w-full max-w-3xl max-h-[95vh] rounded-md border shadow-2xl overflow-hidden flex flex-col transition-all duration-500 transform ${isDarkMode ? "bg-slate-900 border-slate-800" : "bg-white border-gray-100 shadow-blue-900/10"}`}
      >
        <div
          className={`p-4 md:p-5 border-b flex-shrink-0 ${isDarkMode ? "border-slate-800 bg-slate-950/30" : "border-gray-50 bg-gray-50/30"}`}
        >
          <div className="flex justify-between items-center">
            <div>
              <h2 className="text-xl font-semibold tracking-tighter">
                Manual <span className="text-blue-600">Entry</span>
              </h2>
            </div>
            <button
              onClick={onClose}
              className="h-9 w-9 p-1.5 rounded-md bg-slate-800/10 hover:bg-slate-800/20 transition-all text-slate-500 cursor-pointer"
            >
              ✕
            </button>
          </div>
        </div>

        <form
          onSubmit={handleSubmit}
          className="flex flex-col flex-1 overflow-hidden"
        >
          <div className="p-5 md:p-6 space-y-6 overflow-y-auto custom-scrollbar flex-1">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {!initialData?.employeeId && (
                <div>
                  <label className="block text-[10px] font-semibold uppercase text-slate-500 tracking-widest mb-2 ml-2">
                    Employee
                  </label>
                  <select
                    required
                    value={formData.employeeId}
                    onChange={(e) =>
                      setFormData({ ...formData, employeeId: e.target.value })
                    }
                    className={`w-full px-4 py-2.5 rounded-md border font-medium outline-none transition-all ${isDarkMode ? "bg-slate-950 border-slate-800 text-white focus:border-blue-900" : "bg-white border-gray-100 text-slate-900 focus:ring-4 focus:ring-blue-50"}`}
                  >
                    <option value="">Select Employee</option>
                    {employees.map((emp) => (
                      <option key={emp.id} value={emp.id}>
                        {emp.name}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div>
                <label className="block text-[10px] font-semibold uppercase text-slate-500 tracking-widest mb-2 ml-2">
                  Date
                </label>
                <input
                  type="date"
                  required
                  value={formData.date}
                  onChange={(e) =>
                    setFormData({ ...formData, date: e.target.value })
                  }
                  className={`w-full px-4 py-2.5 rounded-md border font-medium outline-none transition-all ${isDarkMode ? "bg-slate-950 border-slate-800 text-white focus:border-blue-900" : "bg-white border-gray-100 text-slate-900 focus:ring-4 focus:ring-blue-50"}`}
                />
              </div>
              <div>
                <label className="block text-[10px] font-semibold uppercase text-slate-500 tracking-widest mb-2 ml-2">
                  Status
                </label>
                <select
                  value={formData.status}
                  onChange={(e) => {
                    const newStatus = e.target.value;
                    setFormData((prev) => ({
                      ...prev,
                      status: newStatus,
                      workingHours: [
                        "absent",
                        "Weekly Off",
                        "Holiday",
                      ].includes(newStatus)
                        ? "0"
                        : prev.workingHours === "0"
                          ? "8"
                          : prev.workingHours,
                      firstCheckIn: [
                        "absent",
                        "Weekly Off",
                        "Holiday",
                      ].includes(newStatus)
                        ? ""
                        : prev.firstCheckIn,
                      lastCheckOut: [
                        "absent",
                        "Weekly Off",
                        "Holiday",
                      ].includes(newStatus)
                        ? ""
                        : prev.lastCheckOut,
                    }));
                  }}
                  className={`w-full px-4 py-2.5 rounded-md border font-medium outline-none transition-all ${isDarkMode ? "bg-slate-950 border-slate-800 text-white focus:border-blue-900" : "bg-white border-gray-100 text-slate-900 focus:ring-4 focus:ring-blue-50"}`}
                >
                  <option value="checked-out">Present</option>
                  <option value="leave">On Leave</option>
                  <option value="absent">Absent</option>
                  <option value="Weekly Off">Weekly Off</option>
                  <option value="Holiday">Holiday</option>
                  <option value="WFH">Work from Home</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div>
                <label className="block text-[10px] font-semibold uppercase text-slate-500 tracking-widest mb-2 ml-2">
                  Check-In Time
                </label>
                <input
                  type="datetime-local"
                  value={formData.firstCheckIn}
                  onChange={(e) => {
                    const val = e.target.value;
                    setFormData((prev) => {
                      const newForm = { ...prev, firstCheckIn: val };
                      if (val && newForm.lastCheckOut) {
                        const start = new Date(val);
                        const end = new Date(newForm.lastCheckOut);
                        if (end > start) {
                          newForm.workingHours = (
                            (end - start) /
                            3600000
                          ).toFixed(2);
                        }
                      }
                      return newForm;
                    });
                  }}
                  className={`w-full px-5 py-3.5 rounded-md border font-medium outline-none transition-all ${isDarkMode ? "bg-slate-950 border-slate-800 text-white focus:border-blue-900" : "bg-white border-gray-100 text-slate-900 focus:ring-4 focus:ring-blue-50"}`}
                />
              </div>
              <div>
                <label className="block text-[10px] font-semibold uppercase text-slate-500 tracking-widest mb-2 ml-2">
                  Checkout TIme
                </label>
                <input
                  type="datetime-local"
                  value={formData.lastCheckOut}
                  onChange={(e) => {
                    const val = e.target.value;
                    setFormData((prev) => {
                      const newForm = { ...prev, lastCheckOut: val };
                      if (val && newForm.firstCheckIn) {
                        const start = new Date(newForm.firstCheckIn);
                        const end = new Date(val);
                        if (end > start) {
                          newForm.workingHours = (
                            (end - start) /
                            3600000
                          ).toFixed(2);
                        }
                      }
                      return newForm;
                    });
                  }}
                  className={`w-full px-5 py-3.5 rounded-md border font-medium outline-none transition-all ${isDarkMode ? "bg-slate-950 border-slate-800 text-white focus:border-blue-900" : "bg-white border-gray-100 text-slate-900 focus:ring-4 focus:ring-blue-50"}`}
                />
              </div>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div>
                <label className="block text-[10px] font-semibold uppercase text-slate-500 tracking-widest mb-2 ml-2">
                  Work Hours
                </label>
                <div className="relative">
                  <FaClock className="absolute left-6 top-4 text-blue-500" />
                  <input
                    type="number"
                    step="0.1"
                    value={formData.workingHours}
                    onChange={(e) =>
                      setFormData({ ...formData, workingHours: e.target.value })
                    }
                    placeholder="e.g. 8.0"
                    className={`w-full pl-14 pr-6 py-3.5 rounded-md border font-medium outline-none transition-all ${isDarkMode ? "bg-slate-950 border-slate-800 text-white focus:border-blue-900" : "bg-white border-gray-100 text-slate-900 focus:ring-4 focus:ring-blue-50"}`}
                  />
                </div>
              </div>
              <div>
                <label className="block text-[10px] font-semibold uppercase text-slate-500 tracking-widest mb-2 ml-2">
                  Productive Hours
                </label>
                <div className="relative">
                  <FaClock className="absolute left-6 top-4 text-emerald-500" />
                  <input
                    type="number"
                    step="0.1"
                    value={formData.productiveHours}
                    onChange={(e) =>
                      setFormData({
                        ...formData,
                        productiveHours: e.target.value,
                      })
                    }
                    placeholder="e.g. 7.5"
                    className={`w-full pl-14 pr-6 py-3.5 rounded-md border font-medium outline-none transition-all ${isDarkMode ? "bg-slate-950 border-slate-800 text-white focus:border-blue-900" : "bg-white border-gray-100 text-slate-900 focus:ring-4 focus:ring-blue-50"}`}
                  />
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div>
                <label className="block text-[10px] font-semibold uppercase text-slate-500 tracking-widest mb-2 ml-2">
                  Break Hours
                </label>
                <div className="relative">
                  <FaClock className="absolute left-6 top-4 text-purple-500" />
                  <input
                    type="number"
                    step="0.1"
                    value={formData.breakHours}
                    onChange={(e) =>
                      setFormData({ ...formData, breakHours: e.target.value })
                    }
                    className={`w-full pl-14 pr-6 py-3.5 rounded-md border font-medium outline-none transition-all ${isDarkMode ? "bg-slate-950 border-slate-800 text-white focus:border-blue-900" : "bg-white border-gray-100 text-slate-900 focus:ring-4 focus:ring-blue-50"}`}
                  />
                </div>
              </div>
              <div>
                <label className="block text-[10px] font-semibold uppercase text-slate-500 tracking-widest mb-2 ml-2">
                  Clear Time (Approved Idle)
                </label>
                <div className="relative">
                  <FaClock className="absolute left-6 top-4 text-teal-500" />
                  <input
                    type="number"
                    step="0.1"
                    value={formData.clearHours}
                    onChange={(e) =>
                      setFormData({ ...formData, clearHours: e.target.value })
                    }
                    className={`w-full pl-14 pr-6 py-3.5 rounded-md border font-medium outline-none transition-all ${isDarkMode ? "bg-slate-950 border-slate-800 text-white focus:border-blue-900" : "bg-white border-gray-100 text-slate-900 focus:ring-4 focus:ring-blue-50"}`}
                  />
                </div>
              </div>
              <div>
                <label className="block text-[10px] font-semibold uppercase text-slate-500 tracking-widest mb-2 ml-2">
                  Dose Off (Unapproved Idle)
                </label>
                <div className="relative">
                  <FaClock className="absolute left-6 top-4 text-amber-500" />
                  <input
                    type="number"
                    step="0.1"
                    value={formData.doseOffHours}
                    onChange={(e) =>
                      setFormData({ ...formData, doseOffHours: e.target.value })
                    }
                    className={`w-full pl-14 pr-6 py-3.5 rounded-md border font-medium outline-none transition-all ${isDarkMode ? "bg-slate-950 border-slate-800 text-white focus:border-blue-900" : "bg-white border-gray-100 text-slate-900 focus:ring-4 focus:ring-blue-50"}`}
                  />
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div>
                <label className="block text-[10px] font-semibold uppercase text-slate-500 tracking-widest mb-2 ml-2">
                  Awaiting Task
                </label>
                <div className="relative">
                  <FaClock className="absolute left-6 top-4 text-orange-500" />
                  <input
                    type="number"
                    step="0.1"
                    value={formData.awaitingHours}
                    onChange={(e) =>
                      setFormData({
                        ...formData,
                        awaitingHours: e.target.value,
                      })
                    }
                    className={`w-full pl-14 pr-6 py-3.5 rounded-md border font-medium outline-none transition-all ${isDarkMode ? "bg-slate-950 border-slate-800 text-white focus:border-blue-900" : "bg-white border-gray-100 text-slate-900 focus:ring-4 focus:ring-blue-50"}`}
                  />
                </div>
              </div>
            </div>
          </div>

          <div
            className={`p-4 md:p-5 border-t flex-shrink-0 ${isDarkMode ? "border-slate-800 bg-slate-950/30" : "border-gray-50 bg-gray-50/30"}`}
          >
            <button
              type="submit"
              disabled={loading}
              className="w-full py-4 bg-blue-600 hover:bg-blue-700 text-white font-semibold uppercase text-[10px] tracking-[0.4em] rounded-md shadow-2xl shadow-blue-900/40 transition-all active:scale-95 disabled:opacity-50"
            >
              {loading ? "Syncing Logic..." : "Apply Changes"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

const AdminAttendance = () => {
  const { isDarkMode } = useTheme();
  const { showToast } = useToast();
  const { confirm } = useConfirm(); // eslint-disable-line no-unused-vars
  const { user } = useAuth(); // Extract user to pass ID to API
  const [attendance, setAttendance] = useState([]);
  const [loading, setLoading] = useState(true);

  // Extract employees from attendance data for the RosterModal
  const uniqueEmployees = Array.from(
    new Map(
      (attendance || []).map((item) => [item.id || item._id, item]),
    ).values(),
  );

  // Settings & Holidays
  const [settings, setSettings] = useState({ weeklyOffs: [0] }); // Default Sunday
  const [holidays, setHolidays] = useState([]);
  const [configModalOpen, setConfigModalOpen] = useState(false);

  // Calendar Modal State
  const [selectedEmployeeForHistory, setSelectedEmployeeForHistory] =
    useState(null);
  const [historyData, setHistoryData] = useState([]);
  const [currentMonth, setCurrentMonth] = useState(new Date());

  const [manualModalOpen, setManualModalOpen] = useState(false);
  const [manualData, setManualData] = useState(null);

  // Roster Modal State
  const [rosterModalOpen, setRosterModalOpen] = useState(false);

  // CSV Import Modal State
  const [csvModalOpen, setCsvModalOpen] = useState(false);

  // Holiday Modal State
  const [holidayModalOpen, setHolidayModalOpen] = useState(false);

  // Idle History Modal State
  const [idleHistoryModalOpen, setIdleHistoryModalOpen] = useState(false);
  const [selectedEmployeeForIdle, setSelectedEmployeeForIdle] = useState(null);
  const [idleHistoryData, setIdleHistoryData] = useState([]);
  const [idleHistoryLoading, setIdleHistoryLoading] = useState(false);
  const [idleCurrentPage, setIdleCurrentPage] = useState(1);
  const IDLE_ITEMS_PER_PAGE = 10;

  const fetchAttendance = async () => {
    try {
      const response = await axios.get(
        `${API_BASE_URL}/attendance/all?userId=${user._id}`,
      );
      setAttendance(Array.isArray(response.data) ? response.data : []);
      setLoading(false);
    } catch (err) {
      console.error("Error fetching attendance:", err);
      showToast("Error fetching attendance data", "error");
      setLoading(false);
    }
  };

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
      showToast("Error fetching settings", "error");
    }
  };

  useEffect(() => {
    fetchAttendance();
    fetchSettings();

    // Socket Listener for Real-time Updates
    const onAttendanceUpdate = () => {
      // console.log("[Admin Attendance] Socket update received:", data);
      fetchAttendance(); // Refresh table data
    };

    import("../../../socket").then(({ socket }) => {
      socket.on("attendance_update", onAttendanceUpdate);
    });

    // --- Live Ticker ---
    // This increments the duration locally so the UI feels real-time
    const ticker = setInterval(() => {
      setAttendance((prev) =>
        (prev || []).map((att) => {
          const status = att.status?.toLowerCase();
          let newAtt = { ...att };

          // 1. Total Span (Working Hours)
          if (newAtt.firstCheckIn && !newAtt.lastCheckOut) {
            newAtt.workDuration = Math.max(
              0,
              (Date.now() - new Date(att.firstCheckIn).getTime()) / 1000,
            );
            newAtt.totalInCompanySeconds = newAtt.workDuration;
          }

          // 2. Incremental updates for current status
          if (!att.lastCheckOut) {
            if (status === "working" || status === "wfh") {
              // Task time handled below
            } else if (status === "break") {
              const currentBreak = newAtt.breakDuration || 0;
              if (currentBreak < (settings?.breakAllowance || 3600)) {
                newAtt.breakDuration = currentBreak + 1;
              }
            } else if (status === "namaz") {
              newAtt.namazDuration = (newAtt.namazDuration || 0) + 1;
              newAtt.productiveDuration = (newAtt.productiveDuration || 0) + 1; // Namaz counts as productive
            } else if (status === "idle") {
              newAtt.runningIdleDuration =
                (newAtt.runningIdleDuration || 0) + 1;
              newAtt.idleDuration = (newAtt.idleDuration || 0) + 1;
              if (att.isAwaitingAssignment) {
                newAtt.awaitingAssignmentDuration =
                  (newAtt.awaitingAssignmentDuration || 0) + 1;
              }
            }
          }

          // 3. Task Productivity
          if (att.isTaskRunning && !att.lastCheckOut) {
            newAtt.productiveDuration = (newAtt.productiveDuration || 0) + 1;
          }

          // 4. Dose Off (Recalculate to match backend formula)
          // Dose Off = Total Span - (Productive + Break + ApprovedIdle + Awaiting)
          if (att.firstCheckIn && !att.lastCheckOut) {
            if (!att.isDoseOffOverridden) {
              const productive = newAtt.productiveDuration || 0;
              const brk = newAtt.breakDuration || 0;
              const approved = newAtt.approvedIdleDuration || 0;
              const awaiting = newAtt.awaitingAssignmentDuration || 0;
              newAtt.doseOffDuration = Math.max(
                0,
                newAtt.workDuration - (productive + brk + approved + awaiting),
              );
            } else if (status === "idle" && !att.isAwaitingAssignment) {
              newAtt.doseOffDuration = (newAtt.doseOffDuration || 0) + 1;
            }
          }

          return newAtt;
        }),
      );
    }, 1000);

    return () => {
      clearInterval(ticker);
      import("../../../socket").then(({ socket }) => {
        socket.off("attendance_update", onAttendanceUpdate);
      });
    };
  }, []);

  // --- Configuration Handlers ---
  const handleSaveSettings = async (data) => {
    try {
      // data can be array of offs, or object with ip/port/offs
      // If array, wrap it. If object, send as is.
      const payload = Array.isArray(data) ? { weeklyOffs: data } : data;
      await axios.put(`${API_BASE_URL}/config`, payload);
      fetchSettings();
      showToast("Settings saved successfully", "success");
    } catch (err) {
      console.error("Error saving settings:", err);
      showToast("Error saving settings", "error");
    }
  };
  const handleAddHoliday = async (name, date, endDate) => {
    try {
      await axios.post(`${API_BASE_URL}/holidays`, { name, date, endDate });
      fetchAttendance(); // Refresh
      showToast("Holiday range added", "success");
    } catch (err) {
      console.error(err);
      showToast("Failed to add holiday range", "error");
    }
  };

  const handleDeleteHoliday = async (id) => {
    try {
      await axios.delete(`${API_BASE_URL}/holidays/${id}`);
      fetchSettings();
      showToast("Holiday deleted successfully", "success");
    } catch (err) {
      console.error("Error deleting holiday:", err);
      showToast("Error deleting holiday", "error");
    }
  };

  const formatDuration = (seconds) => {
    if (!seconds || seconds < 0) return "0h 0m 0s";
    const h = Math.floor(seconds / 3600);
    const m = Math.floor((seconds % 3600) / 60);
    const s = Math.floor(seconds % 60);
    return `${h}h ${m}m ${s}s`;
  };

  const formatTime = (dateStr) => {
    if (!dateStr) return "--:--";
    return new Date(dateStr).toLocaleTimeString([], {
      hour: "2-digit",
      minute: "2-digit",
    });
  };

  // --- Calendar Logic ---
  const handleViewHistory = async (employee) => {
    try {
      const empRes = await axios.get(
        `${API_BASE_URL}/employees/${employee.id}`,
      );
      const fullEmployee = { ...employee, ...empRes.data.employee };

      setSelectedEmployeeForHistory(fullEmployee);

      const res = await axios.get(
        `${API_BASE_URL}/attendance/my/${employee.id}`,
      );
      setHistoryData(res.data);
    } catch (error) {
      console.error("Error fetching history/details:", error);
      showToast("Error fetching employee history", "error");
    }
  };

  const closeHistoryModal = () => {
    setSelectedEmployeeForHistory(null);
    setHistoryData([]);
    setCurrentMonth(new Date()); // Reset to today
  };

  const handleViewIdleHistory = async (employee) => {
    setSelectedEmployeeForIdle(employee);
    setIdleHistoryModalOpen(true);
    setIdleCurrentPage(1);
    setIdleHistoryLoading(true);
    try {
      const res = await axios.get(
        `${API_BASE_URL}/idle/history/${employee.id}`,
      );
      setIdleHistoryData(res.data || []);
    } catch (error) {
      console.error("Error fetching idle history:", error);
      showToast("Error fetching idle requests", "error");
      setIdleHistoryData([]);
    } finally {
      setIdleHistoryLoading(false);
    }
  };

  const closeIdleHistoryModal = () => {
    setIdleHistoryModalOpen(false);
    setSelectedEmployeeForIdle(null);
    setIdleHistoryData([]);
    setIdleCurrentPage(1);
  };

  const changeMonth = (offset) => {
    const newDate = new Date(currentMonth);
    newDate.setMonth(newDate.getMonth() + offset);
    setCurrentMonth(newDate);
  };

  const [isSyncing, setIsSyncing] = useState(false);

  const handleSyncMachine = async (ip, port) => {
    if (!window.electron || !window.electron.syncBiometric) {
      showToast("Sync only works when using the PC Application", "error");
      return;
    }

    setIsSyncing(true);
    try {
      showToast(`Connecting to machine at ${ip}...`, "info");

      const result = await window.electron.syncBiometric(ip, port);

      if (result.success) {
        showToast(
          `Fetched ${result.logs.length} logs. Uploading to server...`,
          "info",
        );

        const uploadRes = await axios.post(
          `${API_BASE_URL}/attendance/sync-machine`,
          {
            logs: result.logs,
          },
        );

        showToast(
          `Sync Complete! ${uploadRes.data.updatedCount} records updated.`,
          "success",
        );
        fetchAttendance();
      } else {
        showToast(`Machine Connection Failed: ${result.error}`, "error");
      }
    } catch (err) {
      console.error(err);
      showToast("Biometric sync failed", "error");
    } finally {
      setIsSyncing(false);
    }
  };

  const renderCalendar = () => {
    const year = currentMonth.getFullYear();
    const month = currentMonth.getMonth();

    const firstDayOfMonth = new Date(year, month, 1);
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const startDay = firstDayOfMonth.getDay(); // 0 is Sunday

    const days = [];
    // Padding for empty slots before first day
    for (let i = 0; i < startDay; i++) {
      days.push(
        <div
          key={`empty-${i}`}
          className={`h-28 border-b border-r ${isDarkMode ? "bg-slate-950/30 border-slate-800" : "bg-gray-50/50 border-gray-100"}`}
        ></div>,
      );
    }

    const today = new Date();
    today.setHours(0, 0, 0, 0);

    // Actual days
    for (let d = 1; d <= daysInMonth; d++) {
      const currentDayDate = new Date(year, month, d);
      const isFuture = currentDayDate > today;
      const isToday = currentDayDate.getTime() === today.getTime();

      // Joining Date Logic:
      // 1. Explicit joiningDate
      // 2. createdAt (Registration Date)
      // 3. Fallback to epoch 0
      let dateSource =
        selectedEmployeeForHistory?.joiningDate ||
        selectedEmployeeForHistory?.createdAt ||
        0;
      const joiningDate = new Date(dateSource);

      // Normalize joining date to start of day
      joiningDate.setHours(0, 0, 0, 0);

      // Find record
      const record = historyData.find((r) => {
        const rDate = new Date(r.date);
        return (
          rDate.getFullYear() === year &&
          rDate.getMonth() === month &&
          rDate.getDate() === d
        );
      });

      const holiday = holidays?.find((h) => {
        const start = new Date(h.date);
        const end = new Date(h.endDate || h.date);
        start.setHours(0, 0, 0, 0);
        end.setHours(23, 59, 59, 999);
        return currentDayDate >= start && currentDayDate <= end;
      });

      // --- Logic Decision Tree (Priority Based) ---
      let statusColor = isDarkMode
        ? "bg-slate-900 border-slate-800 text-slate-500"
        : "bg-white border-gray-100 text-gray-400";
      let statusText = "";

      const rStatus = record?.status?.toLowerCase();
      const dayOfWeek = currentDayDate.getDay();
      const isWeeklyOff = getActiveOffDays(
        selectedEmployeeForHistory,
        currentDayDate,
        settings?.weeklyOffs,
      ).includes(dayOfWeek);

      // 1. Before Joining (Grey)
      if (currentDayDate < joiningDate) {
        statusColor = isDarkMode
          ? "bg-slate-800 border-slate-700 text-slate-500"
          : "bg-gray-100 border-gray-200 text-gray-400";
        statusText = "Before Joining";
      }
      // 2. Explicit High-Priority Statuses
      else if (rStatus === "leave") {
        statusColor = isDarkMode
          ? "bg-blue-500/10 border-blue-500/20 text-blue-400"
          : "bg-blue-50 border-blue-100 text-blue-700";
        statusText = "Leave";
      } else if (rStatus === "wfh") {
        statusColor = isDarkMode
          ? "bg-cyan-500/10 border-cyan-500/20 text-cyan-400"
          : "bg-cyan-50 border-cyan-100 text-cyan-700";
        statusText = "WFH";
      }
      // 3. Holidays
      else if (holiday) {
        statusColor = isDarkMode
          ? "bg-pink-500/10 border-pink-500/20 text-pink-400"
          : "bg-pink-50 border-pink-100 text-pink-700";
        statusText = holiday.name;
      }
      // 4. Weekly Off
      else if (
        isWeeklyOff &&
        !record?.firstCheckIn &&
        record?.workDuration <= 0
      ) {
        statusColor = isDarkMode
          ? "bg-indigo-500/10 border-indigo-500/20 text-indigo-400"
          : "bg-indigo-50 border-indigo-100 text-indigo-700";
        statusText = "Weekly Off";
      }
      // 5. Present / Late (Active or Recorded Work)
      else if (record && (record.workDuration > 0 || record.firstCheckIn)) {
        statusColor = isDarkMode
          ? "bg-emerald-500/10 border-emerald-500/20 text-emerald-400"
          : "bg-emerald-50 border-emerald-100 text-emerald-700";
        statusText = "Present";

        // Check Late
        if (record.firstCheckIn) {
          const checkIn = new Date(record.firstCheckIn);
          const [shiftH, shiftM] = (
            selectedEmployeeForHistory?.shiftStart || "09:30"
          )
            .split(":")
            .map(Number);
          if (
            checkIn.getHours() * 60 + checkIn.getMinutes() >
            shiftH * 60 + shiftM + 15
          ) {
            statusColor = isDarkMode
              ? "bg-amber-500/10 border-amber-500/20 text-amber-500"
              : "bg-amber-50 border-amber-100 text-amber-700";
            statusText = "Late";
          }
        }
      }
      // 6. Explicit Absent
      else if (rStatus === "absent") {
        statusColor = isDarkMode
          ? "bg-rose-500/10 border-rose-500/20 text-rose-500"
          : "bg-rose-50 border-rose-100 text-rose-700";
        statusText = "Absent";
      }
      // 7. Future
      else if (isFuture) {
        statusColor = isDarkMode
          ? "bg-slate-900 border-slate-800 text-slate-700"
          : "bg-white border-gray-100 text-gray-200";
        statusText = "";
      }
      // 8. Default Past Absent
      else {
        statusColor = isDarkMode
          ? "bg-rose-500/10 border-rose-500/20 text-rose-500"
          : "bg-rose-50 border-rose-100 text-rose-700";
        statusText = "Absent";
      }

      // Extract Data for rendering
      let checkInTime = record?.firstCheckIn
        ? formatTime(record.firstCheckIn)
        : "";
      let checkOutTime = record?.lastCheckOut
        ? formatTime(record.lastCheckOut)
        : "";
      let durationStr = "";
      if (record?.workDuration > 0) {
        const h = Math.floor(record.workDuration / 3600);
        const m = Math.floor((record.workDuration % 3600) / 60);
        durationStr = `${h}h ${m}m`;
      }

      days.push(
        <div
          key={d}
          onClick={() => {
            setManualData({
              employeeId:
                selectedEmployeeForHistory.id || selectedEmployeeForHistory._id,
              date: currentDayDate,
              status: record?.status || "checked-out",
              firstCheckIn: record?.firstCheckIn,
              lastCheckOut: record?.lastCheckOut,
              workDuration: record?.workDuration,
              breakDuration: record?.breakDuration,
              productiveDuration: record?.productiveDuration,
              approvedIdleDuration: record?.approvedIdleDuration,
              idleDuration: record?.idleDuration,
              doseOffDuration: record?.doseOffDuration || 0,
              awaitingTaskDuration: record?.awaitingAssignmentDuration,
              requiredHours: record?.requiredHours,
            });
            setManualModalOpen(true);
          }}
          className={`min-h-[90px] p-1.5 border rounded-md flex flex-col justify-between text-[9px] transition-all  cursor-pointer ${statusColor} ${
            isToday
              ? `ring-1 ring-blue-500 ring-offset-1 scale-[1.01] z-10 ${isDarkMode ? "ring-offset-slate-900" : "ring-offset-white"}`
              : ""
          }`}
        >
          <div className="flex justify-between items-start">
            <span
              className={`font-medium text-xs ${
                isToday ? "text-blue-600" : "opacity-60"
              }`}
            >
              {d}
            </span>
            {statusText && (
              <span className="font-medium text-[7px] px-1 py-0 rounded-full bg-white/50 border border-current/10">
                {statusText}
              </span>
            )}
          </div>

          <div className="grid grid-cols-2 gap-x-1.5 gap-y-0.5 w-full border-t border-current/5 pt-1 mt-auto">
            {checkInTime && (
              <div className="flex justify-between items-center gap-1">
                <span className="opacity-40 font-medium uppercase text-[6px] tracking-tight">
                  In
                </span>
                <span
                  className={`font-mono font-medium text-[7px] ${isDarkMode ? "text-slate-300" : "text-gray-700"}`}
                >
                  {checkInTime}
                </span>
              </div>
            )}
            {checkOutTime && (
              <div className="flex justify-between items-center gap-1">
                <span className="opacity-40 font-medium uppercase text-[6px] tracking-tight">
                  Out
                </span>
                <span
                  className={`font-mono font-medium text-[7px] ${isDarkMode ? "text-slate-300" : "text-gray-700"}`}
                >
                  {checkOutTime}
                </span>
              </div>
            )}
            {durationStr && (
              <div className="flex justify-between items-center gap-1">
                <span className="opacity-40 font-medium uppercase text-[6px] tracking-tight">
                  Work
                </span>
                <span className="font-semibold font-mono text-green-600 text-[8px]">
                  {durationStr}
                </span>
              </div>
            )}
            {record?.productiveDuration > 0 && (
              <div className="flex justify-between items-center gap-1">
                <span className="opacity-40 font-medium uppercase text-[6px] tracking-tight">
                  Prod
                </span>
                <span className="font-semibold font-mono text-blue-600 text-[8px]">
                  {formatDuration(record.productiveDuration)
                    .split(" ")
                    .slice(0, 2)
                    .join(" ")}
                </span>
              </div>
            )}
            {record?.breakDuration > 0 && (
              <div className="flex justify-between items-center gap-1">
                <span className="opacity-40 font-medium uppercase text-[6px] tracking-tight text-purple-500">
                  Break
                </span>
                <span className="font-semibold font-mono text-purple-600 text-[8px]">
                  {formatDuration(record.breakDuration)
                    .split(" ")
                    .slice(0, 2)
                    .join(" ")}
                </span>
              </div>
            )}
            {record?.approvedIdleDuration > 0 && (
              <div className="flex justify-between items-center gap-1">
                <span className="opacity-40 font-medium uppercase text-[6px] tracking-tight text-emerald-500">
                  Clear
                </span>
                <span className="font-semibold font-mono text-emerald-600 text-[8px]">
                  {formatDuration(record.approvedIdleDuration)
                    .split(" ")
                    .slice(0, 2)
                    .join(" ")}
                </span>
              </div>
            )}
            {record?.awaitingAssignmentDuration > 0 && (
              <div className="flex justify-between items-center gap-1">
                <span className="opacity-40 font-medium uppercase text-[6px] tracking-tight text-orange-500">
                  Await
                </span>
                <span className="font-semibold font-mono text-orange-600 text-[8px]">
                  {formatDuration(record.awaitingAssignmentDuration)
                    .split(" ")
                    .slice(0, 2)
                    .join(" ")}
                </span>
              </div>
            )}
            {record?.doseOffDuration > 0 && (
              <div className="flex justify-between items-center gap-1">
                <span className="opacity-40 font-medium uppercase text-[6px] tracking-tight text-amber-500">
                  Dose
                </span>
                <span className="font-semibold font-mono text-amber-600 text-[8px]">
                  {formatDuration(record.doseOffDuration)
                    .split(" ")
                    .slice(0, 2)
                    .join(" ")}
                </span>
              </div>
            )}
          </div>
        </div>,
      );
    }

    return days;
  };

  if (loading && attendance.length === 0) {
    return (
      <div className="p-6 flex items-center justify-center min-h-screen">
        <div className="text-xl font-medium text-blue-600 animate-pulse">
          Loading Attendance Data...
        </div>
      </div>
    );
  }

  return (
    <div
      className={`p-4 min-h-screen transition-colors duration-300 ${isDarkMode ? "bg-slate-950 text-slate-200" : "bg-slate-50 text-gray-800"}`}
    >
      {/* ================= HEADING ================= */}
      <div className="mb-8 flex flex-col md:flex-row md:justify-between md:items-end gap-6">
        <div>
          <h1
            className={`text-lg md:text-xl font-semibold tracking-tight ${isDarkMode ? "text-blue-400" : "text-blue-700"}`}
          >
            Attendance{" "}
            <span className={isDarkMode ? "text-slate-100" : "text-slate-900"}>
              Report
            </span>
          </h1>
          <p
            className={`mt-0.5 text-[11px] font-medium uppercase tracking-widest opacity-60 ${isDarkMode ? "text-slate-400" : "text-blue-400"}`}
          >
            Real-time monitoring system
          </p>
        </div>
        <div className="flex flex-wrap gap-3">
          <PermissionGate permissions={["attendance:edit"]}>
            <button
              onClick={() => setHolidayModalOpen(true)}
              className={`flex-1 md:flex-none flex items-center justify-center gap-2 px-4 py-2 h-10 border font-semibold uppercase text-[11px] tracking-[0.08em] rounded-md transition-all shadow-sm active:scale-95 cursor-pointer ${isDarkMode ? "bg-slate-900 border-slate-700 text-rose-400 hover:bg-slate-800" : "bg-white border-rose-100 text-rose-600 hover:bg-rose-50"}`}
            >
              <FaCalendarAlt /> Holiday
            </button>
          </PermissionGate>
          <PermissionGate permissions={["attendance:manual_entry"]}>
            <button
              onClick={() => {
                setManualData(null);
                setManualModalOpen(true);
              }}
              className={`flex-1 md:flex-none flex items-center justify-center gap-2 px-4 py-2 h-10 border font-semibold uppercase text-[11px] tracking-[0.08em] rounded-md transition-all shadow-sm active:scale-95 cursor-pointer ${isDarkMode ? "bg-slate-900 border-slate-700 text-blue-400 hover:bg-slate-800" : "bg-white border-blue-100 text-blue-600 hover:bg-blue-50"}`}
            >
              <FaCalendarPlus /> Manual
            </button>
          </PermissionGate>
          {(user?.role === "admin" ||
            user?.role === "superadmin" ||
            user?.designation?.toLowerCase().includes("admin")) && (
            <>
              <PermissionGate permissions={["attendance:edit"]}>
                <button
                  onClick={() => setRosterModalOpen(true)}
                  className={`flex-1 md:flex-none flex items-center justify-center gap-2 px-4 py-2 h-10 border font-semibold uppercase text-[11px] tracking-[0.08em] rounded-md transition-all shadow-sm active:scale-95 cursor-pointer ${isDarkMode ? "bg-slate-900 border-slate-700 text-purple-400 hover:bg-slate-800" : "bg-white border-purple-100 text-purple-600 hover:bg-purple-50"}`}
                >
                  Roster
                </button>
              </PermissionGate>
              <button
                onClick={() => setCsvModalOpen(true)}
                className={`flex-1 md:flex-none flex items-center justify-center gap-2 px-4 py-2 h-10 border font-semibold uppercase text-[11px] tracking-[0.08em] rounded-md transition-all shadow-sm active:scale-95 cursor-pointer ${isDarkMode ? "bg-slate-900 border-slate-700 text-indigo-400 hover:bg-slate-800" : "bg-white border-indigo-100 text-indigo-600 hover:bg-indigo-50"}`}
              >
                Import CSV
              </button>
            </>
          )}
          <PermissionGate permissions={["attendance:edit"]}>
            <button
              onClick={() => setConfigModalOpen(true)}
              className={`flex-none h-10 w-10 px-2.5 py-2 border font-medium rounded-md transition-all shadow-sm active:scale-95 cursor-pointer ${isDarkMode ? "bg-slate-900 border-slate-700 text-slate-300 hover:bg-slate-800" : "bg-white border-gray-200 text-gray-700 hover:bg-gray-50"}`}
            >
              ⚙️
            </button>
          </PermissionGate>
        </div>
      </div>

      {/* ================= TABLE ================= */}
      <div
        className={`rounded-md shadow-xl overflow-hidden border transition-all duration-500 ${isDarkMode ? "bg-slate-900 border-slate-800 shadow-blue-950/20" : "bg-white border-gray-100 shadow-blue-900/5"}`}
      >
        {/* Desktop Table View */}
        <div className="hidden md:block overflow-x-auto">
          <table className="w-full text-[10.5px]">
            <thead
              className={`${isDarkMode ? "bg-slate-950" : "bg-gray-50"} border-b ${isDarkMode ? "border-slate-800" : "border-gray-100"} text-gray-400 uppercase text-[8.5px] tracking-widest font-semibold`}
            >
              <tr>
                <th className="px-1 py-4 text-center">#</th>
                <th className="px-1 py-4 text-left">Name</th>
                <th className="px-1 py-4 text-center">Status</th>
                <th className="px-1 py-4 text-center">Check-In</th>
                <th className="px-1 py-4 text-center">Working Hours</th>
                <th className="px-1 py-4 text-center">Productive Time</th>
                <th className="px-1 py-4 text-center">Break</th>
                <th className="px-1 py-4 text-center">Clear Time</th>
                <th className="px-1 py-4 text-center">Awaiting Task</th>
                <th className="px-1 py-4 text-center">Dose Off</th>
                <th className="px-1 py-4 text-center">Check-Out</th>
                <th className="px-1 py-4 text-center">History</th>
              </tr>
            </thead>
            <tbody
              className={`divide-y ${isDarkMode ? "divide-slate-800/50" : "divide-gray-50"}`}
            >
              {attendance.map((att, index) => (
                <tr
                  key={att.id}
                  className={`transition-colors border-b ${isDarkMode ? "border-slate-800/50 hover:bg-slate-800/40" : "border-gray-50 hover:bg-blue-50/30"}`}
                >
                  <td className="px-1 py-5 text-center font-medium text-slate-500">
                    {index + 1}
                  </td>
                  <td
                    className={`px-1 py-5 font-medium ${isDarkMode ? "text-white" : "text-gray-800"}`}
                  >
                    {att.name}
                  </td>
                  <td className="px-1 py-4 text-center">
                    <span
                      className={`px-3 py-1 rounded-full text-[7px] font-semibold uppercase tracking-tight border ${
                        att.attendance === "WFH" ||
                        att.status === "WFH" ||
                        att.status === "wfh"
                          ? isDarkMode
                            ? "bg-cyan-900/20 text-cyan-400 border-cyan-800"
                            : "bg-cyan-50 text-cyan-700 border-cyan-100"
                          : att.attendance === "Leave" ||
                              att.status === "leave" ||
                              att.status === "Leave"
                            ? isDarkMode
                              ? "bg-blue-900/20 text-blue-400 border-blue-800"
                              : "bg-blue-50 text-blue-700 border-blue-100"
                            : att.attendance === "Holiday" ||
                                att.status === "Holiday"
                              ? isDarkMode
                                ? "bg-pink-900/20 text-pink-400 border-pink-800"
                                : "bg-pink-50 text-pink-700 border-pink-100"
                              : att.attendance === "Weekly Off" ||
                                  att.status === "Weekly Off"
                                ? isDarkMode
                                  ? "bg-indigo-900/20 text-indigo-400 border-indigo-800"
                                  : "bg-indigo-50 text-indigo-700 border-indigo-100"
                                : att.attendance === "Absent" ||
                                    att.status === "absent" ||
                                    att.status === "Absent"
                                  ? isDarkMode
                                    ? "bg-rose-900/20 text-rose-400 border-rose-800"
                                    : "bg-rose-50 text-rose-700 border-rose-100"
                                  : att.status === "working" ||
                                      att.status === "Working"
                                    ? isDarkMode
                                      ? "bg-emerald-900/20 text-emerald-400 border-emerald-800"
                                      : "bg-green-100 text-green-700 border-green-200"
                                    : att.status === "break" ||
                                        att.status === "Break"
                                      ? isDarkMode
                                        ? "bg-amber-900/20 text-yellow-500 border-amber-800"
                                        : "bg-yellow-50 text-yellow-700 border-yellow-200"
                                      : att.status === "checked-out" ||
                                          att.status === "Checked-out"
                                        ? isDarkMode
                                          ? "bg-slate-800 text-slate-400 border-slate-700"
                                          : "bg-gray-100 text-gray-600 border-gray-200"
                                        : isDarkMode
                                          ? "bg-rose-900/20 text-rose-500 border-rose-800"
                                          : "bg-rose-50 text-rose-700 border-rose-100"
                      }`}
                    >
                      {att.status === "none"
                        ? "Not Started"
                        : att.attendance || att.status}
                    </span>
                  </td>
                  <td className="px-1 py-4 text-center font-medium text-gray-500">
                    {formatTime(att.firstCheckIn)}
                  </td>
                  <td className="px-1 py-4 text-center">
                    {(() => {
                      const seconds = att.workDuration || 0;
                      const h = Math.floor(seconds / 3600);
                      const m = Math.floor((seconds % 3600) / 60);
                      const s = Math.floor(seconds % 60);
                      const requiredHours = (att.requiredHours || 8) * 3600;
                      const isShort = seconds < requiredHours;
                      return (
                        <span
                          className={`font-mono font-medium ${isShort ? "text-rose-500" : "text-emerald-500"}`}
                        >
                          {`${h}h ${m}m ${s}s`}
                        </span>
                      );
                    })()}
                  </td>
                  <td className="px-1 py-4 text-center">
                    <div className="flex items-center justify-center gap-2">
                      <span className="font-mono font-medium text-blue-500">
                        {formatDuration(att.productiveDuration)}
                      </span>
                      {att.isTaskRunning && (
                        <span className="w-1.5 h-1.5 rounded-full bg-blue-500 animate-pulse shadow-[0_0_8px_rgba(59,130,246,0.6)]"></span>
                      )}
                    </div>
                  </td>
                  <td className="px-1 py-4 text-center font-mono text-purple-500">
                    {formatDuration(att.breakDuration)}
                  </td>
                  <td className="px-1 py-4 text-center">
                    <span
                      className="font-mono font-medium text-emerald-500"
                      title="Approved/Justified Idle"
                    >
                      {formatDuration(att.approvedIdleDuration || 0)}
                    </span>
                  </td>
                  <td className="px-1 py-4 text-center">
                    <span
                      className="font-mono font-medium text-orange-500"
                      title="Awaiting Task"
                    >
                      {formatDuration(att.awaitingAssignmentDuration || 0)}
                    </span>
                  </td>
                  <td className="px-1 py-4 text-center">
                    <span
                      className="font-mono font-medium text-amber-500"
                      title="Unproductive Time (No Task + Unapproved Idle)"
                    >
                      {formatDuration(att.doseOffDuration || 0)}
                    </span>
                  </td>
                  <td className="px-1 py-4 text-center font-medium text-gray-500">
                    {formatTime(att.lastCheckOut)}
                  </td>
                  <td className="px-1 py-4 text-center">
                    <div className="flex items-center justify-center gap-2 flex-wrap">
                      <button
                        onClick={() => handleViewIdleHistory(att)}
                        className={`px-2 py-1 rounded-md font-semibold text-[9px] uppercase tracking-wider transition-colors cursor-pointer ${isDarkMode ? "bg-amber-600/10 text-amber-400 hover:bg-amber-600/20" : "bg-amber-50 text-amber-600 hover:bg-amber-100"}`}
                        title="View Idle Requests"
                      >
                        Idle
                      </button>
                      <button
                        onClick={() => handleViewHistory(att)}
                        className={`px-2 py-1 rounded-md font-semibold text-[9px] uppercase tracking-wider transition-colors cursor-pointer ${isDarkMode ? "bg-blue-600/10 text-blue-400 hover:bg-blue-600/20" : "bg-blue-50 text-blue-600 hover:bg-blue-100"}`}
                      >
                        History
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Mobile Card View */}
        <div className="md:hidden p-4 space-y-4">
          {attendance.map((att) => (
            <div
              key={att.id}
              className={`rounded-md p-5 border transition-all duration-300 ${isDarkMode ? "bg-slate-950/40 border-slate-800 shadow-blue-950/10" : "bg-white border-gray-100 shadow-sm"}`}
            >
              <div className="flex justify-between items-start mb-4">
                <div>
                  <h4
                    className={`font-medium text-xs tracking-tight ${isDarkMode ? "text-white" : "text-gray-800"}`}
                  >
                    {att.name}
                  </h4>
                  <span
                    className={`inline-block mt-1 px-2.5 py-0.5 rounded-full text-[7px] font-semibold uppercase border tracking-tight ${
                      att.attendance === "Holiday" || att.status === "Holiday"
                        ? isDarkMode
                          ? "bg-pink-900/20 text-pink-400 border-pink-800"
                          : "bg-pink-50 text-pink-700 border-pink-100"
                        : att.attendance === "Weekly Off" ||
                            att.status === "Weekly Off"
                          ? isDarkMode
                            ? "bg-indigo-900/20 text-indigo-400 border-indigo-800"
                            : "bg-indigo-50 text-indigo-700 border-indigo-100"
                          : att.attendance === "WFH" ||
                              att.status === "WFH" ||
                              att.status === "wfh"
                            ? isDarkMode
                              ? "bg-cyan-900/20 text-cyan-400 border-cyan-800"
                              : "bg-cyan-50 text-cyan-700 border-cyan-100"
                            : att.attendance === "Leave" ||
                                att.status === "leave" ||
                                att.status === "Leave"
                              ? isDarkMode
                                ? "bg-blue-900/20 text-blue-400 border-blue-800"
                                : "bg-blue-50 text-blue-700 border-blue-100"
                              : att.attendance === "Absent" ||
                                  att.status === "absent" ||
                                  att.status === "Absent"
                                ? isDarkMode
                                  ? "bg-rose-900/20 text-rose-400 border-rose-800"
                                  : "bg-rose-50 text-rose-700 border-rose-100"
                                : att.status === "working" ||
                                    att.status === "Working"
                                  ? isDarkMode
                                    ? "bg-emerald-900/20 text-emerald-400 border-emerald-800"
                                    : "bg-green-100 text-green-700 border-green-200"
                                  : att.status === "break" ||
                                      att.status === "Break"
                                    ? isDarkMode
                                      ? "bg-amber-900/20 text-yellow-500 border-amber-800"
                                      : "bg-yellow-50 text-yellow-700 border-yellow-200"
                                    : att.status === "checked-out" ||
                                        att.status === "Checked-out"
                                      ? isDarkMode
                                        ? "bg-slate-800 text-slate-400 border-slate-700"
                                        : "bg-gray-100 text-gray-600 border-gray-200"
                                      : isDarkMode
                                        ? "bg-rose-900/20 text-rose-500 border-rose-800"
                                        : "bg-rose-50 text-rose-700 border-rose-100"
                    }`}
                  >
                    {att.status === "none"
                      ? "Not Started"
                      : att.attendance || att.status}
                  </span>
                </div>
                <div className="text-right">
                  <p className="text-[8px] font-semibold text-slate-500 uppercase tracking-widest mb-0.5">
                    Work Duration
                  </p>
                  <p
                    className={`text-sm font-mono font-semibold ${att.workDuration < (att.requiredHours || 8) * 3600 ? "text-rose-500" : "text-emerald-500"}`}
                  >
                    {formatDuration(att.workDuration)}
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4 mb-4 pt-4 border-t border-dashed border-gray-100 dark:border-slate-800">
                <div>
                  <p className="text-[7px] font-semibold text-slate-500 uppercase tracking-widest">
                    Login / Logout
                  </p>
                  <p
                    className={`text-[10px] font-medium ${isDarkMode ? "text-slate-400" : "text-gray-600"}`}
                  >
                    {formatTime(att.firstCheckIn)} -{" "}
                    {formatTime(att.lastCheckOut)}
                  </p>
                </div>
                <div className="text-right">
                  <p className="text-[7px] font-semibold text-blue-500 uppercase tracking-widest">
                    Productive
                  </p>
                  <div className="flex items-center justify-end gap-1">
                    <p className="text-[10px] font-semibold text-blue-500">
                      {formatDuration(att.productiveDuration)}
                    </p>
                    {att.isTaskRunning && (
                      <span className="w-1.5 h-1.5 rounded-full bg-blue-500 animate-pulse"></span>
                    )}
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-4 gap-2 mb-4">
                <div className="text-center p-2 rounded-md bg-gray-50/50 dark:bg-slate-900/50">
                  <p className="text-[6px] font-semibold text-purple-500 uppercase mb-0.5">
                    Break
                  </p>
                  <p className="text-[9px] font-semibold text-purple-600">
                    {formatDuration(att.breakDuration)
                      .split(" ")
                      .slice(0, 2)
                      .join(" ")}
                  </p>
                </div>
                <div className="text-center p-2 rounded-md bg-gray-50/50 dark:bg-slate-900/50">
                  <p className="text-[6px] font-semibold text-emerald-500 uppercase mb-0.5">
                    Clear
                  </p>
                  <p className="text-[9px] font-semibold text-emerald-600">
                    {formatDuration(att.approvedIdleDuration)
                      .split(" ")
                      .slice(0, 2)
                      .join(" ")}
                  </p>
                </div>
                <div className="text-center p-2 rounded-md bg-gray-50/50 dark:bg-slate-900/50">
                  <p className="text-[6px] font-semibold text-orange-500 uppercase mb-0.5">
                    Await
                  </p>
                  <p className="text-[9px] font-semibold text-orange-600">
                    {formatDuration(att.awaitingAssignmentDuration)
                      .split(" ")
                      .slice(0, 2)
                      .join(" ")}
                  </p>
                </div>
                <div className="text-center p-2 rounded-md bg-gray-50/50 dark:bg-slate-900/50">
                  <p className="text-[6px] font-semibold text-amber-500 uppercase mb-0.5">
                    Dose
                  </p>
                  <p className="text-[9px] font-semibold text-amber-600">
                    {formatDuration(att.doseOffDuration)
                      .split(" ")
                      .slice(0, 2)
                      .join(" ")}
                  </p>
                </div>
              </div>

              <div className="flex gap-2">
                <button
                  onClick={() => handleViewIdleHistory(att)}
                  className={`flex-1 py-2.5 rounded-md font-semibold text-[9px] uppercase tracking-widest transition-all ${isDarkMode ? "bg-amber-600/10 text-amber-400 border border-amber-900/30" : "bg-amber-50 text-amber-600 border border-amber-100"}`}
                >
                  Idle Req.
                </button>
                <button
                  onClick={() => handleViewHistory(att)}
                  className={`flex-1 py-2.5 rounded-md font-semibold text-[9px] uppercase tracking-widest transition-all ${isDarkMode ? "bg-blue-600/10 text-blue-400 border border-blue-900/30" : "bg-blue-50 text-blue-600 border border-blue-100"}`}
                >
                  History
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* ================= IDLE HISTORY MODAL ================= */}
      {idleHistoryModalOpen && selectedEmployeeForIdle && (
        <div className="fixed inset-0 bg-black/70 backdrop-blur-sm z-50 flex items-center justify-center p-4 animate-fadeIn">
          <div
            className={`w-full max-w-3xl rounded-md shadow-2xl overflow-hidden flex flex-col max-h-[75vh] border animate-zoomIn transition-colors duration-300 ${isDarkMode ? "bg-slate-900 border-slate-800" : "bg-white border-gray-100"}`}
          >
            {/* Header */}
             <div
              className={`p-5 flex justify-between items-start flex-shrink-0 border-b ${isDarkMode ? "bg-blue-900/40 border-blue-900/30" : "bg-blue-700"}`}
            >
              <div className="flex-1">
                <div className="flex items-center gap-2 mb-1.5">
                  <span className="text-xl">⏸️</span>
                  <h2 className="text-lg font-semibold text-white tracking-tight">
                    Idle Request History
                  </h2>
                </div>
                <div className="flex items-center gap-3 flex-wrap">
                  <p className="text-white/90 text-xs font-semibold">
                    {selectedEmployeeForIdle.name}
                  </p>
                  {(() => {
                    const total = idleHistoryData.length;
                    const approved = idleHistoryData.filter(
                      (r) => r.approvalStatus === "approved",
                    ).length;
                    const rejected = idleHistoryData.filter(
                      (r) => r.approvalStatus === "rejected",
                    ).length;
                    const pending = idleHistoryData.filter(
                      (r) => r.approvalStatus === "pending",
                    ).length;
                    return (
                        <>
                          <span className="text-[9px] font-semibold bg-white/20 text-white px-1.5 py-0.5 rounded-full">
                            {total} Total
                          </span>
                          {approved > 0 && (
                            <span className="text-[9px] font-semibold bg-emerald-500/30 text-white px-1.5 py-0.5 rounded-full">
                              ✓ {approved} Approved
                            </span>
                          )}
                          {rejected > 0 && (
                            <span className="text-[9px] font-semibold bg-rose-500/30 text-white px-1.5 py-0.5 rounded-full">
                              ✗ {rejected} Rejected
                            </span>
                          )}
                          {pending > 0 && (
                            <span className="text-[9px] font-semibold bg-slate-500/30 text-white px-1.5 py-0.5 rounded-full">
                              ⏳ {pending} Pending
                            </span>
                          )}
                        </>
                    );
                  })()}
                </div>
              </div>
              <button
                onClick={closeIdleHistoryModal}
                className="text-white/80 hover:text-white text-2xl font-medium leading-none cursor-pointer transition-all hover:scale-110 ml-3"
              >
                ×
              </button>
            </div>

            {/* Content */}
            <div className="overflow-y-auto flex-1 p-4">
              {idleHistoryLoading ? (
                <div className="flex flex-col items-center justify-center py-12 gap-3">
                  <div className="w-8 h-8 border-4 border-blue-500 border-t-transparent rounded-full animate-spin" />
                  <p
                    className={`text-xs font-medium ${isDarkMode ? "text-slate-400" : "text-gray-400"}`}
                  >
                    Loading idle sessions...
                  </p>
                </div>
              ) : idleHistoryData.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-12 gap-2">
                  <span className="text-4xl opacity-30">🕒</span>
                  <p
                    className={`text-xs font-medium ${isDarkMode ? "text-slate-400" : "text-gray-400"}`}
                  >
                    No idle requests found for this employee.
                  </p>
                </div>
              ) : (() => {
                const totalPages = Math.ceil(idleHistoryData.length / IDLE_ITEMS_PER_PAGE);
                const startIdx = (idleCurrentPage - 1) * IDLE_ITEMS_PER_PAGE;
                const paginatedData = idleHistoryData.slice(startIdx, startIdx + IDLE_ITEMS_PER_PAGE);
                return (
                  <>
                    <div className="space-y-2">
                      {paginatedData.map((session, idx) => {
                    const isApproved = session.approvalStatus === "approved";
                    const isRejected = session.approvalStatus === "rejected";
                    const isPending = session.approvalStatus === "pending"; // eslint-disable-line no-unused-vars

                    const durationMins = Math.floor(
                      (session.duration || 0) / 60,
                    ); // eslint-disable-line no-unused-vars
                    const durationSecs = (session.duration || 0) % 60; // eslint-disable-line no-unused-vars
                    const durationStr = session.duration
                      ? `${Math.floor(session.duration / 3600)}h ${Math.floor((session.duration % 3600) / 60)}m ${session.duration % 60}s`
                      : session.status === "running"
                        ? "Running…"
                        : "—";

                    return (
                      <div
                        key={session._id}
                        className={`rounded-md border p-3 transition-all ${
                          isApproved
                            ? isDarkMode
                              ? "bg-emerald-900/10 border-emerald-800/50"
                              : "bg-emerald-50 border-emerald-200"
                            : isRejected
                              ? isDarkMode
                                ? "bg-rose-900/10 border-rose-800/50"
                                : "bg-rose-50 border-rose-200"
                              : isDarkMode
                                ? "bg-slate-800/50 border-slate-700"
                                : "bg-gray-50 border-gray-200"
                        }`}
                      >
                        <div className="flex items-start justify-between gap-3">
                          {/* Left: index + timestamp */}
                          <div className="flex items-start gap-2.5">
                            <div
                              className={`w-6 h-6 rounded-full flex items-center justify-center text-[9px] font-semibold flex-shrink-0 ${isDarkMode ? "bg-slate-700 text-slate-300" : "bg-gray-200 text-gray-600"}`}
                            >
                               {idleHistoryData.length - (startIdx + idx)}
                            </div>
                            <div>
                              <p
                                className={`text-[9px] font-semibold uppercase tracking-widest mb-0.5 ${isDarkMode ? "text-slate-400" : "text-gray-400"}`}
                              >
                                {new Date(session.startTime).toLocaleDateString(
                                  undefined,
                                  {
                                    weekday: "short",
                                    day: "numeric",
                                    month: "short",
                                    year: "numeric",
                                  },
                                )}
                              </p>
                              <div className="flex items-center gap-2 flex-wrap">
                                <span
                                  className={`text-[11px] font-medium ${isDarkMode ? "text-slate-300" : "text-gray-700"}`}
                                >
                                  {new Date(
                                    session.startTime,
                                  ).toLocaleTimeString([], {
                                    hour: "2-digit",
                                    minute: "2-digit",
                                  })}
                                  {session.endTime && (
                                    <>
                                      {" "}
                                      →{" "}
                                      {new Date(
                                        session.endTime,
                                      ).toLocaleTimeString([], {
                                        hour: "2-digit",
                                        minute: "2-digit",
                                      })}
                                    </>
                                  )}
                                </span>
                                <span
                                  className={`text-[11px] font-semibold font-mono ${isDarkMode ? "text-amber-400" : "text-amber-600"}`}
                                >
                                  ⏱ {durationStr}
                                </span>
                              </div>
                            </div>
                          </div>

                          {/* Right: status badge */}
                          <span
                            className={`px-2 py-0.5 rounded-full text-[9px] font-semibold uppercase tracking-wider flex-shrink-0 ${
                              session.isAwaitingAssignment
                                ? isDarkMode
                                  ? "bg-orange-900/40 text-orange-400"
                                  : "bg-orange-100 text-orange-700"
                                : isApproved
                                  ? isDarkMode
                                    ? "bg-emerald-800/40 text-emerald-400"
                                    : "bg-emerald-100 text-emerald-700"
                                  : isRejected
                                    ? isDarkMode
                                      ? "bg-rose-800/40 text-rose-400"
                                      : "bg-rose-100 text-rose-700"
                                    : isDarkMode
                                      ? "bg-slate-700 text-slate-300"
                                      : "bg-gray-200 text-gray-600"
                            }`}
                          >
                            {session.isAwaitingAssignment
                              ? "✓ Validated"
                              : isApproved
                                ? "✓ Approved"
                                : isRejected
                                  ? "✗ Rejected"
                                  : "⏳ Pending"}
                          </span>
                        </div>

                        {/* Type indicator */}
                        {session.isAwaitingAssignment && (
                          <div className={`mt-2 pl-10`}>
                            <span
                              className={`px-1.5 py-0.5 rounded-md text-[8px] font-semibold uppercase tracking-widest ${isDarkMode ? "text-orange-400 bg-orange-900/20" : "text-orange-600 bg-orange-50"}`}
                            >
                              Awaiting Task
                            </span>
                          </div>
                        )}

                        {/* Reason */}
                        {session.reason && (
                          <div className={`mt-2 pl-10`}>
                            <p
                              className={`text-[9px] font-semibold uppercase tracking-widest mb-0.5 ${isDarkMode ? "text-slate-500" : "text-gray-400"}`}
                            >
                              Employee's Reason
                            </p>
                            <p
                              className={`text-xs font-medium italic ${isDarkMode ? "text-slate-300" : "text-gray-700"}`}
                            >
                              "{session.reason}"
                            </p>
                          </div>
                        )}

                        {/* Admin rejection note */}
                        {isRejected && session.reviewNote && (
                          <div
                            className={`mt-2 pl-10 p-2.5 rounded-md border-l-4 ${isDarkMode ? "bg-rose-900/10 border-rose-600" : "bg-rose-50 border-rose-400"}`}
                          >
                            <p
                              className={`text-[9px] font-semibold uppercase tracking-widest mb-0.5 flex items-center gap-1 ${isDarkMode ? "text-rose-400" : "text-rose-600"}`}
                            >
                              ✗ Rejection Reason
                              {session.reviewedBy && (
                                <span className="normal-case font-medium ml-1 opacity-70">
                                  (by {session.reviewedBy})
                                </span>
                              )}
                            </p>
                            <p
                              className={`text-xs font-medium ${isDarkMode ? "text-rose-300" : "text-rose-700"}`}
                            >
                              {session.reviewNote}
                            </p>
                          </div>
                        )}

                        {/* Approval note */}
                        {isApproved && session.reviewNote && (
                          <div
                            className={`mt-2 pl-10 p-2.5 rounded-md border-l-4 ${isDarkMode ? "bg-emerald-900/10 border-emerald-600" : "bg-emerald-50 border-emerald-400"}`}
                          >
                            <p
                              className={`text-[9px] font-semibold uppercase tracking-widest mb-0.5 flex items-center gap-1 ${isDarkMode ? "text-emerald-400" : "text-emerald-600"}`}
                            >
                              ✓ Admin Note
                              {session.reviewedBy && (
                                <span className="normal-case font-medium ml-1 opacity-70">
                                  (by {session.reviewedBy})
                                </span>
                              )}
                            </p>
                            <p
                              className={`text-xs font-medium ${isDarkMode ? "text-emerald-300" : "text-emerald-700"}`}
                            >
                              {session.reviewNote}
                            </p>
                          </div>
                        )}
                      </div>
                    );
                  })}
                    </div>
                    <div className="flex items-center justify-between pt-2">
                      <button
                        onClick={() => setIdleCurrentPage((p) => Math.max(1, p - 1))}
                        disabled={idleCurrentPage === 1}
                        className={`px-3 py-1.5 rounded-md text-[10px] font-semibold uppercase tracking-wider transition-all cursor-pointer ${idleCurrentPage === 1 ? "opacity-40 cursor-not-allowed" : isDarkMode ? "bg-slate-800 text-slate-300 hover:bg-slate-700" : "bg-gray-100 text-gray-700 hover:bg-gray-200"}`}
                      >
                        Previous
                      </button>
                      <span className={`text-[10px] font-medium ${isDarkMode ? "text-slate-400" : "text-gray-500"}`}>
                        Page {idleCurrentPage} of {totalPages}
                      </span>
                      <button
                        onClick={() => setIdleCurrentPage((p) => Math.min(totalPages, p + 1))}
                        disabled={idleCurrentPage === totalPages}
                        className={`px-3 py-1.5 rounded-md text-[10px] font-semibold uppercase tracking-wider transition-all cursor-pointer ${idleCurrentPage === totalPages ? "opacity-40 cursor-not-allowed" : isDarkMode ? "bg-slate-800 text-slate-300 hover:bg-slate-700" : "bg-gray-100 text-gray-700 hover:bg-gray-200"}`}
                      >
                        Next
                      </button>
                    </div>
                  </>
                );
              })()}
            </div>
          </div>
        </div>
      )}
      {selectedEmployeeForHistory && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4 animate-fadeIn">
          <div
            className={`w-full max-w-6xl rounded-md shadow-2xl overflow-hidden flex flex-col max-h-[95vh] border animate-zoomIn transition-colors duration-300 ${
              isDarkMode
                ? "bg-slate-900 border-slate-800"
                : "bg-white border-gray-100"
            }`}
          >
            {/* Header */}
            <div
              className={`p-2 flex justify-between items-center ${isDarkMode ? "bg-blue-900/40 text-white border-b border-blue-900/30" : "bg-blue-600 text-white"}`}
            >
              <div>
                <h2 className="text-base font-medium">
                  {selectedEmployeeForHistory.name}
                </h2>
                <p className="opacity-80 text-xs">Attendance History</p>
              </div>
              <button
                onClick={closeHistoryModal}
                className="bg-white/10 hover:bg-white/20 p-1.5 rounded-full transition-colors cursor-pointer"
              >
                ✕
              </button>
            </div>

            {/* Header with Month, Legend, and Arrows */}
            <div className="flex items-center justify-between gap-2 p-1.5 border-b">
              <h3
                className={`text-sm font-medium whitespace-nowrap ${isDarkMode ? "text-white" : "text-gray-800"}`}
              >
                {currentMonth.toLocaleDateString("en-US", {
                  month: "long",
                  year: "numeric",
                })}
              </h3>

              <div className="flex gap-2 text-[9px] font-normal flex-wrap">
                <div className="flex items-center gap-1 text-emerald-500">
                  <div className="w-1.5 h-1.5 rounded-full bg-emerald-500"></div>{" "}
                  Present
                </div>
                <div className="flex items-center gap-1 text-yellow-500">
                  <div className="w-1.5 h-1.5 rounded-full bg-yellow-500"></div>{" "}
                  Late
                </div>
                <div className="flex items-center gap-1 text-blue-500">
                  <div className="w-1.5 h-1.5 rounded-full bg-blue-500"></div>{" "}
                  Leave
                </div>
                <div className="flex items-center gap-1 text-cyan-500">
                  <div className="w-1.5 h-1.5 rounded-full bg-cyan-500"></div>{" "}
                  WFH
                </div>
                <div className="flex items-center gap-1 text-pink-500">
                  <div className="w-1.5 h-1.5 rounded-full bg-pink-500"></div>{" "}
                  Holiday
                </div>
                <div className="flex items-center gap-1 text-indigo-400">
                  <div className="w-1.5 h-1.5 rounded-full bg-indigo-400"></div>{" "}
                  Weekly Off
                </div>
                <div className="flex items-center gap-1 text-rose-500">
                  <div className="w-1.5 h-1.5 rounded-full bg-rose-500"></div>{" "}
                  Absent
                </div>
              </div>

              <div
                className={`flex items-center gap-1 p-1 rounded-lg ${isDarkMode ? "bg-slate-800" : "bg-gray-100"}`}
              >
                <button
                  onClick={() => changeMonth(-1)}
                  className={`px-2 py-1 rounded-md text-[10px] font-bold transition-all cursor-pointer ${isDarkMode ? "hover:bg-slate-700 text-slate-400 hover:text-white" : "hover:bg-white text-gray-500 hover:text-blue-600"}`}
                >
                  <FaChevronLeft size={14} />
                </button>
                <button
                  onClick={() => changeMonth(1)}
                  className={`px-2 py-1 rounded-md text-[10px] font-bold transition-all cursor-pointer ${isDarkMode ? "hover:bg-slate-700 text-slate-400 hover:text-white" : "hover:bg-white text-gray-500 hover:text-blue-600"}`}
                >
                  <FaChevronRight size={14} />
                </button>
              </div>
            </div>

            {/* Grid Header */}
            <div
              className={`grid grid-cols-7 text-center py-1 text-[9px] font-medium border-b ${
                isDarkMode
                  ? "bg-slate-950 text-slate-500 border-slate-800"
                  : "bg-gray-50 text-gray-400 border-gray-100"
              }`}
            >
              <div>Sun</div>
              <div>Mon</div>
              <div>Tue</div>
              <div>Wed</div>
              <div>Thu</div>
              <div>Fri</div>
              <div>Sat</div>
            </div>

            {/* Grid Body */}
            <div className="flex-1 overflow-y-auto p-2 custom-scrollbar">
              <div className="grid grid-cols-7 gap-1.5">{renderCalendar()}</div>
            </div>
          </div>
        </div>
      )}

      {/* ================= CONFIG MODAL ================= */}
      {configModalOpen && (
        <SettingsModal
          initialSettings={settings}
          onClose={() => setConfigModalOpen(false)}
          onSaveSettings={handleSaveSettings}
          onSyncMachine={handleSyncMachine}
          syncLoading={isSyncing}
        />
      )}

      {holidayModalOpen && (
        <HolidayModal
          holidays={holidays}
          onClose={() => setHolidayModalOpen(false)}
          onAddHoliday={handleAddHoliday}
          onDeleteHoliday={handleDeleteHoliday}
        />
      )}

      {/* ================= MANUAL OVERRIDE MODAL ================= */}
      <ManualOverrideModal
        isOpen={manualModalOpen}
        onClose={() => setManualModalOpen(false)}
        initialData={manualData}
        employees={attendance}
        onSuccess={fetchAttendance}
      />

      {/* ================= ROSTER MODAL ================= */}
      <RosterModal
        isOpen={rosterModalOpen}
        onClose={() => setRosterModalOpen(false)}
        employees={uniqueEmployees}
      />

      {/* ================= CSV IMPORT MODAL ================= */}
      <AttendanceCSVModal
        isOpen={csvModalOpen}
        onClose={() => setCsvModalOpen(false)}
        employees={uniqueEmployees}
        onSuccess={fetchAttendance}
      />
    </div>
  );
};

// --- Sub-component for Settings Modal ---
const SettingsModal = ({
  initialSettings,
  onClose,
  onSaveSettings,
  onSyncMachine,
  syncLoading,
}) => {
  const { isDarkMode } = useTheme();
  const [machineIp, setMachineIp] = useState(
    initialSettings.machineIp || "192.168.1.198",
  );
  const [machinePort, setMachinePort] = useState(
    initialSettings.machinePort || 4370,
  );
  const [saving, setSaving] = useState(false);
  const [saveMessage, setSaveMessage] = useState({ text: "", type: "" });

  const handleSave = async () => {
    setSaving(true);
    setSaveMessage({ text: "", type: "" });
    try {
      await onSaveSettings({
        machineIp,
        machinePort: Number(machinePort),
      });
      setSaveMessage({
        text: "Settings saved successfully!",
        type: "success",
      });
      setTimeout(() => setSaveMessage({ text: "", type: "" }), 3000);
    } catch (err) {
      setSaveMessage({
        text: "Failed to save settings. Check DB connection.",
        type: "error",
      });
    } finally {
      setSaving(false);
    }
  };

  const handleSync = async () => {
    await onSyncMachine(machineIp, Number(machinePort));
  };

  return (
    <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4 animate-fadeIn">
      <div
        className={`w-full max-w-2xl rounded-md shadow-2xl overflow-hidden flex flex-col max-h-[90vh] border animate-zoomIn transition-colors duration-300 ${
          isDarkMode
            ? "bg-slate-900 border-slate-800"
            : "bg-white border-gray-100"
        }`}
      >
        <div
          className={`px-6 py-4 border-b flex justify-between items-center transition-colors duration-300 ${isDarkMode ? "bg-slate-950 border-slate-800" : "bg-gray-50 border-gray-200"}`}
        >
          <div>
            <h2
              className={`text-lg font-medium ${isDarkMode ? "text-white" : "text-gray-800"}`}
            >
              Attendance Settings
            </h2>
             <p className="text-[10px] text-gray-500 font-medium uppercase tracking-wider">
               Biometric Device
             </p>
          </div>
          <button
            onClick={onClose}
            className={`w-8 h-8 rounded-md flex items-center justify-center transition-colors cursor-pointer ${isDarkMode ? "hover:bg-slate-800 text-slate-500" : "hover:bg-gray-100 text-gray-400"}`}
          >
            ✕
          </button>
        </div>

        <div className="p-6 overflow-y-auto space-y-6 custom-scrollbar">
          {saveMessage.text && (
            <div
              className={`p-3 rounded-md text-[10px] font-medium text-center border uppercase tracking-widest ${
                saveMessage.type === "success"
                  ? "bg-green-50 text-green-600 border-green-100"
                  : "bg-red-50 text-red-600 border-red-100"
              }`}
            >
              {saveMessage.text}
            </div>
          )}

          <section>
            <h3 className="text-[11px] font-semibold text-gray-400 uppercase tracking-[0.2em] mb-4">
              Biometric Device
            </h3>
            <div className="flex gap-2">
              <div className="flex-1">
                <label className="block text-[9px] font-medium text-gray-400 uppercase tracking-widest mb-1 ml-1">
                  IP Address
                </label>
                <input
                  type="text"
                  value={machineIp}
                  onChange={(e) => setMachineIp(e.target.value)}
                  className={`w-full px-4 py-3 border rounded-md text-xs font-mono outline-none transition-all ${
                    isDarkMode
                      ? "bg-slate-950 border-slate-800 text-slate-200 focus:border-blue-900"
                      : "bg-white border-gray-200 text-gray-800 focus:border-blue-500"
                  }`}
                  placeholder="192.168.1.222"
                />
              </div>
              <div className="w-32">
                <label className="block text-[9px] font-medium text-gray-400 uppercase tracking-widest mb-1 ml-1">
                  Port
                </label>
                <input
                  type="number"
                  value={machinePort}
                  onChange={(e) => setMachinePort(e.target.value)}
                  className={`w-full px-4 py-3 border rounded-md text-xs font-mono outline-none transition-all ${
                    isDarkMode
                      ? "bg-slate-950 border-slate-800 text-slate-200 focus:border-blue-900"
                      : "bg-white border-gray-200 text-gray-800 focus:border-blue-500"
                  }`}
                  placeholder="4370"
                />
              </div>
            </div>
            <p className="text-[9px] text-gray-400 mt-2 ml-1">
              Configure ZKTeco attendance machine connection
            </p>
            <div className="flex gap-2 mt-4">
              <PermissionGate permissions={["attendance:sync_machine"]}>
                <button
                  onClick={handleSync}
                  disabled={syncLoading}
                  className={`flex-1 flex items-center justify-center gap-2 px-4 py-2.5 font-semibold uppercase text-[11px] tracking-[0.08em] rounded-md transition-all shadow-lg active:scale-95 cursor-pointer ${syncLoading ? "opacity-50 cursor-not-allowed" : ""} ${isDarkMode ? "bg-blue-600 text-white hover:bg-blue-700 shadow-blue-900/20" : "bg-blue-600 text-white hover:bg-blue-700 shadow-blue-500/20"}`}
                >
                  <FaClock className={syncLoading ? "animate-spin" : ""} />
                  {syncLoading ? "Syncing..." : "Sync Biometric"}
                </button>
              </PermissionGate>
              <button
                onClick={handleSave}
                disabled={saving}
                className={`flex-1 flex items-center justify-center gap-2 px-4 py-2.5 font-semibold uppercase text-[11px] tracking-[0.08em] rounded-md transition-all shadow-lg active:scale-95 cursor-pointer ${saving ? "opacity-50 cursor-not-allowed" : ""} ${isDarkMode ? "bg-emerald-600 text-white hover:bg-emerald-700 shadow-emerald-900/20" : "bg-emerald-600 text-white hover:bg-emerald-700 shadow-emerald-500/20"}`}
              >
                {saving ? "Saving..." : "Save Settings"}
              </button>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
};

// --- Sub-component for Holiday Modal ---
const HolidayModal = ({
  holidays,
  onClose,
  onAddHoliday,
  onDeleteHoliday,
}) => {
  const { isDarkMode } = useTheme();
  const [newHolidayName, setNewHolidayName] = useState("");
  const [newHolidayDate, setNewHolidayDate] = useState("");
  const [newHolidayEndDate, setNewHolidayEndDate] = useState("");

  const handleAdd = () => {
    if (newHolidayName && newHolidayDate) {
      onAddHoliday(
        newHolidayName,
        newHolidayDate,
        newHolidayEndDate || newHolidayDate,
      );
      setNewHolidayName("");
      setNewHolidayDate("");
      setNewHolidayEndDate("");
    }
  };

  return (
    <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4 animate-fadeIn">
      <div
        className={`w-full max-w-lg rounded-md shadow-2xl overflow-hidden flex flex-col max-h-[90vh] border animate-zoomIn transition-colors duration-300 ${
          isDarkMode
            ? "bg-slate-900 border-slate-800"
            : "bg-white border-gray-100"
        }`}
      >
        <div
          className={`px-6 py-4 border-b flex justify-between items-center transition-colors duration-300 ${isDarkMode ? "bg-slate-950 border-slate-800" : "bg-gray-50 border-gray-200"}`}
        >
          <div>
            <h2
              className={`text-lg font-medium ${isDarkMode ? "text-white" : "text-gray-800"}`}
            >
              Public Holidays
            </h2>
             <p className="text-[10px] text-gray-500 font-medium uppercase tracking-wider">
               Manage Exceptions
             </p>
          </div>
          <button
            onClick={onClose}
            className={`w-8 h-8 rounded-md flex items-center justify-center transition-colors cursor-pointer ${isDarkMode ? "hover:bg-slate-800 text-slate-500" : "hover:bg-gray-100 text-gray-400"}`}
          >
            ✕
          </button>
        </div>

        <div className="p-6 overflow-y-auto space-y-6 custom-scrollbar">
          <div
            className={`p-5 rounded-md border space-y-4 ${isDarkMode ? "bg-slate-950/40 border-slate-800" : "bg-gray-50 border-gray-100"}`}
          >
            <div className="grid grid-cols-1 gap-3">
              <input
                type="text"
                placeholder="Event Name (e.g. Eid)"
                className={`w-full px-4 py-3 rounded-md text-xs font-medium outline-none transition-all ${
                  isDarkMode
                    ? "bg-slate-900 border-slate-800 text-slate-200 placeholder:text-slate-600 focus:border-blue-900"
                    : "bg-white border-gray-200 text-gray-800 focus:border-blue-500"
                }`}
                value={newHolidayName}
                onChange={(e) => setNewHolidayName(e.target.value)}
              />
              <input
                type="date"
                className={`w-full px-4 py-3 rounded-md text-xs font-medium outline-none transition-all ${
                  isDarkMode
                    ? "bg-slate-900 border-slate-800 text-slate-200 focus:border-blue-900"
                    : "bg-white border-gray-200 text-gray-800 focus:border-blue-500"
                }`}
                value={newHolidayDate}
                onChange={(e) => setNewHolidayDate(e.target.value)}
              />
              <div className="flex items-center gap-2">
                <span className="text-[10px] font-semibold text-gray-400 uppercase tracking-widest whitespace-nowrap">
                  Optional Range End:
                </span>
                <input
                  type="date"
                  className={`w-full px-4 py-3 rounded-md text-xs font-medium outline-none transition-all ${
                    isDarkMode
                      ? "bg-slate-900 border-slate-800 text-slate-200 focus:border-blue-900"
                      : "bg-white border-gray-200 text-gray-800 focus:border-blue-500"
                  }`}
                  value={newHolidayEndDate}
                  onChange={(e) => setNewHolidayEndDate(e.target.value)}
                />
              </div>
            </div>
            <button
              onClick={handleAdd}
              className="w-full py-4 bg-blue-600 text-white rounded-md font-semibold text-[10px] uppercase tracking-widest hover:bg-blue-700 shadow-lg shadow-blue-950/20 active:scale-95 transition-all cursor-pointer"
            >
              + Add Exception
            </button>
          </div>

          <div className="space-y-2 max-h-60 overflow-y-auto pr-1 custom-scrollbar">
            {holidays.length === 0 && (
              <div className="text-center py-6 text-gray-400 text-[10px] font-medium uppercase tracking-widest italic opacity-50">
                No holidays recorded
              </div>
            )}
            {holidays.map((h) => (
              <div
                key={h._id}
                className={`flex justify-between items-center p-4 rounded-md border transition-all shadow-sm ${
                  isDarkMode
                    ? "bg-slate-900 border-slate-800 hover:border-slate-700"
                    : "bg-white border-gray-100 hover:border-gray-200"
                }`}
              >
                <div className="flex items-center gap-3">
                  <div
                    className={`w-10 h-10 rounded-md flex items-center justify-center font-semibold text-xs ${
                      isDarkMode
                        ? "bg-rose-900/20 text-rose-400"
                        : "bg-pink-50 text-pink-500"
                    }`}
                  >
                    {new Date(h.date).getDate()}
                  </div>
                  <div>
                    <div
                      className={`font-medium text-[11px] uppercase tracking-tight ${isDarkMode ? "text-slate-200" : "text-gray-800"}`}
                    >
                      {h.name}
                    </div>
                    <div className="text-[10px] text-gray-500 font-semibold uppercase tracking-widest mt-0.5">
                      {new Date(h.date).toLocaleDateString(undefined, {
                        month: "short",
                        year: "numeric",
                      })}
                    </div>
                  </div>
                </div>
                <button
                  onClick={() => onDeleteHoliday(h._id)}
                  className={`w-9 h-9 rounded-md flex items-center justify-center transition-all border cursor-pointer ${isDarkMode ? "bg-rose-950/30 border-rose-900/30 text-rose-400 hover:bg-rose-900" : "bg-red-50 text-red-500 hover:bg-red-500 hover:text-white border-red-100"}`}
                  title="Delete Exception"
                >
                  <FaTrash size={12} />
                </button>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};

export default AdminAttendance;
