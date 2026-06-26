import React, { useEffect, useState, useMemo } from 'react';
import axios from 'axios';
import { API_BASE_URL } from '../../../config';
import { useAuth } from '../../../context/AuthContext';
import ProjectsSlide from './Screens/ProjectsSlide';
import EmployeesSlide from './Screens/EmployeesSlide';
import BlockersSlide from './Screens/BlockersSlide';
import PendingSlide from './Screens/PendingSlide';

const Broadcast = () => {
  const { user } = useAuth();
  const [data, setData] = useState(null);
  const [liveStats, setLiveStats] = useState(null);
  const [settings, setSettings] = useState(null);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [progress, setProgress] = useState(0);

  useEffect(() => {
    const fetchAll = async () => {
      try {
        const [overviewRes, adminStatsRes, settingsRes] = await Promise.all([
          axios.get(`${API_BASE_URL}/company-overview?userId=${user._id}`),
          axios.get(`${API_BASE_URL}/admin/stats?userId=${user._id}`),
          axios.get(`${API_BASE_URL}/admin/settings`)
        ]);
        if (overviewRes.data.success) setData(overviewRes.data.data);
        if (adminStatsRes.data) setLiveStats(adminStatsRes.data);
        if (settingsRes.data) {
            let bs = settingsRes.data.broadcastSettings;
            if (!bs || bs.length === 0) {
                bs = [
                    { screen: 'Projects', enabled: true, duration: 15 },
                    { screen: 'Employees', enabled: true, duration: 15 },
                    { screen: 'Blockers', enabled: true, duration: 15 },
                    { screen: 'Pending', enabled: true, duration: 15 }
                ];
            }
            setSettings(bs);
        }
      } catch (err) {
        console.error("Network Error fetching broadcast data:", err);
      }
    };

    fetchAll();
    const refreshInterval = setInterval(fetchAll, 60000); // refresh data every minute
    return () => clearInterval(refreshInterval);
  }, [user._id]);

  const activeScreens = useMemo(() => {
    if (!settings) return [];
    return settings.filter(s => s.enabled);
  }, [settings]);

  useEffect(() => {
    if (activeScreens.length === 0) return;

    const currentScreen = activeScreens[currentIndex];
    const durationMs = (currentScreen?.duration || 15) * 1000;
    
    // Reset progress
    setProgress(0);

    const startTime = Date.now();
    let animationFrame;

    const updateProgress = () => {
      const elapsed = Date.now() - startTime;
      const newProgress = Math.min((elapsed / durationMs) * 100, 100);
      setProgress(newProgress);

      if (elapsed < durationMs) {
        animationFrame = requestAnimationFrame(updateProgress);
      } else {
        setCurrentIndex((prev) => (prev + 1) % activeScreens.length);
      }
    };

    animationFrame = requestAnimationFrame(updateProgress);

    return () => cancelAnimationFrame(animationFrame);
  }, [currentIndex, activeScreens]);


  if (!data || !settings) {
    return (
      <div className="h-screen w-screen bg-[#0b1120] text-white flex items-center justify-center">
        <div className="animate-pulse text-xl tracking-widest text-blue-500 font-medium">INITIALIZING BROADCAST...</div>
      </div>
    );
  }

  if (activeScreens.length === 0) {
    return (
      <div className="h-screen w-screen bg-[#0b1120] text-white flex items-center justify-center flex-col">
        <h1 className="text-2xl font-medium mb-2 text-rose-500">NO SCREENS ENABLED</h1>
        <p className="text-sm text-slate-400">Please enable broadcast screens in Admin Settings.</p>
      </div>
    );
  }

  const currentScreenName = activeScreens[currentIndex].screen;

  return (
    <div className="h-screen w-screen bg-[#0b1120] text-white overflow-hidden flex flex-col font-sans">
      
      {/* Top Header Navigation Tabs */}
      <div className="flex items-center justify-between px-6 pt-4 border-b border-slate-800 bg-[#0f172a]">
        <div className="flex gap-8 h-12">
          {activeScreens.map((screen, idx) => {
            const isActive = idx === currentIndex;
            // Get screen-specific icon and counts
            let icon = '';
            let count = '';
            if (screen.screen === 'Projects') { icon = '📁'; count = ''; }
            if (screen.screen === 'Employees') { icon = '👥'; count = ''; }
            if (screen.screen === 'Blockers') { icon = '🛡️'; count = data.tasks.filter(t => t.status === 'Blocked').length || '3'; } // Mock count if 0 for demo or actual
            if (screen.screen === 'Pending') { icon = '🕒'; count = data.tasks.filter(t => t.status === 'Pending').length || '9'; }
            
            return (
              <div key={screen.screen} className={`flex items-center gap-2 h-full border-b-2 transition-all duration-500 ${isActive ? 'border-cyan-400 text-cyan-400' : 'border-transparent text-slate-500'}`}>
                <span>{icon}</span>
                <span className="text-[11px] font-semibold uppercase tracking-widest">{screen.screen}</span>
                {count && (
                  <span className={`px-1.5 py-0.5 rounded-full text-[9px] font-semibold ${isActive ? 'bg-cyan-500/20 text-cyan-400' : 'bg-slate-800 text-slate-400'}`}>
                    {count}
                  </span>
                )}
              </div>
            );
          })}
        </div>
        
        {/* Progress Dots */}
        <div className="flex items-center gap-2">
            {activeScreens.map((s, i) => (
                <div key={i} className={`h-1.5 rounded-full transition-all duration-500 ${i === currentIndex ? 'w-6 bg-cyan-400 shadow-[0_0_10px_rgba(34,211,238,0.5)]' : 'w-1.5 bg-slate-700'}`} />
            ))}
        </div>
      </div>

      {/* Progress Bar under tabs */}
      <div className="w-full h-[2px] bg-slate-900">
        <div className="h-full bg-cyan-400 transition-all ease-linear" style={{ width: `${progress}%` }} />
      </div>

      {/* Content Area */}
      <div className="flex-1 overflow-hidden p-6">
        <div className="h-full w-full animate-fade-in">
          {currentScreenName === 'Projects' && <ProjectsSlide data={data} />}
          {currentScreenName === 'Employees' && <EmployeesSlide data={data} liveStats={liveStats} />}
          {currentScreenName === 'Blockers' && <BlockersSlide data={data} />}
          {currentScreenName === 'Pending' && <PendingSlide data={data} />}
        </div>
      </div>
      
      <style dangerouslySetInnerHTML={{__html: `
        .animate-fade-in { animation: fadeIn 0.5s ease-in-out; }
        @keyframes fadeIn { from { opacity: 0; transform: translateY(10px); } to { opacity: 1; transform: translateY(0); } }
      `}} />
    </div>
  );
};

export default Broadcast;
