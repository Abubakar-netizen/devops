import React, { useState, useEffect } from "react";
import { useTheme } from "../../context/ThemeContext";

const CountdownTimer = ({ targetDate }) => {
  const { isDarkMode } = useTheme();
  const [timeLeft, setTimeLeft] = useState("");
  const [isOverdue, setIsOverdue] = useState(false);

  useEffect(() => {
    const calculateTime = () => {
      if (!targetDate) return;
      const now = new Date();
      const target = new Date(targetDate);
      const diff = target - now;

      if (diff <= 0) {
        setIsOverdue(true);
        setTimeLeft("Overdue");
        return;
      }

      const days = Math.floor(diff / (1000 * 60 * 60 * 24));
      const hours = Math.floor(
        (diff % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60)
      );
      const minutes = Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60));
      const seconds = Math.floor((diff % (1000 * 60)) / 1000);

      if (days > 0) {
        setTimeLeft(`${days}d ${hours}h ${minutes}m`);
      } else {
        setTimeLeft(`${hours}h ${minutes}m ${seconds}s`);
      }
    };

    calculateTime();
    const timer = setInterval(calculateTime, 1000);
    return () => clearInterval(timer);
  }, [targetDate]);

  return (
    <span
      className={`text-[10px] font-bold px-2 py-0.5 rounded font-mono transition-colors duration-300 ${isOverdue
        ? isDarkMode ? "bg-rose-950/40 text-rose-400 animate-pulse border border-rose-900/40" : "bg-red-50 text-red-600 border border-red-100 animate-pulse"
        : isDarkMode ? "bg-blue-900/20 text-blue-400 border border-blue-900/30" : "bg-blue-50 text-blue-600 border border-blue-100"
        }`}
    >
      {timeLeft || "Calculating..."}
    </span>
  );
};

export default CountdownTimer;
