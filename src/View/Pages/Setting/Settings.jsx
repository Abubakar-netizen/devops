import React, { useState } from "react";
import { API_BASE_URL } from "../../../config";
import { useAuth } from "../../../context/AuthContext";
import { useTheme } from "../../../context/ThemeContext";
import axios from "axios";

const Settings = () => {
  const { user, updateUser } = useAuth();
  const { isDarkMode } = useTheme();
  const [fullName, setFullName] = useState(user?.fullName || "");
  const [username, setUsername] = useState(user?.username || "");
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [email, setEmail] = useState(user?.email || "");
  const [phoneNumber, setPhoneNumber] = useState(user?.phoneNumber || "");
  const [emergencyContactName, setEmergencyContactName] = useState(user?.emergencyContact?.name || "");
  const [emergencyContactPhone, setEmergencyContactPhone] = useState(user?.emergencyContact?.phone || "");
  const [message, setMessage] = useState({ text: "", type: "" });
  const [loading, setLoading] = useState(false);

  const handleUpdate = async (e) => {
    e.preventDefault();
    if (newPassword && newPassword !== confirmPassword) {
      return setMessage({ text: "Passwords don't match", type: "error" });
    }

    setLoading(true);
    setMessage({ text: "", type: "" });

    try {
      // In this app, we're doing a simple update.
      // Ideally we'd verify current password on backend first.
      const res = await axios.patch(`${API_BASE_URL}/profile/${user._id}`, {
        fullName,
        username,
        email,
        phoneNumber,
        emergencyContactName,
        emergencyContactPhone,
        password: newPassword || undefined,
        currentPassword: currentPassword || undefined,
      });

      if (res.status === 200) {
        setMessage({ text: "Profile updated successfully!", type: "success" });
        updateUser(res.data.employee);
        setNewPassword("");
        setConfirmPassword("");
        setCurrentPassword("");
      }
    } catch (err) {
      setMessage({
        text: err.response?.data?.message || "Update failed",
        type: "error",
      });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className={`min-h-screen p-4 lg:p-6 space-y-12 transition-colors duration-300 ${isDarkMode ? "bg-slate-950 text-slate-200" : "bg-slate-50 text-gray-800"}`}>
      <div className="flex flex-col gap-2">
        <h1 className={`text-4xl font-black tracking-tight leading-none ${isDarkMode ? 'text-white' : 'text-gray-900'}`}>
          Account Settings
        </h1>
        <p className="text-[10px] font-black text-blue-500 uppercase tracking-[0.4em] ml-1">
          Personal Profile & Password Management
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-10">
        {/* ===== Profile Card ===== */}
        <div className={`rounded-[40px] p-10 shadow-2xl border transition-all duration-300 ${isDarkMode ? "bg-slate-900 border-slate-800 shadow-blue-950/20" : "bg-white border-gray-100 shadow-blue-900/5 hover:border-blue-200"}`}>
          <div className={`flex items-center justify-between mb-10 pb-6 border-b ${isDarkMode ? 'border-slate-800' : 'border-gray-50'}`}>
            <h2 className="text-[10px] font-black text-gray-400 uppercase tracking-[0.2em] flex items-center gap-3">
              <span className="w-2.5 h-2.5 rounded-full bg-blue-500 shadow-lg shadow-blue-500/50"></span>
              Personal Information
            </h2>
          </div>

          <div className="flex items-center gap-8 mb-12">
            <div className="relative group">
              {user?.profilePicture ? (
                <img
                  src={`${API_BASE_URL}${user.profilePicture}`}
                  alt="Profile"
                  className="w-28 h-28 rounded-[32px] border-4 border-white shadow-xl object-cover transition-transform group-hover:scale-105"
                />
              ) : (
                <div className="w-28 h-28 rounded-[32px] border-4 border-white bg-blue-600 flex items-center justify-center text-4xl font-black text-white shadow-xl transition-transform group-hover:scale-105">
                  {fullName.charAt(0)}
                </div>
              )}
              <div className="absolute -bottom-2 -right-2 w-10 h-10 bg-white rounded-2xl shadow-lg border border-gray-50 flex items-center justify-center text-blue-600">
                <span className="text-xs font-black">ID</span>
              </div>
            </div>

            <div>
              <p className="text-[10px] font-black text-blue-500 uppercase tracking-widest mb-1">
                Username
              </p>
              <p className={`text-2xl font-black tracking-tight ${isDarkMode ? 'text-white' : 'text-gray-900'}`}>@{username}</p>
            </div>
          </div>

          <div className="space-y-6">
            <div>
              <label className="text-[10px] font-black text-gray-400 uppercase tracking-[0.3em] mb-3 block ml-1">
                Full Name
              </label>
              <input
                type="text"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                className={`w-full px-6 py-4 rounded-2xl outline-none transition-all font-bold text-sm border ${isDarkMode ? 'bg-slate-950 border-slate-800 text-white focus:border-blue-900' : 'bg-gray-50 border-gray-100 text-gray-800 focus:bg-white focus:ring-4 focus:ring-blue-100'}`}
              />
            </div>

            <div>
              <label className="text-[10px] font-black text-gray-400 uppercase tracking-[0.3em] mb-3 block ml-1">
                System Username
              </label>
              <input
                type="text"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                className={`w-full px-6 py-4 rounded-2xl outline-none transition-all font-bold text-sm border ${isDarkMode ? 'bg-slate-950 border-slate-800 text-white focus:border-blue-900' : 'bg-gray-50 border-gray-100 text-gray-800 focus:bg-white focus:ring-4 focus:ring-blue-100'}`}
              />
            </div>

            <div>
              <label className="text-[10px] font-black text-gray-400 uppercase tracking-[0.3em] mb-3 block ml-1">
                Email Address
              </label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="your.email@example.com"
                className={`w-full px-6 py-4 rounded-2xl outline-none transition-all font-bold text-sm border ${isDarkMode ? 'bg-slate-950 border-slate-800 text-white focus:border-blue-900' : 'bg-gray-50 border-gray-100 text-gray-800 focus:bg-white focus:ring-4 focus:ring-blue-100'}`}
              />
            </div>

            <div>
              <label className="text-[10px] font-black text-gray-400 uppercase tracking-[0.3em] mb-3 block ml-1">
                Phone Number
              </label>
              <input
                type="text"
                value={phoneNumber}
                onChange={(e) => setPhoneNumber(e.target.value)}
                placeholder="+1 234 567 890"
                className={`w-full px-6 py-4 rounded-2xl outline-none transition-all font-bold text-sm border ${isDarkMode ? 'bg-slate-950 border-slate-800 text-white focus:border-blue-900' : 'bg-gray-50 border-gray-100 text-gray-800 focus:bg-white focus:ring-4 focus:ring-blue-100'}`}
              />
            </div>

            <div className="pt-4 mt-4 border-t border-gray-50 dark:border-slate-800">
              <p className="text-[10px] font-black text-rose-500 uppercase tracking-[0.3em] mb-6">Emergency Contact Information</p>

              <div className="space-y-6">
                <div>
                  <label className="text-[10px] font-black text-gray-400 uppercase tracking-[0.3em] mb-3 block ml-1">
                    Emergency Contact Name
                  </label>
                  <input
                    type="text"
                    value={emergencyContactName}
                    onChange={(e) => setEmergencyContactName(e.target.value)}
                    placeholder="Guardian/Next of kin name"
                    className={`w-full px-6 py-4 rounded-2xl outline-none transition-all font-bold text-sm border ${isDarkMode ? 'bg-slate-950 border-slate-800 text-white focus:border-blue-900' : 'bg-gray-50 border-gray-100 text-gray-800 focus:bg-white focus:ring-4 focus:ring-blue-100'}`}
                  />
                </div>

                <div>
                  <label className="text-[10px] font-black text-gray-400 uppercase tracking-[0.3em] mb-3 block ml-1">
                    Emergency Contact Phone
                  </label>
                  <input
                    type="text"
                    value={emergencyContactPhone}
                    onChange={(e) => setEmergencyContactPhone(e.target.value)}
                    placeholder="Emergency phone number"
                    className={`w-full px-6 py-4 rounded-2xl outline-none transition-all font-bold text-sm border ${isDarkMode ? 'bg-slate-950 border-slate-800 text-white focus:border-blue-900' : 'bg-gray-50 border-gray-100 text-gray-800 focus:bg-white focus:ring-4 focus:ring-blue-100'}`}
                  />
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* ===== Password Card ===== */}
        <div className={`rounded-[40px] p-10 shadow-2xl border transition-all duration-300 ${isDarkMode ? "bg-slate-900 border-slate-800 shadow-blue-950/20" : "bg-white border-gray-100 shadow-blue-900/5 hover:border-blue-200"}`}>
          <div className={`flex items-center justify-between mb-10 pb-6 border-b ${isDarkMode ? 'border-slate-800' : 'border-gray-50'}`}>
            <h2 className="text-[10px] font-black text-gray-400 uppercase tracking-[0.2em] flex items-center gap-3">
              <span className="w-2.5 h-2.5 rounded-full bg-blue-600 shadow-lg shadow-blue-500/50"></span>
              Security
            </h2>
          </div>

          <div className="space-y-6">
            <div>
              <label className="text-[10px] font-black text-gray-400 uppercase tracking-[0.3em] mb-3 block ml-1">
                Current Password
              </label>
              <input
                type="password"
                placeholder="Required for updates"
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                className={`w-full px-6 py-4 rounded-2xl outline-none transition-all font-bold text-sm border ${isDarkMode ? 'bg-slate-950 border-slate-800 text-white focus:border-blue-900' : 'bg-gray-50 border-gray-100 text-gray-800 focus:bg-white focus:ring-4 focus:ring-blue-100'}`}
              />
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div>
                <label className="text-[10px] font-black text-gray-400 uppercase tracking-[0.3em] mb-3 block ml-1">
                  New Password
                </label>
                <input
                  type="password"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  className={`w-full px-6 py-4 rounded-2xl outline-none transition-all font-bold text-sm border ${isDarkMode ? 'bg-slate-950 border-slate-800 text-white focus:border-blue-900' : 'bg-gray-50 border-gray-100 text-gray-800 focus:bg-white focus:ring-4 focus:ring-blue-100'}`}
                  placeholder="Generate new"
                />
              </div>

              <div>
                <label className="text-[10px] font-black text-gray-400 uppercase tracking-[0.3em] mb-3 block ml-1">
                  Confirm Password
                </label>
                <input
                  type="password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  className={`w-full px-6 py-4 rounded-2xl outline-none transition-all font-bold text-sm border ${isDarkMode ? 'bg-slate-950 border-slate-800 text-white focus:border-blue-900' : 'bg-gray-50 border-gray-100 text-gray-800 focus:bg-white focus:ring-4 focus:ring-blue-100'}`}
                  placeholder="Repeat new"
                />
              </div>
            </div>
          </div>

          <div className="mt-10 space-y-4">
            {message.text && (
              <div
                className={`p-4 rounded-2xl text-[10px] font-black text-center uppercase tracking-widest border transition-all ${message.type === "success"
                  ? "bg-emerald-50 text-emerald-600 border-emerald-100"
                  : "bg-rose-50 text-rose-600 border-rose-100"
                  }`}
              >
                {message.text}
              </div>
            )}

            <button
              onClick={handleUpdate}
              disabled={loading}
              className={`w-full py-5 rounded-[24px] font-black uppercase tracking-[0.4em] text-xs shadow-xl transition-all transform active:scale-95 ${loading
                ? "bg-gray-100 text-gray-400"
                : "bg-blue-600 text-white hover:bg-blue-700 shadow-blue-900/20"
                }`}
            >
              {loading ? "Updating..." : "Save Changes"}
            </button>
          </div>
        </div>

        {/* ===== Mobile App Card ===== */}
        <div className={`rounded-[40px] p-10 shadow-2xl border transition-all duration-300 flex flex-col justify-between ${isDarkMode ? "bg-slate-900 border-slate-800 shadow-blue-950/20" : "bg-white border-gray-100 shadow-blue-900/5 hover:border-blue-200"}`}>
          <div>
            <div className={`flex items-center justify-between mb-8 pb-6 border-b ${isDarkMode ? 'border-slate-800' : 'border-gray-50'}`}>
              <h2 className="text-[10px] font-black text-gray-400 uppercase tracking-[0.2em] flex items-center gap-3">
                <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 shadow-lg shadow-emerald-500/50"></span>
                Mobile Experience
              </h2>
            </div>

            <div className="flex flex-col items-center text-center space-y-6">
              <div className={`w-24 h-24 rounded-[28px] border-4 flex items-center justify-center text-4xl shadow-xl transition-all ${isDarkMode ? 'bg-slate-950 border-slate-800 text-emerald-400' : 'bg-emerald-50 border-emerald-100 text-emerald-500'}`}>
                📱
              </div>
              
              <div>
                <h3 className={`text-xl font-black tracking-tight mb-2 ${isDarkMode ? 'text-white' : 'text-gray-900'}`}>Download Mobile App</h3>
                <p className={`text-[11px] font-bold leading-relaxed px-4 ${isDarkMode ? 'text-slate-400' : 'text-gray-500'}`}>
                  Get the official Productive Timer app for Android to stay connected. Features live OTA updates and seamless tasks management.
                </p>
              </div>
            </div>
          </div>
          
          <a
            href={`${API_BASE_URL}/download/app`}
            className="mt-10 w-full block text-center py-5 rounded-[24px] font-black uppercase tracking-[0.4em] text-[10px] shadow-xl transition-all transform active:scale-95 bg-emerald-600 text-white hover:bg-emerald-700 shadow-emerald-900/20"
          >
            DOWNLOAD APK
          </a>
        </div>
      </div>
    </div>
  );
};

export default Settings;
