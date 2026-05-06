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

  const localVideoRef = useRef(null);
  const peersRef = useRef({}); // Ref to keep track of connections without triggering re-renders for every small change

  // Access guard
  const canAccess =
    user?.role === "admin" || (user?.permissions || []).includes("manage_meetings");

  // Fetch meeting if needed
  useEffect(() => {
    if (!meeting && id && canAccess) {
      axios
        .get(`${API_BASE_URL}/api/meetings/${id}`)
        .then((r) => setMeeting(r.data.meeting))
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
    };
  }, []);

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
            onClick={leaveMeeting}
            className="flex items-center gap-1.5 text-slate-400 hover:text-white transition-colors text-xs font-bold cursor-pointer"
          >
            <IoArrowBackOutline size={16} />
            Exit
          </button>
          <div className="w-px h-4 bg-slate-700" />
          <div className="flex items-center gap-2">
            <div className={`w-2 h-2 rounded-full ${joined ? "bg-emerald-400 animate-pulse" : "bg-amber-400"}`} />
            <h1 className="text-white font-bold text-sm truncate max-w-xs">{meeting.title}</h1>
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
                onClick={leaveMeeting}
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
