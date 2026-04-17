import React, { useState, useEffect } from "react";
import axios from "axios";
import { API_BASE_URL } from "../../../config";
import { useAuth } from "../../../context/AuthContext";
import { useTheme } from "../../../context/ThemeContext";
import {
  FaRegCalendarAlt,
  FaCheckCircle,
  FaTimesCircle,
  FaHourglassHalf,
  FaCalendarPlus,
  FaHistory,
  FaPlus,
} from "react-icons/fa";
import { IoClose } from "react-icons/io5";

const EmployeeLeave = () => {
  const { user } = useAuth();
  const { isDarkMode } = useTheme();
  const [leaves, setLeaves] = useState([]);
  const [formData, setFormData] = useState({
    leaveType: "",
    fromDate: "",
    toDate: "",
    reason: "",
  });
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);
  const [showModal, setShowModal] = useState(false);

  useEffect(() => {
    if (user?._id) {
      fetchLeaves();
    }
  }, [user]);

  const fetchLeaves = async () => {
    try {
      const response = await axios.get(`${API_BASE_URL}/leave/my/${user._id}`);
      setLeaves(response.data);
    } catch (error) {
      console.error("Error fetching leaves:", error);
    }
  };

  const handleChange = (e) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setMessage("");

    try {
      await axios.post(`${API_BASE_URL}/leave/apply`, {
        employeeId: user._id,
        ...formData,
      });
      setMessage("Leave applied successfully!");
      setFormData({ leaveType: "", fromDate: "", toDate: "", reason: "" });
      fetchLeaves();
      setTimeout(() => {
        setShowModal(false);
        setMessage("");
      }, 1500);
    } catch (error) {
      setMessage("Error applying for leave.");
      console.error(error);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className={`min-h-screen transition-colors duration-300 p-6 ${isDarkMode ? "bg-slate-950 text-slate-200" : "bg-slate-50 text-gray-800"}`}>
      <div className="max-w-7xl mx-auto space-y-8">
        {/* Header Section */}
        <div className={`flex flex-col md:flex-row justify-between items-start md:items-center gap-6 border-b pb-8 transition-colors duration-300 ${isDarkMode ? 'border-slate-800' : 'border-gray-100'}`}>
          <div>
            <h1 className={`text-3xl md:text-4xl font-black tracking-tight flex items-center gap-4 ${isDarkMode ? 'text-blue-400' : 'text-blue-700'}`}>
              <FaCalendarPlus className="text-blue-500 opacity-50" />
              Leave <span className={isDarkMode ? 'text-slate-100' : 'text-slate-900'}>Management</span>
            </h1>
            <p className={`mt-2 font-medium italic text-sm md:text-base ${isDarkMode ? 'text-slate-400' : 'text-gray-400'}`}>
              Track your leave history and apply leave
            </p>
          </div>
          <button
            onClick={() => setShowModal(true)}
            className="w-full md:w-auto flex items-center justify-center gap-3 bg-blue-600 hover:bg-blue-700 text-white px-8 py-4 rounded-2xl font-black uppercase text-xs tracking-widest shadow-xl shadow-blue-900/20 transition-all active:scale-95 cursor-pointer"
          >
            <FaPlus />
            Apply Leave
          </button>
        </div>

        {/* Leave History Table (Full Width) */}
        <div className={`rounded-3xl border overflow-hidden shadow-2xl transition-all duration-300 ${isDarkMode ? 'bg-slate-900 border-slate-800 shadow-blue-950/20' : 'bg-white border-gray-100 shadow-blue-900/5'}`}>
          <div className={`p-6 md:p-8 border-b flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 transition-colors duration-300 ${isDarkMode ? 'bg-slate-950/50 border-slate-800' : 'bg-gray-50/50 border-gray-50'}`}>
            <h2 className={`text-xl font-black tracking-tight flex items-center gap-3 ${isDarkMode ? 'text-white' : 'text-gray-800'}`}>
              <FaHistory className="text-blue-500 opacity-50" />
              Leave History
            </h2>
            <span className={`text-[10px] font-black uppercase tracking-[0.2em] px-3 py-1 rounded-full ${isDarkMode ? 'bg-blue-900/20 text-blue-400' : 'bg-blue-50 text-blue-600'}`}>
              Historical Records
            </span>
          </div>

          <div className="overflow-x-auto">
            {/* Desktop Table */}
            <div className="hidden md:block">
              <table className="w-full text-left border-collapse">
                <thead className={`${isDarkMode ? 'bg-slate-950 text-slate-500' : 'bg-gray-50 text-gray-400'} font-black uppercase tracking-[0.2em] border-b ${isDarkMode ? 'border-slate-800' : 'border-gray-50'}`}>
                  <tr className="text-sm">
                    <th className="px-8 py-6">Type</th>
                    <th className="px-8 py-6">Date</th>
                    <th className="px-8 py-6">Reason</th>
                    <th className="px-8 py-6">Applied On</th>
                    <th className="px-8 py-6 text-center">Status</th>
                  </tr>
                </thead>
                <tbody className={`divide-y ${isDarkMode ? 'divide-slate-800/50' : 'divide-white/5'}`}>
                  {leaves.length > 0 ? (
                    leaves.map((leave) => (
                      <tr
                        key={leave._id}
                        className={`transition-colors ${isDarkMode ? 'hover:bg-slate-800/40' : 'border-b border-gray-50 hover:bg-gray-50/50'}`}
                      >
                        <td className="px-8 py-5">
                          <span className={`font-black text-sm tracking-tight ${isDarkMode ? 'text-slate-300' : 'text-gray-800'}`}>{leave.leaveType}</span>
                        </td>
                        <td className="px-8 py-5">
                          <div className="flex flex-col gap-0.5">
                            <span className={`text-[13px] font-bold ${isDarkMode ? 'text-slate-200' : 'text-gray-700'}`}>
                              {new Date(leave.fromDate).toLocaleDateString()}
                            </span>
                            <span className="text-[10px] font-black text-gray-400 uppercase tracking-widest px-1">to</span>
                            <span className={`text-[13px] font-bold ${isDarkMode ? 'text-slate-200' : 'text-gray-700'}`}>
                              {new Date(leave.toDate).toLocaleDateString()}
                            </span>
                          </div>
                        </td>
                        <td className={`px-8 py-5 text-sm font-medium max-w-xs truncate italic ${isDarkMode ? 'text-slate-400' : 'text-gray-500'}`}>
                          "{leave.reason}"
                        </td>
                        <td className="px-8 py-5 text-gray-400 font-black uppercase text-[10px] tracking-widest">
                          {new Date(leave.createdAt).toLocaleDateString()}
                        </td>
                        <td className="px-8 py-5 text-center">
                          <span
                            className={`inline-flex items-center gap-2 px-3 py-1 rounded-full text-[10px] font-black uppercase border tracking-tight ${leave.status === "Approved"
                              ? (isDarkMode ? "bg-emerald-900/20 text-emerald-400 border-emerald-800" : "bg-emerald-50 text-emerald-600 border-emerald-100")
                              : leave.status === "Rejected"
                                ? (isDarkMode ? "bg-rose-900/20 text-rose-400 border-rose-800" : "bg-rose-50 text-rose-600 border-rose-100")
                                : (isDarkMode ? "bg-amber-900/20 text-yellow-500 border-amber-800" : "bg-amber-50 text-amber-600 border-amber-100")
                              }`}
                          >
                            {leave.status}
                          </span>
                        </td>
                      </tr>
                    ))
                  ) : (
                    <tr>
                      <td colSpan="5" className="p-8 text-center text-gray-500 italic font-bold uppercase tracking-widest">
                        No leave history found
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>

            {/* Mobile Card View */}
            <div className="md:hidden p-4 space-y-4">
              {leaves.length > 0 ? (
                leaves.map((leave) => (
                  <div key={leave._id} className={`rounded-2xl p-5 border transition-all duration-300 ${isDarkMode ? 'bg-slate-950/40 border-slate-800' : 'bg-white border-gray-100'}`}>
                    <div className="flex justify-between items-start mb-4">
                      <div>
                        <p className={`font-black text-sm tracking-tight ${isDarkMode ? 'text-white' : 'text-gray-800'}`}>{leave.leaveType} Leave</p>
                        <p className="text-[9px] font-black text-slate-500 uppercase tracking-widest">Applied: {new Date(leave.createdAt).toLocaleDateString()}</p>
                      </div>
                      <span
                        className={`px-3 py-1 rounded-full text-[9px] font-black uppercase border tracking-tight ${leave.status === "Approved"
                          ? (isDarkMode ? "bg-emerald-900/20 text-emerald-400 border-emerald-800" : "bg-emerald-50 text-emerald-600 border-emerald-100")
                          : leave.status === "Rejected"
                            ? (isDarkMode ? "bg-rose-900/20 text-rose-400 border-rose-800" : "bg-rose-50 text-rose-600 border-rose-100")
                            : (isDarkMode ? "bg-amber-900/20 text-yellow-500 border-amber-800" : "bg-amber-50 text-amber-600 border-amber-100")
                          }`}
                      >
                        {leave.status}
                      </span>
                    </div>

                    <div className="flex items-center gap-4 py-4 border-y border-dashed border-gray-100 dark:border-slate-800 mb-4">
                      <div className="flex-1">
                        <p className="text-[8px] font-black text-slate-500 uppercase tracking-widest mb-1">From</p>
                        <p className={`text-xs font-bold ${isDarkMode ? 'text-slate-300' : 'text-gray-700'}`}>{new Date(leave.fromDate).toLocaleDateString()}</p>
                      </div>
                      <div className="flex-none">
                        <div className="w-8 h-[1px] bg-gray-300 dark:bg-slate-700 mt-4"></div>
                      </div>
                      <div className="flex-1 text-right">
                        <p className="text-[8px] font-black text-slate-500 uppercase tracking-widest mb-1">To</p>
                        <p className={`text-xs font-bold ${isDarkMode ? 'text-slate-300' : 'text-gray-700'}`}>{new Date(leave.toDate).toLocaleDateString()}</p>
                      </div>
                    </div>

                    <div>
                      <p className="text-[8px] font-black text-slate-500 uppercase tracking-widest mb-1">Reason</p>
                      <p className={`text-xs italic font-medium leading-relaxed ${isDarkMode ? 'text-slate-400' : 'text-gray-600'}`}>"{leave.reason}"</p>
                    </div>
                  </div>
                ))
              ) : (
                <div className="py-20 text-center text-gray-500 font-bold uppercase tracking-widest">No Records Found</div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Modal Overlay */}
      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm animate-fadeIn">
          <div className={`w-full max-w-lg rounded-3xl border shadow-2xl overflow-hidden transform transition-all animate-zoomIn duration-300 ${isDarkMode ? 'bg-slate-900 border-slate-800' : 'bg-white border-gray-100'}`}>
            {/* Modal Header */}
            <div className={`p-8 border-b flex justify-between items-center transition-colors duration-300 ${isDarkMode ? 'bg-slate-950/50 border-slate-800' : 'bg-gray-50/50 border-gray-50'}`}>
              <div>
                <div className="text-[10px] font-black text-blue-500 uppercase tracking-[0.2em] mb-1">
                  Time Off Request
                </div>
                <h2 className={`text-2xl font-black tracking-tight flex items-center gap-3 ${isDarkMode ? 'text-white' : 'text-gray-800'}`}>
                  <FaRegCalendarAlt className="text-blue-500 opacity-50" />
                  Application Details
                </h2>
              </div>
              <button
                onClick={() => setShowModal(false)}
                className={`p-3 rounded-2xl transition-all shadow-sm cursor-pointer ${isDarkMode ? 'hover:bg-slate-800 text-slate-500 hover:text-slate-200' : 'hover:bg-white text-gray-400 hover:text-gray-900'}`}
              >
                <IoClose size={24} />
              </button>
            </div>

            {/* Modal Body */}
            <div className="p-8">
              <form onSubmit={handleSubmit} className="space-y-6">
                <div className="space-y-3">
                  <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest ml-1">
                    Leave Portfolio Type
                  </label>
                  <select
                    name="leaveType"
                    value={formData.leaveType}
                    onChange={handleChange}
                    className={`w-full font-bold rounded-2xl p-4 outline-none transition-all appearance-none border ${isDarkMode ? 'bg-slate-950 border-slate-800 text-slate-200 focus:border-blue-900 focus:ring-blue-900/20' : 'bg-white border-gray-200 text-gray-800 focus:ring-4 focus:ring-blue-100 focus:border-blue-500'
                      }`}
                    required
                  >
                    <option value="">Select Category</option>
                    <option value="Sick">Sick Leave</option>
                    <option value="Casual">Casual Leave</option>
                    <option value="Annual">Annual Leave</option>
                    <option value="Other">Other Category</option>
                  </select>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                  <div className="space-y-3">
                    <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest ml-1">
                      From Orbit
                    </label>
                    <input
                      type="date"
                      name="fromDate"
                      value={formData.fromDate}
                      onChange={handleChange}
                      className={`w-full font-bold rounded-2xl p-4 outline-none transition-all border ${isDarkMode ? 'bg-slate-950 border-slate-800 text-slate-200 focus:border-blue-900 focus:ring-blue-900/20' : 'bg-white border-gray-200 text-gray-800 focus:ring-4 focus:ring-blue-100 focus:border-blue-500'
                        }`}
                      required
                    />
                  </div>
                  <div className="space-y-3">
                    <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest ml-1">
                      To Orbit
                    </label>
                    <input
                      type="date"
                      name="toDate"
                      value={formData.toDate}
                      onChange={handleChange}
                      className={`w-full font-bold rounded-2xl p-4 outline-none transition-all border ${isDarkMode ? 'bg-slate-950 border-slate-800 text-slate-200 focus:border-blue-900 focus:ring-blue-900/20' : 'bg-white border-gray-200 text-gray-800 focus:ring-4 focus:ring-blue-100 focus:border-blue-500'
                        }`}
                      required
                    />
                  </div>
                </div>

                <div className="space-y-3">
                  <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest ml-1">
                    Objective Intel / Reason
                  </label>
                  <textarea
                    name="reason"
                    value={formData.reason}
                    onChange={handleChange}
                    placeholder="Provide detailed narrative for the request..."
                    className={`w-full font-bold rounded-2xl p-4 outline-none h-32 resize-none transition-all border ${isDarkMode ? 'bg-slate-950 border-slate-800 text-slate-200 focus:border-blue-900 focus:ring-blue-900/20' : 'bg-white border-gray-200 text-gray-800 focus:ring-4 focus:ring-blue-100 focus:border-blue-500'
                      }`}
                    required
                  />
                </div>

                <button
                  type="submit"
                  className={`w-full py-5 rounded-2xl font-black uppercase text-xs tracking-[0.2em] text-white shadow-xl transition-all active:scale-95 cursor-pointer ${loading
                    ? "bg-gray-400 cursor-not-allowed"
                    : "bg-blue-600 hover:bg-blue-700 shadow-blue-900/20"
                    }`}
                  disabled={loading}
                >
                  {loading ? "Transmitting..." : "Finalize Application"}
                </button>

                {message && (
                  <div
                    className={`p-3 rounded-lg text-sm font-medium text-center border ${message.includes("Error")
                      ? (isDarkMode ? "bg-rose-950/20 text-rose-400 border-rose-900/40" : "bg-rose-50 text-rose-600 border-rose-100")
                      : (isDarkMode ? "bg-emerald-950/20 text-emerald-400 border-emerald-900/40" : "bg-emerald-50 text-emerald-600 border-emerald-100")
                      }`}
                  >
                    {message}
                  </div>
                )}
              </form>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default EmployeeLeave;
