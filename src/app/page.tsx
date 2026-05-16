"use client";

import { useState, useEffect, useRef } from "react";
import { RotateCcw, LogOut, EyeOff } from "lucide-react";
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend, BarChart, Bar } from "recharts";

const WORD_LIST = ["the", "be", "to", "of", "and", "a", "in", "that", "have", "i", "it", "for", "not", "on", "with", "he", "as", "you", "do", "at", "this", "but", "his", "by", "from", "they", "we", "say", "her", "she", "or", "an", "will", "my", "one", "all", "would", "there", "their", "what", "so", "up", "out", "if", "about", "who", "get", "which", "go", "me", "when", "make", "can", "like", "time", "no", "just", "him", "know", "take", "people", "into", "year", "your", "good", "some", "could", "them", "see", "other", "than", "then", "now", "look", "only", "come", "its", "over", "think", "also", "back", "after", "use", "two", "how", "our", "work", "first", "well", "way", "even", "new", "want", "because", "any", "these", "give", "day", "most", "us"];

const FINGER_MAP: Record<string, string[]> = {
  'Left Pinky': ['q', 'a', 'z', '1', '!', '`', 'tab', 'caps'],
  'Left Ring': ['w', 's', 'x', '2', '@'],
  'Left Middle': ['e', 'd', 'c', '3', '#'],
  'Left Index': ['r', 'f', 'v', 't', 'g', 'b', '4', '$', '5', '%'],
  'Right Index': ['y', 'h', 'n', 'u', 'j', 'm', '6', '^', '7', '&'],
  'Right Middle': ['i', 'k', ',', '8', '*'],
  'Right Ring': ['o', 'l', '.', '9', '('],
  'Right Pinky': ['p', ';', '/', '0', ')', '-', '_', '=', '+', '[', ']', '{', '}', '\\', '|', '\'', '"', 'enter', 'shift'],
  'Thumbs': [' ']
};

const generateSentence = (wordCount = 35) => {
  return Array.from({ length: wordCount }, () => WORD_LIST[Math.floor(Math.random() * WORD_LIST.length)]).join(" ");
};

