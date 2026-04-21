"use client";

import { useState } from "react";
import { CheckSquare, Square, ClipboardCheck } from "lucide-react";
import { IncidentResponse } from "@/lib/api";

interface Props {
  incident: IncidentResponse;
  role: string;
}

type ChecklistItem = { id: string; text: string; critical?: boolean };

function getChecklist(incident: IncidentResponse, role: string): ChecklistItem[] {
  const type = incident.incident_type ?? "";
  const severity = incident.severity ?? "";
  const t = (incident.transcript ?? "").toLowerCase();

  if (role === "ambulance") {
    const items: ChecklistItem[] = [
      { id: "a1", text: "Confirm scene is safe before patient approach", critical: true },
      { id: "a2", text: "Don PPE — gloves, mask", critical: true },
      { id: "a3", text: "Assess patient consciousness (AVPU scale)", critical: true },
      { id: "a4", text: "Check airway, breathing, circulation (ABC)", critical: true },
      { id: "a5", text: "Attach pulse oximeter and cardiac monitor" },
      { id: "a6", text: "Establish IV access if patient is unresponsive" },
    ];
    if (t.includes("not breathing") || t.includes("cardiac") || t.includes("arrest")) {
      items.push({ id: "a7", text: "Prepare AED — be ready for CPR", critical: true });
    }
    if (t.includes("bleed") || t.includes("wound")) {
      items.push({ id: "a8", text: "Apply direct pressure / tourniquet if indicated", critical: true });
    }
    if (type === "Medical Emergency" && severity === "HIGH") {
      items.push({ id: "a9", text: "Notify receiving hospital with pre-alert", critical: true });
    }
    items.push(
      { id: "a10", text: "Record patient vitals baseline" },
      { id: "a11", text: "Obtain patient history from bystanders" },
      { id: "a12", text: "Document time of first patient contact" },
    );
    return items;
  }

  if (role === "fire") {
    const items: ChecklistItem[] = [
      { id: "f1", text: "Stage apparatus at safe distance upwind", critical: true },
      { id: "f2", text: "Don SCBA — do not enter without BA", critical: true },
      { id: "f3", text: "360° scene size-up before entry", critical: true },
      { id: "f4", text: "Identify fire location and spread direction", critical: true },
      { id: "f5", text: "Confirm utilities shutoff with incident command" },
      { id: "f6", text: "Check for persons reported trapped", critical: true },
    ];
    if (t.includes("smoke") || t.includes("fumes")) {
      items.push({ id: "f7", text: "Test atmosphere for toxic gases before entry" });
    }
    if (t.includes("server") || t.includes("electrical") || t.includes("electric")) {
      items.push({ id: "f8", text: "DO NOT use water — Class C extinguisher only", critical: true });
    }
    if (t.includes("gas") || t.includes("chemical") || t.includes("hazmat")) {
      items.push({ id: "f9", text: "Activate HAZMAT protocol — evacuate 300ft radius", critical: true });
    }
    items.push(
      { id: "f10", text: "Establish water supply / hydrant connection" },
      { id: "f11", text: "Set up accountability board — PAR check" },
      { id: "f12", text: "Coordinate evacuation with police perimeter" },
    );
    return items;
  }

  if (role === "police") {
    const items: ChecklistItem[] = [
      { id: "p1", text: "Confirm approach route is clear", critical: true },
      { id: "p2", text: "Establish inner perimeter (50ft from scene)", critical: true },
      { id: "p3", text: "Establish outer perimeter (200ft) for public", critical: true },
      { id: "p4", text: "Designate single access point for emergency vehicles" },
      { id: "p5", text: "Identify and interview primary witness/caller" },
      { id: "p6", text: "Clear bystanders from immediate danger zone", critical: true },
    ];
    if (t.includes("weapon") || t.includes("gun") || t.includes("knife") || t.includes("threat")) {
      items.push({ id: "p7", text: "Assess for active threat — request backup", critical: true });
      items.push({ id: "p8", text: "Do NOT allow EMS/Fire entry until scene is secured", critical: true });
    }
    if (t.includes("traffic") || t.includes("road") || t.includes("intersection")) {
      items.push({ id: "p9", text: "Block intersection — deploy traffic cones" });
    }
    items.push(
      { id: "p10", text: "Log witness names and contact information" },
      { id: "p11", text: "Preserve scene integrity — no unauthorized access" },
      { id: "p12", text: "Maintain radio contact with dispatch every 10 min" },
    );
    return items;
  }

  return [
    { id: "g1", text: "Report to scene and assess situation", critical: true },
    { id: "g2", text: "Contact incident command for assignment" },
    { id: "g3", text: "Follow established safety protocols" },
  ];
}

export default function ArrivalChecklist({ incident, role }: Props) {
  const items = getChecklist(incident, role);
  const [checked, setChecked] = useState<Set<string>>(new Set());

  const toggle = (id: string) => {
    setChecked(prev => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const done = checked.size;
  const total = items.length;
  const pct = Math.round((done / total) * 100);

  const accentColor = role === "ambulance" ? "bg-blue-400" : role === "fire" ? "bg-orange-400" : "bg-violet-400";
  const textColor = role === "ambulance" ? "text-blue-400" : role === "fire" ? "text-orange-400" : "text-violet-400";

  return (
    <div className="bg-slate-900 border border-slate-700 rounded-2xl p-5 flex flex-col gap-4">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <ClipboardCheck size={14} className={textColor} />
          <span className={`text-xs font-semibold tracking-widest uppercase ${textColor}`}>First 60s Checklist</span>
        </div>
        <span className="text-[11px] text-slate-400">
          <span className={`font-bold ${textColor}`}>{done}</span>/{total}
        </span>
      </div>

      {/* Progress bar */}
      <div className="h-1.5 rounded-full bg-slate-800">
        <div
          className={`h-full rounded-full transition-all duration-500 ${accentColor}`}
          style={{ width: `${pct}%` }}
        />
      </div>

      {/* Items */}
      <div className="space-y-2">
        {items.map((item) => {
          const isChecked = checked.has(item.id);
          return (
            <button
              key={item.id}
              onClick={() => toggle(item.id)}
              className={`w-full flex items-start gap-3 rounded-xl p-3 text-left transition-all duration-150 border
                ${isChecked
                  ? "bg-slate-800/50 border-slate-700 opacity-60"
                  : item.critical
                  ? "bg-red-400/5 border-red-500/20 hover:border-red-500/40"
                  : "bg-slate-800/30 border-slate-700 hover:border-slate-600"
                }`}
            >
              {isChecked
                ? <CheckSquare size={14} className="text-green-400 shrink-0 mt-0.5" />
                : <Square size={14} className={item.critical ? "text-red-400 shrink-0 mt-0.5" : "text-slate-500 shrink-0 mt-0.5"} />
              }
              <span className={`text-xs leading-relaxed ${isChecked ? "line-through text-slate-500" : item.critical ? "text-slate-200 font-medium" : "text-slate-300"}`}>
                {item.critical && !isChecked && <span className="text-red-400 font-bold mr-1">!</span>}
                {item.text}
              </span>
            </button>
          );
        })}
      </div>

      {done === total && (
        <div className="rounded-xl bg-green-400/10 border border-green-500/30 p-3 text-center">
          <p className="text-xs font-semibold text-green-400">All checks complete — proceed with protocol</p>
        </div>
      )}
    </div>
  );
}
