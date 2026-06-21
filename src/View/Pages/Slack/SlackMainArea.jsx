import React, { useState, useEffect, useRef } from "react";
import axios from "axios";
import { FiHash, FiLock, FiSend, FiPaperclip, FiSmile, FiPlus, FiChevronDown } from "react-icons/fi";
import { API_BASE_URL } from "../../../config.js";
import { socket } from "../../../socket.js";

const SlackMainArea = ({ activeRoom, isDarkMode, user }) => {
  const [messages, setMessages] = useState([]);
  const [newMessage, setNewMessage] = useState("");
  const [loading, setLoading] = useState(true);
  const messagesEndRef = useRef(null);

  const fetchMessages = async () => {
    setLoading(true);
    try {
      const res = await axios.get(`${API_BASE_URL}/chat/rooms/${activeRoom._id}/messages`);
      setMessages(res.data || []);
      axios.put(`${API_BASE_URL}/chat/messages/read`, { roomId: activeRoom._id, userId: user._id }).catch(() => {});
    } catch (error) {
      console.error("Error fetching messages:", error);
      setMessages([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (activeRoom) {
      fetchMessages();
      socket.emit("chat_join_room", activeRoom._id);
    }
    return () => {
      if (activeRoom) {
        socket.emit("chat_leave_room", activeRoom._id);
      }
    };
  }, [activeRoom]);

  useEffect(() => {
    // Request notification permission if not granted
    if ("Notification" in window && Notification.permission !== "granted" && Notification.permission !== "denied") {
      Notification.requestPermission();
    }
  }, []);

  useEffect(() => {
    const handleReceiveMessage = (message) => {
      if (activeRoom && message.room === activeRoom._id) {
        setMessages((prev) => {
          // Prevent duplicates if optimistic update already handled it
          if (prev.some(m => m._id === message._id)) return prev;

          // Native Web Notification if app is hidden
          if (document.hidden && message.sender?._id !== user._id && "Notification" in window && Notification.permission === "granted") {
            try {
              new Notification(`New message from ${message.sender?.fullName || 'Someone'}`, {
                body: message.content,
                icon: message.sender?.profilePicture ? `${API_BASE_URL}${message.sender.profilePicture}` : undefined
              });
            } catch (e) {
              console.error("Failed to show notification", e);
            }
          }

          return [...prev, message];
        });
        axios.put(`${API_BASE_URL}/chat/messages/read`, { roomId: activeRoom._id, userId: user._id }).catch(() => {});
      }
    };
    socket.on("chat_receive_message", handleReceiveMessage);
    return () => socket.off("chat_receive_message", handleReceiveMessage);
  }, [activeRoom, user]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  const handleSendMessage = async (e) => {
    e.preventDefault();
    if (!newMessage.trim() || !activeRoom) return;

    // Optimistic UI Update
    const tempId = `temp-${Date.now()}`;
    const optimisticMsg = {
      _id: tempId,
      room: activeRoom._id,
      sender: {
        _id: user._id,
        fullName: user.fullName || "Me",
        profilePicture: user.profilePicture,
      },
      content: newMessage,
      createdAt: new Date().toISOString(),
      readBy: [user._id],
      isOptimistic: true, // Custom flag to show it's sending
    };

    setMessages((prev) => [...prev, optimisticMsg]);
    const messageContent = newMessage;
    setNewMessage("");

    try {
      const res = await axios.post(`${API_BASE_URL}/chat/messages`, {
        roomId: activeRoom._id,
        senderId: user._id,
        content: messageContent,
      });
      const sentMsg = res.data;

      // Replace optimistic message with actual DB message
      setMessages((prev) => prev.map((msg) => (msg._id === tempId ? sentMsg : msg)));
    } catch (error) {
      console.error("Error sending message:", error);
      // Remove optimistic message on failure
      setMessages((prev) => prev.filter((msg) => msg._id !== tempId));
    }
  };

  const getRoomName = () => {
    if (activeRoom?.type === "direct") {
      const other = activeRoom?.members?.find(m => m?._id !== user?._id);
      return other?.fullName || "Unknown User";
    }
    return activeRoom?.name || "Unnamed";
  };

  const getRoomIcon = () => {
    if (activeRoom?.type === "department") return <FiLock size={18} style={{ color: textSecondary }} />;
    if (activeRoom?.type === "group") return <FiHash size={18} style={{ color: textSecondary }} />;
    return null;
  };

  const headerBorder = isDarkMode ? '#334155' : '#e2e8f0';
  const bgColor = isDarkMode ? '#020617' : '#f8fafc';
  const textPrimary = isDarkMode ? '#f1f5f9' : '#1e293b';
  const textSecondary = isDarkMode ? '#94a3b8' : '#64748b';
  const inputBg = isDarkMode ? '#1e293b' : '#ffffff';
  const inputBorder = isDarkMode ? '#475569' : '#cbd5e1';

  return (
    <div className="flex flex-col h-full" style={{ background: bgColor }}>
      {/* Header */}
      <div className="px-5 py-2.5 flex items-center justify-between flex-shrink-0" style={{ borderBottom: `1px solid ${headerBorder}` }}>
        <div className="flex items-center gap-2">
          {getRoomIcon()}
          <h2 className="text-[17px] font-[900]" style={{ color: textPrimary }}>{getRoomName()}</h2>
          <FiChevronDown size={14} style={{ color: textSecondary }} />
        </div>
        <div className="flex items-center gap-1">
          {/* Member avatars */}
          <div className="flex -space-x-1.5 mr-2">
            {(activeRoom?.members || []).slice(0, 4).map((m, i) => (
              <div
                key={i}
                className="w-7 h-7 rounded-lg flex items-center justify-center text-[10px] font-bold overflow-hidden"
                style={{
                  border: `2px solid ${bgColor}`,
                  background: '#6b7280',
                  color: '#fff',
                }}
              >
                {m?.profilePicture ? (
                  <img src={`${API_BASE_URL}${m.profilePicture}`} className="w-full h-full object-cover" alt=""  onError={(e) => { e.target.onerror = null; e.target.src = `https://ui-avatars.com/api/?name=${encodeURIComponent(m?.fullName || m?.name || "User")}&background=random&color=fff&rounded=true`; }} />
                ) : (
                  <img src={`https://ui-avatars.com/api/?name=${encodeURIComponent(m?.fullName || m?.name || "User")}&background=random&color=fff&rounded=true`} className="w-full h-full object-cover" alt="" />
                )}
              </div>
            ))}
            {(activeRoom?.members?.length || 0) > 4 && (
              <div
                className="w-7 h-7 rounded-lg flex items-center justify-center text-[10px] font-bold"
                style={{ border: `2px solid ${bgColor}`, background: isDarkMode ? '#334155' : '#e2e8f0', color: textSecondary }}
              >
                +{(activeRoom?.members?.length || 0) - 4}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Messages Area */}
      <div className="flex-1 overflow-y-auto px-5" style={{ scrollbarWidth: 'thin' }}>
        {loading ? (
          <div className="flex items-center justify-center h-full">
            <div className="text-center" style={{ color: textSecondary }}>
              <div className="animate-pulse mb-2">Loading messages...</div>
            </div>
          </div>
        ) : messages.length === 0 ? (
          <div className="flex flex-col justify-end h-full pb-6">
            <div className="mb-6">
               <div className="w-12 h-12 rounded-xl flex items-center justify-center mb-4" style={{ background: isDarkMode ? '#1e293b' : '#e2e8f0' }}>
                {activeRoom?.type === "direct" ? (
                  <div className="w-8 h-8 rounded-lg flex items-center justify-center font-bold text-white text-sm" style={{ background: '#64748b' }}>
                    {getRoomName().charAt(0).toUpperCase()}
                  </div>
                ) : (
                  <FiHash size={24} style={{ color: '#2563eb' }} />
                )}
              </div>
              <h3 className="text-[22px] font-[900] mb-1" style={{ color: textPrimary }}>
                {activeRoom?.type !== 'direct' ? '# ' : ''}{getRoomName()}
              </h3>
              <p className="text-[15px]" style={{ color: textSecondary }}>
                {activeRoom?.description || `This is the very beginning of ${activeRoom?.type !== 'direct' ? 'the #' : 'your conversation with '}${getRoomName()}.`}
              </p>
            </div>
          </div>
        ) : (
          <div className="flex flex-col justify-end min-h-full py-4">
            <div className="space-y-0">
              {(messages || []).map((msg, index) => {
                const prevMsg = messages[index - 1];
                const isSameSender = prevMsg && prevMsg.sender?._id === msg.sender?._id;
                const timeDiff = prevMsg ? (new Date(msg.createdAt || Date.now()).getTime() - new Date(prevMsg.createdAt || Date.now()).getTime()) : 0;
                const showHeader = index === 0 || !isSameSender || timeDiff > 5 * 60000;

                return (
                  <div
                    key={msg._id || index}
                    className="flex px-1 py-0.5 -mx-1 rounded transition-colors group"
                    style={{ marginTop: showHeader && index > 0 ? '16px' : '1px' }}
         onMouseEnter={e => e.currentTarget.style.background = isDarkMode ? 'rgba(59,130,246,0.08)' : 'rgba(0,0,0,0.04)'}
         onMouseLeave={e => e.currentTarget.style.background = 'transparent'}
                  >
                    {/* Avatar column */}
                    <div className="w-10 flex-shrink-0 flex justify-center">
                      {showHeader ? (
                         <div className="w-9 h-9 rounded-lg flex items-center justify-center text-white font-bold text-sm overflow-hidden mt-0.5" style={{ background: '#64748b' }}>
                          {msg.sender?.profilePicture ? (
                            <img src={`${API_BASE_URL}${msg.sender.profilePicture}`} className="w-full h-full object-cover" alt=""  onError={(e) => { e.target.onerror = null; e.target.src = `https://ui-avatars.com/api/?name=${encodeURIComponent(msg.sender?.fullName || msg.sender?.name || "User")}&background=random&color=fff&rounded=true`; }} />
                          ) : (
                            <img src={`https://ui-avatars.com/api/?name=${encodeURIComponent(msg.sender?.fullName || msg.sender?.name || "User")}&background=random&color=fff&rounded=true`} className="w-full h-full object-cover" alt="" />
                          )}
                        </div>
                      ) : (
                        <div className="opacity-0 group-hover:opacity-100 text-[10px] mt-1 select-none" style={{ color: textSecondary }}>
                          {new Date(msg.createdAt || Date.now()).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}
                        </div>
                      )}
                    </div>

                    {/* Message content */}
                    <div className="flex flex-col ml-2 flex-1 min-w-0">
                      {showHeader && (
                        <div className="flex items-baseline gap-2 mb-0.5">
                          <span className="text-[15px] font-[800]" style={{ color: textPrimary }}>
                            {msg.sender?.fullName || 'Unknown'}
                          </span>
                          <span className="text-[11px]" style={{ color: textSecondary }}>
                            {new Date(msg.createdAt || Date.now()).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}
                          </span>
                        </div>
                      )}
                      <div className="text-[15px] leading-[1.46] break-words whitespace-pre-wrap" style={{ color: textPrimary }}>
                        {msg.content}
                      </div>
                    </div>
                  </div>
                );
              })}
              <div ref={messagesEndRef} />
            </div>
          </div>
        )}
      </div>

      {/* Input Area */}
      <div className="px-5 pb-4 pt-1 flex-shrink-0">
        <form
          onSubmit={handleSendMessage}
          className="rounded-lg overflow-hidden"
          style={{ border: `1px solid ${inputBorder}`, background: inputBg }}
        >
          <textarea
            value={newMessage}
            onChange={(e) => setNewMessage(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                handleSendMessage(e);
              }
            }}
            placeholder={`Message ${activeRoom?.type !== 'direct' ? '#' : ''}${getRoomName()}`}
            className="w-full px-4 py-3 resize-none focus:outline-none text-[15px]"
            style={{
               background: 'transparent',
               color: textPrimary,
               caretColor: '#2563eb',
            }}
            rows="1"
          />
          {/* Toolbar */}
          <div className="px-3 py-1.5 flex items-center justify-between">
            <div className="flex items-center gap-0.5">
              <button type="button" className="p-1.5 rounded transition-colors" style={{ color: textSecondary }}
                onMouseEnter={e => e.currentTarget.style.background = isDarkMode ? 'rgba(255,255,255,0.06)' : '#f0f0f0'}
                onMouseLeave={e => e.currentTarget.style.background = 'transparent'}
              ><FiPlus size={18} /></button>
              <button type="button" className="p-1.5 rounded transition-colors" style={{ color: textSecondary }}
                onMouseEnter={e => e.currentTarget.style.background = isDarkMode ? 'rgba(255,255,255,0.06)' : '#f0f0f0'}
                onMouseLeave={e => e.currentTarget.style.background = 'transparent'}
              ><FiSmile size={18} /></button>
              <button type="button" className="p-1.5 rounded transition-colors" style={{ color: textSecondary }}
                onMouseEnter={e => e.currentTarget.style.background = isDarkMode ? 'rgba(255,255,255,0.06)' : '#f0f0f0'}
                onMouseLeave={e => e.currentTarget.style.background = 'transparent'}
              ><FiPaperclip size={18} /></button>
            </div>
            <button
              type="submit"
              disabled={!newMessage.trim()}
              className="p-1.5 rounded-lg transition-all"
              style={{
                background: newMessage.trim() ? '#007a5a' : 'transparent',
                color: newMessage.trim() ? '#fff' : textSecondary,
                cursor: newMessage.trim() ? 'pointer' : 'default',
                opacity: newMessage.trim() ? 1 : 0.5,
              }}
            >
              <FiSend size={16} />
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default SlackMainArea;
