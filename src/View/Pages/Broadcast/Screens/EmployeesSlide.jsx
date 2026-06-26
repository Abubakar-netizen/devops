import React from 'react';

const hashStr = (str) => {
  let h = 0;
  for (let i = 0; i < str.length; i++) h = Math.imul(31, h) + str.charCodeAt(i) | 0;
  return Math.abs(h);
};

const EmployeesSlide = ({ data }) => {
  const employees = data?.employees || [];

  return (
    <div className="h-full flex flex-col">
      <table className="w-full text-left border-separate border-spacing-y-2">
        <thead>
          <tr className="text-[8px] font-semibold uppercase tracking-widest text-slate-500">
            <th className="px-4 py-2 font-semibold">Employee</th>
            <th className="px-4 py-2 font-semibold">Check-In</th>
            <th className="px-4 py-2 font-semibold">Status</th>
            <th className="px-4 py-2 font-semibold">On Break</th>
            <th className="px-4 py-2 font-semibold">Break Taken</th>
            <th className="px-4 py-2 font-semibold">Current Task</th>
            <th className="px-4 py-2 font-semibold">Overdue By</th>
            <th className="px-4 py-2 font-semibold text-center">Done</th>
            <th className="px-4 py-2 font-semibold text-center">Pending</th>
            <th className="px-4 py-2 font-semibold">Waiting For Task</th>
          </tr>
        </thead>
        <tbody>
          {employees.slice(0, 7).map((emp) => {
            const stats = emp.todayStats || {};
            const initials = emp.fullName?.split(" ").map(x => x[0]).join("").toUpperCase().slice(0, 2);
            
            const realStatus = stats.status || (emp.department ? 'Offline' : 'Inactive');
            
            let uiStatus = 'Working';
            if (realStatus.includes('Break')) uiStatus = 'On Break';
            else if (realStatus.includes('Awaiting')) uiStatus = 'Waiting';
            else if (realStatus.includes('Offline') || realStatus.includes('Inactive')) uiStatus = 'Offline';
            else if (realStatus.includes('Meeting')) uiStatus = 'In Meeting';
            else uiStatus = 'Working';

            const myTasks = data?.tasks?.filter(t => t.employees?.some(e => (e._id || e).toString() === emp._id.toString())) || [];
            
            let isOverdue = false;
            let overdueTime = '--';
            if (emp.activeTask && emp.activeTask.deadline) {
                const dl = new Date(emp.activeTask.deadline);
                if (dl < new Date()) {
                    isOverdue = true;
                    const diff = Date.now() - dl.getTime();
                    overdueTime = `${Math.floor(diff / 3600000)}h ${Math.floor((diff % 3600000) / 60000)}m`;
                }
            }

            const doneCount = myTasks.filter(t => t.status === 'Completed').length;
            const pendingCount = myTasks.filter(t => t.status === 'Pending').length;
            
            const firstCheckInStr = stats.firstCheckIn 
              ? new Date(stats.firstCheckIn).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) 
              : '--:--';
              
            const isOnBreak = uiStatus === 'On Break';
            
            let waitingTime = '--';
            if (uiStatus === 'Waiting' && stats.lastStatusChange) {
                const diff = Date.now() - new Date(stats.lastStatusChange).getTime();
                waitingTime = `${Math.floor(diff / 3600000)}h ${Math.floor((diff % 3600000) / 60000)}m`;
            }

            const statusMap = {
              "Overdue": "bg-rose-500/10 border-rose-500/20 text-rose-400",
              "On Break": "bg-amber-500/10 border-amber-500/20 text-amber-400",
              "In Meeting": "bg-purple-500/10 border-purple-500/20 text-purple-400",
              "Waiting": "bg-amber-500/10 border-amber-500/20 text-amber-400",
              "Working": "bg-emerald-500/10 border-emerald-500/20 text-emerald-400",
              "Offline": "bg-slate-500/10 border-slate-500/20 text-slate-400",
            };

            const displayStatus = isOverdue ? "Overdue" : uiStatus;
            
            return (
              <tr key={emp._id} className={`bg-[#1e293b]/40 rounded-xl ${isOverdue ? 'border border-rose-500/30' : 'border border-slate-800/50'}`}>
                <td className="px-4 py-3 rounded-l-xl">
                  <div className="flex items-center gap-3">
                    <div className="w-8 h-8 rounded-lg bg-blue-900/50 flex items-center justify-center text-blue-400 font-semibold text-xs border border-blue-500/20">
                      {initials}
                    </div>
                    <div>
                      <p className="text-[11px] font-semibold text-white">{emp.fullName}</p>
                      <p className="text-[9px] text-slate-500">{typeof emp.department === 'object' ? emp.department?.name : emp.department || emp.designation || 'Engineering'}</p>
                    </div>
                  </div>
                </td>
                <td className="px-4 py-3">
                  <p className="text-[9px] text-slate-500">Check-In</p>
                  <p className="text-[10px] font-semibold text-white">{firstCheckInStr}</p>
                </td>
                <td className="px-4 py-3">
                  <span className={`px-2 py-0.5 rounded-full border text-[9px] font-semibold uppercase tracking-widest ${statusMap[displayStatus] || statusMap['Offline']}`}>
                    {displayStatus}
                  </span>
                </td>
                <td className="px-4 py-3">
                  <p className="text-[9px] text-slate-500">On Break</p>
                  <p className={`text-[10px] font-semibold ${isOnBreak ? 'text-amber-400' : 'text-emerald-400'}`}>{isOnBreak ? 'Yes' : 'No'}</p>
                </td>
                <td className="px-4 py-3">
                  <p className="text-[9px] text-slate-500">Break Taken</p>
                  <p className="text-[10px] font-semibold text-white">{Math.floor((stats.break || 0) / 3600)}h {Math.floor(((stats.break || 0) % 3600) / 60)}m</p>
                </td>
                <td className="px-4 py-3">
                  <p className="text-[9px] text-slate-500">Current Task</p>
                  <p className={`text-[10px] font-semibold truncate max-w-[150px] ${isOverdue ? 'text-rose-400' : uiStatus === 'Waiting' ? 'text-amber-400' : uiStatus === 'Offline' ? 'text-slate-500' : 'text-white'}`}>
                    {emp.activeTask?.title || (uiStatus === 'Waiting' ? 'Waiting for Task' : uiStatus === 'Offline' ? '—' : 'No Active Task')}
                  </p>
                </td>
                <td className="px-4 py-3">
                  <p className="text-[9px] text-slate-500">Overdue By</p>
                  {isOverdue ? (
                    <p className="text-[10px] font-semibold text-rose-400">⏱ {overdueTime}</p>
                  ) : (
                    <p className="text-[10px] font-semibold text-slate-600">—</p>
                  )}
                </td>
                <td className="px-4 py-3 text-center">
                  <div className="flex flex-col items-center">
                    <span className="text-[12px] font-semibold text-emerald-400">{doneCount}</span>
                    <span className="text-[8px] text-slate-500 uppercase">Done</span>
                  </div>
                </td>
                <td className="px-4 py-3 text-center">
                  <div className="flex flex-col items-center">
                    <span className="text-[12px] font-semibold text-amber-400">{pendingCount}</span>
                    <span className="text-[8px] text-slate-500 uppercase">Pending</span>
                  </div>
                </td>
                <td className="px-4 py-3 rounded-r-xl">
                  <p className="text-[9px] text-slate-500">Waiting For Task</p>
                  {uiStatus === 'Waiting' ? (
                     <p className="text-[10px] font-semibold text-amber-400">{waitingTime}</p>
                  ) : (
                     <p className="text-[10px] font-semibold text-slate-600">—</p>
                  )}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
};

export default EmployeesSlide;
