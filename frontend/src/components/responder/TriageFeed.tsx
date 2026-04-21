"use client";

import { MessageSquare, User, Bot } from "lucide-react";
import { IncidentResponse } from "@/lib/api";

interface Props {
  incident: IncidentResponse;
  role: string;
}

// Extract key facts from triage Q&A relevant to each role
function getRoleInsights(convo: { role: string; text: string }[], incidentType: string, responderRole: string): string[] {
  const insights: string[] = [];
  const aiMessages = convo.filter(m => m.role === "ai").map(m => m.text.toLowerCase());
  const userMessages = convo.filter(m => m.role === "user").map(m => m.text.toLowerCase());
  const allText = [...aiMessages, ...userMessages].join(" ");

  if (responderRole === "ambulance") {
    if (allText.includes("unconscious") || allText.includes("faint") || allText.includes("unresponsive")) insights.push("Patient reported unconscious or unresponsive");
    if (allText.includes("not breathing") || allText.includes("stopped breathing")) insights.push("Breathing compromised — initiate airway assessment");
    if (allText.includes("pulse") || allText.includes("cardiac") || allText.includes("heart")) insights.push("Possible cardiac event — have AED ready");
    if (allText.includes("bleeding") || allText.includes("wound") || allText.includes("cut")) insights.push("External bleeding reported — bring hemorrhage kit");
    if (allText.includes("allergic") || allText.includes("allergy")) insights.push("Possible allergic reaction — bring epinephrine");
    if (allText.includes("diabetic") || allText.includes("sugar") || allText.includes("insulin")) insights.push("Possible diabetic emergency — check glucose");
    const ageMatch = allText.match(/\b(\d+)\s*(year|yr)/);
    if (ageMatch) insights.push(`Patient approximately ${ageMatch[1]} years old`);
  }

  if (responderRole === "fire") {
    if (allText.includes("smoke") || allText.includes("fumes")) insights.push("Smoke or fumes reported — SCBA mandatory");
    if (allText.includes("trapped") || allText.includes("stuck")) insights.push("Persons may be trapped — bring rescue tools");
    if (allText.includes("floor") || allText.includes("room") || allText.includes("building")) insights.push("Fire location may be specified in caller report");
    if (allText.includes("explosion") || allText.includes("gas") || allText.includes("chemical")) insights.push("Possible explosive/chemical hazard — stage safely");
    if (allText.includes("spread") || allText.includes("spreading")) insights.push("Fire spreading — protect egress routes");
    if (allText.includes("server") || allText.includes("electrical")) insights.push("Electrical fire suspected — use Class C extinguisher only");
  }

  if (responderRole === "police") {
    if (allText.includes("crowd") || allText.includes("bystander") || allText.includes("people")) insights.push("Crowd present — establish perimeter immediately");
    if (allText.includes("panic") || allText.includes("chaotic") || allText.includes("chaos")) insights.push("Chaotic scene reported — prioritize order before access");
    if (allText.includes("weapon") || allText.includes("gun") || allText.includes("knife")) insights.push("Possible weapon on scene — approach with caution");
    if (allText.includes("traffic") || allText.includes("road") || allText.includes("street")) insights.push("Traffic management needed — block access routes");
    if (allText.includes("building") || allText.includes("office") || allText.includes("floor")) insights.push("Indoor location — coordinate building access");
  }

  return insights;
}

export default function TriageFeed({ incident, role }: Props) {
  const convo = incident.triage_conversation ?? [];
  const insights = getRoleInsights(convo, incident.incident_type, role);

  const roleColor = role === "ambulance" ? "text-blue-400 bg-blue-400/10 border-blue-500/20"
    : role === "fire" ? "text-orange-400 bg-orange-400/10 border-orange-500/20"
    : "text-violet-400 bg-violet-400/10 border-violet-500/20";

  const aiColor = role === "ambulance" ? "text-blue-400" : role === "fire" ? "text-orange-400" : "text-violet-400";

  return (
    <div className="bg-slate-900 border border-slate-700 rounded-2xl p-5 flex flex-col gap-4">
      <div className="flex items-center gap-2">
        <MessageSquare size={14} className={aiColor} />
        <span className={`text-xs font-semibold tracking-widest uppercase ${aiColor}`}>Caller Triage Feed</span>
        <span className="ml-auto rounded-full bg-slate-800 border border-slate-700 px-2 py-0.5 text-[10px] text-slate-400">{convo.length} exchanges</span>
      </div>

      {/* Key Insights */}
      {insights.length > 0 && (
        <div className={`rounded-xl border p-3 ${roleColor}`}>
          <p className="text-[10px] font-semibold uppercase tracking-widest mb-2 opacity-70">Key Intelligence</p>
          <ul className="space-y-1.5">
            {insights.map((ins, i) => (
              <li key={i} className="flex items-start gap-2">
                <span className="mt-1 h-1.5 w-1.5 rounded-full bg-current shrink-0" />
                <span className="text-xs leading-relaxed">{ins}</span>
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* Q&A Transcript */}
      {convo.length > 0 ? (
        <div className="space-y-3 max-h-60 overflow-y-auto pr-1">
          {convo.map((msg, i) => (
            <div key={i} className={`flex gap-2.5 ${msg.role === "user" ? "flex-row-reverse" : ""}`}>
              <div className={`shrink-0 flex h-6 w-6 items-center justify-center rounded-full
                ${msg.role === "ai" ? "bg-slate-800 border border-slate-600" : "bg-slate-700 border border-slate-600"}`}>
                {msg.role === "ai"
                  ? <Bot size={11} className="text-slate-400" />
                  : <User size={11} className="text-slate-300" />}
              </div>
              <div className={`max-w-[85%] rounded-xl px-3 py-2
                ${msg.role === "ai" ? "bg-slate-800 border border-slate-700" : "bg-slate-700 border border-slate-600"}`}>
                <p className="text-[11px] text-slate-300 leading-relaxed">{msg.text}</p>
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="rounded-xl bg-slate-800/60 border border-slate-700 p-4">
          <p className="text-xs text-slate-500 text-center">Triage Q&A not yet started or no data available.</p>
        </div>
      )}

      {/* Initial transcript */}
      {incident.transcript && (
        <div>
          <p className="text-[10px] font-semibold uppercase tracking-widest text-slate-500 mb-1.5">Initial Caller Report</p>
          <div className="rounded-xl bg-slate-800 border border-slate-700 p-3">
            <p className="text-xs text-slate-300 leading-relaxed italic">"{incident.transcript}"</p>
          </div>
        </div>
      )}
    </div>
  );
}
