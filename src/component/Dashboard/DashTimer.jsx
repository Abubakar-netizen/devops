import React, { useEffect, useState, useRef } from "react";
import axios from "axios";
import { API_BASE_URL } from "../../config";
import useIdleTimer from "../../hooks/useIdleTimer";
import { socket } from "../../socket";
import { useTheme } from "../../context/ThemeContext";

const DashTimer = ({ employeeId, onStatsUpdate, onStatusChange, isNamaz }) => {
  const { isDarkMode } = useTheme();
  // State Initialization (Moved up to fix ReferenceError)
  const [seconds, setSeconds] = useState(0); // Main display (Work + Break)
  const [breakCountdown, setBreakCountdown] = useState(3600); // Break display (goes down) - will be updated from settings
  const [isRunning, setIsRunning] = useState(false);
  const [isBreak, setIsBreak] = useState(false);
  const [isStopped, setIsStopped] = useState(false);
  const [isCheckedOut, setIsCheckedOut] = useState(false);
  const [isIdleStatus, setIsIdleStatus] = useState(false); // Server idle status
  const [showCheckoutModal, setShowCheckoutModal] = useState(false);
  const [startTime, setStartTime] = useState(null);
  const [baseDailySeconds, setBaseDailySeconds] = useState(0); // Total display base
  const [baseBreakSeconds, setBaseBreakSeconds] = useState(0); // Break base
  const [baseBreakCountdown, setBaseBreakCountdown] = useState(3600); // Snapshot for stable countdown
  const [breakAllowance, setBreakAllowance] = useState(3600); // Dynamic break limit from settings
  const [cumulativeBreakSeconds, setCumulativeBreakSeconds] = useState(0);
  const [idleCountdown, setIdleCountdown] = useState(0); // Idle time elapsed
  const [baseIdleSeconds, setBaseIdleSeconds] = useState(0); // Base idle time
  const [showIdleReasonModal, setShowIdleReasonModal] = useState(false);
  const [idleReason, setIdleReason] = useState("");
  const [productiveDuration, setProductiveDuration] = useState(0);
  const [isTaskRunning, setIsTaskRunning] = useState(false);
  const [idleDuration, setIdleDuration] = useState(0); // Total requested idle (stored)
  const [approvedIdleDuration, setApprovedIdleDuration] = useState(0); // Justified/Cleared idle
  const [runningIdleDuration, setRunningIdleDuration] = useState(0); // Current active idle
  const [totalInCompanySeconds, setTotalInCompanySeconds] = useState(0);
  const [baseProductiveDuration, setBaseProductiveDuration] = useState(0);
  const [syncTime, setSyncTime] = useState(Date.now());
  const [firstCheckIn, setFirstCheckIn] = useState(null);
  // Local idle accumulation (does NOT switch to idle status – timer keeps running)
  const [localIdleSeconds, setLocalIdleSeconds] = useState(0);
  const [doseOffDuration, setDoseOffDuration] = useState(0);
  const [baseDoseOffDuration, setBaseDoseOffDuration] = useState(0);
  const [awaitingAssignmentDuration, setAwaitingAssignmentDuration] =
    useState(0);
  const [baseAwaitingAssignmentDuration, setBaseAwaitingAssignmentDuration] =
    useState(0);
  const [isAwaitingAssignment, setIsAwaitingAssignment] = useState(false);
  const [isDoseOffOverridden, setIsDoseOffOverridden] = useState(false);
  const [isInitialLoading, setIsInitialLoading] = useState(true);
  const [showWaitingModal, setShowWaitingModal] = useState(false);
  const [idleStartTime, setIdleStartTime] = useState(null);
  const localIdleSecondsRef = useRef(0);
  const [isIdleLoading, setIsIdleLoading] = useState(false);
  const [isResuming, setIsResuming] = useState(false);
  const [showIdlePrompt, setShowIdlePrompt] = useState(false); // Warning modal
  const lastActionTimeRef = useRef(0); // Guard to prevent stale auto-idle triggers
  const lastSystemIdleRef = useRef(0); // Track system idle changes
  const statusRef = useRef(null); // Track status transitions to prevent modal pops on refresh
  const [idleThreshold, setIdleThreshold] = useState(600); // Default 10m
  const lastManualResumeTimeRef = useRef(0); // Cooldown to prevent instant re-trigger
  // Dynamic Idle Threshold (from server)
  const warningTime = 30000; // 30 seconds before idle
  const { isIdle, isPrompted } = useIdleTimer(
    Math.max(60000, idleThreshold * 1000),
    Math.max(30000, idleThreshold * 1000 - warningTime),
  );

  // Electron System Idle Tracking
  const [systemIdleSeconds, setSystemIdleSeconds] = useState(0);
  const [isElectron, setIsElectron] = useState(false);

  useEffect(() => {
    if (window.electron) {
      setIsElectron(true);
      window.electron.onSystemIdleTime((inputSeconds) => {
        // If current idle time is less than previous, user is active system-wide
        if (inputSeconds < lastSystemIdleRef.current) {
          lastActionTimeRef.current = Date.now();
        }
        lastSystemIdleRef.current = inputSeconds;
        setSystemIdleSeconds(inputSeconds);
      });
    }

    // Activity Tracking for the 10s guard (Ensures the auto-idle doesn't pop up while active)
    const handleActivity = () => {
      lastActionTimeRef.current = Date.now();
    };
    const events = [
      "mousedown",
      "keydown",
      "mousemove",
      "wheel",
      "touchstart",
      "click",
      "scroll",
      "input",
    ];
    events.forEach((e) => window.addEventListener(e, handleActivity));
    lastActionTimeRef.current = Date.now(); // Initialize

    return () => {
      events.forEach((e) => window.removeEventListener(e, handleActivity));
    };
  }, []);

  // Auto-switch based on logic (Now safe to use state)
  useEffect(() => {
    if (isInitialLoading) return;
    if (
      isRunning &&
      !isIdleStatus &&
      !isBreak &&
      !isStopped &&
      !isCheckedOut &&
      !isNamaz
    ) {
      // PREVENT INSTANT RE-TRIGGER:
      // If we just manually resumed, wait for real system activity (inputSeconds < threshold)
      // or at least 60 seconds of grace period.
      const now = Date.now();
      const timeSinceResume = now - lastManualResumeTimeRef.current;
      const isCooldownActive = timeSinceResume < 60000;

      if (!isElectron) {
        // Web Logic
        if (isPrompted && !isIdle && !showIdlePrompt && !isCooldownActive) {
          console.log("[DashTimer] Showing Idle Prompt (Warning Phase)");
          setShowIdlePrompt(true);
        } else if (isIdle && !idleStartTime && !isCooldownActive) {
          console.log(
            `[DashTimer] Web Auto-Idle Triggered. Threshold: ${idleThreshold}s`,
          );
          const backdateSeconds = idleThreshold;
          setIdleStartTime(Date.now() - backdateSeconds * 1000);
          startIdle(backdateSeconds);
          setShowIdlePrompt(false);
        } else if (!isPrompted && !isIdle && showIdlePrompt) {
          setShowIdlePrompt(false);
        }
      } else {
        // Electron Logic
        const electronWarningThreshold = Math.max(0, idleThreshold - 60);

        // If system is clearly active (idle time < 30s), clear cooldown
        if (systemIdleSeconds < 30) {
          lastManualResumeTimeRef.current = 0;
        }

        if (
          systemIdleSeconds >= electronWarningThreshold &&
          systemIdleSeconds < idleThreshold &&
          !showIdlePrompt &&
          !isCooldownActive
        ) {
          setShowIdlePrompt(true);
        } else if (
          systemIdleSeconds >= idleThreshold &&
          !idleStartTime &&
          !isCooldownActive
        ) {
          console.log(
            `[DashTimer] Electron Auto-Idle Triggered. Threshold: ${idleThreshold}s`,
          );
          const backdateSeconds = Math.floor(systemIdleSeconds);
          setIdleStartTime(Date.now() - backdateSeconds * 1000);
          startIdle(backdateSeconds);
          setShowIdlePrompt(false);
        } else if (
          systemIdleSeconds < electronWarningThreshold &&
          showIdlePrompt
        ) {
          setShowIdlePrompt(false);
        }
      }
    } else if (showIdlePrompt) {
      setShowIdlePrompt(false);
    }

    // 2. Auto-pop reason modal IMMEDIATELY when Idle status is triggered
    if (isIdleStatus && !showIdleReasonModal && !showWaitingModal) {
      if (isAwaitingAssignment) {
        setShowWaitingModal(true);
      } else {
        // Always show the modal when idle — covers both fresh-idle and refresh-while-idle
        setShowIdleReasonModal(true);
      }
    }

    // ENSURE MODALS STAY OPEN: If we are idle, one of these MUST be open
    if (isIdleStatus) {
      if (isAwaitingAssignment && !showWaitingModal) setShowWaitingModal(true);
      if (!isAwaitingAssignment && !showIdleReasonModal)
        setShowIdleReasonModal(true);
    }

    // Update status ref for next cycle
    if (isIdleStatus) statusRef.current = "idle";
    else if (isBreak) statusRef.current = "break";
    else if (isRunning) statusRef.current = "working";
    else if (isStopped) statusRef.current = "stopped";
    else if (isCheckedOut) statusRef.current = "checked-out";
    else if (isNamaz) statusRef.current = "namaz";
    else if (
      !isRunning &&
      !isBreak &&
      !isStopped &&
      !isCheckedOut &&
      !isIdleStatus &&
      !isNamaz
    )
      statusRef.current = "none";

    // 3. Fallback for manual backdated idle (Dose-Off banner)
    // Keep setIdleStartTime logic only for cases where auto-switch failed or not active
    // (Handled above now)

    // 2. Auto-Stop: If on Break AND Break Countdown hits 0 -> Stop Timer
    if (isBreak && breakCountdown <= 0) {
      console.log("Break limit exhausted. Auto-stopping timer.");
      pauseTimer();
    }

    // 3. Auto Check-In Logic
    if (
      !isRunning &&
      !isBreak &&
      !isStopped &&
      !isCheckedOut &&
      !isIdleStatus &&
      !isNamaz
    ) {
      if (isElectron && systemIdleSeconds < 30) {
        console.log("System Active & Not Started. Auto-Initializing Shift.");
        startWork();
      }
    }

    // 4. Auto Check-Out Logic (REMOVED per User Request: Only checkout at Midnight/10AM)
    /*
    const autoCheckoutThreshold = isAwaitingAssignment ? 28800 : 7200; // 8 hours if awaiting task, 2 hours otherwise
    if ((isRunning || isBreak || isIdleStatus) && isElectron && systemIdleSeconds >= autoCheckoutThreshold) {
      console.log(`System Idle > ${autoCheckoutThreshold / 3600} hours. Auto-terminating Shift.`);
      confirmCheckout();
    }
    */
  }, [
    isRunning,
    isIdle,
    isIdleStatus,
    isBreak,
    isStopped,
    isCheckedOut,
    breakCountdown,
    isElectron,
    systemIdleSeconds,
    idleStartTime,
    isInitialLoading,
    isAwaitingAssignment,
  ]);

  // Format seconds → HH:MM:SS
  const formatTime = (secs) => {
    const s = Math.max(0, Math.floor(secs));
    const h = String(Math.floor(s / 3600)).padStart(2, "0");
    const m = String(Math.floor((s % 3600) / 60)).padStart(2, "0");
    const sec = String(s % 60).padStart(2, "0");
    return `${h}:${m}:${sec}`;
  };

  // Fetch Stats and Live Data
  const fetchStats = async () => {
    try {
      const todayRes = await axios.get(
        `${API_BASE_URL}/stats/today/${employeeId}`,
      );

      const {
        totalWorkSeconds,
        cumulativeBreakSeconds: fetchedBreakSeconds,
        totalDailySeconds,
        remainingBreakSeconds,
        productiveDuration: fetchedProd,
        isTaskRunning: fetchedIsTaskRunning,
      } = todayRes.data;

      // ONLY update baseline and main display if NOT running (or stopped/break vs working transition handled elsewhere)
      // When running, we trust the local timer (startTime + elapsed) to be the smoothest.
      // We don't want the server polling to jitter the 'base' or the 'seconds'.
      setBaseDailySeconds(todayRes.data.totalInCompanySeconds || 0);
      setSeconds(todayRes.data.totalInCompanySeconds || 0);
      setBaseBreakSeconds(fetchedBreakSeconds || 0);
      setCumulativeBreakSeconds(fetchedBreakSeconds || 0);
      setBreakCountdown(remainingBreakSeconds || 0);
      setBaseBreakCountdown(remainingBreakSeconds || 0);
      setBaseProductiveDuration(fetchedProd || 0);
      setProductiveDuration(fetchedProd || 0);
      setIsTaskRunning(fetchedIsTaskRunning || false);
      setIdleDuration(todayRes.data.idleDuration || 0);
      setApprovedIdleDuration(todayRes.data.approvedIdleDuration || 0);
      setRunningIdleDuration(todayRes.data.runningIdleDuration || 0);
      setBaseIdleSeconds(todayRes.data.runningIdleDuration || 0);
      setTotalInCompanySeconds(todayRes.data.totalInCompanySeconds || 0);
      setDoseOffDuration(todayRes.data.doseOffSeconds || 0);
      setBaseDoseOffDuration(todayRes.data.doseOffSeconds || 0);
      setIsDoseOffOverridden(!!todayRes.data.isDoseOffOverridden);
      // Assuming these refs are declared elsewhere or will be added
      // baseDoseOffDurationRef.current = todayRes.data.doseOffSeconds || 0;
      // isDoseOffOverriddenRef.current = !!todayRes.data.isDoseOffOverridden;
      setAwaitingAssignmentDuration(
        todayRes.data.awaitingAssignmentDuration || 0,
      );
      setBaseAwaitingAssignmentDuration(
        todayRes.data.awaitingAssignmentDuration || 0,
      );
      setIsAwaitingAssignment(!!todayRes.data.isAwaitingAssignment);
      setSyncTime(todayRes.data.serverTime || Date.now());
      setFirstCheckIn(todayRes.data.firstCheckIn);

      if (onStatsUpdate) {
        onStatsUpdate(todayRes.data);
      }
      return todayRes.data;
    } catch (err) {
      console.error("Error fetching stats:", err);
    }
  };

  // Heartbeat to keep lastDashboardActivity fresh on server
  useEffect(() => {
    const heartbeat = setInterval(
      () => {
        if (firstCheckIn && !isCheckedOut) {
          fetchStats();
        }
      },
      5 * 60 * 1000,
    ); // 5 minutes
    return () => clearInterval(heartbeat);
  }, [firstCheckIn, isCheckedOut]);

  const fetchSettings = async () => {
    try {
      const res = await axios.get(`${API_BASE_URL}/system/settings`);
      setIdleThreshold(res.data.idleThreshold || 600);
      const ba = res.data.breakAllowance || 3600;
      setBreakAllowance(ba);
    } catch (err) {
      console.error("Error fetching settings:", err);
    }
  };

  const loadActive = async () => {
    try {
      const statusRes = await axios.get(
        `${API_BASE_URL}/timer/status/${employeeId}`,
      );
      const status = statusRes.data.status;

      if (status === "working") {
        const t = await axios.get(`${API_BASE_URL}/timer/active/${employeeId}`);
        if (t.data) {
          setIsRunning(true);
          setIsBreak(false);
          setIsStopped(false);
          setIsCheckedOut(false);

          // CRITICAL: Anchor syncTime and base durations immediately
          const nowSync = Date.now();
          setSyncTime(nowSync);
          syncTimeRef.current = nowSync;

          baseDailySecondsRef.current = t.data.totalWorkedSeconds || 0;
          baseProductiveDurationRef.current = t.data.productiveSeconds || 0;
          baseBreakSecondsRef.current = t.data.breakSeconds || 0;

          // Stabilize Start Time: Only update if drift is > 2 seconds or not set
          const calculatedStart = nowSync - t.data.elapsedSeconds * 1000;
          if (!startTime || Math.abs(calculatedStart - startTime) > 2000) {
            setStartTime(calculatedStart);
          }
        }
      } else if (status === "break") {
        const b = await axios.get(`${API_BASE_URL}/break/active/${employeeId}`);
        if (b.data) {
          setIsBreak(true);
          setIsRunning(false);
          setIsStopped(false);
          setIsCheckedOut(false);

          // Stabilize Start Time for break too
          const calculatedStart = Date.now() - b.data.elapsedSeconds * 1000;
          if (!startTime || Math.abs(calculatedStart - startTime) > 2000) {
            setStartTime(calculatedStart);
          }
        }
      } else if (status === "idle") {
        const idleData = await axios.get(
          `${API_BASE_URL}/idle/active/${employeeId}`,
        );
        if (idleData.data) {
          setIsIdleStatus(true);
          setIsRunning(false);
          setIsBreak(false);
          setIsStopped(false);
          setIsCheckedOut(false);

          // Stabilize Start Time for idle too
          const calculatedStart =
            Date.now() - idleData.data.elapsedSeconds * 1000;
          if (!startTime || Math.abs(calculatedStart - startTime) > 2000) {
            setStartTime(calculatedStart);
          }
          setBaseIdleSeconds(idleData.data.elapsedSeconds);
          // Sync local idle start time with server for duration calculation
          setIdleStartTime(new Date(idleData.data.startTime).getTime());
          setIsAwaitingAssignment(!!idleData.data.isAwaitingAssignment);

          // CRITICAL: Anchor syncTime to now to prevent ticker from starting at 0
          const nowSync = Date.now();
          setSyncTime(nowSync);
          syncTimeRef.current = nowSync;

          // Set base durations for immediate display
          if (idleData.data.isAwaitingAssignment) {
            setAwaitingAssignmentDuration(idleData.data.elapsedSeconds);
            baseAwaitingAssignmentDurationRef.current =
              idleData.data.elapsedSeconds;
            // Immediate modal pop for persistence
            setShowWaitingModal(true);
            setShowIdleReasonModal(false);
          } else {
            // Auto-pop inactivity modal if not awaiting (one-time check on refresh)
            // But we already have the transition logic in the effect,
            // so we don't strictly need it here unless we want it persistent.
          }
          setRunningIdleDuration(idleData.data.elapsedSeconds);
          baseIdleSecondsRef.current = idleData.data.elapsedSeconds;

          // Initial status ref to prevent double-pop
          statusRef.current = "idle";
        }
      } else if (status === "stopped") {
        setIsRunning(false);
        setIsBreak(false);
        setIsStopped(true);
        setIsCheckedOut(false);
        setStartTime(null);
      } else if (status === "checked-out") {
        setIsRunning(false);
        setIsBreak(false);
        setIsStopped(false);
        setIsCheckedOut(true);
        setStartTime(null);
      } else {
        setIsRunning(false);
        setIsBreak(false);
        setIsStopped(false);
        setIsCheckedOut(false);
        setStartTime(null);
      }
      if (onStatusChange) onStatusChange(status);
    } catch (err) {
      console.error(err);
    }
  };

  // ... inside component ...

  useEffect(() => {
    const init = async () => {
      setIsInitialLoading(true);
      try {
        await Promise.all([fetchSettings(), loadActive(), fetchStats()]);
      } catch (err) {
        console.error("Initialization failed:", err);
      } finally {
        setIsInitialLoading(false);
      }
    };
    init();

    const handleVisibilityChange = () => {
      if (document.visibilityState === "visible") {
        fetchSettings();
        loadActive();
        fetchStats();
      }
    };
    document.addEventListener("visibilitychange", handleVisibilityChange);

    // SOCKET.IO EVENT LISTENER
    // Replace Polling with Real-time "Push"
    const onAttendanceUpdate = (data) => {
      // Debug Log: ensure we see what we get
      // console.log(`[Socket Debug] Event: ${data.employeeId} MyID: ${employeeId}`);

      if (String(data.employeeId) === String(employeeId)) {
        // console.log("[Socket] Received update matching my ID:", data);

        // Optimistic / Instant State Update
        if (data.type === "start" || data.type === "resume") {
          setIsRunning(true);
          setIsBreak(false);
          setIsStopped(false);
          setIsCheckedOut(false);
          setIsIdleStatus(false);
          setShowIdleReasonModal(false);

          // Use server timestamp if available to sync accurately
          const effectiveStartTime = data.statusChangedAt
            ? new Date(data.statusChangedAt).getTime()
            : Date.now();
          setStartTime(effectiveStartTime);
        } else if (data.type === "stop") {
          setIsRunning(false);
          setIsBreak(false);
          setIsStopped(true);
          setIsCheckedOut(false);
          setStartTime(null);
        } else if (data.type === "break") {
          setIsRunning(false);
          setIsBreak(true);
          setIsStopped(false);
          setIsCheckedOut(false);

          const effectiveStartTime = data.statusChangedAt
            ? new Date(data.statusChangedAt).getTime()
            : Date.now();
          setStartTime(effectiveStartTime);
        } else if (
          data.type === "idle" ||
          data.type === "awaiting_assignment"
        ) {
          setIsIdleStatus(true);
          setIsRunning(false);
          setIsBreak(false);
          setIsStopped(false);
          setIsCheckedOut(false);
          if (data.type === "awaiting_assignment") {
            setIsAwaitingAssignment(true);
            setShowIdleReasonModal(false);
            setShowWaitingModal(true);
          }
        } else if (data.type === "admin_override") {
          // Admin manually updated attendance - force a full resync
          if (data.status === "working") {
            setIsRunning(true);
            setIsBreak(false);
            setIsStopped(false);
            setIsCheckedOut(false);
            setIsIdleStatus(false);
            // Anchor timer to firstCheckIn so accumulated work is correct
            const checkInTime = data.firstCheckIn
              ? new Date(data.firstCheckIn).getTime()
              : data.statusChangedAt
                ? new Date(data.statusChangedAt).getTime()
                : Date.now();
            setStartTime(checkInTime);
          } else if (
            data.status === "stopped" ||
            data.status === "checked-out"
          ) {
            setIsRunning(false);
            setIsBreak(false);
            setIsStopped(data.status === "stopped");
            setIsCheckedOut(data.status === "checked-out");
            setStartTime(null);
          } else if (data.status === "break") {
            setIsRunning(false);
            setIsBreak(true);
            setIsStopped(false);
            setIsCheckedOut(false);
          }
        }

        fetchStats(); // Update stats (work duration etc)
      }
    };

    const onTaskUpdate = (data) => {
      if (String(data.employeeId) === String(employeeId)) {
        fetchStats();
      }
    };

    const onNewTask = async (data) => {
      const isTargetEmployee =
        data?.employeeId && String(data.employeeId) === String(employeeId);
      if (isTargetEmployee) {
        if (isAwaitingAssignmentRef.current) {
          try {
            const duration = idleStartTimeRef.current
              ? Math.floor((Date.now() - idleStartTimeRef.current) / 1000)
              : 0;
            await axios.post(`${API_BASE_URL}/timer/idle/resume`, {
              employeeId,
              reason: "New task assigned automatically",
              duration: duration > 0 ? duration : undefined,
            });
            setIsAwaitingAssignment(false);
            setShowWaitingModal(false);
            setIsIdleStatus(false);
            setIsRunning(true);
            setIdleStartTime(null);
            fetchStats();
            if (onStatusChange) onStatusChange("working");
          } catch (e) {
            console.error("Auto-resume failed:", e);
          }
        } else {
          fetchStats();
        }
      }
    };

    socket.on("attendance_update", onAttendanceUpdate);
    socket.on("task_update", onTaskUpdate);
    socket.on("new_task", onNewTask);

    return () => {
      document.removeEventListener("visibilitychange", handleVisibilityChange);
      socket.off("attendance_update", onAttendanceUpdate);
      socket.off("task_update", onTaskUpdate);
      socket.off("new_task", onNewTask);
    };
  }, [employeeId]);

  // Use refs for stable timing across re-renders
  const secondsRef = useRef(0); // Initialize with a default value
  const startTimeRef = useRef(null);
  const isRunningRef = useRef(false);
  const isBreakRef = useRef(false);
  const baseDailySecondsRef = useRef(0);
  const baseBreakSecondsRef = useRef(0);
  const baseBreakCountdownRef = useRef(0);
  const breakCountdownRef = useRef(0);
  const baseProductiveDurationRef = useRef(0);
  const productiveDurationRef = useRef(0);
  const isTaskRunningRef = useRef(false);
  const isIdleStatusRef = useRef(false);
  const baseIdleSecondsRef = useRef(0);
  const syncTimeRef = useRef(0);
  const idleStartTimeRef = useRef(null);
  const doseOffDurationRef = useRef(0);
  const baseDoseOffDurationRef = useRef(0);
  const baseAwaitingAssignmentDurationRef = useRef(0);
  const isAwaitingAssignmentRef = useRef(false);
  const isDoseOffOverriddenRef = useRef(false);

  // Update refs when state changes
  useEffect(() => {
    secondsRef.current = seconds;
    startTimeRef.current = startTime;
    isRunningRef.current = isRunning;
    isBreakRef.current = isBreak;
    baseDailySecondsRef.current = baseDailySeconds;
    baseBreakCountdownRef.current = baseBreakCountdown;
    breakCountdownRef.current = breakCountdown;
    baseBreakSecondsRef.current = baseBreakSeconds;
    baseProductiveDurationRef.current = baseProductiveDuration;
    productiveDurationRef.current = productiveDuration;
    isTaskRunningRef.current = isTaskRunning;
    isIdleStatusRef.current = isIdleStatus;
    baseIdleSecondsRef.current = baseIdleSeconds;
    syncTimeRef.current = syncTime;
    idleStartTimeRef.current = idleStartTime;
    doseOffDurationRef.current = doseOffDuration;
    baseDoseOffDurationRef.current = baseDoseOffDuration;
    baseAwaitingAssignmentDurationRef.current = baseAwaitingAssignmentDuration;
    isAwaitingAssignmentRef.current = isAwaitingAssignment;
    isDoseOffOverriddenRef.current = isDoseOffOverridden;
  }, [
    seconds,
    startTime,
    isRunning,
    isBreak,
    baseDailySeconds,
    baseBreakCountdown,
    breakCountdown,
    baseBreakSeconds,
    baseProductiveDuration,
    productiveDuration,
    isTaskRunning,
    isIdleStatus,
    baseIdleSeconds,
    syncTime,
    idleStartTime,
    doseOffDuration,
    baseDoseOffDuration,
    baseAwaitingAssignmentDuration,
    isAwaitingAssignment,
    isDoseOffOverridden,
  ]);

  // Main Timer Loop (Unified 1s Ticks) - Pure Calculation based on 'Last Sync'
  useEffect(() => {
    const ticker = setInterval(() => {
      if (!firstCheckIn || isCheckedOut) return;

      const now = Date.now();
      // Ensure elapsedSinceSync is never negative due to clock drift (server clock ahead of client)
      const elapsedSinceSync = Math.max(
        0,
        Math.floor((now - syncTimeRef.current) / 1000),
      );

      // 1. Total Shift (The Master Timer)
      setSeconds(baseDailySecondsRef.current + elapsedSinceSync);

      // 2. Sub-Durations (Calculated from sync time to prevent drift/jitter)
      // Live Break & Countdown
      if (isBreakRef.current) {
        setCumulativeBreakSeconds(
          baseBreakSecondsRef.current + elapsedSinceSync,
        );
        setBreakCountdown(
          Math.max(0, baseBreakCountdownRef.current - elapsedSinceSync),
        );
      }

      // Live Productive
      if (isRunningRef.current && isTaskRunningRef.current) {
        setProductiveDuration(
          baseProductiveDurationRef.current + elapsedSinceSync,
        );
      }

      // Live Active Idle
      if (isIdleStatusRef.current) {
        setRunningIdleDuration(baseIdleSecondsRef.current + elapsedSinceSync);
        if (isAwaitingAssignmentRef.current) {
          setAwaitingAssignmentDuration(
            baseAwaitingAssignmentDurationRef.current + elapsedSinceSync,
          );
        }
      }

      // Live Dose Off (Productivity Gap)
      // Awaiting-assignment is excused idle — do NOT count it as dose-off
      // Dose off should NOT tick if:
      // 1. It is or was overridden (for today)
      // 2. Unless they are explicitly idle (which shows as a new gap)
      const shouldTickDoseOff =
        (isRunningRef.current && !isTaskRunningRef.current) ||
        (isIdleStatusRef.current && !isAwaitingAssignmentRef.current) ||
        isBreakRef.current;
      if (shouldTickDoseOff) {
        setDoseOffDuration(baseDoseOffDurationRef.current + elapsedSinceSync);
      } else {
        setDoseOffDuration(baseDoseOffDurationRef.current);
      }

      // Live Local Idle Accumulation (working but unresponsive - browser idle)
      if (idleStartTimeRef.current) {
        const liveIdleExtra = Math.floor(
          (now - idleStartTimeRef.current) / 1000,
        );
        setLocalIdleSeconds(localIdleSecondsRef.current + liveIdleExtra);
      }
    }, 1000);

    return () => clearInterval(ticker);
  }, [firstCheckIn, isCheckedOut]);

  // Remove the old Conflicting Effects

  // Remove the old Interval useEffect (it was conflicting)

  const startWork = async () => {
    try {
      await axios.post(`${API_BASE_URL}/timer/start`, { employeeId });
      setIsRunning(true);
      setIsBreak(false);
      setIsStopped(false);
      setIsCheckedOut(false);
      setStartTime(Date.now());
      // No longer resetting doseOffDuration here, as it should be cumulative for the day
      fetchStats();
      if (onStatusChange) onStatusChange("working");
    } catch (err) {
      console.error(err);
    }
  };

  const startIdle = async (duration = 0) => {
    if (isIdleLoading) return;
    setIsIdleLoading(true);
    try {
      await axios.post(`${API_BASE_URL}/timer/idle/start`, {
        employeeId,
        duration: duration > 0 ? duration : undefined,
      });
      setIsRunning(false);
      setIsBreak(false);
      setIsStopped(false);
      setIsIdleStatus(true);
      setIsCheckedOut(false);
      setStartTime(Date.now());
      fetchStats();
      if (onStatusChange) onStatusChange("idle");
    } catch (err) {
      console.error(err);
      // Sync state if start fails (e.g., status mismatch)
      loadActive();
      fetchStats();
    } finally {
      setIsIdleLoading(false);
    }
  };

  const resumeFromIdleWithReason = async (overrideReason) => {
    if (isResuming) return;
    const finalReason =
      typeof overrideReason === "string" ? overrideReason : idleReason;
    if (!finalReason || finalReason.trim().length === 0) {
      alert("Please provide a reason for idle time");
      return;
    }

    setIsResuming(true);
    try {
      const duration = idleStartTime
        ? Math.floor((Date.now() - idleStartTime) / 1000)
        : 0;
      await axios.post(`${API_BASE_URL}/timer/idle/resume`, {
        employeeId,
        reason: finalReason.trim(),
        duration: duration > 0 ? duration : undefined,
      });
      lastActionTimeRef.current = Date.now();
      lastManualResumeTimeRef.current = Date.now(); // Set cooldown
      setSystemIdleSeconds(0); // Hint to clear stale state
      setIsIdleStatus(false);
      setIsRunning(true);
      setIsBreak(false);
      setIsStopped(false);
      setIsCheckedOut(false);
      setShowIdleReasonModal(false);
      setShowWaitingModal(false);
      setIdleReason("");
      setIdleStartTime(null);
      fetchStats();
      if (onStatusChange) onStatusChange("working");
    } catch (err) {
      console.error(err);
      if (
        err.response &&
        err.response.status === 400 &&
        err.response.data &&
        err.response.data.message &&
        err.response.data.message.toLowerCase().includes("idle")
      ) {
        // We're likely already resumed or not idle
        loadActive();
        fetchStats();
        setShowIdleReasonModal(false);
        setShowWaitingModal(false);
      } else {
        alert(err.response?.data?.message || "Failed to resume from idle");
      }
    } finally {
      setIsResuming(false);
    }
  };
  const takeBreak = async () => {
    try {
      await axios.post(`${API_BASE_URL}/timer/stop`, { employeeId });
      setIsRunning(false);
      setIsBreak(true);
      setIsStopped(false);
      setIsCheckedOut(false);
      setStartTime(Date.now());
      fetchStats();
      if (onStatusChange) onStatusChange("break");
    } catch (err) {
      console.error(err);
    }
  };

  const pauseTimer = async () => {
    try {
      await axios.post(`${API_BASE_URL}/timer/pause`, { employeeId });
      setIsRunning(false);
      setIsBreak(false);
      setIsStopped(true);
      setIsCheckedOut(false);
      setStartTime(null);
      fetchStats();
      if (onStatusChange) onStatusChange("stopped");
    } catch (err) {
      console.error(err);
    }
  };

  const confirmCheckout = async () => {
    try {
      await axios.post(`${API_BASE_URL}/timer/checkout`, { employeeId });
      setIsRunning(false);
      setIsBreak(false);
      setIsStopped(false);
      setIsCheckedOut(true);
      setIsIdleStatus(false);
      setShowCheckoutModal(false);
      setStartTime(null);
      fetchStats();
      if (onStatusChange) onStatusChange("checked-out");
    } catch (err) {
      console.error(err);
    }
  };

  useEffect(() => {
    const handleQuit = async () => {
      console.log(
        "App quitting signal received. Pausing timers... Status:",
        statusRef.current,
      );
      if (statusRef.current === "working" || statusRef.current === "break") {
        try {
          await axios.post(`${API_BASE_URL}/timer/pause`, { employeeId });
          console.log("Pause request successful on exit.");
        } catch (e) {
          console.error("Failed to pause on exit", e);
        }
      }
      window.electron.sendCleanupDone();
    };

    if (window.electron && window.electron.onAppQuitting) {
      window.electron.onAppQuitting(handleQuit);
      return () => {
        if (window.electron.offAppQuitting) {
          window.electron.offAppQuitting(handleQuit);
        }
      };
    }
  }, [employeeId]);

  // Submit accumulated local idle time as a dose-off request
  const submitIdleRequest = async () => {
    if (isResuming) return;
    if (!idleReason || idleReason.trim().length === 0) {
      alert("Please provide a reason for the idle time");
      return;
    }
    setIsResuming(true);
    try {
      await axios.post(`${API_BASE_URL}/timer/idle/start`, { employeeId });
      await axios.post(`${API_BASE_URL}/timer/idle/resume`, {
        employeeId,
        reason: idleReason.trim(),
        duration: localIdleSeconds, // Pass the accumulated local idle time
      });
      setLocalIdleSeconds(0);
      localIdleSecondsRef.current = 0;
      setIdleStartTime(null);
      idleStartTimeRef.current = null; // Clear ref immediately so the ticker stops re-accumulating before state sync
      setShowIdleReasonModal(false);
      setShowWaitingModal(false);
      setIdleReason("");
      fetchStats();
    } catch (err) {
      console.error(err);
      alert(err.response?.data?.message || "Failed to submit idle request");
    } finally {
      setIsResuming(false);
    }
  };

  const dismissIdleNotification = () => {
    setLocalIdleSeconds(0);
    localIdleSecondsRef.current = 0;
    setIdleStartTime(null);
  };

  return (
    <div
      className={`rounded-xl p-4 shadow-2xl flex flex-col justify-between h-full relative overflow-hidden border transition-all duration-300 ${
        isDarkMode
          ? "bg-slate-900 border-slate-800 shadow-blue-950/20"
          : "bg-white border-gray-100 shadow-blue-900/5"
      }`}
    >
      <div className="flex justify-between items-center mb-2">
        <h2
          className={`text-[12px] font-semibold capitalize tracking-widest flex items-center gap-4 ${isDarkMode ? "text-white" : "text-gray-900"}`}
        >
          Total Shift Time
        </h2>
        <span
          className={`text-[11px] font-semibold px-4 py-0.5 rounded-sm border capitalize tracking-widest ${
            isDarkMode
              ? "bg-blue-600/10 text-blue-400 border-blue-600/30"
              : "bg-blue-50 text-blue-600 border-blue-100"
          }`}
        >
          SYNC: {employeeId.slice(-4)}
        </span>
      </div>

      {/* Dose-Off Notification Banner — shown when local idle >= threshold */}
      {localIdleSeconds >= idleThreshold && isRunning && !isCheckedOut && (
        <div
          className={`mt-2 p-4 rounded-[20px] border flex items-center justify-between gap-3 ${isDarkMode ? "bg-amber-950/20 border-amber-800/40" : "bg-amber-50 border-amber-200"}`}
        >
          <div className="flex items-center gap-3 min-w-0">
            <span className="text-amber-500 text-lg flex-shrink-0">⚠️</span>
            <div>
              <p
                className={`text-[11px] font-semibold capitalize tracking-widest ${isDarkMode ? "text-amber-400" : "text-amber-700"}`}
              >
                Dose-Off Time Piled Up
              </p>
              <p
                className={`text-[11px] font-medium mt-0.5 ${isDarkMode ? "text-amber-300" : "text-amber-800"}`}
              >
                {formatTime(localIdleSeconds)} of idle time detected
              </p>
            </div>
          </div>
          <button
            onClick={() => setShowIdleReasonModal(true)}
            className="px-3 py-1.5 rounded-xl bg-amber-500 hover:bg-amber-600 text-white text-[11px] font-semibold capitalize tracking-widest transition-all cursor-pointer active:scale-95 flex-shrink-0"
          >
            Make Request
          </button>
        </div>
      )}

      {/* Top Box: Shift Time Breakdown */}
      <div
        className={`mt-2 mb-4 py-3 px-4 rounded-[10px] border transition-colors h-[130px] flex flex-col justify-center ${isDarkMode ? "bg-slate-950/40 border-slate-800" : "bg-slate-50 border-gray-100 shadow-inner"}`}
      >
        <div className="flex justify-between items-center mb-4">
          <p className={`text-[12px] font-semibold capitalize tracking-widest ${isDarkMode ? "text-white" : "text-gray-900"}`}>
            Time Breakdown
          </p>
        </div>

        {/* Stacked Breakdown Bar */}
        <div
          className={`h-1.5 w-full rounded-full overflow-hidden flex mb-4 ${isDarkMode ? "bg-slate-900" : "bg-gray-200"}`}
        >
          <div
            className="h-full bg-blue-500 transition-all duration-500"
            style={{
              width: `${Math.min(100, (productiveDuration / Math.max(1, seconds)) * 100)}%`,
            }}
            title={`Productive: ${formatTime(productiveDuration)}`}
          ></div>
          <div
            className="h-full bg-purple-500 transition-all duration-500"
            style={{
              width: `${Math.min(100, (cumulativeBreakSeconds / Math.max(1, seconds)) * 100)}%`,
            }}
            title={`Break: ${formatTime(cumulativeBreakSeconds)}`}
          ></div>
          <div
            style={{
              width: `${Math.min(100, (approvedIdleDuration / Math.max(1, seconds)) * 100)}%`,
            }}
            className="h-full bg-emerald-500 transition-all duration-500"
            title={`Clear Time: ${formatTime(approvedIdleDuration)}`}
          />
          <div
            style={{
              width: `${Math.min(100, (awaitingAssignmentDuration / Math.max(1, seconds)) * 100)}%`,
            }}
            className="h-full bg-orange-500 transition-all duration-500"
            title={`Awaiting Task: ${formatTime(awaitingAssignmentDuration)}`}
          />
          <div
            className="h-full bg-amber-500 transition-all duration-1000"
            style={{
              width: `${Math.max(
                0,
                100 -
                  (productiveDuration / Math.max(1, seconds)) * 100 -
                  (cumulativeBreakSeconds / Math.max(1, seconds)) * 100 -
                  (approvedIdleDuration / Math.max(1, seconds)) * 100 -
                  (awaitingAssignmentDuration / Math.max(1, seconds)) * 100,
              )}%`,
            }}
            title={`Personal Dose Off: ${formatTime(doseOffDuration)}`}
          />
        </div>

        {/* Detailed Stats Grid */}
        <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
          <div className="flex flex-col">
            <span className="text-[11px] font-semibold text-blue-500 capitalize tracking-widest mb-0.5">
              Productivity
            </span>
            <span
              className={`text-[11px] font-medium ${isDarkMode ? "text-slate-300" : "text-slate-700"}`}
            >
              {formatTime(productiveDuration)}
            </span>
          </div>
          <div className="flex flex-col">
            <span className="text-[11px] font-semibold text-purple-500 capitalize tracking-widest mb-0.5">
              Break
            </span>
            <span
              className={`text-[11px] font-medium ${isDarkMode ? "text-slate-300" : "text-slate-700"}`}
            >
              {formatTime(cumulativeBreakSeconds)}
            </span>
          </div>
          <div className="flex flex-col">
            <span className="text-[11px] font-semibold text-emerald-500 capitalize tracking-widest mb-0.5">
              Clear Time
            </span>
            <span
              className={`text-[11px] font-medium ${isDarkMode ? "text-slate-300" : "text-slate-700"}`}
            >
              {formatTime(approvedIdleDuration)}
            </span>
          </div>
          <div className="flex flex-col">
            <span className="text-[11px] font-semibold text-orange-500 capitalize tracking-widest mb-0.5">
              Awaiting
            </span>
            <span
              className={`text-[11px] font-medium ${isDarkMode ? "text-slate-300" : "text-slate-700"}`}
            >
              {formatTime(awaitingAssignmentDuration)}
            </span>
          </div>
          <div className="flex flex-col">
            <span className="text-[11px] font-semibold text-amber-500 capitalize tracking-widest mb-0.5">
              Dose Off
            </span>
            <span
              className={`text-[11px] font-medium ${isDarkMode ? "text-slate-300" : "text-slate-700"}`}
            >
              {formatTime(doseOffDuration)}
            </span>
          </div>
        </div>
      </div>

      {/* Bottom Box: Main Timer */}
      <div
        className={`text-center p-6 rounded-xl border transition-colors duration-300 flex-1 flex flex-col justify-center ${isDarkMode ? "bg-slate-950/50 border-slate-800" : "bg-gray-50/50 border-gray-100"}`}
      >
        <h1
          className={`text-3xl font-mono font-black tracking-tighter tabular-nums drop-shadow-sm ${isDarkMode ? "text-white" : "text-gray-900"}`}
        >
          {formatTime(seconds)}
        </h1>
        <div className="mt-4 flex flex-col items-center gap-3">
          {isCheckedOut ? (
            <span
              className={`inline-flex items-center gap-3 px-3 py-1 rounded-full text-[11px] font-semibold capitalize tracking-widest border ${
                isDarkMode
                  ? "bg-rose-950/20 text-rose-400 border-rose-900/40"
                  : "bg-rose-50 text-rose-600 border-rose-100"
              }`}
            >
              <span className="w-1.5 h-1.5 rounded-full bg-rose-500 animate-pulse"></span>
              Operation Concluded
            </span>
          ) : isIdleStatus ? (
            <span
              className={`inline-flex items-center gap-3 px-3 py-1 rounded-full text-[11px] font-semibold capitalize tracking-widest border ${
                isAwaitingAssignment
                  ? isDarkMode
                    ? "bg-orange-950/20 text-orange-400 border-orange-900/40"
                    : "bg-orange-50 text-orange-600 border-orange-100"
                  : isDarkMode
                    ? "bg-amber-950/20 text-amber-400 border-amber-900/40"
                    : "bg-amber-50 text-amber-600 border-amber-100"
              }`}
            >
              <span
                className={`w-1.5 h-1.5 rounded-full ${isAwaitingAssignment ? "bg-orange-500 animate-ping" : "bg-amber-500 animate-bounce"}`}
              ></span>
              {isAwaitingAssignment ? "Awaiting Task*: " : "Inactivity: "}
              {formatTime(
                Math.floor((Date.now() - (startTime || Date.now())) / 1000),
              )}
            </span>
          ) : isBreak ? (
            <span
              className={`inline-flex items-center gap-3 px-3 py-1 rounded-full text-[11px] font-semibold capitalize tracking-widest border ${
                isDarkMode
                  ? "bg-purple-950/20 text-purple-400 border-purple-900/40"
                  : "bg-purple-50 text-purple-600 border-purple-100"
              }`}
            >
              <span className="w-1.5 h-1.5 rounded-full bg-purple-500 animate-pulse"></span>
              Recuperation: {formatTime(breakCountdown)}
            </span>
          ) : isRunning ? (
            <span
              className={`inline-flex items-center gap-3 px-3 py-1 rounded-full text-[11px] font-semibold capitalize tracking-widest border ${
                isDarkMode
                  ? "bg-emerald-950/20 text-emerald-400 border-emerald-900/40"
                  : "bg-emerald-50 text-emerald-600 border-emerald-100"
              }`}
            >
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse shadow-lg shadow-emerald-500/20"></span>
              Session Active
            </span>
          ) : isStopped ? (
            <span
              className={`inline-flex items-center gap-3 px-3 py-1 rounded-full text-[11px] font-semibold capitalize tracking-widest border ${
                isDarkMode
                  ? "bg-slate-800 text-slate-400 border-slate-700"
                  : "bg-gray-100 text-gray-500 border-gray-200"
              }`}
            >
              <span className="w-1.5 h-1.5 rounded-full bg-gray-400"></span>
              Session Stopped
            </span>
          ) : (
            <span
              className={`inline-flex items-center gap-3 px-3 py-1 rounded-full text-[11px] font-semibold capitalize tracking-widest border ${
                isDarkMode
                  ? "bg-blue-950/20 text-blue-400 border-blue-900/40"
                  : "bg-blue-50 text-blue-600 border-blue-100"
              }`}
            >
              Waiting for Initialization
            </span>
          )}

          {/* Action Buttons Integration */}
          {!isCheckedOut && (
            <div className="flex gap-2 justify-center w-full px-4 pt-1">
              {!isRunning &&
              !isBreak &&
              !isStopped &&
              !isIdleStatus &&
              !isNamaz ? (
                <button
                  onClick={startWork}
                  className="flex-1 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white font-semibold text-[10px] capitalize tracking-widest shadow-lg active:scale-95 cursor-pointer"
                >
                  INITIALIZE SHIFT
                </button>
              ) : (
                <>
                  {isIdleStatus || isStopped || isBreak ? (
                    <button
                      onClick={
                        isAwaitingAssignment
                          ? () => setShowWaitingModal(true)
                          : isIdleStatus
                            ? () => setShowIdleReasonModal(true)
                            : startWork
                      }
                      className="flex-1 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white font-semibold text-[10px] capitalize tracking-widest shadow-lg active:scale-95 cursor-pointer"
                    >
                      {isAwaitingAssignment ? "AWAITING..." : "RESUME"}
                    </button>
                  ) : (
                    isRunning && (
                      <button
                        onClick={takeBreak}
                        disabled={cumulativeBreakSeconds >= breakAllowance}
                        className={`flex-1 py-1.5 rounded-lg font-semibold text-[10px] capitalize tracking-widest transition-all active:scale-95 ${
                          cumulativeBreakSeconds >= breakAllowance
                            ? "bg-slate-800 text-slate-600 cursor-not-allowed"
                            : "bg-purple-600 hover:bg-purple-700 text-white shadow-lg cursor-pointer"
                        }`}
                      >
                        BREAK
                      </button>
                    )
                  )}
                  <button
                    onClick={() => setShowCheckoutModal(true)}
                    className={`flex-1 py-1.5 rounded-lg transition-all font-semibold text-[10px] capitalize tracking-widest cursor-pointer active:scale-95 border ${
                      isDarkMode
                        ? "bg-slate-800/50 border-slate-700 text-slate-400 hover:text-rose-400"
                        : "bg-white border-gray-200 text-gray-400 hover:text-rose-600"
                    }`}
                  >
                    CHECKOUT
                  </button>
                </>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Checkout Confirmation Modal */}
      {showCheckoutModal && (
        <div className="fixed inset-0 z-[120] flex items-center justify-center bg-black/60 backdrop-blur-sm p-4 animate-fadeIn">
          <div
            className={`rounded-xl p-4 max-w-sm w-full shadow-2xl border transition-colors duration-300 animate-zoomIn ${
              isDarkMode
                ? "bg-slate-900 border-slate-800"
                : "bg-white border-gray-100"
            }`}
          >
            <div className="text-center">
              <div
                className={`w-12 h-12 rounded-3xl flex items-center justify-center mx-auto mb-6 border shadow-sm ${isDarkMode ? "bg-rose-950/20 border-rose-900/40" : "bg-rose-50 border-rose-100/50"}`}
              >
                <span className="text-4xl">🚪</span>
              </div>
              <h2
                className={`text-2xl font-black tracking-tighter mb-3 leading-tight ${isDarkMode ? "text-white" : "text-gray-900"}`}
              >
                Terminate Shift?
              </h2>
              <p className="text-gray-400 mb-9 text-sm font-medium leading-relaxed">
                Ending your session will finalize your daily log. You won't be
                able to resume until the next cycle.
              </p>
              <div className="flex flex-col gap-4">
                <button
                  onClick={confirmCheckout}
                  className="w-full py-4.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-black text-[10px] capitalize tracking-[0.3em] shadow-xl shadow-rose-900/20 transition-all active:scale-95 cursor-pointer"
                >
                  YES, TERMINATE
                </button>
                <button
                  onClick={() => setShowCheckoutModal(false)}
                  className={`w-full py-4.5 rounded-xl border transition-all font-black text-[10px] capitalize tracking-[0.3em] cursor-pointer active:scale-95 shadow-sm ${
                    isDarkMode
                      ? "bg-slate-800 hover:bg-slate-700 border-slate-700 text-slate-400"
                      : "bg-white hover:bg-gray-50 border-gray-200 text-gray-400"
                  }`}
                >
                  NEGATE / RETURN
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Are you still working? Warning Modal */}
      {showIdlePrompt && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm">
          <div
            className={`w-full max-w-md rounded-[32px] p-4 border animate-in zoom-in duration-300 ${
              isDarkMode
                ? "bg-slate-900 border-slate-800"
                : "bg-white border-gray-100"
            }`}
          >
            <div className="text-center">
              <div className="w-12 h-12 rounded-full bg-amber-500/10 flex items-center justify-center mx-auto mb-6">
                <span className="text-4xl animate-bounce">⏳</span>
              </div>
              <h3
                className={`text-2xl font-black mb-2 ${isDarkMode ? "text-white" : "text-gray-900"}`}
              >
                Are you still working?
              </h3>
              <p
                className={`text-sm mb-8 ${isDarkMode ? "text-slate-400" : "text-gray-500"}`}
              >
                We've detected some inactivity. To keep your work timer running,
                please confirm you're still here.
              </p>
              <button
                onClick={() => {
                  setShowIdlePrompt(false);
                  lastActionTimeRef.current = Date.now();
                  // Forcing a small mouse move event to reset the hook if needed
                  window.dispatchEvent(new MouseEvent("mousemove"));
                }}
                className="w-full py-4 rounded-2xl bg-blue-600 hover:bg-blue-700 text-white font-black capitalize tracking-widest transition-all shadow-lg shadow-blue-500/25 active:scale-[0.98]"
              >
                Yes, I am here!
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Idle Reason Modal */}
      {showIdleReasonModal && !isAwaitingAssignment && (
        <div className="fixed inset-0 z-[200] flex items-center justify-center bg-black/80 backdrop-blur-md p-4 animate-fadeIn pointer-events-auto">
          <div
            className={`rounded-[40px] p-6 max-w-md w-full shadow-2xl border transition-colors duration-300 animate-zoomIn ${isDarkMode ? "bg-slate-900 border-slate-800" : "bg-white border-gray-100"}`}
          >
            <div className="text-center">
              <div
                className={`w-12 h-12 rounded-3xl flex items-center justify-center mx-auto mb-6 border shadow-sm ${isDarkMode ? "bg-amber-950/20 border-amber-900/40" : "bg-amber-50 border-amber-100/50"}`}
              >
                <span className="text-4xl">⏸️</span>
              </div>
              <h2
                className={`text-3xl font-black tracking-tighter mb-3 leading-tight ${isDarkMode ? "text-white" : "text-gray-900"}`}
              >
                Idle Time Detected
              </h2>
              <p
                className={`text-[10px] font-bold mb-1 capitalize tracking-widest ${isDarkMode ? "text-slate-500" : "text-gray-400"}`}
              >
                Time away:{" "}
                <span
                  className={`font-black ${isDarkMode ? "text-amber-400" : "text-amber-600"}`}
                >
                  {formatTime(runningIdleDuration || localIdleSeconds)}
                </span>
              </p>
              <p className="text-gray-400 mb-6 text-[11px] font-medium leading-relaxed capitalize tracking-widest text-center">
                Please explain what you were doing during this idle period
                before resuming work.
              </p>
              <div className="flex flex-col gap-3">
                <textarea
                  value={idleReason}
                  onChange={(e) => setIdleReason(e.target.value)}
                  placeholder="e.g. Meeting with team, lunch break, power cut..."
                  rows={3}
                  className={`w-full px-4 py-3 rounded-2xl text-sm font-medium border resize-none outline-none transition-all ${
                    isDarkMode
                      ? "bg-slate-800 border-slate-700 text-white placeholder-slate-500 focus:border-blue-500"
                      : "bg-gray-50 border-gray-200 text-gray-900 placeholder-gray-400 focus:border-blue-500"
                  }`}
                />
                <button
                  onClick={() =>
                    isIdleStatus
                      ? resumeFromIdleWithReason(idleReason)
                      : submitIdleRequest()
                  }
                  disabled={!idleReason.trim() || isResuming}
                  className={`w-full py-4 rounded-xl text-white font-black text-[10px] capitalize tracking-[0.3em] shadow-xl transition-all active:scale-95 ${
                    !idleReason.trim() || isResuming
                      ? "bg-slate-500 cursor-not-allowed opacity-60"
                      : "bg-blue-600 hover:bg-blue-700 shadow-blue-900/20 cursor-pointer"
                  }`}
                >
                  {isResuming ? "Submitting..." : "SUBMIT & RESUME WORK"}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Dedicated Waiting for Assignment Modal */}
      {showWaitingModal && (
        <div className="fixed inset-0 z-[200] flex items-center justify-center bg-black/80 backdrop-blur-md p-4 animate-fadeIn pointer-events-auto">
          <div
            className={`rounded-[40px] p-6 max-w-md w-full shadow-2xl border transition-colors duration-300 animate-zoomIn ${isDarkMode ? "bg-slate-900 border-slate-800" : "bg-white border-gray-100"}`}
          >
            <div className="text-center">
              <div
                className={`w-12 h-12 rounded-3xl flex items-center justify-center mx-auto mb-6 border shadow-sm ${isDarkMode ? "bg-blue-950/20 border-blue-900/40" : "bg-blue-50 border-blue-100/50"}`}
              >
                <span className="text-4xl animate-pulse">⏳</span>
              </div>
              <h2
                className={`text-3xl font-black tracking-tighter mb-4 leading-tight ${isDarkMode ? "text-white" : "text-gray-900"}`}
              >
                Awaiting Assignment
              </h2>
              <div className="flex flex-col items-center mb-6">
                <p
                  className={`text-4xl font-mono font-black ${isDarkMode ? "text-blue-400" : "text-blue-600"}`}
                >
                  {formatTime(awaitingAssignmentDuration || 0)}
                </p>
                <p className="text-[10px] font-black text-gray-500 capitalize tracking-widest mt-1">
                  Waiting Duration
                </p>
              </div>
              <p className="text-gray-400 mb-8 text-[11px] font-medium leading-relaxed capitalize tracking-widest text-center">
                YOUR NOTIFICATION HAS BEEN SENT TO THE ADMINS. PLEASE WAIT UNTIL
                A NEW TASK IS ASSIGNED TO YOU.
              </p>
              <div className="flex flex-col gap-4">
                <button
                  onClick={() =>
                    resumeFromIdleWithReason("Manually stopped waiting time")
                  }
                  className="w-full py-4.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-black text-[10px] capitalize tracking-[0.3em] shadow-xl shadow-emerald-900/20 transition-all active:scale-95 cursor-pointer"
                >
                  STOP WAITING & RESUME
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
      {/* Idle Warning Modal */}
      {(isRunning || isBreak) && isPrompted && !isIdle && (
        <div
          className={`absolute inset-0 z-50 flex items-center justify-center backdrop-blur-md animate-fadeIn ${isDarkMode ? "bg-slate-950/60" : "bg-white/60"}`}
        >
          <div
            className={`text-center p-6 border rounded-[40px] shadow-2xl transition-colors duration-300 ${isDarkMode ? "bg-slate-900 border-slate-800" : "bg-white border-gray-100"}`}
          >
            <div
              className={`w-16 h-16 rounded-3xl flex items-center justify-center mx-auto mb-4 border ${isDarkMode ? "bg-amber-950/20 border-amber-900/40" : "bg-amber-50 border-amber-100/50"}`}
            >
              <span className="text-4xl animate-bounce">⚠️</span>
            </div>
            <h3
              className={`text-2xl font-black tracking-tight mb-2 ${isDarkMode ? "text-white" : "text-gray-900"}`}
            >
              Presence Required
            </h3>
            <p className="text-gray-400 text-sm font-bold capitalize tracking-widest mb-6 px-10">
              Auto-Idle sequence in{" "}
              <span className="text-blue-600 font-black">30S</span>
            </p>
            <div
              className={`text-[10px] font-black capitalize tracking-[0.2em] px-4 py-4 rounded-full animate-pulse border ${
                isDarkMode
                  ? "bg-blue-600/10 text-blue-400 border-blue-600/30"
                  : "bg-blue-50 text-blue-600 border-blue-100"
              }`}
            >
              Interact or move mouse to stay active
            </div>
            <button
              onClick={() => {
                lastActionTimeRef.current = Date.now();
                setSystemIdleSeconds(0);
                // The hook will reset itself on the next tick because isPrompted depends on interaction
                // or we can wait for a real event.
              }}
              className="mt-6 w-full py-3 rounded-2xl bg-blue-600 hover:bg-blue-700 text-white font-black text-[9px] capitalize tracking-widest transition-all active:scale-95 cursor-pointer"
            >
              I am working
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

export default DashTimer;
