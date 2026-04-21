"use client";

import { useEffect, useState } from "react";
import { Brain, FileImage, FileVideo, FileText, Zap } from "lucide-react";
import { IncidentResponse } from "@/lib/api";

interface Props {
  incident: IncidentResponse;
}

const SEVERITY_RING: Record<string, string> = {
  HIGH: "text-red-400 border-red-500",
  MEDIUM: "text-orange-400 border-orange-500",
  LOW: "text-yellow-400 border-yellow-500",
};

function buildNarrative(incident: IncidentResponse): string {
  const type = incident.incident_type || "Emergency";
  const severity = incident.severity || "UNKNOWN";
  const transcript = incident.transcript;
  const summary = incident.summary;
  const status = incident.dispatch_status;
  const eta = incident.eta_seconds;
  const units = incident.assigned_units ?? [];

  let parts: string[] = [];

  if (transcript) parts.push(`Caller reported: "${transcript}".`);
  if (summary && summary !== "Emergency session created. Awaiting incident details.") parts.push(summary);
  if (units.length > 0) {
    const unitList = units.join(", ");
    if (status === "ASSIGNED") parts.push(`${unitList} ${units.length > 1 ? "have" : "has"} been assigned and are preparing to deploy.`);
    else if (status === "EN_ROUTE") parts.push(`${unitList} ${units.length > 1 ? "are" : "is"} currently en route${eta ? ` — ETA ${Math.ceil(eta / 60)} min` : ""}.`);
    else if (status === "NEAR_SCENE") parts.push(`${unitList} ${units.length > 1 ? "are" : "is"} approaching the scene.`);
    else if (status === "ARRIVED") parts.push(`${unitList} ${units.length > 1 ? "have" : "has"} arrived on scene and are initiating response.`);
  }

  if (parts.length === 0) return `A ${severity.toLowerCase()} severity ${type} has been registered. Awaiting further details from the caller.`;
  return parts.join(" ");
}

export default function SituationRoom({ incident }: Props) {
  const [tick, setTick] = useState(0);

  // Re-render narrative every 5s to keep in sync
  useEffect(() => {
    const t = setInterval(() => setTick((p) => p + 1), 5000);
    return () => clearInterval(t);
  }, []);

  const narrative = buildNarrative(incident);
  const severityColor = SEVERITY_RING[incident.severity] ?? "text-slate-400 border-slate-500";
  const scoreColor = incident.severity === "HIGH" ? "text-red-400" : incident.severity === "MEDIUM" ? "text-orange-400" : "text-yellow-400";
  const evidenceCount = incident.evidence?.length ?? 0;
  const imageCount = incident.evidence?.filter(e => e.file_type?.startsWith("image")).length ?? 0;
  const videoCount = incident.evidence?.filter(e => e.file_type?.startsWith("video")).length ?? 0;
  const docCount = evidenceCount - imageCount - videoCount;

  return (
    <div className="bg-slate-900 border border-slate-700 rounded-2xl p-5 flex flex-col gap-5">

      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Brain size={16} className="text-violet-400" />
          <span className="text-xs font-semibold tracking-widest text-violet-400 uppercase">AI Situation Room</span>
        </div>
        <div className="flex items-center gap-1.5">
          <span className="h-2 w-2 rounded-full bg-green-400 animate-pulse" />
          <span className="text-xs text-slate-400">Live</span>
        </div>
      </div>

      {/* Severity + Score */}
      <div className="flex items-center gap-4">
        <div className={`flex h-16 w-16 shrink-0 flex-col items-center justify-center rounded-full border-2 ${severityColor}`}>
          <span className={`text-lg font-bold leading-none ${scoreColor}`}>{Math.round(incident.severity_score)}</span>
          <span className="text-[9px] text-slate-500 uppercase tracking-wide">score</span>
        </div>
        <div>
          <div className="flex items-center gap-2">
            <span className={`text-sm font-bold uppercase tracking-wider ${scoreColor}`}>{incident.severity} SEVERITY</span>
            <span className="rounded bg-slate-800 px-2 py-0.5 text-xs text-slate-400">{incident.incident_type}</span>
          </div>
          <p className="text-xs text-slate-500 mt-0.5">Dispatch Priority: <span className="text-slate-300 font-medium">{incident.dispatch_priority ?? "—"}</span></p>
        </div>
      </div>

      {/* AI Narrative */}
      <div className="rounded-xl bg-slate-800/60 border border-slate-700 p-4">
        <div className="flex items-center gap-2 mb-2">
          <Zap size={12} className="text-violet-400" />
          <span className="text-[10px] font-semibold text-violet-400 uppercase tracking-widest">AI Narrative</span>
        </div>
        <p className="text-sm leading-relaxed text-slate-200">{narrative}</p>
      </div>

      {/* Transcript */}
      {incident.transcript && (
        <div>
          <p className="text-[10px] font-semibold uppercase tracking-widest text-slate-500 mb-1.5">Caller Transcript</p>
          <div className="rounded-xl bg-slate-800 border border-slate-700 p-3">
            <p className="text-sm text-slate-300 leading-relaxed italic">"{incident.transcript}"</p>
          </div>
        </div>
      )}

      {/* Evidence Strip */}
      <div>
        <p className="text-[10px] font-semibold uppercase tracking-widest text-slate-500 mb-1.5">Evidence</p>
        {evidenceCount === 0 ? (
          <p className="text-xs text-slate-600">No evidence uploaded yet.</p>
        ) : (
          <div className="flex gap-3">
            {imageCount > 0 && (
              <div className="flex items-center gap-1.5 rounded-lg bg-slate-800 border border-slate-700 px-3 py-2">
                <FileImage size={13} className="text-blue-400" />
                <span className="text-xs text-slate-300">{imageCount} image{imageCount > 1 ? "s" : ""}</span>
              </div>
            )}
            {videoCount > 0 && (
              <div className="flex items-center gap-1.5 rounded-lg bg-slate-800 border border-slate-700 px-3 py-2">
                <FileVideo size={13} className="text-purple-400" />
                <span className="text-xs text-slate-300">{videoCount} video{videoCount > 1 ? "s" : ""}</span>
              </div>
            )}
            {docCount > 0 && (
              <div className="flex items-center gap-1.5 rounded-lg bg-slate-800 border border-slate-700 px-3 py-2">
                <FileText size={13} className="text-green-400" />
                <span className="text-xs text-slate-300">{docCount} doc{docCount > 1 ? "s" : ""}</span>
              </div>
            )}
          </div>
        )}
      </div>

    </div>
  );
}
