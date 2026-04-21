"use client";

import { useEffect, useState } from "react";
import {
  startTriage,
  sendTriageAnswer,
  generateTriageReport,
} from "@/lib/api";

type Props = {
  sessionId: string;
};

export default function TriagePanel({ sessionId }: Props) {
  const [messages, setMessages] = useState<{ role: string; text: string }[]>([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [report, setReport] = useState<any>(null);

  useEffect(() => {
    if (!sessionId) return;

    const start = async () => {
      try {
        const res = await startTriage(sessionId);
        setMessages([{ role: "ai", text: res.question }]);
      } catch (err) {
        console.error("Failed to start triage:", err);
      }
    };

    start();
  }, [sessionId]);

  const handleSend = async () => {
    if (!input.trim()) return;

    const userMsg = { role: "user", text: input };
    setMessages((prev) => [...prev, userMsg]);
    setInput("");

    try {
      setLoading(true);

      const res = await sendTriageAnswer(sessionId, userMsg.text);

      setMessages((prev) => [...prev, { role: "ai", text: res.question }]);
    } catch (err) {
      console.error("Triage chat failed:", err);
    } finally {
      setLoading(false);
    }
  };

  const handleGenerateReport = async () => {
    try {
      const res = await generateTriageReport(sessionId);
      setReport(res);
    } catch (err) {
      console.error("Report generation failed:", err);
    }
  };

  return (
    <div className="rounded-3xl border border-slate-200 bg-white p-8 shadow-sm">
      <h2 className="text-xl font-semibold mb-4">AI Triage Assistant</h2>

      <div className="space-y-3 max-h-64 overflow-y-auto mb-4">
        {messages.map((m, i) => (
          <div
            key={i}
            className={`p-3 rounded-xl ${
              m.role === "ai"
                ? "bg-blue-50 text-blue-900"
                : "bg-slate-100 text-slate-800"
            }`}
          >
            <strong>{m.role === "ai" ? "AI" : "You"}:</strong> {m.text}
          </div>
        ))}
      </div>

      <div className="flex gap-2">
        <input
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Type answer..."
          className="flex-1 border rounded-xl p-3"
        />

        <button
          onClick={handleSend}
          disabled={loading}
          className="bg-blue-600 text-white px-4 py-2 rounded-xl"
        >
          Send
        </button>
      </div>

      <button
        onClick={handleGenerateReport}
        className="mt-4 bg-green-600 text-white px-4 py-2 rounded-xl"
      >
        Generate Emergency Report
      </button>

      {report && (
        <div className="mt-4 bg-slate-50 p-4 rounded-xl">
          <h3 className="font-semibold">Emergency Report</h3>
          <p className="mt-2">{report.summary}</p>
        </div>
      )}
    </div>
  );
}