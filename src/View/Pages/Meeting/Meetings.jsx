import React, { useState, useEffect, useCallback } from "react";
import axios from "axios";
import { useNavigate, Navigate } from "react-router-dom";
import { useAuth } from "../../../context/AuthContext";
import { useTheme } from "../../../context/ThemeContext";
import { useToast } from "../../../context/ToastContext";
import { API_BASE_URL } from "../../../config";
import {
  IoVideocamOutline,
  IoAddOutline,
  IoCalendarOutline,
  IoPeopleOutline,
  IoTimeOutline,
  IoCloseOutline,
  IoCheckmarkCircleOutline,
  IoPersonOutline,
  IoDocumentTextOutline,
  IoTrashOutline,
  IoBanOutline,
  IoSearchOutline,
  IoChevronDownOutline,
  IoSparklesOutline,
  IoChatbubbleEllipsesOutline,
} from "react-icons/io5";

const STATUS_COLORS = {
  upcoming: { bg: "bg-amber-100 text-amber-700", dot: "bg-amber-400" },
  ongoing:  { bg: "bg-emerald-100 text-emerald-700", dot: "bg-emerald-400 animate-pulse" },
  completed:{ bg: "bg-slate-100 text-slate-500", dot: "bg-slate-400" },
  cancelled:{ bg: "bg-rose-100 text-rose-600", dot: "bg-rose-400" },
};

const formatDate = (d) =>
  new Date(d).toLocaleString("en-US", {
    weekday: "short", month: "short", day: "numeric",
    year: "numeric", hour: "numeric", minute: "2-digit", hour12: true,
  });

const canJoin = (meeting) => {
  if (meeting.status === "cancelled" || meeting.status === "completed") return false;
  const now = Date.now();
  const start = new Date(meeting.scheduledAt).getTime();
  return now >= start - 5 * 60 * 1000; // allow joining 5 min before
};

// ────────── Avatar Stack ──────────────────────────────────────────────────────
const AvatarStack = ({ attendees = [] }) => (
  <div className="flex -space-x-2">
    {attendees.slice(0, 4).map((a, i) =>
      a.profilePicture ? (
        <img
          key={i}
          src={`${API_BASE_URL}${a.profilePicture}`}
          alt={a.fullName}
          title={a.fullName}
          className="w-7 h-7 rounded-full border-2 border-white object-cover"
         onError={(e) => { e.target.onerror = null; e.target.src = `https://ui-avatars.com/api/?name=${encodeURIComponent(a.fullName || a.name || "User")}&background=random&color=fff&rounded=true`; }} />
      ) : (
        <div
          key={i}
          title={a.fullName}
          className="w-7 h-7 rounded-full border-2 border-white bg-indigo-500 text-white flex items-center justify-center font-medium text-[10px] uppercase"
        >
          {(a.fullName || "U").charAt(0)}
        </div>
      )
    )}
    {attendees.length > 4 && (
      <div className="w-7 h-7 rounded-full border-2 border-white bg-indigo-100 text-indigo-600 text-[10px] font-medium flex items-center justify-center">
        +{attendees.length - 4}
      </div>
    )}
  </div>
);

