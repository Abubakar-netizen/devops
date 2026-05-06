import React, { useState } from "react";
import { useAuth } from "../../../context/AuthContext";
import { useNavigate } from "react-router-dom";
import { FaUser, FaLock, FaSignInAlt, FaCircleNotch, FaCog, FaEye, FaEyeSlash } from "react-icons/fa";
import { API_BASE_URL } from "../../../config";

const Login = () => {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [showApiSettings, setShowApiSettings] = useState(false);
  const [tempApiUrl, setTempApiUrl] = useState(localStorage.getItem("API_BASE_URL") || "https://lightgray-falcon-903686.hostingersite.com");
  const { login } = useAuth();
  const navigate = useNavigate();

  const saveApiUrl = () => {
    let finalUrl = tempApiUrl.trim();
    if (finalUrl && !finalUrl.startsWith("http://") && !finalUrl.startsWith("https://")) {
      finalUrl = "http://" + finalUrl;
    }
    localStorage.setItem("API_BASE_URL", finalUrl);
    window.location.reload(); // Reload to apply new config
  };

  const handleLogin = async (e) => {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const result = await login(username, password);
      if (result.success) {
        navigate("/");
      } else {
        setError(result.message || "Invalid credentials. Please try again.");
      }
    } catch (err) {
      const currentApiUrl = localStorage.getItem("API_BASE_URL") || "https://lightgray-falcon-903686.hostingersite.com";
      setError(err.message || "Invalid credentials. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="relative min-h-screen w-full flex items-center justify-center bg-[#020617] overflow-hidden font-sans">
      {/* Animated Background Blobs */}
      <div className="absolute top-[-10%] left-[-10%] w-[40%] h-[40%] bg-blue-600/20 rounded-full blur-[120px] animate-pulse"></div>
      <div className="absolute bottom-[-10%] right-[-10%] w-[40%] h-[40%] bg-purple-600/20 rounded-full blur-[120px] animate-pulse" style={{ animationDelay: '2s' }}></div>

      <div className="relative z-10 w-full max-w-[440px] px-6">
        {/* Branding Section */}
        <div className="text-center mb-10 animate-in fade-in slide-in-from-bottom-4 duration-700">
          <h1 className="text-4xl font-black text-white tracking-tight mb-2">
            Ten Bit Solutions
          </h1>
          <p className="text-slate-400 font-medium tracking-wide uppercase text-[10px]">
            Production Management Ecosystem
          </p>
        </div>

        {/* Login Card */}
        <div className="bg-slate-900/40 backdrop-blur-2xl border border-white/10 rounded-[2.5rem] p-6 sm:p-10 shadow-2xl shadow-black/50 animate-in fade-in slide-in-from-bottom-8 duration-1000 delay-200">
          <form onSubmit={handleLogin} className="space-y-6">
            <div className="text-center mb-8">
              <h2 className="text-2xl font-bold text-white mb-2">Welcome Back</h2>
              <p className="text-slate-400 text-sm">Please enter your details to sign in</p>
            </div>

            {error && (
              <div className="p-4 bg-rose-500/10 border border-rose-500/20 rounded-2xl text-rose-400 text-xs font-bold animate-in zoom-in-95 duration-300">
                {error}
              </div>
            )}

            <div className="space-y-4">
              <div className="relative group">
                <div className="absolute inset-y-0 left-0 pl-5 flex items-center pointer-events-none text-slate-500 group-focus-within:text-blue-500 transition-colors">
                  <FaUser size={14} />
                </div>
                <input
                  type="text"
                  placeholder="Username"
                  autoComplete="username"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  className="w-full pl-12 pr-5 py-4 bg-slate-950/50 border border-slate-800 rounded-2xl text-white placeholder-slate-500 focus:outline-none focus:border-blue-500/50 focus:ring-4 focus:ring-blue-500/5 transition-all"
                  required
                />
              </div>

              <div className="relative group">
                <div className="absolute inset-y-0 left-0 pl-5 flex items-center pointer-events-none text-slate-500 group-focus-within:text-blue-500 transition-colors">
                  <FaLock size={14} />
                </div>
                <input
                  type={showPassword ? "text" : "password"}
                  placeholder="Password"
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full pl-12 pr-12 py-4 bg-slate-950/50 border border-slate-800 rounded-2xl text-white placeholder-slate-500 focus:outline-none focus:border-blue-500/50 focus:ring-4 focus:ring-blue-500/5 transition-all"
                  required
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute inset-y-0 right-0 pr-5 flex items-center text-slate-500 hover:text-blue-500 transition-colors focus:outline-none"
                >
                  {showPassword ? <FaEyeSlash size={16} /> : <FaEye size={16} />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="group relative w-full py-4 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-white font-black uppercase tracking-[0.2em] text-[11px] rounded-2xl shadow-xl shadow-blue-500/20 transition-all hover:scale-[1.02] active:scale-[0.98] disabled:opacity-50 disabled:cursor-not-allowed overflow-hidden"
            >
              <span className="relative z-10 flex items-center justify-center gap-2">
                {loading ? (
                  <>
                    <FaCircleNotch className="animate-spin" />
                    Authenticating...
                  </>
                ) : (
                  <>
                    Secure Access
                  </>
                )}
              </span>
              {/* Button Shine Animation */}
              <div className="absolute inset-0 bg-gradient-to-r from-transparent via-white/10 to-transparent translate-x-[-100%] group-hover:translate-x-[100%] transition-transform duration-1000"></div>
            </button>
          </form>

          {/* API Settings Toggle */}
          <div className="mt-6 pt-6 border-t border-white/5 flex justify-center">
            <button
              onClick={() => setShowApiSettings(!showApiSettings)}
              className="text-[9px] font-black uppercase tracking-widest text-slate-500 hover:text-blue-400 transition-colors flex items-center gap-2"
            >
              <FaCog className={showApiSettings ? 'animate-spin' : ''} />
              {showApiSettings ? 'Hide Connectivity Settings' : 'Connectivity Settings'}
            </button>
          </div>

          {showApiSettings && (
            <div className="mt-4 p-4 bg-slate-950/50 rounded-2xl border border-white/5 animate-in zoom-in-95 duration-300">
              <label className="block text-[8px] font-black uppercase tracking-widest text-slate-500 mb-2">Server API Endpoint</label>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={tempApiUrl}
                  onChange={(e) => setTempApiUrl(e.target.value)}
                  className="flex-1 bg-slate-900 border border-slate-800 rounded-xl px-3 py-2 text-[10px] text-white focus:outline-none focus:border-blue-500"
                />
                <button
                  onClick={saveApiUrl}
                  className="bg-blue-600 hover:bg-blue-500 text-white px-3 py-2 rounded-xl text-[9px] font-black uppercase transition-colors"
                >
                  Apply
                </button>
                <button
                  onClick={() => {
                    localStorage.removeItem("API_BASE_URL");
                    window.location.reload();
                  }}
                  className="bg-slate-800 hover:bg-slate-700 text-slate-300 px-3 py-2 rounded-xl text-[9px] font-black uppercase transition-colors border border-white/5"
                >
                  Reset
                </button>
              </div>
              <p className="text-[8px] text-slate-600 mt-2 italic">* Requires app restart/reload</p>
            </div>
          )}
        </div>

        {/* Footer Credits */}
        <div className="mt-8 text-center animate-in fade-in duration-1000 delay-500">
          <p className="text-slate-500 text-[9px] font-black uppercase tracking-[0.3em]">
            Internal System &bull; High Encryption Active
          </p>
        </div>
      </div>
    </div>
  );
};

export default Login;
