"use client";

import { ClipboardCheck, ShieldAlert, Users, CheckCheck } from "lucide-react";
import { IncidentResponse } from "@/lib/api";

interface Props {
  incident: IncidentResponse;
}

export default function ResponderBrief({ incident }: Props) {
  const responderPlan = incident.responder_action_plan ?? [];
  const immediatePlan = incident.immediate_action_plan ?? [];
  const summary = incident.responder_summary;

  return (
    <div className="bg-slate-900 border border-slate-700 rounded-2xl p-5 flex flex-col gap-5">

      {/* Header */}
      <div className="flex items-center gap-2">
        <ClipboardCheck size={15} className="text-emerald-400" />
        <span className="text-xs font-semibold tracking-widest text-emerald-400 uppercase">Responder Pre-Arrival Brief</span>
      </div>

      {/* Responder Summary */}
      {summary ? (
        <div className="rounded-xl bg-emerald-400/5 border border-emerald-500/20 p-4">
          <p className="text-sm text-slate-200 leading-relaxed">{summary}</p>
        </div>
      ) : (
        <div className="rounded-xl bg-slate-800 border border-slate-700 p-4">
          <p className="text-xs text-slate-500">Awaiting incident analysis...</p>
        </div>
      )}

      {/* On-Scene Action Plan */}
      {immediatePlan.length > 0 && (
        <div>
          <div className="flex items-center gap-2 mb-2">
            <Users size={12} className="text-cyan-400" />
            <p className="text-[10px] font-semibold uppercase tracking-widest text-cyan-400">Bystander Actions</p>
          </div>
          <ol className="space-y-2">
            {immediatePlan.map((step, i) => (
              <li key={i} className="flex items-start gap-2.5">
                <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-cyan-400/15 text-[10px] font-bold text-cyan-400">
                  {i + 1}
                </span>
                <span className="text-xs text-slate-300 leading-relaxed">{step}</span>
              </li>
            ))}
          </ol>
        </div>
      )}

      {/* Responder Action Plan */}
      {responderPlan.length > 0 && (
        <div>
          <div className="flex items-center gap-2 mb-2">
            <ShieldAlert size={12} className="text-orange-400" />
            <p className="text-[10px] font-semibold uppercase tracking-widest text-orange-400">Responder Actions</p>
          </div>
          <ol className="space-y-2">
            {responderPlan.map((step, i) => (
              <li key={i} className="flex items-start gap-2.5">
                <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-orange-400/15 text-[10px] font-bold text-orange-400">
                  {i + 1}
                </span>
                <span className="text-xs text-slate-300 leading-relaxed">{step}</span>
              </li>
            ))}
          </ol>
        </div>
      )}

      {/* Protocol Context */}
      {incident.retrieved_context && (
        <div>
          <div className="flex items-center gap-2 mb-2">
            <CheckCheck size={12} className="text-slate-400" />
            <p className="text-[10px] font-semibold uppercase tracking-widest text-slate-500">Protocol</p>
          </div>
          <div className="rounded-xl bg-slate-800 border border-slate-700 p-3">
            <p className="text-[11px] text-slate-400 leading-relaxed whitespace-pre-wrap line-clamp-4">
              {incident.retrieved_context}
            </p>
          </div>
        </div>
      )}

    </div>
  );
}
