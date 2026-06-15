import React, { useState, useEffect } from "react";
import axios from "axios";
import { useNavigate } from "react-router-dom";
import { API_BASE_URL } from "../../../config";
import { useAuth } from "../../../context/AuthContext";
import { useTheme } from "../../../context/ThemeContext";
import {
  FaTasks,
  FaLink,
  FaCalendarCheck,
  FaProjectDiagram,
  FaComments,
  FaTimes,
} from "react-icons/fa";
import UniversalComments from "../../Components/UniversalComments";
import { socket } from "../../../socket";

const EmployeeProject = () => {
  const { user } = useAuth();
  const { isDarkMode } = useTheme();
  const navigate = useNavigate();
  const [projects, setProjects] = useState([]);
  const [loading, setLoading] = useState(true);
  const [chatModalOpen, setChatModalOpen] = useState(false);
  const [selectedProjectForChat, setSelectedProjectForChat] = useState(null);

  useEffect(() => {
    const fetchProjects = async () => {
      try {
        const res = await axios.get(
          `${API_BASE_URL}/projects/employee/${user._id}`
        );
        setProjects(res.data);
        setLoading(false);
      } catch (err) {
        console.error("Error fetching projects:", err);
        setLoading(false);
      }
    };

    if (user?._id) {
      fetchProjects();
    }

    socket.on("project_comment", () => {
      fetchProjects();
    });

    return () => {
      socket.off("project_comment");
    };
  }, [user]);

  if (loading)
    return (
      <div className="p-6 text-center text-blue-400 font-bold animate-pulse">
        Loading Project Data...
      </div>
    );

  return (
    <div className={`employee-projects-main min-h-screen transition-colors duration-300 p-4 pb-10 ${isDarkMode ? "bg-slate-950 text-slate-200" : "bg-slate-50 text-gray-800"}`}>
      <div className={`mb-4 flex flex-col sm:flex-row items-start sm:items-center justify-between border-b pb-4 gap-3 sm:gap-4 ${isDarkMode ? 'border-slate-800' : 'border-gray-100'}`}>
        <div>
          <h1 className={`text-2xl sm:text-4xl font-black tracking-tight leading-tight ${isDarkMode ? 'text-blue-400' : 'text-blue-700'}`}>
            My Portfolio
          </h1>
          <p className={`mt-1 text-[10px] sm:text-sm font-bold uppercase tracking-widest italic ${isDarkMode ? 'text-slate-500' : 'text-blue-400'}`}>
            Active Directives
          </p>
        </div>
        <div className={`w-full sm:w-auto font-black uppercase text-[9px] sm:text-[10px] tracking-[0.2em] sm:tracking-[0.25em] px-6 py-3 rounded-xl sm:rounded-2xl border shadow-lg transition-all text-center ${isDarkMode ? 'bg-slate-900 border-slate-800 text-blue-400 shadow-blue-950/20' : 'bg-white border-gray-100 text-gray-400 shadow-blue-900/5'}`}>
          {projects.length} ACTIVE {projects.length === 1 || projects.length === 0 ? "NODE" : "NODES"}
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-5">
        {projects.length === 0 ? (
          <div className={`col-span-full py-20 rounded-[24px] border flex flex-col items-center justify-center text-center shadow-2xl transition-all duration-500 ${isDarkMode ? 'bg-slate-900 border-slate-800 shadow-blue-950/20' : 'bg-white border-gray-100 shadow-blue-900/5'}`}>
            <div className={`w-16 h-16 rounded-2xl flex items-center justify-center mb-4 transform -rotate-6 transition-all duration-700 ${isDarkMode ? 'bg-slate-950 border-slate-800 text-blue-500 shadow-xl' : 'bg-blue-50 text-blue-300'}`}>
              <FaProjectDiagram size={28} />
            </div>
            <p className={`text-lg font-black tracking-tight ${isDarkMode ? 'text-slate-300' : 'text-gray-400'}`}>
              Project Standby
            </p>
            <p className={`text-sm mt-2 font-medium italic ${isDarkMode ? 'text-slate-500' : 'text-gray-400'}`}>
              No active project assigned
            </p>
          </div>
        ) : (
          projects.map((item) => (
            <div
              key={item._id}
              onClick={() => navigate(`/projects/${item._id}`)}
              className={`group rounded-[20px] border transition-all duration-500 shadow-2xl overflow-hidden flex flex-col cursor-pointer active:scale-[0.98] ${isDarkMode ? 'bg-slate-900 border-slate-800 shadow-blue-950/20 hover:border-blue-900/50 hover:bg-slate-900/80' : 'bg-white border-gray-100 hover:border-blue-200 shadow-blue-900/5'}`}
            >
              {/* Header */}
              <div className="p-6 sm:p-10 pb-2">
                <div className="flex justify-between items-start mb-6 sm:mb-8">
                  <div className="min-w-0 pr-4">
                    <h3 className={`text-xl sm:text-3xl font-black transition-colors mb-2 tracking-tighter truncate ${isDarkMode ? 'text-white group-hover:text-blue-400' : 'text-gray-800 group-hover:text-blue-600'}`}>
                      {item.name}
                    </h3>
                    <div className="flex items-center gap-2 sm:gap-3 text-[8px] sm:text-[10px] font-black uppercase tracking-[0.15em] sm:tracking-[0.2em]">
                      <span className="text-gray-500 hidden xs:inline">LEAD:</span>
                      <span className={`px-2 py-0.5 sm:px-2.5 sm:py-1 rounded-lg transition-colors truncate ${isDarkMode ? 'bg-blue-900/20 text-blue-400 border border-blue-900/30' : 'bg-blue-50 text-blue-600'}`}>
                        {item.teamLead?.fullName || "Unassigned"}
                      </span>
                    </div>
                  </div>
                  <div className="flex flex-col items-end gap-3">
                    <span
                      className={`px-2.5 py-1 rounded-full text-[7px] sm:text-[9px] uppercase font-black tracking-[0.2em] border transition-all duration-300 ${item.status === "active"
                        ? (isDarkMode ? "bg-emerald-900/20 text-emerald-400 border-emerald-800/40" : "bg-emerald-50 text-emerald-600 border-emerald-100")
                        : (isDarkMode ? "bg-amber-900/20 text-amber-400 border-amber-800/40" : "bg-amber-50 text-amber-600 border-amber-100")
                        }`}
                    >
                      {item.status}
                    </span>
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        setSelectedProjectForChat(item);
                        setChatModalOpen(true);
                        axios.patch(`${API_BASE_URL}/projects/${item._id}/read-comments`, { side: "employee" });
                      }}
                      className={`relative p-2.5 sm:p-3 rounded-xl sm:rounded-2xl transition-all shadow-lg active:scale-95 cursor-pointer ${isDarkMode ? 'bg-slate-800 border-slate-700 text-blue-400 hover:text-white hover:bg-slate-700' : 'bg-gray-50 border-gray-100 text-gray-500 hover:text-blue-600'}`}
                      title="Mission Comms"
                    >
                      <FaComments size={18} className="sm:size-[20px]" />
                      {item.unreadEmployee && (
                        <span className="absolute -top-1 -right-1 w-3.5 h-3.5 bg-blue-500 border-2 border-slate-900 rounded-full animate-pulse shadow-lg"></span>
                      )}
                    </button>
                  </div>
                </div>

                <p className={`text-sm font-medium leading-relaxed italic line-clamp-2 h-12 mb-10 ${isDarkMode ? 'text-slate-400' : 'text-gray-500'}`}>
                  "{item.description}"
                </p>

                {/* Progress Bar */}
                <div className="mb-8 sm:mb-10">
                  <div className="flex flex-col sm:flex-row sm:justify-between gap-2 sm:gap-0 text-[10px] font-black text-gray-400 uppercase tracking-[0.2em] mb-4">
                    <span>MISSION COMPLETION STATUS</span>
                    <span className={`w-fit px-4 py-1 rounded-full text-blue-500 font-mono shadow-lg ${isDarkMode ? 'bg-slate-950/50 border border-slate-800' : 'bg-blue-50'}`}>
                      {Math.round(item.milestones?.reduce((acc, m) => acc + (m.progress || 0), 0) / (item.milestones?.length || 1))}%
                    </span>
                  </div>
                  <div className={`h-2 sm:h-2.5 rounded-full overflow-hidden border transition-all duration-500 shadow-inner ${isDarkMode ? 'bg-slate-950 border-slate-800' : 'bg-gray-50 border-gray-100'}`}>
                    <div
                      className="h-full bg-blue-600 rounded-full transition-all duration-1000 shadow-[0_0_12px_rgba(59,130,246,0.5)]"
                      style={{
                        width: `${Math.round(item.milestones?.reduce((acc, m) => acc + (m.progress || 0), 0) / (item.milestones?.length || 1))}%`,
                      }}
                    ></div>
                  </div>
                </div>
              </div >

              {/* Milestones List */}
              <div className={`flex-1 border-t p-6 sm:p-8 space-y-4 ${isDarkMode ? 'bg-slate-950/30 border-slate-800' : 'bg-gray-50/50 border-gray-100'}`}>
                <div className="text-[10px] font-black text-gray-400 uppercase tracking-[0.2em] mb-4 flex items-center gap-3">
                  <FaTasks className="text-blue-500 opacity-50" /> Objective Key Milestones
                </div>

                <div className="space-y-3 max-h-[300px] overflow-y-auto pr-2 custom-scrollbar">
                  {item.milestones?.map((m) => (
                    <div
                      key={m._id}
                      className={`py-6 px-6 rounded-3xl border shadow-sm hover:shadow-md transition-all ${isDarkMode ? 'bg-slate-900 border-slate-800' : 'bg-white border-gray-100'}`}
                    >
                      <div className="flex justify-between items-center mb-4">
                        <span className={`text-sm font-black tracking-tight ${isDarkMode ? 'text-white' : 'text-gray-800'}`}>
                          {m.title}
                        </span>
                        <span
                          className={`text-[9px] font-black px-3 py-1 rounded-full uppercase tracking-widest border ${m.status === "Completed"
                            ? "bg-emerald-50 text-emerald-600 border-emerald-100"
                            : m.status === "Under Review"
                              ? "bg-purple-50 text-purple-600 border-purple-100"
                              : m.status === "Rejected"
                                ? "bg-rose-50 text-rose-600 border-rose-100"
                                : (isDarkMode ? "bg-slate-800 text-slate-400 border-slate-700" : "bg-gray-100 text-gray-500 border-gray-200")
                            }`}
                        >
                          {m.status}
                        </span>
                      </div>

                      <div className="flex items-center gap-4">
                        <div className={`flex-1 h-1.5 rounded-full overflow-hidden shadow-inner ${isDarkMode ? 'bg-slate-950' : 'bg-gray-50'}`}>
                          <div
                            className={`h-full rounded-full transition-all duration-500 ${m.status === "Completed"
                              ? "bg-emerald-500"
                              : "bg-blue-600"
                              }`}
                            style={{ width: `${m.progress}%` }}
                          ></div>
                        </div>
                        <span className={`text-[11px] font-bold w-10 text-right ${isDarkMode ? 'text-white' : 'text-gray-900'}`}>
                          {m.progress}%
                        </span>
                      </div>

                      {m.link && (
                        <a
                          href={m.link}
                          target="_blank"
                          rel="noreferrer"
                          className="text-[10px] text-blue-400 flex items-center gap-1.5 hover:text-blue-300 mt-3 font-medium transition-colors"
                        >
                          <FaLink size={10} /> View Deliverable
                        </a>
                      )}
                    </div>
                  ))}
                </div>
              </div >

              {/* Footer Info */}
              <div className={`px-6 sm:px-10 py-5 sm:py-6 border-t flex flex-col xs:flex-row justify-between items-center gap-4 text-[10px] font-black uppercase tracking-[0.2em] sm:tracking-[0.25em] transition-colors duration-500 ${isDarkMode ? 'bg-slate-950/80 border-slate-800' : 'bg-gray-50 border-gray-100 text-gray-400'}`}>
                <span className={`flex items-center gap-3 ${isDarkMode ? 'text-slate-400' : 'text-gray-500'}`}>
                  <FaCalendarCheck className="text-blue-500" size={14} />
                  <span className={isDarkMode ? 'text-blue-400' : 'text-gray-800'}>{new Date(item.startDate).toLocaleDateString()}</span>
                  <span className="opacity-30">→</span>
                  <span className={isDarkMode ? 'text-blue-400' : 'text-gray-800'}>{new Date(item.endDate).toLocaleDateString()}</span>
                </span>
                <span className={`w-full xs:w-auto flex items-center justify-center gap-2 px-4 py-1.5 rounded-full border shadow-sm ${Math.ceil((new Date(item.endDate) - new Date()) / (1000 * 60 * 60 * 24)) < 7
                  ? (isDarkMode ? 'bg-rose-900/20 text-rose-500 border-rose-900/30 shadow-rose-900/20' : 'bg-rose-50 text-rose-600 border-rose-100')
                  : (isDarkMode ? 'bg-blue-900/20 text-blue-400 border-blue-900/30' : 'bg-blue-50 text-blue-600 border-blue-100')
                  }`}>
                  <span className="w-1.5 h-1.5 rounded-full bg-current animate-pulse"></span>
                  {Math.ceil((new Date(item.endDate) - new Date()) / (1000 * 60 * 60 * 24))} DAYS REMAINING
                </span>
              </div>
            </div >
          ))
        )}
      </div >

      {/* Project Chat Modal */}
      {
        chatModalOpen && selectedProjectForChat && (
          <div className="fixed inset-0 bg-slate-950/90 backdrop-blur-md flex items-start sm:items-center justify-center z-[200] p-4 animate-fadeIn overflow-y-auto">
            <div className={`w-full max-w-3xl rounded-[32px] sm:rounded-[40px] shadow-2xl border overflow-hidden flex flex-col animate-zoomIn transition-all duration-700 my-8 ${isDarkMode ? 'bg-slate-900 border-slate-800 shadow-blue-950/20' : 'bg-white border-gray-100 shadow-blue-900/5'}`}>
              <div className={`p-6 sm:p-8 border-b flex justify-between items-center transition-colors duration-300 ${isDarkMode ? 'bg-slate-950/50 border-slate-800' : 'bg-gray-50/80'}`}>
                <div className="flex items-center gap-4 sm:gap-5">
                  <div className={`w-12 h-12 sm:w-14 sm:h-14 rounded-xl sm:rounded-2xl flex items-center justify-center text-white shadow-xl shadow-blue-500/20 ${isDarkMode ? 'bg-blue-900/40 text-blue-400 border border-blue-900/30' : 'bg-blue-600'}`}>
                    <FaComments size={20} className="sm:size-[24px]" />
                  </div>
                  <div>
                    <h3 className={`text-xl sm:text-2xl font-black tracking-tighter ${isDarkMode ? 'text-white' : 'text-gray-900'}`}>Mission Comms</h3>
                    <p className={`text-[8px] sm:text-[10px] uppercase tracking-[0.2em] sm:tracking-[0.3em] font-black mt-1 ${isDarkMode ? 'text-slate-500' : 'text-gray-400'}`}>
                      Intelligence Hub
                    </p>
                  </div>
                </div>
                <button
                  onClick={() => {
                    setChatModalOpen(false);
                    setSelectedProjectForChat(null);
                  }}
                  className={`p-3 sm:p-4 rounded-[20px] shadow-lg border transition-all active:scale-95 cursor-pointer ${isDarkMode ? 'bg-slate-800 border-slate-700 text-slate-400 hover:text-white hover:bg-slate-700' : 'bg-white border-gray-100 text-gray-400 hover:text-gray-900'}`}
                >
                  <FaTimes size={16} sm:size={18} />
                </button>
              </div>
              <div className={`p-5 sm:p-8 min-h-[400px] sm:min-h-[550px] transition-colors ${isDarkMode ? 'bg-slate-900' : 'bg-white'}`}>
                <UniversalComments
                  type="project"
                  id={selectedProjectForChat._id}
                  user={user}
                />
              </div>
            </div>
          </div>
        )}
    </div >
  );
};

export default EmployeeProject;
