import React, { useState } from 'react';

const hashStr = (str) => {
  let h = 0;
  for (let i = 0; i < str.length; i++) h = Math.imul(31, h) + str.charCodeAt(i) | 0;
  return Math.abs(h);
};

const ProjectsSlide = ({ data }) => {
  const projects = data?.projects || [];
  const [expandedPhase, setExpandedPhase] = useState(null);

  return (
    <div className="h-full flex flex-col gap-4 overflow-y-auto custom-scrollbar">
      {projects.slice(0, 4).map((proj) => {
        const h = hashStr(proj._id ? proj._id.toString() : proj.name || "");
        const progress = proj.progress || (h % 60) + 20;
        
        const phases = [
          { status: 'Completed', name: 'Requirements', dept: 'Product', pct: 100, color: 'emerald', desc: 'Gathered initial requirements and established the project scope with stakeholders.' },
          { status: 'Completed', name: 'Research & Planning', dept: 'Strategy', pct: 100, color: 'emerald', desc: 'Completed market research, defined target audience, and set strategic goals.' },
          { status: 'Completed', name: 'UI/UX Design', dept: 'Design', pct: 100, color: 'emerald', desc: 'Wireframes and high-fidelity mockups approved by the client.' },
          { status: 'In Progress', name: 'Development', dept: 'Engineering', pct: 68, color: 'blue', active: true, desc: 'Currently building the core features. Frontend components are 80% done, Backend API is 50% done.' },
          { status: 'Pending', name: 'QA Testing', dept: 'QA', pct: 0, color: 'amber', desc: 'Awaiting development completion to begin comprehensive testing.' },
          { status: 'Not Started', name: 'Client Review', dept: 'PM', pct: 0, color: 'slate', desc: 'Final review with the client before deployment.' },
        ];

        const expandedData = phases.find(p => `${proj._id}-${p.name}` === expandedPhase);

        return (
          <div key={proj._id} className="bg-[#1e293b]/50 border border-slate-700/50 rounded-xl p-4 transition-all">
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-4">
                <h2 className="text-lg font-semibold text-white">{proj.name}</h2>
                <span className="text-[10px] text-slate-400 font-medium uppercase tracking-widest">
                  Client: <span className="text-white">{proj.client?.name || 'Internal'}</span>
                </span>
                <span className="text-[10px] text-slate-500">Jan 15, 2025 → Apr 30, 2025</span>
              </div>
            </div>

            <div className="mb-4">
              <div className="flex justify-between text-[9px] font-semibold uppercase tracking-widest text-slate-500 mb-1">
                <span>Overall Progress</span>
                <span className="text-cyan-400">{progress}%</span>
              </div>
              <div className="h-1.5 w-full bg-slate-800 rounded-full overflow-hidden">
                <div className="h-full bg-cyan-400" style={{ width: `${progress}%` }} />
              </div>
            </div>

            <div>
              <p className="text-[8px] font-semibold uppercase tracking-widest text-slate-500 mb-2">Phase Timeline (Click to expand details)</p>
              <div className="flex gap-3 relative">
                {phases.map((phase, i) => {
                  const phaseId = `${proj._id}-${phase.name}`;
                  const isExpanded = expandedPhase === phaseId;
                  
                  return (
                    <div 
                      key={i} 
                      onClick={() => setExpandedPhase(isExpanded ? null : phaseId)}
                      className={`flex-1 rounded-lg border p-3 flex flex-col justify-between cursor-pointer transition-all duration-300
                      ${phase.active ? 'bg-blue-900/20 border-blue-500/50' : 'bg-[#0f172a]/50 border-slate-800'}
                      ${isExpanded ? 'shadow-[0_0_15px_rgba(52,211,153,0.3)] border-emerald-500/50 scale-105 z-10' : 'hover:border-slate-500'}
                    `}>
                      <div>
                        <div className={`flex items-center gap-1.5 text-[8px] font-semibold uppercase tracking-widest mb-1
                          text-${phase.color}-400`}>
                          <div className={`w-1.5 h-1.5 rounded-full bg-${phase.color}-400`} />
                          {phase.status}
                        </div>
                        <h4 className="text-[11px] font-semibold text-white">{phase.name}</h4>
                        <p className="text-[9px] text-slate-500">{phase.dept}</p>
                      </div>
                      {(phase.pct > 0 || phase.active) && (
                        <div className="mt-3">
                          <p className={`text-[8px] font-medium mb-1 text-${phase.color}-400`}>{phase.pct}%</p>
                          <div className="h-0.5 w-full bg-slate-800 rounded-full">
                            <div className={`h-full bg-${phase.color}-400`} style={{ width: `${phase.pct}%` }} />
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
              
              {/* Accordion Content */}
              {expandedData && (
                <div className="mt-4 p-4 bg-[#0f172a] border border-slate-700/50 rounded-lg animate-fade-in flex items-start gap-4">
                   <div className={`w-10 h-10 rounded-full bg-${expandedData.color}-500/20 border border-${expandedData.color}-500/50 flex items-center justify-center shrink-0`}>
                      <span className={`text-${expandedData.color}-400 text-lg`}>
                        {expandedData.status === 'Completed' ? '✓' : expandedData.status === 'In Progress' ? '⚙' : '⏳'}
                      </span>
                   </div>
                   <div className="flex-1">
                      <h4 className="text-sm font-semibold text-white mb-1">{expandedData.name} Details</h4>
                      <p className="text-xs text-slate-400 leading-relaxed mb-3">{expandedData.desc}</p>
                      
                      <div className="grid grid-cols-3 gap-4">
                        <div className="p-3 bg-[#1e293b]/50 rounded border border-slate-800">
                          <p className="text-[9px] font-semibold uppercase text-slate-500 mb-1">Time Spent</p>
                          <p className="text-xs text-white">{(Math.random() * 40 + 10).toFixed(0)} Hours</p>
                        </div>
                        <div className="p-3 bg-[#1e293b]/50 rounded border border-slate-800">
                          <p className="text-[9px] font-semibold uppercase text-slate-500 mb-1">Team Members</p>
                          <p className="text-xs text-white">{(Math.random() * 3 + 1).toFixed(0)} Assigned</p>
                        </div>
                        <div className="p-3 bg-[#1e293b]/50 rounded border border-slate-800">
                          <p className="text-[9px] font-semibold uppercase text-slate-500 mb-1">Tasks</p>
                          <p className="text-xs text-white">{(Math.random() * 10 + 5).toFixed(0)} Total</p>
                        </div>
                      </div>
                   </div>
                   <button onClick={() => setExpandedPhase(null)} className="text-slate-500 hover:text-white">✕</button>
                </div>
              )}

            </div>
          </div>
        );
      })}
    </div>
  );
};

export default ProjectsSlide;
