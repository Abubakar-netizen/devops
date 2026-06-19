import React, { useState } from "react";
import axios from "axios";
import { API_BASE_URL } from "../../config";
import { useTheme } from "../../context/ThemeContext";
import { useToast } from "../../context/ToastContext";
import { FaPlus, FaArrowRight, FaEdit, FaTrash, FaTimesCircle, FaChevronDown } from "react-icons/fa";

const SprintTimeline = ({ project, onUpdate, isAdmin, compact = false, employees = [], departments = [], clients = [] }) => {
  const { isDarkMode } = useTheme();
  const { showToast } = useToast();

  const [showModal, setShowModal] = useState(false);
  const [isEdit, setIsEdit] = useState(false);
  const [editingPhaseId, setEditingPhaseId] = useState(null);
  const [activeTooltipId, setActiveTooltipId] = useState(null);
  const [hoveredTooltipId, setHoveredTooltipId] = useState(null);

  const toggleClick = (e, phaseId) => {
    e.stopPropagation();
    setActiveTooltipId(prev => prev === phaseId ? null : phaseId);
  };

  const [formData, setFormData] = useState({
    entityType: "Department",
    entityName: "",
    employeeName: "",
    employeeDepartment: "",
    reason: "",
    startDate: new Date().toISOString().split("T")[0],
    executionDate: "",
    endDate: "",
    notes: ""
  });

  const phases = project?.sprintPhases || [];

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData(prev => ({ ...prev, [name]: value }));
    if (name === "entityType") {
      setFormData(prev => ({ ...prev, entityType: value, entityName: "", employeeDepartment: "" }));
    }
  };

  const getExecutiveEmployees = () => {
    return employees.filter(emp => emp.designation === "Executive");
  };

  const getProjectDepartments = () => {
    if (!project?.departments || !departments.length) return [];
    const projectDeptIds = project.departments.map(d => String(d.department?._id || d.department));
    return departments.filter(d => projectDeptIds.includes(String(d._id)));
  };

  const handleOpenModal = (phase = null) => {
    if (phase) {
      let entityType = phase.entityType;
      let employeeName = "";
      let employeeDepartment = "";

      if (entityType === "Employee" && phase.employeeDepartment) {
        employeeDepartment = phase.employeeDepartment || "";
        const dept = getProjectDepartments().find(d => d.name === employeeDepartment);
        if (dept) {
          const deptEmp = employees.find(emp =>
            (emp.department?._id || emp.department) === dept._id &&
            emp.fullName === phase.entityName
          );
          if (deptEmp) employeeName = deptEmp.fullName;
        }
      }

      setFormData({
        entityType,
        entityName: phase.entityName || "",
        employeeName,
        employeeDepartment,
        reason: phase.reason,
        startDate: phase.startDate ? new Date(phase.startDate).toISOString().split("T")[0] : "",
        executionDate: phase.executionDate ? new Date(phase.executionDate).toISOString().split("T")[0] : "",
        endDate: phase.endDate ? new Date(phase.endDate).toISOString().split("T")[0] : "",
        notes: phase.notes || ""
      });
      setIsEdit(true);
      setEditingPhaseId(phase._id);
    } else {
      setFormData({
        entityType: "Department",
        entityName: "",
        employeeName: "",
        employeeDepartment: "",
        reason: "",
        startDate: new Date().toISOString().split("T")[0],
        executionDate: "",
        endDate: "",
        notes: ""
      });
      setIsEdit(false);
      setEditingPhaseId(null);
    }
    setShowModal(true);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      if (isEdit) {
        await axios.patch(`${API_BASE_URL}/projects/${project._id}/sprint-phases/${editingPhaseId}`, formData);
        showToast("Sprint phase updated successfully", "success");
      } else {
        await axios.post(`${API_BASE_URL}/projects/${project._id}/sprint-phases`, formData);
        showToast("Sprint phase added successfully", "success");
      }
      setShowModal(false);
      if (onUpdate) onUpdate();
    } catch (error) {
      console.error("Error saving sprint phase:", error);
      showToast("Failed to save sprint phase", "error");
    }
  };

  const handleDelete = async (phaseId) => {
    if (!window.confirm("Are you sure you want to delete this phase?")) return;
    try {
      await axios.delete(`${API_BASE_URL}/projects/${project._id}/sprint-phases/${phaseId}`);
      showToast("Sprint phase deleted", "success");
      if (onUpdate) onUpdate();
    } catch (error) {
      console.error("Error deleting sprint phase:", error);
      showToast("Failed to delete sprint phase", "error");
    }
  };

  const getEntityColor = (entityType) => {
    switch (entityType) {
      case "Client": return isDarkMode ? "bg-purple-900/40 border-purple-500 text-purple-300" : "bg-purple-100 border-purple-400 text-purple-800";
      case "Department": return isDarkMode ? "bg-blue-900/40 border-blue-500 text-blue-300" : "bg-blue-100 border-blue-400 text-blue-800";
      case "Executive": return isDarkMode ? "bg-amber-900/40 border-amber-500 text-amber-300" : "bg-amber-100 border-amber-400 text-amber-800";
      case "Employee": return isDarkMode ? "bg-emerald-900/40 border-emerald-500 text-emerald-300" : "bg-emerald-100 border-emerald-400 text-emerald-800";
      default: return isDarkMode ? "bg-slate-800 border-slate-600 text-slate-300" : "bg-gray-100 border-gray-400 text-gray-800";
    }
  };

  const getShortEntityName = (entityType) => {
    switch (entityType) {
      case "Client": return "CLI";
      case "Department": return "DEPT";
      case "Executive": return "EXEC";
      case "Employee": return "EMP";
      default: return entityType;
    }
  };

  const getDisplayLabel = (phase) => {
    if (phase.entityName) return phase.entityName;
    return getShortEntityName(phase.entityType);
  };

  const getPhaseBoxContent = (phase) => {
    const name = phase.entityName || getShortEntityName(phase.entityType);
    if (phase.entityType === "Employee" && phase.employeeDepartment) {
      return (
        <>
          <div className="text-[7px] font-medium tracking-wider opacity-60 mb-0.5 line-clamp-1">
            {phase.employeeDepartment}
          </div>
          <div className="text-[8px] leading-snug line-clamp-2">
            {name}
          </div>
        </>
      );
    }
    if (compact) {
      return <div className="text-[9px] font-bold leading-snug line-clamp-2">{name}</div>;
    }
    return (
      <>
        <div className="text-[7px] font-medium tracking-wider opacity-60 mb-0.5">
          {getShortEntityName(phase.entityType)}
        </div>
        <div className="text-[8px] leading-snug line-clamp-2">
          {name}
        </div>
      </>
    );
  };

  return (
    <div className={compact ? `w-full mt-3` : `mt-6 mb-8 p-3 rounded-md border shadow-sm ${isDarkMode ? 'bg-slate-900/50 border-slate-800' : 'bg-white border-gray-100'}`}>
      {!compact && (
        <div className="flex justify-between items-center mb-4">
          <div>
            <h2 className={`text-base font-medium ${isDarkMode ? 'text-white' : 'text-slate-800'}`}>
              Project Lifecycle Timeline
            </h2>
          </div>
          {isAdmin && (
            <button
              onClick={(e) => { e.stopPropagation(); handleOpenModal(); }}
              className="flex items-center gap-1.5 px-3 py-1.5 bg-blue-600 text-white rounded-lg font-medium text-[9px] uppercase tracking-wider hover:bg-blue-700 transition-all shadow active:scale-95"
            >
              <FaPlus size={10} /> Add Phase
            </button>
          )}
        </div>
      )}

      {compact && (
        <div className={`flex justify-between items-center mb-1.5 px-1 border-t pt-2 border-slate-800/20`}>
          <h3 className={`text-[8px] font-medium uppercase ${isDarkMode ? 'text-blue-500' : 'text-slate-500'}`}>Sprint Phases</h3>
        </div>
      )}

      <div className="relative pb-6 pt-2" onClick={(e) => e.stopPropagation()}>
        <div className="flex flex-wrap items-start justify-start gap-y-2 px-1">
          {phases.length === 0 ? (
            <div className={`w-full text-center py-10 italic ${isDarkMode ? 'text-slate-500' : 'text-slate-400'}`}>
              No phases added yet. Click 'Add Phase' to start the timeline.
            </div>
          ) : (
            phases.map((phase, index) => (
              <React.Fragment key={phase._id || index}>
                {/* Timeline Box */}
                <div
                  className="relative flex flex-col items-center w-20 sm:w-24 shrink-0"
                >
                  <div
                    className={`cursor-pointer w-full rounded border p-1 sm:p-1.5 shadow-sm hover:shadow-md transition-all ${getEntityColor(phase.entityType)}`}
                    onClick={(e) => {
                      e.stopPropagation();
                      toggleClick(e, phase._id);
                    }}
                    onMouseEnter={() => setHoveredTooltipId(phase._id)}
                    onMouseLeave={() => setHoveredTooltipId(null)}
                  >
                    {getPhaseBoxContent(phase)}
                  </div>

                  {/* Details Card (Shown on click or hover) */}
                  <div
                    onClick={(e) => e.stopPropagation()}
                    className={`absolute top-full left-1/2 -translate-x-1/2 mt-2 w-40 sm:w-48 p-2 rounded-lg shadow border z-[200] transition-all duration-300 ${(activeTooltipId === phase._id || hoveredTooltipId === phase._id) ? 'opacity-100 visible' : 'opacity-0 invisible'} ${isDarkMode ? 'bg-slate-800 border-slate-700 text-slate-200' : 'bg-white border-gray-200 text-slate-800'}`}
                  >
                    <div className="text-[9px] font-medium mb-1.5 flex flex-col gap-0.5 border-b pb-1.5 border-opacity-20 border-current">
                      <div className="flex justify-between"><span><strong>Start:</strong> {phase.startDate ? new Date(phase.startDate).toLocaleDateString() : 'N/A'}</span></div>
                      <div className="flex justify-between"><span><strong className="text-blue-500">Exec:</strong> {phase.executionDate ? new Date(phase.executionDate).toLocaleDateString() : 'Pending'}</span></div>
                      <div className="flex justify-between"><span><strong>End:</strong> {phase.endDate ? new Date(phase.endDate).toLocaleDateString() : 'Ongoing'}</span></div>
                    </div>
                    <div className="text-[9px] leading-relaxed">
                       <strong className="block mb-0.5 text-[9px] uppercase opacity-60">Notes:</strong>
                       {phase.notes || <span className="italic opacity-50 text-[9px]">No additional details provided.</span>}
                     </div>
                     {!compact && isAdmin && (
                       <div className="flex gap-1.5 mt-1.5 pt-1.5 border-t border-opacity-20 border-current justify-end">
                         <button onClick={(e) => { e.stopPropagation(); handleOpenModal(phase); setActiveTooltipId(null); setHoveredTooltipId(null); }} className="flex items-center gap-0.5 text-[8px] text-blue-500 hover:text-blue-400 transition-colors"><FaEdit size={9} /> Edit</button>
                         <button onClick={(e) => { e.stopPropagation(); handleDelete(phase._id); setActiveTooltipId(null); setHoveredTooltipId(null); }} className="flex items-center gap-0.5 text-[8px] text-red-500 hover:text-red-400 transition-colors"><FaTrash size={9} /> Delete</button>
                       </div>
                     )}
                  </div>
                </div>

                {/* The Arrow */}
                {index < phases.length - 1 && (
                  <div className={`flex flex-col items-center justify-center w-8 sm:w-10 shrink-0 pt-4 ${isDarkMode ? 'text-slate-600' : 'text-slate-300'}`}>
                    <FaArrowRight size={14} />
                  </div>
                )}
              </React.Fragment>
            ))
          )}
        </div>
      </div>

      {/* Add/Edit Modal */}
      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
          <div className={`w-full max-w-md rounded-lg shadow-lg overflow-hidden border ${isDarkMode ? 'bg-slate-900 border-slate-700 text-white' : 'bg-white border-gray-200 text-slate-800'}`}>
            <div className={`p-4 flex justify-between items-center ${isDarkMode ? 'bg-blue-900' : 'bg-blue-600'}`}>
              <h3 className="text-base font-bold text-white">{isEdit ? 'Edit Phase' : 'Add New Phase'}</h3>
              <button
                onClick={() => setShowModal(false)}
                className={`p-1 rounded-lg transition-all active:scale-95 cursor-pointer ${isDarkMode ? 'text-slate-300 hover:text-white' : 'text-blue-100 hover:text-white'}`}
              >
                <FaTimesCircle size={18} />
              </button>
            </div>
            <div className="p-4">
              <form onSubmit={handleSubmit} className="flex flex-col gap-4">

                <div className="space-y-2">
                  <div>
                    <label className="block text-[9px] font-medium mb-1.5 opacity-70">Entity</label>
                    <select
                      name="entityType"
                      value={formData.entityType}
                      onChange={handleChange}
                      className={`w-full p-2 rounded-md border focus:outline-none focus:ring-2 focus:ring-blue-500 ${isDarkMode ? 'bg-slate-800 border-slate-700 text-white' : 'bg-slate-50 border-gray-200 text-gray-900'}`}
                    >
                      <option value="Department">Department</option>
                      <option value="Executive">Executive</option>
                      <option value="Client">Client</option>
                    </select>
                  </div>

                  {formData.entityType === "Department" && (
                    <div>
                      <label className="block text-[10px] font-medium uppercase tracking-wider mb-2 opacity-80">Department</label>
                      <select
                        name="entityName"
                        value={formData.entityName}
                        onChange={(e) => {
                          handleChange(e);
                          setFormData(prev => ({ ...prev, employeeDepartment: "" }));
                        }}
                        className={`w-full p-2 rounded-md border focus:outline-none focus:ring-2 focus:ring-blue-500 ${isDarkMode ? 'bg-slate-800 border-slate-700 text-white' : 'bg-slate-50 border-gray-200 text-gray-900'}`}
                      >
                        <option value="">-- Select Department --</option>
                        {getProjectDepartments().map(d => (
                          <option key={d._id} value={d.name}>{d.name}</option>
                        ))}
                      </select>

                      {formData.entityName && (
                        <div className="mt-2">
                          <label className="block text-[9px] font-medium mb-1 opacity-70">Employee (optional)</label>
                          <select
                            name="employeeName"
                            value={formData.employeeName || ""}
                            onChange={(e) => {
                              const emp = employees.find(emp => emp.fullName === e.target.value);
                              const deptName = emp?.department?.name || formData.entityName;
                              setFormData(prev => ({
                                ...prev,
                                entityName: e.target.value || prev.entityName,
                                employeeName: e.target.value,
                                employeeDepartment: deptName,
                                entityType: e.target.value ? "Employee" : "Department"
                              }));
                            }}
                            className={`w-full p-2 rounded-md border focus:outline-none focus:ring-2 focus:ring-blue-500 ${isDarkMode ? 'bg-slate-800 border-slate-700 text-white' : 'bg-slate-50 border-gray-200 text-gray-900'}`}
                          >
                            <option value="">-- None (Department Phase) --</option>
                            {(() => {
                              const dept = getProjectDepartments().find(d => d.name === formData.entityName);
                              if (!dept) return null;
                              const deptId = dept._id;
                              const deptEmps = employees.filter(emp =>
                                (emp.department?._id || emp.department) === deptId
                              );
                              return deptEmps.map(emp => (
                                <option key={emp._id} value={emp.fullName}>
                                  {emp.fullName} {emp.designation === "Department Head" ? "(Head)" : ""}
                                </option>
                              ));
                            })()}
                          </select>
                        </div>
                      )}
                    </div>
                  )}

                  {formData.entityType === "Employee" && (
                    <div>
                      <label className="block text-[10px] font-medium uppercase tracking-wider mb-2 opacity-80">Employee</label>
                      <select
                        name="employeeName"
                        value={formData.employeeName || ""}
                        onChange={(e) => {
                          const emp = employees.find(emp => emp.fullName === e.target.value);
                          const deptName = emp?.department?.name || "";
                          setFormData(prev => ({
                            ...prev,
                            employeeName: e.target.value,
                            employeeDepartment: deptName
                          }));
                        }}
                        className={`w-full p-2 rounded-md border focus:outline-none focus:ring-2 focus:ring-blue-500 ${isDarkMode ? 'bg-slate-800 border-slate-700 text-white' : 'bg-slate-50 border-gray-200 text-gray-900'}`}
                      >
                        <option value="">-- Select Employee --</option>
                        {(() => {
                          const dept = getProjectDepartments().find(d => d.name === formData.employeeDepartment);
                          const deptId = dept?._id;
                          const deptEmps = employees.filter(emp =>
                            (emp.department?._id || emp.department) === deptId
                          );
                          return deptEmps.map(emp => (
                            <option key={emp._id} value={emp.fullName}>
                              {emp.fullName} {emp.designation === "Department Head" ? "(Head)" : ""}
                            </option>
                          ));
                        })()}
                      </select>
                    </div>
                  )}
                </div>


                <div>
                  <label className="block text-[10px] font-medium uppercase tracking-wider mb-2 opacity-80">Title</label>
                  <input
                    type="text"
                    required
                    name="reason"
                    value={formData.reason}
                    onChange={handleChange}
                    placeholder="e.g., Needs Design Review"
                    className={`w-full p-2 rounded-md border focus:outline-none focus:ring-2 focus:ring-blue-500 ${isDarkMode ? 'bg-slate-800 border-slate-700 text-white' : 'bg-slate-50 border-gray-200 text-gray-900'}`}
                  />
                </div>

                <div className="grid grid-cols-3 gap-2">
                  <div>
                    <label className="block text-[10px] font-medium uppercase tracking-wider mb-1 opacity-80">Start</label>
                    <input
                      type="date"
                      name="startDate"
                      value={formData.startDate}
                      onChange={handleChange}
                      className={`w-full p-2 text-[10px] rounded-md border focus:outline-none focus:ring-2 focus:ring-blue-500 ${isDarkMode ? 'bg-slate-800 border-slate-700 text-white' : 'bg-slate-50 border-gray-200 text-gray-900'}`}
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-medium uppercase tracking-wider mb-1 opacity-80 text-blue-500">Execution</label>
                    <input
                      type="date"
                      name="executionDate"
                      value={formData.executionDate}
                      onChange={handleChange}
                      className={`w-full p-2 text-[10px] rounded-md border focus:outline-none focus:ring-2 focus:ring-blue-500 ${isDarkMode ? 'bg-slate-800 border-slate-700 text-white' : 'bg-slate-50 border-gray-200 text-gray-900'}`}
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-medium uppercase tracking-wider mb-1 opacity-80">End</label>
                    <input
                      type="date"
                      name="endDate"
                      value={formData.endDate}
                      onChange={handleChange}
                      className={`w-full p-2 text-[10px] rounded-md border focus:outline-none focus:ring-2 focus:ring-blue-500 ${isDarkMode ? 'bg-slate-800 border-slate-700 text-white' : 'bg-slate-50 border-gray-200 text-gray-900'}`}
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-[10px] font-medium uppercase tracking-wider mb-2 opacity-80">Notes</label>
                  <textarea
                    rows="3"
                    name="notes"
                    value={formData.notes}
                    onChange={handleChange}
                    placeholder="Add details about requirements to move to next phase..."
                    className={`w-full p-2 rounded-lg border focus:outline-none focus:ring-2 focus:ring-blue-500 resize-none ${isDarkMode ? 'bg-slate-800 border-slate-700 text-white' : 'bg-slate-50 border-gray-200 text-gray-900'}`}
                  />
                </div>

                <div className="flex justify-end gap-2 mt-3">
                  <button type="button" onClick={() => setShowModal(false)} className={`px-4 py-2 rounded-md font-medium transition-all ${isDarkMode ? 'bg-slate-800 hover:bg-slate-700 text-white' : 'bg-gray-100 hover:bg-gray-200 text-gray-800'}`}>Cancel</button>
                  <button type="submit" className="px-4 py-2 bg-blue-600 text-white rounded-md font-medium hover:bg-blue-700 transition-all">Save Phase</button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}

    </div>
  );
};

export default SprintTimeline;
