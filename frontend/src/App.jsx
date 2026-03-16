import React, { useState, useEffect, useRef } from 'react';
import axios from 'axios';
import { Send, Terminal, Loader2, Globe, Command, AlertCircle, StopCircle } from 'lucide-react';

function App() {
  const [url, setUrl] = useState('');
  const [command, setCommand] = useState('');
  const [isProcessing, setIsProcessing] = useState(false);
  const [isPaused, setIsPaused] = useState(false);
  const [frontendLogs, setFrontendLogs] = useState([{ id: Date.now(), text: "System initialized. Isolated Sandbox ready.", type: "system" }]);
  const [backendLogs, setBackendLogs] = useState([]);
  const [errorMsg, setErrorMsg] = useState('');
  const [finalReport, setFinalReport] = useState(null);
  
  const bottomRef = useRef(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [frontendLogs, backendLogs]);

  useEffect(() => {
    let interval;
    if (isProcessing || isPaused) {
      interval = setInterval(async () => {
        try {
          const res = await axios.get('http://localhost:5000/api/agent/status');
          const data = res.data;
          
          if (data.logs) {
            // we re-map IDs so they appear cleanly below frontend logs
            setBackendLogs(data.logs.map((l, i) => ({ ...l, id: Date.now() + i })));
          }
          if (data.finalReport) {
            setFinalReport(data.finalReport);
          }
          
          if (data.isComplete && isProcessing) {
             setIsProcessing(false);
             setIsPaused(false);
             setFrontendLogs(prev => [...prev, { id: Date.now(), text: `Task complete! Automation loop terminated.`, type: 'success' }]);
          } else if (data.isPaused && !isPaused) {
             setIsProcessing(false);
             setIsPaused(true);
             setFrontendLogs(prev => [...prev, { id: Date.now(), text: `Agent paused.`, type: 'error' }]);
          } else if (!data.isActive && !data.isComplete && !data.isPaused && isProcessing) {
             setIsProcessing(false);
             setIsPaused(false);
             setFrontendLogs(prev => [...prev, { id: Date.now(), text: `Agent session stopped unexpectedly.`, type: 'error' }]);
          }
          
        } catch(e) {
          console.error("Polling error", e);
        }
      }, 1000);
    }
    return () => clearInterval(interval);
  }, [isProcessing, isPaused]);

  const executeCommand = async (e) => {
    e.preventDefault();
    if (!url.trim() || !command.trim()) return;

    setErrorMsg('');
    setBackendLogs([]);
    setFinalReport(null);
    setFrontendLogs([{ id: Date.now(), text: "System initialized. Isolated Sandbox ready.", type: "system" }, { id: Date.now() + 1, text: `Target URL: ${url} | Command: ${command}`, type: 'user' }]);
    setIsProcessing(true);
    setIsPaused(false);

    try {
      const response = await axios.post('http://localhost:5000/api/agent/navigate', {
        url,
        userCommand: command
      });

      if (!response.data?.success) {
        throw new Error(response.data?.error || "Unknown error occurred on the server.");
      }
    } catch (err) {
      const errorMessage = err.response?.data?.error || err.message || "Failed to communicate with agent.";
      setErrorMsg(errorMessage);
      setFrontendLogs(prev => [...prev, { id: Date.now() + 3, text: `Error: ${errorMessage}`, type: 'error' }]);
      setIsProcessing(false);
    }
  };

  const stopAgent = async () => {
    if (!isProcessing) return;
    try {
      setFrontendLogs(prev => [...prev, { id: Date.now(), text: "Sending abort signal to agent...", type: 'system' }]);
      await axios.post('http://localhost:5000/api/agent/stop');
    } catch (err) {
      setFrontendLogs(prev => [...prev, { id: Date.now(), text: "Failed to send abort signal.", type: 'error' }]);
    }
  };

  const resumeAgent = async () => {
    setIsPaused(false);
    setIsProcessing(true);
    setFrontendLogs(prev => [...prev, { id: Date.now(), text: "Resuming agent sequence...", type: 'system' }]);

    try {
      const response = await axios.post('http://localhost:5000/api/agent/resume');
      if (!response.data?.success) {
        throw new Error(response.data?.error || "Unknown error occurred during resume.");
      }
    } catch (err) {
      const errorMessage = err.response?.data?.error || err.message || "Failed to resume agent.";
      setErrorMsg(errorMessage);
      setFrontendLogs(prev => [...prev, { id: Date.now() + 2, text: `Error: ${errorMessage}`, type: 'error' }]);
      setIsProcessing(false);
    }
  };

  return (
    <div className="h-screen w-screen flex flex-col bg-black text-slate-100 font-mono relative overflow-hidden">
      {/* Subtle grid background */}
      <div className="absolute inset-0 bg-[linear-gradient(rgba(255,255,255,0.03)_1px,transparent_1px),linear-gradient(90deg,rgba(255,255,255,0.03)_1px,transparent_1px)] bg-[size:30px_30px] z-0 pointer-events-none"></div>
      
      {/* Header */}
      <header className="relative z-10 flex items-center justify-between px-6 py-4 border-b border-green-500/30 bg-black/80 backdrop-blur-md">
        <div className="flex items-center gap-3">
          <Terminal className="w-6 h-6 text-green-500" />
          <h1 className="text-xl tracking-widest font-bold text-green-500">
            WEB_JARVIS // COMMAND_CENTER
          </h1>
        </div>
        <div className="flex items-center gap-2 text-xs text-green-500/70 uppercase tracking-widest">
          <Globe className="w-4 h-4" /> Sandbox Env Active
        </div>
      </header>

      {/* Main Content Area */}
      <main className="flex-1 relative z-10 flex flex-col p-6 max-w-5xl mx-auto w-full gap-6 overflow-hidden">
        
        {/* Execution Parameters */}
        <div className="shrink-0 border border-green-500/30 bg-black/60 backdrop-blur-sm p-5 shadow-[0_0_15px_rgba(34,197,94,0.1)] flex flex-col gap-4 relative">
          <div className="absolute top-0 left-0 w-full h-[1px] bg-gradient-to-r from-transparent via-green-500/50 to-transparent"></div>
          
          <div className="flex items-center gap-2 mb-1">
            <Command className="w-4 h-4 text-green-500" />
            <h2 className="text-sm font-bold text-green-500 uppercase tracking-widest">Execute Parameters</h2>
          </div>

          {errorMsg && (
            <div className="bg-red-500/10 border border-red-500/30 text-red-500 text-xs p-3 font-mono flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              {errorMsg}
            </div>
          )}

          <form onSubmit={executeCommand} className="flex flex-col gap-4">
            <div className="flex flex-col gap-1">
              <label className="text-[10px] text-green-500/60 uppercase tracking-widest">Target_URL</label>
              <input
                type="url"
                placeholder="https://..."
                value={url}
                onChange={(e) => setUrl(e.target.value)}
                disabled={isProcessing}
                className="bg-black border border-green-500/20 text-green-400 placeholder-green-500/30 px-3 py-2 focus:outline-none focus:border-green-500 transition-colors text-sm font-mono w-full disabled:opacity-50"
                required
              />
            </div>
            <div className="flex flex-col gap-1">
              <label className="text-[10px] text-green-500/60 uppercase tracking-widest">Operation_Directive</label>
              <textarea
                placeholder="Instructions..."
                value={command}
                onChange={(e) => setCommand(e.target.value)}
                disabled={isProcessing}
                className="bg-black border border-green-500/20 text-green-400 placeholder-green-500/30 px-3 py-2 focus:outline-none focus:border-green-500 transition-colors text-sm font-mono w-full min-h-[60px] resize-none disabled:opacity-50"
                required
              />
            </div>

            <div className="flex justify-end mt-2">
              {isPaused ? (
                <button
                  type="button"
                  onClick={resumeAgent}
                  className="bg-yellow-900/40 hover:bg-yellow-900/60 text-yellow-500 border border-yellow-500/50 px-6 py-2 transition-colors flex items-center gap-2 text-xs uppercase tracking-widest font-bold"
                >
                  <Send className="w-4 h-4" /> Continue_Sequence
                </button>
              ) : isProcessing ? (
                <button
                  type="button"
                  onClick={stopAgent}
                  className="bg-red-900/40 hover:bg-red-900/60 text-red-500 border border-red-500/50 px-6 py-2 transition-colors flex items-center gap-2 text-xs uppercase tracking-widest font-bold"
                >
                  <StopCircle className="w-4 h-4" /> Abort_Sequence
                </button>
              ) : (
                <button
                  type="submit"
                  disabled={!url.trim() || !command.trim()}
                  className="bg-green-900/40 hover:bg-green-900/60 disabled:bg-slate-900/40 disabled:text-slate-500 disabled:border-slate-700/50 text-green-400 border border-green-500/50 px-6 py-2 transition-colors flex items-center gap-2 text-xs uppercase tracking-widest font-bold"
                >
                  <Send className="w-4 h-4" /> Run_Sequence
                </button>
              )}
            </div>
          </form>
        </div>

        {/* Mission Report */}
        {finalReport && (
          <div className="shrink-0 border border-cyan-500/50 bg-cyan-950/20 backdrop-blur-sm p-5 shadow-[0_0_20px_rgba(6,182,212,0.2)] flex flex-col gap-3 relative animate-in fade-in slide-in-from-top-4 duration-500">
            <div className="absolute top-0 left-0 w-full h-[1px] bg-gradient-to-r from-transparent via-cyan-400 to-transparent"></div>
            <div className="flex items-center gap-2 mb-1">
              <Terminal className="w-5 h-5 text-cyan-400" />
              <h2 className="text-sm font-bold text-cyan-400 uppercase tracking-widest">&gt;_ MISSION_REPORT</h2>
            </div>
            <div className="text-cyan-100 font-mono text-sm leading-relaxed whitespace-pre-wrap">
              {finalReport}
            </div>
          </div>
        )}

        {/* Activity Log Terminal */}
        <div className="flex-1 flex flex-col border border-green-500/30 bg-black/80 backdrop-blur-sm overflow-hidden shadow-[0_0_20px_rgba(34,197,94,0.05)] relative">
          <div className="h-8 border-b border-green-500/20 bg-green-950/20 flex items-center px-4 gap-2 shrink-0">
            <Terminal className="w-3 h-3 text-green-500" />
            <span className="text-[10px] font-bold text-green-500/70 uppercase tracking-widest">Process_Output.log</span>
          </div>
          <div className="flex-1 p-4 overflow-y-auto font-mono text-xs flex flex-col gap-1 text-green-500">
            {frontendLogs.map(log => (
              <div key={log.id} className="opacity-80">
                <span className="text-green-500/50 mr-2">[{new Date(log.id).toLocaleTimeString([], { hour12: false })}]</span>
                <span className={log.type === 'error' ? 'text-red-400' : log.type === 'user' ? 'text-blue-400' : 'text-slate-300'}>
                  {log.text}
                </span>
              </div>
            ))}
            {backendLogs.map((log, idx) => (
              <div key={`backend-${idx}`} className="opacity-90">
                <span className="text-green-500/50 mr-2">&gt;</span>
                <span className="text-green-400">{log.text}</span>
              </div>
            ))}
            {isProcessing && (
              <div className="flex items-center gap-2 text-green-500/50 mt-2">
                <Loader2 className="w-3 h-3 animate-spin" />
                <span className="animate-pulse">listening for stdout...</span>
              </div>
            )}
            <div ref={bottomRef} className="h-1 shrink-0" />
          </div>
        </div>

      </main>
    </div>
  );
}

export default App;
