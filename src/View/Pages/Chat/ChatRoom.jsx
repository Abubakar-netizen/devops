import React, { useState, useEffect, useRef } from "react";
import axios from "axios";
import { FiSend, FiUser } from "react-icons/fi";
import { API_BASE_URL } from "../../../config.js";
import { socket } from "../../../socket.js";

const ChatRoom = ({ room, user, isDarkMode }) => {
  const [messages, setMessages] = useState([]);
  const [newMessage, setNewMessage] = useState("");
  const [loading, setLoading] = useState(true);
  const messagesEndRef = useRef(null);

  const fetchMessages = async () => {
    setLoading(true);
    try {
      const res = await axios.get(`${API_BASE_URL}/chat/rooms/${room._id}/messages`);
      setMessages(res.data);
      // Mark as read asynchronously
      axios.put(`${API_BASE_URL}/chat/messages/read`, { roomId: room._id, userId: user._id });
    } catch (error) {
      console.error("Error fetching messages:", error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (room) {
      fetchMessages();
      socket.emit("chat_join_room", room._id);
    }

    return () => {
      if (room) {
        socket.emit("chat_leave_room", room._id);
      }
    };
  }, [room]);

  useEffect(() => {
    const handleReceiveMessage = (message) => {
      if (message.room === room._id) {
        setMessages((prev) => [...prev, message]);
        // Mark as read
        axios.put(`${API_BASE_URL}/chat/messages/read`, { roomId: room._id, userId: user._id });
      }
    };

    socket.on("chat_receive_message", handleReceiveMessage);

    return () => {
      socket.off("chat_receive_message", handleReceiveMessage);
    };
  }, [room, user]);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  const handleSendMessage = async (e) => {
    e.preventDefault();
    if (!newMessage.trim()) return;

    try {
      const res = await axios.post(`${API_BASE_URL}/chat/messages`, {
        roomId: room._id,
        senderId: user._id,
        content: newMessage,
      });
      
      const sentMsg = res.data;
      socket.emit("chat_send_message", { roomId: room._id, message: sentMsg });
      
      setNewMessage("");
    } catch (error) {
      console.error("Error sending message:", error);
    }
  };

  const getRoomName = () => {
    if (room.type === "direct") {
      const otherMember = room.members.find(m => m._id !== user._id);
      return otherMember ? otherMember.fullName : "Unknown User";
    }
    return `# ${room.name}`;
  };

  return (
    <div className="flex flex-col h-full">
      {/* Header */}
      <div className={`px-6 py-4 border-b flex items-center justify-between shadow-sm z-10 ${isDarkMode ? 'border-slate-800 bg-slate-900/90' : 'border-slate-200 bg-white/90'}`}>
        <div>
          <h2 className="font-bold text-lg">{getRoomName()}</h2>
          {room.description && (
            <p className={`text-xs mt-0.5 ${isDarkMode ? 'text-slate-400' : 'text-slate-500'}`}>
              {room.description}
            </p>
          )}
        </div>
        <div className="flex items-center space-x-2">
          {/* Member Avatars (simplified) */}
          <div className="flex -space-x-2">
            {room.members.slice(0, 3).map((m, i) => (
              <div key={i} className={`w-8 h-8 rounded-full border-2 flex items-center justify-center text-xs font-bold ${isDarkMode ? 'border-slate-900 bg-slate-700' : 'border-white bg-slate-200'}`}>
                {m.profilePicture ? (
                  <img src={`${API_BASE_URL}${m.profilePicture}`} className="w-full h-full rounded-full object-cover"  onError={(e) => { e.target.onerror = null; e.target.src = `https://ui-avatars.com/api/?name=${encodeURIComponent(m?.fullName || m?.name || "User")}&background=random&color=fff&rounded=true`; }} />
                ) : (
                  <img src={`https://ui-avatars.com/api/?name=${encodeURIComponent(m?.fullName || m?.name || "User")}&background=random&color=fff&rounded=true`} className="w-full h-full rounded-full object-cover" alt="" />
                )}
              </div>
            ))}
            {room.members.length > 3 && (
              <div className={`w-8 h-8 rounded-full border-2 flex items-center justify-center text-xs font-bold ${isDarkMode ? 'border-slate-900 bg-slate-800 text-slate-400' : 'border-white bg-slate-100 text-slate-500'}`}>
                +{room.members.length - 3}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Messages Area */}
      <div className={`flex-1 overflow-y-auto p-6 space-y-6 ${isDarkMode ? 'bg-slate-950' : 'bg-slate-50'}`}>
        {loading ? (
          <div className="flex justify-center items-center h-full opacity-50">Loading messages...</div>
        ) : (
          messages.map((msg, index) => {
            const isMe = msg.sender._id === user._id;
            const showAvatar = index === 0 || messages[index - 1].sender._id !== msg.sender._id;

            return (
              <div key={msg._id} className={`flex ${isMe ? 'justify-end' : 'justify-start'} ${!showAvatar ? 'mt-2' : ''}`}>
                {!isMe && showAvatar && (
                  <div className="mr-3 mt-1 w-8 h-8 rounded-full bg-indigo-100 flex-shrink-0 flex items-center justify-center text-indigo-800 font-bold text-xs overflow-hidden">
                    {msg.sender.profilePicture ? (
                       <img src={`${API_BASE_URL}${msg.sender.profilePicture}`} className="w-full h-full object-cover"  onError={(e) => { e.target.onerror = null; e.target.src = `https://ui-avatars.com/api/?name=${encodeURIComponent(msg.sender?.fullName || msg.sender?.name || "User")}&background=random&color=fff&rounded=true`; }} />
                    ) : (
                      <img src={`https://ui-avatars.com/api/?name=${encodeURIComponent(msg.sender?.fullName || msg.sender?.name || "User")}&background=random&color=fff&rounded=true`} className="w-full h-full object-cover" alt="" />
                    )}
                  </div>
                )}
                {!isMe && !showAvatar && <div className="w-8 mr-3"></div>}

                <div className={`max-w-[70%] ${isMe ? 'items-end' : 'items-start'} flex flex-col`}>
                  {showAvatar && !isMe && (
                    <span className={`text-xs font-semibold mb-1 ml-1 ${isDarkMode ? 'text-slate-400' : 'text-slate-500'}`}>
                      {msg.sender.fullName}
                    </span>
                  )}
                  <div 
                    className={`px-4 py-2 rounded-2xl shadow-sm ${
                      isMe 
                        ? 'bg-indigo-600 text-white rounded-br-sm' 
                        : isDarkMode 
                          ? 'bg-slate-800 text-slate-100 rounded-bl-sm' 
                          : 'bg-white text-slate-800 border border-slate-100 rounded-bl-sm'
                    }`}
                  >
                    <p className="whitespace-pre-wrap break-words text-sm">{msg.content}</p>
                  </div>
                  <span className={`text-[10px] mt-1 mx-1 ${isDarkMode ? 'text-slate-500' : 'text-slate-400'}`}>
                    {new Date(msg.createdAt).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}
                  </span>
                </div>
              </div>
            );
          })
        )}
        <div ref={messagesEndRef} />
      </div>

      {/* Input Area */}
      <div className={`p-4 ${isDarkMode ? 'bg-slate-900 border-t border-slate-800' : 'bg-white border-t border-slate-200'}`}>
        <form onSubmit={handleSendMessage} className="relative">
          <textarea
            value={newMessage}
            onChange={(e) => setNewMessage(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                handleSendMessage(e);
              }
            }}
            placeholder={`Message ${getRoomName()}`}
            className={`w-full rounded-xl pl-4 pr-12 py-3 resize-none focus:outline-none focus:ring-2 focus:ring-indigo-500 transition-all ${
              isDarkMode 
                ? 'bg-slate-800 text-white placeholder-slate-500 border-transparent' 
                : 'bg-slate-100 text-slate-900 placeholder-slate-400 border-transparent focus:bg-white'
            }`}
            rows="1"
            style={{ minHeight: '52px', maxHeight: '120px' }}
          />
          <button
            type="submit"
            disabled={!newMessage.trim()}
            className={`absolute right-2 bottom-2 p-2 rounded-lg transition-colors ${
              newMessage.trim() 
                ? 'bg-indigo-600 text-white hover:bg-indigo-700 shadow-md' 
                : 'bg-transparent text-slate-400'
            }`}
          >
            <FiSend size={18} className={newMessage.trim() ? "ml-0.5" : ""} />
          </button>
        </form>
      </div>
    </div>
  );
};

export default ChatRoom;
