"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useParams } from "next/navigation";
import dynamic from "next/dynamic";
import { Radio, FileDown, RefreshCw } from "lucide-react";
import { getIncident, getSummaryPdfUrl, getAIStatus, AIStatusResponse, IncidentResponse } from "@/lib/api";
import SituationRoom from "@/components/command/SituationRoom";
import ResourceBoard from "@/components/command/ResourceBoard";
import ResponderBrief from "@/components/command/ResponderBrief";
import CommandStrip from "@/components/command/CommandStrip";

const ResponderMap = dynamic(() => import("@/components/maps/ResponderMap"), { ssr: false });

const TYPE_ACCENT: Record<string, string> = {
  "Fire Emergency":    "text-orange-400",
  "Medical Emergency": "text-blue-400",
  "Injury Emergency":  "text-yellow-400",
  "General Emergency": "text-slate-400",
};

export default function CommandPage() {
  const params = useParams();
  const sessionId = useMemo(() => {
    const raw = params?.sessionId;
    if (typeof raw === "string") return raw;
    if (Array.isArray(raw)) return raw[0];
    return "";
  }, [params]);

  const [incident, setIncident] = useState<IncidentResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [clock, setClock] = useState(new Date());
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [etaCountdown, setEtaCountdown] = useState<number | null>(null);

  /* ---- AI capabilities status ---- */
  const [aiStatus, setAiStatus] = useState<AIStatusResponse | null>(null);
  useEffect(() => {
    getAIStatus().then(setAiStatus).catch(() => {});
  }, []);

  /* ---- Live AI Brief (SSE streaming) ---- */
  const [streamText, setStreamText] = useState("");
  const [streaming, setStreaming] = useState(false);
  const streamedRef = useRef(false);

  /* ---- Clock ---- */
  useEffect(() => {
    const t = setInterval(() => {
      setClock(new Date());
      setElapsedSeconds((s) => s + 1);
    }, 1000);
    return () => clearInterval(t);
  }, []);

  /* ---- Polling ---- */
  useEffect(() => {
    if (!sessionId) return;

    const load = async () => {
      try {
        const data = await getIncident(sessionId);
        setIncident(data);
        if (data?.eta_seconds != null) setEtaCountdown(data.eta_seconds);
        else if (data?.dispatch_status === "ARRIVED") setEtaCountdown(null);
      } catch (e) {
        console.error(e);
      } finally {
        setLoading(false);
      }
    };

    load();
    const interval = setInterval(load, 3000);
    return () => clearInterval(interval);
  }, [sessionId]);

  /* ---- ETA smooth countdown (resyncs to server every poll) ---- */
  useEffect(() => {
    if (etaCountdown === null || etaCountdown <= 0) return;
    const t = setInterval(() => setEtaCountdown((p) => (p !== null && p > 1 ? p - 1 : p)), 1000);
    return () => clearInterval(t);
  }, [etaCountdown]);

  /* ---- SSE: stream live AI brief once incident has a transcript ---- */
  useEffect(() => {
    if (!sessionId || !incident?.transcript || streamedRef.current) return;
    streamedRef.current = true;
    setStreaming(true);
    setStreamText("");
    const API_BASE = process.env.NEXT_PUBLIC_API_BASE_URL || "http://127.0.0.1:8000";
    const es = new EventSource(`${API_BASE}/incident/${sessionId}/stream`);
    es.onmessage = (e) => {
      if (e.data === "[DONE]") { setStreaming(false); es.close(); return; }
      setStreamText((prev) => prev + e.data);
    };
    es.onerror = () => { setStreaming(false); es.close(); };
    return () => { es.close(); };
  }, [sessionId, incident?.transcript]);

  const mapUnits = useMemo(() => {
    if (!incident?.assigned_units?.length) return [];
    const locs = incident.unit_locations ?? [];
    return incident.assigned_units.map((name, i) => {
      const loc = locs[i] ?? { lat: 41.875 + i * 0.005, lng: -87.63 + i * 0.005 };
      return { name, lat: loc.lat, lng: loc.lng };
    });
  }, [incident?.assigned_units?.join(","), incident?.unit_locations]);

  const timeString = clock.toLocaleTimeString("en-US", { hour: "2-digit", minute: "2-digit", second: "2-digit", hour12: false });
  const dateString = clock.toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric" });
  const accentColor = incident ? (TYPE_ACCENT[incident.incident_type] ?? "text-slate-400") : "text-slate-400";

  /* ---- Loading ---- */
  if (loading) {
    return (
      <div className="min-h-screen bg-slate-950 flex items-center justify-center">
        <div className="flex flex-col items-center gap-4">
          <RefreshCw size={24} className="text-violet-400 animate-spin" />
          <p className="text-slate-400 text-sm tracking-widest uppercase">Connecting to incident...</p>
        </div>
      </div>
    );
  }

  if (!incident) {
    return (
      <div className="min-h-screen bg-slate-950 flex items-center justify-center">
        <p className="text-slate-500 text-sm">No incident found for session <span className="font-mono text-slate-300">{sessionId}</span></p>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-950 text-white flex flex-col">

      {/* ── TOP NAV ─────────────────────────────────────────────── */}
      <header className="flex items-center justify-between px-6 py-3 bg-slate-950 border-b border-slate-800">

        <div className="flex items-center gap-3">
          <div className="flex items-center gap-2">
            <Radio size={16} className="text-red-500" />
            <span className="font-bold tracking-widest text-white text-sm uppercase">SentinelAI</span>
            <span className="text-slate-600 text-sm">Command</span>
          </div>
          <div className="h-4 w-px bg-slate-700" />
          <span className={`text-xs font-semibold uppercase tracking-widest ${accentColor}`}>
            {incident.incident_type}
          </span>
          <span className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider
            ${incident.severity === "HIGH" ? "bg-red-500/20 text-red-400 border border-red-500/40" :
              incident.severity === "MEDIUM" ? "bg-orange-500/20 text-orange-400 border border-orange-500/40" :
              "bg-yellow-500/20 text-yellow-400 border border-yellow-500/40"}`}>
            {incident.severity}
          </span>
        </div>

        <div className="flex items-center gap-5">
          {/* AI capabilities pills */}
          {aiStatus && (
            <div className="flex items-center gap-2">
              <div className={`flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[10px] font-semibold border
                ${aiStatus.nova_sonic_available ? "bg-violet-500/10 border-violet-500/30 text-violet-400" : "bg-slate-800 border-slate-700 text-slate-500"}`}>
                <span className={`h-1.5 w-1.5 rounded-full ${aiStatus.nova_sonic_available ? "bg-violet-400 animate-pulse" : "bg-slate-600"}`} />
                Nova Sonic
              </div>
              <div className={`flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[10px] font-semibold border
                ${aiStatus.rag_available ? "bg-emerald-500/10 border-emerald-500/30 text-emerald-400" : "bg-slate-800 border-slate-700 text-slate-500"}`}>
                <span className={`h-1.5 w-1.5 rounded-full ${aiStatus.rag_available ? "bg-emerald-400" : "bg-slate-600"}`} />
                RAG {aiStatus.rag_available ? `(${aiStatus.rag_docs_indexed} docs)` : "offline"}
              </div>
            </div>
          )}
          <div className="text-right">
            <p className="font-mono text-sm font-bold text-white tracking-widest">{timeString}</p>
            <p className="text-[10px] text-slate-500 tracking-wide">{dateString}</p>
          </div>
          <div className="h-4 w-px bg-slate-700" />
          <a
            href={getSummaryPdfUrl(sessionId)}
            target="_blank"
            rel="noreferrer"
            className="flex items-center gap-2 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 px-3 py-1.5 text-xs font-medium text-slate-300 transition-colors"
          >
            <FileDown size={13} />
            Export PDF
          </a>
        </div>

      </header>

      {/* ── MAIN GRID ───────────────────────────────────────────── */}
      <div className="flex-1 grid grid-cols-[300px_1fr_300px] gap-0 overflow-hidden">

        {/* LEFT — Situation Room + Timeline */}
        <div className="border-r border-slate-800 flex flex-col overflow-y-auto">
          <div className="p-4 space-y-4">

            <SituationRoom incident={incident} />

            {/* Timeline */}
            <div className="bg-slate-900 border border-slate-700 rounded-2xl p-5">
              <p className="text-[10px] font-semibold uppercase tracking-widest text-slate-500 mb-3">Incident Timeline</p>
              {incident.timeline && incident.timeline.length > 0 ? (
                <div className="space-y-3">
                  {[...incident.timeline].reverse().map((item, i) => (
                    <div key={i} className="flex gap-3">
                      <div className="flex flex-col items-center">
                        <span className="h-2 w-2 rounded-full bg-violet-500 shrink-0 mt-1" />
                        {i < incident.timeline.length - 1 && <div className="w-px flex-1 bg-slate-700 mt-1" />}
                      </div>
                      <div className="pb-3">
                        <p className="font-mono text-[10px] text-slate-500">{item.timestamp}</p>
                        <p className="text-xs font-semibold text-slate-200 mt-0.5">{item.event}</p>
                        <p className="text-[11px] text-slate-500 leading-relaxed mt-0.5">{item.details}</p>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-xs text-slate-600">No events yet.</p>
              )}
            </div>

          </div>
        </div>

        {/* CENTER — Map + Live AI Brief */}
        <div className="flex flex-col overflow-hidden">
          <div className="flex-1 relative">
            <ResponderMap
              incidentLocation={{ lat: 41.8781, lng: -87.6298 }}
              units={mapUnits.length > 0 ? mapUnits : [{ name: "Awaiting dispatch", lat: 41.875, lng: -87.63 }]}
            />
            {/* Map overlay — incident type badge */}
            <div className="absolute top-3 left-3 z-[1000] flex items-center gap-2 rounded-xl bg-slate-950/80 backdrop-blur border border-slate-700 px-3 py-2">
              <span className="h-2 w-2 rounded-full bg-red-500 animate-pulse" />
              <span className="text-xs font-semibold text-white">Live Responder Map</span>
            </div>
            {/* ETA overlay */}
            {incident.dispatch_status && incident.dispatch_status !== "ARRIVED" && etaCountdown !== null && etaCountdown > 0 && (
              <div className="absolute top-3 right-3 z-[1000] rounded-xl bg-slate-950/80 backdrop-blur border border-slate-700 px-3 py-2 text-center">
                <p className="text-[10px] text-slate-400 uppercase tracking-widest">ETA</p>
                <p className="font-mono text-lg font-bold text-white leading-none">
                  {Math.floor(etaCountdown / 60)}:{String(etaCountdown % 60).padStart(2, "0")}
                </p>
              </div>
            )}
          </div>

          {/* Live AI Brief — streams from Nova Lite via SSE */}
          {(streamText || streaming) && (
            <div className="border-t border-slate-800 bg-slate-900/60 px-5 py-4">
              <div className="flex items-center gap-2 mb-2">
                <span className="h-1.5 w-1.5 rounded-full bg-violet-400 animate-pulse" />
                <span className="text-[10px] font-semibold uppercase tracking-widest text-violet-400">
                  Live AI Situation Brief
                </span>
                {streaming && (
                  <span className="ml-auto text-[10px] text-slate-500 animate-pulse">Nova Lite streaming...</span>
                )}
              </div>
              <p className="text-sm text-slate-200 leading-relaxed">
                {streamText}
                {streaming && <span className="inline-block w-1.5 h-3.5 bg-violet-400 animate-pulse ml-0.5 align-middle" />}
              </p>
            </div>
          )}
        </div>

        {/* RIGHT — Resource Board + Responder Brief */}
        <div className="border-l border-slate-800 flex flex-col overflow-y-auto">
          <div className="p-4 space-y-4">
            <ResourceBoard incident={incident} etaCountdown={etaCountdown} />
            <ResponderBrief incident={incident} />
          </div>
        </div>

      </div>

      {/* ── COMMAND STRIP ───────────────────────────────────────── */}
      <CommandStrip incident={incident} sessionId={sessionId} elapsedSeconds={elapsedSeconds} />

    </div>
  );
}
