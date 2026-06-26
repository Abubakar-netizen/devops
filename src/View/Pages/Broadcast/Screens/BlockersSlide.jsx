import React from 'react';

const BlockersSlide = ({ data }) => {
  return (
    <div className="h-full flex flex-col">
      <div className="flex items-center gap-4 mb-6">
        <div className="w-10 h-10 rounded-xl bg-rose-500/20 border border-rose-500/30 flex items-center justify-center text-rose-500 text-xl shadow-[0_0_15px_rgba(244,63,94,0.3)]">
          🛡️
        </div>
        <div>
          <h2 className="text-xl font-semibold text-white flex items-center gap-2">
            BLOCKERS <span className="px-2 py-0.5 rounded-full bg-rose-500/20 text-rose-400 text-[9px] border border-rose-500/30">3 Active</span>
          </h2>
          <p className="text-[10px] text-slate-400 uppercase tracking-widest mt-0.5">All active blockers and delayed phases across projects</p>
        </div>
      </div>

      <div className="flex gap-4 mb-8">
        {[
          { label: 'Total Blockers', value: '3', color: 'rose' },
          { label: 'Blocked Phases', value: '2', color: 'rose' },
          { label: 'Delayed Phases', value: '2', color: 'amber' },
          { label: 'Projects Affected', value: '3', color: 'amber' }
        ].map((stat, i) => (
          <div key={i} className={`flex-1 p-4 rounded-xl border bg-slate-900/50 border-slate-800 shadow-[inset_0_2px_15px_rgba(0,0,0,0.2)]`}>
            <div className={`flex items-center gap-2 text-[8px] font-semibold uppercase tracking-widest text-slate-500 mb-2`}>
              <div className={`w-4 h-4 rounded flex items-center justify-center bg-${stat.color}-500/10 text-${stat.color}-500 border border-${stat.color}-500/20`}>
                {stat.color === 'rose' ? '🛡️' : '⚠️'}
              </div>
              {stat.label}
            </div>
            <div className="text-3xl font-semibold text-white">{stat.value}</div>
          </div>
        ))}
      </div>

      <div className="flex flex-col gap-3">
        {/* Mock Data for Blockers */}
        {[
          { 
            proj: 'E-Commerce Platform Redesign', client: 'RetailMax Global', phase: 'UI/UX Design', dept: 'Design', 
            task: 'Homepage Redesign', reason: 'Waiting for brand assets from client', status: 'Delayed', priority: 'High',
            resName: 'Fatima Noor', resInit: 'FN', overdue: '3 Days', borderColor: 'border-amber-500/50'
          },
          { 
            proj: 'Mobile Banking Application', client: 'FinanceHub Ltd', phase: 'Development', dept: 'Engineering', 
            task: 'Payment Gateway Integration', reason: 'Waiting for client API credentials', status: 'Blocked', priority: 'Critical',
            resName: 'Ali Raza', resInit: 'AR', overdue: '2 Days', borderColor: 'border-rose-500/50'
          }
        ].map((blocker, i) => (
          <div key={i} className={`p-4 rounded-xl border bg-[#1e293b]/40 flex items-center justify-between shadow-lg ${blocker.borderColor}`}>
            <div className="w-1/4">
              <p className="text-[8px] text-slate-500 uppercase tracking-widest font-semibold mb-1">Project</p>
              <h4 className="text-[12px] font-semibold text-white">{blocker.proj}</h4>
              <p className="text-[9px] text-slate-400 mb-2">{blocker.client}</p>
              <div className="flex gap-2">
                <span className={`px-2 py-0.5 rounded border text-[8px] font-semibold uppercase tracking-widest
                  ${blocker.status === 'Delayed' ? 'bg-amber-500/10 border-amber-500/30 text-amber-400' : 'bg-rose-500/10 border-rose-500/30 text-rose-400'}`}>
                  {blocker.status}
                </span>
                <span className="px-2 py-0.5 rounded border border-slate-700 bg-slate-800 text-slate-300 text-[8px] font-semibold uppercase tracking-widest">
                  {blocker.priority}
                </span>
              </div>
            </div>

            <div className="w-1/4">
              <p className="text-[8px] text-slate-500 uppercase tracking-widest font-semibold mb-1">Phase / Department</p>
              <h4 className="text-[12px] font-semibold text-white">{blocker.phase}</h4>
              <p className="text-[9px] text-slate-400">{blocker.dept}</p>
            </div>

            <div className="w-1/3">
              <p className="text-[8px] text-slate-500 uppercase tracking-widest font-semibold mb-1">Task & Reason</p>
              <h4 className="text-[12px] font-semibold text-white">{blocker.task}</h4>
              <p className="text-[10px] text-slate-400 mt-1 line-clamp-1">{blocker.reason}</p>
            </div>

            <div className="w-1/6 flex flex-col items-end">
              <p className="text-[8px] text-slate-500 uppercase tracking-widest font-semibold mb-2">Responsible</p>
              <div className="flex items-center gap-2 mb-2">
                <div className={`w-6 h-6 rounded flex items-center justify-center text-[9px] font-semibold border
                  ${blocker.status === 'Delayed' ? 'bg-amber-900/50 border-amber-500/30 text-amber-400' : 'bg-rose-900/50 border-rose-500/30 text-rose-400'}`}>
                  {blocker.resInit}
                </div>
                <span className="text-[11px] font-semibold text-white">{blocker.resName}</span>
              </div>
              <p className="text-[9px] font-semibold text-rose-400">⏱ Overdue {blocker.overdue}</p>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

export default BlockersSlide;
