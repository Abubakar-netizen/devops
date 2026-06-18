import React, { useState, useEffect } from "react";
import axios from "axios";
import { API_BASE_URL } from "../../../config.js";
import { FiX, FiSearch, FiHash, FiMessageSquare, FiUsers } from "react-icons/fi";

const CreateChatModal = ({ isOpen, onClose, user, isDarkMode, onRoomCreated }) => {
  const [employees, setEmployees] = useState([]);
  const [loading, setLoading] = useState(false);
  const [searchTerm, setSearchTerm] = useState("");
  const [chatType, setChatType] = useState("direct"); // direct or channel
  const [channelName, setChannelName] = useState("");
  const [channelDesc, setChannelDesc] = useState("");
  const [selectedEmployees, setSelectedEmployees] = useState([]);

  useEffect(() => {
    if (isOpen) {
      fetchEmployees();
    } else {
      setSearchTerm("");
      setChannelName("");
      setChannelDesc("");
      setSelectedEmployees([]);
      setChatType("direct");
    }
  }, [isOpen]);

  const fetchEmployees = async () => {
    try {
      const res = await axios.get(`${API_BASE_URL}/employees`);
      setEmployees(res.data.filter(emp => emp._id !== user._id));
    } catch (error) {
      console.error("Error fetching employees:", error);
    }
  };

  const handleSelectEmployee = (emp) => {
    if (chatType === "direct") {
      setSelectedEmployees([emp]);
    } else {
      if (selectedEmployees.find(e => e._id === emp._id)) {
        setSelectedEmployees(selectedEmployees.filter(e => e._id !== emp._id));
      } else {
        setSelectedEmployees([...selectedEmployees, emp]);
      }
    }
  };

  const handleSubmit = async () => {
    if (selectedEmployees.length === 0) return;
    setLoading(true);

    try {
      if (chatType === "direct") {
        // Backend expects user1Id and user2Id
        const res = await axios.post(`${API_BASE_URL}/chat/rooms/direct`, {
          user1Id: user._id,
          user2Id: selectedEmployees[0]._id,
        });
        onRoomCreated(res.data);
      } else {
        if (!channelName.trim()) { setLoading(false); return; }
        // Backend expects members, createdBy, name, description
        const res = await axios.post(`${API_BASE_URL}/chat/rooms/group`, {
          name: channelName,
          members: [user._id, ...selectedEmployees.map(e => e._id)],
          createdBy: user._id,
          description: channelDesc,
        });
        onRoomCreated(res.data);
      }
      onClose();
    } catch (error) {
      console.error("Error creating chat:", error?.response?.data || error.message);
    } finally {
      setLoading(false);
    }
  };

  if (!isOpen) return null;

  const filteredEmployees = employees.filter(emp =>
    emp.fullName?.toLowerCase().includes(searchTerm.toLowerCase()) ||
    emp.designation?.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const tabs = [
    { key: "direct", label: "Direct Message", icon: <FiMessageSquare size={14} /> },
    { key: "channel", label: "New Channel", icon: <FiHash size={14} /> },
  ];

  return (
    <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-[100]" onClick={onClose}>
      <div
        onClick={e => e.stopPropagation()}
        className="w-full max-w-lg mx-4 rounded-xl shadow-2xl overflow-hidden"
        style={{
          background: isDarkMode ? '#1a1d21' : '#fff',
          color: isDarkMode ? '#d1d2d3' : '#1d1c1d',
          border: isDarkMode ? '1px solid #383a3b' : '1px solid #e0e0e0',
        }}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4" style={{ borderBottom: isDarkMode ? '1px solid #383a3b' : '1px solid #e8e8e8' }}>
          <h2 className="text-lg font-[900]" style={{ color: isDarkMode ? '#fff' : '#1d1c1d' }}>New message</h2>
          <button onClick={onClose} className="p-1 rounded hover:bg-black/10 transition-colors"><FiX size={20} /></button>
        </div>

        {/* Tabs */}
        <div className="flex px-6 gap-1" style={{ borderBottom: isDarkMode ? '1px solid #383a3b' : '1px solid #e8e8e8' }}>
          {tabs.map(tab => (
            <button
              key={tab.key}
              onClick={() => { setChatType(tab.key); setSelectedEmployees([]); }}
              className="flex items-center gap-1.5 px-3 py-2.5 text-[13px] font-bold transition-all relative"
              style={{
                color: chatType === tab.key ? '#1264a3' : (isDarkMode ? '#ababad' : '#616061'),
              }}
            >
              {tab.icon} {tab.label}
              {chatType === tab.key && (
                <div className="absolute bottom-0 left-0 right-0 h-[2px] rounded-t" style={{ background: '#1264a3' }} />
              )}
            </button>
          ))}
        </div>

        <div className="px-6 py-4 space-y-3">
          {/* Channel name/description for channel type */}
          {chatType === "channel" && (
            <div className="space-y-2">
              <div>
                <label className="block text-[11px] font-bold uppercase tracking-wider mb-1" style={{ color: isDarkMode ? '#ababad' : '#616061' }}>
                  Channel Name
                </label>
                <div className="flex items-center rounded-lg px-3 py-2" style={{ background: isDarkMode ? '#222529' : '#f8f8f8', border: isDarkMode ? '1px solid #383a3b' : '1px solid #e0e0e0' }}>
                  <FiHash className="mr-2 opacity-50" size={14} />
                  <input
                    type="text"
                    placeholder="e.g. marketing-team"
                    value={channelName}
                    onChange={(e) => setChannelName(e.target.value)}
                    className="bg-transparent w-full focus:outline-none text-[14px]"
                    style={{ color: isDarkMode ? '#fff' : '#1d1c1d' }}
                  />
                </div>
              </div>
              <div>
                <label className="block text-[11px] font-bold uppercase tracking-wider mb-1" style={{ color: isDarkMode ? '#ababad' : '#616061' }}>
                  Description (optional)
                </label>
                <input
                  type="text"
                  placeholder="What's this channel about?"
                  value={channelDesc}
                  onChange={(e) => setChannelDesc(e.target.value)}
                  className="w-full rounded-lg px-3 py-2 bg-transparent focus:outline-none text-[14px]"
                  style={{ background: isDarkMode ? '#222529' : '#f8f8f8', border: isDarkMode ? '1px solid #383a3b' : '1px solid #e0e0e0', color: isDarkMode ? '#fff' : '#1d1c1d' }}
                />
              </div>
            </div>
          )}

          {/* Search */}
          <div>
            <label className="block text-[11px] font-bold uppercase tracking-wider mb-1" style={{ color: isDarkMode ? '#ababad' : '#616061' }}>
              {chatType === "direct" ? "To:" : "Add Members"}
            </label>
            <div className="flex items-center rounded-lg px-3 py-2" style={{ background: isDarkMode ? '#222529' : '#f8f8f8', border: isDarkMode ? '1px solid #383a3b' : '1px solid #e0e0e0' }}>
              <FiSearch className="mr-2 opacity-40" size={14} />
              <input
                type="text"
                placeholder="Search people..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="bg-transparent w-full focus:outline-none text-[14px]"
                style={{ color: isDarkMode ? '#fff' : '#1d1c1d' }}
                autoFocus
              />
            </div>
          </div>

          {/* Selected chips for channel type */}
          {chatType === "channel" && selectedEmployees.length > 0 && (
            <div className="flex flex-wrap gap-1">
              {selectedEmployees.map(emp => (
                <span
                  key={emp._id}
                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[12px] font-medium cursor-pointer"
                  style={{ background: isDarkMode ? '#1264a3' : '#e8f0fe', color: isDarkMode ? '#fff' : '#1264a3' }}
                  onClick={() => handleSelectEmployee(emp)}
                >
                  {emp.fullName}
                  <FiX size={12} />
                </span>
              ))}
            </div>
          )}

          {/* Employee list */}
          <div className="max-h-[240px] overflow-y-auto -mx-2" style={{ scrollbarWidth: 'thin' }}>
            {filteredEmployees.length === 0 ? (
              <div className="text-center py-8 opacity-50 text-sm">No people found</div>
            ) : (
              filteredEmployees.map(emp => {
                const isSelected = !!selectedEmployees.find(e => e._id === emp._id);
                return (
                  <div
                    key={emp._id}
                    onClick={() => handleSelectEmployee(emp)}
                    className="flex items-center px-3 py-2 mx-1 rounded-lg cursor-pointer transition-all"
                    style={{
                      background: isSelected
                        ? (isDarkMode ? 'rgba(18,100,163,0.25)' : '#e8f5fe')
                        : 'transparent',
                    }}
                    onMouseEnter={(e) => { if (!isSelected) e.currentTarget.style.background = isDarkMode ? 'rgba(255,255,255,0.04)' : '#f5f5f5'; }}
                    onMouseLeave={(e) => { if (!isSelected) e.currentTarget.style.background = 'transparent'; }}
                  >
                    {/* Avatar */}
                    <div className="w-9 h-9 rounded-lg flex-shrink-0 flex items-center justify-center text-white font-bold text-sm overflow-hidden" style={{ background: '#6b7280' }}>
                      {emp.profilePicture ? (
                        <img src={`${API_BASE_URL}${emp.profilePicture}`} className="w-full h-full object-cover" alt=""  onError={(e) => { e.target.onerror = null; e.target.src = `https://ui-avatars.com/api/?name=${encodeURIComponent(emp.fullName || emp.name || "User")}&background=random&color=fff&rounded=true`; }} />
                      ) : (
                        <img src={`https://ui-avatars.com/api/?name=${encodeURIComponent(emp.fullName || emp.name || "User")}&background=random&color=fff&rounded=true`} className="w-full h-full object-cover" alt="" />
                      )}
                    </div>
                    <div className="ml-3 flex-1 min-w-0">
                      <div className="text-[14px] font-bold truncate" style={{ color: isDarkMode ? '#fff' : '#1d1c1d' }}>{emp.fullName}</div>
                      <div className="text-[12px] truncate" style={{ color: isDarkMode ? '#ababad' : '#616061' }}>{emp.designation || 'Employee'}</div>
                    </div>
                    {/* Selection indicator */}
                    {isSelected && (
                      <div className="w-5 h-5 rounded-full flex items-center justify-center flex-shrink-0" style={{ background: '#1264a3' }}>
                        <svg width="12" height="12" viewBox="0 0 12 12" fill="none"><path d="M2 6L5 9L10 3" stroke="white" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/></svg>
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>
        </div>

        {/* Footer */}
        <div className="px-6 py-4" style={{ borderTop: isDarkMode ? '1px solid #383a3b' : '1px solid #e8e8e8' }}>
          <button
            onClick={handleSubmit}
            disabled={loading || selectedEmployees.length === 0 || (chatType === "channel" && !channelName.trim())}
            className="w-full py-2.5 rounded-lg font-[800] text-[14px] transition-all"
            style={{
              background: (selectedEmployees.length > 0 && (chatType === "direct" || channelName.trim())) ? '#007a5a' : (isDarkMode ? '#383a3b' : '#ddd'),
              color: (selectedEmployees.length > 0 && (chatType === "direct" || channelName.trim())) ? '#fff' : (isDarkMode ? '#616061' : '#999'),
              cursor: (selectedEmployees.length > 0 && (chatType === "direct" || channelName.trim())) ? 'pointer' : 'not-allowed',
            }}
          >
            {loading ? 'Creating...' : chatType === "direct" ? 'Start Chat' : 'Create Channel'}
          </button>
        </div>
      </div>
    </div>
  );
};

export default CreateChatModal;
