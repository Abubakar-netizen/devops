import React, { useState, useEffect } from "react";
import axios from "axios";
import SlackSidebar from "./SlackSidebar.jsx";
import SlackMainArea from "./SlackMainArea.jsx";
import { useTheme } from "../../../context/ThemeContext.jsx";
import { useAuth } from "../../../context/AuthContext.jsx";
import { API_BASE_URL } from "../../../config.js";
import { FiHash, FiMessageSquare, FiZap } from "react-icons/fi";

const SlackLayout = () => {
  const { isDarkMode } = useTheme();
  const { user } = useAuth();
  const [rooms, setRooms] = useState([]);
  const [activeRoom, setActiveRoom] = useState(null);
  const [loading, setLoading] = useState(true);

  const fetchRooms = async () => {
    if (!user) return;
    try {
      const res = await axios.get(`${API_BASE_URL}/chat/rooms/${user._id}`);
      console.log("Slack Module - Fetched rooms:", res.data?.length || 0);
      if (Array.isArray(res.data)) {
        setRooms(res.data);
        // Auto-select first room if none selected
        if (!activeRoom && res.data.length > 0) {
          setActiveRoom(res.data[0]);
        }
      } else {
        setRooms([]);
      }
    } catch (error) {
      console.error("Slack Module - Error fetching rooms:", error?.response?.data || error.message);
      setRooms([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchRooms();
  }, [user]);

  const handleRoomCreated = (newRoom) => {
    setRooms((prev) => [newRoom, ...prev]);
    setActiveRoom(newRoom);
  };

  const mainBg = isDarkMode ? '#1a1d21' : '#ffffff';

  return (
    <div className="flex h-[calc(100vh-64px)] w-full overflow-hidden" style={{ background: mainBg }}>
      <SlackSidebar
        rooms={rooms}
        activeRoom={activeRoom}
        setActiveRoom={setActiveRoom}
        isDarkMode={isDarkMode}
        user={user}
        onRoomCreated={handleRoomCreated}
      />
      <div className="flex-1 flex flex-col h-full overflow-hidden">
        {activeRoom ? (
          <SlackMainArea
            activeRoom={activeRoom}
            isDarkMode={isDarkMode}
            user={user}
          />
        ) : (
          /* Empty state — Slack-like welcome */
          <div className="flex-1 flex flex-col items-center justify-center px-8" style={{ color: isDarkMode ? '#d1d2d3' : '#1d1c1d' }}>
            <div className="max-w-md text-center">
              <div className="w-16 h-16 mx-auto mb-6 rounded-2xl flex items-center justify-center" style={{ background: isDarkMode ? '#222529' : '#f0f0f0' }}>
                <FiZap size={32} style={{ color: '#1264a3' }} />
              </div>
              <h2 className="text-2xl font-[900] mb-2">Welcome to Chats</h2>
              <p className="text-[15px] mb-8" style={{ color: isDarkMode ? '#ababad' : '#616061' }}>
                Select a department, channel, or direct message from the sidebar — or start a new conversation.
              </p>
              <div className="flex flex-col gap-3 text-left mx-auto max-w-xs">
                <div className="flex items-center gap-3 text-[14px]">
                  <div className="w-8 h-8 rounded-lg flex items-center justify-center" style={{ background: isDarkMode ? '#222529' : '#f0f0f0' }}>
                    <FiHash size={16} style={{ color: '#e01e5a' }} />
                  </div>
                  <span><strong>Channels</strong> — group conversations</span>
                </div>
                <div className="flex items-center gap-3 text-[14px]">
                  <div className="w-8 h-8 rounded-lg flex items-center justify-center" style={{ background: isDarkMode ? '#222529' : '#f0f0f0' }}>
                    <FiMessageSquare size={16} style={{ color: '#2eb67d' }} />
                  </div>
                  <span><strong>DMs</strong> — private messages</span>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default SlackLayout;