// ────────── Meeting Card ──────────────────────────────────────────────────────
const MeetingCard = ({ meeting, isAdmin, onJoin, onCancel, onDelete, onNotes, onChat, isDarkMode }) => {
  const sc = STATUS_COLORS[meeting.status] || STATUS_COLORS.upcoming;
  const joinable = canJoin(meeting);

  return (
    <div className={`rounded-lg border p-4 transition-all hover:shadow-lg ${
      isDarkMode ? "bg-slate-900 border-slate-800" : "bg-white border-slate-100"
    }`}>
      <div className="flex items-start justify-between gap-2 mb-3">
        <div className="flex-1 min-w-0">
          <h3 className={`font-medium text-xs truncate ${isDarkMode ? "text-white" : "text-slate-800"}`}>
            {meeting.title}
          </h3>
          {meeting.description && (
            <p className={`text-xs mt-0.5 truncate ${isDarkMode ? "text-slate-400" : "text-slate-500"}`}>
              {meeting.description}
            </p>
          )}
        </div>
        <span className={`flex items-center gap-1 px-2 py-1 rounded-md text-[10px] font-medium uppercase tracking-wide flex-shrink-0 ${sc.bg}`}>
          <span className={`w-1.5 h-1.5 rounded-full ${sc.dot}`} />
          {meeting.status}
        </span>
      </div>

      <div className={`space-y-1.5 text-xs mb-4 ${isDarkMode ? "text-slate-400" : "text-slate-500"}`}>
        <div className="flex items-center gap-1.5">
          <IoCalendarOutline size={13} />
          <span>{formatDate(meeting.scheduledAt)}</span>
        </div>
        <div className="flex items-center gap-1.5">
          <IoTimeOutline size={13} />
          <span>{meeting.duration} minutes</span>
        </div>
        <div className="flex items-center gap-1.5">
          <IoPersonOutline size={13} />
          <span>Organizer: <strong className={isDarkMode ? "text-slate-200" : "text-slate-700"}>{meeting.organizer?.fullName || "—"}</strong></span>
        </div>
      </div>

      <div className="flex items-center justify-between">
        <AvatarStack attendees={meeting.attendees || []} />
        <div className="flex items-center gap-2">
          {isAdmin && meeting.status === "completed" && (
            <button
              onClick={() => onNotes(meeting)}
              className="p-1.5 rounded-md text-indigo-500 hover:bg-indigo-50 transition-colors"
              title="Add Notes"
            >
              <IoDocumentTextOutline size={15} />
            </button>
          )}
          {isAdmin && meeting.status === "upcoming" && (
            <button
              onClick={() => onCancel(meeting._id)}
              className="p-1.5 rounded-md text-amber-500 hover:bg-amber-50 transition-colors"
              title="Cancel Meeting"
            >
              <IoBanOutline size={15} />
            </button>
          )}
          {isAdmin && (
            <button
              onClick={() => onDelete(meeting._id)}
              className="p-1.5 rounded-md text-rose-500 hover:bg-rose-50 transition-colors"
              title="Delete Meeting"
            >
              <IoTrashOutline size={15} />
            </button>
          )}
          {meeting.chatHistory && meeting.chatHistory.length > 0 && (
            <button
              onClick={() => onChat(meeting)}
              className="flex items-center gap-1.5 px-3 py-1.5 bg-indigo-50 hover:bg-indigo-100 text-indigo-600 text-[10px] font-medium rounded-md transition-all active:scale-95 border border-indigo-100"
              title="View Chat History"
            >
              <IoChatbubbleEllipsesOutline size={13} />
              Chat
            </button>
          )}
          {meeting.aiSummary && (
            <button
              onClick={() => {
                const blob = new Blob([meeting.aiSummary.replace(/<br\/>/g, '\n')], { type: 'text/plain' });
                const url = window.URL.createObjectURL(blob);
                const a = document.createElement('a');
                a.href = url;
                a.download = `Summary_${meeting.title}.txt`;
                a.click();
              }}
              className="flex items-center gap-1.5 px-3 py-1.5 bg-emerald-50 hover:bg-emerald-100 text-emerald-600 text-[10px] font-medium rounded-md transition-all active:scale-95 border border-emerald-100"
              title="Download Summary"
            >
              <IoSparklesOutline size={13} />
              Summary
            </button>
          )}
          {joinable && (
            <button
              onClick={() => onJoin(meeting)}
              className="flex items-center gap-1.5 px-3 py-1.5 bg-indigo-600 hover:bg-indigo-700 text-white text-[10px] font-medium rounded-md transition-all active:scale-95 shadow-md shadow-indigo-500/30"
            >
              <IoVideocamOutline size={13} />
              Join Call
            </button>
          )}
        </div>
      </div>

      {meeting.notes && (
        <div className={`mt-3 pt-3 border-t text-xs ${isDarkMode ? "border-slate-800 text-slate-400" : "border-slate-100 text-slate-500"}`}>
          <p className="font-medium text-[10px] uppercase tracking-wider mb-1">Meeting Notes</p>
          <p className="leading-relaxed">{meeting.notes}</p>
        </div>
      )}
    </div>
  );
};

