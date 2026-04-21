"use client";

import { useEffect, useMemo, useState } from "react";
import { useParams } from "next/navigation";
import { getIncident, getSummaryPdfUrl, IncidentResponse } from "@/lib/api";

export default function SummaryPage() {
  const params = useParams();
  const sessionId = useMemo(() => {
    const raw = params?.sessionId;
    if (typeof raw === "string") return raw;
    if (Array.isArray(raw)) return raw[0];
    return "";
  }, [params]);

  const [incident, setIncident] = useState<IncidentResponse | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!sessionId) return;
    getIncident(sessionId)
      .then(setIncident)
      .catch(console.error)
      .finally(() => setLoading(false));
  }, [sessionId]);

  if (loading) return <main className="min-h-screen flex items-center justify-center"><p>Loading summary...</p></main>;
  if (!incident) return <main className="min-h-screen flex items-center justify-center"><p>No incident found.</p></main>;

  return (
    <main className="min-h-screen bg-slate-50 p-8">
      <div className="max-w-3xl mx-auto space-y-6">
        <div className="flex items-center justify-between">
          <h1 className="text-3xl font-bold">Incident Report</h1>
          <a
            href={getSummaryPdfUrl(sessionId)}
            target="_blank"
            rel="noreferrer"
            className="rounded-xl bg-slate-900 px-5 py-3 text-sm font-medium text-white hover:bg-slate-800"
          >
            Download PDF
          </a>
        </div>

        <div className="bg-white rounded-2xl border p-6 shadow-sm space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div><p className="text-sm text-slate-500">Incident Type</p><p className="font-semibold">{incident.incident_type}</p></div>
            <div><p className="text-sm text-slate-500">Severity</p><p className="font-semibold">{incident.severity}</p></div>
            <div><p className="text-sm text-slate-500">Severity Score</p><p className="font-semibold">{incident.severity_score}</p></div>
            <div><p className="text-sm text-slate-500">Dispatch Priority</p><p className="font-semibold">{incident.dispatch_priority || "N/A"}</p></div>
          </div>
        </div>

        <div className="bg-white rounded-2xl border p-6 shadow-sm">
          <h2 className="font-semibold mb-2">Summary</h2>
          <p className="text-slate-700 leading-7">{incident.summary}</p>
        </div>

        {incident.immediate_action_plan?.length > 0 && (
          <div className="bg-white rounded-2xl border p-6 shadow-sm">
            <h2 className="font-semibold mb-3">Immediate Action Plan</h2>
            <ol className="space-y-2">
              {incident.immediate_action_plan.map((step, i) => (
                <li key={i} className="flex gap-3"><span className="font-bold text-red-600">{i + 1}.</span><span className="text-slate-700">{step}</span></li>
              ))}
            </ol>
          </div>
        )}

        {incident.responder_action_plan?.length > 0 && (
          <div className="bg-white rounded-2xl border p-6 shadow-sm">
            <h2 className="font-semibold mb-3">Responder Action Plan</h2>
            <ol className="space-y-2">
              {incident.responder_action_plan.map((step, i) => (
                <li key={i} className="flex gap-3"><span className="font-bold text-blue-600">{i + 1}.</span><span className="text-slate-700">{step}</span></li>
              ))}
            </ol>
          </div>
        )}

        {incident.timeline?.length > 0 && (
          <div className="bg-white rounded-2xl border p-6 shadow-sm">
            <h2 className="font-semibold mb-3">Timeline</h2>
            <div className="space-y-3">
              {incident.timeline.map((item, i) => (
                <div key={i} className="bg-slate-50 rounded-xl p-3">
                  <p className="text-xs text-slate-500">{item.timestamp}</p>
                  <p className="font-medium text-slate-900">{item.event}</p>
                  <p className="text-sm text-slate-600">{item.details}</p>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </main>
  );
}
