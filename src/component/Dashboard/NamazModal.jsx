import React, { useState, useEffect, useRef } from "react";
import { FaPray } from "react-icons/fa";

const NamazModal = ({ isOpen, duration, onComplete, onResumeEarly, isDarkMode }) => {
    const [timeLeft, setTimeLeft] = useState(duration);

    const onCompleteRef = useRef(onComplete);
    useEffect(() => {
        onCompleteRef.current = onComplete;
    }, [onComplete]);

    useEffect(() => {
        if (!isOpen) return;

        setTimeLeft(duration);
        const timer = setInterval(() => {
            setTimeLeft((prev) => {
                if (prev <= 1) {
                    clearInterval(timer);
                    if (onCompleteRef.current) onCompleteRef.current();
                    return 0;
                }
                return prev - 1;
            });
        }, 1000);

        return () => clearInterval(timer);
    }, [isOpen, duration]);

    if (!isOpen) return null;

    const formatTime = (seconds) => {
        const m = Math.floor(seconds / 60);
        const s = seconds % 60;
        return `${m}:${String(s).padStart(2, "0")}`;
    };

    return (
        <div className="fixed inset-0 z-[9999] flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-xl animate-in fade-in duration-500">
            <div className={`relative w-full max-w-md rounded-[32px] p-6 shadow-2xl border transform transition-all scale-100 ${isDarkMode ? "bg-slate-900 border-slate-800 shadow-blue-950/50" : "bg-white border-gray-100 shadow-blue-900/20"
                }`}>
                {/* Glow Effect */}
                <div className="absolute top-0 left-1/2 -translate-x-1/2 w-48 h-48 bg-emerald-500/20 rounded-full blur-[80px] -mt-24 pointer-events-none"></div>

                <div className="text-center relative">
                    <div className="w-16 h-16 bg-gradient-to-br from-emerald-500 to-teal-600 rounded-2xl flex items-center justify-center mx-auto mb-6 shadow-xl shadow-emerald-500/20 animate-bounce">
                        <FaPray className="text-white text-2xl" />
                    </div>

                    <h2 className={`text-2xl font-black mb-2 tracking-tight ${isDarkMode ? "text-white" : "text-slate-900"}`}>
                        Namaz Time
                    </h2>
                    <p className={`text-[9px] font-bold uppercase tracking-[0.2em] mb-8 ${isDarkMode ? "text-emerald-400" : "text-emerald-600"}`}>
                        Spiritual Break in Progress
                    </p>

                    <div className="relative mb-8">
                        <div className={`text-5xl font-mono font-black tracking-tighter ${isDarkMode ? "text-white" : "text-slate-900"}`}>
                            {formatTime(timeLeft)}
                        </div>
                        <div className={`text-[10px] font-black uppercase tracking-widest mt-2 ${isDarkMode ? "text-slate-500" : "text-gray-400"}`}>
                            Remaining Duration
                        </div>
                    </div>

                    <button
                        onClick={onResumeEarly}
                        className="w-full py-4 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-700 hover:to-teal-700 text-white font-black uppercase tracking-[0.3em] text-[10px] shadow-2xl shadow-emerald-500/30 transition-all transform hover:-translate-y-1 active:scale-95"
                    >
                        Resume Work Early
                    </button>

                    <p className={`mt-8 text-[10px] font-bold leading-relaxed max-w-[280px] mx-auto ${isDarkMode ? "text-slate-500" : "text-gray-400"}`}>
                        Your productive timer will continue to count during this break.
                        Tasks will automatically resume if you return before the timeout.
                    </p>
                </div>
            </div>
        </div>
    );
};

export default NamazModal;
