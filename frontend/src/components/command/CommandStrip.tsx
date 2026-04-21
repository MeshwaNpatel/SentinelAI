"use client";

import { Lightbulb, Clock3, Hash } from "lucide-react";
import { IncidentResponse } from "@/lib/api";

interface Props {
  incident: IncidentResponse;
  sessionId: string;
  elapsedSeconds: number;
}

const TYPE_COLOR: Record<string, string> = {
  "Fire Emergency":    "text-orange-400 bg-orange-400/10 border-orange-500/30",
  "Medical Emergency": "text-blue-400 bg-blue-400/10 border-blue-500/30",
  "Injury Emergency":  "text-yellow-400 bg-yellow-400/10 border-yellow-500/30",
  "General Emergency": "text-slate-400 bg-slate-400/10 border-slate-500/30",
};

export default function CommandStrip({ incident, sessionId, elapsedSeconds }: Props) {
  const typeColor = TYPE_COLOR[incident.incident_type] ?? TYPE_COLOR["General Emergency"];
  const elapsed = `${Math.floor(elapsedSeconds / 60)}m ${elapsedSeconds % 60}s`;

  // Pull AI action recommendations from immediate_action_plan (first 2)
  const recs = incident.immediate_action_plan?.slice(0, 2) ?? [];

  return (
    <div className="border-t border-slate-800 bg-slate-950 px-6 py-3 flex items-center gap-6 overflow-x-auto">

      {/* Session ID */}
      <div className="flex items-center gap-2 shrink-0">
        <Hash size={11} className="text-slate-600" />
        <span className="font-mono text-[11px] text-slate-500 tracking-widest">{sessionId.slice(0, 8).toUpperCase()}</span>
      </div>

      <div className="h-4 w-px bg-slate-800 shrink-0" />

      {/* Incident type badge */}
      <div className={`shrink-0 rounded-md border px-2.5 py-1 text-[11px] font-semibold uppercase tracking-wider ${typeColor}`}>
        {incident.incident_type}
      </div>

      <div className="h-4 w-px bg-slate-800 shrink-0" />

      {/* Elapsed time */}
      <div className="flex items-center gap-1.5 shrink-0">
        <Clock3 size={11} className="text-slate-500" />
        <span className="text-[11px] text-slate-500">Active for <span className="text-slate-300 font-semibold">{elapsed}</span></span>
      </div>

      <div className="h-4 w-px bg-slate-800 shrink-0" />

      {/* AI Action Recs */}
      {recs.length > 0 && (
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-1.5 shrink-0">
            <Lightbulb size={11} className="text-violet-400" />
            <span className="text-[10px] font-semibold uppercase tracking-widest text-violet-400">AI</span>
          </div>
          {recs.map((rec, i) => (
            <span key={i} className="text-[11px] text-slate-400 shrink-0">
              {i > 0 && <span className="mr-3 text-slate-700">·</span>}
              {rec}
            </span>
          ))}
        </div>
      )}

    </div>
  );
}
