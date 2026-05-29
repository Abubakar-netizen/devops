import React, { useState, useEffect, useRef } from "react";
import { useNavigate, useLocation, useParams, Navigate } from "react-router-dom";
import axios from "axios";
import { useAuth } from "../../../context/AuthContext";
import { useTheme } from "../../../context/ThemeContext";
import { socket } from "../../../socket";
import { API_BASE_URL } from "../../../config";
import {
  IoArrowBackOutline,
  IoVideocamOutline,
  IoVideocamOffOutline,
  IoMicOutline,
  IoMicOffOutline,
  IoCallOutline,
  IoPeopleOutline,
  IoTimeOutline,
  IoCalendarOutline,
  IoPersonOutline,
  IoExpandOutline,
  IoChatbubbleEllipsesOutline,
  IoDesktopOutline,
  IoSparklesOutline,
  IoSendOutline,
} from "react-icons/io5";

const ICE_SERVERS = {
  iceServers: [
    { urls: "stun:stun.l.google.com:19302" },
    { urls: "stun:stun1.l.google.com:19302" },
  ],
};

const formatDate = (d) =>
  new Date(d).toLocaleString("en-US", {
    weekday: "short", month: "short", day: "numeric",
    hour: "numeric", minute: "2-digit", hour12: true,
  });