// ────────── Schedule Meeting Modal ────────────────────────────────────────────
const ScheduleModal = ({ onClose, onCreated, organizerId, isDarkMode }) => {
  const [form, setForm] = useState({
    title: "", description: "", scheduledAt: "", duration: 60, attendees: [],
  });
  const [employees, setEmployees] = useState([]);
  const [loading, setLoading] = useState(false);
  const [search, setSearch] = useState("");

  useEffect(() => {
    axios.get(`${API_BASE_URL}/employees`).then((r) => {
      setEmployees((r.data.employees || r.data || []).filter(e => e._id !== organizerId));
    }).catch(() => {});
  }, [organizerId]);

  const toggleAttendee = (id) => {
    setForm((p) => ({
      ...p,
      attendees: p.attendees.includes(id)
        ? p.attendees.filter((a) => a !== id)
        : [...p.attendees, id],
    }));
  };

  const filtered = employees.filter((e) =>
    e.fullName?.toLowerCase().includes(search.toLowerCase())
  );

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!form.title || !form.scheduledAt) return;
    setLoading(true);
    try {
      const scheduledDate = new Date(form.scheduledAt);
      const res = await axios.post(`${API_BASE_URL}/meetings`, {
        ...form,
        scheduledAt: scheduledDate.toISOString(),
        organizerId,
        adminId: organizerId,
      });
      onCreated(res.data.message);
      onClose();
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const labelCls = `block text-xs font-medium uppercase tracking-wider mb-1 ${isDarkMode ? "text-slate-400" : "text-slate-500"}`;
  const inputCls = `w-full px-3 py-2 rounded-md border text-xs outline-none focus:ring-2 focus:ring-indigo-500/30 transition-all ${
    isDarkMode ? "bg-slate-800 border-slate-700 text-white" : "bg-white border-slate-200 text-slate-800"
  }`;

  return (
    <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-[300] flex items-center justify-center p-4">
      <div className={`w-full max-w-lg rounded-lg shadow-2xl ${isDarkMode ? "bg-slate-900" : "bg-white"} overflow-hidden`}>
        {/* Header */}
        <div className="bg-gradient-to-r from-indigo-600 to-violet-600 p-4 flex items-center justify-between">
          <div className="flex items-center gap-2 text-white">
            <IoVideocamOutline size={20} />
            <h2 className="font-medium text-xs tracking-wider uppercase">Schedule Meeting</h2>
          </div>
          <button onClick={onClose} className="text-white/70 hover:text-white transition-colors cursor-pointer">
            <IoCloseOutline size={22} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-4 space-y-3 max-h-[70vh] overflow-y-auto">
          <div>
            <label className={labelCls}>Meeting Title *</label>
            <input className={inputCls} placeholder="e.g. Weekly Standup" value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })} required />
          </div>
          <div>
            <label className={labelCls}>Description / Agenda</label>
            <textarea className={`${inputCls} resize-none`} rows={2} placeholder="What will be discussed?"
              value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className={labelCls}>Date & Time *</label>
              <input type="datetime-local" className={inputCls} value={form.scheduledAt}
                onChange={(e) => setForm({ ...form, scheduledAt: e.target.value })} required />
            </div>
            <div>
              <label className={labelCls}>Duration (min)</label>
              <select className={inputCls} value={form.duration}
                onChange={(e) => setForm({ ...form, duration: Number(e.target.value) })}>
                {[15, 30, 45, 60, 90, 120].map((d) => (
                  <option key={d} value={d}>{d} min</option>
                ))}
              </select>
            </div>
          </div>

          {/* Attendees */}
          <div>
            <label className={labelCls}>Invite Attendees ({form.attendees.length} selected)</label>
            <div className={`relative mb-2`}>
              <IoSearchOutline
                size={14}
                className={`absolute left-3 top-1/2 -translate-y-1/2 ${isDarkMode ? "text-slate-500" : "text-slate-400"}`}
              />
              <input
                className={`${inputCls} pl-8`}
                placeholder="Search employees..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>
            <div className={`rounded-md border overflow-hidden max-h-44 overflow-y-auto ${isDarkMode ? "border-slate-700" : "border-slate-200"}`}>
              {filtered.map((emp) => {
                const selected = form.attendees.includes(emp._id);
                return (
                  <div
                    key={emp._id}
                    onClick={() => toggleAttendee(emp._id)}
                    className={`flex items-center gap-2.5 px-3 py-2 cursor-pointer transition-colors ${
                      selected
                        ? (isDarkMode ? "bg-indigo-900/50" : "bg-indigo-50")
                        : (isDarkMode ? "hover:bg-slate-800" : "hover:bg-slate-50")
                    }`}
                  >
                    <div className={`w-4 h-4 rounded flex items-center justify-center border transition-all ${
                      selected ? "bg-indigo-600 border-indigo-600" : (isDarkMode ? "border-slate-600" : "border-slate-300")
                    }`}>
                      {selected && <IoCheckmarkCircleOutline size={12} className="text-white" />}
                    </div>
                    {emp.profilePicture ? (
                      <img
                        src={`${API_BASE_URL}${emp.profilePicture}`}
                        alt={emp.fullName}
                        className="w-7 h-7 rounded-full object-cover"
                       onError={(e) => { e.target.onerror = null; e.target.src = `https://ui-avatars.com/api/?name=${encodeURIComponent(emp.fullName || emp.name || "User")}&background=random&color=fff&rounded=true`; }} />
                    ) : (
                      <div className="w-7 h-7 rounded-full bg-indigo-500 text-white flex items-center justify-center font-medium text-[10px] uppercase">
                        {(emp.fullName || "U").charAt(0)}
                      </div>
                    )}
                    <div>
                      <p className={`text-xs font-medium ${isDarkMode ? "text-white" : "text-slate-800"}`}>{emp.fullName}</p>
                      <p className={`text-[10px] capitalize ${isDarkMode ? "text-slate-500" : "text-slate-400"}`}>{emp.role || "Employee"}</p>
                    </div>
                  </div>
                );
              })}
              {filtered.length === 0 && (
                <div className={`p-4 text-center text-xs ${isDarkMode ? "text-slate-500" : "text-slate-400"}`}>
                  No employees found
                </div>
              )}
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full py-2 bg-gradient-to-r from-indigo-600 to-violet-600 text-white font-medium text-xs rounded-md hover:opacity-90 transition-all active:scale-95 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {loading ? "Scheduling..." : "📅 Schedule Meeting"}
          </button>
        </form>
      </div>
    </div>
  );
};

