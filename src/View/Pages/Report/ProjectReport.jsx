import React, { useState, useEffect } from "react";
import axios from "axios";
import { API_BASE_URL } from "../../../config";
import { useTheme } from "../../../context/ThemeContext";
import { useToast } from "../../../context/ToastContext";
import {
  FaProjectDiagram,
  FaCheckCircle,
  FaClock,
  FaUsers,
  FaRocket,
  FaBolt,
  FaChevronDown,
  FaChevronUp,
  FaTasks
} from "react-icons/fa";
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  BarElement,
  Title,
  Tooltip,
  Legend,
  ArcElement,
} from "chart.js";
import { Bar } from "react-chartjs-2";

ChartJS.register(CategoryScale, LinearScale, BarElement, Title, Tooltip, Legend, ArcElement);

const ProjectReport = () => {
  const { isDarkMode } = useTheme();
  const { showToast } = useToast();
  const [projects, setProjects] = useState([]);
  const [clients, setClients] = useState([]);
  const [selectedClientId, setSelectedClientId] = useState("");
  const [selectedProjectId, setSelectedProjectId] = useState("");
  const [report, setReport] = useState(null);
  const [loading, setLoading] = useState(false);
  const [expandedMilestones, setExpandedMilestones] = useState({});

  useEffect(() => {
    fetchInitialData();
  }, []);

  const fetchInitialData = async () => {
    try {
      const [projRes, clientRes] = await Promise.all([
        axios.get(`${API_BASE_URL}/projects`),
        axios.get(`${API_BASE_URL}/clients`)
      ]);
      setProjects(projRes.data);
      setClients(clientRes.data);
      if (projRes.data && projRes.data.length > 0) {
        setSelectedProjectId(projRes.data[0]._id);
      } else {
        setLoading(false);
      }
    } catch (err) {
      console.error(err);
      showToast("Data aggregation failure", "error");
      setLoading(false);
    }
  };

  useEffect(() => {
    if (selectedProjectId) {
      setLoading(true);
      axios
        .get(`${API_BASE_URL}/projects/${selectedProjectId}/detailed-report`)
        .then((res) => {
          setReport(res.data);
          setLoading(false);
        })
        .catch((err) => {
          console.error(err);
          setLoading(false);
        });
    }
  }, [selectedProjectId]);

  const toggleMilestone = (id) => {
    setExpandedMilestones(prev => ({ ...prev, [id]: !prev[id] }));
  };

  const filteredProjects = selectedClientId
    ? projects.filter(p => (p.client?._id || p.client) === selectedClientId)
    : projects;

  if (!report && !loading) return (
    <div className={`min-h-screen flex flex-col items-center justify-center p-8 ${isDarkMode ? "bg-slate-950 text-slate-500" : "bg-slate-50 text-slate-400"}`}>
      <div className="w-20 h-20 rounded-3xl bg-blue-600/10 flex items-center justify-center mb-6">
        <FaProjectDiagram className="text-3xl text-blue-600 opacity-50" />
      </div>
      <p className="text-[10px] font-black uppercase tracking-[0.4em]">
        {projects.length === 0 ? "No Projects Available" : "Select a project to view report"}
      </p>
    </div>
  );

  const safeTeamContribution = (report && Array.isArray(report.teamContribution)) ? report.teamContribution : [];
  const safeMilestones = (report && Array.isArray(report.milestones)) ? report.milestones : [];

  const memberData = safeTeamContribution.length > 0 ? {
    labels: safeTeamContribution.map(m => (m.name || "Unknown").split(" ")[0]),
    datasets: [{
      label: "Impact Hours",
      data: safeTeamContribution.map(m => (m.hours || 0).toFixed(1)),
      backgroundColor: "#2563eb",
      borderRadius: 8,
      barThickness: 35,
    }],
  } : null;

  return (
    <div className={`min-h-screen p-8 lg:p-12 transition-all duration-500 ${isDarkMode ? 'bg-slate-950 text-white' : 'bg-gray-50 text-slate-900'}`}>
      <div className="max-w-full mx-auto space-y-12">

        {/* Project Selector Header */}
        <div className="flex flex-col lg:flex-row justify-between items-start lg:items-center gap-10">
          <div>
            <p className="text-blue-500 font-black text-[10px] tracking-[0.4em] uppercase mb-4">Metrics & Insights</p>
            <h1 className="text-5xl font-black tracking-tighter">Project <span className="text-blue-600">Status</span></h1>
          </div>

          <div className="flex flex-col md:flex-row gap-6 w-full lg:w-max">
            <div className="flex flex-col gap-2 min-w-[240px]">
              <label className="text-[9px] font-black uppercase text-slate-500 tracking-widest ml-2">Select Client</label>
              <select
                value={selectedClientId}
                onChange={(e) => { setSelectedClientId(e.target.value); setSelectedProjectId(""); }}
                className={`px-6 py-4 rounded-2xl border font-bold outline-none transition-all shadow-xl appearance-none cursor-pointer ${isDarkMode ? 'bg-slate-900 border-slate-800 text-white focus:border-blue-900' : 'bg-white border-gray-100 text-gray-800 focus:ring-4 focus:ring-blue-50'}`}
              >
                <option value="">All Entities</option>
                {clients.map(c => <option key={c._id} value={c._id}>{c.companyName}</option>)}
              </select>
            </div>

            <div className="flex flex-col gap-2 min-w-[320px]">
              <label className="text-[9px] font-black uppercase text-slate-500 tracking-widest ml-2">Select Project</label>
              <select
                value={selectedProjectId}
                onChange={(e) => setSelectedProjectId(e.target.value)}
                className={`px-6 py-4 rounded-2xl border font-bold outline-none transition-all shadow-xl appearance-none cursor-pointer ${isDarkMode ? 'bg-slate-900 border-slate-800 text-white focus:border-blue-900' : 'bg-white border-gray-100 text-gray-800 focus:ring-4 focus:ring-blue-50'}`}
              >
                {filteredProjects.map(p => <option key={p._id} value={p._id}>{p.name}</option>)}
              </select>
            </div>
          </div>
        </div>

        {loading ? (
          <div className="py-40 flex flex-col items-center gap-6">
            <div className="w-16 h-16 border-4 border-blue-600 border-t-transparent rounded-full animate-spin"></div>
            <p className="text-[10px] font-black uppercase tracking-[0.4em] text-blue-500 animate-pulse">Running Operation Diagnostic...</p>
          </div>
        ) : report && (
          <>
            {/* Project Identity & Vitals */}
            <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
              {[
                { label: "Completion Rate", val: `${report.vitals.overallMilestoneProgress}%`, icon: <FaRocket />, color: "text-blue-500", bg: "bg-blue-500/10" },
                { label: "Total Assignment Tasks", val: report.vitals.totalTasks, icon: <FaTasks />, color: "text-emerald-500", bg: "bg-emerald-500/10" },
                { label: "Operational Hours", val: `${report.vitals.totalManHours}h`, icon: <FaClock />, color: "text-amber-500", bg: "bg-amber-500/10" },
                { label: "Team Velocity", val: report.vitals.totalEmployees, icon: <FaUsers />, color: "text-purple-500", bg: "bg-purple-500/10" },
              ].map((v, i) => (
                <div key={i} className={`p-8 rounded-[40px] border transition-all ${isDarkMode ? 'bg-slate-900 border-slate-800' : 'bg-white border-gray-100 shadow-sm'}`}>
                  <div className={`w-12 h-12 rounded-xl flex items-center justify-center mb-6 shadow-lg ${v.bg} ${v.color}`}>
                    {v.icon}
                  </div>
                  <p className="text-[9px] font-black text-slate-500 uppercase tracking-widest mb-1">{v.label}</p>
                  <p className="text-3xl font-black tracking-tighter">{v.val}</p>
                </div>
              ))}
            </div>

            {/* Performance Visualization */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-10">
              <div className={`lg:col-span-8 p-10 rounded-[48px] border ${isDarkMode ? 'bg-slate-900 border-slate-800 shadow-blue-950/20' : 'bg-white border-gray-100 shadow-xl'}`}>
                <div className="flex justify-between items-center mb-10 pb-6 border-b border-slate-800/50">
                  <h3 className="text-[10px] font-black uppercase tracking-[0.3em] text-blue-500">Resource Impact analysis</h3>
                  <FaBolt className="text-blue-500" />
                </div>
                <div className="h-64">
                  <Bar data={memberData} options={{ responsive: true, maintainAspectRatio: false, scales: { y: { display: false }, x: { grid: { display: false }, ticks: { color: isDarkMode ? '#94a3b8' : '#64748b', font: { size: 10, weight: 'bold' } } } }, plugins: { legend: { display: false } } }} />
                </div>
              </div>

              <div className={`lg:col-span-4 p-10 rounded-[48px] border flex flex-col ${isDarkMode ? 'bg-slate-900 border-slate-800 shadow-blue-950/20' : 'bg-white border-gray-100 shadow-xl'}`}>
                <h3 className="text-[10px] font-black uppercase tracking-[0.3em] text-emerald-500 mb-8">Team Contribution</h3>
                <div className="space-y-4 overflow-y-auto max-h-[250px] custom-scrollbar pr-2">
                  {safeTeamContribution.map(member => (
                    <div key={member._id} className="flex items-center justify-between p-4 rounded-2xl bg-slate-950/40 border border-slate-800/50">
                      <div className="flex items-center gap-4">
                        <div className="w-8 h-8 rounded-lg bg-emerald-600/10 flex items-center justify-center text-emerald-500 font-black text-[10px] border border-emerald-500/20">
                          {member.name.charAt(0)}
                        </div>
                        <p className="text-xs font-black tracking-tight">{member.name}</p>
                      </div>
                      <p className="text-[11px] font-black text-emerald-500">{member.hours.toFixed(1)}h</p>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* Phase Hierarchy */}
            <div className="space-y-8">
              <h3 className="text-[11px] font-black uppercase tracking-[0.5em] text-blue-500 flex items-center gap-4">
                <div className="w-10 h-[2px] bg-blue-600"></div>
                Operation Phase Hierarchy
              </h3>
              <div className="space-y-6">
                {safeMilestones.map((m) => (
                  <div key={m._id} className={`p-8 rounded-[40px] border transition-all duration-300 ${isDarkMode ? 'bg-slate-900 border-slate-800' : 'bg-white border-gray-100 shadow-lg'}`}>
                    <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-6 mb-8">
                      <div className="flex-1">
                        <div className="flex items-center gap-4 mb-2">
                          <FaRocket className={m.status === 'Completed' ? 'text-emerald-500' : 'text-blue-500'} size={20} />
                          <h4 className="text-2xl font-black tracking-tighter">{m.title}</h4>
                          <span className={`px-3 py-1 rounded-lg text-[9px] font-black uppercase tracking-widest ${m.status === 'Completed' ? 'bg-emerald-900/20 text-emerald-400 border border-emerald-900/50' : 'bg-blue-900/20 text-blue-500 border border-blue-900/50'}`}>
                            {m.status}
                          </span>
                        </div>
                        <p className="text-xs font-medium text-slate-500 italic">"{m.description}"</p>
                      </div>

                      <div className="flex items-center gap-10">
                        <div className="text-center">
                          <p className="text-[9px] font-black text-slate-500 uppercase tracking-widest mb-1">Time</p>
                          <p className="text-xl font-black text-amber-500">{m.hoursWorked}h</p>
                        </div>
                        <div className="text-center">
                          <p className="text-[9px] font-black text-slate-500 uppercase tracking-widest mb-1">Impact</p>
                          <p className="text-xl font-black text-blue-500">{m.weightage}%</p>
                        </div>
                        <button
                          onClick={() => toggleMilestone(m._id)}
                          className="p-4 rounded-2xl bg-slate-950 border border-slate-800 text-blue-500 hover:text-white transition-all active:scale-95 cursor-pointer"
                        >
                          {expandedMilestones[m._id] ? <FaChevronUp size={14} /> : <FaChevronDown size={14} />}
                        </button>
                      </div>
                    </div>

                    <div className="w-full h-1.5 rounded-full bg-slate-950 border border-slate-800 overflow-hidden mb-8">
                      <div className={`h-full transition-all duration-1000 ${m.status === 'Completed' ? 'bg-emerald-500 shadow-emerald-500/50' : 'bg-blue-600 shadow-blue-500/50'}`} style={{ width: `${m.progress}%` }}></div>
                    </div>

                    {expandedMilestones[m._id] && (
                      <div className="animate-fadeIn mt-8 pt-8 border-t border-dashed border-slate-800/50">
                        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                          {m.tasks.map((task, idx) => (
                            <div key={idx} className="p-6 rounded-3xl bg-slate-950/50 border border-slate-800/40">
                              <div className="flex justify-between items-start mb-4">
                                <h5 className="text-sm font-black tracking-tight flex-1 pr-4 line-clamp-2">{task.title}</h5>
                                <span className={`px-2 py-0.5 rounded text-[8px] font-black uppercase ${task.status === 'Completed' ? 'bg-emerald-500/20 text-emerald-500' : 'bg-blue-500/20 text-blue-500'}`}>
                                  {task.status}
                                </span>
                              </div>
                              <div className="flex items-center justify-between pt-4 border-t border-slate-800/30">
                                <span className="text-[9px] font-bold text-slate-500 uppercase tracking-tighter">Contributor: {task.assignedTo}</span>
                                <p className="text-[10px] font-black text-blue-500">{task.workedHours}h</p>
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
          </>
        )}

      </div>
      <style dangerouslySetInnerHTML={{
        __html: `
        .custom-scrollbar::-webkit-scrollbar { width: 4px; }
        .custom-scrollbar::-webkit-scrollbar-track { background: transparent; }
        .custom-scrollbar::-webkit-scrollbar-thumb { background: #1e293b; border-radius: 10px; }
        .custom-scrollbar::-webkit-scrollbar-thumb:hover { background: #2563eb; }
        .animate-fadeIn { animation: fadeIn 0.4s ease-out; }
        @keyframes fadeIn { from { opacity: 0; transform: translateY(10px); } to { opacity: 1; transform: translateY(0); } }
      `}} />
    </div>
  );
};

export default ProjectReport;
