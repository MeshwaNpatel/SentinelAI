"use client";

import { useEffect, useMemo, useState } from "react";
import { useParams } from "next/navigation";
import dynamic from "next/dynamic";
import { Radio, RefreshCw, Ambulance, Flame, Shield } from "lucide-react";
import { getIncident, IncidentResponse } from "@/lib/api";
import ArrivalBrief from "@/components/responder/ArrivalBrief";
import TriageFeed from "@/components/responder/TriageFeed";
import ArrivalChecklist from "@/components/responder/ArrivalChecklist";
import HazardWarnings from "@/components/responder/HazardWarnings";
import UnitCoordination from "@/components/responder/UnitCoordination";

const ResponderMap = dynamic(() => import("@/components/maps/ResponderMap"), { ssr: false });

const ROLE_CONFIG: Record<string, { label: string; icon: React.ElementType; color: string; bg: string }> = {
  ambulance: { label: "EMS / Ambulance", icon: Ambulance, color: "text-blue-400", bg: "bg-blue-400/10 border-blue-500/30" },
  fire:      { label: "Fire Fighter",    icon: Flame,     color: "text-orange-400", bg: "bg-orange-400/10 border-orange-500/30" },
  police:    { label: "Police / Security", icon: Shield,  color: "text-violet-400", bg: "bg-violet-400/10 border-violet-500/30" },
};

const DISPATCH_STATUS_LABEL: Record<string, string> = {
  ASSIGNED: "Assigned",
  EN_ROUTE: "En Route",
  NEAR_SCENE: "Near Scene",
  ARRIVED: "On Scene",
};