// ────────── Notes Modal ───────────────────────────────────────────────────────
const NotesModal = ({ meeting, onClose, onSaved, isDarkMode, adminId }) => {
  const [notes, setNotes] = useState(meeting.notes || "");
  const [loading, setLoading] = useState(false);

  const handleSave = async () => {
    setLoading(true);
    try {
      await axios.patch(`${API_BASE_URL}/meetings/${meeting._id}/notes`, { notes, adminId });
      onSaved();
      onClose();
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-[300] flex items-center justify-center p-4">
      <div className={`w-full max-w-md rounded-lg shadow-2xl overflow-hidden ${isDarkMode ? "bg-slate-900" : "bg-white"}`}>
        <div className="bg-gradient-to-r from-emerald-600 to-teal-600 p-4 flex items-center justify-between">
          <div className="flex items-center gap-2 text-white">
            <IoDocumentTextOutline size={20} />
            <h2 className="font-medium text-xs uppercase tracking-wider">Meeting Notes</h2>
          </div>
          <button onClick={onClose} className="text-white/70 hover:text-white cursor-pointer"><IoCloseOutline size={22} /></button>
        </div>
        <div className="p-4 space-y-3">
          <p className={`text-xs font-medium ${isDarkMode ? "text-white" : "text-slate-700"}`}>{meeting.title}</p>
          <textarea
            className={`w-full px-3 py-2 rounded-md border text-xs outline-none focus:ring-2 focus:ring-emerald-500/30 resize-none h-40 ${
              isDarkMode ? "bg-slate-800 border-slate-700 text-white" : "bg-white border-slate-200 text-slate-800"
            }`}
            placeholder="Write meeting minutes, decisions made, follow-ups..."
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
          />
          <button
            onClick={handleSave}
            disabled={loading}
            className="w-full py-2 bg-gradient-to-r from-emerald-600 to-teal-600 text-white font-medium text-xs rounded-md hover:opacity-90 transition-all active:scale-95"
          >
            {loading ? "Saving..." : "✓ Save Notes"}
          </button>
        </div>
      </div>
    </div>
  );
};

// ────────── Summary Modal ────────────────────────────────────────────────────
const SummaryModal = ({ meeting, onClose, isDarkMode }) => (
  <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-[300] flex items-center justify-center p-4">
    <div className={`w-full max-w-2xl rounded-lg shadow-2xl overflow-hidden ${isDarkMode ? "bg-slate-900" : "bg-white"}`}>
      <div className="bg-gradient-to-r from-amber-500 to-orange-500 p-4 flex items-center justify-between">
        <div className="flex items-center gap-2 text-white">
          <IoSparklesOutline size={20} />
          <h2 className="font-medium text-xs uppercase tracking-wider">AI Meeting Summary</h2>
        </div>
        <button onClick={onClose} className="text-white/70 hover:text-white cursor-pointer"><IoCloseOutline size={22} /></button>
      </div>
      <div className="p-4 max-h-[70vh] overflow-y-auto">
        <h3 className={`text-base font-medium mb-4 ${isDarkMode ? "text-white" : "text-slate-800"}`}>{meeting.title}</h3>
        <div 
          className={`prose prose-sm max-w-none ${isDarkMode ? "text-slate-300" : "text-slate-600"}`}
          dangerouslySetInnerHTML={{ __html: (meeting.aiSummary || "").replace(/\n/g, '<br/>') }}
        />
      </div>
      <div className="p-4 border-t border-slate-800 flex justify-end">
        <button 
          onClick={() => {
            const blob = new Blob([(meeting.aiSummary || "").replace(/<br\/>/g, '\n')], { type: 'text/plain' });
            const url = window.URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = `Summary_${meeting.title}.txt`;
            a.click();
          }}
          className="px-4 py-2 bg-emerald-600 text-white rounded-md text-xs font-medium"
        >
          Download .txt
        </button>
        <button onClick={onClose} className="px-4 py-2 bg-indigo-600 text-white rounded-md text-xs font-medium">Close</button>
      </div>
    </div>
  </div>
);


// ────────── Chat History Modal ──────────────────────────────────────────────
const ChatHistoryModal = ({ meeting, onClose, isDarkMode }) => (
  <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-[300] flex items-center justify-center p-4">
    <div className={`w-full max-w-md rounded-lg shadow-2xl overflow-hidden ${isDarkMode ? "bg-slate-900" : "bg-white"}`}>
      <div className="bg-gradient-to-r from-indigo-600 to-violet-600 p-4 flex items-center justify-between">
        <div className="flex items-center gap-2 text-white">
          <IoChatbubbleEllipsesOutline size={20} />
          <h2 className="font-medium text-xs uppercase tracking-wider">Chat History</h2>
        </div>
        <button onClick={onClose} className="text-white/70 hover:text-white cursor-pointer"><IoCloseOutline size={22} /></button>
      </div>
      <div className="p-4 max-h-[60vh] overflow-y-auto space-y-3 text-left">
        {meeting.chatHistory?.map((m, i) => (
          <div key={i} className="flex flex-col">
            <div className={`rounded-lg px-4 py-2 text-xs ${isDarkMode ? "bg-slate-800 text-slate-200" : "bg-slate-50 text-slate-700"}`}>
              <div className="flex justify-between items-center mb-1">
                <span className="font-medium text-indigo-400">{m.userName}</span>
                <span className="opacity-50 text-[9px]">{new Date(m.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
              </div>
              <p className="leading-relaxed whitespace-pre-wrap">{m.text}</p>
            </div>
          </div>
        ))}
      </div>
      <div className="p-4 border-t border-slate-800 flex justify-end">
        <button onClick={onClose} className="px-4 py-2 bg-indigo-600 text-white rounded-md text-xs font-medium shadow-lg shadow-indigo-600/20 active:scale-95 transition-all">Close</button>
      </div>
    </div>
  </div>
);

// ────────── MAIN MEETINGS PAGE ────────────────────────────────────────────────
export default function Meetings() {
  const { user } = useAuth();
  const { isDarkMode } = useTheme();
  const { showToast } = useToast();
  const navigate = useNavigate();

  // ── All hooks must be declared before any conditional return ──
  const [meetings, setMeetings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState("upcoming");
  const [showSchedule, setShowSchedule] = useState(false);
  const [notesTarget, setNotesTarget] = useState(null);
  const [summaryTarget, setSummaryTarget] = useState(null);
  const [chatTarget, setChatTarget] = useState(null);
  const [isDeptHead, setIsDeptHead] = useState(false);

  useEffect(() => {
    if (!user?._id) return;
    axios.get(`${API_BASE_URL}/departments`)
      .then(res => {
        const depts = res.data.departments || res.data || [];
        const isHead = depts.some(d => {
          const headId = d.head?._id || d.head;
          return headId && String(headId) === String(user._id);
        });
        setIsDeptHead(isHead);
      })
      .catch(() => {});
  }, [user?._id]);

  const isAdmin =
    user?.role === "admin" ||
    user?.role === "superadmin" ||
    (user?.permissions || []).includes("view_admin_dashboard");

  const canSchedule =
    user?.role === "admin" || 
    user?.role === "superadmin" ||
    (user?.designation || "").toLowerCase().includes("admin") ||
    (user?.permissions || []).includes("manage_meetings") ||
    isDeptHead;

  const fetchMeetings = useCallback(async () => {
    try {
      setLoading(true);
      const endpoint = isAdmin
        ? `${API_BASE_URL}/meetings?adminId=${user._id}`
        : `${API_BASE_URL}/meetings/mine/${user._id}`;
      const res = await axios.get(endpoint);
      // Robust handling for both array and object responses
      const data = Array.isArray(res.data) ? res.data : (res.data.meetings || []);
      setMeetings(data);
    } catch {
      showToast("Failed to load meetings", "error");
    } finally {
      setLoading(false);
    }
  }, [isAdmin, showToast, user._id]);

  useEffect(() => {
    if (!user?._id) return;
    fetchMeetings();
    const interval = setInterval(fetchMeetings, 60000);
    return () => clearInterval(interval);
  }, [fetchMeetings, user?._id]);

  // ── Access guard — all employees can view meetings ──
  if (!user) return <Navigate to="/" replace />;

  const handleCancel = async (id) => {
    if (confirm("Are you sure you want to cancel this meeting?")) {
      try {
        await axios.patch(`${API_BASE_URL}/meetings/${id}/cancel`, { adminId: user._id });
        showToast("Meeting cancelled", "success");
        fetchMeetings();
      } catch { showToast("Failed to cancel meeting", "error"); }
    }
  };

  const handleDelete = async (id) => {
    if (confirm("Are you sure you want to permanently delete this meeting?")) {
      try {
        await axios.delete(`${API_BASE_URL}/meetings/${id}?adminId=${user._id}`);
        showToast("Meeting deleted", "success");
        fetchMeetings();
      } catch { showToast("Failed to delete meeting", "error"); }
    }
  };

  const handleJoin = (meeting) => {
    navigate(`/meetings/${meeting._id}/room`, { state: { meeting } });
  };

  const filtered = meetings.filter((m) =>
    tab === "upcoming"
      ? m.status === "upcoming" || m.status === "ongoing"
      : m.status === "completed" || m.status === "cancelled"
  );

  const ongoingCount = meetings.filter((m) => m.status === "ongoing").length;
  const upcomingCount = meetings.filter((m) => m.status === "upcoming").length;

  return (
    <div className={`min-h-full p-4 md:p-4 ${isDarkMode ? "bg-slate-950" : "bg-slate-50"}`}>
      {/* ── Header ── */}
      <div className="flex items-center justify-between mb-4 flex-wrap gap-4">
        <div>
          <h1 className={`text-base font-medium tracking-tight ${isDarkMode ? "text-white" : "text-slate-800"}`}>
            Meetings
          </h1>
          <p className={`text-xs mt-0.5 ${isDarkMode ? "text-slate-500" : "text-slate-400"}`}>
            {ongoingCount > 0 ? (
              <span className="text-emerald-500 font-medium animate-pulse">● {ongoingCount} Live Meeting{ongoingCount > 1 ? "s" : ""}</span>
            ) : (
              `${upcomingCount} upcoming meeting${upcomingCount !== 1 ? "s" : ""}`
            )}
          </p>
        </div>
        <div className="flex items-center gap-3 flex-wrap">
          <div className={`flex gap-1 p-1 rounded-md w-fit ${isDarkMode ? "bg-slate-800" : "bg-slate-100"}`}>
            {["upcoming", "past"].map((t) => (
              <button
                key={t}
                onClick={() => setTab(t)}
                className={`px-4 py-2 rounded-md text-xs font-medium uppercase tracking-wider transition-all ${
                  tab === t
                    ? "bg-white text-indigo-600 shadow-md"
                    : (isDarkMode ? "text-slate-400 hover:text-white" : "text-slate-500 hover:text-slate-700")
                }`}
              >
                {t === "upcoming" ? "Upcoming & Live" : "Past"}
              </button>
            ))}
          </div>
          {canSchedule && (
            <button
              onClick={() => setShowSchedule(true)}
              className="flex items-center gap-2 px-4 py-2 bg-gradient-to-r from-indigo-600 to-violet-600 text-white text-xs font-medium rounded-md hover:opacity-90 transition-all active:scale-95 shadow-lg shadow-indigo-500/25"
            >
              <IoAddOutline size={16} />
              Schedule Meeting
            </button>
          )}
        </div>
      </div>

      {/* ── Stats Row ── */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-2 mb-4">
        {[
          { label: "Total", value: meetings.length, color: "from-indigo-500 to-violet-500" },
          { label: "Upcoming", value: upcomingCount, color: "from-amber-500 to-orange-500" },
          { label: "Live Now", value: ongoingCount, color: "from-emerald-500 to-teal-500" },
          { label: "Completed", value: meetings.filter(m => m.status === "completed").length, color: "from-slate-400 to-slate-500" },
        ].map((s) => (
          <div key={s.label} className={`rounded-lg bg-gradient-to-br ${s.color} p-4 text-white`}>
            <p className="text-base font-medium">{s.value}</p>
            <p className="text-xs font-medium opacity-75 uppercase tracking-wider">{s.label}</p>
          </div>
        ))}
      </div>

      {/* ── Meeting Cards ── */}
      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-2">
          {[1, 2, 3].map((i) => (
            <div key={i} className={`rounded-lg border p-4 animate-pulse h-48 ${isDarkMode ? "bg-slate-900 border-slate-800" : "bg-white border-slate-100"}`} />
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-12 gap-2">
          <div className={`w-16 h-16 rounded-full flex items-center justify-center ${isDarkMode ? "bg-slate-800" : "bg-slate-100"}`}>
            <IoVideocamOutline size={28} className={isDarkMode ? "text-slate-600" : "text-slate-300"} />
          </div>
          <p className={`text-xs font-medium ${isDarkMode ? "text-slate-500" : "text-slate-400"}`}>
            {tab === "upcoming" ? "No upcoming meetings" : "No past meetings"}
          </p>
          {canSchedule && tab === "upcoming" && (
            <button
              onClick={() => setShowSchedule(true)}
              className="text-xs text-indigo-500 font-medium hover:underline"
            >
              + Schedule your first meeting
            </button>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-2">
          {filtered.map((m) => (
            <MeetingCard
              key={m._id}
              meeting={m}
              isAdmin={isAdmin}
              isDarkMode={isDarkMode}
              onJoin={handleJoin}
              onCancel={handleCancel}
              onDelete={handleDelete}
              onNotes={setNotesTarget}
              onChat={setChatTarget}
            />
          ))}
        </div>
      )}

      {/* ── Modals ── */}
      {showSchedule && (
        <ScheduleModal
          isDarkMode={isDarkMode}
          organizerId={user._id}
          adminId={user._id}
          onClose={() => setShowSchedule(false)}
          onCreated={(msg) => { fetchMeetings(); showToast(msg || "Meeting scheduled!", "success"); }}
        />
      )}
      {notesTarget && (
        <NotesModal
          meeting={notesTarget}
          isDarkMode={isDarkMode}
          adminId={user._id}
          onClose={() => setNotesTarget(null)}
          onSaved={() => { fetchMeetings(); showToast("Notes saved!", "success"); }}
        />
      )}
      {summaryTarget && (
        <SummaryModal
          meeting={summaryTarget}
          isDarkMode={isDarkMode}
          onClose={() => setSummaryTarget(null)}
        />
      )}
      {chatTarget && (
        <ChatHistoryModal
          meeting={chatTarget}
          isDarkMode={isDarkMode}
          onClose={() => setChatTarget(null)}
        />
      )}
    </div>
  );
}
