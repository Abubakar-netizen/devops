import React, { useState } from "react";
import { FiHash, FiLock, FiChevronDown, FiChevronRight, FiPlus, FiEdit } from "react-icons/fi";
import { API_BASE_URL } from "../../../config.js";
import CreateChatModal from "./CreateChatModal.jsx";

const SlackSidebar = ({ rooms, activeRoom, setActiveRoom, isDarkMode, user, onRoomCreated }) => {
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [expandedSections, setExpandedSections] = useState({
    departments: true,
    channels: true,
    dms: true,
  });

  const toggleSection = (section) => {
    setExpandedSections(prev => ({ ...prev, [section]: !prev[section] }));
  };

  // Group rooms by type
  const safeRooms = Array.isArray(rooms) ? rooms : [];
  const departments = safeRooms.filter(r => r.type === "department");
  const channels = safeRooms.filter(r => r.type === "group");
  const directMessages = safeRooms.filter(r => r.type === "direct");

  const getRoomName = (room) => {
    if (room.type === "direct") {
      const otherMember = room.members?.find(m => m._id !== user?._id);
      return otherMember ? otherMember.fullName : "Unknown User";
    }
    return room.name || "Unnamed";
  };

  const getAvatar = (room) => {
    if (room.type === "direct") {
      const other = room.members?.find(m => m._id !== user?._id);
      if (other?.profilePicture) {
        return <img src={`${API_BASE_URL}${other.profilePicture}`} className="w-full h-full object-cover rounded" alt=""  onError={(e) => { e.target.onerror = null; e.target.src = `https://ui-avatars.com/api/?name=${encodeURIComponent(other?.fullName || other?.name || "User")}&background=random&color=fff&rounded=true`; }} />;
      }
      const name = other?.fullName || "?";
      return <img src={`https://ui-avatars.com/api/?name=${encodeURIComponent(name)}&background=random&color=fff&rounded=true`} className="w-full h-full object-cover rounded" alt="" />;
    }
    return null;
  };

  // Sidebar colors to match Slack
  const bg = isDarkMode ? '#0f172a' : '#1e3a8a';
  const bgHover = isDarkMode ? 'rgba(59,130,246,0.12)' : 'rgba(255,255,255,0.12)';
  const bgActive = '#2563eb';
  const textColor = isDarkMode ? 'rgba(255,255,255,0.75)' : 'rgba(255,255,255,0.85)';
  const textActive = '#ffffff';
  const sectionColor = isDarkMode ? 'rgba(255,255,255,0.6)' : 'rgba(255,255,255,0.7)';
  const borderColor = isDarkMode ? 'rgba(255,255,255,0.08)' : 'rgba(255,255,255,0.08)';

  const SectionHeader = ({ title, section, showPlus, onPlusClick }) => (
    <div className="px-4 mb-0.5">
      <div
        className="flex items-center justify-between py-1.5 cursor-pointer group"
        onClick={() => toggleSection(section)}
      >
        <div className="flex items-center gap-1 text-[13px] font-[600] select-none" style={{ color: sectionColor }}>
          {expandedSections[section] ? <FiChevronDown size={12} /> : <FiChevronRight size={12} />}
          <span>{title}</span>
        </div>
        {showPlus && (
          <div
            onClick={(e) => { e.stopPropagation(); onPlusClick?.(); }}
            className="opacity-0 group-hover:opacity-100 p-0.5 rounded transition-all cursor-pointer"
            style={{ color: sectionColor }}
            onMouseEnter={e => e.currentTarget.style.color = textActive}
            onMouseLeave={e => e.currentTarget.style.color = sectionColor}
          >
            <FiPlus size={14} />
          </div>
        )}
      </div>
    </div>
  );

  const RoomItem = ({ room, icon, showAvatar }) => {
    const isActive = activeRoom?._id === room._id;
    const name = getRoomName(room);
    return (
      <div className="flex items-center gap-2 mx-2 px-3 py-[5px] rounded cursor-pointer text-[14px] transition-all"
        style={{
          background: isActive ? bgActive : 'transparent',
          color: isActive ? textActive : textColor,
          fontWeight: isActive ? 600 : 400,
        }}
        onMouseEnter={e => { if (!isActive) e.currentTarget.style.background = bgHover; }}
        onMouseLeave={e => { if (!isActive) e.currentTarget.style.background = 'transparent'; }}
      >
        {showAvatar ? (
             <div className="w-5 h-5 rounded flex-shrink-0 flex items-center justify-center overflow-hidden relative" style={{ background: '#64748b' }}>
            {getAvatar(room)}
            {/* Online dot */}
             <div className="absolute -bottom-[1px] -right-[1px] w-[8px] h-[8px] rounded-full border-[1.5px]" style={{ borderColor: bg, background: '#22c55e' }} />
          </div>
        ) : (
          <span className="flex-shrink-0 opacity-70">{icon}</span>
        )}
        <span className="truncate">{name}</span>
      </div>
    );
  };

  return (
    <div className="w-[260px] flex-shrink-0 flex flex-col h-full" style={{ background: bg, borderRight: `1px solid ${borderColor}` }}>

      {/* App header */}
      <div className="px-4 py-3 flex items-center justify-between" style={{ borderBottom: `1px solid ${borderColor}` }}>
        <h1 className="text-[17px] font-[900] text-white truncate">Chats</h1>
        <button
          onClick={() => setShowCreateModal(true)}
          className="p-1.5 rounded-lg transition-all"
          style={{ color: textColor }}
          onMouseEnter={e => { e.currentTarget.style.background = bgHover; e.currentTarget.style.color = textActive; }}
          onMouseLeave={e => { e.currentTarget.style.background = 'transparent'; e.currentTarget.style.color = textColor; }}
          title="New message"
        >
          <FiEdit size={16} />
        </button>
      </div>

      {/* Room list */}
      <div className="flex-1 overflow-y-auto py-3 space-y-4" style={{ scrollbarWidth: 'thin' }}>

        {/* Departments */}
        <div>
          <SectionHeader title="Departments" section="departments" />
          {expandedSections.departments && (
            <div className="space-y-[1px]">
              {departments.length === 0 ? (
                <div className="px-6 py-1 text-[13px] italic" style={{ color: 'rgba(255,255,255,0.3)' }}>
                  No department channels
                </div>
              ) : (
                departments.map(room => (
                  <RoomItem key={room._id} room={room} icon={<FiLock size={15} />} />
                ))
              )}
            </div>
          )}
        </div>

        {/* Channels */}
        <div>
          <SectionHeader title="Channels" section="channels" showPlus onPlusClick={() => setShowCreateModal(true)} />
          {expandedSections.channels && (
            <div className="space-y-[1px]">
              {channels.length === 0 ? (
                <div className="px-6 py-1 text-[13px] italic" style={{ color: 'rgba(255,255,255,0.3)' }}>
                  No channels yet
                </div>
              ) : (
                channels.map(room => (
                  <RoomItem key={room._id} room={room} icon={<FiHash size={15} />} />
                ))
              )}
            </div>
          )}
        </div>

        {/* Direct Messages */}
        <div>
          <SectionHeader title="Direct Messages" section="dms" showPlus onPlusClick={() => setShowCreateModal(true)} />
          {expandedSections.dms && (
            <div className="space-y-[1px]">
              {directMessages.length === 0 ? (
                <div className="px-6 py-1 text-[13px] italic" style={{ color: 'rgba(255,255,255,0.3)' }}>
                  No conversations yet
                </div>
              ) : (
                directMessages.map(room => (
                  <RoomItem key={room._id} room={room} showAvatar />
                ))
              )}
            </div>
          )}
        </div>
      </div>

      {/* Create Chat Modal */}
      <CreateChatModal
        isOpen={showCreateModal}
        onClose={() => setShowCreateModal(false)}
        user={user}
        isDarkMode={isDarkMode}
        onRoomCreated={onRoomCreated}
      />
    </div>
  );
};

export default SlackSidebar;