export default function ResponderPage() {
  const params = useParams();
  const sessionId = useMemo(() => {
    const raw = params?.sessionId;
    if (typeof raw === "string") return raw;
    if (Array.isArray(raw)) return raw[0];
    return "";
  }, [params]);

  const role = useMemo(() => {
    const raw = params?.role;
    if (typeof raw === "string") return raw.toLowerCase();
    if (Array.isArray(raw)) return raw[0].toLowerCase();
    return "ambulance";
  }, [params]);

  const [incident, setIncident] = useState<IncidentResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [clock, setClock] = useState(new Date());
  const [etaCountdown, setEtaCountdown] = useState<number | null>(null);

  /* ---- Clock ---- */
  useEffect(() => {
    const t = setInterval(() => setClock(new Date()), 1000);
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

  const mapUnits = useMemo(() => {
    if (!incident?.assigned_units?.length) return [];
    const locs = incident.unit_locations ?? [];
    return incident.assigned_units.map((name, i) => {
      const loc = locs[i] ?? { lat: 41.875 + i * 0.005, lng: -87.63 + i * 0.005 };
      return { name, lat: loc.lat, lng: loc.lng };
    });
  }, [incident?.assigned_units?.join(","), incident?.unit_locations]);

  const roleCfg = ROLE_CONFIG[role] ?? ROLE_CONFIG["ambulance"];
  const RoleIcon = roleCfg.icon;

  const timeString = clock.toLocaleTimeString("en-US", { hour: "2-digit", minute: "2-digit", second: "2-digit", hour12: false });

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-950 flex items-center justify-center">
        <div className="flex flex-col items-center gap-4">
          <RefreshCw size={24} className="text-violet-400 animate-spin" />
          <p className="text-slate-400 text-sm tracking-widest uppercase">Loading briefing...</p>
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

  const statusLabel = DISPATCH_STATUS_LABEL[incident.dispatch_status ?? ""] ?? "Standby";
  const etaMins = etaCountdown !== null ? Math.floor(etaCountdown / 60) : null;
  const etaSecs = etaCountdown !== null ? etaCountdown % 60 : null;

  return (
    <div className="min-h-screen bg-slate-950 text-white flex flex-col">

      {/* ── TOP NAV ── */}
      <header className="flex items-center justify-between px-6 py-3 bg-slate-950 border-b border-slate-800">
        <div className="flex items-center gap-3">
          <Radio size={14} className="text-red-500" />
          <span className="font-bold tracking-widest text-white text-sm uppercase">SentinelAI</span>
          <div className="h-4 w-px bg-slate-700" />
          <div className={`flex items-center gap-2 rounded-lg border px-3 py-1 ${roleCfg.bg}`}>
            <RoleIcon size={13} className={roleCfg.color} />
            <span className={`text-xs font-semibold uppercase tracking-widest ${roleCfg.color}`}>{roleCfg.label}</span>
          </div>
          <div className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider
            ${incident.severity === "HIGH" ? "bg-red-500/20 text-red-400 border border-red-500/40" :
              incident.severity === "MEDIUM" ? "bg-orange-500/20 text-orange-400 border border-orange-500/40" :
              "bg-yellow-500/20 text-yellow-400 border border-yellow-500/40"}`}>
            {incident.severity}
          </div>
        </div>

        <div className="flex items-center gap-5">
          {/* ETA */}
          {incident.dispatch_status !== "ARRIVED" && etaCountdown !== null && etaCountdown > 0 ? (
            <div className="flex items-center gap-2 rounded-xl bg-slate-900 border border-slate-700 px-4 py-2">
              <span className="text-[10px] text-slate-400 uppercase tracking-widest">ETA</span>
              <span className="font-mono text-lg font-bold text-white leading-none">
                {etaMins}:{String(etaSecs).padStart(2, "0")}
              </span>
            </div>
          ) : incident.dispatch_status === "ARRIVED" ? (
            <div className="flex items-center gap-2 rounded-xl bg-green-400/10 border border-green-500/30 px-4 py-2">
              <span className="h-2 w-2 rounded-full bg-green-400" />
              <span className="text-sm font-bold text-green-400">ON SCENE</span>
            </div>
          ) : null}

          {/* Status */}
          <div className="text-right">
            <p className="font-mono text-sm font-bold text-white tracking-widest">{timeString}</p>
            <p className="text-[10px] text-slate-500">{statusLabel}</p>
          </div>
          <div className="font-mono text-[11px] text-slate-600 tracking-widest">#{sessionId.slice(0, 8).toUpperCase()}</div>
        </div>
      </header>

      {/* ── MAIN GRID ── */}
      <div className="flex-1 grid grid-cols-[1fr_320px] gap-0 overflow-hidden">

        {/* LEFT — Map + Briefing */}
        <div className="flex flex-col overflow-hidden border-r border-slate-800">

          {/* Map */}
          <div className="relative h-64 shrink-0">
            <ResponderMap
              incidentLocation={{ lat: 41.8781, lng: -87.6298 }}
              units={mapUnits.length > 0 ? mapUnits : [{ name: "Awaiting dispatch", lat: 41.875, lng: -87.63 }]}
            />
            <div className="absolute top-3 left-3 z-[1000] flex items-center gap-2 rounded-xl bg-slate-950/80 backdrop-blur border border-slate-700 px-3 py-2">
              <span className="h-2 w-2 rounded-full bg-red-500 animate-pulse" />
              <span className="text-xs font-semibold text-white">Navigation to Scene</span>
            </div>
            {/* Incident location pin label */}
            <div className="absolute bottom-3 left-3 z-[1000] rounded-xl bg-slate-950/80 backdrop-blur border border-slate-700 px-3 py-2">
              <p className="text-[10px] text-slate-400 uppercase tracking-widest">Scene</p>
              <p className="text-xs font-semibold text-white">41.8781° N, 87.6298° W</p>
            </div>
          </div>

          {/* Briefing area */}
          <div className="flex-1 overflow-y-auto p-4 space-y-4">
            <ArrivalBrief incident={incident} role={role} />
            <TriageFeed incident={incident} role={role} />
            <ArrivalChecklist incident={incident} role={role} />
          </div>
        </div>

        {/* RIGHT — Hazards + Units */}
        <div className="flex flex-col overflow-y-auto p-4 gap-4">
          <HazardWarnings incident={incident} role={role} />
          <UnitCoordination incident={incident} currentRole={role} />
        </div>

      </div>
    </div>
  );
}
