"use client";

import { useParams, useRouter } from "next/navigation";
import { useMemo } from "react";
import { Ambulance, Flame, Shield, Radio } from "lucide-react";

const ROLES = [
  {
    id: "ambulance",
    label: "Ambulance / EMS",
    icon: Ambulance,
    color: "text-blue-400",
    bg: "bg-blue-400/10 hover:bg-blue-400/20 border-blue-500/40 hover:border-blue-400",
    desc: "Patient care, triage, medical intervention",
  },
  {
    id: "fire",
    label: "Fire Fighter",
    icon: Flame,
    color: "text-orange-400",
    bg: "bg-orange-400/10 hover:bg-orange-400/20 border-orange-500/40 hover:border-orange-400",
    desc: "Fire suppression, rescue, hazmat",
  },
  {
    id: "police",
    label: "Police / Security",
    icon: Shield,
    color: "text-violet-400",
    bg: "bg-violet-400/10 hover:bg-violet-400/20 border-violet-500/40 hover:border-violet-400",
    desc: "Scene security, perimeter, crowd control",
  },
];

export default function ResponderSelectPage() {
  const params = useParams();
  const router = useRouter();
  const sessionId = useMemo(() => {
    const raw = params?.sessionId;
    if (typeof raw === "string") return raw;
    if (Array.isArray(raw)) return raw[0];
    return "";
  }, [params]);

  return (
    <div className="min-h-screen bg-slate-950 text-white flex flex-col items-center justify-center gap-10 p-8">
      {/* Header */}
      <div className="text-center">
        <div className="flex items-center justify-center gap-2 mb-4">
          <Radio size={18} className="text-red-500" />
          <span className="font-bold tracking-widest text-white text-sm uppercase">SentinelAI</span>
          <span className="text-slate-500 text-sm">Responder Portal</span>
        </div>
        <h1 className="text-2xl font-bold text-white mb-2">Select Your Role</h1>
        <p className="text-slate-400 text-sm">Choose your unit type to receive a personalized briefing</p>
        <div className="mt-3 font-mono text-xs text-slate-600 tracking-widest">
          SESSION {sessionId.slice(0, 8).toUpperCase()}
        </div>
      </div>

      {/* Role Cards */}
      <div className="flex flex-col gap-4 w-full max-w-sm">
        {ROLES.map((role) => {
          const Icon = role.icon;
          return (
            <button
              key={role.id}
              onClick={() => router.push(`/responder/${sessionId}/${role.id}`)}
              className={`flex items-center gap-4 rounded-2xl border p-5 text-left transition-all duration-200 cursor-pointer ${role.bg}`}
            >
              <div className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-slate-900 border border-slate-700`}>
                <Icon size={22} className={role.color} />
              </div>
              <div>
                <p className={`font-bold text-base ${role.color}`}>{role.label}</p>
                <p className="text-xs text-slate-400 mt-0.5">{role.desc}</p>
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}
