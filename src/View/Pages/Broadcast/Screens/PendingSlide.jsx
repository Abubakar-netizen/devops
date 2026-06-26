import React from 'react';

const PendingSlide = ({ data }) => {
  const tasks = data?.tasks || [];
  const employees = data?.employees || [];

  const pendingTasks = tasks.filter(t => t.status === 'Pending');
  const notStartedTasks = tasks.filter(t => t.status === 'Not Started' || t.status === 'To Do');
  const waitingEmployees = employees.filter(e => e.todayStats?.status === 'Awaiting Assignment');
  
  const pendingCount = pendingTasks.length;
  const notStartedCount = notStartedTasks.length;
  const waitingCount = waitingEmployees.length;

  const displayTasks = [...pendingTasks, ...notStartedTasks].slice(0, 9);

  return (
    <div className="h-full flex flex-col">
      <div className="flex items-center gap-4 mb-6">
        <div className="w-10 h-10 rounded-xl bg-amber-500/20 border border-amber-500/30 flex items-center justify-center text-amber-500 text-xl shadow-[0_0_15px_rgba(245,158,11,0.3)]">
          🕒
        </div>
        <div>
          <h2 className="text-xl font-semibold text-white flex items-center gap-2">
            PENDING <span className="px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-400 text-[9px] border border-amber-500/30">{pendingCount + notStartedCount} Tasks</span>
          </h2>
          <p className="text-[10px] text-slate-400 uppercase tracking-widest mt-0.5">Tasks awaiting start, and employees waiting for task assignments</p>
        </div>
      </div>

      <div className="flex gap-4 mb-8">
        {[
          { label: 'Pending Tasks', value: pendingCount, color: 'amber', icon: '🕒' },
          { label: 'Not Started', value: notStartedCount, color: 'slate', icon: '⏱' },
          { label: 'Waiting For Task', value: waitingCount, color: 'amber', icon: '👥' },
          { label: 'Total Tasks', value: tasks.length, color: 'cyan', icon: '☑' }
        ].map((stat, i) => (
          <div key={i} className={`flex-1 p-4 rounded-xl border bg-[#0f172a]/80 border-slate-800`}>
            <div className={`flex items-center gap-2 text-[8px] font-semibold uppercase tracking-widest text-slate-500 mb-2`}>
              <div className={`w-4 h-4 rounded flex items-center justify-center bg-${stat.color}-500/10 text-${stat.color}-500 border border-${stat.color}-500/20`}>
                {stat.icon}
              </div>
              {stat.label}
            </div>
            <div className="text-3xl font-semibold text-white">{stat.value}</div>
          </div>
        ))}
      </div>

      <div className="flex-1 overflow-y-auto custom-scrollbar">
        <p className="text-[9px] text-slate-500 uppercase tracking-widest font-semibold mb-3">Pending & Not-Started Tasks</p>
        <div className="grid grid-cols-3 gap-4">
          {displayTasks.map((task, i) => (
            <div key={task._id || i} className="p-4 rounded-xl border bg-[#1e293b]/40 border-slate-800">
              <div className="flex justify-between items-start mb-4">
                <div>
                  <h4 className="text-[13px] font-semibold text-white truncate max-w-[150px]">{task.title || task.name || 'Untitled Task'}</h4>
                  <p className="text-[10px] text-slate-500">Task</p>
                </div>
                <span className={`px-2 py-0.5 rounded-full border text-[8px] font-semibold uppercase tracking-widest
                  ${task.status === 'Pending' ? 'bg-amber-500/10 border-amber-500/30 text-amber-400' : 'bg-slate-800 border-slate-700 text-slate-400'}`}>
                  {task.status}
                </span>
              </div>
              <div className="pt-3 border-t border-slate-800/50">
                <h5 className="text-[11px] font-semibold text-white truncate">{task.project?.name || 'No Project'}</h5>
                <div className="flex justify-between items-end mt-1">
                  <p className="text-[9px] text-slate-500 truncate max-w-[100px]">{task.client?.name || 'Internal'}</p>
                  {task.deadline && (
                     <p className="text-[8px] font-semibold text-slate-600">Due {new Date(task.deadline).toLocaleDateString()}</p>
                  )}
                </div>
              </div>
            </div>
          ))}
          {displayTasks.length === 0 && (
            <div className="col-span-3 py-10 text-center text-slate-500 text-sm font-semibold">
              No pending tasks at the moment.
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default PendingSlide;
