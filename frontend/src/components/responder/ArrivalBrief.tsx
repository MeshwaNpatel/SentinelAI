"use client";

import { Brain, Zap, Loader2 } from "lucide-react";
import { IncidentResponse } from "@/lib/api";

interface Props {
  incident: IncidentResponse;
  role: string;
}

function getRoleBriefPoints(incident: IncidentResponse, role: string): string[] | null {
  const briefs = incident.responder_briefs;
  if (!briefs) return null;

  if (role === "fire")      return briefs.fire_brigade?.points ?? null;
  if (role === "ambulance") return briefs.ems?.points ?? null;
  if (role === "police")    return briefs.police?.points ?? null;
  return null;
}

function getRoleColor(role: string) {
  if (role === "fire")      return { dot: "bg-orange-400", text: "text-orange-400", border: "border-orange-500/30", bg: "bg-orange-500/5", label: "bg-orange-400/15 text-orange-400" };
  if (role === "ambulance") return { dot: "bg-blue-400",   text: "text-blue-400",   border: "border-blue-500/30",   bg: "bg-blue-500/5",   label: "bg-blue-400/15 text-blue-400" };
  if (role === "police")    return { dot: "bg-violet-400", text: "text-violet-400", border: "border-violet-500/30", bg: "bg-violet-500/5", label: "bg-violet-400/15 text-violet-400" };
  return { dot: "bg-slate-400", text: "text-slate-400", border: "border-slate-700", bg: "bg-slate-800", label: "bg-slate-700 text-slate-300" };
}

function getRoleIntelLabel(role: string) {
  if (role === "fire")      return "Fire Brigade Intelligence";
  if (role === "ambulance") return "EMS / Ambulance Intelligence";
  if (role === "police")    return "Police Intelligence";
  return "Responder Intelligence";
}

export default function ArrivalBrief({ incident, role }: Props) {
  const points = getRoleBriefPoints(incident, role);
  const colors = getRoleColor(role);
  const hasTriage = (incident.triage_conversation?.length ?? 0) > 0;

  return (
    <div className="bg-slate-900 border border-slate-700 rounded-2xl p-5 flex flex-col gap-4">
      <div className="flex items-center gap-2">
        <Brain size={15} className="text-violet-400" />
        <span className="text-xs font-semibold tracking-widest text-violet-400 uppercase">AI Pre-Arrival Intelligence</span>
        <div className="ml-auto flex items-center gap-1.5">
          <span className="h-1.5 w-1.5 rounded-full bg-green-400 animate-pulse" />
          <span className="text-[10px] text-slate-400">Live</span>
        </div>
      </div>

      {/* Situation overview */}
      <div className="rounded-xl bg-violet-400/5 border border-violet-500/20 p-4">
        <div className="flex items-center gap-1.5 mb-2">
          <Zap size={11} className="text-violet-400" />
          <span className="text-[10px] font-semibold text-violet-400 uppercase tracking-widest">Situation</span>
        </div>
        <p className="text-sm text-slate-200 leading-relaxed">
          <span className="font-bold text-white">{incident.incident_type}</span>
          {" — "}
          <span className={`font-bold ${incident.severity === "HIGH" ? "text-red-400" : incident.severity === "MEDIUM" ? "text-orange-400" : "text-yellow-400"}`}>
            {incident.severity}
          </span>
          {" severity"}
          {incident.transcript ? `. ${incident.transcript.slice(0, 120)}${incident.transcript.length > 120 ? "..." : ""}` : "."}
        </p>
      </div>

      {/* Role-specific intelligence from triage */}
      {points && points.length > 0 ? (
        <div className={`rounded-xl border ${colors.border} ${colors.bg} overflow-hidden`}>
          <div className={`flex items-center gap-2 px-4 py-2.5 border-b ${colors.border}`}>
            <span className={`h-1.5 w-1.5 rounded-full ${colors.dot}`} />
            <span className={`text-[10px] font-bold uppercase tracking-widest ${colors.text}`}>
              {getRoleIntelLabel(role)}
            </span>
            <span className="ml-auto text-[10px] text-slate-600 font-mono">From Caller Triage</span>
          </div>
          <ul className="px-4 py-3 space-y-2.5">
            {points.map((pt, i) => (
              <li key={i} className="flex items-start gap-2.5">
                <span className={`mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full ${colors.dot}`} />
                <span className="text-sm text-slate-200 leading-relaxed">{pt}</span>
              </li>
            ))}
          </ul>
        </div>
      ) : hasTriage ? (
        /* Triage happened but briefs not yet generated */
        <div className="flex items-center gap-3 rounded-xl border border-slate-700 bg-slate-800 px-4 py-3">
          <Loader2 size={14} className="text-slate-500 animate-spin shrink-0" />
          <span className="text-xs text-slate-500">Intelligence briefing generating...</span>
        </div>
      ) : (
        /* No triage yet */
        <div className="rounded-xl border border-slate-700 bg-slate-800/60 px-4 py-3">
          <p className="text-xs text-slate-500 leading-relaxed">
            Caller triage in progress — role-specific intelligence will appear here once complete.
          </p>
        </div>
      )}

      {/* Protocol reference */}
      {incident.retrieved_context && (
        <div className="rounded-xl bg-slate-800 border border-slate-700 p-3">
          <p className="text-[10px] font-semibold text-slate-500 uppercase tracking-widest mb-1">Protocol Reference</p>
          <p className="text-[11px] text-slate-400 leading-relaxed line-clamp-3">{incident.retrieved_context}</p>
        </div>
      )}
    </div>
  );
}
