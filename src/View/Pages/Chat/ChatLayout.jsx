import React, { useState, useEffect, useContext } from "react";
import axios from "axios";
import { API_BASE_URL } from "../../../config.js";
import { socket } from "../../../socket.js";
import { useAuth } from "../../../context/AuthContext.jsx";
import ChatSidebar from "./ChatSidebar.jsx";
import ChatRoom from "./ChatRoom.jsx";

const ChatLayout = ({ isDarkMode }) => {
  const { user } = useAuth();
  const [rooms, setRooms] = useState([]);
  const [activeRoom, setActiveRoom] = useState(null);
  const [loading, setLoading] = useState(true);

  const fetchRooms = async () => {
    if (!user) return;
    try {
      const res = await axios.get(`${API_BASE_URL}/chat/rooms/${user._id}`);
      setRooms(res.data);
    } catch (error) {
      console.error("Error fetching rooms:", error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchRooms();
  }, [user]);

  // Handle new room creation from sidebar
  const handleRoomCreated = (newRoom) => {
    setRooms((prev) => [newRoom, ...prev]);
    setActiveRoom(newRoom);
  };

  return (
    <div className={`flex h-[calc(100vh-64px)] w-full overflow-hidden ${isDarkMode ? 'bg-slate-900 text-white' : 'bg-white text-slate-800'}`}>
      <ChatSidebar 
        rooms={rooms} 
        activeRoom={activeRoom} 
        setActiveRoom={setActiveRoom} 
        onRoomCreated={handleRoomCreated}
        isDarkMode={isDarkMode} 
        user={user}
      />
      <div className="flex-1 flex flex-col h-full overflow-hidden">
        {activeRoom ? (
          <ChatRoom 
            room={activeRoom} 
            user={user} 
            isDarkMode={isDarkMode} 
          />
        ) : (
          <div className="flex-1 flex flex-col items-center justify-center opacity-50">
            <h2 className="text-2xl font-bold mb-2">Welcome to Workspace Chat</h2>
            <p>Select a channel or direct message to start communicating.</p>
          </div>
        )}
      </div>
    </div>
  );
};

export default ChatLayout;
