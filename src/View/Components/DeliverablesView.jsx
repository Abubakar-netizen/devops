import React, { useState } from "react";
import axios from "axios";
import { API_BASE_URL } from "../../config";
import { useTheme } from "../../context/ThemeContext";
import { useToast } from "../../context/ToastContext";
import { useConfirm } from "../../context/ConfirmContext";
import { FaPlus, FaEdit, FaTrash, FaLink, FaTasks, FaPercentage, FaBuilding, FaUsers, FaTimes, FaArrowRight, FaArrowLeft } from "react-icons/fa";

const DeliverablesView = ({
  project,
  user,
  isAdmin,
  isProjectLead,
  isDeptLead,
  leadingDeptIds,
  activeDeptId,
  visibleTasks,
  fetchProjectDetails,
  openAddTaskModal,
  openReviewModal,
  openEditTaskModal,
  handleDeleteTask,
  employees,
  departments
}) => {
  const { isDarkMode } = useTheme();
  const { showToast } = useToast();
  const { confirm } = useConfirm();

  // Deliverable Modal State
  const [showDelivModal, setShowDelivModal] = useState(false);
  const [isDelivEdit, setIsDelivEdit] = useState(false);
  const [editingDelivId, setEditingDelivId] = useState(null);
  const [delivForm, setDelivForm] = useState({ title: "", description: "", departments: [] });

  // Milestone Modal State
  const [showMsModal, setShowMsModal] = useState(false);
  const [isMsEdit, setIsMsEdit] = useState(false);
  const [editingMsId, setEditingMsId] = useState(null);
  const [activeDelivIdForMs, setActiveDelivIdForMs] = useState(null);
  const [msForm, setMsForm] = useState({ title: "", description: "", weightage: 0, departmentId: "", assignedEmployees: [] });

  // Assign Team Modal State
  const [showAssignTeamModal, setShowAssignTeamModal] = useState(false);
  const [activeDelivIdForTeam, setActiveDelivIdForTeam] = useState(null);
  const [activeDeptIdForTeam, setActiveDeptIdForTeam] = useState(null);
  const [assignTeamForm, setAssignTeamForm] = useState([]);

  // Deliverable Details Modal State
  const [selectedDeliverableForDetails, setSelectedDeliverableForDetails] = useState(null);

  // ---------------- Deliverables Handlers ----------------
  const handleDelivSubmit = async (e) => {
    e.preventDefault();
    try {
      if (isDelivEdit) {
        await axios.patch(`${API_BASE_URL}/projects/${project._id}/deliverables/${editingDelivId}`, delivForm);
        showToast("Deliverable updated", "success");
      } else {
        await axios.post(`${API_BASE_URL}/projects/${project._id}/deliverables`, { ...delivForm, userId: user._id });
        showToast("Deliverable added", "success");
      }
      setShowDelivModal(false);
      fetchProjectDetails();
    } catch (err) {
      showToast("Error saving deliverable", "error");
    }
  };

  const handleDelivDelete = async (delivId) => {
    const confirmed = await confirm("Delete this deliverable and all its milestones?", "Confirm Deletion");
    if (confirmed) {
      try {
        await axios.delete(`${API_BASE_URL}/projects/${project._id}/deliverables/${delivId}`);
        showToast("Deliverable deleted", "success");
        fetchProjectDetails();
      } catch (err) { showToast("Error deleting", "error"); }
    }
  };

  // ---------------- Assign Team Handlers ----------------
  const handleAssignTeamSubmit = async (e) => {
    e.preventDefault();
    try {
      await axios.put(`${API_BASE_URL}/projects/${project._id}/deliverables/${activeDelivIdForTeam}/departments/${activeDeptIdForTeam}/assign`, {
        assignedEmployees: assignTeamForm
      });
      showToast("Team assigned successfully", "success");
      setShowAssignTeamModal(false);
      fetchProjectDetails();
    } catch (err) {
      showToast("Error assigning team", "error");
    }
  };

  // ---------------- Render Helpers ----------------
  // ---------------- Milestone Handlers ----------------
  const handleMsSubmit = async (e) => {
    e.preventDefault();
    try {
      if (isMsEdit) {
        await axios.patch(`${API_BASE_URL}/projects/${project._id}/deliverables/${activeDelivIdForMs}/milestones/${editingMsId}`, msForm);
        showToast("Milestone updated", "success");
      } else {
        await axios.post(`${API_BASE_URL}/projects/${project._id}/deliverables/${activeDelivIdForMs}/milestones`, { ...msForm, userId: user._id });
        showToast("Milestone added", "success");
      }
      setShowMsModal(false);
      fetchProjectDetails();
    } catch (err) {
      showToast("Error saving milestone", "error");
    }
  };

  const handleMsDelete = async (delivId, msId) => {
    const confirmed = await confirm("Delete this milestone?", "Confirm Deletion");
    if (confirmed) {
      try {
        await axios.delete(`${API_BASE_URL}/projects/${project._id}/deliverables/${delivId}/milestones/${msId}`);
        showToast("Milestone deleted", "success");
        fetchProjectDetails();
      } catch (err) { showToast("Error deleting", "error"); }
    }
  };

  const toggleDept = (deptId) => {
    setDelivForm(prev => ({
      ...prev,
      departments: prev.departments.includes(deptId) ? prev.departments.filter(id => id !== deptId) : [...prev.departments, deptId]
    }));
  };

  const toggleMsEmp = (empId) => {
    setMsForm(prev => ({
      ...prev,
      assignedEmployees: prev.assignedEmployees.includes(empId) ? prev.assignedEmployees.filter(id => id !== empId) : [...prev.assignedEmployees, empId]
    }));
  };

  const getVisibleDeliverables = () => {
    if (!project?.deliverables) return [];
    if (activeDeptId) return project.deliverables.filter(d => d.departments.includes(activeDeptId));
    return project.deliverables;
  };

  const deliverables = getVisibleDeliverables();
  
  // Use the ID to find the fresh deliverable from props after updates
  const activeDetailDeliv = selectedDeliverableForDetails ? deliverables.find(d => d._id === selectedDeliverableForDetails._id) : null;

  return (
    <div className="w-full mt-10 animate-fadeIn">
      {!(selectedDeliverableForDetails && activeDetailDeliv) && (
      <div className={`p-6 sm:p-10 rounded-2xl border shadow transition-all duration-500 ${isDarkMode ? 'bg-slate-900 border-slate-800' : 'bg-white border-gray-100'}`}>
        <div className={`flex flex-col sm:flex-row justify-between items-start sm:items-center mb-8 pb-4 border-b gap-4 ${isDarkMode ? 'border-slate-800' : 'border-gray-200'}`}>
          <h3 className={`text-[10px] font-medium uppercase tracking-widest flex items-center gap-3 ${isDarkMode ? 'text-blue-500' : 'text-gray-400'}`}>
            <FaTasks className="opacity-50" /> PROJECT DELIVERABLES
          </h3>
          {(isAdmin || isProjectLead) && (
            <button
              onClick={() => { setDelivForm({title: "", description: "", departments: []}); setIsDelivEdit(false); setShowDelivModal(true); }}
              className="flex items-center gap-2 px-4 py-2 rounded-lg text-[9px] font-bold uppercase bg-blue-600 text-white hover:bg-blue-700 transition-all shadow-md active:scale-95 border-none cursor-pointer"
            >
              <FaPlus /> Add Deliverable
            </button>
          )}
        </div>

        {/* Sprint Flow Representation */}
        <div className="w-full overflow-x-auto pb-6 custom-scrollbar">
          <div className="flex items-center min-w-max px-2">
            {deliverables.length === 0 ? (
               <div className="text-center py-20 italic opacity-50 border-2 border-dashed border-slate-700/50 rounded-xl w-full">No deliverables available.</div>
            ) : deliverables.map((deliv, idx) => (
              <React.Fragment key={deliv._id}>
                {/* Sprint Box */}
                <div 
                  onClick={() => setSelectedDeliverableForDetails(deliv)}
                  className={`relative group cursor-pointer w-[280px] p-5 rounded-2xl border transition-all duration-300 hover:-translate-y-1 hover:shadow-xl ${isDarkMode ? 'bg-slate-800 hover:bg-slate-700 border-slate-700' : 'bg-white hover:bg-gray-50 border-gray-200 shadow-sm'}`}
                >
                  <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-purple-500 to-blue-500 rounded-t-2xl opacity-50 group-hover:opacity-100 transition-opacity" />
                  
                  <div className="flex justify-between items-start mb-3">
                    <h4 className={`text-sm font-bold truncate pr-2 ${isDarkMode ? 'text-white' : 'text-slate-800'}`}>{deliv.title}</h4>
                    <span className="shrink-0 text-[9px] px-2 py-0.5 rounded-full bg-blue-500/10 text-blue-500 font-bold uppercase">Sprint {idx + 1}</span>
                  </div>
                  
                  <p className={`text-[11px] line-clamp-2 mb-4 h-8 ${isDarkMode ? 'text-slate-400' : 'text-slate-600'}`}>
                    {deliv.description || "No description provided."}
                  </p>
                  
                  <div className="flex justify-between items-center border-t pt-3 border-slate-700/20">
                    <div className="flex -space-x-2">
                      {deliv.departments.slice(0,3).map((deptId, i) => (
                         <div key={i} className={`w-6 h-6 rounded-full border-2 flex items-center justify-center text-[8px] font-bold uppercase ${isDarkMode ? 'bg-slate-900 border-slate-800 text-purple-400' : 'bg-gray-100 border-white text-purple-600'}`} title="Department">
                           <FaBuilding />
                         </div>
                      ))}
                      {deliv.departments.length > 3 && (
                         <div className={`w-6 h-6 rounded-full border-2 flex items-center justify-center text-[8px] font-bold ${isDarkMode ? 'bg-slate-800 border-slate-700 text-slate-400' : 'bg-gray-200 border-white text-gray-500'}`}>
                           +{deliv.departments.length - 3}
                         </div>
                      )}
                    </div>
                    <span className={`text-[10px] font-bold ${isDarkMode ? 'text-blue-400' : 'text-blue-600'} flex items-center gap-1 group-hover:translate-x-1 transition-transform`}>
                      View Details <FaArrowRight />
                    </span>
                  </div>
                </div>

                {/* Arrow Connector (don't show after the last element) */}
                {idx < deliverables.length - 1 && (
                  <div className={`flex items-center justify-center w-10 shrink-0 ${isDarkMode ? 'text-slate-600' : 'text-gray-400'}`}>
                    <FaArrowRight className="text-xl" />
                  </div>
                )}
              </React.Fragment>
            ))}
          </div>
        </div>
      </div>
      )}

      {/* DELIVERABLE DETAILS INLINE VIEW */}
      {selectedDeliverableForDetails && activeDetailDeliv && (
        <div className="animate-fadeIn w-full">
          {/* Inline full width style */}
          <div className={`w-full rounded-2xl shadow-xl border flex flex-col overflow-hidden animate-zoomIn ${isDarkMode ? 'bg-slate-950 border-slate-800' : 'bg-gray-50 border-gray-200'}`}>
            
            {/* Modal Header */}
            <div className={`p-6 border-b flex justify-between items-start sticky top-0 z-10 ${isDarkMode ? 'bg-slate-950/95 border-slate-800' : 'bg-white/95 border-gray-200'} backdrop-blur-md`}>
              <div>
                <div className="flex items-center gap-3 mb-2">
                  <h2 className={`text-2xl font-black ${isDarkMode ? 'text-white' : 'text-slate-800'}`}>{activeDetailDeliv.title}</h2>
                  {(isAdmin || isProjectLead) && (
                    <div className="flex gap-2">
                      <button onClick={(e) => { e.stopPropagation(); setIsDelivEdit(true); setEditingDelivId(activeDetailDeliv._id); setDelivForm({title: activeDetailDeliv.title, description: activeDetailDeliv.description, departments: activeDetailDeliv.departments}); setShowDelivModal(true); }} className="p-1.5 rounded bg-blue-500/10 text-blue-500 hover:bg-blue-500/20"><FaEdit size={12} /></button>
                      <button onClick={(e) => { e.stopPropagation(); handleDelivDelete(activeDetailDeliv._id); setSelectedDeliverableForDetails(null); }} className="p-1.5 rounded bg-red-500/10 text-red-500 hover:bg-red-500/20"><FaTrash size={12} /></button>
                    </div>
                  )}
                </div>
                <p className={`text-sm ${isDarkMode ? 'text-slate-400' : 'text-slate-600'}`}>{activeDetailDeliv.description}</p>
              </div>
              <button onClick={() => setSelectedDeliverableForDetails(null)} className={`flex items-center gap-2 px-4 py-2 rounded-xl text-[10px] font-bold uppercase tracking-wider transition-all ${isDarkMode ? 'bg-slate-900 text-slate-400 hover:bg-slate-800 hover:text-white' : 'bg-gray-100 text-gray-500 hover:bg-gray-200 hover:text-gray-800'}`}>
                <FaArrowLeft size={12} /> Back to Sprints
              </button>
            </div>

            {/* Modal Content - Departments and Milestones */}
            <div className="flex-1 overflow-y-auto p-6 custom-scrollbar">
              <div className="space-y-6">
                {activeDetailDeliv.departments.map(deptId => {
                  if (activeDeptId && String(deptId) !== String(activeDeptId)) return null;
                  const deptObj = departments.find(d => String(d._id) === String(deptId));
                  const isMyDept = leadingDeptIds.includes(deptId);
                  
                  return (
                    <div key={deptId} className={`p-6 rounded-2xl border shadow-sm transition-all ${isDarkMode ? 'bg-slate-900 border-slate-800' : 'bg-white border-gray-200'}`}>
                      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center mb-6 gap-4">
                        <h5 className={`font-bold flex items-center gap-3 text-[16px] ${isDarkMode ? 'text-slate-200' : 'text-slate-800'}`}>
                          <div className={`p-2 rounded-lg ${isDarkMode ? 'bg-blue-900/30 text-blue-400' : 'bg-blue-50 text-blue-600'}`}><FaBuilding /></div>
                          {deptObj?.name || "Unknown Department"}
                        </h5>
                        {(isAdmin || isProjectLead || isMyDept) && (
                          <div className="flex gap-2">
                            <button
                              onClick={() => {
                                setActiveDelivIdForTeam(activeDetailDeliv._id);
                                setActiveDeptIdForTeam(deptId);
                                const existingAssignment = activeDetailDeliv.departmentAssignments?.find(da => String(da.departmentId) === String(deptId));
                                setAssignTeamForm(existingAssignment?.assignedEmployees || []);
                                setShowAssignTeamModal(true);
                              }}
                              className="text-[10px] bg-purple-600 text-white px-3 py-2 rounded uppercase font-bold hover:bg-purple-700 transition-all active:scale-95 flex items-center gap-2"
                            >
                              <FaUsers /> Assign Team
                            </button>
                            <button 
                              onClick={() => { setActiveDelivIdForMs(activeDetailDeliv._id); setIsMsEdit(false); setMsForm({title: "", description: "", weightage: 0, departmentId: deptId, assignedEmployees: []}); setShowMsModal(true); }}
                              className="text-[10px] bg-blue-600 text-white px-3 py-2 rounded uppercase font-bold hover:bg-blue-700 transition-all active:scale-95"
                            >
                              + Add Milestone
                            </button>
                          </div>
                        )}
                      </div>

                      {/* Display Assigned Team */}
                      {(() => {
                        const assignment = activeDetailDeliv.departmentAssignments?.find(da => String(da.departmentId) === String(deptId));
                        if (!assignment || !assignment.assignedEmployees.length) return null;
                        return (
                          <div className="flex items-center gap-3 mb-6 px-4 py-3 rounded-xl bg-purple-50/50 dark:bg-purple-900/10 border border-purple-100 dark:border-purple-900/30">
                            <span className="text-[10px] font-bold uppercase tracking-widest text-purple-600 dark:text-purple-400 whitespace-nowrap"><FaUsers className="inline mr-1"/> Assigned Team:</span>
                            <div className="flex flex-wrap gap-2">
                              {assignment.assignedEmployees.map(empId => {
                                const emp = employees.find(e => String(e._id) === String(empId));
                                return (
                                  <span key={empId} className="px-2.5 py-1 rounded-md text-[10px] font-bold bg-purple-100 dark:bg-purple-900/40 text-purple-700 dark:text-purple-300">
                                    {emp?.fullName || "Unknown"}
                                  </span>
                                );
                              })}
                            </div>
                          </div>
                        );
                      })()}

                      {/* Render Milestones inside Department */}
                      <div className="space-y-4">
                        {activeDetailDeliv.milestones.filter(m => String(m.departmentId) === String(deptId)).map(ms => (
                          <div key={ms._id} className={`p-5 rounded-xl border transition-all ${isDarkMode ? 'bg-slate-950/50 border-slate-800/80' : 'bg-gray-50 border-gray-200'}`}>
                            <div className="flex justify-between items-start mb-3">
                              <h6 className={`font-bold text-base ${isDarkMode ? 'text-white' : 'text-slate-900'}`}>{ms.title}</h6>
                              <div className="flex gap-2">
                                {(isAdmin || isProjectLead || isMyDept) && (
                                  <>
                                    <button onClick={() => { setActiveDelivIdForMs(activeDetailDeliv._id); setIsMsEdit(true); setEditingMsId(ms._id); setMsForm({title: ms.title, description: ms.description, weightage: ms.weightage, departmentId: ms.departmentId, assignedEmployees: ms.assignedEmployees || []}); setShowMsModal(true); }} className="p-1.5 rounded bg-blue-500/10 text-blue-500 hover:bg-blue-500/20"><FaEdit size={12}/></button>
                                    <button onClick={() => handleMsDelete(activeDetailDeliv._id, ms._id)} className="p-1.5 rounded bg-red-500/10 text-red-500 hover:bg-red-500/20"><FaTrash size={12}/></button>
                                  </>
                                )}
                              </div>
                            </div>
                            
                            <div className="flex items-center gap-2 mb-3">
                              <span className={`text-[9px] font-bold uppercase tracking-widest px-2 py-1 rounded border ${isDarkMode ? 'bg-amber-900/20 text-amber-400 border-amber-900/50' : 'bg-amber-50 text-amber-600 border-amber-200'}`}>
                                {ms.weightage || 0}% Impact
                              </span>
                              <span className={`text-[9px] font-bold uppercase tracking-widest px-2 py-1 rounded border ${ms.status === 'Completed' ? (isDarkMode ? 'bg-emerald-900/20 text-emerald-400 border-emerald-900/50' : 'bg-emerald-50 text-emerald-600 border-emerald-200') : (isDarkMode ? 'bg-slate-800 text-slate-400 border-slate-700' : 'bg-gray-200 text-slate-600 border-gray-300')}`}>
                                {ms.status}
                              </span>
                            </div>
                            
                            <p className={`text-[13px] mt-2 mb-5 leading-relaxed ${isDarkMode ? 'text-slate-400' : 'text-slate-600'}`}>{ms.description}</p>
                            
                            {/* Assigned Employees */}
                            <div className="flex items-center flex-wrap gap-2 mb-5 text-[11px]">
                              <span className="font-bold uppercase tracking-widest text-slate-500 mr-1">Working On It:</span>
                              {ms.assignedEmployees?.length > 0 ? ms.assignedEmployees.map(empId => {
                                const emp = employees.find(e => String(e._id) === String(empId));
                                return <span key={empId} className="bg-purple-500/20 text-purple-400 font-bold px-2.5 py-1 rounded shadow-sm">{emp?.fullName || empId}</span>
                              }) : <span className="opacity-50 italic">Unassigned</span>}
                            </div>

                            {/* Artifacts inside Milestone */}
                            {visibleTasks.filter(t => String(t.milestoneId?._id || t.milestoneId) === String(ms._id)).length > 0 && (
                              <div className="mt-4 pt-4 border-t border-dashed border-slate-700/50">
                                <h6 className="text-[10px] font-bold uppercase tracking-widest opacity-60 mb-3">Subordinate Artifacts</h6>
                                <div className="space-y-2">
                                  {visibleTasks.filter(t => String(t.milestoneId?._id || t.milestoneId) === String(ms._id)).map(task => (
                                    <div key={task._id} className={`text-xs p-3 rounded-lg flex items-center justify-between gap-3 border shadow-sm ${isDarkMode ? 'bg-slate-900 border-slate-700/50' : 'bg-white border-gray-200'}`}>
                                      <div>
                                        <span className="font-bold">{task.title}</span> 
                                        <span className={`ml-2 text-[10px] ${isDarkMode ? 'text-slate-500' : 'text-slate-400'}`}>• {task.employee?.fullName}</span>
                                      </div>
                                      <div className="flex gap-2 shrink-0">
                                        <span className={`px-2 py-1 rounded text-[9px] font-bold uppercase ${task.status === "Completed" ? "bg-emerald-500/20 text-emerald-400" : "bg-blue-500/20 text-blue-400"}`}>{task.status}</span>
                                        <button onClick={() => openEditTaskModal(task)} className="text-blue-500 hover:text-blue-400"><FaEdit/></button>
                                        <button onClick={() => handleDeleteTask(task._id)} className="text-red-500 hover:text-red-400"><FaTrash/></button>
                                      </div>
                                    </div>
                                  ))}
                                </div>
                              </div>
                            )}

                          </div>
                        ))}
                      </div>

                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Deliverable Modal */}
      {showDelivModal && (
        <div className="fixed inset-0 z-[200] flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm animate-fadeIn">
          <div className={`w-full max-w-md rounded-2xl shadow-2xl border p-6 sm:p-8 animate-zoomIn ${isDarkMode ? 'bg-slate-900 border-slate-800 text-white' : 'bg-white border-gray-100 text-slate-800'}`}>
            <h2 className="text-xl font-black mb-6 tracking-tight">{isDelivEdit ? "Edit Deliverable" : "Add Deliverable"}</h2>
            <form onSubmit={handleDelivSubmit} className="space-y-5">
              <div>
                <label className="text-[10px] font-bold uppercase tracking-widest opacity-70">Title</label>
                <input required value={delivForm.title} onChange={e => setDelivForm({...delivForm, title: e.target.value})} className={`w-full p-3 mt-1.5 rounded-lg border focus:ring-2 focus:ring-blue-500 outline-none transition-all ${isDarkMode ? 'bg-slate-950 border-slate-800' : 'bg-gray-50 border-gray-200'}`} />
              </div>
              <div>
                <label className="text-[10px] font-bold uppercase tracking-widest opacity-70">Description</label>
                <textarea rows="3" value={delivForm.description} onChange={e => setDelivForm({...delivForm, description: e.target.value})} className={`w-full p-3 mt-1.5 rounded-lg border focus:ring-2 focus:ring-blue-500 outline-none transition-all resize-none ${isDarkMode ? 'bg-slate-950 border-slate-800' : 'bg-gray-50 border-gray-200'}`} />
              </div>
              <div>
                <label className="text-[10px] font-bold uppercase tracking-widest opacity-70 mb-2 block">Departments</label>
                <div className="flex flex-wrap gap-2">
                  {departments.map(d => (
                    <div 
                      key={d._id} 
                      onClick={() => toggleDept(d._id)}
                      className={`cursor-pointer px-3 py-1.5 rounded-lg text-[11px] font-bold border transition-all active:scale-95 ${delivForm.departments.includes(d._id) ? 'bg-blue-600 border-blue-600 text-white shadow-lg shadow-blue-600/30' : (isDarkMode ? 'border-slate-700 bg-slate-800 text-slate-400 hover:bg-slate-700' : 'border-gray-300 bg-white text-gray-600 hover:bg-gray-50')}`}
                    >
                      {d.name}
                    </div>
                  ))}
                </div>
              </div>
              <div className="flex justify-end gap-3 mt-8">
                <button type="button" onClick={() => setShowDelivModal(false)} className={`px-5 py-2.5 rounded-lg font-bold text-[11px] uppercase tracking-wider transition-all ${isDarkMode ? 'hover:bg-slate-800 text-slate-400' : 'hover:bg-gray-100 text-gray-600'}`}>Cancel</button>
                <button type="submit" className="px-5 py-2.5 bg-blue-600 text-white rounded-lg font-bold text-[11px] uppercase tracking-wider hover:bg-blue-700 transition-all shadow-lg active:scale-95 border-none">Save Deliverable</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Milestone Modal */}
      {showMsModal && (
        <div className="fixed inset-0 z-[200] flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm animate-fadeIn">
          <div className={`w-full max-w-md rounded-2xl shadow-2xl border p-6 sm:p-8 animate-zoomIn ${isDarkMode ? 'bg-slate-900 border-slate-800 text-white' : 'bg-white border-gray-100 text-slate-800'}`}>
            <h2 className="text-xl font-black mb-6 tracking-tight">{isMsEdit ? "Edit Milestone" : "Add Milestone"}</h2>
            <form onSubmit={handleMsSubmit} className="space-y-5">
              <div>
                <label className="text-[10px] font-bold uppercase tracking-widest opacity-70">Title</label>
                <input required value={msForm.title} onChange={e => setMsForm({...msForm, title: e.target.value})} className={`w-full p-3 mt-1.5 rounded-lg border focus:ring-2 focus:ring-blue-500 outline-none transition-all ${isDarkMode ? 'bg-slate-950 border-slate-800' : 'bg-gray-50 border-gray-200'}`} />
              </div>
              <div>
                <label className="text-[10px] font-bold uppercase tracking-widest opacity-70">Description</label>
                <textarea rows="3" value={msForm.description} onChange={e => setMsForm({...msForm, description: e.target.value})} className={`w-full p-3 mt-1.5 rounded-lg border focus:ring-2 focus:ring-blue-500 outline-none transition-all resize-none ${isDarkMode ? 'bg-slate-950 border-slate-800' : 'bg-gray-50 border-gray-200'}`} />
              </div>
              <div>
                <label className="text-[10px] font-bold uppercase tracking-widest opacity-70">Weightage %</label>
                <input type="number" required min="0" max="100" value={msForm.weightage} onChange={e => setMsForm({...msForm, weightage: e.target.value})} className={`w-full p-3 mt-1.5 rounded-lg border focus:ring-2 focus:ring-blue-500 outline-none transition-all ${isDarkMode ? 'bg-slate-950 border-slate-800' : 'bg-gray-50 border-gray-200'}`} />
              </div>
              {/* Only assigned employees for this deliverable-department can be given milestones */}
              <div>
                <label className="text-[10px] font-bold uppercase tracking-widest opacity-70 mb-2 block">Assign Employees</label>
                <div className="flex flex-wrap gap-2 max-h-40 overflow-y-auto custom-scrollbar">
                  {(() => {
                    const currentDeliv = project.deliverables.find(d => d._id === activeDelivIdForMs);
                    const assignment = currentDeliv?.departmentAssignments?.find(da => String(da.departmentId) === String(msForm.departmentId));
                    const assignedEmpIds = assignment?.assignedEmployees || [];
                    const assignableEmployees = employees.filter(e => assignedEmpIds.includes(String(e._id)));

                    if (assignableEmployees.length === 0) {
                      return <span className="opacity-50 text-[10px] italic">No employees assigned to this department for this deliverable.</span>;
                    }

                    return assignableEmployees.map(e => (
                      <div 
                        key={e._id} 
                        onClick={() => toggleMsEmp(e._id)}
                        className={`cursor-pointer px-3 py-1.5 rounded-lg text-[11px] font-bold border transition-all active:scale-95 ${msForm.assignedEmployees.includes(e._id) ? 'bg-purple-600 border-purple-600 text-white shadow-lg shadow-purple-600/30' : (isDarkMode ? 'border-slate-700 bg-slate-800 text-slate-400 hover:bg-slate-700' : 'border-gray-300 bg-white text-gray-600 hover:bg-gray-50')}`}
                      >
                        {e.fullName}
                      </div>
                    ));
                  })()}
                </div>
              </div>
              <div className="flex justify-end gap-3 mt-8">
                <button type="button" onClick={() => setShowMsModal(false)} className={`px-5 py-2.5 rounded-lg font-bold text-[11px] uppercase tracking-wider transition-all ${isDarkMode ? 'hover:bg-slate-800 text-slate-400' : 'hover:bg-gray-100 text-gray-600'}`}>Cancel</button>
                <button type="submit" className="px-5 py-2.5 bg-blue-600 text-white rounded-lg font-bold text-[11px] uppercase tracking-wider hover:bg-blue-700 transition-all shadow-lg active:scale-95 border-none">Save Milestone</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ASSIGN TEAM MODAL */}
      {showAssignTeamModal && (
        <div className="fixed inset-0 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center z-[200] p-4 animate-fadeIn">
          <div className={`w-full max-w-lg rounded-3xl shadow-2xl border flex flex-col animate-zoomIn ${isDarkMode ? 'bg-slate-900 border-slate-800' : 'bg-white border-gray-100'}`}>
            <div className={`p-5 border-b flex justify-between items-center ${isDarkMode ? 'border-slate-800' : 'border-gray-100'}`}>
              <h2 className="text-xl font-black tracking-tight flex items-center gap-2"><FaUsers className="text-purple-500" /> Assign Team</h2>
              <button onClick={() => setShowAssignTeamModal(false)} className={`p-2 rounded-xl transition-all ${isDarkMode ? 'hover:bg-slate-800 text-slate-400' : 'hover:bg-gray-100 text-gray-600'}`}>
                <FaTimes />
              </button>
            </div>
            <form onSubmit={handleAssignTeamSubmit} className="p-6 space-y-5">
              <div>
                <label className="text-[10px] font-bold uppercase tracking-widest opacity-70 mb-2 block">Select Employees from Department</label>
                <div className="flex flex-wrap gap-2 max-h-60 overflow-y-auto custom-scrollbar">
                  {employees.filter(e => String(e.department?._id || e.department) === String(activeDeptIdForTeam)).map(e => (
                    <div 
                      key={e._id} 
                      onClick={() => {
                        setAssignTeamForm(prev => prev.includes(e._id) ? prev.filter(id => id !== e._id) : [...prev, e._id]);
                      }}
                      className={`cursor-pointer px-3 py-1.5 rounded-lg text-[11px] font-bold border transition-all active:scale-95 ${assignTeamForm.includes(e._id) ? 'bg-purple-600 border-purple-600 text-white shadow-lg shadow-purple-600/30' : (isDarkMode ? 'border-slate-700 bg-slate-800 text-slate-400 hover:bg-slate-700' : 'border-gray-300 bg-white text-gray-600 hover:bg-gray-50')}`}
                    >
                      {e.fullName}
                    </div>
                  ))}
                  {employees.filter(e => String(e.department?._id || e.department) === String(activeDeptIdForTeam)).length === 0 && (
                    <span className="opacity-50 text-[10px] italic">No employees found in this department.</span>
                  )}
                </div>
              </div>
              <div className="flex justify-end gap-3 mt-8">
                <button type="button" onClick={() => setShowAssignTeamModal(false)} className={`px-5 py-2.5 rounded-lg font-bold text-[11px] uppercase tracking-wider transition-all ${isDarkMode ? 'hover:bg-slate-800 text-slate-400' : 'hover:bg-gray-100 text-gray-600'}`}>Cancel</button>
                <button type="submit" className="px-5 py-2.5 bg-purple-600 text-white rounded-lg font-bold text-[11px] uppercase tracking-wider hover:bg-purple-700 transition-all shadow-lg active:scale-95 border-none">Save Assignment</button>
              </div>
            </form>
          </div>
        </div>
      )}

    </div>
  );
};

export default DeliverablesView;
