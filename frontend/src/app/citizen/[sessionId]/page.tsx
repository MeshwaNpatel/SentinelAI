"use client";

import { useEffect, useMemo, useRef, useState, useCallback } from "react";
import { useParams } from "next/navigation";
import dynamic from "next/dynamic";
import {
  Mic, MicOff, Send, Upload, CheckCircle2, Radio,
  Ambulance, Flame, Shield, AlertCircle, Navigation,
  Clock, RotateCcw, X, FileImage, FileVideo, FileText, PhoneCall,
} from "lucide-react";
import {
  getIncident, submitVoiceInput, uploadEvidence,
  startTriage, sendTriageAnswer, IncidentResponse,
  transcribeAudio, getVoiceWsUrl,
  getResponderBriefs,
} from "@/lib/api";

const ResponderMap = dynamic(() => import("@/components/maps/ResponderMap"), { ssr: false });

/* ── Browser TTS ── */
function speakText(text: string, onEnd?: () => void) {
  if (typeof window === "undefined" || !window.speechSynthesis) { onEnd?.(); return; }
  window.speechSynthesis.cancel();
  const utt = new SpeechSynthesisUtterance(text);
  utt.rate = 0.92; utt.pitch = 1; utt.lang = "en-US";
  const voices = window.speechSynthesis.getVoices();
  const preferred = voices.find(v => v.lang === "en-US" && /samantha|zira|karen|female/i.test(v.name))
    ?? voices.find(v => v.lang.startsWith("en"));
  if (preferred) utt.voice = preferred;
  utt.onend = () => onEnd?.();
  utt.onerror = () => onEnd?.();
  window.speechSynthesis.speak(utt);
}

/* ── Constants ── */
const STEPS = ["ASSIGNED", "EN_ROUTE", "NEAR_SCENE", "ARRIVED"] as const;
const STEP_LABELS: Record<string, string> = {
  ASSIGNED: "Assigned", EN_ROUTE: "En Route", NEAR_SCENE: "Near Scene", ARRIVED: "Arrived",
};
const STEP_COLORS: Record<string, { bar: string; dot: string; text: string; bg: string }> = {
  ASSIGNED:   { bar: "bg-yellow-400", dot: "bg-yellow-400",               text: "text-yellow-300", bg: "bg-yellow-400/10 border-yellow-500/30" },
  EN_ROUTE:   { bar: "bg-blue-400",   dot: "bg-blue-400 animate-pulse",   text: "text-blue-300",   bg: "bg-blue-400/10 border-blue-500/30" },
  NEAR_SCENE: { bar: "bg-orange-400", dot: "bg-orange-400 animate-pulse", text: "text-orange-300", bg: "bg-orange-400/10 border-orange-500/30" },
  ARRIVED:    { bar: "bg-green-400",  dot: "bg-green-400",                text: "text-green-300",  bg: "bg-green-400/10 border-green-500/30" },
};

