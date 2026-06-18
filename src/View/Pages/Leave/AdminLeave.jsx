import React, { useState, useEffect } from "react";
import axios from "axios";
import { API_BASE_URL } from "../../../config";
import { useToast } from "../../../context/ToastContext";
import { useTheme } from "../../../context/ThemeContext";
import { useAuth } from "../../../context/AuthContext";
import { IoCheckmarkCircle, IoCloseCircle } from "react-icons/io5";

const AdminLeave = () => {
  const { isDarkMode } = useTheme();
  const { showToast } = useToast();
  const { user } = useAuth();
  const [leaves, setLeaves] = useState([]);
  const [loading, setLoading] = useState(true);

  const fetchLeaves = async () => {
    try {
      const res = await axios.get(`${API_BASE_URL}/leave/all?userId=${user._id}`);
      // Filter out admins
      const nonAdminLeaves = res.data.filter(
        (l) => l.employee?.designation !== "Admin"
      );
      setLeaves(nonAdminLeaves);
    } catch (error) {
      console.error(error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchLeaves();
  }, []);

  const handleStatusUpdate = async (id, status) => {
    try {
      await axios.put(`${API_BASE_URL}/leave/status/${id}`, {
        status,
      });
      fetchLeaves(); // Refresh
      showToast("Leave status updated", "success");
    } catch (err) {
      showToast("Error updating leave", "error");
    }
  };

  return (
    <div className={`p-4 min-h-screen transition-colors duration-300 ${isDarkMode ? "bg-slate-950 text-slate-200" : "bg-slate-50 text-gray-800"}`}>
      <div className="mb-6 flex flex-col md:flex-row md:justify-between md:items-end gap-4">
        <div>
          <h1 className={`text-xl font-bold tracking-tight ${isDarkMode ? 'text-blue-400' : 'text-blue-900'}`}>
            Leave <span className={isDarkMode ? 'text-slate-100' : 'text-slate-900'}>Requests</span>
          </h1>
          <p className={`mt-1 text-[10px] font-medium uppercase tracking-widest opacity-60 ${isDarkMode ? 'text-slate-400' : 'text-blue-400'}`}>
            Employee application management
          </p>
        </div>
      </div>

      <div className={`rounded-lg shadow overflow-hidden border transition-all duration-300 ${isDarkMode ? 'bg-slate-900 border-slate-800 shadow-blue-950/10' : 'bg-white border-gray-100 shadow-blue-900/5'}`}>
        {/* Desktop Table View */}
        <div className="hidden md:block overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead className={`${isDarkMode ? 'bg-slate-950 text-slate-500' : 'bg-gray-50 text-gray-400'} border-b ${isDarkMode ? 'border-slate-800' : 'border-gray-100'} uppercase text-[10px] tracking-widest font-medium`}>
               <tr>
                <th className="px-3 py-2.5 text-center">#</th>
                <th className="px-3 py-2.5 text-left">Employee</th>
                <th className="px-3 py-2.5 text-center">Type</th>
                <th className="px-3 py-2.5 text-center">From</th>
                <th className="px-3 py-2.5 text-center">To</th>
                <th className="px-3 py-2.5 text-left">Reason</th>
                <th className="px-3 py-2.5 text-center">Status</th>
              </tr>
            </thead>
            <tbody className={`divide-y ${isDarkMode ? 'divide-slate-800/50' : 'divide-gray-50'}`}>
              {leaves.map((leave, index) => (
                <tr
                  key={leave._id}
                  className={`transition-colors ${isDarkMode ? 'hover:bg-slate-800/40' : 'hover:bg-blue-50/50'}`}
                >
                  <td className="px-3 py-2.5 text-center font-medium text-xs text-slate-500">
                    {index + 1}
                  </td>
                  <td className="px-3 py-2.5">
                    <div className={`font-medium text-xs ${isDarkMode ? 'text-white' : 'text-gray-900'}`}>
                      {leave.employee?.fullName}
                    </div>
                    <div className="text-[10px] text-gray-400">
                      {leave.employee?.department}
                    </div>
                  </td>
                  <td className={`px-3 py-2.5 text-center text-xs ${isDarkMode ? 'text-slate-300' : 'text-gray-700'}`}>
                    {leave.leaveType}
                  </td>
                  <td className="px-3 py-2.5 text-center text-xs text-gray-500">
                    {new Date(leave.fromDate).toLocaleDateString()}
                  </td>
                  <td className="px-3 py-2.5 text-center text-xs text-gray-500">
                    {new Date(leave.toDate).toLocaleDateString()}
                  </td>
                  <td className={`px-3 py-2.5 text-xs ${isDarkMode ? 'text-slate-400' : 'text-gray-600'}`}>
                    {leave.reason}
                  </td>
                  <td className="px-3 py-2.5 text-center">
                    <div className="flex flex-col items-center gap-2">
                      <span
                        className={`px-2 py-0.5 rounded-full text-[8px] font-bold uppercase border 
                                    ${leave.status === "Pending"
                              ? (isDarkMode ? "bg-amber-900/20 text-yellow-400 border-amber-900/40" : "bg-yellow-100 text-yellow-700 border-yellow-200")
                              : leave.status === "Approved"
                                ? (isDarkMode ? "bg-emerald-900/20 text-emerald-400 border-emerald-900/40" : "bg-green-100 text-green-700 border-green-200")
                                : (isDarkMode ? "bg-rose-900/20 text-rose-400 border-rose-900/40" : "bg-red-100 text-red-700 border-red-200")
                            }`}
                      >
                        {leave.status}
                      </span>

                      {leave.status === "Pending" && (
                        <div className="flex justify-center gap-2 mt-1">
                          <button
                            onClick={() =>
                              handleStatusUpdate(leave._id, "Approved")
                            }
                            className={`p-1.5 rounded-full transition-all hover:scale-110 cursor-pointer ${isDarkMode ? 'text-emerald-400 bg-emerald-900/30 hover:bg-emerald-800/40' : 'text-green-500 bg-green-50 hover:text-green-600 shadow-sm'
                              }`}
                            title="Approve"
                          >
                            <IoCheckmarkCircle size={16} />
                          </button>
                          <button
                            onClick={() =>
                              handleStatusUpdate(leave._id, "Rejected")
                            }
                            className={`p-1.5 rounded-full transition-all hover:scale-110 cursor-pointer ${isDarkMode ? 'text-rose-400 bg-rose-900/30 hover:bg-rose-800/40' : 'text-red-500 bg-red-50 hover:text-red-600 shadow-sm'
                              }`}
                            title="Reject"
                          >
                            <IoCloseCircle size={16} />
                          </button>
                        </div>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
              {leaves.length === 0 && !loading && (
                <tr>
                  <td colSpan="7" className="px-3 py-8 text-center text-xs text-gray-500 font-medium uppercase tracking-widest">
                    No requests found.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        {/* Mobile Card View */}
        <div className="md:hidden p-3 space-y-3">
          {leaves.map((leave) => (
            <div key={leave._id} className={`rounded-lg p-3 border transition-all duration-300 ${isDarkMode ? 'bg-slate-950/40 border-slate-800' : 'bg-white border-gray-100'}`}>
              <div className="flex justify-between items-start mb-3">
                <div>
                  <h4 className={`font-bold text-xs tracking-tight ${isDarkMode ? 'text-white' : 'text-gray-900'}`}>
                    {leave.employee?.fullName}
                  </h4>
                  <p className="text-[9px] font-medium text-gray-400 uppercase tracking-widest">{leave.employee?.department}</p>
                </div>
                <span
                  className={`px-2 py-0.5 rounded-full text-[8px] font-bold uppercase border tracking-tight 
                    ${leave.status === "Pending"
                      ? (isDarkMode ? "bg-amber-900/20 text-yellow-400 border-amber-900/40" : "bg-yellow-100 text-yellow-700 border-yellow-200")
                      : leave.status === "Approved"
                        ? (isDarkMode ? "bg-emerald-900/20 text-emerald-400 border-emerald-900/40" : "bg-green-100 text-green-700 border-green-200")
                        : (isDarkMode ? "bg-rose-900/20 text-rose-400 border-rose-900/40" : "bg-red-100 text-red-700 border-red-200")
                    }`}
                >
                  {leave.status}
                </span>
              </div>

              <div className="flex items-center gap-3 py-3 border-y border-dashed border-gray-100 dark:border-slate-800 mb-3">
                <div className="flex-1">
                  <p className="text-[8px] font-medium text-slate-500 uppercase tracking-widest mb-0.5">From</p>
                  <p className={`text-[11px] font-medium ${isDarkMode ? 'text-slate-300' : 'text-gray-700'}`}>{new Date(leave.fromDate).toLocaleDateString()}</p>
                </div>
                <div className="flex-none">
                  <span className={`px-2 py-0.5 rounded-md text-[8px] font-medium uppercase tracking-widest ${isDarkMode ? 'bg-blue-900/20 text-blue-400' : 'bg-blue-50 text-blue-600'}`}>
                    {leave.leaveType}
                  </span>
                </div>
                <div className="flex-1 text-right">
                  <p className="text-[8px] font-medium text-slate-500 uppercase tracking-widest mb-0.5">To</p>
                  <p className={`text-[11px] font-medium ${isDarkMode ? 'text-slate-300' : 'text-gray-700'}`}>{new Date(leave.toDate).toLocaleDateString()}</p>
                </div>
              </div>

              <div className="mb-3">
                <p className="text-[8px] font-medium text-slate-500 uppercase tracking-widest mb-0.5">Reason</p>
                <p className={`text-[11px] italic font-medium leading-relaxed ${isDarkMode ? 'text-slate-400' : 'text-gray-600'}`}>"{leave.reason}"</p>
              </div>

              {leave.status === "Pending" && (
                <div className="flex gap-2">
                  <button
                    onClick={() => handleStatusUpdate(leave._id, "Approved")}
                    className="flex-1 flex items-center justify-center gap-2 py-2.5 bg-emerald-600 text-white rounded-lg font-bold uppercase text-[9px] tracking-widest active:scale-95 transition-all"
                  >
                    <IoCheckmarkCircle size={14} /> Approve
                  </button>
                  <button
                    onClick={() => handleStatusUpdate(leave._id, "Rejected")}
                    className="flex-1 flex items-center justify-center gap-2 py-2.5 bg-rose-600 text-white rounded-lg font-bold uppercase text-[9px] tracking-widest active:scale-95 transition-all"
                  >
                    <IoCloseCircle size={14} /> Reject
                  </button>
                </div>
              )}
            </div>
          ))}
          {leaves.length === 0 && !loading && (
            <div className="py-12 text-center text-xs text-gray-500 font-medium uppercase tracking-widest">No Requests Found</div>
          )}
        </div>
      </div>
    </div>
  );
};

export default AdminLeave;
