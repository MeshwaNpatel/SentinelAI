"use client";

import { Ambulance, Flame, Shield, CheckCircle2, Navigation, Clock, AlertCircle } from "lucide-react";
import { IncidentResponse } from "@/lib/api";

interface Props {
  incident: IncidentResponse;
  etaCountdown: number | null;
}

const STATUS_CONFIG: Record<string, { label: string; dot: string; text: string; bg: string }> = {
  ASSIGNED:   { label: "Assigned",    dot: "bg-yellow-400", text: "text-yellow-300", bg: "bg-yellow-400/10 border-yellow-500/30" },
  EN_ROUTE:   { label: "En Route",    dot: "bg-blue-400 animate-pulse", text: "text-blue-300", bg: "bg-blue-400/10 border-blue-500/30" },
  NEAR_SCENE: { label: "Near Scene",  dot: "bg-orange-400 animate-pulse", text: "text-orange-300", bg: "bg-orange-400/10 border-orange-500/30" },
  ARRIVED:    { label: "On Scene",    dot: "bg-green-400", text: "text-green-300", bg: "bg-green-400/10 border-green-500/30" },
};

function unitIcon(name: string) {
  const n = name.toLowerCase();
  if (n.includes("ambulance") || n.includes("paramedic") || n.includes("ems") || n.includes("medical") || n.includes("cardiac"))
    return <Ambulance size={14} className="text-blue-400" />;
  if (n.includes("fire")) return <Flame size={14} className="text-orange-400" />;
  if (n.includes("police")) return <Shield size={14} className="text-violet-400" />;
  return <AlertCircle size={14} className="text-slate-400" />;
}

const DISPATCH_PRIORITY_COLOR: Record<string, string> = {
  IMMEDIATE: "text-red-400 bg-red-400/10 border-red-500/40",
  HIGH:      "text-orange-400 bg-orange-400/10 border-orange-500/40",
  MEDIUM:    "text-yellow-400 bg-yellow-400/10 border-yellow-500/40",
  LOW:       "text-green-400 bg-green-400/10 border-green-500/40",
};

export default function ResourceBoard({ incident, etaCountdown }: Props) {
  const status = incident.dispatch_status;
  const statusCfg = status ? STATUS_CONFIG[status] : null;
  const units = incident.assigned_units ?? [];
  const priority = incident.dispatch_priority ?? "MEDIUM";
  const priorityColor = DISPATCH_PRIORITY_COLOR[priority] ?? DISPATCH_PRIORITY_COLOR.MEDIUM;

  const etaMins = etaCountdown !== null ? Math.floor(etaCountdown / 60) : null;
  const etaSecs = etaCountdown !== null ? etaCountdown % 60 : null;

  return (
    <div className="bg-slate-900 border border-slate-700 rounded-2xl p-5 flex flex-col gap-5">

      {/* Header */}
      <div className="flex items-center justify-between">
        <span className="text-xs font-semibold tracking-widest text-slate-400 uppercase">Resource Board</span>
        <span className={`rounded-md border px-2.5 py-1 text-xs font-bold tracking-wider uppercase ${priorityColor}`}>
          {priority}
        </span>
      </div>

      {/* Dispatch Status */}
      {statusCfg && (
        <div className={`rounded-xl border p-4 ${statusCfg.bg}`}>
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center gap-2">
              <span className={`h-2.5 w-2.5 rounded-full ${statusCfg.dot}`} />
              <span className={`text-sm font-semibold ${statusCfg.text}`}>{statusCfg.label}</span>
            </div>
            {status !== "ARRIVED" && etaCountdown !== null && etaCountdown > 0 && (
              <div className="flex items-center gap-1.5">
                <Clock size={12} className="text-slate-400" />
                <span className="font-mono text-sm font-bold text-white">
                  {etaMins}:{String(etaSecs).padStart(2, "0")}
                </span>
              </div>
            )}
            {status === "ARRIVED" && (
              <div className="flex items-center gap-1.5 text-green-400">
                <CheckCircle2 size={13} />
                <span className="text-xs font-semibold">On Scene</span>
              </div>
            )}
          </div>

          {/* Progress steps */}
          <div className="flex items-center gap-1">
            {["ASSIGNED", "EN_ROUTE", "NEAR_SCENE", "ARRIVED"].map((s, i) => {
              const steps = ["ASSIGNED", "EN_ROUTE", "NEAR_SCENE", "ARRIVED"];
              const filled = i <= steps.indexOf(status ?? "");
              return (
                <div key={s} className="flex-1">
                  <div className={`h-1.5 rounded-full transition-all duration-700 ${filled ? statusCfg.dot.replace("animate-pulse","").trim() : "bg-slate-700"}`} />
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Dispatched Units */}
      <div>
        <p className="text-[10px] font-semibold uppercase tracking-widest text-slate-500 mb-2">Dispatched Units</p>
        {units.length === 0 ? (
          <p className="text-xs text-slate-600">Awaiting dispatch...</p>
        ) : (
          <div className="space-y-2">
            {units.map((unit, i) => (
              <div key={i} className="flex items-center justify-between rounded-xl bg-slate-800 border border-slate-700 px-3 py-2.5">
                <div className="flex items-center gap-2.5">
                  {unitIcon(unit)}
                  <span className="text-sm text-slate-200 font-medium">{unit}</span>
                </div>
                <div className="flex items-center gap-1.5">
                  {status === "ARRIVED" ? (
                    <CheckCircle2 size={13} className="text-green-400" />
                  ) : status ? (
                    <Navigation size={13} className={status === "EN_ROUTE" || status === "NEAR_SCENE" ? "text-blue-400 animate-pulse" : "text-slate-500"} />
                  ) : null}
                  <span className={`text-[10px] font-semibold uppercase ${statusCfg?.text ?? "text-slate-500"}`}>
                    {statusCfg?.label ?? "Standby"}
                  </span>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Recommended Resources */}
      {incident.recommended_resources && incident.recommended_resources.length > 0 && (
        <div>
          <p className="text-[10px] font-semibold uppercase tracking-widest text-slate-500 mb-2">AI Recommendation</p>
          <div className="rounded-xl bg-slate-800/60 border border-slate-700 p-3 space-y-1.5">
            {incident.recommended_resources.map((r, i) => (
              <div key={i} className="flex items-center gap-2">
                <span className="h-1.5 w-1.5 rounded-full bg-violet-400 shrink-0" />
                <span className="text-xs text-slate-300">{r}</span>
              </div>
            ))}
          </div>
          {incident.resource_rationale && (
            <p className="mt-2 text-[11px] text-slate-500 leading-relaxed">{incident.resource_rationale}</p>
          )}
        </div>
      )}

    </div>
  );
}
