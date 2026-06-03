export const getOverdueString = (task) => {
    const deadline = new Date(task.date);

    // Which timestamp to use for calculating how late it was submitted?
    // 1. If it has submittedAt (mostly for newer collaborative tasks), use that.
    // 2. Otherwise use updatedAt if it's Completed or Under Review as a close estimate.
    // 3. If currently pending/in progress, use now.
    let completionDate = new Date(); // default to now

    const isFinished = task.status === "Completed" || task.status === "Under Review" || task.status === "Late Submission";

    if (isFinished) {
        if (task.submittedAt) {
            completionDate = new Date(task.submittedAt);
        } else if (task.updatedAt) {
            // Fallback for older tasks
            completionDate = new Date(task.updatedAt);
        }
    }

    // If the deadline hasn't passed and the task isn't "originally late", it's not overdue.
    // However, if the task was already completed and is marked as wasOriginallyLate, 
    // we do show it. We calculate difference between completionDate and deadline.

    const isCurrentlyOverdue = !isFinished && completionDate > deadline;
    const wasLate = isFinished && task.wasOriginallyLate;

    if (!isCurrentlyOverdue && !wasLate) {
        return null;
    }

    const diff = completionDate - deadline;
    if (diff <= 0) return null; // Edge case safeguard

    const hours = Math.floor(diff / (1000 * 60 * 60));
    const days = Math.floor(hours / 24);
    const overdueString = days > 0 ? `${days}d ${hours % 24}h` : `${hours}h`;

    return overdueString;
};

export const getActiveOffDays = (employee, date, globalWeeklyOffs) => {
    if (!employee || (!employee.rosterHistory && !employee.weeklyOffs)) {
        return globalWeeklyOffs || [0];
    }

    // Support both direct array (if fetched recently) and historic array
    const rosterHistory = employee.rosterHistory || [];

    if (rosterHistory.length === 0) {
        return employee.weeklyOffs || globalWeeklyOffs || [0];
    }

    let activeRoster = null;
    for (let i = rosterHistory.length - 1; i >= 0; i--) {
        if (new Date(rosterHistory[i].effectiveFrom).getTime() <= date.getTime()) {
            activeRoster = rosterHistory[i];
            break;
        }
    }

    if (!activeRoster) {
        return globalWeeklyOffs || [0];
    }

    return activeRoster.daysOff;
};

export const formatDateConsistent = (dateInput) => {
    if (!dateInput) return "No Due Date";
    const date = new Date(dateInput);
    if (isNaN(date.getTime())) return "Invalid Date";

    const day = String(date.getDate()).padStart(2, '0');
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const year = date.getFullYear();

    let hours = date.getHours();
    const minutes = String(date.getMinutes()).padStart(2, '0');
    const ampm = hours >= 12 ? 'PM' : 'AM';
    hours = hours % 12;
    hours = hours ? hours : 12; // the hour '0' should be '12'
    const strTime = `${String(hours).padStart(2, '0')}:${minutes} ${ampm}`;

    return `${day}/${month}/${year}, ${strTime}`;
};

export const formatDateOnlyConsistent = (dateInput) => {
    if (!dateInput) return "-";
    const date = new Date(dateInput);
    if (isNaN(date.getTime())) return "Invalid Date";

    const day = String(date.getDate()).padStart(2, '0');
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const year = date.getFullYear();

    return `${day}/${month}/${year}`;
};

