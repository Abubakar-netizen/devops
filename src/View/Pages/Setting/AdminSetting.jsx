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
        `${API_BASE_URL}/profile/${user._id}`,
        {
          fullName,
          username,
          password: password || undefined,
          currentPassword: currentPassword || undefined,
        }
      );

      if (res.status === 200) {
        setMessage({ text: "Profile updated successfully!", type: "success" });
        updateUser(res.data.employee);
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
      <h1 className={`text-lg font-bold mb-2 ${isDarkMode ? 'text-blue-400' : 'text-blue-700'}`}>
        Account Settings
      </h1>
      <p className={`text-xs mb-4 font-normal ${isDarkMode ? 'text-slate-400' : 'text-blue-400'}`}>
        Manage your administrator profile and credentials.
      </p>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 items-start">
        {/* LEFT COLUMN: Profile Management */}
        <div className="lg:col-span-7 xl:col-span-8 space-y-3">
          <div className={`rounded-lg shadow border overflow-hidden transition-all ${isDarkMode ? 'bg-slate-900 border-slate-800 shadow-blue-950/10' : 'bg-white border-gray-100 shadow-blue-900/5'}`}>
            <div className={`p-3 border-b flex items-center gap-3 ${isDarkMode ? 'border-slate-800' : 'border-gray-50'}`}>
              <div className={`w-8 h-8 rounded flex items-center justify-center text-base ${isDarkMode ? 'bg-slate-800 text-emerald-400' : 'bg-emerald-50 text-emerald-600'}`}>
                ⚙️
              </div>
              <div>
                <h3 className={`font-bold text-sm ${isDarkMode ? 'text-white' : 'text-gray-900'}`}>System Logic</h3>
                <p className="text-[9px] font-normal text-emerald-500">Core Engine Parameters</p>
              </div>
            </div>

            <div className="p-3">
              <form onSubmit={handleUpdateSettings} className="space-y-3">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <div className="flex justify-between items-center mb-1">
                      <label className="text-[9px] font-medium text-gray-500 ml-1">Idle Threshold</label>
                      <span className={`text-[9px] font-mono font-medium ${isDarkMode ? 'text-blue-400 bg-blue-400/10' : 'text-blue-600 bg-blue-50'} px-1.5 py-0.5 rounded`}>
                        {systemSettings.idleThreshold}s
                      </span>
                    </div>
                    <input
                      type="number"
                      min="1"
                      max="60"
                      value={Math.floor(systemSettings.idleThreshold / 60)}
                      onChange={(e) => setSystemSettings({ ...systemSettings, idleThreshold: parseInt(e.target.value) * 60 })}
                      className={`w-full pl-3 pr-8 py-2 rounded-md border outline-none transition-all font-mono text-xs ${isDarkMode ? 'bg-slate-950 border-slate-800 text-white focus:border-emerald-600' : 'bg-gray-50 border-gray-100 text-gray-800 focus:border-emerald-500'}`}
                    />
                    <p className="mt-1 text-[9px] text-gray-500 px-1">Inactivity duration before worker status is autonomously set to <span className="text-amber-500">Idle</span>.</p>
                  </div>

                  <div>
                    <div className="flex justify-between items-center mb-1">
                      <label className="text-[9px] font-medium text-gray-500 ml-1">Break Allowance</label>
                      <span className={`text-[9px] font-mono font-medium ${isDarkMode ? 'text-purple-400 bg-purple-400/10' : 'text-purple-600 bg-purple-50'} px-1.5 py-0.5 rounded`}>
                        {systemSettings.breakAllowance || 3600}s
                      </span>
                    </div>
                    <input
                      type="number"
                      min="1"
                      max="480"
                      value={Math.floor((systemSettings.breakAllowance || 3600) / 60)}
                      onChange={(e) => setSystemSettings({ ...systemSettings, breakAllowance: parseInt(e.target.value) * 60 })}
                      className={`w-full pl-3 pr-8 py-2 rounded-md border outline-none transition-all font-mono text-xs ${isDarkMode ? 'bg-slate-950 border-slate-800 text-white focus:border-purple-600' : 'bg-gray-50 border-gray-100 text-gray-800 focus:border-purple-500'}`}
                    />
                    <p className="mt-1 text-[9px] text-gray-500 px-1">Maximum <span className="text-purple-500">break time</span> allowed per day for each employee.</p>
                  </div>
                </div>

                <div className="pt-2 border-t border-dashed border-gray-200/10 space-y-2">
                  <div className="flex justify-between items-center">
                    <label className="text-[9px] font-medium text-gray-500 ml-1">Namaz Breaks</label>
                    <button
                      type="button"
                      onClick={() => {
                        const newSettings = [...(systemSettings.namazSettings || [])];
                        newSettings.push({ time: "14:00", duration: 900 });
                        setSystemSettings({ ...systemSettings, namazSettings: newSettings });
                      }}
                      className="text-[9px] font-medium bg-blue-500/10 text-blue-500 px-2 py-1 rounded hover:bg-blue-500/20 transition-colors"
                    >
                      + Add Time
                    </button>
                  </div>

                  <div className="space-y-2">
                    {(systemSettings.namazSettings || []).map((namaz, index) => (
                      <div key={index} className="p-2 rounded border border-dashed border-gray-200/20 bg-black/5 space-y-2">
                        <div className="flex justify-between items-center">
                          <span className="text-[9px] font-medium text-blue-400">Session #{index + 1}</span>
                          <button
                            type="button"
                            onClick={() => {
                              const newSettings = systemSettings.namazSettings.filter((_, i) => i !== index);
                              setSystemSettings({ ...systemSettings, namazSettings: newSettings });
                            }}
                            className="text-rose-500 hover:text-rose-400 transition-colors"
                          >
                            <span className="text-[10px] font-medium">Remove</span>
                          </button>
                        </div>
                        <div className="grid grid-cols-2 gap-2">
                          <div>
                            <label className="block text-[8px] text-gray-500 mb-0.5 ml-1">Time</label>
                            <input
                              type="time"
                              value={namaz.time}
                              onChange={(e) => {
                                const newSettings = [...systemSettings.namazSettings];
                                newSettings[index].time = e.target.value;
                                setSystemSettings({ ...systemSettings, namazSettings: newSettings });
                              }}
                              className={`w-full px-2 py-1.5 rounded border outline-none transition-all font-mono text-xs ${isDarkMode ? 'bg-slate-950 border-slate-800 text-white focus:border-blue-600' : 'bg-white border-gray-100 text-gray-800 focus:border-blue-500'}`}
                            />
                          </div>
                          <div>
                            <label className="block text-[8px] text-gray-500 mb-0.5 ml-1">Duration (Min)</label>
                            <input
                              type="number"
                              min="1"
                              value={Math.floor(namaz.duration / 60)}
                              onChange={(e) => {
                                const newSettings = [...systemSettings.namazSettings];
                                newSettings[index].duration = parseInt(e.target.value) * 60;
                                setSystemSettings({ ...systemSettings, namazSettings: newSettings });
                              }}
                              className={`w-full px-2 py-1.5 rounded border outline-none transition-all font-mono text-xs ${isDarkMode ? 'bg-slate-950 border-slate-800 text-white focus:border-blue-600' : 'bg-white border-gray-100 text-gray-800 focus:border-blue-500'}`}
                            />
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="pt-2 border-t border-dashed border-gray-200/10 space-y-2">
                  <label className="text-[9px] font-medium text-gray-500 ml-1">Attendance Reset Sync</label>
                  <p className="text-[9px] text-gray-500 italic px-1">Configure when the system should automatically check out employees who forgot to punch out.</p>
                  <div className="space-y-2">
                    <div className="grid grid-cols-2 gap-2">
                      <div className="space-y-1">
                        <label className="block text-[8px] text-gray-500 ml-1">Day Shift Reset (Hour)</label>
                        <input
                          type="number"
                          min="0"
                          max="23"
                          value={systemSettings.dayShiftResetHour || 0}
                          onChange={(e) => setSystemSettings({ ...systemSettings, dayShiftResetHour: parseInt(e.target.value) })}
                          className={`w-full px-2 py-1.5 rounded border outline-none font-mono text-xs ${isDarkMode ? 'bg-slate-950 border-slate-800 text-white focus:border-blue-600' : 'bg-white border-gray-100 text-gray-800 focus:border-blue-500'}`}
                        />
                        <p className="text-[8px] text-gray-500 italic">Usually 0 (Midnight)</p>
                      </div>
                      <div className="space-y-1">
                        <label className="block text-[8px] text-gray-500 ml-1">Night Shift Reset (Hour)</label>
                        <input
                          type="number"
                          min="0"
                          max="23"
                          value={systemSettings.nightShiftResetHour === undefined ? 10 : systemSettings.nightShiftResetHour}
                          onChange={(e) => setSystemSettings({ ...systemSettings, nightShiftResetHour: parseInt(e.target.value) })}
                          className={`w-full px-2 py-1.5 rounded border outline-none font-mono text-xs ${isDarkMode ? 'bg-slate-950 border-slate-800 text-white focus:border-blue-600' : 'bg-white border-gray-100 text-gray-800 focus:border-blue-500'}`}
                        />
                        <p className="text-[8px] text-gray-500 italic">Example: 10 (10 AM)</p>
                      </div>
                    </div>
                    <div className="space-y-1">
                      <label className="block text-[8px] text-gray-500 ml-1">Night Shift Detect Threshold (Hour)</label>
                      <input
                        type="number"
                        min="0"
                        max="23"
                        value={systemSettings.nightShiftStartThreshold === undefined ? 18 : systemSettings.nightShiftStartThreshold}
                        onChange={(e) => setSystemSettings({ ...systemSettings, nightShiftStartThreshold: parseInt(e.target.value) })}
                        className={`w-full px-2 py-1.5 rounded border outline-none font-mono text-xs ${isDarkMode ? 'bg-slate-950 border-slate-800 text-white focus:border-blue-600' : 'bg-white border-gray-100 text-gray-800 focus:border-blue-500'}`}
                      />
                      <p className="text-[8px] text-gray-500 italic">Check-ins AFTER this hour are treated as Night Shifts. Example: 18 (6 PM)</p>
                    </div>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={settingsLoading}
                  className={`w-full py-2.5 rounded-md font-medium text-white text-[10px] transition-all ${settingsLoading
                    ? "bg-gray-600 cursor-not-allowed"
                    : "bg-emerald-600 hover:bg-emerald-700"
                    }`}
                >
                  {settingsLoading ? "Processing..." : "Update Engine Settings"}
                </button>
              </form>
            </div>
          </div>
        </div>

        {/* RIGHT COLUMN: Maintenance & Download */}
        <div className="lg:col-span-5 xl:col-span-4 space-y-3">
          
          {/* Broadcast Configuration */}
          <div className={`rounded-lg shadow border overflow-hidden transition-all border-indigo-500/20 ${isDarkMode ? 'bg-slate-900 shadow-indigo-950/10' : 'bg-white shadow-indigo-900/5'}`}>
            <div className={`p-3 border-b flex items-center justify-between ${isDarkMode ? 'border-indigo-950/30' : 'border-indigo-50'}`}>
              <div className="flex items-center gap-3">
                <div className={`w-8 h-8 rounded flex items-center justify-center text-base ${isDarkMode ? 'bg-slate-800 text-indigo-400' : 'bg-white text-indigo-600'}`}>
                  📺
                </div>
                <div>
                  <h3 className={`font-bold text-sm ${isDarkMode ? 'text-white' : 'text-gray-900'}`}>Broadcast</h3>
                  <p className="text-[9px] text-indigo-500">Live Dashboard Screens</p>
                </div>
              </div>
              <button
                onClick={() => window.open("/#/broadcast", "_blank")}
                className="px-3 py-1 rounded bg-indigo-600 hover:bg-indigo-700 text-white text-[10px] font-bold tracking-wider transition-colors shadow-lg shadow-indigo-600/30"
              >
                LAUNCH
              </button>
            </div>

            <div className="p-3">
              <p className={`text-[9px] leading-relaxed mb-3 ${isDarkMode ? 'text-slate-400' : 'text-gray-500'}`}>
                Configure the automated full-screen dashboard rotation.
              </p>
              
              <div className="space-y-2 mb-3">
                {['Projects', 'Employees', 'Blockers', 'Pending'].map((screenName) => {
                  const bsIndex = (systemSettings.broadcastSettings || []).findIndex(s => s.screen === screenName);
                  const bs = bsIndex >= 0 ? systemSettings.broadcastSettings[bsIndex] : { screen: screenName, enabled: true, duration: 15 };
                  
                  return (
                    <div key={screenName} className={`p-2 rounded border flex items-center justify-between ${isDarkMode ? 'bg-slate-950/50 border-slate-800' : 'bg-gray-50 border-gray-100'}`}>
                      <div className="flex items-center gap-2">
                        <input
                          type="checkbox"
                          checked={bs.enabled}
                          onChange={(e) => {
                            const newBs = [...(systemSettings.broadcastSettings || [
                              { screen: 'Projects', enabled: true, duration: 15 },
                              { screen: 'Employees', enabled: true, duration: 15 },
                              { screen: 'Blockers', enabled: true, duration: 15 },
                              { screen: 'Pending', enabled: true, duration: 15 }
                            ])];
                            const idx = newBs.findIndex(s => s.screen === screenName);
                            if (idx >= 0) newBs[idx].enabled = e.target.checked;
                            setSystemSettings({ ...systemSettings, broadcastSettings: newBs });
                          }}
                          className="accent-indigo-500 w-3 h-3"
                        />
                        <span className={`text-[10px] font-bold ${isDarkMode ? 'text-white' : 'text-gray-900'}`}>{screenName}</span>
                      </div>
                      <div className="flex items-center gap-1">
                        <input
                          type="number"
                          min="5"
                          max="300"
                          value={bs.duration}
                          onChange={(e) => {
                            const newBs = [...(systemSettings.broadcastSettings || [
                              { screen: 'Projects', enabled: true, duration: 15 },
                              { screen: 'Employees', enabled: true, duration: 15 },
                              { screen: 'Blockers', enabled: true, duration: 15 },
                              { screen: 'Pending', enabled: true, duration: 15 }
                            ])];
                            const idx = newBs.findIndex(s => s.screen === screenName);
                            if (idx >= 0) newBs[idx].duration = parseInt(e.target.value) || 15;
                            setSystemSettings({ ...systemSettings, broadcastSettings: newBs });
                          }}
                          className={`w-12 px-1 py-0.5 text-center rounded border outline-none font-mono text-[10px] ${isDarkMode ? 'bg-slate-900 border-slate-700 text-white focus:border-indigo-500' : 'bg-white border-gray-200 text-gray-800 focus:border-indigo-500'}`}
                        />
                        <span className="text-[8px] text-gray-500">sec</span>
                      </div>
                    </div>
                  );
                })}
              </div>
              <button
                onClick={handleUpdateSettings}
                disabled={settingsLoading}
                className="w-full py-2 rounded-md font-medium text-indigo-600 text-[10px] bg-indigo-50 hover:bg-indigo-100 transition-all border border-indigo-100"
              >
                {settingsLoading ? "Saving..." : "Save Config"}
              </button>
            </div>
          </div>

          <div className={`rounded-lg shadow border overflow-hidden transition-all border-rose-500/20 ${isDarkMode ? 'bg-slate-900 shadow-rose-950/10' : 'bg-white shadow-rose-900/5'}`}>
            <div className={`p-3 border-b flex items-center gap-3 ${isDarkMode ? 'border-rose-950/30' : 'border-rose-50'}`}>
              <div className={`w-8 h-8 rounded flex items-center justify-center text-base ${isDarkMode ? 'bg-slate-800 text-rose-400' : 'bg-white text-rose-600'}`}>
                🛡️
              </div>
              <div>
                <h3 className={`font-bold text-sm ${isDarkMode ? 'text-white' : 'text-gray-900'}`}>Maintenance</h3>
                <p className="text-[9px] text-rose-500">Critical Operations Zone</p>
              </div>
            </div>

            <div className="p-3">
              <p className={`text-[9px] leading-relaxed mb-3 ${isDarkMode ? 'text-slate-400' : 'text-gray-500'}`}>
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
                className="w-full py-2 rounded-md font-medium text-white text-[10px] bg-rose-600 hover:bg-rose-700 transition-all flex items-center justify-center gap-2"
              >
                <span>⚡</span> Force Global Sync
              </button>
            </div>
          </div>

          <div className={`rounded-lg shadow border overflow-hidden transition-all border-blue-500/20 ${isDarkMode ? 'bg-slate-900 shadow-blue-950/10' : 'bg-white shadow-blue-900/5'}`}>
            <div className={`p-3 border-b flex items-center gap-3 ${isDarkMode ? 'border-blue-950/30' : 'border-blue-50'}`}>
              <div className={`w-8 h-8 rounded flex items-center justify-center text-base ${isDarkMode ? 'bg-slate-800 text-blue-400' : 'bg-white text-blue-600'}`}>
                📱
              </div>
              <div>
                <h3 className={`font-bold text-sm ${isDarkMode ? 'text-white' : 'text-gray-900'}`}>Mobile Application</h3>
                <p className="text-[9px] text-blue-500">Native Android Ecosystem</p>
              </div>
            </div>

            <div className="p-3">
              <p className={`text-[9px] leading-relaxed mb-3 ${isDarkMode ? 'text-slate-400' : 'text-gray-500'}`}>
                Download the latest stable build of the Productive Timer Android app directly to your mobile device.
              </p>
              <a
                href={`${API_BASE_URL}/download/app`}
                download="ProductiveTimer.apk"
                className="w-full py-2 rounded-md font-medium text-white text-[10px] bg-blue-600 hover:bg-blue-700 transition-all flex items-center justify-center gap-2 no-underline"
              >
                <span>📥</span> Download Android APK
              </a>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default AdminSettings;
