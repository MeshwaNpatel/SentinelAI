"use client";

import { Ambulance, Flame, Shield, Navigation, CheckCircle2, Clock, AlertCircle } from "lucide-react";
import { IncidentResponse } from "@/lib/api";

interface Props {
  incident: IncidentResponse;
  currentRole: string;
}

const STATUS_CONFIG: Record<string, { label: string; dot: string; text: string }> = {
  ASSIGNED:   { label: "Assigned",    dot: "bg-yellow-400",                     text: "text-yellow-300" },
  EN_ROUTE:   { label: "En Route",    dot: "bg-blue-400 animate-pulse",          text: "text-blue-300" },
  NEAR_SCENE: { label: "Near Scene",  dot: "bg-orange-400 animate-pulse",        text: "text-orange-300" },
  ARRIVED:    { label: "On Scene",    dot: "bg-green-400",                       text: "text-green-300" },
};

function unitType(name: string): "ambulance" | "fire" | "police" {
  const n = name.toLowerCase();
  if (n.includes("ambulance") || n.includes("paramedic") || n.includes("ems") || n.includes("medical")) return "ambulance";
  if (n.includes("fire") || n.includes("truck")) return "fire";
  return "police";
}

function UnitIcon({ type }: { type: string }) {
  if (type === "ambulance") return <Ambulance size={14} className="text-blue-400" />;
  if (type === "fire") return <Flame size={14} className="text-orange-400" />;
  if (type === "police") return <Shield size={14} className="text-violet-400" />;
  return <AlertCircle size={14} className="text-slate-400" />;
}

function roleToType(role: string): string {
  if (role === "ambulance") return "ambulance";
  if (role === "fire") return "fire";
  if (role === "police") return "police";
  return "";
}

export default function UnitCoordination({ incident, currentRole }: Props) {
  const units = incident.assigned_units ?? [];
  const status = incident.dispatch_status;
  const statusCfg = status ? STATUS_CONFIG[status] : null;
  const etaSec = incident.eta_seconds;

  // Group: current role units first, then others
  const myType = roleToType(currentRole);
  const myUnits = units.filter(u => unitType(u) === myType);
  const otherUnits = units.filter(u => unitType(u) !== myType);

  const roleLabel = (r: string) => r === "ambulance" ? "EMS" : r === "fire" ? "Fire" : "Police";
  const roleColor = (r: string) => r === "ambulance" ? "text-blue-400" : r === "fire" ? "text-orange-400" : "text-violet-400";

  return (
    <div className="bg-slate-900 border border-slate-700 rounded-2xl p-5 flex flex-col gap-4">
      <div className="flex items-center gap-2">
        <Navigation size={14} className="text-slate-400" />
        <span className="text-xs font-semibold tracking-widest uppercase text-slate-400">Unit Coordination</span>
      </div>

      {/* Overall status */}
      {statusCfg && (
        <div className="flex items-center justify-between rounded-xl bg-slate-800 border border-slate-700 px-3 py-2.5">
          <div className="flex items-center gap-2">
            <span className={`h-2 w-2 rounded-full ${statusCfg.dot}`} />
            <span className={`text-sm font-semibold ${statusCfg.text}`}>{statusCfg.label}</span>
          </div>
          {status !== "ARRIVED" && etaSec != null && etaSec > 0 && (
            <div className="flex items-center gap-1.5">
              <Clock size={11} className="text-slate-500" />
              <span className="font-mono text-xs text-slate-300">{Math.floor(etaSec / 60)}:{String(etaSec % 60).padStart(2, "0")}</span>
            </div>
          )}
          {status === "ARRIVED" && (
            <CheckCircle2 size={13} className="text-green-400" />
          )}
        </div>
      )}

      {units.length === 0 ? (
        <p className="text-xs text-slate-600">No units dispatched yet.</p>
      ) : (
        <>
          {/* My units */}
          {myUnits.length > 0 && (
            <div>
              <p className={`text-[10px] font-semibold uppercase tracking-widest mb-2 ${roleColor(currentRole)}`}>
                Your Unit{myUnits.length > 1 ? "s" : ""} ({roleLabel(currentRole)})
              </p>
              <div className="space-y-2">
                {myUnits.map((unit, i) => (
                  <div key={i} className={`flex items-center justify-between rounded-xl border px-3 py-2.5
                    ${currentRole === "ambulance" ? "bg-blue-400/5 border-blue-500/20" :
                      currentRole === "fire" ? "bg-orange-400/5 border-orange-500/20" :
                      "bg-violet-400/5 border-violet-500/20"}`}>
                    <div className="flex items-center gap-2.5">
                      <UnitIcon type={unitType(unit)} />
                      <span className="text-sm text-white font-medium">{unit}</span>
                      <span className={`text-[10px] font-semibold rounded px-1.5 py-0.5 bg-slate-800 ${roleColor(currentRole)}`}>YOU</span>
                    </div>
                    {status === "ARRIVED"
                      ? <CheckCircle2 size={13} className="text-green-400" />
                      : <Navigation size={13} className={`${statusCfg?.dot.includes("blue") ? "text-blue-400" : "text-slate-400"} animate-pulse`} />}
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Other units */}
          {otherUnits.length > 0 && (
            <div>
              <p className="text-[10px] font-semibold uppercase tracking-widest text-slate-500 mb-2">Other Units on Scene</p>
              <div className="space-y-2">
                {otherUnits.map((unit, i) => {
                  const uType = unitType(unit);
                  return (
                    <div key={i} className="flex items-center justify-between rounded-xl bg-slate-800 border border-slate-700 px-3 py-2.5">
                      <div className="flex items-center gap-2.5">
                        <UnitIcon type={uType} />
                        <div>
                          <span className="text-sm text-slate-200 font-medium">{unit}</span>
                          <p className={`text-[10px] ${roleColor(uType)}`}>{roleLabel(uType)}</p>
                        </div>
                      </div>
                      {status === "ARRIVED"
                        ? <CheckCircle2 size={13} className="text-green-400" />
                        : <Navigation size={13} className="text-slate-500" />}
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </>
      )}

      {/* Coordination notes */}
      <div className="rounded-xl bg-slate-800/60 border border-slate-700 p-3 space-y-1.5">
        <p className="text-[10px] font-semibold uppercase tracking-widest text-slate-500 mb-1.5">Coordination Protocol</p>
        {currentRole === "ambulance" && (
          <>
            <p className="text-[11px] text-slate-400">• Wait for police to secure scene before patient contact</p>
            <p className="text-[11px] text-slate-400">• Coordinate with fire for extrication if patient is trapped</p>
            <p className="text-[11px] text-slate-400">• Relay patient status to command every 5 minutes</p>
          </>
        )}
        {currentRole === "fire" && (
          <>
            <p className="text-[11px] text-slate-400">• Notify EMS before any patient extraction</p>
            <p className="text-[11px] text-slate-400">• Request police to maintain scene perimeter</p>
            <p className="text-[11px] text-slate-400">• Report structural findings to incident command immediately</p>
          </>
        )}
        {currentRole === "police" && (
          <>
            <p className="text-[11px] text-slate-400">• Clear access lane for EMS before they arrive</p>
            <p className="text-[11px] text-slate-400">• Notify fire of any structural or hazmat concerns</p>
            <p className="text-[11px] text-slate-400">• Maintain single command contact point for all units</p>
          </>
        )}
      </div>
    </div>
  );
}
