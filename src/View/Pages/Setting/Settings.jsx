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
    <div className={`min-h-screen p-4 space-y-4 transition-colors duration-300 ${isDarkMode ? "bg-slate-950 text-slate-200" : "bg-slate-50 text-gray-800"}`}>
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
        {/* ===== Profile Card ===== */}
        <div className={`rounded-lg p-4 shadow border transition-all duration-300 ${isDarkMode ? "bg-slate-900 border-slate-800 shadow-blue-950/10" : "bg-white border-gray-100 shadow-blue-900/5"}`}>
          <div className={`flex items-center justify-between mb-3 pb-2 border-b ${isDarkMode ? 'border-slate-800' : 'border-gray-50'}`}>
            <h2 className="text-[11px] font-medium text-gray-400 uppercase tracking-wider flex items-center gap-2">
              <span className="w-1.5 h-1.5 rounded-full bg-blue-500"></span>
              Personal Information
            </h2>
          </div>

          <div className="flex items-center gap-3 mb-4">
            <div className="relative group">
              {user?.profilePicture ? (
                <img
                  src={`${API_BASE_URL}${user.profilePicture}`}
                  alt="Profile"
                  className="w-14 h-14 rounded-lg border-2 border-white shadow object-cover transition-transform group-hover:scale-105"
                 onError={(e) => { e.target.onerror = null; e.target.src = `https://ui-avatars.com/api/?name=${encodeURIComponent(user?.fullName || "User")}&background=random&color=fff&rounded=true`; }} />
              ) : (
                <div className="w-14 h-14 rounded-lg border-2 border-white bg-blue-600 flex items-center justify-center text-xl font-bold text-white shadow transition-transform group-hover:scale-105">
                  {fullName.charAt(0)}
                </div>
              )}
              <div className="absolute -bottom-1 -right-1 w-6 h-6 bg-white rounded shadow border border-gray-50 flex items-center justify-center text-blue-600">
                <span className="text-[11px] font-bold">ID</span>
              </div>
            </div>

            <div>
              <p className="text-[11px] font-medium text-blue-500 mb-0.5">
                Username
              </p>
              <p className={`text-base font-bold ${isDarkMode ? 'text-white' : 'text-gray-900'}`}>@{username}</p>
            </div>
          </div>

          <div className="space-y-3">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              <div>
                <label className="text-[11px] font-medium text-gray-400 mb-1.5 block ml-1">
                  Full Name
                </label>
                <input
                  type="text"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  className={`w-full px-3 py-2 rounded-md outline-none transition-all font-medium text-sm border ${isDarkMode ? 'bg-slate-950 border-slate-800 text-white focus:border-blue-900' : 'bg-gray-50 border-gray-100 text-gray-800 focus:bg-white focus:ring-2 focus:ring-blue-100'}`}
                />
              </div>
              <div>
                <label className="text-[11px] font-medium text-gray-400 mb-1.5 block ml-1">
                  System Username
                </label>
                <input
                  type="text"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  className={`w-full px-3 py-2 rounded-md outline-none transition-all font-medium text-sm border ${isDarkMode ? 'bg-slate-950 border-slate-800 text-white focus:border-blue-900' : 'bg-gray-50 border-gray-100 text-gray-800 focus:bg-white focus:ring-2 focus:ring-blue-100'}`}
                />
              </div>
              <div>
                <label className="text-[11px] font-medium text-gray-400 mb-1.5 block ml-1">
                  Email Address
                </label>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="your.email@example.com"
                  className={`w-full px-3 py-2 rounded-md outline-none transition-all font-medium text-sm border ${isDarkMode ? 'bg-slate-950 border-slate-800 text-white focus:border-blue-900' : 'bg-gray-50 border-gray-100 text-gray-800 focus:bg-white focus:ring-2 focus:ring-blue-100'}`}
                />
              </div>
            </div>

            <div>
              <label className="text-[11px] font-medium text-gray-400 mb-1.5 block ml-1">
                Phone Number
              </label>
              <input
                type="text"
                value={phoneNumber}
                onChange={(e) => setPhoneNumber(e.target.value)}
                placeholder="+1 234 567 890"
                className={`w-full px-3 py-2 rounded-md outline-none transition-all font-medium text-sm border ${isDarkMode ? 'bg-slate-950 border-slate-800 text-white focus:border-blue-900' : 'bg-gray-50 border-gray-100 text-gray-800 focus:bg-white focus:ring-2 focus:ring-blue-100'}`}
              />
            </div>

            <div className="pt-3 mt-3 border-t border-gray-50 dark:border-slate-800">
              <p className="text-[11px] font-medium text-rose-500 mb-3">Emergency Contact Information</p>

              <div className="space-y-3">
                <div>
                  <label className="text-[11px] font-medium text-gray-400 mb-1.5 block ml-1">
                    Emergency Contact Name
                  </label>
                  <input
                    type="text"
                    value={emergencyContactName}
                    onChange={(e) => setEmergencyContactName(e.target.value)}
                    placeholder="Guardian/Next of kin name"
                    className={`w-full px-3 py-2 rounded-md outline-none transition-all font-medium text-sm border ${isDarkMode ? 'bg-slate-950 border-slate-800 text-white focus:border-blue-900' : 'bg-gray-50 border-gray-100 text-gray-800 focus:bg-white focus:ring-2 focus:ring-blue-100'}`}
                  />
                </div>

                <div>
                  <label className="text-[11px] font-medium text-gray-400 mb-1.5 block ml-1">
                    Emergency Contact Phone
                  </label>
                  <input
                    type="text"
                    value={emergencyContactPhone}
                    onChange={(e) => setEmergencyContactPhone(e.target.value)}
                    placeholder="Emergency phone number"
                    className={`w-full px-3 py-2 rounded-md outline-none transition-all font-medium text-sm border ${isDarkMode ? 'bg-slate-950 border-slate-800 text-white focus:border-blue-900' : 'bg-gray-50 border-gray-100 text-gray-800 focus:bg-white focus:ring-2 focus:ring-blue-100'}`}
                  />
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* ===== Password Card ===== */}
        <div className={`rounded-lg p-4 shadow border transition-all duration-300 ${isDarkMode ? "bg-slate-900 border-slate-800 shadow-blue-950/10" : "bg-white border-gray-100 shadow-blue-900/5"}`}>
          <div className={`flex items-center justify-between mb-3 pb-2 border-b ${isDarkMode ? 'border-slate-800' : 'border-gray-50'}`}>
            <h2 className="text-[11px] font-medium text-gray-400 uppercase tracking-wider flex items-center gap-2">
              <span className="w-1.5 h-1.5 rounded-full bg-blue-600"></span>
              Security
            </h2>
          </div>

          <div className="space-y-3">
            <div>
              <label className="text-[11px] font-medium text-gray-400 mb-1.5 block ml-1">
                Current Password
              </label>
              <input
                type="password"
                placeholder="Required for updates"
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                className={`w-full px-3 py-2 rounded-md outline-none transition-all font-medium text-sm border ${isDarkMode ? 'bg-slate-950 border-slate-800 text-white focus:border-blue-900' : 'bg-gray-50 border-gray-100 text-gray-800 focus:bg-white focus:ring-2 focus:ring-blue-100'}`}
              />
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <div>
                <label className="text-[11px] font-medium text-gray-400 mb-1.5 block ml-1">
                  New Password
                </label>
                <input
                  type="password"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  className={`w-full px-3 py-2 rounded-md outline-none transition-all font-medium text-sm border ${isDarkMode ? 'bg-slate-950 border-slate-800 text-white focus:border-blue-900' : 'bg-gray-50 border-gray-100 text-gray-800 focus:bg-white focus:ring-2 focus:ring-blue-100'}`}
                  placeholder="Generate new"
                />
              </div>

              <div>
                <label className="text-[11px] font-medium text-gray-400 mb-1.5 block ml-1">
                  Confirm Password
                </label>
                <input
                  type="password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  className={`w-full px-3 py-2 rounded-md outline-none transition-all font-medium text-sm border ${isDarkMode ? 'bg-slate-950 border-slate-800 text-white focus:border-blue-900' : 'bg-gray-50 border-gray-100 text-gray-800 focus:bg-white focus:ring-2 focus:ring-blue-100'}`}
                  placeholder="Repeat new"
                />
              </div>
            </div>
          </div>

          <div className="mt-4 space-y-3">
            {message.text && (
              <div
                className={`p-2.5 rounded-md text-[11px] font-medium text-center border transition-all ${message.type === "success"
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
              className={`w-full py-3 rounded-md font-medium text-[11px] transition-all ${loading
                ? "bg-gray-100 text-gray-400"
                : "bg-blue-600 text-white hover:bg-blue-700"
                }`}
            >
              {loading ? "Updating..." : "Save Changes"}
            </button>

            <div className="pt-4 mt-4 border-t border-gray-50 dark:border-slate-800">
              <a
                href={`${API_BASE_URL}/download/app`}
                className="flex items-center justify-center gap-2 w-full py-2.5 rounded-md font-bold text-[11px] transition-all bg-emerald-600 text-white hover:bg-emerald-700"
              >
                <span>📱</span>
                DOWNLOAD MOBILE APK
              </a>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Settings;
