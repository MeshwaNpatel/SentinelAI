"use client";

import { AlertTriangle, Zap, Wind, Droplets, Flame, Shield, Activity } from "lucide-react";
import { IncidentResponse } from "@/lib/api";

interface Props {
  incident: IncidentResponse;
  role: string;
}

type Hazard = {
  icon: React.ElementType;
  label: string;
  desc: string;
  level: "critical" | "warning" | "info";
};

function getHazards(incident: IncidentResponse, role: string): Hazard[] {
  const t = (incident.transcript ?? "").toLowerCase();
  const type = incident.incident_type ?? "";
  const severity = incident.severity ?? "";
  const hazards: Hazard[] = [];

  // Universal hazards
  if (severity === "HIGH") {
    hazards.push({ icon: AlertTriangle, label: "High Severity", desc: "Scene is rated HIGH severity — expect critical conditions", level: "critical" });
  }

  if (role === "ambulance" || role === "fire") {
    if (t.includes("smoke") || t.includes("fumes")) {
      hazards.push({ icon: Wind, label: "Smoke / Fume Exposure", desc: "Respiratory hazard present — respiratory protection required", level: "critical" });
    }
    if (t.includes("chemical") || t.includes("hazmat") || t.includes("toxic")) {
      hazards.push({ icon: Droplets, label: "Chemical Hazard", desc: "Possible chemical or hazmat exposure — stage upwind", level: "critical" });
    }
  }

  if (role === "fire" || role === "ambulance") {
    if (t.includes("electrical") || t.includes("electric") || t.includes("server") || t.includes("power")) {
      hazards.push({ icon: Zap, label: "Electrical Risk", desc: "Electrical equipment involved — risk of electrocution", level: "critical" });
    }
  }

  if (type === "Fire Emergency") {
    if (role === "fire" || role === "ambulance") {
      hazards.push({ icon: Flame, label: "Structural Risk", desc: "Fire may compromise building integrity — monitor for collapse", level: "warning" });
    }
  }

  if (role === "police") {
    if (t.includes("weapon") || t.includes("gun") || t.includes("knife") || t.includes("threat")) {
      hazards.push({ icon: Shield, label: "Armed Threat Possible", desc: "Possible armed individual on scene — proceed with caution", level: "critical" });
    }
    if (t.includes("crowd") || t.includes("panic") || t.includes("chaotic")) {
      hazards.push({ icon: AlertTriangle, label: "Crowd Control Needed", desc: "Large or panicked crowd — risk of stampede or obstruction", level: "warning" });
    }
  }

  if (role === "ambulance") {
    if (t.includes("cardiac") || t.includes("not breathing") || t.includes("no pulse") || t.includes("unconscious")) {
      hazards.push({ icon: Activity, label: "Cardiac / Respiratory Event", desc: "Patient may need immediate CPR or defibrillation on arrival", level: "critical" });
    }
    if (t.includes("allerg") || t.includes("anaphylax")) {
      hazards.push({ icon: AlertTriangle, label: "Anaphylaxis Risk", desc: "Allergic reaction possible — epinephrine must be ready", level: "critical" });
    }
    if (t.includes("bleed") || t.includes("wound") || t.includes("stab") || t.includes("cut")) {
      hazards.push({ icon: Activity, label: "Hemorrhage Risk", desc: "Significant blood loss possible — bring hemorrhage control kit", level: "warning" });
    }
  }

  // General scene safety
  hazards.push({ icon: AlertTriangle, label: "Civilian Presence", desc: "Expect bystanders at scene — coordinate with police for access", level: "info" });

  return hazards;
}

const LEVEL_STYLE = {
  critical: { bg: "bg-red-400/10 border-red-500/40", text: "text-red-400", badge: "bg-red-500/20 text-red-400 border border-red-500/40" },
  warning:  { bg: "bg-orange-400/10 border-orange-500/40", text: "text-orange-400", badge: "bg-orange-500/20 text-orange-400 border border-orange-500/40" },
  info:     { bg: "bg-slate-800/60 border-slate-700", text: "text-slate-400", badge: "bg-slate-700 text-slate-400 border border-slate-600" },
};

export default function HazardWarnings({ incident, role }: Props) {
  const hazards = getHazards(incident, role);

  return (
    <div className="bg-slate-900 border border-slate-700 rounded-2xl p-5 flex flex-col gap-4">
      <div className="flex items-center gap-2">
        <AlertTriangle size={14} className="text-red-400" />
        <span className="text-xs font-semibold tracking-widest uppercase text-red-400">Hazard Warnings</span>
        <span className="ml-auto rounded-full bg-red-500/20 border border-red-500/40 px-2 py-0.5 text-[10px] font-bold text-red-400">
          {hazards.filter(h => h.level === "critical").length} CRITICAL
        </span>
      </div>

      <div className="space-y-2">
        {hazards.map((h, i) => {
          const style = LEVEL_STYLE[h.level];
          const Icon = h.icon;
          return (
            <div key={i} className={`flex items-start gap-3 rounded-xl border p-3 ${style.bg}`}>
              <Icon size={14} className={`${style.text} shrink-0 mt-0.5`} />
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 mb-0.5">
                  <span className={`text-xs font-semibold ${style.text}`}>{h.label}</span>
                  <span className={`rounded px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wider ${style.badge}`}>
                    {h.level}
                  </span>
                </div>
                <p className="text-[11px] text-slate-400 leading-relaxed">{h.desc}</p>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
