import React, { useState } from "react";
import { FiHash, FiLock, FiMessageSquare, FiPlus } from "react-icons/fi";

const ChatSidebar = ({ rooms, activeRoom, setActiveRoom, onRoomCreated, isDarkMode, user }) => {
  const [showCreateModal, setShowCreateModal] = useState(false);

  // Group rooms by type
  const departments = rooms.filter(r => r.type === "department");
  const groups = rooms.filter(r => r.type === "group");
  const directMessages = rooms.filter(r => r.type === "direct");

  const getRoomName = (room) => {
    if (room.type === "direct") {
      const otherMember = room.members.find(m => m._id !== user._id);
      return otherMember ? otherMember.fullName : "Unknown User";
    }
    return room.name;
  };

  const RoomItem = ({ room, icon: Icon }) => (
    <div 
      onClick={() => setActiveRoom(room)}
      className={`flex items-center px-3 py-1.5 mx-2 rounded cursor-pointer transition-colors ${
        activeRoom?._id === room._id 
          ? (isDarkMode ? 'bg-indigo-600 text-white' : 'bg-indigo-100 text-indigo-900 font-medium')
          : (isDarkMode ? 'hover:bg-slate-800 text-slate-300' : 'hover:bg-slate-100 text-slate-600')
      }`}
    >
      <Icon className="mr-2 opacity-70" size={16} />
      <span className="truncate">{getRoomName(room)}</span>
    </div>
  );

  return (
    <div className={`w-64 flex-shrink-0 flex flex-col border-r ${isDarkMode ? 'border-slate-800 bg-slate-900' : 'border-slate-200 bg-slate-50'}`}>
      <div className={`p-4 border-b font-bold text-lg flex justify-between items-center ${isDarkMode ? 'border-slate-800' : 'border-slate-200'}`}>
        <span>Workspace Chat</span>
      </div>

      <div className="flex-1 overflow-y-auto py-4 space-y-6 custom-scrollbar">
        
        {/* Departments */}
        <div>
          <div className={`px-4 mb-2 text-xs font-bold uppercase tracking-wider flex justify-between items-center ${isDarkMode ? 'text-slate-500' : 'text-slate-400'}`}>
            <span>Departments</span>
          </div>
          <div className="space-y-0.5">
            {departments.map(room => (
              <RoomItem key={room._id} room={room} icon={FiLock} />
            ))}
          </div>
        </div>

        {/* Groups */}
        <div>
          <div className={`px-4 mb-2 text-xs font-bold uppercase tracking-wider flex justify-between items-center ${isDarkMode ? 'text-slate-500' : 'text-slate-400'}`}>
            <span>Channels</span>
            <button 
              onClick={() => setShowCreateModal(true)}
              className="hover:text-indigo-500 transition-colors"
            >
              <FiPlus size={14} />
            </button>
          </div>
          <div className="space-y-0.5">
            {groups.map(room => (
              <RoomItem key={room._id} room={room} icon={FiHash} />
            ))}
          </div>
        </div>

        {/* Direct Messages */}
        <div>
          <div className={`px-4 mb-2 text-xs font-bold uppercase tracking-wider flex justify-between items-center ${isDarkMode ? 'text-slate-500' : 'text-slate-400'}`}>
            <span>Direct Messages</span>
            <button 
              onClick={() => setShowCreateModal(true)}
              className="hover:text-indigo-500 transition-colors"
            >
              <FiPlus size={14} />
            </button>
          </div>
          <div className="space-y-0.5">
            {directMessages.map(room => (
              <RoomItem key={room._id} room={room} icon={FiMessageSquare} />
            ))}
          </div>
        </div>

      </div>

      {/* Simple Placeholder for Create Modal */}
      {showCreateModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
          <div className={`p-6 rounded-lg w-96 ${isDarkMode ? 'bg-slate-800' : 'bg-white'}`}>
            <h3 className="text-lg font-bold mb-4">Create New Chat</h3>
            <p className="text-sm opacity-70 mb-4">Chat creation modal implementation pending...</p>
            <div className="flex justify-end space-x-2">
              <button 
                onClick={() => setShowCreateModal(false)}
                className="px-4 py-2 rounded bg-slate-500 text-white"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default ChatSidebar;
