"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Radio } from "lucide-react";
import { startSession } from "../lib/api";

export default function HomePage() {
  const router = useRouter();
  const [error, setError] = useState(false);

  useEffect(() => {
    startSession()
      .then((data) => router.replace(`/citizen/${data.session_id}`))
      .catch(() => setError(true));
  }, []);

  return (
    <div className="min-h-screen bg-slate-950 flex items-center justify-center">
      <div className="flex flex-col items-center gap-5">
        <div className="flex items-center gap-2.5">
          <Radio size={18} className="text-red-500" />
          <span className="font-bold tracking-widest text-white text-base uppercase">SentinelAI</span>
        </div>

        {error ? (
          <>
            <p className="text-red-400 text-sm">Could not connect to server. Is the backend running?</p>
            <button
              onClick={() => { setError(false); startSession().then((d) => router.replace(`/citizen/${d.session_id}`)).catch(() => setError(true)); }}
              className="rounded-xl bg-red-600 hover:bg-red-500 px-5 py-2.5 text-sm font-semibold text-white transition-colors"
            >
              Retry
            </button>
          </>
        ) : (
          <>
            <div className="flex gap-1.5">
              {[0, 1, 2].map((i) => (
                <span
                  key={i}
                  className="h-2 w-2 rounded-full bg-red-500"
                  style={{ animation: `pulse 1.2s ease-in-out ${i * 0.2}s infinite` }}
                />
              ))}
            </div>
            <p className="text-slate-500 text-xs tracking-widest uppercase">Connecting...</p>
          </>
        )}
      </div>
    </div>
  );
}
