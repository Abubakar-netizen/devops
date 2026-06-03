import React, { useState, useEffect, useRef } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import axios from "axios";
import { API_BASE_URL } from "../../../config";
import { useToast } from "../../../context/ToastContext";
import { useAuth } from "../../../context/AuthContext";
import { useTheme } from "../../../context/ThemeContext";
import AttendenceCard from "../../../component/Attendence/AttendenceCard";
import CountdownTimer from "../../Components/CountdownTimer";
import { getOverdueString, formatDateConsistent, formatDateOnlyConsistent } from "../../../utils/dateHelpers";
import {
  FaPlay,
  FaStop,
  FaPaperPlane,
  FaProjectDiagram,
  FaLink,
  FaTimes,
  FaCheck,
} from "react-icons/fa";

const Task = () => {
  const { user } = useAuth();
  const { isDarkMode } = useTheme();
  const { showToast } = useToast();
  const location = useLocation();
  const navigate = useNavigate();
  const autoOpenRef = useRef(null);
  const [tasks, setTasks] = useState([]);
  const [projects, setProjects] = useState([]);
  const [selectedTask, setSelectedTask] = useState(null);
  const [submissionLink, setSubmissionLink] = useState("");
  const [submissionComment, setSubmissionComment] = useState("");
  const [isSubmitModalOpen, setIsSubmitModalOpen] = useState(false);
  const [taskToSubmit, setTaskToSubmit] = useState(null);
  const [counts, setCounts] = useState({
    complete: 0,
    inProgress: 0,
    pending: 0,
  });
  const [currentPage, setCurrentPage] = useState(1);
  const tasksPerPage = 20;

  useEffect(() => {
    if (user?._id) {
      fetchData();
    }
  }, [user?._id]);

  const fetchData = async () => {
    try {
      const [taskRes, projRes] = await Promise.all([
        axios.get(`${API_BASE_URL}/tasks/${user._id}`),
        axios.get(`${API_BASE_URL}/projects`),
      ]);

      // Show non-templates OR collaborative templates where the user is assigned
      const taskData = Array.isArray(taskRes.data) ? taskRes.data : [];
      setTasks(taskData.filter(t => !t.isTemplate || (t.isTemplate && t.poolType === 'collaborative')));
      setProjects(Array.isArray(projRes.data) ? projRes.data : []);

      const stats = taskData.reduce(
        (acc, t) => {
          if (t.status === "Completed") acc.complete++;
          else if (
            t.status === "In Progress" ||
            t.status === "Revision Required" ||
            t.status === "Under Review"
          )
            acc.inProgress++;
          else acc.pending++;
          return acc;
        },
        { complete: 0, inProgress: 0, pending: 0 }
      );

      setCounts(stats);

      // Handle auto-open task from notification/state
      if (location.state?.taskId && tasks.length === 0) { // Initial load
        const taskId = location.state.taskId;
        if (autoOpenRef.current !== taskId) {
          const foundTask = taskRes.data.find(t => t._id === taskId);
          if (foundTask) {
            autoOpenRef.current = taskId;
            setSelectedTask(foundTask);
            // Clear state so it doesn't re-open
            navigate(location.pathname, { replace: true, state: {} });
          }
        }
      }
    } catch (err) {
      console.error("Error fetching data:", err);
    }
  };

  const updateTaskProgress = async (taskId, progress) => {
    try {
      const res = await axios.patch(`${API_BASE_URL}/tasks/${taskId}`, {
        progress,
      });
      fetchData();
      if (selectedTask && selectedTask._id === taskId) {
        setSelectedTask(res.data);
      }
    } catch (err) {
      console.error("Error updating progress:", err);
    }
  };

  useEffect(() => {
    const ticker = setInterval(() => {
      setTasks(prevTasks => prevTasks.map(task => {
        if (task.status === "In Progress" && task.isRunning) {
          // Parse time "0h 0m 0s" and increment
          const parts = (task.time || "0h 0m 0s").match(/\d+/g);
          if (parts) {
            let [h, m, s] = parts.map(Number);
            s++;
            if (s >= 60) { m++; s = 0; }
            if (m >= 60) { h++; m = 0; }
            return { ...task, time: `${h}h ${m}m ${s}s` };
          }
        }
        return task;
      }));
    }, 1000);
    return () => clearInterval(ticker);
  }, []);

  const handleStartTask = async (taskId) => {
    try {
      await axios.post(`${API_BASE_URL}/tasks/${taskId}/start`);
      setTasks(prev => prev.map(t => t._id === taskId ? { ...t, isRunning: true, status: 'In Progress' } : t));
      showToast("Task session initiated.", "success");
    } catch (err) {
      showToast("Failed to start task session.", "error");
    }
  };

  const handleStopTask = async (taskId) => {
    try {
      await axios.post(`${API_BASE_URL}/tasks/${taskId}/stop`);
      setTasks(prev => prev.map(t => t._id === taskId ? { ...t, isRunning: false } : t));
      showToast("Task session paused.", "info");
    } catch (err) {
      showToast("Failed to stop task session.", "error");
    }
  };

  const toggleChecklistItem = async (taskId, itemIndex) => {
    try {
      const taskToUpdate = tasks.find(t => t._id === taskId);
      if (!taskToUpdate || !taskToUpdate.checklist) return;

      const updatedChecklist = [...taskToUpdate.checklist];
      updatedChecklist[itemIndex].completed = !updatedChecklist[itemIndex].completed;

      await axios.patch(`${API_BASE_URL}/tasks/${taskId}`, { checklist: updatedChecklist });

      // Update local state
      const updatedTask = { ...taskToUpdate, checklist: updatedChecklist };
      setTasks(tasks.map(t => t._id === taskId ? updatedTask : t));
      if (selectedTask && selectedTask._id === taskId) {
        setSelectedTask(updatedTask);
      }
    } catch (err) {
      console.error("Error toggling checklist item:", err);
    }
  };
  const handleClaimTask = async (taskId) => {
    try {
      await axios.post(`${API_BASE_URL}/tasks/${taskId}/claim`, {
        employeeId: user._id
      });
      showToast("Task claimed successfully! Checking your briefing.", "success");
      fetchData();
    } catch (err) {
      showToast("Failed to claim task from pool.", "error");
    }
  };

  const handleSubmitDeliverable = async () => {
    if (!submissionLink) {
      showToast(
        "Please provide a deliverable link or summary of work.",
        "warning"
      );
      return;
    }

    try {
      if (selectedTask?.subscriptionBox || selectedTask?.poolType === 'subscription') {
        // Subscription: use stopTask endpoint so stage tracking fires
        await axios.post(`${API_BASE_URL}/tasks/${selectedTask._id}/stop`, {
          action: "Complete",
          submissionLink,
          submissionComment,
          employeeId: user._id,
        });
      } else {
        await axios.patch(`${API_BASE_URL}/tasks/${selectedTask._id}`, {
          status: "Under Review",
          progress: 100,
          submissionLink: submissionLink,
          submissionComment: submissionComment,
          employeeId: user._id,
        });
      }
      fetchData();
      setSelectedTask(null);
      setTaskToSubmit(null);
      setIsSubmitModalOpen(false);
      setSubmissionLink("");
      setSubmissionComment("");
      showToast("Deliverable submitted for review.", "success");
    } catch (err) {
      console.error(err);
      showToast("Failed to submit deliverable.", "error");
    }
  };

  const getStatusStyle = (status) => {
    switch (status) {
      case "Completed":
        return isDarkMode ? "bg-emerald-900/20 text-emerald-400 border-emerald-900/40" : "bg-emerald-500/10 text-emerald-400 border border-emerald-500/20";
      case "In Progress":
        return isDarkMode ? "bg-blue-900/20 text-blue-400 border-blue-900/40" : "bg-blue-500/10 text-blue-400 border border-blue-500/20";
      case "Under Review":
        return isDarkMode ? "bg-purple-900/20 text-purple-400 border-purple-900/40" : "bg-purple-500/10 text-purple-400 border border-purple-500/20";
      case "Revision Required":
        return isDarkMode ? "bg-rose-900/20 text-rose-400 border-rose-900/40" : "bg-rose-500/10 text-rose-400 border border-rose-500/20";
      default:
        return isDarkMode ? "bg-slate-800 text-slate-500 border-slate-700" : "bg-slate-500/10 text-slate-400 border border-slate-500/20";
    }
  };

  return (
    <div className={`min-h-screen transition-all duration-500 p-4 ${isDarkMode ? "bg-slate-950 text-slate-200" : "bg-slate-50 text-gray-800"}`}>


      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
        <AttendenceCard
          title="TASKS COMPLETED"
          value={counts.complete.toString()}
          color={isDarkMode ? "bg-emerald-950/20 border-emerald-900/30 text-emerald-400" : "bg-white text-emerald-600 border border-emerald-100 shadow-xl shadow-emerald-900/5"}
        />
        <AttendenceCard
          title="ACTIVE TASKS"
          value={counts.inProgress.toString()}
          color={isDarkMode ? "bg-blue-900/20 border-blue-900/30 text-blue-400" : "bg-white text-blue-600 border border-blue-100 shadow-xl shadow-blue-900/5"}
        />
        <AttendenceCard
          title="PENDING TASKS"
          value={counts.pending.toString()}
          color={isDarkMode ? "bg-amber-950/20 border-amber-800/20 text-yellow-500" : "bg-white text-amber-600 border border-amber-100 shadow-xl shadow-amber-900/5"}
        />
      </div>

      <div className={`rounded-[24px] border overflow-hidden shadow-2xl transition-all duration-500 ${isDarkMode ? 'bg-slate-900 border-slate-800 shadow-blue-950/20' : 'bg-white border-gray-100 shadow-blue-900/5'}`}>
        {/* Desktop Table View */}
        <div className="hidden md:block overflow-x-auto">
          <table className="w-full text-[10px]">
            <thead className={`${isDarkMode ? 'bg-slate-950' : 'bg-indigo-600'} text-white font-black capitalize text-[8px] tracking-[0.2em] border-b ${isDarkMode ? 'border-slate-800' : 'border-indigo-500'}`}>
              <tr>
                <th className="px-3 py-5 text-left">TASK TITLE</th>
                <th className="px-3 py-5 text-left">DUE DATE</th>
                <th className="px-3 py-5 text-left">PROJECT</th>
                <th className="px-3 py-5 text-center">PROGRESS</th>
                <th className="px-3 py-5 text-center">TIMER</th>
                <th className="px-3 py-5 text-center">STATUS</th>
                <th className="px-3 py-5 text-center">ACTIONS</th>
              </tr>
            </thead>

            <tbody className={`divide-y ${isDarkMode ? 'divide-slate-800/50' : 'divide-gray-50'}`}>
              {tasks.length > 0 ? (
                tasks
                  .slice((currentPage - 1) * tasksPerPage, currentPage * tasksPerPage)
                  .map((task) => (
                    <tr
                      key={task._id}
                      className={`transition duration-300 ${isDarkMode ? 'hover:bg-slate-800/40' : 'hover:bg-indigo-500/5'}`}
                    >
                      <td className="px-3 py-5">
                        <div className={`font-black text-xs tracking-tight ${isDarkMode ? 'text-white' : 'text-gray-800'}`}>{task.title}</div>
                      </td>

                      <td className="px-3 py-5">
                        <div className="flex flex-col gap-1">
                          <div className="text-[8px] text-gray-400 capitalize font-black tracking-widest">
                            {task.date ? formatDateConsistent(task.date) : "-"}
                          </div>
                          {(() => {
                            if (task.status === "Completed" || task.status === "Under Review" || task.status === "Late Submission") {
                              return null;
                            }

                            if (task.overdueTime) {
                              return (
                                <span className="text-[7.5px] font-black w-max text-rose-500 capitalize tracking-tighter bg-rose-500/10 px-2 py-0.5 rounded-md border border-rose-500/20">
                                  late by {task.overdueTime}
                                </span>
                              );
                            }

                            const overdueStr = getOverdueString(task);
                            if (overdueStr) {
                              return (
                                <span className="text-[7.5px] font-black w-max text-rose-500 capitalize tracking-tighter bg-rose-500/10 px-2 py-0.5 rounded-md border border-rose-500/20">
                                  late by {overdueStr}
                                </span>
                              );
                            }
                            return <CountdownTimer targetDate={task.date} />;
                          })()}
                        </div>
                      </td>

                      <td className="px-3 py-5">
                        <div className="flex items-center gap-2 text-gray-400">
                          <FaProjectDiagram className="text-blue-500 opacity-50" />
                          <span className="font-bold capitalize text-[8px] tracking-widest">
                            {projects.find((p) => p._id === task.project)?.name ||
                              "Direct Objective"}
                          </span>
                        </div>
                      </td>

                      <td className="px-3 py-5">
                        <div className="flex items-center gap-4 justify-center">
                          <div className={`w-24 h-1.5 rounded-full overflow-hidden ${isDarkMode ? 'bg-slate-950' : 'bg-gray-100'}`}>
                            <div
                              className="h-full bg-blue-600 rounded-full"
                              style={{ width: `${task.progress || 0}%` }}
                            ></div>
                          </div>
                          <span className={`text-[9px] font-black w-10 ${isDarkMode ? 'text-slate-300' : 'text-gray-900'}`}>
                            {task.progress || 0}%
                          </span>
                        </div>
                      </td>

                      <td className={`px-3 py-5 text-center font-mono font-bold ${isDarkMode ? 'text-blue-400' : 'text-indigo-400'}`}>
                        <div className="relative inline-flex items-center justify-center">
                          {task.isRunning && (
                            <svg className="absolute w-12 h-12 animate-spin-slow">
                              <circle
                                cx="24" cy="24" r="20"
                                fill="none"
                                stroke="currentColor"
                                strokeWidth="2"
                                strokeDasharray="30 150"
                                className="text-blue-500/30"
                              />
                            </svg>
                          )}
                          <span className={task.isRunning ? "animate-pulse" : ""}>
                            {task.time || "0h 0m 0s"}
                          </span>
                        </div>
                      </td>

                      <td className="px-3 py-5 text-center">
                        <span
                          className={`px-2 py-0.5 rounded-full text-[8.5px] font-black capitalize border tracking-tight ${getStatusStyle(
                            task.status
                          )}`}
                        >
                          {task.status}
                        </span>
                        {task.revisionCount > 0 && (
                          <span className={`block mt-1 px-2 py-0.5 rounded-md text-[6.5px] font-black capitalize tracking-wider border w-max mx-auto ${isDarkMode ? 'bg-rose-900/20 text-rose-400 border-rose-800/40' : 'bg-rose-50 text-rose-600 border-rose-100'}`}>
                            REV {task.revisionCount}
                          </span>
                        )}
                      </td>

                      <td className="px-3 py-5 text-center">
                        <div className="flex justify-center gap-3">
                          {task.status !== "Completed" && task.status !== "Under Review" && (
                            task.status === "In Progress" ? (
                              <button
                                onClick={() => handleStopTask(task._id)}
                                className="p-2 rounded-xl bg-rose-500 text-white border-none cursor-pointer hover:bg-rose-600 animate-pulse transition-all active:scale-95 shadow-lg shadow-rose-500/20"
                                title="Pause Intelligence Gathering"
                              >
                                <FaStop size={10} />
                              </button>
                            ) : (
                              <button
                                onClick={() => handleStartTask(task._id)}
                                className="p-2 rounded-xl bg-emerald-500 text-white border-none cursor-pointer hover:bg-emerald-600 transition-all active:scale-95 shadow-lg shadow-emerald-500/20"
                                title="Initiate Mission"
                              >
                                <FaPlay size={10} />
                              </button>
                            )
                          )}

                          {(task.status === "In Progress" || task.status === "Revision Required") && (
                            <button
                              onClick={() => {
                                setTaskToSubmit(task);
                                setIsSubmitModalOpen(true);
                              }}
                              className={`p-2 rounded-xl border transition-all active:scale-95 cursor-pointer shadow-lg ${isDarkMode ? 'bg-slate-800 border-slate-700 text-blue-400 hover:text-white hover:bg-blue-600' : 'bg-blue-50 border-blue-100 text-blue-600 hover:bg-blue-600 hover:text-white'}`}
                              title="Deploy for Audit"
                            >
                              <FaPaperPlane size={10} />
                            </button>
                          )}

                          <button
                            onClick={() => setSelectedTask(task)}
                            className={`px-4 py-1.5 rounded-xl text-[9px] font-black transition-all shadow-lg capitalize tracking-widest cursor-pointer active:scale-95 border ${isDarkMode ? 'bg-blue-600 border-blue-500 text-white hover:bg-blue-500' : 'bg-blue-600 border-blue-700 text-white hover:bg-blue-700'}`}
                          >
                            BRIEFING
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))
              ) : (
                <tr>
                  <td
                    colSpan="7"
                    className="px-5 py-20 text-center text-slate-500 italic"
                  >
                    No Task Assigned
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        {/* Mobile Card View */}
        <div className="md:hidden p-4 space-y-4">
          {tasks.length > 0 ? (
            tasks
              .slice((currentPage - 1) * tasksPerPage, currentPage * tasksPerPage)
              .map((task) => (
                <div key={task._id} className={`rounded-[20px] p-5 border transition-all duration-300 ${isDarkMode ? 'bg-slate-950/40 border-slate-800' : 'bg-white border-gray-100 shadow-sm'}`}>
                  <div className="flex justify-between items-start mb-4">
                    <h3 className={`font-black text-sm tracking-tight ${isDarkMode ? 'text-white' : 'text-gray-800'}`}>{task.title}</h3>
                    <span className={`px-2 py-0.5 rounded-full text-[8px] font-black capitalize border tracking-tight ${getStatusStyle(task.status)}`}>
                      {task.status}
                    </span>
                  </div>

                  <div className="space-y-4">
                    <div className="flex justify-between items-center text-[8px] font-black capitalize tracking-widest text-gray-500">
                      <span>Project</span>
                      <span className={isDarkMode ? 'text-slate-300' : 'text-gray-700'}>
                        {projects.find((p) => p._id === task.project)?.name || "Direct Objective"}
                      </span>
                    </div>

                    <div className="flex justify-between items-center text-[8px] font-black capitalize tracking-widest text-gray-500">
                      <span>Due Date</span>
                      <div className="text-right">
                        <div className={isDarkMode ? 'text-slate-300' : 'text-gray-700'}>
                          {task.date ? formatDateOnlyConsistent(task.date) : "-"}
                        </div>
                        {task.status !== "Completed" && task.status !== "Under Review" && <CountdownTimer targetDate={task.date} />}
                      </div>
                    </div>

                    <div className="space-y-2">
                      <div className="flex justify-between items-center">
                        <span className="text-[8px] font-black capitalize tracking-widest text-gray-500">Progress</span>
                        <span className="text-[10px] font-black text-blue-600">{task.progress || 0}%</span>
                      </div>
                      <div className={`w-full h-1.5 rounded-full overflow-hidden ${isDarkMode ? 'bg-slate-950' : 'bg-gray-100'}`}>
                        <div
                          className="h-full bg-blue-600 rounded-full"
                          style={{ width: `${task.progress || 0}%` }}
                        ></div>
                      </div>
                    </div>

                    <div className="flex justify-between items-center">
                      <span className="text-[8px] font-black capitalize tracking-widest text-gray-500">Time Spent</span>
                      <span className={`text-[10px] font-mono font-bold ${isDarkMode ? 'text-blue-400' : 'text-indigo-400'}`}>{task.time || "0h 0m 0s"}</span>
                    </div>

                    <div className="flex gap-3 pt-2">
                      <button
                        onClick={() => setSelectedTask(task)}
                        className={`flex-1 py-3 rounded-xl text-[9px] font-black capitalize tracking-widest transition-all active:scale-95 border ${isDarkMode ? 'bg-blue-600 border-blue-500 text-white' : 'bg-blue-600 border-blue-700 text-white'}`}
                      >
                        Briefing
                      </button>
                      {(task.status === "In Progress" || task.status === "Revision Required") && (
                        <button
                          onClick={() => {
                            setTaskToSubmit(task);
                            setIsSubmitModalOpen(true);
                          }}
                          className={`flex-1 py-3 rounded-xl border text-[9px] font-black capitalize tracking-widest transition-all active:scale-95 ${isDarkMode ? 'bg-slate-800 border-slate-700 text-blue-400 shadow-lg shadow-blue-900/20' : 'bg-blue-50 border-blue-100 text-blue-600'}`}
                        >
                          Submit
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              ))
          ) : (
            <div className="py-12 text-center text-slate-500 italic text-xs">No Task Assigned</div>
          )}
        </div>
      {/* Container below will be closed by the original closing tag after pagination */}


        {/* Pagination */}
        {tasks.length > tasksPerPage && (
          <div className={`px-4 py-3 flex items-center justify-between border-t ${isDarkMode ? 'border-slate-800 bg-slate-900/50' : 'border-gray-100 bg-gray-50/30'}`}>
            <div className="flex flex-1 justify-between sm:hidden">
              <button
                disabled={currentPage === 1}
                onClick={() => setCurrentPage(prev => Math.max(prev - 1, 1))}
                className={`relative inline-flex items-center px-4 py-2 border text-xs font-black rounded-xl transition-all ${isDarkMode ? 'border-slate-700 text-slate-400 bg-slate-800' : 'border-gray-100 text-gray-500 bg-white'} disabled:opacity-50`}
              >
                Previous
              </button>
              <button
                disabled={currentPage === Math.ceil(tasks.length / tasksPerPage)}
                onClick={() => setCurrentPage(prev => Math.min(prev + 1, Math.ceil(tasks.length / tasksPerPage)))}
                className={`relative ml-3 inline-flex items-center px-4 py-2 border text-xs font-black rounded-xl transition-all ${isDarkMode ? 'border-slate-700 text-slate-400 bg-slate-800' : 'border-gray-100 text-gray-500 bg-white'} disabled:opacity-50`}
              >
                Next
              </button>
            </div>
            <div className="hidden sm:flex sm:flex-1 sm:items-center sm:justify-between">
              <div>
                <p className={`text-[10px] font-black capitalize tracking-widest ${isDarkMode ? 'text-slate-500' : 'text-gray-400'}`}>
                  Showing <span className="text-blue-500">{(currentPage - 1) * tasksPerPage + 1}</span> to <span className="text-blue-500">{Math.min(currentPage * tasksPerPage, tasks.length)}</span> of <span className="text-blue-500">{tasks.length}</span> results
                </p>
              </div>
              <div>
                <nav className="isolate inline-flex -space-x-px rounded-md shadow-sm gap-2" aria-label="Pagination">
                  <button
                    disabled={currentPage === 1}
                    onClick={() => setCurrentPage(prev => Math.max(prev - 1, 1))}
                    className={`relative inline-flex items-center px-2 py-1.5 rounded-xl border transition-all active:scale-95 ${isDarkMode ? 'bg-slate-800 border-slate-700 text-slate-400 hover:text-white' : 'bg-white border-gray-100 text-gray-400 hover:bg-gray-50'} disabled:opacity-50`}
                  >
                    <span className="sr-only">Previous</span>
                    <FaTimes className="rotate-45" size={10} /> {/* Using custom arrow logic or FaIcons */}
                  </button>
                  {Array.from({ length: Math.ceil(tasks.length / tasksPerPage) }, (_, i) => i + 1).map((number) => (
                    <button
                      key={number}
                      onClick={() => setCurrentPage(number)}
                      className={`relative inline-flex items-center px-3 py-1 text-[10px] font-black rounded-xl transition-all active:scale-95 border ${currentPage === number
                        ? 'z-10 bg-blue-600 border-blue-500 text-white shadow-lg'
                        : isDarkMode ? 'bg-slate-800 border-slate-700 text-slate-400 hover:text-white' : 'bg-white border-gray-100 text-gray-400 hover:bg-gray-50'
                        }`}
                    >
                      {number}
                    </button>
                  ))}
                  <button
                    disabled={currentPage === Math.ceil(tasks.length / tasksPerPage)}
                    onClick={() => setCurrentPage(prev => Math.min(prev + 1, Math.ceil(tasks.length / tasksPerPage)))}
                    className={`relative inline-flex items-center px-2 py-1.5 rounded-xl border transition-all active:scale-95 ${isDarkMode ? 'bg-slate-800 border-slate-700 text-slate-400 hover:text-white' : 'bg-white border-gray-100 text-gray-400 hover:bg-gray-50'} disabled:opacity-50`}
                  >
                    <span className="sr-only">Next</span>
                    <FaCheck className="opacity-0 w-0 h-0" /> {/* Placeholder for icon */}
                    <div className="font-black text-[10px] tracking-widest px-1">NEXT</div>
                  </button>
                </nav>
              </div>
            </div>
          </div>
        )}
      </div>

      {
        selectedTask && (
          <div className="fixed inset-0 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center z-[110] p-4 animate-fadeIn" onClick={() => setSelectedTask(null)}>
            <div className={`w-full max-w-2xl rounded-[24px] shadow-2xl border overflow-hidden flex flex-col h-[60vh] animate-zoomIn transition-all duration-500 ${isDarkMode ? "bg-slate-900 border-slate-800" : "bg-white border-gray-100"}`} onClick={(e) => e.stopPropagation()}>
              <div className={`p-4 border-b flex justify-between items-center transition-colors duration-300 ${isDarkMode ? 'bg-slate-950/50 border-slate-800' : 'bg-blue-600 text-white'}`}>
                <div className="flex items-center gap-4">
                  <div className={`w-12 h-12 rounded-[16px] flex items-center justify-center text-xl font-black shadow-2xl ${isDarkMode ? 'bg-blue-900/40 text-blue-400 border border-blue-900/30' : 'bg-white/20 text-white'}`}>
                    {selectedTask.title.charAt(0)}
                  </div>
                  <div>
                    <div className="flex items-center gap-2 mb-1">
                      <p className={`text-[8px] font-black capitalize tracking-[0.3em] ${isDarkMode ? 'text-blue-500' : 'text-white/70'}`}>TASK INFORMATION</p>
                      {selectedTask.client && (
                        <span className={`px-2 py-0.5 rounded-full text-[7px] font-black capitalize tracking-widest ${isDarkMode ? 'bg-blue-900/30 text-blue-400' : 'bg-white/20 text-white border border-white/30'}`}>
                          {selectedTask.client.companyName}
                        </span>
                      )}
                    </div>
                    <h2 className="text-lg font-black tracking-tighter">{selectedTask.title}</h2>
                  </div>
                </div>
                <button
                  onClick={() => setSelectedTask(null)}
                  className={`p-2 rounded-xl transition-all active:scale-95 cursor-pointer ${isDarkMode ? 'bg-slate-800 text-slate-400 hover:text-white border border-slate-700' : 'bg-white/20 text-white hover:bg-white/30'}`}
                >
                  <FaTimes size={14} />
                </button>
              </div>

              <div className="p-4 space-y-4 overflow-y-auto custom-scrollbar">
                <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
                  <div className={`p-3 rounded-[16px] border transition-all ${isDarkMode ? 'bg-slate-950/50 border-slate-800' : 'bg-gray-50 border-gray-100'}`}>
                    <p className="text-[8px] font-black text-slate-500 capitalize tracking-widest mb-1">STATUS</p>
                    <div className="flex items-center gap-2">
                      <span className={`px-3 py-1 rounded-full text-[9px] font-black capitalize border tracking-widest shadow-sm transition-all h-max ${getStatusStyle(selectedTask.status)}`}>
                        {selectedTask.status}
                      </span>
                    </div>
                  </div>
                  <div className={`p-3 rounded-[16px] border transition-all ${isDarkMode ? 'bg-slate-950/50 border-slate-800' : 'bg-gray-50 border-gray-100'}`}>
                    <p className="text-[8px] font-black text-slate-500 capitalize tracking-widest mb-1">TIMER</p>
                    <p className={`text-lg font-black font-mono ${isDarkMode ? 'text-blue-400' : 'text-blue-600'}`}>{selectedTask.time || "0h 0m 0s"}</p>
                  </div>
                  <div className={`p-3 rounded-[16px] border transition-all ${isDarkMode ? 'bg-slate-950/50 border-slate-800' : 'bg-gray-50 border-gray-100'}`}>
                    <p className="text-[8px] font-black text-slate-500 capitalize tracking-widest mb-1">OVERDUE</p>
                    {(selectedTask.overdueTime || getOverdueString(selectedTask)) ? (
                      <span className="px-2 py-0.5 bg-rose-500/10 text-rose-500 text-[8px] font-black capitalize rounded-lg border border-rose-500/20 block w-fit">
                        {selectedTask.overdueTime || getOverdueString(selectedTask)}
                      </span>
                    ) : (
                      <span className="px-2 py-0.5 bg-emerald-500/10 text-emerald-500 text-[8px] font-black capitalize rounded-lg border border-emerald-500/20 block w-fit">
                        ON TIME
                      </span>
                    )}
                  </div>
                  <div className={`p-3 rounded-[16px] border transition-all ${isDarkMode ? 'bg-slate-950/50 border-slate-800' : 'bg-gray-50 border-gray-100'}`}>
                    <p className="text-[8px] font-black text-slate-500 capitalize tracking-widest mb-1">IMPACT</p>
                    <p className={`text-lg font-black ${isDarkMode ? 'text-amber-500' : 'text-amber-600'}`}>{selectedTask.weightage || 0}%</p>
                  </div>
                </div>

                {selectedTask.feedback && (
                  <div className={`p-3 rounded-[16px] border transition-all ${isDarkMode ? 'bg-rose-900/10 border-rose-900/30' : 'bg-rose-50 border-rose-100'}`}>
                    <p className="text-[8px] font-black text-rose-500 capitalize tracking-widest mb-1">REVIEW FEEDBACK</p>
                    <p className={`text-xs italic font-medium leading-relaxed ${isDarkMode ? 'text-rose-400/80' : 'text-rose-700'}`}>"{selectedTask.feedback}"</p>
                  </div>
                )}

                <div className="space-y-4">
                  <div className="flex justify-between items-center px-2">
                    <p className="text-[9px] font-black text-slate-500 capitalize tracking-widest">TASK PROGRESS</p>
                    <span className={`text-[11px] font-black px-4 py-1 rounded-full ${isDarkMode ? 'bg-blue-900/40 text-blue-400' : 'bg-blue-50 text-blue-600'}`}>{selectedTask.progress || 0}%</span>
                  </div>
                  <div className="relative pt-2">
                    <input
                      type="range" min="0" max="100"
                      value={selectedTask.progress || 0}
                      onChange={(e) => setSelectedTask({ ...selectedTask, progress: parseInt(e.target.value) })}
                      onMouseUp={(e) => updateTaskProgress(selectedTask._id, parseInt(e.target.value))}
                      onTouchEnd={(e) => updateTaskProgress(selectedTask._id, parseInt(e.target.value))}
                      className={`w-full h-2 rounded-lg appearance-none cursor-pointer accent-blue-600 ${isDarkMode ? 'bg-slate-950' : 'bg-slate-200'}`}
                    />
                    <div className="flex justify-between mt-2 text-[9px] font-black text-slate-600 capitalize tracking-tighter">
                      <span>Started</span>
                      <span>In Progress</span>
                      <span>Ready for Review</span>
                    </div>
                  </div>
                </div>

                <div className={`p-6 rounded-[24px] border transition-all ${isDarkMode ? 'bg-slate-950/50 border-slate-800' : 'bg-gray-50 border-gray-100'}`}>
                  <p className="text-[9px] font-black text-slate-500 capitalize tracking-widest mb-3">TASK DESCRIPTION</p>
                  <p className={`text-sm leading-relaxed font-medium italic ${isDarkMode ? 'text-slate-400' : 'text-slate-600'}`}>"{selectedTask.description}"</p>
                </div>

                {selectedTask.checklist && selectedTask.checklist.length > 0 && (() => {
                  const myChecklist = selectedTask.poolType === 'collaborative'
                    ? selectedTask.checklist.filter(item => {
                      const aId = item.assignedTo?._id || item.assignedTo;
                      return aId && aId.toString() === user._id.toString();
                    }) : selectedTask.poolType === 'subscription'
                    ? selectedTask.checklist.filter(item => item.status && item.status !== 'pending')
                    : selectedTask.checklist;

                  if ((selectedTask.poolType === 'collaborative' || selectedTask.poolType === 'subscription') && myChecklist.length === 0) return null;

                  return (
                    <div className={`p-6 rounded-[24px] border transition-all ${isDarkMode ? 'bg-slate-950/50 border-slate-800' : 'bg-gray-50 border-gray-100'}`}>
                      <p className="text-[9px] font-black text-slate-500 capitalize tracking-widest mb-3">TASK CHECKLIST</p>
                      <div className="space-y-3">
                        {myChecklist.map((item) => {
                          const originalIdx = selectedTask.checklist.indexOf(item);
                          const isOverdue = item.status === 'overdue';
                          return (
                            <div
                              key={originalIdx}
                              onClick={() => toggleChecklistItem(selectedTask._id, originalIdx)}
                              className={`flex items-start gap-3 p-3 rounded-xl border cursor-pointer transition-all hover:scale-[1.01] active:scale-[0.99] group ${item.completed
                                ? (isDarkMode ? 'bg-emerald-900/10 border-emerald-900/30' : 'bg-emerald-50 border-emerald-100')
                                : isOverdue
                                ? (isDarkMode ? 'bg-rose-900/10 border-rose-900/40 hover:border-rose-700' : 'bg-rose-50 border-rose-200 hover:border-rose-300')
                                : (isDarkMode ? 'bg-slate-900/50 border-slate-800 hover:border-slate-700' : 'bg-white border-gray-200 hover:border-blue-200')
                                }`}
                            >
                              <div className={`mt-0.5 w-5 h-5 rounded-md border flex items-center justify-center transition-all ${item.completed
                                ? 'bg-emerald-500 border-emerald-500 text-white'
                                : isOverdue
                                ? 'border-rose-400 group-hover:border-rose-500 bg-rose-50'
                                : (isDarkMode ? 'border-slate-600 group-hover:border-blue-500' : 'border-gray-300 group-hover:border-blue-400')
                                }`}>
                                {item.completed && <FaCheck size={10} />}
                              </div>
                              <div className="flex flex-col">
                                <span className={`text-[11px] font-bold leading-relaxed transition-all ${item.completed
                                  ? (isDarkMode ? 'text-emerald-400/70 line-through decoration-emerald-500/30' : 'text-emerald-700/70 line-through decoration-emerald-500/30')
                                  : isOverdue ? 'text-rose-600 dark:text-rose-400'
                                  : (isDarkMode ? 'text-slate-300' : 'text-gray-700')
                                  }`}>
                                  {item.text}
                                </span>
                                {isOverdue && !item.completed && <span className="text-[8px] font-black capitalize text-rose-500 tracking-widest mt-1">Status: Overdue</span>}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  );
                })()}




                {selectedTask.status !== "Completed" && selectedTask.status !== "Under Review" && (
                  <div className={`pt-8 border-t space-y-6 ${isDarkMode ? 'border-slate-800' : 'border-gray-100'}`}>
                    <div className="space-y-3">
                      <label className="text-[10px] font-black text-slate-500 capitalize tracking-[0.2em] ml-2 block">DELIVERABLE LINK (URL)</label>
                      <div className="relative">
                        <FaLink className="absolute left-6 top-1/2 -translate-y-1/2 text-blue-500 opacity-50" />
                        <input
                          type="text" placeholder="https://deployable-ref.link/..."
                          className={`w-full px-14 py-5 rounded-[20px] border font-bold outline-none transition-all shadow-xl ${isDarkMode ? 'bg-slate-950 border-slate-800 text-white focus:border-blue-900 placeholder:text-slate-700' : 'bg-white border-gray-100 text-gray-800 focus:ring-4 focus:ring-blue-50'}`}
                          value={submissionLink}
                          onChange={(e) => setSubmissionLink(e.target.value)}
                        />
                      </div>
                    </div>
                    <button
                      onClick={handleSubmitDeliverable}
                      className="w-full py-5 bg-blue-600 text-white font-black capitalize text-[10px] tracking-[0.4em] rounded-[24px] shadow-2xl shadow-blue-900/40 hover:bg-blue-700 active:scale-95 transition-all cursor-pointer border-none"
                    >
                      {selectedTask.subscriptionBox
                        ? `COMPLETE SUBSCRIPTION TASK`
                        : 'SUBMIT FOR REVIEW'}
                    </button>
                  </div>
                )}

                {(selectedTask.status === "Under Review" || selectedTask.status === "Completed") && selectedTask.submissionLink && (
                  <div className={`p-6 rounded-[24px] border transition-all ${isDarkMode ? 'bg-emerald-900/10 border-emerald-900/20' : 'bg-emerald-50 border-emerald-100'}`}>
                    <p className={`text-[9px] font-black capitalize tracking-widest mb-3 ${isDarkMode ? 'text-emerald-500' : 'text-emerald-600'}`}>SUBMITTED DELIVERABLE</p>
                    <a
                      href={selectedTask.submissionLink} target="_blank" rel="noreferrer"
                      className={`text-xs font-black break-all flex items-center gap-3 transition-colors ${isDarkMode ? 'text-emerald-400 hover:text-emerald-300' : 'text-emerald-700 hover:text-emerald-800'}`}
                    >
                      <FaLink size={14} /> VIEW DELIVERABLE
                    </a>
                    {selectedTask.submissionComment && (
                      <div className={`mt-4 p-4 rounded-xl border ${isDarkMode ? 'bg-slate-900/50 border-slate-800' : 'bg-white border-emerald-100'}`}>
                        <p className="text-[8px] font-black text-slate-500 capitalize tracking-widest mb-2">SUBMISSION NOTES</p>
                        <p className={`text-xs leading-relaxed font-medium italic ${isDarkMode ? 'text-slate-300' : 'text-emerald-900'}`}>{selectedTask.submissionComment}</p>
                      </div>
                    )}
                  </div>
                )}
              </div>

              <div className={`p-4 border-t flex justify-center transition-colors ${isDarkMode ? 'bg-slate-950/50 border-slate-800' : 'bg-gray-50/50'}`}>
                <button
                  onClick={() => setSelectedTask(null)}
                  className={`text-[8px] font-black capitalize tracking-[0.4em] transition-colors py-2 px-8 rounded-xl ${isDarkMode ? 'text-slate-500 hover:text-white hover:bg-slate-800' : 'text-slate-400 hover:text-slate-900 hover:bg-gray-200'}`}
                >
                  ACKNOWLEDGE & CLOSE
                </button>
              </div>
            </div>
          </div>
        )
      }

      {/* Dedicated Submission Modal */}
      {
        isSubmitModalOpen && taskToSubmit && (
          <div className="fixed inset-0 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center z-[120] p-4 animate-fadeIn">
            <div className={`w-full max-w-xl rounded-[24px] shadow-2xl border overflow-hidden flex flex-col h-[60vh] animate-zoomIn transition-all duration-500 ${isDarkMode ? 'bg-slate-900 border-slate-800' : 'bg-white border-gray-100'}`} onClick={(e) => e.stopPropagation()}>
              <div className={`p-4 border-b flex justify-between items-center transition-colors duration-300 ${isDarkMode ? 'bg-slate-950/50 border-slate-800' : 'bg-blue-600 text-white'}`}>
                <div>
                  <p className={`text-[8px] font-black capitalize tracking-[0.3em] mb-1 ${isDarkMode ? 'text-blue-500' : 'text-white/70'}`}>TASK SUBMISSION</p>
                  <h2 className="text-lg font-black tracking-tighter">Submit Task Deliverable</h2>
                </div>
                <button
                  onClick={() => { setIsSubmitModalOpen(false); setTaskToSubmit(null); }}
                  className={`p-2 rounded-xl transition-all active:scale-95 cursor-pointer ${isDarkMode ? 'bg-slate-800 text-slate-400 hover:text-white border border-slate-700' : 'bg-white/20 text-white hover:bg-white/30'}`}
                >
                  <FaTimes size={14} />
                </button>
              </div>

              <div className="p-4 space-y-4 overflow-y-auto custom-scrollbar flex-1">
                <div className={`p-4 rounded-[20px] border transition-all ${isDarkMode ? 'bg-blue-900/10 border-blue-900/30' : 'bg-blue-50/50 border-blue-100'}`}>
                  <p className="text-[8px] font-black text-blue-500 capitalize tracking-widest mb-1">TASK TITLE</p>
                  <div className="flex items-center gap-3">
                    <div className={`w-10 h-10 rounded-lg flex items-center justify-center ${isDarkMode ? 'bg-blue-900/40 text-blue-400' : 'bg-blue-600 text-white'}`}>
                      <FaProjectDiagram size={16} />
                    </div>
                    <p className={`text-lg font-black tracking-tight ${isDarkMode ? 'text-slate-100' : 'text-gray-800'}`}>{taskToSubmit.title}</p>
                  </div>
                </div>

                <div className="space-y-2">
                  <label className="text-[8px] font-black text-slate-500 capitalize tracking-[0.2em] ml-1 block">DELIVERABLE LINK (URL)</label>
                  <div className="relative">
                    <FaLink className="absolute left-4 top-1/2 -translate-y-1/2 text-blue-500 opacity-50" />
                    <input
                      type="text" placeholder="https://deployable-ref.link/..."
                      className={`w-full px-10 py-3 rounded-[16px] border font-black outline-none transition-all shadow-xl text-xs ${isDarkMode ? 'bg-slate-950 border-slate-800 text-white focus:border-blue-900 placeholder:text-slate-700' : 'bg-white border-gray-100 text-gray-800 focus:ring-4 focus:ring-blue-50'}`}
                      value={submissionLink}
                      onChange={(e) => setSubmissionLink(e.target.value)}
                      autoFocus
                    />
                  </div>
                </div>

                <div className="space-y-2">
                  <label className="text-[8px] font-black text-slate-500 capitalize tracking-[0.2em] ml-1 block">SUBMISSION NOTES</label>
                  <textarea
                    placeholder="Provide additional context..."
                    className={`w-full px-4 py-3 rounded-[16px] border font-black outline-none transition-all shadow-xl resize-none text-xs ${isDarkMode ? 'bg-slate-950 border-slate-800 text-white focus:border-blue-900 placeholder:text-slate-700' : 'bg-white border-gray-100 text-gray-800 focus:ring-4 focus:ring-blue-50'}`}
                    rows="2"
                    value={submissionComment}
                    onChange={(e) => setSubmissionComment(e.target.value)}
                  />
                </div>

                <button
                  onClick={async () => {
                    if (!submissionLink) {
                      showToast("Please provide a deliverable link or summary of work.", "warning");
                      return;
                    }
                    try {
                      if (taskToSubmit?.subscriptionMaster) {
                        await axios.post(`${API_BASE_URL}/tasks/${taskToSubmit._id}/stop`, {
                          action: "Complete",
                          submissionLink,
                          submissionComment,
                          employeeId: user._id,
                        });
                      } else {
                        await axios.patch(`${API_BASE_URL}/tasks/${taskToSubmit._id}`, {
                          status: "Under Review",
                          progress: 100,
                          submissionLink: submissionLink,
                          submissionComment: submissionComment,
                          employeeId: user._id,
                        });
                      }
                      fetchData();
                      setIsSubmitModalOpen(false);
                      setTaskToSubmit(null);
                      setSubmissionLink("");
                      showToast("Deliverable submitted for review.", "success");
                    } catch (err) {
                      showToast("Failed to submit deliverable.", "error");
                    }
                  }}
                  className="w-full py-4 bg-blue-600 text-white font-black capitalize text-[9px] tracking-[0.4em] rounded-[16px] shadow-2xl shadow-blue-900/40 hover:bg-blue-700 active:scale-95 transition-all cursor-pointer border-none"
                >
                  {taskToSubmit?.subscriptionMaster
                    ? `PROCEED TO NEXT STAGE`
                    : 'SUBMIT TASK'}
                </button>
              </div>
            </div>
          </div>
        )
      }
    </div>
  );
};

export default Task;