function unitIcon(name: string) {
  const n = name.toLowerCase();
  if (n.includes("ambulance") || n.includes("paramedic") || n.includes("ems") || n.includes("medical"))
    return <Ambulance size={14} className="text-blue-400" />;
  if (n.includes("fire")) return <Flame size={14} className="text-orange-400" />;
  if (n.includes("police")) return <Shield size={14} className="text-violet-400" />;
  return <AlertCircle size={14} className="text-slate-400" />;
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const getSR = (): any => (window as any).SpeechRecognition ?? (window as any).webkitSpeechRecognition;

function encodeWAV(chunks: Float32Array[], sampleRate: number): Blob {
  const total = chunks.reduce((n, c) => n + c.length, 0);
  const buf = new ArrayBuffer(44 + total * 2);
  const v = new DataView(buf);
  const str = (o: number, s: string) => { for (let i = 0; i < s.length; i++) v.setUint8(o + i, s.charCodeAt(i)); };
  str(0, "RIFF"); v.setUint32(4, 36 + total * 2, true);
  str(8, "WAVE"); str(12, "fmt "); v.setUint32(16, 16, true);
  v.setUint16(20, 1, true); v.setUint16(22, 1, true);
  v.setUint32(24, sampleRate, true); v.setUint32(28, sampleRate * 2, true);
  v.setUint16(32, 2, true); v.setUint16(34, 16, true);
  str(36, "data"); v.setUint32(40, total * 2, true);
  let off = 44;
  for (const c of chunks) {
    for (let i = 0; i < c.length; i++) {
      const s = Math.max(-1, Math.min(1, c[i]));
      v.setInt16(off, s < 0 ? s * 0x8000 : s * 0x7fff, true); off += 2;
    }
  }
  return new Blob([buf], { type: "audio/wav" });
}

/* ── Triage phase type ── */
type TriagePhase = "idle" | "ai-speaking" | "user-speaking" | "processing" | "done";

export default function CitizenPage() {
  const params = useParams();
  const sessionId = useMemo(() => {
    const raw = params?.sessionId;
    if (typeof raw === "string") return raw;
    if (Array.isArray(raw)) return raw[0];
    return "";
  }, [params]);

  const [incident, setIncident] = useState<IncidentResponse | null>(null);
  const [transcriptSubmitted, setTranscriptSubmitted] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [uploadDone, setUploadDone] = useState(false);

  /* Nova Sonic status */
  const [sonicAvailable, setSonicAvailable] = useState(false);
  const wsRef = useRef<WebSocket | null>(null);

  /* Step 1 — voice intake */
  const [voiceText, setVoiceText] = useState("");
  const [recording, setRecording] = useState(false);
  const [liveTranscript, setLiveTranscript] = useState("");
  const [transcribing, setTranscribing] = useState(false);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const recognitionRef = useRef<any>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const pcmSamplesRef = useRef<Float32Array[]>([]);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const processorRef = useRef<any>(null);

  /* Responder briefs + bystander instructions */
  const [responderBriefs, setResponderBriefs] = useState<Record<string, unknown> | null>(null);
  const [briefsLoading, setBriefsLoading] = useState(false);
  const [bystanderInstructions, setBystanderInstructions] = useState<string[]>([]);

  /* Step 2 — triage voice call */
  const [triagePhase, setTriagePhase] = useState<TriagePhase>("idle");
  const [triageQuestion, setTriageQuestion] = useState("");
  const [triageLiveText, setTriageLiveText] = useState("");   // interim speech text
  const [triageFinalText, setTriageFinalText] = useState(""); // confirmed final text
  const [triageHistory, setTriageHistory] = useState<{ role: "ai" | "user"; text: string }[]>([]);
  const [triageDone, setTriageDone] = useState(false);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const triageRecogRef = useRef<any>(null);
  const triageHistoryRef = useRef<HTMLDivElement>(null);

  /* ETA */
  const [etaCountdown, setEtaCountdown] = useState<number | null>(null);

  /* clock */
  const [clock, setClock] = useState(new Date());
  useEffect(() => {
    const t = setInterval(() => setClock(new Date()), 1000);
    return () => clearInterval(t);
  }, []);

  /* polling */
  useEffect(() => {
    if (!sessionId) return;
    const interval = setInterval(async () => {
      try {
        const data = await getIncident(sessionId);
        setIncident(data);
        if (data?.eta_seconds != null) setEtaCountdown(data.eta_seconds);
        else if (data?.dispatch_status === "ARRIVED") setEtaCountdown(null);
      } catch (e) { console.error(e); }
    }, 3000);
    return () => clearInterval(interval);
  }, [sessionId]);

  /* ETA smooth countdown (resyncs to server every poll) */
  useEffect(() => {
    if (etaCountdown === null || etaCountdown <= 0) return;
    const t = setInterval(() => setEtaCountdown((p) => (p !== null && p > 1 ? p - 1 : p)), 1000);
    return () => clearInterval(t);
  }, [etaCountdown]);

  /* scroll triage history */
  useEffect(() => {
    triageHistoryRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [triageHistory]);

  /* WebSocket — Nova Sonic availability */
  useEffect(() => {
    if (!sessionId) return;
    try {
      const ws = new WebSocket(getVoiceWsUrl(sessionId));
      wsRef.current = ws;
      ws.onmessage = (e) => {
        try {
          const msg = JSON.parse(e.data);
          if (msg.type === "sonic_status") setSonicAvailable(msg.available);
        } catch { /* ignore */ }
      };
      ws.onerror = () => setSonicAvailable(false);
      ws.onclose = () => { wsRef.current = null; };
    } catch { setSonicAvailable(false); }
    return () => { wsRef.current?.close(); };
  }, [sessionId]);

  /* ── Step 1 recording ── */
  const startRecording = useCallback(async () => {
    pcmSamplesRef.current = [];
    setLiveTranscript("");
    const SR = getSR();
    if (SR) {
      try {
        const recog = new SR();
        recog.continuous = true; recog.interimResults = true; recog.lang = "en-US";
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        recog.onresult = (e: any) => {
          let interim = "", final = "";
          for (let i = e.resultIndex; i < e.results.length; i++) {
            const t = e.results[i][0].transcript;
            if (e.results[i].isFinal) final += t; else interim += t;
          }
          if (final) setVoiceText(p => (p + " " + final).trim());
          setLiveTranscript(interim);
        };
        recog.onerror = (ev: { error: string }) => { if (ev.error !== "no-speech") setRecording(false); };
        recog.onend = () => { setRecording(false); setLiveTranscript(""); };
        recognitionRef.current = recog;
        recog.start();
      } catch { /* ignore */ }
    }
    if (sonicAvailable) {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        mediaStreamRef.current = stream;
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const ctx = new (window.AudioContext || (window as any).webkitAudioContext)();
        if (ctx.state === "suspended") await ctx.resume();
        audioCtxRef.current = ctx;
        const source = ctx.createMediaStreamSource(stream);
        const processor = ctx.createScriptProcessor(4096, 1, 1);
        processor.onaudioprocess = (e: AudioProcessingEvent) => {
          pcmSamplesRef.current.push(new Float32Array(e.inputBuffer.getChannelData(0)));
        };
        source.connect(processor); processor.connect(ctx.destination);
        processorRef.current = processor;
      } catch { /* ignore */ }
    }
    setRecording(true);
  }, [sessionId, sonicAvailable]);

  const stopRecording = useCallback(async () => {
    setRecording(false); setLiveTranscript("");
    recognitionRef.current?.stop();
    if (audioCtxRef.current && processorRef.current && mediaStreamRef.current) {
      processorRef.current.disconnect();
      mediaStreamRef.current.getTracks().forEach((t: MediaStreamTrack) => t.stop());
      const sampleRate = audioCtxRef.current.sampleRate;
      audioCtxRef.current.close();
      audioCtxRef.current = null; processorRef.current = null; mediaStreamRef.current = null;
      const samples = pcmSamplesRef.current; pcmSamplesRef.current = [];
      if (samples.length > 0) {
        setTranscribing(true);
        try {
          const wav = encodeWAV(samples, sampleRate);
          const result = await transcribeAudio(sessionId, wav, "intake");
          if (result.transcription) setVoiceText(p => p || result.transcription);
        } catch { /* ignore */ } finally { setTranscribing(false); }
      }
    }
  }, [sessionId]);

  /* ── Triage voice-call logic ── */

  // Ask a question: speak it aloud, then auto-start listening
  const askQuestion = useCallback((question: string) => {
    setTriageQuestion(question);
    setTriageFinalText("");
    setTriageLiveText("");
    setTriagePhase("ai-speaking");
    setTriageHistory(h => [...h, { role: "ai", text: question }]);

    speakText(question, () => {
      // AI finished speaking — auto-start user recording
      setTriagePhase("user-speaking");
      const SR = getSR();
      if (!SR) return;
      try {
        const recog = new SR();
        recog.continuous = true; recog.interimResults = true; recog.lang = "en-US";
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        recog.onresult = (e: any) => {
          let interim = "", final = "";
          for (let i = e.resultIndex; i < e.results.length; i++) {
            const t = e.results[i][0].transcript;
            if (e.results[i].isFinal) final += t; else interim += t;
          }
          if (final) setTriageFinalText(p => (p + " " + final).trim());
          setTriageLiveText(interim);
        };
        recog.onerror = () => { /* ignore no-speech errors */ };
        recog.onend = () => { /* user can manually stop */ };
        triageRecogRef.current = recog;
        recog.start();
      } catch { /* browser doesn't support STT */ }
    });
  }, []);

  // User taps "Done speaking" — send answer
  const submitTriageAnswer = useCallback(async () => {
    const answer = triageFinalText.trim() || triageLiveText.trim();
    if (!answer || triageDone) return;

    triageRecogRef.current?.stop();
    window.speechSynthesis?.cancel();
    setTriagePhase("processing");
    setTriageLiveText("");
    setTriageFinalText("");
    setTriageHistory(h => [...h, { role: "user", text: answer }]);

    try {
      const res = await sendTriageAnswer(sessionId, answer);
      if (res.done) {
        setTriageDone(true);
        setTriagePhase("done");
        setTriageQuestion("");
        setTriageHistory(h => [...h, { role: "ai", text: "Thank you. I have enough information. Responders are fully briefed and on their way." }]);
        speakText("Thank you. I have enough information. Responders are fully briefed and on their way.");
        // Auto-generate role-specific responder intelligence + bystander instructions
        setBriefsLoading(true);
        getResponderBriefs(sessionId).then((briefs) => {
          setResponderBriefs(briefs);
          // Extract and speak bystander instructions
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          const bPoints: string[] = (briefs as any).bystander?.points ?? [];
          if (bPoints.length > 0) {
            setBystanderInstructions(bPoints);
            const spoken = "Here is what you should do right now. " + bPoints.join(". ");
            speakText(spoken);
          }
        }).catch(console.error).finally(() => setBriefsLoading(false));
      } else if (res.question) {
        askQuestion(res.question);
      }
    } catch (e) {
      console.error(e);
      setTriagePhase("user-speaking");
    }
  }, [sessionId, triageFinalText, triageLiveText, triageDone, askQuestion]);

  /* ── Submit Step 1 ── */
  const handleSubmit = async () => {
    if (!voiceText.trim() || submitting) return;
    setSubmitting(true);
    try {
      const updated = await submitVoiceInput({ session_id: sessionId, transcript: voiceText });
      setIncident(updated);
      setTranscriptSubmitted(true);
      const res = await startTriage(sessionId);
      if (res.done) {
        setTriageDone(true); setTriagePhase("done");
      } else if (res.question) {
        askQuestion(res.question);
      }
    } catch (e) { console.error(e); }
    finally { setSubmitting(false); }
  };

  /* ── Upload evidence ── */
  const handleUpload = async () => {
    if (!selectedFile) return;
    try {
      const updated = await uploadEvidence(sessionId, selectedFile);
      setIncident(updated); setSelectedFile(null); setUploadDone(true);
    } catch (e) { console.error(e); }
  };

  /* derived */
  const dispatchStatus = incident?.dispatch_status ?? null;
  const currentStepIdx = dispatchStatus ? STEPS.indexOf(dispatchStatus as typeof STEPS[number]) : -1;
  const stepCfg = dispatchStatus ? STEP_COLORS[dispatchStatus] : null;
  const mapUnits = useMemo(() => {
    if (!incident?.assigned_units?.length) return [];
    const locs = incident.unit_locations ?? [];
    return incident.assigned_units.map((name, i) => {
      const loc = locs[i] ?? { lat: 41.875 + i * 0.005, lng: -87.63 + i * 0.005 };
      return { name, lat: loc.lat, lng: loc.lng };
    });
  }, [incident?.assigned_units?.join(","), incident?.unit_locations]);

  const timeString = clock.toLocaleTimeString("en-US", { hour: "2-digit", minute: "2-digit", second: "2-digit", hour12: false });
  const displayText = voiceText + (liveTranscript ? " " + liveTranscript : "");

  return (
    <div className="min-h-screen bg-slate-950 text-white flex flex-col">

      {/* ── TOP NAV ── */}
      <header className="flex items-center justify-between px-6 py-3 border-b border-slate-800 bg-slate-950">
        <div className="flex items-center gap-3">
          <Radio size={14} className="text-red-500" />
          <span className="font-bold tracking-widest text-white text-sm uppercase">SentinelAI</span>
          <div className="h-4 w-px bg-slate-700" />
          <span className="text-xs text-slate-400 tracking-wide">Emergency Response</span>
        </div>
        <div className="flex items-center gap-4">
          <div className="flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-red-500 animate-pulse" />
            <span className="text-xs text-slate-400">Live Session</span>
          </div>
          <p className="font-mono text-sm font-bold text-white">{timeString}</p>
          <span className="font-mono text-[11px] text-slate-600 tracking-widest">#{sessionId.slice(0, 8).toUpperCase()}</span>
        </div>
      </header>

      <div className="flex-1 flex flex-col items-center px-4 py-8 gap-5 max-w-2xl mx-auto w-full">

        {/* ── HERO ── */}
        <div className="text-center mb-2">
          <div className="inline-flex items-center gap-2 rounded-full border border-red-500/30 bg-red-500/10 px-4 py-1.5 mb-4">
            <span className="h-2 w-2 rounded-full bg-red-500 animate-pulse" />
            <span className="text-xs font-semibold text-red-400 uppercase tracking-widest">Emergency Active</span>
          </div>
          <h1 className="text-2xl font-bold text-white">Stay calm. We're here.</h1>
          <p className="text-slate-400 text-sm mt-1">Describe what's happening and help is on the way.</p>
        </div>

        {/* ── STEP 1: VOICE INTAKE ── */}
        <div className="w-full bg-slate-900 border border-slate-700 rounded-2xl p-6">
          <div className="flex items-center gap-2 mb-4">
            <Mic size={15} className="text-red-400" />
            <span className="text-xs font-semibold uppercase tracking-widest text-red-400">
              {transcriptSubmitted ? "Your Report" : "Step 1 — Describe the Emergency"}
            </span>
            <div className="ml-auto flex items-center gap-1.5">
              <span className={`h-1.5 w-1.5 rounded-full ${sonicAvailable ? "bg-violet-400" : "bg-slate-600"}`} />
              <span className="text-[10px] text-slate-500">{sonicAvailable ? "Nova Sonic" : "Browser STT"}</span>
            </div>
            {transcriptSubmitted && <CheckCircle2 size={13} className="text-green-400" />}
          </div>

          {!transcriptSubmitted ? (
            <>
              <div className="flex flex-col items-center gap-6 py-4">
                <div className="relative">
                  {(recording || transcribing) && (
                    <>
                      <div className="absolute inset-0 rounded-full bg-red-500/20 animate-ping" />
                      <div className="absolute -inset-3 rounded-full bg-red-500/10 animate-pulse" />
                    </>
                  )}
                  <button
                    onClick={recording ? stopRecording : startRecording}
                    disabled={transcribing}
                    className={`relative flex h-24 w-24 items-center justify-center rounded-full border-2 transition-all duration-300
                      ${recording ? "border-red-500 bg-red-500/20 shadow-lg shadow-red-500/30"
                        : transcribing ? "border-violet-500 bg-violet-500/20 shadow-lg shadow-violet-500/20"
                        : "border-slate-600 bg-slate-800 hover:border-red-500/60 hover:bg-slate-700"}`}
                  >
                    {transcribing ? <RotateCcw size={28} className="text-violet-400 animate-spin" />
                      : recording ? <MicOff size={32} className="text-red-400" />
                      : <Mic size={32} className="text-slate-300" />}
                  </button>
                </div>
                <div className="text-center">
                  {transcribing ? <p className="text-sm text-violet-400 font-medium animate-pulse">Transcribing...</p>
                    : recording ? <p className="text-sm text-red-400 font-medium animate-pulse">Recording... tap to stop</p>
                    : voiceText ? <p className="text-xs text-slate-400">Tap mic to re-record or edit below</p>
                    : <p className="text-xs text-slate-500">Tap the mic to speak, or type below</p>}
                </div>
              </div>

              <div className="relative rounded-xl bg-slate-800 border border-slate-700 p-4 mb-4">
                <textarea
                  value={displayText}
                  onChange={(e) => { setVoiceText(e.target.value); setLiveTranscript(""); }}
                  rows={3}
                  className="w-full bg-transparent text-sm text-slate-200 leading-relaxed resize-none outline-none placeholder:text-slate-600"
                  placeholder="Tap the mic to speak, or type your emergency here..."
                />
                {voiceText && (
                  <button onClick={() => { setVoiceText(""); setLiveTranscript(""); }}
                    className="absolute top-3 right-3 text-slate-600 hover:text-slate-400">
                    <X size={14} />
                  </button>
                )}
              </div>

              <button
                onClick={handleSubmit}
                disabled={submitting || !voiceText.trim()}
                className="w-full flex items-center justify-center gap-2 rounded-xl bg-red-600 hover:bg-red-500 disabled:opacity-40 disabled:cursor-not-allowed px-5 py-3 text-sm font-semibold text-white transition-all"
              >
                {submitting ? <><RotateCcw size={14} className="animate-spin" />Processing your report...</>
                  : <><Send size={14} />Submit Emergency Report</>}
              </button>
            </>
          ) : (
            <div className="rounded-xl bg-slate-800/60 border border-slate-700 p-4">
              <p className="text-xs text-slate-500 mb-1 uppercase tracking-widest">Your report</p>
              <p className="text-sm text-slate-200 leading-relaxed italic">"{incident?.transcript ?? voiceText}"</p>
            </div>
          )}
        </div>

        {/* ── STEP 2: AI VOICE CALL TRIAGE ── */}
        {transcriptSubmitted && (
          <div className="w-full bg-slate-900 border border-slate-700 rounded-2xl overflow-hidden">

            {/* Header */}
            <div className="flex items-center gap-3 px-5 py-3 border-b border-slate-800">
              <PhoneCall size={14} className="text-violet-400" />
              <span className="text-xs font-semibold uppercase tracking-widest text-violet-400">AI Dispatcher — Voice Assessment</span>
              {triageDone && <CheckCircle2 size={13} className="text-green-400 ml-auto" />}
            </div>

            {/* Call UI */}
            <div className="p-6">

              {/* Central orb showing phase */}
              <div className="flex flex-col items-center gap-4 mb-6">
                <div className="relative flex items-center justify-center">

                  {/* Pulse rings */}
                  {triagePhase === "ai-speaking" && (
                    <>
                      <div className="absolute h-28 w-28 rounded-full border-2 border-violet-500/40 animate-ping" />
                      <div className="absolute h-36 w-36 rounded-full border border-violet-500/20 animate-pulse" />
                    </>
                  )}
                  {triagePhase === "user-speaking" && (
                    <>
                      <div className="absolute h-28 w-28 rounded-full border-2 border-red-500/50 animate-ping" />
                      <div className="absolute h-36 w-36 rounded-full border border-red-500/20 animate-pulse" />
                    </>
                  )}

                  {/* Orb */}
                  <div className={`relative h-20 w-20 rounded-full flex items-center justify-center transition-all duration-500
                    ${triagePhase === "ai-speaking"  ? "bg-violet-500/20 border-2 border-violet-500/60 shadow-lg shadow-violet-500/30"
                    : triagePhase === "user-speaking" ? "bg-red-500/20 border-2 border-red-500/60 shadow-lg shadow-red-500/30"
                    : triagePhase === "processing"    ? "bg-slate-800 border-2 border-slate-600"
                    : triagePhase === "done"          ? "bg-green-500/20 border-2 border-green-500/40"
                    : "bg-slate-800 border-2 border-slate-700"}`}>
                    {triagePhase === "ai-speaking"  && <div className="flex gap-1">{[0,1,2].map(i => <span key={i} className="h-3 w-1 rounded-full bg-violet-400" style={{animation:`sound-bar 0.8s ease-in-out ${i*0.15}s infinite alternate`}} />)}</div>}
                    {triagePhase === "user-speaking" && <Mic size={28} className="text-red-400" />}
                    {triagePhase === "processing"    && <RotateCcw size={24} className="text-slate-400 animate-spin" />}
                    {triagePhase === "done"          && <CheckCircle2 size={28} className="text-green-400" />}
                    {triagePhase === "idle"          && <PhoneCall size={24} className="text-slate-500" />}
                  </div>
                </div>

                {/* Phase label */}
                <div className="text-center">
                  {triagePhase === "ai-speaking"  && <p className="text-sm font-semibold text-violet-300 animate-pulse">AI Dispatcher speaking...</p>}
                  {triagePhase === "user-speaking" && <p className="text-sm font-semibold text-red-300 animate-pulse">Listening to you...</p>}
                  {triagePhase === "processing"    && <p className="text-sm text-slate-400 animate-pulse">Processing your answer...</p>}
                  {triagePhase === "done"          && <p className="text-sm font-semibold text-green-300">Assessment complete</p>}
                  {triagePhase === "idle"          && <p className="text-sm text-slate-500">Connecting to AI dispatcher...</p>}
                </div>
              </div>

              {/* Current question */}
              {triageQuestion && !triageDone && (
                <div className="rounded-2xl bg-violet-500/10 border border-violet-500/20 px-4 py-3 mb-4 text-center">
                  <p className="text-[10px] text-violet-400 uppercase tracking-widest mb-1">AI Dispatcher</p>
                  <p className="text-sm text-slate-200 leading-relaxed">{triageQuestion}</p>
                </div>
              )}

              {/* Live speech transcript */}
              {triagePhase === "user-speaking" && (
                <div className="rounded-xl bg-slate-800 border border-red-500/20 px-4 py-3 mb-4 min-h-[52px]">
                  <p className="text-[10px] text-red-400 uppercase tracking-widest mb-1">You're saying...</p>
                  <p className="text-sm text-slate-200 leading-relaxed">
                    {triageFinalText && <span className="text-white">{triageFinalText} </span>}
                    {triageLiveText && <span className="text-slate-400 italic">{triageLiveText}</span>}
                    {!triageFinalText && !triageLiveText && <span className="text-slate-600">Speak now...</span>}
                  </p>
                </div>
              )}

              {/* Done speaking button */}
              {triagePhase === "user-speaking" && (
                <button
                  onClick={submitTriageAnswer}
                  disabled={!triageFinalText.trim() && !triageLiveText.trim()}
                  className="w-full flex items-center justify-center gap-2 rounded-xl bg-red-600 hover:bg-red-500 disabled:opacity-40 disabled:cursor-not-allowed px-5 py-3 text-sm font-semibold text-white transition-all"
                >
                  <Send size={14} />
                  Done — Send Answer
                </button>
              )}

              {/* Conversation history (collapsed) */}
              {triageHistory.length > 0 && (
                <details className="mt-4">
                  <summary className="text-[10px] text-slate-600 uppercase tracking-widest cursor-pointer hover:text-slate-400 transition-colors">
                    Conversation history ({triageHistory.length} messages)
                  </summary>
                  <div className="mt-3 space-y-2 max-h-48 overflow-y-auto pr-1">
                    {triageHistory.map((m, i) => (
                      <div key={i} className={`flex gap-2 ${m.role === "user" ? "flex-row-reverse" : ""}`}>
                        <div className={`shrink-0 flex h-6 w-6 items-center justify-center rounded-full text-[9px] font-bold
                          ${m.role === "ai" ? "bg-violet-400/20 text-violet-400" : "bg-slate-700 text-slate-300"}`}>
                          {m.role === "ai" ? "AI" : "You"}
                        </div>
                        <div className={`max-w-[85%] rounded-xl px-3 py-2 text-xs leading-relaxed
                          ${m.role === "ai" ? "bg-violet-400/10 text-slate-300" : "bg-slate-700 text-slate-200"}`}>
                          {m.text}
                        </div>
                      </div>
                    ))}
                    <div ref={triageHistoryRef} />
                  </div>
                </details>
              )}

            </div>
          </div>
        )}

        {/* ── BYSTANDER INSTRUCTIONS (spoken + displayed) ── */}
        {triageDone && (briefsLoading || bystanderInstructions.length > 0) && (
          <div className="w-full">
            {briefsLoading && bystanderInstructions.length === 0 ? (
              <div className="flex items-center gap-3 rounded-2xl border border-amber-500/30 bg-amber-500/5 px-5 py-4">
                <div className="h-4 w-4 rounded-full border-2 border-t-amber-400 border-amber-500/30 animate-spin shrink-0" />
                <span className="text-sm text-amber-400/70">Preparing your instructions...</span>
              </div>
            ) : bystanderInstructions.length > 0 ? (
              <div className="rounded-2xl border border-amber-500/40 bg-amber-500/8 overflow-hidden">
                <div className="flex items-center gap-2.5 px-5 py-3 bg-amber-500/15 border-b border-amber-500/30">
                  <span className="flex h-6 w-6 items-center justify-center rounded-full bg-amber-500 text-slate-950 text-[11px] font-black">!</span>
                  <span className="text-xs font-bold uppercase tracking-widest text-amber-300">What You Should Do Right Now</span>
                  <span className="ml-auto text-[10px] text-amber-600 font-mono">AI Dispatcher</span>
                </div>
                <ul className="px-5 py-4 space-y-3">
                  {bystanderInstructions.map((pt, i) => (
                    <li key={i} className="flex items-start gap-3">
                      <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-amber-500/20 text-[10px] font-bold text-amber-400">{i + 1}</span>
                      <span className="text-sm text-amber-100 leading-relaxed font-medium">{pt}</span>
                    </li>
                  ))}
                </ul>
                <div className="flex items-center gap-2 px-5 py-2.5 border-t border-amber-500/20">
                  <span className="h-1.5 w-1.5 rounded-full bg-amber-400 animate-pulse" />
                  <span className="text-[10px] text-amber-600">These instructions were also spoken aloud by the AI dispatcher</span>
                </div>
              </div>
            ) : null}
          </div>
        )}

        {/* ── STEP 3: EVIDENCE UPLOAD ── */}
        {transcriptSubmitted && (
          <div className="w-full bg-slate-900 border border-slate-700 rounded-2xl p-6">
            <div className="flex items-center gap-2 mb-4">
              <Upload size={14} className="text-cyan-400" />
              <span className="text-xs font-semibold uppercase tracking-widest text-cyan-400">Upload Evidence</span>
              <span className="text-[10px] text-slate-600 ml-1">Optional</span>
              {uploadDone && <CheckCircle2 size={13} className="text-green-400 ml-auto" />}
            </div>
            {uploadDone && incident?.evidence && incident.evidence.length > 0 ? (
              <div className="flex gap-3">
                {incident.evidence.filter(e => e.file_type?.startsWith("image")).length > 0 && (
                  <div className="flex items-center gap-1.5 rounded-lg bg-blue-400/10 border border-blue-500/20 px-3 py-2">
                    <FileImage size={13} className="text-blue-400" />
                    <span className="text-xs text-slate-300">{incident.evidence.filter(e => e.file_type?.startsWith("image")).length} image(s)</span>
                  </div>
                )}
                {incident.evidence.filter(e => e.file_type?.startsWith("video")).length > 0 && (
                  <div className="flex items-center gap-1.5 rounded-lg bg-purple-400/10 border border-purple-500/20 px-3 py-2">
                    <FileVideo size={13} className="text-purple-400" />
                    <span className="text-xs text-slate-300">{incident.evidence.filter(e => e.file_type?.startsWith("video")).length} video(s)</span>
                  </div>
                )}
              </div>
            ) : (
              <div className="flex items-center gap-3">
                <label className={`flex-1 flex items-center gap-3 rounded-xl border-2 border-dashed px-4 py-3 cursor-pointer transition-colors
                  ${selectedFile ? "border-cyan-500/40 bg-cyan-400/5" : "border-slate-700 hover:border-slate-600"}`}>
                  <FileText size={14} className="text-slate-500 shrink-0" />
                  <span className="text-sm text-slate-400 truncate">{selectedFile ? selectedFile.name : "Photo, video, or document"}</span>
                  <input type="file" accept="image/*,video/*,.pdf" className="hidden"
                    onChange={(e) => setSelectedFile(e.target.files?.[0] || null)} />
                </label>
                {selectedFile && (
                  <>
                    <button onClick={() => setSelectedFile(null)} className="text-slate-600 hover:text-slate-400"><X size={14} /></button>
                    <button onClick={handleUpload}
                      className="flex items-center gap-2 rounded-xl bg-cyan-600 hover:bg-cyan-500 px-4 py-2.5 text-sm font-medium text-white transition-colors">
                      <Upload size={13} />Upload
                    </button>
                  </>
                )}
              </div>
            )}
          </div>
        )}

        {/* ── DISPATCH STATUS ── */}
        {dispatchStatus && stepCfg && (
          <div className={`w-full rounded-2xl border p-6 ${stepCfg.bg}`}>
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2">
                <span className={`h-2.5 w-2.5 rounded-full ${stepCfg.dot}`} />
                <span className={`text-sm font-bold ${stepCfg.text}`}>{STEP_LABELS[dispatchStatus]}</span>
              </div>
              {dispatchStatus !== "ARRIVED" && etaCountdown !== null && etaCountdown > 0 && (
                <div className="flex items-center gap-2">
                  <Clock size={13} className="text-slate-400" />
                  <span className={`font-mono text-xl font-bold ${stepCfg.text}`}>
                    {Math.floor(etaCountdown / 60)}:{String(etaCountdown % 60).padStart(2, "0")}
                  </span>
                </div>
              )}
              {dispatchStatus === "ARRIVED" && (
                <div className="flex items-center gap-1.5 text-green-400">
                  <CheckCircle2 size={14} /><span className="text-sm font-semibold">On Scene</span>
                </div>
              )}
            </div>
            <div className="flex items-center gap-1 mb-3">
              {STEPS.map((step, i) => (
                <div key={step} className="flex-1">
                  <div className={`h-1.5 rounded-full transition-all duration-700 ${i <= currentStepIdx ? stepCfg.bar : "bg-slate-700"}`} />
                </div>
              ))}
            </div>
            <div className="flex">
              {STEPS.map((step, i) => (
                <div key={step} className="flex-1">
                  <p className={`text-[10px] text-center font-medium ${i <= currentStepIdx ? stepCfg.text : "text-slate-600"}`}>
                    {STEP_LABELS[step]}
                  </p>
                </div>
              ))}
            </div>
            {dispatchStatus === "ARRIVED" && (
              <div className="mt-4 rounded-xl bg-green-400/10 border border-green-500/20 p-3 text-center">
                <p className="text-sm font-semibold text-green-300">Responders have arrived. Please remain calm and follow their instructions.</p>
              </div>
            )}
          </div>
        )}

        {/* ── DISPATCHED UNITS ── */}
        {incident?.assigned_units && incident.assigned_units.length > 0 && (
          <div className="w-full bg-slate-900 border border-slate-700 rounded-2xl p-6">
            <p className="text-xs font-semibold uppercase tracking-widest text-slate-400 mb-3">Emergency Units Dispatched</p>
            <div className="space-y-2">
              {incident.assigned_units.map((unit, i) => (
                <div key={i} className="flex items-center justify-between rounded-xl bg-slate-800 border border-slate-700 px-3 py-2.5">
                  <div className="flex items-center gap-2.5">
                    {unitIcon(unit)}
                    <span className="text-sm text-slate-200 font-medium">{unit}</span>
                  </div>
                  {dispatchStatus === "ARRIVED"
                    ? <CheckCircle2 size={13} className="text-green-400" />
                    : <Navigation size={13} className={`${stepCfg?.dot.includes("blue") || stepCfg?.dot.includes("orange") ? "text-blue-400 animate-pulse" : "text-slate-500"}`} />}
                </div>
              ))}
            </div>
          </div>
        )}

        {/* ── MAP ── */}
        <div className="w-full bg-slate-900 border border-slate-700 rounded-2xl overflow-hidden">
          <div className="flex items-center justify-between px-5 py-3 border-b border-slate-800">
            <div className="flex items-center gap-2">
              <span className="h-2 w-2 rounded-full bg-red-500 animate-pulse" />
              <span className="text-xs font-semibold text-white">Live Responder Map</span>
            </div>
            <span className="text-[10px] text-slate-500 font-mono">Chicago, IL</span>
          </div>
          <div className="h-64">
            <ResponderMap
              incidentLocation={{ lat: 41.8781, lng: -87.6298 }}
              units={mapUnits.length > 0 ? mapUnits : [{ name: "Awaiting dispatch...", lat: 41.875, lng: -87.63 }]}
            />
          </div>
        </div>

        {/* ── GUIDANCE STEPS ── */}
        {incident?.guidance_steps && incident.guidance_steps.length > 0 && (
          <div className="w-full bg-slate-900 border border-slate-700 rounded-2xl p-6">
            <p className="text-xs font-semibold uppercase tracking-widest text-amber-400 mb-3">While You Wait — Follow These Steps</p>
            <ol className="space-y-2">
              {incident.guidance_steps.map((step, i) => (
                <li key={i} className="flex items-start gap-3">
                  <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-amber-400/15 text-[10px] font-bold text-amber-400">{i + 1}</span>
                  <span className="text-sm text-slate-300 leading-relaxed">{step}</span>
                </li>
              ))}
            </ol>
          </div>
        )}

        <p className="text-[11px] text-slate-600 text-center pb-4">SentinelAI Emergency Response · Session {sessionId.slice(0, 8).toUpperCase()}</p>

      </div>

      <style jsx global>{`
        @keyframes sound-bar {
          from { height: 8px; }
          to   { height: 24px; }
        }
      `}</style>
    </div>
  );
}
