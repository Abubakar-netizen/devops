import React, { useState } from "react";
import { API_BASE_URL } from "../../../config";
import { useAuth } from "../../../context/AuthContext";
import { useTheme } from "../../../context/ThemeContext";
import axios from "axios";

const AdminSettings = () => {
  const { user, updateUser } = useAuth();
  const { isDarkMode } = useTheme();
  const [fullName, setFullName] = useState(user?.fullName || "Admin");
  const [username, setUsername] = useState(user?.username || "admin");
  const [password, setPassword] = useState("");
  const [currentPassword, setCurrentPassword] = useState("");
  const [message, setMessage] = useState({ text: "", type: "" });
  const [loading, setLoading] = useState(false);
  const [systemSettings, setSystemSettings] = useState({ idleThreshold: 600 });
  const [settingsLoading, setSettingsLoading] = useState(false);

  React.useEffect(() => {
    const fetchSettings = async () => {
      try {
        const res = await axios.get(`${API_BASE_URL}/admin/settings`);
        setSystemSettings(res.data);
      } catch (err) {
        console.error("Failed to fetch settings:", err);
      }
    };
    fetchSettings();
  }, []);

  const handleUpdateSettings = async (e) => {
    e.preventDefault();
    setSettingsLoading(true);
    try {
      await axios.post(`${API_BASE_URL}/admin/settings`, systemSettings);
      setMessage({ text: "System settings updated!", type: "success" });
    } catch (err) {
      setMessage({ text: "Failed to update settings", type: "error" });
    } finally {
      setSettingsLoading(false);
    }
  };

  const handleUpdate = async (e) => {
    e.preventDefault();
    setLoading(true);
    setMessage({ text: "", type: "" });

    try {
      const res = await axios.patch(
        `${API_BASE_URL}/profile/${user._id}`, // Use consistent endpoint
        {
          fullName,
          username,
          password: password || undefined,
          currentPassword: currentPassword || undefined,
        }
      );

      if (res.status === 200) {
        setMessage({ text: "Profile updated successfully!", type: "success" });
        updateUser(res.data.employee); // Fixed: updateUser instead of setUser
        setPassword("");
        setCurrentPassword("");
      }
    } catch (err) {
      setMessage({
        text: err.response?.data?.message || "Failed to update profile",
        type: "error",
      });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className={`p-4 min-h-screen transition-colors duration-300 ${isDarkMode ? "bg-slate-950 text-slate-200" : "bg-gray-50 text-gray-800"}`}>
      <h1 className={`text-4xl font-bold mb-6 ${isDarkMode ? 'text-blue-400' : 'text-blue-700'}`}>
        Account Settings
        <p className={`text-base mb-8 font-normal ${isDarkMode ? 'text-slate-400' : 'text-blue-400'}`}>
          Manage your administrator profile and credentials.
        </p>
      </h1>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* LEFT COLUMN: Profile Management */}
        <div className="lg:col-span-7 xl:col-span-8 space-y-8">
          <div className={`rounded-3xl shadow-xl border overflow-hidden transform transition-all hover:shadow-2xl ${isDarkMode ? 'bg-slate-900 border-slate-800 shadow-blue-950/20' : 'bg-white border-gray-100 shadow-blue-900/5'}`}>
            {/* Context Header */}
            <div className={`p-8 border-b ${isDarkMode ? 'bg-slate-950/50 border-slate-800' : 'bg-blue-50/30 border-blue-50'}`}>
              <div className="flex flex-col md:flex-row md:items-center gap-6">
                {user?.profilePicture ? (
                  <div className="relative group">
                    <img
                      src={`${API_BASE_URL}${user.profilePicture}`}
                      alt="Profile"
                      className="w-24 h-24 rounded-2xl bg-blue-600 object-cover shadow-2xl ring-4 ring-blue-500/20 group-hover:scale-105 transition-transform duration-500"
                    />
                    <div className="absolute inset-0 rounded-2xl bg-gradient-to-t from-black/20 to-transparent pointer-events-none"></div>
                  </div>
                ) : (
                  <div className="w-24 h-24 rounded-2xl bg-gradient-to-br from-blue-500 to-indigo-600 flex items-center justify-center text-white text-4xl font-black shadow-2xl ring-4 ring-blue-500/20">
                    {fullName.charAt(0)}
                  </div>
                )}
                <div>
                  <h3 className={`font-black text-2xl uppercase tracking-tight flex items-center gap-2 ${isDarkMode ? 'text-white' : 'text-gray-900'}`}>
                    {fullName}
                    <span className="text-[10px] bg-blue-500 text-white px-2 py-0.5 rounded-md font-black tracking-widest">ADMIN</span>
                  </h3>
                  <p className={`text-sm font-bold uppercase tracking-widest mt-1 opacity-60 ${isDarkMode ? 'text-blue-400' : 'text-blue-600'}`}>
                    Authorized System Overseer
                  </p>
                  <div className="flex gap-4 mt-4">
                    <div className="flex flex-col">
                      <span className="text-[9px] font-black text-gray-500 uppercase tracking-widest">ID Reference</span>
                      <span className={`text-[11px] font-mono font-bold ${isDarkMode ? 'text-slate-400' : 'text-gray-600'}`}>#{user?._id?.slice(-8).toUpperCase()}</span>
                    </div>
                    <div className="w-px h-6 bg-gray-200/20 self-end mb-1"></div>
                    <div className="flex flex-col">
                      <span className="text-[9px] font-black text-gray-500 uppercase tracking-widest">Role</span>
                      <span className={`text-[11px] font-bold capitalize ${isDarkMode ? 'text-slate-400' : 'text-gray-600'}`}>{user?.role || 'Admin'}</span>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            <div className="p-8">
              {message.text && (
                <div
                  className={`mb-8 p-4 rounded-2xl text-xs font-black uppercase tracking-widest text-center border animate-in fade-in slide-in-from-top-2 duration-500 ${message.type === "success"
                    ? (isDarkMode ? "bg-emerald-950/30 text-emerald-400 border-emerald-900/40" : "bg-emerald-50 text-emerald-600 border-emerald-100")
                    : (isDarkMode ? "bg-rose-950/30 text-rose-400 border-rose-900/40" : "bg-rose-50 text-rose-600 border-rose-100")
                    }`}
                >
                  <span className="mr-2">{message.type === 'success' ? '✓' : '⚠️'}</span>
                  {message.text}
                </div>
              )}

              <form onSubmit={handleUpdate} className="grid grid-cols-1 md:grid-cols-2 gap-x-8 gap-y-6">
                <div className="md:col-span-2">
                  <h4 className="text-[10px] font-black text-blue-500 uppercase tracking-[0.2em] mb-4 flex items-center gap-2">
                    <span className="w-4 h-px bg-blue-500/30"></span>
                    Account Credentials
                  </h4>
                </div>

                <div className="space-y-2">
                  <label className="block text-[10px] font-black text-gray-500 uppercase tracking-widest ml-1">
                    Display Name
                  </label>
                  <div className="relative group">
                    <input
                      type="text"
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      className={`w-full pl-11 pr-5 py-4 rounded-2xl border outline-none transition-all font-bold ${isDarkMode ? 'bg-slate-950 border-slate-800 text-white focus:border-blue-600 focus:ring-4 focus:ring-blue-600/10' : 'bg-gray-50 border-gray-100 text-gray-800 focus:bg-white focus:ring-4 focus:ring-blue-500/10 focus:border-blue-500'}`}
                      placeholder="Admin Name"
                    />
                    <span className="absolute left-4 top-1/2 -translate-y-1/2 text-lg grayscale group-focus-within:grayscale-0 transition-all opacity-50 group-focus-within:opacity-100">👤</span>
                  </div>
                </div>

                <div className="space-y-2">
                  <label className="block text-[10px] font-black text-gray-500 uppercase tracking-widest ml-1">
                    Login Username
                  </label>
                  <div className="relative group">
                    <input
                      type="text"
                      value={username}
                      onChange={(e) => setUsername(e.target.value)}
                      className={`w-full pl-11 pr-5 py-4 rounded-2xl border outline-none transition-all font-bold ${isDarkMode ? 'bg-slate-950 border-slate-800 text-white focus:border-blue-600 focus:ring-4 focus:ring-blue-600/10' : 'bg-gray-50 border-gray-100 text-gray-800 focus:bg-white focus:ring-4 focus:ring-blue-500/10 focus:border-blue-500'}`}
                      placeholder="Username"
                    />
                    <span className="absolute left-4 top-1/2 -translate-y-1/2 text-lg grayscale group-focus-within:grayscale-0 transition-all opacity-50 group-focus-within:opacity-100">🔑</span>
                  </div>
                </div>

                <div className="md:col-span-2 mt-4 pt-6 border-t border-dashed border-gray-200/10">
                  <h4 className="text-[10px] font-black text-blue-500 uppercase tracking-[0.2em] mb-6 flex items-center gap-2">
                    <span className="w-4 h-px bg-blue-500/30"></span>
                    Security Update
                  </h4>
                </div>

                <div className="space-y-2">
                  <label className="block text-[10px] font-black text-gray-500 uppercase tracking-widest ml-1">
                    Authorization Secret (Current)
                  </label>
                  <input
                    type="password"
                    value={currentPassword}
                    onChange={(e) => setCurrentPassword(e.target.value)}
                    className={`w-full px-5 py-4 rounded-2xl border outline-none transition-all font-bold ${isDarkMode ? 'bg-slate-950 border-slate-800 text-white focus:border-blue-600 focus:ring-4 focus:ring-blue-600/10' : 'bg-gray-50 border-gray-100 text-gray-800 focus:bg-white focus:ring-4 focus:ring-blue-500/10 focus:border-blue-500'}`}
                    placeholder="Master Password"
                  />
                </div>

                <div className="space-y-2">
                  <label className="block text-[10px] font-black text-gray-500 uppercase tracking-widest ml-1">
                    New Security Key <span className="opacity-30">(Optional)</span>
                  </label>
                  <input
                    type="password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className={`w-full px-5 py-4 rounded-2xl border outline-none transition-all font-bold ${isDarkMode ? 'bg-slate-950 border-slate-800 text-white focus:border-blue-600 focus:ring-4 focus:ring-blue-600/10' : 'bg-gray-50 border-gray-100 text-gray-800 focus:bg-white focus:ring-4 focus:ring-blue-500/10 focus:border-blue-500'}`}
                    placeholder="New Secure Key"
                  />
                </div>

                <div className="md:col-span-2 pt-6">
                  <button
                    type="submit"
                    disabled={loading}
                    className={`w-full py-5 rounded-2xl font-black text-white uppercase tracking-[0.3em] text-[11px] shadow-2xl transition-all transform hover:-translate-y-1 active:scale-[0.98] flex items-center justify-center gap-3 ${loading
                      ? "bg-gray-600 cursor-not-allowed"
                      : "bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 shadow-blue-500/30"
                      }`}
                  >
                    {loading ? (
                      <>
                        <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin"></div>
                        Syncing Profile...
                      </>
                    ) : (
                      "Commit Account Changes"
                    )}
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>

        {/* RIGHT COLUMN: System Settings & Maintenance */}
        <div className="lg:col-span-5 xl:col-span-4 space-y-8">
          {/* Global Configuration Card */}
          <div className={`rounded-3xl shadow-xl border overflow-hidden transition-all hover:shadow-2xl ${isDarkMode ? 'bg-slate-900 border-slate-800 shadow-blue-950/20' : 'bg-white border-gray-100 shadow-blue-900/5'}`}>
            <div className={`p-6 border-b flex items-center gap-4 ${isDarkMode ? 'bg-slate-950/30 border-slate-800' : 'bg-emerald-50/30 border-emerald-50'}`}>
              <div className={`w-12 h-12 rounded-2xl flex items-center justify-center text-xl shadow-inner ${isDarkMode ? 'bg-slate-950 text-emerald-400' : 'bg-white text-emerald-600'}`}>
                ⚙️
              </div>
              <div>
                <h3 className={`font-black uppercase tracking-tight ${isDarkMode ? 'text-white' : 'text-gray-900'}`}>System Logic</h3>
                <p className="text-[10px] font-bold text-emerald-500 uppercase tracking-widest opacity-70">Core Engine Parameters</p>
              </div>
            </div>

            <div className="p-6">
              <form onSubmit={handleUpdateSettings} className="space-y-6">
                <div>
                  <div className="flex justify-between items-center mb-3">
                    <label className="text-[10px] font-black text-gray-500 uppercase tracking-widest ml-1">
                      Idle Threshold
                    </label>
                    <span className={`text-[10px] font-mono font-black ${isDarkMode ? 'text-blue-400 bg-blue-400/10' : 'text-blue-600 bg-blue-50'} px-2 py-0.5 rounded-md`}>
                      {systemSettings.idleThreshold}s
                    </span>
                  </div>

                  <div className="relative group">
                    <input
                      type="number"
                      min="1"
                      max="60"
                      value={Math.floor(systemSettings.idleThreshold / 60)}
                      onChange={(e) => setSystemSettings({ ...systemSettings, idleThreshold: parseInt(e.target.value) * 60 })}
                      className={`w-full pl-5 pr-12 py-4 rounded-2xl border outline-none transition-all font-mono font-black text-lg ${isDarkMode ? 'bg-slate-950 border-slate-800 text-white focus:border-emerald-600 focus:ring-4 focus:ring-emerald-600/10' : 'bg-gray-50 border-gray-100 text-gray-800 focus:bg-white focus:ring-4 focus:ring-emerald-500/10 focus:border-emerald-500'}`}
                    />
                    <span className="absolute right-4 top-1/2 -translate-y-1/2 text-[10px] font-black text-gray-400 uppercase tracking-widest">MIN</span>
                  </div>
                  <p className="mt-3 text-[10px] font-bold text-gray-500 leading-relaxed px-1">
                    Inactivity duration before worker status is autonomously set to <span className="text-amber-500">Idle</span>.
                  </p>
                </div>

                {/* Break Allowance Configuration */}
                <div className="pt-4 border-t border-dashed border-gray-200/10">
                  <div className="flex justify-between items-center mb-3">
                    <label className="text-[10px] font-black text-gray-500 uppercase tracking-widest ml-1">
                      Break Allowance
                    </label>
                    <span className={`text-[10px] font-mono font-black ${isDarkMode ? 'text-purple-400 bg-purple-400/10' : 'text-purple-600 bg-purple-50'} px-2 py-0.5 rounded-md`}>
                      {systemSettings.breakAllowance || 3600}s
                    </span>
                  </div>

                  <div className="relative group">
                    <input
                      type="number"
                      min="1"
                      max="480"
                      value={Math.floor((systemSettings.breakAllowance || 3600) / 60)}
                      onChange={(e) => setSystemSettings({ ...systemSettings, breakAllowance: parseInt(e.target.value) * 60 })}
                      className={`w-full pl-5 pr-12 py-4 rounded-2xl border outline-none transition-all font-mono font-black text-lg ${isDarkMode ? 'bg-slate-950 border-slate-800 text-white focus:border-purple-600 focus:ring-4 focus:ring-purple-600/10' : 'bg-gray-50 border-gray-100 text-gray-800 focus:bg-white focus:ring-4 focus:ring-purple-500/10 focus:border-purple-500'}`}
                    />
                    <span className="absolute right-4 top-1/2 -translate-y-1/2 text-[10px] font-black text-gray-400 uppercase tracking-widest">MIN</span>
                  </div>
                  <p className="mt-3 text-[10px] font-bold text-gray-500 leading-relaxed px-1">
                    Maximum <span className="text-purple-500">break time</span> allowed per day for each employee.
                  </p>
                </div>

                {/* Multiple Namaz Configuration */}
                <div className="pt-4 border-t border-dashed border-gray-200/10 space-y-4">
                  <div className="flex justify-between items-center">
                    <label className="text-[10px] font-black text-gray-500 uppercase tracking-widest ml-1">
                      Namaz Breaks
                    </label>
                    <button
                      type="button"
                      onClick={() => {
                        const newSettings = [...(systemSettings.namazSettings || [])];
                        newSettings.push({ time: "14:00", duration: 900 });
                        setSystemSettings({ ...systemSettings, namazSettings: newSettings });
                      }}
                      className="text-[9px] font-black bg-blue-500/10 text-blue-500 px-2 py-1 rounded hover:bg-blue-500/20 transition-colors uppercase tracking-widest"
                    >
                      + Add Time
                    </button>
                  </div>

                  <div className="space-y-3">
                    {(systemSettings.namazSettings || []).map((namaz, index) => (
                      <div key={index} className="p-3 rounded-2xl border border-dashed border-gray-200/20 bg-black/5 space-y-3">
                        <div className="flex justify-between items-center">
                          <span className="text-[9px] font-black text-blue-400 uppercase tracking-widest">Session #{index + 1}</span>
                          <button
                            type="button"
                            onClick={() => {
                              const newSettings = systemSettings.namazSettings.filter((_, i) => i !== index);
                              setSystemSettings({ ...systemSettings, namazSettings: newSettings });
                            }}
                            className="text-rose-500 hover:text-rose-400 transition-colors"
                          >
                            <span className="text-xs font-black uppercase tracking-widest">Remove</span>
                          </button>
                        </div>

                        <div className="grid grid-cols-2 gap-4">
                          <div>
                            <label className="block text-[8px] font-black text-gray-500 uppercase tracking-widest mb-1 ml-1">Time</label>
                            <input
                              type="time"
                              value={namaz.time}
                              onChange={(e) => {
                                const newSettings = [...systemSettings.namazSettings];
                                newSettings[index].time = e.target.value;
                                setSystemSettings({ ...systemSettings, namazSettings: newSettings });
                              }}
                              className={`w-full px-3 py-2 rounded-xl border outline-none transition-all font-mono font-black text-sm ${isDarkMode ? 'bg-slate-950 border-slate-800 text-white focus:border-blue-600' : 'bg-white border-gray-100 text-gray-800 focus:border-blue-500'}`}
                            />
                          </div>
                          <div>
                            <label className="block text-[8px] font-black text-gray-500 uppercase tracking-widest mb-1 ml-1">Duration (Min)</label>
                            <input
                              type="number"
                              min="1"
                              value={Math.floor(namaz.duration / 60)}
                              onChange={(e) => {
                                const newSettings = [...systemSettings.namazSettings];
                                newSettings[index].duration = parseInt(e.target.value) * 60;
                                setSystemSettings({ ...systemSettings, namazSettings: newSettings });
                              }}
                              className={`w-full px-3 py-2 rounded-xl border outline-none transition-all font-mono font-black text-sm ${isDarkMode ? 'bg-slate-950 border-slate-800 text-white focus:border-blue-600' : 'bg-white border-gray-100 text-gray-800 focus:border-blue-500'}`}
                            />
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Shift Reset Configuration */}
                <div className="pt-4 border-t border-dashed border-gray-200/10 space-y-4">
                  <label className="text-[10px] font-black text-gray-500 uppercase tracking-widest ml-1">
                    Attendance Reset Sync
                  </label>
                  <p className="text-[10px] text-gray-500 italic px-2">
                    Configure when the system should automatically check out employees who forgot to punch out.
                  </p>
                  <div className="space-y-4">
                    <div className="grid grid-cols-2 gap-4">
                      <div className="space-y-2">
                        <label className="block text-[8px] font-black text-gray-500 uppercase tracking-widest ml-1">Day Shift Reset (Hour)</label>
                        <input
                          type="number"
                          min="0"
                          max="23"
                          value={systemSettings.dayShiftResetHour || 0}
                          onChange={(e) => setSystemSettings({ ...systemSettings, dayShiftResetHour: parseInt(e.target.value) })}
                          className={`w-full px-3 py-2 rounded-xl border outline-none font-mono font-black text-sm ${isDarkMode ? 'bg-slate-950 border-slate-800 text-white focus:border-blue-600' : 'bg-white border-gray-100 text-gray-800 focus:border-blue-500'}`}
                        />
                        <p className="text-[8px] text-gray-500 italic">Usually 0 (Midnight)</p>
                      </div>
                      <div className="space-y-2">
                        <label className="block text-[8px] font-black text-gray-500 uppercase tracking-widest ml-1">Night Shift Reset (Hour)</label>
                        <input
                          type="number"
                          min="0"
                          max="23"
                          value={systemSettings.nightShiftResetHour === undefined ? 10 : systemSettings.nightShiftResetHour}
                          onChange={(e) => setSystemSettings({ ...systemSettings, nightShiftResetHour: parseInt(e.target.value) })}
                          className={`w-full px-3 py-2 rounded-xl border outline-none font-mono font-black text-sm ${isDarkMode ? 'bg-slate-950 border-slate-800 text-white focus:border-blue-600' : 'bg-white border-gray-100 text-gray-800 focus:border-blue-500'}`}
                        />
                        <p className="text-[8px] text-gray-500 italic">Example: 10 (10 AM)</p>
                      </div>
                    </div>
                    <div className="space-y-2">
                      <label className="block text-[8px] font-black text-gray-500 uppercase tracking-widest ml-1">Night Shift Detect Threshold (Hour)</label>
                      <input
                        type="number"
                        min="0"
                        max="23"
                        value={systemSettings.nightShiftStartThreshold === undefined ? 18 : systemSettings.nightShiftStartThreshold}
                        onChange={(e) => setSystemSettings({ ...systemSettings, nightShiftStartThreshold: parseInt(e.target.value) })}
                        className={`w-full px-3 py-2 rounded-xl border outline-none font-mono font-black text-sm ${isDarkMode ? 'bg-slate-950 border-slate-800 text-white focus:border-blue-600' : 'bg-white border-gray-100 text-gray-800 focus:border-blue-500'}`}
                      />
                      <p className="text-[8px] text-gray-500 italic">Check-ins AFTER this hour are treated as Night Shifts. Example: 18 (6 PM)</p>
                    </div>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={settingsLoading}
                  className={`w-full py-4 rounded-2xl font-black text-white uppercase tracking-[0.2em] text-[10px] shadow-xl transition-all transform hover:-translate-y-1 active:scale-[0.98] ${settingsLoading
                    ? "bg-gray-600 cursor-not-allowed"
                    : "bg-emerald-600 hover:bg-emerald-700 shadow-emerald-500/20"
                    }`}
                >
                  {settingsLoading ? "Processing..." : "Update Engine Settings"}
                </button>
              </form>
            </div>
          </div>

          {/* Maintenance Card */}
          <div className={`rounded-3xl shadow-xl border overflow-hidden transition-all hover:shadow-2xl border-rose-500/20 ${isDarkMode ? 'bg-slate-900 shadow-rose-950/20' : 'bg-white shadow-rose-900/5'}`}>
            <div className={`p-6 border-b flex items-center gap-4 ${isDarkMode ? 'bg-rose-950/20 border-rose-950/30' : 'bg-rose-50/30 border-rose-50'}`}>
              <div className={`w-12 h-12 rounded-2xl flex items-center justify-center text-xl shadow-inner ${isDarkMode ? 'bg-slate-950 text-rose-400' : 'bg-white text-rose-600'}`}>
                🛡️
              </div>
              <div>
                <h3 className={`font-black uppercase tracking-tight ${isDarkMode ? 'text-white' : 'text-gray-900'}`}>Maintenance</h3>
                <p className="text-[10px] font-bold text-rose-500 uppercase tracking-widest opacity-70">Critical Operations Zone</p>
              </div>
            </div>

            <div className="p-6">
              <p className={`text-[10px] font-bold leading-relaxed mb-6 ${isDarkMode ? 'text-slate-400' : 'text-gray-500'}`}>
                Execute global synchronization commands. These actions affect all active client instances in real-time.
              </p>

              <button
                onClick={async () => {
                  if (window.confirm("CRITICAL ACTION: This will forcibly reload the application for ALL connected users. Continue?")) {
                    try {
                      await axios.post(`${API_BASE_URL}/admin/force-reload`, { adminId: user._id });
                      setMessage({ text: "Global force-reload signal broadcasted.", type: "success" });
                    } catch (err) {
                      setMessage({ text: "Broadcast signal failed.", type: "error" });
                    }
                  }
                }}
                className="w-full py-4 rounded-2xl font-black text-white uppercase tracking-[0.2em] text-[10px] shadow-xl bg-rose-600 hover:bg-rose-700 shadow-rose-500/30 transition-all transform hover:-translate-y-1 active:scale-[0.98] flex items-center justify-center gap-2"
              >
                <span>⚡</span>
                Force Global Sync
              </button>
            </div>
          </div>

          {/* Android App Card */}
          <div className={`rounded-3xl shadow-xl border overflow-hidden transition-all hover:shadow-2xl border-blue-500/20 ${isDarkMode ? 'bg-slate-900 shadow-blue-950/20' : 'bg-white shadow-blue-900/5'}`}>
            <div className={`p-6 border-b flex items-center gap-4 ${isDarkMode ? 'bg-blue-950/20 border-blue-950/30' : 'bg-blue-50/30 border-blue-50'}`}>
              <div className={`w-12 h-12 rounded-2xl flex items-center justify-center text-xl shadow-inner ${isDarkMode ? 'bg-slate-950 text-blue-400' : 'bg-white text-blue-600'}`}>
                📱
              </div>
              <div>
                <h3 className={`font-black uppercase tracking-tight ${isDarkMode ? 'text-white' : 'text-gray-900'}`}>Mobile Application</h3>
                <p className="text-[10px] font-bold text-blue-500 uppercase tracking-widest opacity-70">Native Android Ecosystem</p>
              </div>
            </div>

            <div className="p-6">
              <p className={`text-[10px] font-bold leading-relaxed mb-6 ${isDarkMode ? 'text-slate-400' : 'text-gray-500'}`}>
                Download the latest stable build of the Productive Timer Android app directly to your mobile device.
              </p>

              <a
                href={`${API_BASE_URL}/download/app`}
                download="ProductiveTimer.apk"
                className="w-full py-4 rounded-2xl font-black text-white uppercase tracking-[0.2em] text-[10px] shadow-xl bg-blue-600 hover:bg-blue-700 shadow-blue-500/30 transition-all transform hover:-translate-y-1 active:scale-[0.98] flex items-center justify-center gap-2 no-underline"
              >
                <span>📥</span>
                Download Android APK
              </a>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default AdminSettings;