export default function TypingSandbox() {
  // Target Sentence State
  const [targetSentence, setTargetSentence] = useState("");

  // Welcome Screen State
  const [userName, setUserName] = useState("");
  const [nameInput, setNameInput] = useState("");
  const [isInitializing, setIsInitializing] = useState(true);

  // App View State
  const [activeTab, setActiveTab] = useState<"practice" | "metrics" | "refiner">("practice");
  const [history, setHistory] = useState<any[]>([]);
  const [metricsView, setMetricsView] = useState<"cumulative" | "individual">("cumulative");
  const [selectedSessionId, setSelectedSessionId] = useState<string | null>(null);
  
  // Modal State
  const [showLogoutModal, setShowLogoutModal] = useState(false);

  // Game State
  const [input, setInput] = useState("");
  const [isFocused, setIsFocused] = useState(true);
  const [stats, setStats] = useState({ typed: 0, mistakes: 0 });
  
  // Time & Metric States
  const [startTime, setStartTime] = useState<number | null>(null);
  const [endTime, setEndTime] = useState<number | null>(null);
  const [currentTime, setCurrentTime] = useState<number>(Date.now());

  // Blind Mode State
  const [isBlindMode, setIsBlindMode] = useState(false);
  const [flashError, setFlashError] = useState(false);

  // AI Refiner State
  const [refineText, setRefineText] = useState("");
  const [refineTone, setRefineTone] = useState("Professional");
  const [refineLoading, setRefineLoading] = useState(false);
  const [refineResult, setRefineResult] = useState<{refinedText: string, improvements: string} | null>(null);
  const [refineHistory, setRefineHistory] = useState<any[]>([]);

  // AI Coach State
  const [loadingCoachId, setLoadingCoachId] = useState<string | null>(null);

  const inputRef = useRef<HTMLInputElement>(null);
  const stateRef = useRef({ 
    input: "", 
    typed: 0, 
    mistakes: 0,
    backspaceCount: 0,
    missedCharacters: {} as Record<string, number>,
    mistakeIndices: new Set<number>()
  });
  const timeRef = useRef({ start: null as number | null, end: null as number | null });

  // Initialization & Auto-Login
  useEffect(() => {
    if (typeof window !== "undefined") {
      const storedUser = localStorage.getItem("current_user");
      if (storedUser) setUserName(storedUser);
    }
    setTargetSentence(generateSentence(35));
    setIsInitializing(false);
  }, []);

  // Auto-focus the hidden input when the user logs in and visits the practice tab
  useEffect(() => {
    if (userName && activeTab === "practice") {
      inputRef.current?.focus();
    }
  }, [userName, activeTab]);

  // Fetch History when Metrics or Refiner tab is active
  useEffect(() => {
    if (typeof window === "undefined") return;
    if (activeTab === "metrics" && userName) {
      const key = `typing_history_${userName}`;
      const stored = localStorage.getItem(key);
      if (stored) {
        let parsed = JSON.parse(stored);
        let needsMigration = false;
        
        // Patch legacy items from earlier subtasks missing an 'id'
        parsed = parsed.map((item: any, index: number) => {
          if (!item.id) {
            needsMigration = true;
            return { ...item, id: `legacy_${item.timestamp || index}` };
          }
          return item;
        });
        
        // Fix corrupted duplicate AI analyses from the old undefined ID bug
        const seenAnalyses = new Set();
        for (let i = parsed.length - 1; i >= 0; i--) {
          const item = parsed[i];
          if (item.aiAnalysis) {
            const practiceStr = item.aiAnalysis.practiceSentence;
            if (seenAnalyses.has(practiceStr)) {
              needsMigration = true;
              delete item.aiAnalysis; // clear the corrupted duplicate from older sessions
            } else {
              seenAnalyses.add(practiceStr);
            }
          }
        }
        
        if (needsMigration) localStorage.setItem(key, JSON.stringify(parsed));
        setHistory(parsed);
      } else {
        setHistory([]);
      }
    }
    if (activeTab === "refiner" && userName) {
      const key = `refine_history_${userName}`;
      const stored = localStorage.getItem(key);
      if (stored) {
        setRefineHistory(JSON.parse(stored));
      } else {
        setRefineHistory([]);
      }
    }
  }, [activeTab, userName]);

  // Set default selected session when history loads
  useEffect(() => {
    if (history.length > 0 && !selectedSessionId) {
      setSelectedSessionId(history[history.length - 1].id);
    }
  }, [history, selectedSessionId]);

  // Timer Interval for live metrics UI updates
  useEffect(() => {
    let interval: NodeJS.Timeout;
    if (startTime && !endTime) {
      interval = setInterval(() => setCurrentTime(Date.now()), 500);
    }
    return () => clearInterval(interval);
  }, [startTime, endTime]);

  // Handle Keystrokes logically and calculate exact mistakes
  const handleNewChar = (char: string) => {
    const { input: currentInput, typed, mistakes } = stateRef.current;
    if (!targetSentence || currentInput.length >= targetSentence.length) return;
    
    const isMistake = char !== targetSentence[currentInput.length];
    
    if (isMistake) {
      const expectedChar = targetSentence[currentInput.length];
      const newMissed = { ...stateRef.current.missedCharacters };
      newMissed[expectedChar] = (newMissed[expectedChar] || 0) + 1;
      stateRef.current.missedCharacters = newMissed;
      stateRef.current.mistakeIndices.add(currentInput.length);

      if (isBlindMode) {
        setFlashError(true);
        setTimeout(() => setFlashError(false), 150);
      }
    }
    
    stateRef.current = {
      ...stateRef.current,
      input: currentInput + char,
      typed: typed + 1,
      mistakes: mistakes + (isMistake ? 1 : 0)
    };
    
    setInput(stateRef.current.input);
    setStats({ typed: stateRef.current.typed, mistakes: stateRef.current.mistakes });
    
    if (!timeRef.current.start) {
      const now = Date.now();
      timeRef.current.start = now;
      setStartTime(now);
    }
    
    if (stateRef.current.input.length === targetSentence.length) {
      const now = Date.now();
      timeRef.current.end = now;
      setEndTime(now);
    }
  };

  // Handle global key presses when out of focus to capture the first lost keystroke
  useEffect(() => {
    const handleGlobalKeyDown = (e: KeyboardEvent) => {
      if (!isFocused && userName && activeTab === "practice") {
        inputRef.current?.focus();
        
        if (e.key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey) {
          e.preventDefault();
          handleNewChar(e.key);
        }
      }
    };

    document.addEventListener("keydown", handleGlobalKeyDown);
    return () => document.removeEventListener("keydown", handleGlobalKeyDown);
  }, [isFocused, userName, activeTab]);

  // Live Metrics Calculations
  const timeElapsed = startTime ? ((endTime || currentTime) - startTime) / 1000 : 0;
  
  let correctChars = 0;
  for (let i = 0; i < input.length; i++) {
    if (input[i] === targetSentence[i]) correctChars++;
  }
  
  const wpm = timeElapsed > 0 ? Math.round((correctChars / 5) / (timeElapsed / 60)) : 0;
  const accuracy = stats.typed > 0 ? Math.round((correctChars / stats.typed) * 100) : 100;
  const wordsTyped = input.trim().split(/\s+/).filter(w => w.length > 0).length || 1;
  const errorDensity = (stats.mistakes / wordsTyped) * 10;

  // Save to LocalStorage on Finish
  useEffect(() => {
    if (typeof window === "undefined") return;
    if (endTime && userName) {
      // Calculate failed words based on mistake indices
      const words = targetSentence.split(" ");
      const failedWords = [];
      let charIndex = 0;
      for (const word of words) {
        let wordFailed = false;
        for (let i = 0; i < word.length; i++) {
          if (stateRef.current.mistakeIndices.has(charIndex + i)) {
            wordFailed = true;
          }
        }
        if (wordFailed) failedWords.push(word);
        charIndex += word.length + 1; // +1 for the space
      }

      const key = `typing_history_${userName}`;
      const existing = JSON.parse(localStorage.getItem(key) || "[]");
      const id = typeof crypto !== 'undefined' && crypto.randomUUID ? crypto.randomUUID() : Date.now().toString();

      existing.push({
        id,
        wpm,
        accuracy,
        errorDensity: Number(errorDensity.toFixed(2)),
        timestamp: Date.now(),
        backspaceCount: stateRef.current.backspaceCount,
        missedCharacters: stateRef.current.missedCharacters,
        failedWords: Array.from(new Set(failedWords)),
        isBlindMode
      });
      localStorage.setItem(key, JSON.stringify(existing));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [endTime]); // specifically tracking endTime to trigger save

  const handleAskCoach = async (sessionData: any) => {
    setLoadingCoachId(sessionData.id);

    // Calculate Finger Mapping Matrix
    const fingerWeakness: Record<string, number> = {};
    let totalMisses = 0;

    if (sessionData.missedCharacters) {
      Object.entries(sessionData.missedCharacters).forEach(([char, count]) => {
        const lowerChar = char.toLowerCase();
        const misses = count as number;
        totalMisses += misses;
        for (const [finger, keys] of Object.entries(FINGER_MAP)) {
          if (keys.includes(lowerChar)) {
            fingerWeakness[finger] = (fingerWeakness[finger] || 0) + misses;
            break;
          }
        }
      });
    }

    const fingerWeaknessMatrix = totalMisses > 0 
      ? Object.fromEntries(Object.entries(fingerWeakness).map(([finger, count]) => [finger, `${Math.round((count / totalMisses) * 100)}%`]))
      : {};

    const payloadData = {
      ...sessionData,
      fingerWeaknessMatrix
    };

    try {
      const res = await fetch('/api/ai-hub', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ mode: 'coach', sessionData: payloadData })
      });
      const data = await res.json();
      if (data.error) throw new Error(data.error);
      
      const updatedHistory = history.map(h => h.id === sessionData.id ? { ...h, aiAnalysis: data } : h);
      setHistory(updatedHistory);
      if (typeof window !== "undefined") {
        localStorage.setItem(`typing_history_${userName}`, JSON.stringify(updatedHistory));
      }
    } catch (error) {
      console.error(error);
      alert('Error asking coach. Make sure AI_API_KEY is set in your environment.');
    } finally {
      setLoadingCoachId(null);
    }
  };

  const handleRefine = async () => {
    if (!refineText.trim()) return;
    setRefineLoading(true);
    setRefineResult(null);
    try {
      const res = await fetch('/api/ai-hub', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ mode: 'refine', text: refineText, tone: refineTone })
      });
      const data = await res.json();
      if (data.error) throw new Error(data.error);
      
      const newHistoryItem = {
        id: typeof crypto !== 'undefined' && crypto.randomUUID ? crypto.randomUUID() : Date.now().toString(),
        originalText: refineText,
        refinedText: data.refinedText,
        tone: refineTone,
        improvements: data.improvements,
        timestamp: Date.now()
      };
      const newHistory = [newHistoryItem, ...refineHistory];
      setRefineHistory(newHistory);
      if (typeof window !== "undefined") {
        localStorage.setItem(`refine_history_${userName}`, JSON.stringify(newHistory));
      }

      setRefineResult(data);
    } catch (error) {
      console.error(error);
      alert('Error refining text. Make sure AI_API_KEY is set in your environment.');
    } finally {
      setRefineLoading(false);
    }
  };

  const handleReset = (customSentence?: string | any) => {
    stateRef.current = { 
      input: "", 
      typed: 0, 
      mistakes: 0,
      backspaceCount: 0,
      missedCharacters: {},
      mistakeIndices: new Set()
    };
    timeRef.current = { start: null, end: null };
    if (inputRef.current) {
      inputRef.current.value = ""; // Force clear native value to prevent onChange restoration
    }
    setInput("");
    setStats({ typed: 0, mistakes: 0 });
    setStartTime(null);
    setEndTime(null);
    setCurrentTime(Date.now());
    if (typeof customSentence === 'string' && customSentence.trim().length > 0) {
      setTargetSentence(customSentence);
    } else {
      setTargetSentence(generateSentence(35));
    }
    setIsFocused(true);
    setFlashError(false);
    setTimeout(() => inputRef.current?.focus(), 0);
  };

  const handleLogoutClick = () => {
    setShowLogoutModal(true);
  };

  const handleConfirmLogout = (wipeData: boolean) => {
    if (typeof window !== "undefined") {
      if (wipeData && userName) {
        localStorage.removeItem(`typing_history_${userName}`);
        localStorage.removeItem(`refine_history_${userName}`);
      }
      localStorage.removeItem("current_user");
    }
    setUserName("");
    setNameInput("");
    setActiveTab("practice");
    setShowLogoutModal(false);
    handleReset();
  };

  // Render Loading Screen while checking LocalStorage
  if (isInitializing) {
    return (
      <main className="min-h-screen bg-[linear-gradient(to_right,#e9d5ff,#bfdbfe,#fef08a,#cbd5e1,#e9d5ff)] bg-[size:400%_400%] animate-flow flex items-center justify-center font-sans">
        <div className="animate-pulse text-slate-500 font-semibold text-lg">Loading...</div>
      </main>
    );
  }

  // Metrics Calculations
  const avgWpm = history.length ? Math.round(history.reduce((acc, curr) => acc + curr.wpm, 0) / history.length) : 0;
  const bestWpm = history.length ? Math.max(...history.map(h => h.wpm)) : 0;
  const avgError = history.length ? (history.reduce((acc, curr) => acc + curr.errorDensity, 0) / history.length).toFixed(1) : "0.0";
  const chartData = history.slice(-10).map((h, i) => ({
    name: `S${Math.max(0, history.length - 10) + i + 1}`,
    wpm: h.wpm,
    errorDensity: h.errorDensity
  }));

  // Render Welcome Screen if not logged in
  if (!userName) {
    return (
      <main className="min-h-screen bg-[linear-gradient(to_right,#e9d5ff,#bfdbfe,#fef08a,#cbd5e1,#e9d5ff)] bg-[size:400%_400%] animate-flow flex flex-col items-center justify-center p-8 font-sans relative">
        <div className="bg-white p-10 sm:p-14 rounded-3xl shadow-2xl ring-1 ring-black/5 flex flex-col items-center max-w-md w-full text-center">
          <h1 className="text-3xl font-bold mb-4 text-slate-800">TypeForge</h1>
          <p className="text-slate-500 mb-8">Enter your name to start training</p>
          <form 
            className="w-full flex flex-col gap-4"
            onSubmit={(e) => {
              e.preventDefault();
              if (nameInput.trim()) {
                const name = nameInput.trim();
                setUserName(name);
                if (typeof window !== "undefined") {
                  localStorage.setItem("current_user", name);
                }
              }
            }}
          >
            <input 
              type="text" 
              value={nameInput}
              onChange={e => setNameInput(e.target.value)}
              placeholder="Your Name"
              className="w-full px-4 py-3 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-indigo-500 transition-all text-lg text-slate-800"
              autoFocus
            />
            <button 
              type="submit"
              className="w-full bg-slate-800 text-white font-semibold py-3 rounded-xl hover:bg-slate-700 transition-colors shadow-md"
            >
              Start Training
            </button>
          </form>
        </div>
      </main>
    );
  }

  return (
    <div className="min-h-screen bg-[linear-gradient(to_right,#e9d5ff,#bfdbfe,#fef08a,#cbd5e1,#e9d5ff)] bg-[size:400%_400%] animate-flow text-slate-800 flex flex-col font-mono relative">
      
      {/* Top Navigation Bar */}
      <header className="bg-white/70 backdrop-blur-md shadow-sm border-b border-white/40 px-6 py-4 flex items-center justify-between sticky top-0 z-50 font-sans">
        <div className="font-bold text-xl text-slate-800 flex items-center gap-2">
          <span className="bg-gradient-to-r from-indigo-500 to-teal-400 bg-clip-text text-transparent">TypeForge</span>
          <span className="hidden sm:inline-block text-slate-400 text-xs font-medium border border-slate-200 rounded-md px-1.5 py-0.5">AI Based Text Skill Enhancer</span>
        </div>
        
        <nav className="flex gap-2 bg-slate-100/50 p-1 rounded-xl shadow-inner border border-slate-200/50">
          {(["practice", "metrics", "refiner"] as const).map((tab) => (
            <button
              key={tab}
              onClick={() => setActiveTab(tab)}
              className={`px-4 py-2 rounded-lg text-sm font-semibold transition-all ${
                activeTab === tab 
                  ? "bg-white text-indigo-600 shadow-sm ring-1 ring-black/5" 
                  : "text-slate-500 hover:text-slate-700 hover:bg-slate-200/50"
              }`}
            >
              {tab === "practice" && "Typing Practice"}
              {tab === "metrics" && "My Metrics"}
              {tab === "refiner" && "AI Refiner"}
            </button>
          ))}
        </nav>

        <div className="flex items-center gap-4">
          <span className="text-sm font-medium text-slate-600">Welcome, <span className="text-slate-900 font-bold">{userName}</span>!</span>
          <button 
            onClick={handleLogoutClick}
            className="flex items-center gap-1 text-sm font-semibold text-rose-500 hover:text-rose-600 bg-rose-50 hover:bg-rose-100 px-3 py-1.5 rounded-lg transition-colors"
          >
            <LogOut size={16} />
            Log Out
          </button>
        </div>
      </header>

      {/* Main Content Area */}
      <main className="flex-grow flex flex-col items-center justify-center p-8 relative">
        
        {activeTab === "practice" && (
          <>
            {/* Blind Mode Toggle */}
            <div className="max-w-3xl w-full flex justify-end mb-4 relative z-10">
              <div className="relative group flex items-center gap-2">
                <button
                  onClick={() => !startTime && setIsBlindMode(!isBlindMode)}
                  disabled={!!startTime}
                  onMouseDown={(e) => e.preventDefault()}
                  className={`flex items-center gap-2 px-4 py-2 rounded-full text-sm font-semibold transition-all border ${
                    isBlindMode ? "bg-slate-800 text-white border-slate-800 shadow-md" : "bg-white text-slate-500 border-slate-200 hover:bg-slate-50"
                  } ${!!startTime ? "opacity-50 cursor-not-allowed" : ""}`}
                >
                  <EyeOff size={16} />
                  Blind Mode
                </button>
                <div className="absolute bottom-full mb-2 right-0 w-64 bg-slate-800 text-slate-200 text-xs rounded-lg p-3 opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none shadow-xl">
                  Hides your typed text. The screen flashes red on a mistake. Forces pure tactile reliance.
                </div>
              </div>
            </div>

            {/* Typing Area Container */}
            <div
              className={`max-w-3xl w-full p-10 sm:p-14 rounded-3xl shadow-2xl ring-1 text-2xl leading-relaxed relative cursor-text outline-none transition-all duration-150 ease-out ${
                flashError ? "bg-rose-50 ring-rose-500 scale-[0.99]" : "bg-white ring-black/5 scale-100"
              } ${!isFocused ? "blur-[2px] opacity-60 scale-[0.98]" : ""}`}
              onClick={() => inputRef.current?.focus()}
            >
              {/* Personalized Header & Live Stats */}
              <div className="mb-8 flex flex-col sm:flex-row justify-between items-start sm:items-end gap-4 border-b border-slate-100 pb-6 font-sans">
                <div>
                  <h2 className="text-xl font-bold text-slate-800 mb-1">Welcome back, {userName}!</h2>
                  <p className="text-sm text-slate-500">Ready to train?</p>
                </div>
          
                <div className="flex gap-4 text-sm font-semibold text-slate-600 bg-slate-50 px-4 py-2 rounded-xl border border-slate-100 shadow-inner">
                  <div className="flex flex-col items-center min-w-[3rem]">
                    <span className="text-xs text-slate-400 uppercase tracking-wider">WPM</span>
                    <span className="text-indigo-600 text-lg">{wpm}</span>
                  </div>
                  <div className="w-px bg-slate-200"></div>
                  <div className="flex flex-col items-center min-w-[3rem]">
                    <span className="text-xs text-slate-400 uppercase tracking-wider">ACC</span>
                    <span className="text-teal-600 text-lg">{accuracy}%</span>
                  </div>
                  <div className="w-px bg-slate-200"></div>
                  <div className="flex flex-col items-center min-w-[3rem]">
                    <span className="text-xs text-slate-400 uppercase tracking-wider">ERR</span>
                    <span className="text-rose-600 text-lg">{errorDensity.toFixed(1)}</span>
                  </div>
                </div>
              </div>

              <div className="font-medium whitespace-pre-wrap select-none">
            {targetSentence.split("").map((char, index) => {
                  const typedChar = index < input.length ? input[index] : undefined;
                  let colorClass = "text-gray-400"; // Untyped state (gray)

                  if (!isBlindMode && typedChar !== undefined) {
                    colorClass = typedChar === char 
                      ? "text-black" 
                      : "text-rose-500 bg-rose-500/10 rounded-sm"; // Add slight red bg for errors (helpful for missed spaces)
                  }

                  return (
                    <span key={index} className={`${colorClass} relative`}>
                      {/* Caret indicating current typing position */}
                      {!isBlindMode && index === input.length && (
                        <span className="absolute left-0 top-1 bottom-1 w-[2px] bg-indigo-500 animate-pulse" />
                      )}
                      {char}
                    </span>
                  );
                })}
                
                {/* Caret at the very end of the sentence */}
                {!isBlindMode && targetSentence.length > 0 && input.length === targetSentence.length && (
                  <span className="relative">
                    <span className="absolute left-0 top-1 bottom-1 w-[2px] bg-indigo-500 animate-pulse" />
                  </span>
                )}
              </div>
            </div>

            {/* Reset Button */}
            <button
              onClick={() => handleReset()}
              onMouseDown={(e) => e.preventDefault()}
              className="mt-16 text-slate-400 hover:text-slate-800 transition-all flex items-center gap-2 px-6 py-3 rounded-full hover:bg-white/40 shadow-sm backdrop-blur-sm ring-1 ring-slate-900/5 hover:scale-105"
            >
              <RotateCcw size={20} />
              <span>Reset</span>
            </button>

            {/* Hidden Input field for mobile/desktop native keyboard capture */}
            <input
              ref={inputRef}
              type="text"
              className="opacity-0 absolute inset-0 -z-10"
              value={input}
              onFocus={() => setIsFocused(true)}
              onBlur={() => setIsFocused(false)}
              onChange={(e) => {
                const val = e.target.value;
                const currentInput = stateRef.current.input;
                
                if (!targetSentence || val.length > targetSentence.length) return;
                
                if (val.length > currentInput.length) {
                  const newChars = val.slice(currentInput.length);
                  for (const char of newChars) {
                    handleNewChar(char);
                  }
                } else {
                  // Natively handle backspace without counting it as a new error
                  if (val.length < currentInput.length) {
                    stateRef.current.backspaceCount += (currentInput.length - val.length);
                  }
                  stateRef.current.input = val;
                  setInput(val);
                }
              }}
              autoComplete="off"
              autoCorrect="off"
              autoCapitalize="off"
              spellCheck={false}
            />
          </>
        )}

        {/* Placeholders for Subtasks 2/3 */}
        {activeTab === "metrics" && (
          <div className="max-w-4xl w-full bg-white p-10 sm:p-14 rounded-3xl shadow-2xl ring-1 ring-black/5 flex flex-col items-center font-sans">
            <div className="w-full flex flex-col sm:flex-row justify-between items-center mb-8 gap-4">
              <h2 className="text-3xl font-bold text-slate-800">My Metrics</h2>
              <div className="flex gap-1 bg-slate-100 p-1 rounded-xl shadow-inner border border-slate-200 w-full sm:w-auto">
                <button 
                  onClick={() => setMetricsView("cumulative")} 
                  className={`flex-1 sm:flex-none px-4 py-2 rounded-lg text-sm font-semibold transition-all ${metricsView === 'cumulative' ? 'bg-white text-indigo-600 shadow-sm ring-1 ring-black/5' : 'text-slate-500 hover:text-slate-700'}`}
                >
                  Cumulative
                </button>
                <button 
                  onClick={() => setMetricsView("individual")} 
                  className={`flex-1 sm:flex-none px-4 py-2 rounded-lg text-sm font-semibold transition-all ${metricsView === 'individual' ? 'bg-white text-indigo-600 shadow-sm ring-1 ring-black/5' : 'text-slate-500 hover:text-slate-700'}`}
                >
                  Individual Run
                </button>
              </div>
            </div>
            
            {history.length === 0 ? (
              <p className="text-lg text-slate-500 my-10 text-center">No training data found yet. Head over to Typing Practice to complete your first run!</p>
            ) : metricsView === "cumulative" ? (
              <div className="w-full flex flex-col gap-8">
                {/* Quick Stats Cards */}
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4 w-full">
                  <div className="bg-slate-50 border border-slate-100 p-6 rounded-2xl flex flex-col items-center shadow-sm">
                    <span className="text-xs font-semibold text-slate-400 uppercase tracking-wider mb-2 text-center">Lifetime Avg WPM</span>
                    <span className="text-4xl font-bold text-indigo-600">{avgWpm}</span>
                  </div>
                  <div className="bg-slate-50 border border-slate-100 p-6 rounded-2xl flex flex-col items-center shadow-sm">
                    <span className="text-xs font-semibold text-slate-400 uppercase tracking-wider mb-2 text-center">Best WPM Score</span>
                    <span className="text-4xl font-bold text-teal-600">{bestWpm}</span>
                  </div>
                  <div className="bg-slate-50 border border-slate-100 p-6 rounded-2xl flex flex-col items-center shadow-sm">
                    <span className="text-xs font-semibold text-slate-400 uppercase tracking-wider mb-2 text-center">Avg Error Density</span>
                    <span className="text-4xl font-bold text-rose-600">{avgError}</span>
                  </div>
                </div>

                {/* Progress Chart */}
                <div className="w-full h-80 bg-slate-50 border border-slate-100 p-6 rounded-2xl shadow-sm flex flex-col">
                  <span className="text-sm font-semibold text-slate-500 mb-4 text-center">Recent Progress (Last 10 Sessions)</span>
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={chartData}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#cbd5e1" vertical={false} />
                      <XAxis dataKey="name" stroke="#94a3b8" fontSize={12} tickLine={false} axisLine={false} />
                      <YAxis yAxisId="left" stroke="#6366f1" fontSize={12} tickLine={false} axisLine={false} />
                      <YAxis yAxisId="right" orientation="right" stroke="#f43f5e" fontSize={12} tickLine={false} axisLine={false} />
                      <Tooltip contentStyle={{ borderRadius: '12px', border: 'none', boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)' }} />
                      <Legend wrapperStyle={{ fontSize: '12px' }} />
                      <Line yAxisId="left" type="monotone" dataKey="wpm" name="WPM" stroke="#6366f1" strokeWidth={3} dot={{ r: 4, strokeWidth: 2 }} activeDot={{ r: 6 }} />
                      <Line yAxisId="right" type="monotone" dataKey="errorDensity" name="Error Density" stroke="#f43f5e" strokeWidth={3} dot={{ r: 4, strokeWidth: 2 }} activeDot={{ r: 6 }} />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              </div>
            ) : (
              (() => {
                const session = history.find(h => h.id === selectedSessionId) || history[history.length - 1];
                const missChartData = session.missedCharacters 
                   ? Object.entries(session.missedCharacters).map(([char, count]) => ({ char: char === ' ' ? 'Space' : char, count })).sort((a,b) => (b.count as number) - (a.count as number))
                   : [];
                
                const fingerPercentages: Record<string, number> = {};
                let totalMisses = 0;
                if (session.missedCharacters) {
                  const tempWeakness: Record<string, number> = {};
                  Object.entries(session.missedCharacters).forEach(([char, count]) => {
                    const lowerChar = char.toLowerCase();
                    totalMisses += count as number;
                    for (const [finger, keys] of Object.entries(FINGER_MAP)) {
                      if (keys.includes(lowerChar)) {
                        tempWeakness[finger] = (tempWeakness[finger] || 0) + (count as number);
                        break;
                      }
                    }
                  });
                  if (totalMisses > 0) {
                    Object.entries(tempWeakness).forEach(([finger, count]) => {
                      fingerPercentages[finger] = Math.round((count / totalMisses) * 100);
                    });
                  }
                }

                const handLayout = [
                  { name: 'Left Pinky', height: 'h-24', label: 'L. Pinky' },
                  { name: 'Left Ring', height: 'h-32', label: 'L. Ring' },
                  { name: 'Left Middle', height: 'h-40', label: 'L. Mid' },
                  { name: 'Left Index', height: 'h-32', label: 'L. Index' },
                  { name: 'Thumbs', height: 'h-20', label: 'Thumbs' },
                  { name: 'Right Index', height: 'h-32', label: 'R. Index' },
                  { name: 'Right Middle', height: 'h-40', label: 'R. Mid' },
                  { name: 'Right Ring', height: 'h-32', label: 'R. Ring' },
                  { name: 'Right Pinky', height: 'h-24', label: 'R. Pinky' },
                ];

                const renderFinger = (finger: {name: string, height: string, label: string}, widthClass = "w-10 sm:w-14") => {
                  const percent = fingerPercentages[finger.name] || 0;
                  let colorClass = "bg-white border-slate-200 text-slate-400";
                  if (percent > 0) colorClass = "bg-amber-50 border-amber-200 text-amber-700";
                  if (percent >= 15) colorClass = "bg-orange-100 border-orange-300 text-orange-700 shadow-sm";
                  if (percent >= 30) colorClass = "bg-rose-500 border-rose-600 text-white shadow-md font-bold scale-105 origin-bottom transition-transform z-10";

                  return (
                    <div key={finger.name} className={`flex flex-col items-center justify-start ${widthClass} ${finger.height} rounded-t-full border-t border-l border-r border-b ${colorClass} pt-3 sm:pt-4`}>
                      <span className="text-[9px] sm:text-[10px] leading-tight text-center px-1 opacity-80 uppercase tracking-tighter hidden sm:block">{finger.label}</span>
                      <span className="text-[9px] leading-tight text-center px-1 opacity-80 uppercase tracking-tighter sm:hidden">{finger.label.split(' ')[1] || finger.label}</span>
                      <span className="text-xs sm:text-base mt-0.5 sm:mt-1">{percent}%</span>
                    </div>
                  );
                };

                return (
                  <div key={session.id} className="w-full flex flex-col gap-8">
                    <div className="flex flex-col sm:flex-row justify-between items-center bg-slate-50 p-4 rounded-xl border border-slate-100 shadow-sm gap-4">
                      <div className="flex items-center gap-3">
                        <span className="font-semibold text-slate-600">Select Session:</span>
                        {session.isBlindMode && (
                          <span className="bg-slate-700 text-slate-200 px-3 py-1 rounded-full text-xs font-bold flex items-center gap-1 shadow-sm">
                            <EyeOff size={12} /> Blind Run
                          </span>
                        )}
                      </div>
                      <select 
                        value={session.id} 
                        onChange={(e) => setSelectedSessionId(e.target.value)}
                        className="bg-white border border-slate-200 text-slate-700 rounded-lg px-4 py-2 outline-none focus:ring-2 focus:ring-indigo-500 w-full sm:w-auto"
                      >
                        {[...history].reverse().map((h, i) => (
                          <option key={h.id} value={h.id}>
                            Session {history.length - i} - {new Date(h.timestamp).toLocaleString()}
                          </option>
                        ))}
                      </select>
                    </div>
                    
                    <div className="grid grid-cols-2 md:grid-cols-4 gap-4 w-full">
                      <div className="bg-slate-50 border border-slate-100 p-6 rounded-2xl flex flex-col items-center shadow-sm">
                        <span className="text-xs font-semibold text-slate-400 uppercase tracking-wider mb-2">WPM</span>
                        <span className="text-3xl font-bold text-indigo-600">{session.wpm}</span>
                      </div>
                      <div className="bg-slate-50 border border-slate-100 p-6 rounded-2xl flex flex-col items-center shadow-sm">
                        <span className="text-xs font-semibold text-slate-400 uppercase tracking-wider mb-2">Accuracy</span>
                        <span className="text-3xl font-bold text-teal-600">{session.accuracy}%</span>
                      </div>
                      <div className="bg-slate-50 border border-slate-100 p-6 rounded-2xl flex flex-col items-center shadow-sm">
                        <span className="text-xs font-semibold text-slate-400 uppercase tracking-wider mb-2">Backspaces</span>
                        <span className="text-3xl font-bold text-amber-500">{session.backspaceCount || 0}</span>
                      </div>
                      <div className="bg-slate-50 border border-slate-100 p-6 rounded-2xl flex flex-col items-center shadow-sm">
                        <span className="text-xs font-semibold text-slate-400 uppercase tracking-wider mb-2 text-center">Failed Words</span>
                        <span className="text-3xl font-bold text-rose-600">{session.failedWords?.length || 0}</span>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6 w-full">
                      <div className="bg-slate-50 border border-slate-100 p-6 rounded-2xl shadow-sm flex flex-col h-[300px]">
                        <span className="text-sm font-semibold text-slate-500 mb-4 text-center">Missed Characters Breakdown</span>
                        {missChartData.length > 0 ? (
                          <ResponsiveContainer width="100%" height="100%">
                            <BarChart data={missChartData}>
                              <CartesianGrid strokeDasharray="3 3" stroke="#cbd5e1" vertical={false} />
                              <XAxis dataKey="char" stroke="#94a3b8" fontSize={12} tickLine={false} axisLine={false} />
                              <YAxis stroke="#94a3b8" fontSize={12} tickLine={false} axisLine={false} allowDecimals={false} />
                              <Tooltip cursor={{ fill: '#e2e8f0' }} contentStyle={{ borderRadius: '12px', border: 'none', boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)' }} />
                              <Bar dataKey="count" name="Misses" fill="#f43f5e" radius={[4, 4, 0, 0]} />
                            </BarChart>
                          </ResponsiveContainer>
                        ) : (
                          <div className="flex-grow flex items-center justify-center text-slate-400 text-sm">No characters missed! Perfect run.</div>
                        )}
                      </div>
                      <div className="bg-slate-50 border border-slate-100 p-6 rounded-2xl shadow-sm flex flex-col h-[300px]">
                        <span className="text-sm font-semibold text-slate-500 mb-4 text-center">Words to Practice</span>
                        {session.failedWords && session.failedWords.length > 0 ? (
                          <div className="flex flex-wrap content-start gap-2 overflow-y-auto pr-2 custom-scrollbar flex-grow">
                            {session.failedWords.map((word: string, i: number) => (
                              <span key={i} className="bg-rose-100 text-rose-700 px-3 py-1.5 rounded-lg text-sm font-medium border border-rose-200">
                                {word}
                              </span>
                            ))}
                          </div>
                        ) : (
                          <div className="flex-grow flex items-center justify-center text-slate-400 text-sm text-center px-4">You typed every word perfectly. Great job!</div>
                        )}
                      </div>
                    </div>

                    {/* Finger Weakness Heatmap */}
                    <div className="w-full bg-slate-50 border border-slate-100 p-6 rounded-2xl shadow-sm flex flex-col mt-2">
                      <span className="text-sm font-semibold text-slate-500 mb-6 text-center">Biomechanical Finger Weakness</span>
                      <div className="flex justify-center items-end gap-1 sm:gap-2 h-44 pb-4 overflow-x-auto custom-scrollbar">
                        {handLayout.slice(0, 4).map(finger => renderFinger(finger))}
                        <div className="px-2 sm:px-6 flex items-end">
                          {renderFinger(handLayout[4], "w-16 sm:w-24")}
                        </div>
                        {handLayout.slice(5).map(finger => renderFinger(finger))}
                      </div>
                    </div>

                    {/* AI Coach Section */}
                    <div className="w-full bg-indigo-50 border border-indigo-100 p-6 rounded-2xl shadow-sm flex flex-col mt-4">
                      <div className="flex flex-col sm:flex-row justify-between items-center gap-4">
                        <div className="flex flex-col text-center sm:text-left">
                          <span className="text-lg font-bold text-indigo-900">Ask AI Coach</span>
                          <span className="text-sm text-indigo-700">Get personalized feedback and a custom practice sentence based on this run.</span>
                        </div>
                        <button 
                          onClick={() => handleAskCoach(session)}
                          disabled={loadingCoachId === session.id || !!session.aiAnalysis}
                          className="bg-indigo-600 hover:bg-indigo-700 text-white font-semibold px-6 py-2 rounded-lg transition-colors shadow-md disabled:opacity-50 whitespace-nowrap"
                        >
                          {session.aiAnalysis ? "Analysis Cached" : loadingCoachId === session.id ? "Analyzing..." : "Analyze Run"}
                        </button>
                      </div>
                      
                      {session.aiAnalysis && (
                        <div className="mt-6 flex flex-col gap-4 border-t border-indigo-200 pt-6">
                          <div>
                            <span className="text-xs font-semibold text-indigo-500 uppercase tracking-wider mb-2 block">Coach Analysis</span>
                            <p className="text-indigo-900 whitespace-pre-wrap text-sm">{session.aiAnalysis.analysis}</p>
                          </div>
                          <div className="bg-white p-4 rounded-xl shadow-sm border border-indigo-100">
                            <span className="text-xs font-semibold text-teal-500 uppercase tracking-wider mb-2 block">Custom Practice Sentence</span>
                            <p className="text-slate-800 font-mono text-lg">{session.aiAnalysis.practiceSentence}</p>
                            <button
                              onClick={() => {
                                setActiveTab("practice");
                                handleReset(session.aiAnalysis.practiceSentence);
                              }}
                              className="mt-4 text-sm font-semibold text-teal-600 hover:text-teal-700 underline"
                            >
                              Practice this sentence now →
                            </button>
                          </div>
                        </div>
                      )}
                    </div>

                  </div>
                );
              })()
            )}
          </div>
        )}

        {activeTab === "refiner" && (
          <div className="max-w-6xl w-full bg-white rounded-3xl shadow-2xl ring-1 ring-black/5 flex flex-col md:flex-row overflow-hidden font-sans min-h-[600px]">
            {/* History Sidebar */}
            <div className="w-full md:w-1/3 bg-slate-50 border-r border-slate-100 p-6 sm:p-8 flex flex-col">
              <div className="flex justify-between items-center mb-6">
                <h3 className="text-xl font-bold text-slate-800">History</h3>
                <button 
                  onClick={() => { setRefineText(""); setRefineResult(null); }}
                  className="text-sm bg-indigo-100 text-indigo-700 px-3 py-1.5 rounded-lg font-medium hover:bg-indigo-200 transition-colors"
                >
                  + New
                </button>
              </div>
              <div className="flex-1 overflow-y-auto custom-scrollbar flex flex-col gap-3 pr-2">
                {refineHistory.length === 0 ? (
                  <p className="text-sm text-slate-500 text-center mt-10">No history yet.</p>
                ) : (
                  refineHistory.map(h => (
                    <button 
                      key={h.id} 
                      onClick={() => {
                        setRefineText(h.originalText);
                        setRefineTone(h.tone);
                        setRefineResult({ refinedText: h.refinedText, improvements: h.improvements });
                      }}
                      className="text-left p-4 rounded-xl border border-slate-200 bg-white hover:border-indigo-300 hover:shadow-sm transition-all flex flex-col gap-2"
                    >
                      <div className="flex justify-between items-start w-full">
                        <span className="text-xs font-semibold text-indigo-600 bg-indigo-50 px-2 py-1 rounded-md">{h.tone}</span>
                        <span className="text-xs text-slate-400">{new Date(h.timestamp).toLocaleDateString()}</span>
                      </div>
                      <p className="text-sm text-slate-600 truncate w-full">{h.originalText}</p>
                    </button>
                  ))
                )}
              </div>
            </div>

            {/* Main Refiner Area */}
            <div className="w-full md:w-2/3 p-10 sm:p-14 flex flex-col">
              <h2 className="text-3xl font-bold text-slate-800 mb-8 w-full text-center">AI Refiner</h2>
              
              <div className="flex flex-col gap-6">
                <textarea
                  value={refineText}
                  onChange={(e) => setRefineText(e.target.value)}
                  placeholder="Enter your rough draft here..."
                  className="w-full h-40 p-4 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500 resize-none text-slate-700"
                />
                
                <div className="flex flex-col sm:flex-row gap-4 items-center justify-between">
                  <div className="flex gap-2 items-center">
                    <span className="font-semibold text-slate-600">Tone:</span>
                    <select 
                      value={refineTone} 
                      onChange={(e) => setRefineTone(e.target.value)}
                      className="bg-white border border-slate-200 text-slate-700 rounded-lg px-4 py-2 outline-none focus:ring-2 focus:ring-indigo-500"
                    >
                      {["Professional", "Casual", "Creative", "Academic"].map(t => (
                        <option key={t} value={t}>{t}</option>
                      ))}
                    </select>
                  </div>
                  
                  <button 
                    onClick={handleRefine}
                    disabled={refineLoading || !refineText.trim()}
                    className="bg-indigo-600 hover:bg-indigo-700 text-white font-semibold px-6 py-2 rounded-lg transition-colors shadow-md disabled:opacity-50 disabled:cursor-not-allowed w-full sm:w-auto"
                  >
                    {refineLoading ? "Enhancing..." : "Enhance Text"}
                  </button>
                </div>

                {refineResult && (
                  <div className="mt-6 flex flex-col gap-4">
                    <div className="bg-indigo-50 p-6 rounded-2xl border border-indigo-100">
                      <span className="text-xs font-semibold text-indigo-400 uppercase tracking-wider mb-2 block">Refined Text</span>
                      <p className="text-slate-800 whitespace-pre-wrap">{refineResult.refinedText}</p>
                    </div>
                    <div className="bg-slate-50 p-6 rounded-2xl border border-slate-200">
                      <span className="text-xs font-semibold text-slate-400 uppercase tracking-wider mb-2 block">Improvements</span>
                      <p className="text-slate-600">{refineResult.improvements}</p>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}
      </main>

      {/* Logout Confirmation Modal */}
      {showLogoutModal && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/50 backdrop-blur-sm font-sans p-4">
          <div className="bg-slate-800 p-8 rounded-3xl shadow-2xl max-w-md w-full border border-slate-700">
            <h3 className="text-2xl font-bold text-white mb-3">Log Out</h3>
            <p className="text-slate-300 mb-8 leading-relaxed">
              Would you like to clear your typing history and metrics from this browser before logging out?
            </p>
            <div className="flex flex-col gap-3">
              <button 
                onClick={() => handleConfirmLogout(true)}
                className="w-full bg-rose-600 hover:bg-rose-700 text-white font-semibold py-3 rounded-xl transition-colors shadow-md"
              >
                Yes, Wipe Data & Logout
              </button>
              <button 
                onClick={() => handleConfirmLogout(false)}
                className="w-full bg-slate-700 hover:bg-slate-600 text-white font-semibold py-3 rounded-xl transition-colors shadow-md"
              >
                No, Just Logout
              </button>
              <button 
                onClick={() => setShowLogoutModal(false)}
                className="w-full mt-2 text-slate-400 hover:text-white font-medium py-2 transition-colors"
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}