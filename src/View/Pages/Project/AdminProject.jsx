import React, { useState, useEffect } from "react";
import axios from "axios";
import { API_BASE_URL } from "../../../config";
import { useAuth } from "../../../context/AuthContext";
import { useTheme } from "../../../context/ThemeContext";
import { useToast } from "../../../context/ToastContext";
import { useConfirm } from "../../../context/ConfirmContext";
import { useNavigate } from "react-router-dom";
import PermissionGate from "../../../component/Auth/PermissionGate";
import {
  FaPlus,
  FaEdit,
  FaTrash,
  FaTasks,
  FaComments,
  FaTimesCircle,
  FaRocket,
  FaProjectDiagram,
  FaBuilding,
} from "react-icons/fa";
import { socket } from "../../../socket";
import SprintTimeline from "../../Components/SprintTimeline";

const AdminProject = () => {
  const { user } = useAuth();
  const { isDarkMode } = useTheme();
  const { showToast } = useToast();
  const { confirm } = useConfirm();
  const navigate = useNavigate();

  const [projects, setProjects] = useState([]);
  const [employees, setEmployees] = useState([]);
  const [clients, setClients] = useState([]);
  const [departments, setDepartments] = useState([]);
  const [loading, setLoading] = useState(true);

  // Create/Edit Modal State
  const [showModal, setShowModal] = useState(false);
  const [isEdit, setIsEdit] = useState(false);
  const [currentProject, setCurrentProject] = useState(null);
  const [newDeliverableTitle, setNewDeliverableTitle] = useState("");

  const isAdmin =
    user?.role === "admin" ||
    (user?.designation?.toLowerCase() || "").includes("admin") ||
    (user?.designation?.toLowerCase() || "").includes("team lead") ||
    (user?.permissions || []).includes("view_admin_dashboard") ||
    (user?.permissions || []).includes("manage_tasks") ||
    (user?.permissions || []).includes("manage_projects");

  const [formData, setFormData] = useState({
    name: "",
    description: "",
    teamLead: "",
    members: [],
    startDate: "",
    endDate: "",
    status: "active",
    client: "",
    departments: [],
    deliverables: [],
  });

  useEffect(() => {
    fetchData();
    socket.on("project_update", fetchData);
    return () => socket.off("project_update");
  }, []);

  const fetchData = async () => {
    try {
      setLoading(true);
      let projRes;
      if (isAdmin) {
        projRes = await axios.get(`${API_BASE_URL}/projects?userId=${user._id}`);
      } else {
        projRes = await axios.get(`${API_BASE_URL}/projects/tl/${user._id}`);
      }

      const empRes = await axios.get(`${API_BASE_URL}/employees?userId=${user._id}&module=projects`);
      const clientRes = await axios.get(`${API_BASE_URL}/clients`);
      const deptRes = await axios.get(`${API_BASE_URL}/departments`);

      console.log("Departments fetched:", deptRes.data);

      setProjects(Array.isArray(projRes.data) ? projRes.data : []);
      setEmployees(Array.isArray(empRes.data) ? empRes.data : []);
      setClients(Array.isArray(clientRes.data) ? clientRes.data : []);
      setDepartments(Array.isArray(deptRes.data) ? deptRes.data : []);
      setLoading(false);
    } catch (err) {
      console.error("Error fetching data:", err);
      // Ensure state is not left undefined on error
      setDepartments([]);
      setLoading(false);
    }
  };

  const openAddModal = () => {
    if (!isAdmin) return;
    setIsEdit(false);
    setFormData({
      name: "",
      description: "",
      teamLead: "",
      members: [],
      startDate: "",
      endDate: "",
      status: "active",
      client: "",
      departments: [],
      deliverables: [],
    });
    setNewDeliverableTitle("");
    setShowModal(true);
  };

  const openEditModal = (e, project) => {
    e.stopPropagation(); // Prevent navigation
    if (!isAdmin) return;
    setIsEdit(true);
    setCurrentProject(project);
    setFormData({
      name: project.name,
      description: project.description,
      teamLead: project.teamLead?._id || project.teamLead,
      members: project.members?.map((m) => m._id || m),
      startDate: project.startDate ? new Date(project.startDate).toISOString().split("T")[0] : "",
      endDate: project.endDate ? new Date(project.endDate).toISOString().split("T")[0] : "",
      status: project.status,
      client: project.client?._id || project.client || "",
      departments: project.departments?.map((d) => {
        if (d.department) {
          return {
            department: d.department._id || d.department,
            teamLead: d.teamLead?._id || d.teamLead
          };
        }
        return { department: d._id || d, teamLead: null };
      }) || [],
      deliverables: project.deliverables?.map(d => ({ title: d.title, description: d.description || "" })) || [],
    });
    setNewDeliverableTitle("");
    setShowModal(true);
  };

  const handleChange = (e) => {
    const { name, value } = e.target;
    if (name === "teamLead") {
      setFormData({
        ...formData,
        [name]: value,
        members: formData.members.filter((id) => id !== value),
      });
    } else {
      setFormData({ ...formData, [name]: value });
    }
  };

  const toggleMember = (empId) => {
    setFormData((prev) => {
      const isSelected = prev.members.includes(empId);
      const newMembers = isSelected
        ? prev.members.filter((id) => id !== empId)
        : [...prev.members, empId];
      return { ...prev, members: newMembers };
    });
  };

  const toggleDepartment = (deptId) => {
    setFormData((prev) => {
      const exists = prev.departments.find(d => (d.department?._id || d.department) === deptId);
      let newDepartments;
      let newMembers = prev.members;

      if (exists) {
        newDepartments = prev.departments.filter(d => (d.department?._id || d.department) !== deptId);
        // Remove members belonging to this department
        const deptEmpIds = employees
          .filter(e => (e.department?._id || e.department) === deptId)
          .map(e => e._id);

        newMembers = prev.members.filter(mId => !deptEmpIds.includes(mId));
      } else {
        newDepartments = [...prev.departments, { department: deptId, teamLead: null }];
      }
      return { ...prev, departments: newDepartments, members: newMembers };
    });
  };

  const updateDepartmentLead = (deptId, leadId) => {
    setFormData((prev) => {
      const newDepartments = prev.departments.map(d => {
        if ((d.department?._id || d.department) === deptId) {
          return { ...d, teamLead: leadId };
        }
        return d;
      });

      // Also ensure the selected lead is added to the members list
      let newMembers = prev.members;
      if (leadId && !newMembers.includes(leadId)) {
        newMembers = [...newMembers, leadId];
      }

      return { ...prev, departments: newDepartments, members: newMembers };
    });
  };

  const addDeliverable = () => {
    if (!newDeliverableTitle.trim()) return;
    setFormData(prev => ({
      ...prev,
      deliverables: [...prev.deliverables, { title: newDeliverableTitle.trim(), description: "" }],
    }));
    setNewDeliverableTitle("");
  };

  const removeDeliverable = (index) => {
    setFormData(prev => ({
      ...prev,
      deliverables: prev.deliverables.filter((_, i) => i !== index),
    }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      const auditInfo = {
        userId: user._id,
        userName: user.fullName,
        timestamp: new Date(),
      };

      if (isEdit) {
        await axios.patch(
          `${API_BASE_URL}/projects/${currentProject._id}`,
          { ...formData, lastModifiedBy: auditInfo }
        );
        showToast("Project updated successfully!", "success");
      } else {
        await axios.post(`${API_BASE_URL}/projects`, {
          ...formData,
          createdBy: auditInfo,
        });
        showToast("Project created successfully!", "success");
      }
      fetchData();
      setShowModal(false);
    } catch (error) {
      console.error("Error saving project:", error);
      showToast("Error saving project.", "error");
    }
  };

  const handleDelete = async (e, id) => {
    e.stopPropagation(); // Prevent navigation
    if (!isAdmin) return;
    const isConfirmed = await confirm(
      "This action will permanently remove this project. Proceed?",
      "Decommission Project"
    );
    if (isConfirmed) {
      try {
        await axios.delete(`${API_BASE_URL}/projects/${id}`);
        fetchData();
        showToast("Project deleted successfully!", "success");
      } catch (err) {
        console.error("Error deleting project:", err);
        showToast("Error deleting project.", "error");
      }
    }
  };

  if (loading)
    return (
      <div className="p-6 text-center text-blue-600 font-bold animate-pulse">
        Loading Strategic Overview...
      </div>
    );

  return (
    <div className={`p-4 sm:p-5 min-h-screen transition-colors duration-300 ${isDarkMode ? "bg-slate-950 text-slate-200" : "bg-slate-50 text-gray-800"}`}>
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between mb-4 sm:mb-6 gap-4">
        <div>
          <h1 className={`text-lg sm:text-xl font-bold tracking-tight ${isDarkMode ? 'text-blue-400' : 'text-blue-700'}`}>
            Project Portfolio
          </h1>
          <p className={`mt-0.5 text-[8px] sm:text-[10px] font-medium text-slate-400 italic ${isDarkMode ? 'text-slate-500' : 'text-blue-400'}`}>
            Strategic Infrastructure Overview
          </p>
        </div>

        {isAdmin && (
          <PermissionGate permissions={["projects:add"]}>
            <button
              onClick={openAddModal}
              className="w-full sm:w-auto bg-blue-600 text-white px-4 py-2 rounded-xl font-black uppercase text-[9px] tracking-[0.2em] shadow-2xl shadow-blue-500/20 hover:bg-blue-700 active:scale-95 transition-all flex items-center justify-center gap-3 cursor-pointer border-none"
            >
              <FaPlus /> CREATE NEW PROJECT
            </button>
          </PermissionGate>
        )}
      </div>

      {/* Portfolio Stats */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4 mb-6 sm:mb-8">
        {[
          { label: "Active Nodes", val: projects.filter(p => p.status === 'active').length, icon: <FaPlus />, color: "text-blue-500", bg: "bg-blue-500/10" },
          { label: "Protocols", val: projects.reduce((acc, p) => acc + (p.tasks?.length || 0), 0), icon: <FaTasks />, color: "text-emerald-500", bg: "bg-emerald-500/10" },
          { label: "Partners", val: clients.length, icon: <FaPlus />, color: "text-purple-500", bg: "bg-purple-500/10" },
          { label: "Upcoming", val: projects.reduce((acc, p) => acc + (p.deliverables?.reduce((dAcc, d) => dAcc + (d.milestones?.filter(m => m.status !== 'Completed').length || 0), 0) || p.milestones?.filter(m => m.status !== 'Completed').length || 0), 0), icon: <FaTasks />, color: "text-amber-500", bg: "bg-amber-500/10" },
        ].map((stat, i) => (
          <div key={i} className={`p-3 sm:p-3 rounded-xl border transition-all duration-300 ${isDarkMode ? 'bg-slate-900 border-slate-800' : 'bg-white border-gray-100 shadow-sm'}`}>
            <div className="flex items-center gap-3">
              <div className={`w-8 h-8 sm:w-10 sm:h-10 rounded-xl sm:rounded-xl flex items-center justify-center text-xs sm:text-sm ${stat.bg} ${stat.color}`}>
                {stat.icon}
              </div>
              <div className="min-w-0">
                <p className="text-[7.5px] font-black uppercase tracking-widest text-slate-500 truncate">{stat.label}</p>
                <h4 className={`text-base sm:text-lg font-black tracking-tighter ${isDarkMode ? 'text-white' : 'text-slate-950'}`}>{stat.val}</h4>
              </div>
            </div>
          </div>
        ))}
      </div>

      <div className="flex flex-col gap-3">
        {projects.map((item) => (
          <div
            key={item._id}
            className={`group relative rounded-lg shadow border flex flex-col w-full transition-all duration-300 ${isDarkMode ? 'bg-slate-900 border-slate-800 hover:border-blue-500/30' : 'bg-white border-gray-100 hover:border-blue-200 shadow-sm'}`}
          >
            <div className="p-3 flex-1 cursor-pointer" onClick={() => navigate(`/projects/${item._id}`)}>
              <div className="flex justify-between items-start gap-2 mb-2">
                <div className="flex-1 min-w-0">
                  <p className={`text-[7px] font-bold tracking-wider mb-0.5 ${isDarkMode ? 'text-blue-500' : 'text-blue-600'}`}>
                    {item.client?.companyName || 'INTERNAL PROJECT'}
                  </p>
                  <h3 className={`text-[11px] font-bold tracking-tight leading-tight truncate ${isDarkMode ? 'text-white' : 'text-slate-800'}`}>
                    {item.name}
                  </h3>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <span
                    className={`px-2 py-0.5 rounded text-[6px] font-bold tracking-wider border ${item.status === "active"
                      ? "bg-emerald-500/10 text-emerald-500 border-emerald-500/20"
                      : "bg-amber-500/10 text-amber-500 border-amber-500/20"
                      }`}
                  >
                    {item.status}
                  </span>
                  <span className={`text-[9px] font-bold ${isDarkMode ? 'text-blue-400' : 'text-blue-600'}`}>
                    {Math.round((item.deliverables?.flatMap(d => d.milestones) || item.milestones || []).reduce((acc, m) => acc + (m.progress || 0), 0) / ((item.deliverables?.flatMap(d => d.milestones) || item.milestones || []).length || 1))}%
                  </span>
                </div>
              </div>

              <p className="text-[8px] text-slate-500 line-clamp-1 mb-2">
                {item.description}
              </p>
              <div className="flex justify-between items-center text-[7.5px] mb-2">
                <span className="text-gray-400">Lead: <span className={`font-bold ${isDarkMode ? 'text-slate-300' : 'text-slate-700'}`}>{item.teamLead?.fullName || "Unassigned"}</span></span>
                <span className={`font-mono ${isDarkMode ? 'text-slate-300' : 'text-slate-700'}`}>
                  {item.startDate ? new Date(item.startDate).toLocaleDateString() : "-"} → {item.endDate ? new Date(item.endDate).toLocaleDateString() : "-"}
                </span>
              </div>
            </div>

            <div className={`px-4 py-2 border-t flex justify-between items-center transition-colors ${isDarkMode ? 'bg-slate-950/30 border-slate-800' : 'bg-gray-50/50 border-gray-100'}`}>
              <div className="flex items-center gap-1.5 text-[7px] text-slate-400">
                <FaTasks className="text-blue-500" size={10} />
                {(item.deliverables?.flatMap(d => d.milestones) || []).length} Milestones
              </div>
              {isAdmin && (
                <div className="flex gap-1 opacity-100">
                  <PermissionGate permissions={["projects:edit"]}>
                    <button
                      onClick={(e) => openEditModal(e, item)}
                      className={`p-1 rounded transition-all ${isDarkMode ? 'text-slate-400 hover:text-blue-400' : 'text-slate-400 hover:text-blue-600'}`}
                      title="Edit Project Settings"
                    >
                      <FaEdit size={12} />
                    </button>
                  </PermissionGate>
                  <PermissionGate permissions={["projects:delete"]}>
                    <button
                      onClick={(e) => handleDelete(e, item._id)}
                      className={`p-1 rounded transition-all ${isDarkMode ? 'text-slate-400 hover:text-rose-500' : 'text-slate-400 hover:text-rose-600'}`}
                      title="Archive Project"
                    >
                      <FaTrash size={12} />
                    </button>
                  </PermissionGate>
                </div>
              )}
            </div>

            <div className={`px-3 pb-3 pt-1.5 border-t ${isDarkMode ? 'border-slate-800 bg-slate-900/40' : 'border-gray-100 bg-white'}`}>
               <SprintTimeline
                 project={item}
                 onUpdate={fetchData}
                 isAdmin={isAdmin}
                 compact={true}
                 employees={employees}
                 departments={departments}
                 clients={clients}
               />
            </div>

            {/* Deliverables Section - Below Phases */}
            {(item.deliverables || []).length > 0 && (
              <div className={`px-3 pb-3 pt-1.5 border-t ${isDarkMode ? 'border-slate-800 bg-slate-950/20' : 'border-gray-100 bg-gray-50/30'}`}>
                <div className="flex items-center gap-1.5 mb-2">
                  <FaProjectDiagram className="text-purple-500" size={9} />
                  <span className={`text-[7px] font-bold uppercase tracking-[0.15em] ${isDarkMode ? 'text-purple-400' : 'text-purple-600'}`}>
                    Deliverables ({(item.deliverables || []).length})
                  </span>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {item.deliverables.map((d, idx) => (
                    <div
                      key={d._id || idx}
                      className={`px-2.5 py-1 rounded-md border text-[8px] font-medium flex items-center gap-1.5 transition-all ${isDarkMode ? 'bg-purple-900/10 border-purple-800/30 text-purple-300' : 'bg-purple-50 border-purple-100 text-purple-700'}`}
                    >
                      <span className="truncate max-w-[120px]">{d.title}</span>
                      <span className={`text-[6px] px-1 py-0.5 rounded font-bold ${isDarkMode ? 'bg-slate-800 text-slate-400' : 'bg-purple-100 text-purple-500'}`}>
                        {(d.milestones || []).length}ms
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        ))}
      </div>

      {/* Initialize/Edit Project Modal */}
      {showModal && isAdmin && (
        <div className="fixed inset-0 bg-slate-950/90 backdrop-blur-md flex items-start sm:items-center justify-center z-[200] p-4 animate-fadeIn overflow-y-auto">
          <div className={`w-full sm:w-[85%] md:w-[70%] max-w-4xl rounded-2xl shadow-2xl overflow-hidden flex flex-col border transition-all duration-700 animate-zoomIn my-6 ${isDarkMode ? 'bg-slate-900 border-slate-800' : 'bg-white border-gray-100'}`}>
            <div className={`p-4 sm:p-5 flex justify-between items-center border-b transition-colors ${isDarkMode ? 'bg-slate-950/50 border-slate-800' : 'bg-blue-600 text-white'}`}>
              <div>
                <p className={`text-[8px] sm:text-[9px] font-black uppercase tracking-[0.3em] mb-1 ${isDarkMode ? 'text-blue-500' : 'text-white/70'}`}>Strategic Config</p>
                <h2 className={`text-xl sm:text-2xl font-black tracking-tighter ${isDarkMode ? 'text-white' : 'text-white'}`}>
                  {isEdit ? "Edit Prototype" : "New Initiative"}
                </h2>
              </div>
              <button
                onClick={() => setShowModal(false)}
                className={`p-2 sm:p-2.5 rounded-xl transition-all active:scale-95 cursor-pointer ${isDarkMode ? 'bg-slate-800 text-slate-400 hover:text-white border border-slate-700' : 'bg-white/20 text-white hover:bg-white/30'}`}
              >
                <FaTimesCircle size={18} />
              </button>
            </div>
             <div className="p-4 sm:p-5 overflow-y-auto custom-scrollbar">
               <form onSubmit={handleSubmit} className="space-y-3">
                 <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                   {/* LEFT SECTION */}
                   <div className="space-y-2">
                     <div className="space-y-1">
                       <label className="text-[8px] font-bold uppercase text-gray-500 tracking-[0.15em] ml-2 block">
                         PROJECT NAME
                       </label>
                       <input
                         name="name" value={formData.name} onChange={handleChange}
                         placeholder="Enter Project Name..."
                         className={`w-full px-3 py-2 rounded-lg border text-[11px] outline-none transition-all ${isDarkMode ? 'bg-slate-950 border-slate-800 text-white focus:border-blue-900 placeholder:text-slate-700' : 'bg-gray-50 border-gray-100 text-gray-800 focus:bg-white focus:ring-4 focus:ring-blue-50'}`}
                         required
                       />
                     </div>
                     <div className="space-y-1">
                       <label className="text-[8px] font-bold uppercase text-gray-500 tracking-[0.15em] ml-2 block">
                         CLIENT
                       </label>
                       <select
                         name="client" value={formData.client} onChange={handleChange}
                         className={`w-full px-3 py-2 rounded-lg border text-[11px] outline-none transition-all appearance-none cursor-pointer ${isDarkMode ? 'bg-slate-950 border-slate-800 text-white focus:border-blue-900' : 'bg-gray-50 border-gray-100 text-gray-800 focus:bg-white focus:ring-4 focus:ring-blue-50'}`}
                         required
                       >
                         <option value="">Select Client Entity</option>
                         {clients.map((c) => (
                           <option key={c._id} value={c._id}>{c.companyName}</option>
                         ))}
                       </select>
                     </div>
                     <div className="space-y-1">
                       <label className="text-[8px] font-bold uppercase text-gray-500 tracking-[0.15em] ml-2 block">
                         TEAM LEAD
                       </label>
                       <select
                         name="teamLead" value={formData.teamLead} onChange={handleChange}
                         className={`w-full px-3 py-2 rounded-lg border text-[11px] outline-none transition-all appearance-none cursor-pointer ${isDarkMode ? 'bg-slate-950 border-slate-800 text-white focus:border-blue-900' : 'bg-gray-50 border-gray-100 text-gray-800 focus:bg-white focus:ring-4 focus:ring-blue-50'}`}
                         required
                       >
                         <option value="">Select Team Lead</option>
                         {employees.map((emp) => (
                             <option key={emp._id} value={emp._id}>{emp.fullName}</option>
                           ))}
                       </select>
                     </div>
                     <div className="grid grid-cols-2 gap-2">
                       <div className="space-y-1">
                         <label className="text-[8px] font-bold uppercase text-gray-500 tracking-[0.15em] ml-2 block">
                           START DATE
                         </label>
                         <input
                           type="date" name="startDate" value={formData.startDate} onChange={handleChange}
                           className={`w-full px-2 py-1.5 rounded border text-[10px] outline-none transition-all ${isDarkMode ? 'bg-slate-950 border-slate-800 text-white focus:border-blue-900 invert-calendar' : 'bg-gray-50 border-gray-100 text-gray-800 focus:bg-white focus:ring-4 focus:ring-blue-50'}`}
                         />
                       </div>
                       <div className="space-y-1">
                         <label className="text-[8px] font-bold uppercase text-gray-500 tracking-[0.15em] ml-2 block">
                           DEADLINE
                         </label>
                         <input
                           type="date" name="endDate" value={formData.endDate} onChange={handleChange}
                           className={`w-full px-2 py-1.5 rounded border text-[10px] outline-none transition-all ${isDarkMode ? 'bg-slate-950 border-slate-800 text-white focus:border-blue-900 invert-calendar' : 'bg-gray-50 border-gray-100 text-gray-800 focus:bg-white focus:ring-4 focus:ring-blue-50'}`}
                         />
                       </div>
                     </div>
                     <div className="space-y-1">
                       <label className="text-[8px] font-bold uppercase text-gray-500 tracking-[0.15em] ml-2 block">
                         PROJECT DESCRIPTION
                       </label>
                       <textarea
                         name="description" value={formData.description} onChange={handleChange}
                         placeholder="Enter full description..."
                         rows="2"
                         className={`w-full px-3 py-2 rounded-lg border text-[11px] outline-none transition-all resize-none ${isDarkMode ? 'bg-slate-950 border-slate-800 text-white focus:border-blue-900 placeholder:text-slate-700' : 'bg-gray-50 border-gray-100 text-gray-800 focus:bg-white focus:ring-4 focus:ring-blue-50'}`}
                       />
                     </div>
                   </div>

                   {/* RIGHT SECTION */}
                   <div className="space-y-3">
                     <div className="space-y-2">
                       <label className="text-[8px] font-bold uppercase text-gray-500 tracking-[0.15em] ml-2 block">
                         ASSIGN DEPARTMENTS & LEADS
                       </label>
                       <div className={`p-2 rounded-lg border max-h-[250px] overflow-y-auto custom-scrollbar ${isDarkMode ? 'bg-slate-950 border-slate-800' : 'bg-gray-50 border-gray-100'}`}>
                         {departments.length === 0 ? (
                           <div className="text-center py-3">
                             <p className="text-[10px] text-gray-500 font-bold mb-0.5">No Departments Found</p>
                             <p className="text-[8.5px] text-gray-400">Please create departments first.</p>
                           </div>
                         ) : (
                           <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                             {departments.map((dept) => {
                               const existingLink = formData.departments.find(d => (d.department?._id || d.department) === dept._id);
                               const isSelected = !!existingLink;

                               const deptEmployees = employees.filter(emp =>
                                 ((emp.department?._id || emp.department) === dept._id || (dept && String(dept.head?._id || dept.head) === String(emp._id)))
                               );

                               return (
                                 <div
                                   key={dept._id}
                                   className={`p-2 rounded border transition-all ${isSelected
                                     ? (isDarkMode ? "bg-purple-900/10 border-purple-600/50" : "bg-purple-50 border-purple-200")
                                     : (isDarkMode ? "border-slate-800 bg-slate-900/50" : "border-gray-200 bg-white")
                                     }`}
                                 >
                                   <div
                                     onClick={() => toggleDepartment(dept._id)}
                                     className="flex items-center gap-2 cursor-pointer mb-1.5"
                                   >
                                     <div className={`w-3 h-3 rounded flex items-center justify-center border transition-all ${isSelected ? "bg-purple-600 border-purple-600" : "border-slate-400"}`}>
                                       {isSelected && <div className="w-1.5 h-1.5 bg-white rounded-sm" />}
                                     </div>
                                     <span className={`text-[10px] font-bold truncate ${isDarkMode ? 'text-slate-300' : 'text-slate-700'}`}>{dept.name}</span>
                                   </div>

                                   {isSelected && (
                                     <div className="animate-fadeIn">
                                       <select
                                         value={existingLink.teamLead?._id || existingLink.teamLead || ""}
                                         onChange={(e) => updateDepartmentLead(dept._id, e.target.value)}
                                         onClick={(e) => e.stopPropagation()}
                                         className={`w-full p-1.5 text-[9px] rounded border outline-none font-medium ${isDarkMode ? 'bg-slate-950 border-slate-700 text-white' : 'bg-white border-gray-300 text-gray-700'}`}
                                         required
                                       >
                                         <option value="">Select Lead</option>
                                         {deptEmployees.map(emp => (
                                           <option key={emp._id} value={emp._id}>{emp.fullName}</option>
                                         ))}
                                       </select>
                                     </div>
                                   )}
                                 </div>
                               );
                             })}
                           </div>
                         )}
                       </div>
                     </div>

                     <div className="space-y-2">
                       <label className="text-[8px] font-bold uppercase text-gray-500 tracking-[0.15em] ml-2 block">
                         ASSIGN TEAM MEMBERS
                       </label>
                       <div className={`p-2 rounded-lg border max-h-[250px] overflow-y-auto custom-scrollbar ${isDarkMode ? 'bg-slate-950 border-slate-800' : 'bg-gray-50 border-gray-100'}`}>
                         {formData.departments.length === 0 ? (
                           <p className="text-[10px] text-center text-gray-400 font-medium py-3">Please select departments to view team members.</p>
                         ) : (
                           formData.departments.map(deptConfig => {
                             const deptId = deptConfig.department?._id || deptConfig.department;
                             const dept = departments.find(d => d._id === deptId);
                               const deptEmployees = employees.filter(emp =>
                                ((emp.department?._id || emp.department) === deptId || (dept && String(dept.head?._id || dept.head) === String(emp._id))) &&
                                emp._id !== formData.teamLead
                              );

                             if (!dept) return null;

                             return (
                               <div key={deptId} className="mb-3 last:mb-0">
                                 <h4 className={`text-[9px] font-bold uppercase tracking-widest mb-1.5 pl-2 border-b pb-0.5 ${isDarkMode ? 'text-blue-500 border-slate-800' : 'text-blue-600 border-gray-200'}`}>
                                   {dept.name}
                                 </h4>
                                 {deptEmployees.length === 0 ? (
                                   <p className="text-[8.5px] italic opacity-50 pl-2">No members found.</p>
                                 ) : (
                                   <div className="grid grid-cols-1 gap-1.5">
                                     {deptEmployees.map((emp) => {
                                       const isSelected = formData.members.includes(emp._id);
                                       return (
                                         <div
                                           key={emp._id}
                                           onClick={() => toggleMember(emp._id)}
                                           className={`flex items-center gap-2 p-1.5 rounded cursor-pointer transition-all border ${isSelected
                                             ? (isDarkMode ? "bg-blue-900/20 border-blue-600/50" : "bg-blue-50 border-blue-200")
                                             : (isDarkMode ? "hover:bg-slate-900 border-transparent" : "hover:bg-white border-transparent")
                                             }`}
                                         >
                                           <div className={`w-3 h-3 rounded flex items-center justify-center border transition-all ${isSelected ? "bg-blue-600 border-blue-600" : "border-slate-400"}`}>
                                             {isSelected && <div className="w-1.5 h-1.5 bg-white rounded-sm" />}
                                           </div>
                                           <div className="flex flex-col">
                                             <span className={`text-[10px] font-bold ${isDarkMode ? 'text-slate-300' : 'text-slate-700'}`}>{emp.fullName}</span>
                                             <span className="text-[7px] opacity-60 uppercase">{emp.designation}</span>
                                           </div>
                                         </div>
                                       );
                                     })}
                                   </div>
                                 )}
                               </div>
                             );
                           })
                         )}
                       </div>
                     </div>
                   </div>
                 </div>

                 {/* DELIVERABLES SECTION */}
                 <div className={`space-y-2 border-t pt-3 mt-1 ${isDarkMode ? 'border-slate-800' : 'border-gray-200'}`}>
                   <label className="text-[8px] font-bold uppercase text-gray-500 tracking-[0.15em] ml-2 block">
                     DELIVERABLES
                   </label>
                   <div className="flex gap-2">
                     <input
                       value={newDeliverableTitle}
                       onChange={(e) => setNewDeliverableTitle(e.target.value)}
                       onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); addDeliverable(); } }}
                       placeholder="Enter deliverable title..."
                       className={`flex-1 px-3 py-2 rounded-lg border text-[11px] outline-none transition-all ${isDarkMode ? 'bg-slate-950 border-slate-800 text-white focus:border-purple-900 placeholder:text-slate-700' : 'bg-gray-50 border-gray-100 text-gray-800 focus:bg-white focus:ring-4 focus:ring-purple-50'}`}
                     />
                     <button
                       type="button"
                       onClick={addDeliverable}
                       className="px-3 py-2 bg-purple-600 text-white rounded-lg text-[9px] font-bold uppercase tracking-wider hover:bg-purple-700 active:scale-95 transition-all cursor-pointer border-none flex items-center gap-1"
                     >
                       <FaPlus size={8} /> Add
                     </button>
                   </div>
                   {formData.deliverables.length > 0 && (
                     <div className="flex flex-wrap gap-1.5 mt-1">
                       {formData.deliverables.map((d, idx) => (
                         <div
                           key={idx}
                           className={`px-2.5 py-1.5 rounded-lg border text-[9px] font-medium flex items-center gap-2 transition-all ${isDarkMode ? 'bg-purple-900/10 border-purple-800/30 text-purple-300' : 'bg-purple-50 border-purple-100 text-purple-700'}`}
                         >
                           <span>{d.title}</span>
                           <button
                             type="button"
                             onClick={() => removeDeliverable(idx)}
                             className={`p-0.5 rounded hover:bg-rose-500/20 transition-all cursor-pointer border-none bg-transparent ${isDarkMode ? 'text-rose-400' : 'text-rose-500'}`}
                           >
                             <FaTimesCircle size={10} />
                           </button>
                         </div>
                       ))}
                     </div>
                   )}
                 </div>

                 <div className="pt-3 border-t border-slate-800">
                   <button
                     type="submit"
                     className="w-full py-2.5 bg-blue-600 text-white font-bold uppercase text-[9px] tracking-[0.3em] rounded-lg hover:bg-blue-700 active:scale-95 transition-all cursor-pointer border-none"
                   >
                     {isEdit ? "Update Project" : "Create Project"}
                   </button>
                 </div>
                </form>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default AdminProject;