export default function MeetingRoom() {
  const { id } = useParams();
  const location = useLocation();
  const navigate = useNavigate();
  const { user } = useAuth();
  const { isDarkMode } = useTheme();

  const [meeting, setMeeting] = useState(location.state?.meeting || null);
  const [loading, setLoading] = useState(!location.state?.meeting);
  const [joined, setJoined] = useState(false);

  // Media State
  const [localStream, setLocalStream] = useState(null);
  const [remotePeers, setRemotePeers] = useState({}); // { socketId: { stream, userName, connection } }
  const [isMicOn, setIsMicOn] = useState(true);
  const [isVideoOn, setIsVideoOn] = useState(true);
  const [isScreenSharing, setIsScreenSharing] = useState(false);
  const [showChat, setShowChat] = useState(false);
  const [chatMessage, setChatMessage] = useState("");
  const [messages, setMessages] = useState(location.state?.meeting?.chatHistory || []);
  const [transcript, setTranscript] = useState("");
  const [isTranscribing, setIsTranscribing] = useState(false);
  const [aiSummary, setAiSummary] = useState("");
  const [isGeneratingSummary, setIsGeneratingSummary] = useState(false);

  const recognitionRef = useRef(null);
  const screenStreamRef = useRef(null);

  const localVideoRef = useRef(null);
  const peersRef = useRef({}); // Ref to keep track of connections without triggering re-renders for every small change

  // Access guard
  const canAccess = !!user;

  // Fetch meeting if needed
  useEffect(() => {
    if (!meeting && id && canAccess) {
      axios
        .get(`${API_BASE_URL}/meetings/${id}`)
        .then((r) => {
          const fetchedMeeting = r.data.meeting;
          
          // Verify user is attendee or organizer
          const isOrganizer = fetchedMeeting.organizer?._id === user._id || fetchedMeeting.organizer === user._id;
          const isAttendee = fetchedMeeting.attendees?.some(a => a._id === user._id || a === user._id);
          const isGlobalAdmin = user?.role === "admin" || user?.role === "superadmin" || (user?.permissions || []).includes("manage_meetings");

          if (!isOrganizer && !isAttendee && !isGlobalAdmin) {
            navigate("/meetings");
            return;
          }

          setMeeting(fetchedMeeting);
          if (fetchedMeeting.chatHistory) {
            setMessages(fetchedMeeting.chatHistory);
          }
          // If already started (e.g. refresh), join automatically
          if (fetchedMeeting.status === "ongoing") {
            handleJoin();
          }
        })
        .catch(() => navigate("/meetings"))
        .finally(() => setLoading(false));
    }
  }, [id, meeting, navigate, canAccess]);

  // Sync local stream with video element
  useEffect(() => {
    if (joined && localStream && localVideoRef.current) {
      if (localVideoRef.current.srcObject !== localStream) {
        localVideoRef.current.srcObject = localStream;
      }
    }
  }, [joined, localStream]);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      leaveMeeting();
      if (recognitionRef.current) {
        recognitionRef.current.stop();
      }
    };
  }, []);

  // Transcription Setup
  const startTranscription = () => {
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRecognition) {
      console.warn("Speech Recognition not supported in this browser.");
      return;
    }

    const recognition = new SpeechRecognition();
    recognition.continuous = true;
    recognition.interimResults = true;
    recognition.lang = "en-US"; // Fallback, but it usually catches mixed speech if the system is good

    recognition.onresult = (event) => {
      let finalTranscript = "";
      for (let i = event.resultIndex; i < event.results.length; ++i) {
        if (event.results[i].isFinal) {
          finalTranscript += event.results[i][0].transcript + " ";
        }
      }
      if (finalTranscript) {
        setTranscript((prev) => prev + finalTranscript);
        // Periodically save to server
        socket.emit("meeting_transcript", { roomId: meeting.roomId, text: finalTranscript });
      }
    };

    recognition.start();
    recognitionRef.current = recognition;
    setIsTranscribing(true);
  };

  const startLocalStream = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: true,
        audio: true,
      });
      setLocalStream(stream);
      if (localVideoRef.current) {
        localVideoRef.current.srcObject = stream;
      }
      return stream;
    } catch (err) {
      console.error("Error accessing media devices:", err);
      alert("Could not access camera/microphone. Ensure you are on HTTPS or have the PC App flags enabled.");
      return null;
    }
  };

  const createPeerConnection = (targetSocketId, userName, stream) => {
    const pc = new RTCPeerConnection(ICE_SERVERS);

    // Add local tracks to the connection
    stream.getTracks().forEach((track) => pc.addTrack(track, stream));

    pc.onicecandidate = (event) => {
      if (event.candidate) {
        socket.emit("webrtc_signal", {
          to: targetSocketId,
          signal: { type: "candidate", candidate: event.candidate },
        });
      }
    };

    pc.ontrack = (event) => {
      setRemotePeers((prev) => ({
        ...prev,
        [targetSocketId]: {
          ...prev[targetSocketId],
          stream: event.streams[0],
          userName: userName,
        },
      }));
    };

    return pc;
  };

  const handleJoin = async () => {
    const stream = await startLocalStream();
    if (!stream) return;

    setJoined(true);

    // 1. Join room and notify others
    socket.emit("meeting_join", {
      roomId: meeting.roomId,
      userId: user?._id,
      userName: user?.fullName,
    });

    // 2. Listen for existing participants and initiate connections
    socket.on("room_participants", async (participants) => {
      for (const p of participants) {
        const pc = createPeerConnection(p.socketId, p.userName, stream);
        peersRef.current[p.socketId] = pc;

        const offer = await pc.createOffer();
        await pc.setLocalDescription(offer);

        socket.emit("webrtc_signal", {
          to: p.socketId,
          signal: { type: "offer", sdp: offer },
        });

        setRemotePeers((prev) => ({
          ...prev,
          [p.socketId]: { userName: p.userName, connection: pc },
        }));
      }
    });

    // 3. Listen for new participants joining
    socket.on("participant_joined", (p) => {
      setRemotePeers((prev) => ({
        ...prev,
        [p.socketId]: { userName: p.userName },
      }));
    });

    // 4. Handle incoming signals
    socket.on("webrtc_signal", async (data) => {
      const { from, signal, userName } = data;

      if (signal.type === "offer") {
        const pc = createPeerConnection(from, userName, stream);
        peersRef.current[from] = pc;
        await pc.setRemoteDescription(new RTCSessionDescription(signal.sdp));
        const answer = await pc.createAnswer();
        await pc.setLocalDescription(answer);
        socket.emit("webrtc_signal", {
          to: from,
          signal: { type: "answer", sdp: answer },
        });
      } else if (signal.type === "answer") {
        const pc = peersRef.current[from];
        if (pc) {
          await pc.setRemoteDescription(new RTCSessionDescription(signal.sdp));
        }
      } else if (signal.type === "candidate") {
        const pc = peersRef.current[from];
        if (pc) {
          await pc.addIceCandidate(new RTCIceCandidate(signal.candidate));
        }
      }
    });

    // 5. Handle participants leaving
    socket.on("participant_left", (socketId) => {
      if (peersRef.current[socketId]) {
        peersRef.current[socketId].close();
        delete peersRef.current[socketId];
      }
      setRemotePeers((prev) => {
        const updated = { ...prev };
        delete updated[socketId];
        return updated;
      });
    });

    // 6. Handle Chat Messages
    socket.on("meeting_chat", (msg) => {
      setMessages((prev) => [...prev, msg]);
    });

    // 7. Handle Transcript sync
    socket.on("meeting_transcript_sync", (text) => {
      setTranscript((prev) => prev + text);
    });

    startTranscription();
    setTranscript(""); // Reset local transcript on join to avoid duplicates
  };

  const leaveMeeting = () => {
    if (localStream) {
      localStream.getTracks().forEach((track) => track.stop());
    }
    Object.values(peersRef.current).forEach((pc) => pc.close());
    peersRef.current = {};
    socket.emit("leave_meeting", meeting?.roomId);
    socket.off("room_participants");
    socket.off("participant_joined");
    socket.off("webrtc_signal");
    socket.off("participant_left");
  };

  const handleExit = () => {
    leaveMeeting();
    navigate("/meetings");
  };

  const toggleMic = () => {
    if (localStream) {
      localStream.getAudioTracks().forEach((t) => (t.enabled = !isMicOn));
      setIsMicOn(!isMicOn);
    }
  };

  const toggleVideo = () => {
    if (localStream) {
      localStream.getVideoTracks().forEach((t) => (t.enabled = !isVideoOn));
      setIsVideoOn(!isVideoOn);
    }
  };

  const toggleScreenShare = async () => {
    if (!isScreenSharing) {
      try {
        const screenStream = await navigator.mediaDevices.getDisplayMedia({ video: true });
        screenStreamRef.current = screenStream;
        
        const videoTrack = screenStream.getVideoTracks()[0];
        
        // Replace video track in all peer connections
        Object.values(peersRef.current).forEach(pc => {
          const sender = pc.getSenders().find(s => s.track.kind === "video");
          if (sender) sender.replaceTrack(videoTrack);
        });

        if (localVideoRef.current) {
          localVideoRef.current.srcObject = screenStream;
        }

        videoTrack.onended = () => {
          stopScreenShare();
        };

        setIsScreenSharing(true);
      } catch (err) {
        console.error("Error starting screen share:", err);
      }
    } else {
      stopScreenShare();
    }
  };

  const stopScreenShare = () => {
    if (screenStreamRef.current) {
      screenStreamRef.current.getTracks().forEach(track => track.stop());
    }
    
    const videoTrack = localStream.getVideoTracks()[0];
    Object.values(peersRef.current).forEach(pc => {
      const sender = pc.getSenders().find(s => s.track.kind === "video");
      if (sender) sender.replaceTrack(videoTrack);
    });

    if (localVideoRef.current) {
      localVideoRef.current.srcObject = localStream;
    }
    setIsScreenSharing(false);
  };

  const sendMessage = () => {
    if (chatMessage.trim()) {
      const msg = {
        senderId: user._id,
        userName: user.fullName,
        text: chatMessage,
        timestamp: new Date()
      };
      socket.emit("meeting_chat", { roomId: meeting.roomId, message: msg });
      axios.post(`${API_BASE_URL}/meetings/${meeting._id}/chat`, msg);
      setChatMessage("");
      // Add to local state immediately for better UX
      setMessages(prev => [...prev, msg]);
    }
  };

  const handleGenerateSummary = async () => {
    const wordCount = transcript.trim().split(/\s+/).filter(w => w.length > 0).length;
    if (wordCount < 10) {
      alert("Please speak at least 10 words before generating a summary!");
      return;
    }
    setIsGeneratingSummary(true);
    try {
      // First save the current transcript
      await axios.post(`${API_BASE_URL}/meetings/${meeting._id}/transcript`, { transcript });
      
      // Then call summarize
      const res = await axios.post(`${API_BASE_URL}/meetings/${meeting._id}/summarize`);
      setAiSummary(res.data.summary);
    } catch (err) {
      console.error("Summary error:", err);
      alert("Failed to generate summary. Is the transcript long enough?");
    } finally {
      setIsGeneratingSummary(false);
    }
  };

  if (!canAccess) return <Navigate to="/" replace />;

  if (loading) {
    return (
      <div className={`flex flex-col items-center justify-center h-full gap-4 ${isDarkMode ? "bg-slate-950" : "bg-slate-50"}`}>
        <div className="w-12 h-12 rounded-full border-4 border-indigo-500 border-t-transparent animate-spin" />
        <p className={`text-sm font-bold ${isDarkMode ? "text-slate-400" : "text-slate-500"}`}>Loading meeting room...</p>
      </div>
    );
  }

  if (!meeting) {
    return (
      <div className={`flex flex-col items-center justify-center h-full gap-4 ${isDarkMode ? "bg-slate-950" : "bg-slate-50"}`}>
        <p className={`text-sm font-bold ${isDarkMode ? "text-slate-400" : "text-slate-500"}`}>Meeting not found.</p>
        <button onClick={() => navigate("/meetings")} className="px-4 py-2 bg-indigo-600 text-white text-xs font-bold rounded-xl">Back to Meetings</button>
      </div>
    );
  }

  const participantCount = Object.keys(remotePeers).length + 1;

  return (
    <div className={`flex flex-col h-full overflow-hidden ${isDarkMode ? "bg-slate-950" : "bg-slate-900"}`}>
      {/* ── Top Bar ── */}
      <div className={`relative flex items-center justify-between px-4 py-3 border-b flex-shrink-0 z-30 ${isDarkMode ? "bg-slate-900/80 border-slate-800" : "bg-slate-800/80 border-slate-700"
        } backdrop-blur-md`}>
        <div className="flex items-center gap-3">
          <button
            onClick={handleExit}
            className="flex items-center gap-1.5 text-slate-400 hover:text-white transition-colors text-xs font-bold cursor-pointer"
          >
            <IoArrowBackOutline size={16} />
            Exit
          </button>
          <div className="w-px h-4 bg-slate-700" />
          <div className="flex items-center gap-2">
            <div className={`w-2 h-2 rounded-full ${joined ? "bg-emerald-400 animate-pulse" : "bg-amber-400"}`} />
            <h1 className="text-white font-bold text-sm truncate max-w-xs">{meeting.title}</h1>
            {isTranscribing && (
              <div className="flex items-center gap-1.5 ml-4 px-2 py-0.5 bg-indigo-500/20 border border-indigo-500/30 rounded-full">
                <div className="w-1.5 h-1.5 rounded-full bg-indigo-400 animate-ping" />
                <span className="text-[9px] font-bold text-indigo-300 uppercase tracking-tighter">AI Listening...</span>
              </div>
            )}
          </div>
        </div>

        <div className="flex items-center gap-4 text-xs text-slate-400">
          <div className="hidden md:flex items-center gap-1.5">
            <IoPeopleOutline size={13} />
            <span>{participantCount} In Call</span>
          </div>
        </div>
      </div>

      {/* ── Main Content Area ── */}
      <div className="relative flex-1 bg-black flex flex-col md:flex-row overflow-hidden">
        {joined ? (
          <>
            {/* Dynamic Video Grid */}
            <div className={`flex-1 p-4 grid gap-4 auto-rows-fr ${participantCount <= 1 ? "grid-cols-1" :
                participantCount <= 2 ? "grid-cols-1 md:grid-cols-2" :
                  participantCount <= 4 ? "grid-cols-2" : "grid-cols-2 md:grid-cols-3"
              }`}>
              {/* Local Participant */}
              <div className="relative rounded-2xl overflow-hidden bg-slate-900 group shadow-2xl">
                <video
                  ref={localVideoRef}
                  autoPlay
                  muted
                  playsInline
                  className={`w-full h-full object-cover ${!isVideoOn ? 'hidden' : ''}`}
                  style={{ transform: "scaleX(-1)" }}
                />
                {!isVideoOn && (
                  <div className="absolute inset-0 flex items-center justify-center bg-slate-800">
                    <div className="w-20 h-20 rounded-full bg-slate-700 flex items-center justify-center text-white text-3xl font-black">
                      {user?.fullName?.charAt(0) || "U"}
                    </div>
                  </div>
                )}
                {isTranscribing && transcript.length > 0 && (
                  <div className="absolute top-4 right-4 max-w-[200px] p-3 bg-black/60 backdrop-blur-md rounded-xl border border-white/10 shadow-xl overflow-hidden">
                    <p className="text-[8px] font-black text-indigo-400 uppercase tracking-widest mb-1">Live Transcript</p>
                    <p className="text-[10px] text-white/80 line-clamp-2 italic font-medium leading-tight">
                      "...{transcript.slice(-60)}"
                    </p>
                  </div>
                )}
                <div className="absolute bottom-4 left-4 px-3 py-1.5 bg-black/40 backdrop-blur-md rounded-lg text-white text-[10px] font-bold flex items-center gap-2">
                  <IoPersonOutline />
                  You (Me)
                  {isMicOn ? <IoMicOutline className="text-emerald-400" /> : <IoMicOffOutline className="text-rose-400" />}
                </div>
              </div>

              {/* Remote Participants */}
              {Object.entries(remotePeers).map(([socketId, peer]) => (
                <div key={socketId} className="relative rounded-2xl overflow-hidden bg-slate-900 shadow-2xl group">
                  {peer.stream ? (
                    <video
                      autoPlay
                      playsInline
                      className="w-full h-full object-cover"
                      ref={(el) => { if (el) el.srcObject = peer.stream; }}
                    />
                  ) : (
                    <div className="absolute inset-0 flex flex-col items-center justify-center bg-slate-800 gap-4">
                      <div className="w-20 h-20 rounded-full bg-indigo-600/20 border-2 border-indigo-500/30 flex items-center justify-center text-indigo-400 text-3xl font-black">
                        {peer.userName?.charAt(0) || "?"}
                      </div>
                      <p className="text-slate-400 text-xs font-bold animate-pulse">Connecting media...</p>
                    </div>
                  )}
                  <div className="absolute bottom-4 left-4 px-3 py-1.5 bg-black/40 backdrop-blur-md rounded-lg text-white text-[10px] font-bold">
                    {peer.userName || "Participant"}
                  </div>
                </div>
              ))}
            </div>

            {/* AI Summary Overlay */}
            {aiSummary && (
              <div className="absolute inset-0 z-50 bg-black/60 backdrop-blur-md flex items-center justify-center p-6">
                <div className={`w-full max-w-2xl max-h-[80vh] overflow-auto rounded-3xl p-8 border shadow-2xl ${isDarkMode ? "bg-slate-900 border-slate-700" : "bg-white border-slate-200"}`}>
                  <div className="flex items-center justify-between mb-6">
                    <h3 className={`text-xl font-black flex items-center gap-2 ${isDarkMode ? "text-white" : "text-slate-800"}`}>
                      <IoSparklesOutline className="text-indigo-400" />
                      AI Meeting Summary
                    </h3>
                    <button onClick={() => setAiSummary("")} className="text-slate-400 hover:text-white text-xs font-bold">Close</button>
                  </div>
                  <div className={`prose prose-sm max-w-none ${isDarkMode ? "prose-invert text-slate-300" : "text-slate-600"}`} dangerouslySetInnerHTML={{ __html: aiSummary.replace(/\n/g, '<br/>') }} />
                  <div className="mt-8 pt-6 border-t border-slate-800 flex justify-end gap-3">
                    <button 
                      onClick={() => {
                        const blob = new Blob([aiSummary.replace(/<br\/>/g, '\n')], { type: 'text/plain' });
                        const url = window.URL.createObjectURL(blob);
                        const a = document.createElement('a');
                        a.href = url;
                        a.download = `Summary_${meeting.title}.txt`;
                        a.click();
                      }}
                      className="px-6 py-2 bg-emerald-600 text-white rounded-xl text-xs font-bold"
                    >
                      Download .txt
                    </button>
                    <button onClick={() => setAiSummary("")} className="px-6 py-2 bg-indigo-600 text-white rounded-xl text-xs font-bold">Done</button>
                  </div>
                </div>
              </div>
            )}

            {/* Chat Sidebar */}
            {showChat && (
              <div className={`w-80 border-l flex flex-col z-40 ${isDarkMode ? "bg-slate-900 border-slate-800" : "bg-white border-slate-100"}`}>
                <div className="p-4 border-b flex items-center justify-between">
                  <h3 className="font-black text-xs uppercase tracking-widest text-slate-400">Meeting Chat</h3>
                  <div className="flex gap-2">
                    <button 
                      onClick={() => {
                        const content = messages.map(m => `[${new Date(m.timestamp).toLocaleTimeString()}] ${m.userName}: ${m.text}`).join('\n');
                        const blob = new Blob([content], { type: 'text/plain' });
                        const url = window.URL.createObjectURL(blob);
                        const a = document.createElement('a');
                        a.href = url;
                        a.download = `Chat_${meeting.title}.txt`;
                        a.click();
                      }}
                      className="text-indigo-400 hover:text-white text-[9px] font-bold uppercase tracking-tighter"
                    >
                      Download
                    </button>
                    <button onClick={() => setShowChat(false)} className="text-slate-400 hover:text-white text-xs font-bold">Close</button>
                  </div>
                </div>
                <div className="flex-1 overflow-y-auto p-4 space-y-4">
                  {messages.map((m, i) => (
                    <div key={i} className={`flex flex-col ${m.senderId === user._id ? "items-end" : "items-start"}`}>
                      <div className={`max-w-[80%] rounded-2xl px-3 py-2 text-xs ${m.senderId === user._id ? "bg-indigo-600 text-white rounded-tr-none" : "bg-slate-800 text-slate-200 rounded-tl-none"}`}>
                        <p className="font-bold text-[10px] opacity-70 mb-1">{m.userName}</p>
                        <p>{m.text}</p>
                      </div>
                    </div>
                  ))}
                  {messages.length === 0 && (
                    <div className="text-center py-10 opacity-30">
                      <IoChatbubbleEllipsesOutline size={40} className="mx-auto mb-2" />
                      <p className="text-[10px] font-bold">No messages yet</p>
                    </div>
                  )}
                </div>
                <div className="p-4 border-t">
                  <div className="flex items-center gap-2 bg-slate-800 rounded-xl px-3 py-1 border border-slate-700">
                    <input
                      value={chatMessage}
                      onChange={(e) => setChatMessage(e.target.value)}
                      onKeyPress={(e) => e.key === "Enter" && sendMessage()}
                      placeholder="Type a message..."
                      className="flex-1 bg-transparent border-none focus:ring-0 text-white text-xs h-10"
                    />
                    <button onClick={sendMessage} className="text-indigo-400 hover:text-white">
                      <IoSendOutline size={18} />
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* Control Bar */}
            <div className="absolute bottom-8 left-1/2 -translate-x-1/2 flex items-center gap-4 px-6 py-4 bg-slate-900/90 backdrop-blur-xl border border-slate-700/50 rounded-3xl shadow-2xl z-40 transform transition-all hover:scale-105">
              <button
                onClick={toggleMic}
                className={`w-12 h-12 rounded-2xl flex items-center justify-center transition-all ${isMicOn ? "bg-slate-800 text-slate-300 hover:bg-slate-700" : "bg-rose-500 text-white shadow-lg shadow-rose-500/30"
                  }`}
              >
                {isMicOn ? <IoMicOutline size={20} /> : <IoMicOffOutline size={20} />}
              </button>

              <button
                onClick={toggleVideo}
                className={`w-12 h-12 rounded-2xl flex items-center justify-center transition-all ${isVideoOn ? "bg-slate-800 text-slate-300 hover:bg-slate-700" : "bg-rose-500 text-white shadow-lg shadow-rose-500/30"
                  }`}
              >
                {isVideoOn ? <IoVideocamOutline size={20} /> : <IoVideocamOffOutline size={20} />}
              </button>

              <button
                className="w-12 h-12 rounded-2xl bg-slate-800 text-slate-300 hover:bg-indigo-600 hover:text-white transition-all flex items-center justify-center"
              >
                <IoExpandOutline size={20} />
              </button>

              <div className="w-px h-8 bg-slate-700 mx-2" />

              <button
                onClick={toggleScreenShare}
                className={`w-12 h-12 rounded-2xl flex items-center justify-center transition-all ${isScreenSharing ? "bg-emerald-500 text-white shadow-lg shadow-emerald-500/30" : "bg-slate-800 text-slate-300 hover:bg-slate-700"
                  }`}
              >
                <IoDesktopOutline size={20} />
              </button>

              <button
                onClick={() => setShowChat(!showChat)}
                className={`w-12 h-12 rounded-2xl flex items-center justify-center transition-all ${showChat ? "bg-indigo-500 text-white" : "bg-slate-800 text-slate-300 hover:bg-slate-700"
                  }`}
              >
                <IoChatbubbleEllipsesOutline size={20} />
              </button>

              <button
                onClick={handleGenerateSummary}
                disabled={isGeneratingSummary}
                className={`w-12 h-12 rounded-2xl flex items-center justify-center transition-all ${isGeneratingSummary ? "bg-amber-500 animate-spin text-white" : "bg-slate-800 text-amber-400 hover:bg-amber-500 hover:text-white"
                  }`}
                title="Generate AI Summary"
              >
                <IoSparklesOutline size={20} />
              </button>

              <div className="w-px h-8 bg-slate-700 mx-2" />

              <button
                onClick={handleExit}
                className="px-6 h-12 bg-rose-600 hover:bg-rose-500 text-white text-[11px] font-black rounded-2xl transition-all shadow-xl shadow-rose-600/20 flex items-center gap-2 active:scale-95"
              >
                <IoCallOutline size={18} />
                End Call
              </button>
            </div>
          </>
        ) : (
          /* ── Lobby / Pre-join Screen ── */
          <div className="absolute inset-0 flex items-center justify-center z-20">
            <div className={`rounded-[2.5rem] shadow-2xl p-10 text-center max-w-md w-full mx-4 border ${isDarkMode ? "bg-slate-900 border-slate-800" : "bg-white border-slate-100"
              }`}>
              <div className="w-20 h-20 rounded-3xl bg-gradient-to-br from-indigo-600 to-violet-600 flex items-center justify-center mx-auto mb-6 shadow-2xl shadow-indigo-500/40">
                <IoVideocamOutline size={36} className="text-white" />
              </div>

              <h2 className={`font-black text-2xl mb-2 ${isDarkMode ? "text-white" : "text-slate-800"}`}>
                Ready to Join?
              </h2>
              <p className={`text-sm mb-6 ${isDarkMode ? "text-slate-400" : "text-slate-500"}`}>
                Meeting: <span className="font-bold text-indigo-400">{meeting.title}</span>
              </p>

              <div className="flex flex-col gap-4 mb-8">
                <div className={`flex items-center gap-3 p-4 rounded-2xl border ${isDarkMode ? "bg-slate-800/50 border-slate-700" : "bg-slate-50 border-slate-200 text-slate-700"}`}>
                  <div className="w-10 h-10 rounded-xl bg-indigo-500/10 flex items-center justify-center text-indigo-500">
                    <IoPersonOutline size={20} />
                  </div>
                  <div className="text-left">
                    <p className="text-[10px] font-bold uppercase tracking-wider opacity-50">Joining as</p>
                    <p className="font-black text-sm">{user?.fullName}</p>
                  </div>
                </div>
              </div>

              <button
                onClick={handleJoin}
                className="w-full py-4 bg-indigo-600 hover:bg-indigo-500 text-white text-sm font-black rounded-2xl transition-all shadow-2xl shadow-indigo-600/30 active:scale-[0.98] transform flex items-center justify-center gap-3 group"
              >
                Join Meeting Room
                <IoVideocamOutline size={20} className="transition-transform group-hover:scale-110" />
              </button>

              <div className="mt-6 flex items-center justify-center gap-4 text-[10px] font-bold text-slate-500 uppercase tracking-widest">
                <div className="flex items-center gap-1.5">
                  <div className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                  P2P Secured
                </div>
                <div className="w-1 h-1 rounded-full bg-slate-700" />
                <div className="flex items-center gap-1.5">
                  <div className="w-1.5 h-1.5 rounded-full bg-indigo-500" />
                  Custom Build
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
