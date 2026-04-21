const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_BASE_URL || "http://127.0.0.1:8000";

export type StartSessionResponse = {
  session_id: string;
  status: string;
  message: string;
};

export type EvidenceItem = {
  file_name: string;
  file_type: string;
  file_path: string;
};

export type TimelineEvent = {
  timestamp: string;
  event: string;
  details: string;
};

export type StructuredReport = {
  incident_type: string;
  severity: string;
  severity_score: number;
  transcript: string;
  recommended_resources: string[];
  dispatch_priority: string;
  resource_rationale: string;
  immediate_action_plan: string[];
  responder_action_plan: string[];
  evidence_notes: string[];
};

export type IncidentResponse = {
  session_id: string;
  incident_type: string;
  severity: string;
  severity_score: number;
  transcript?: string | null;
  guidance_steps: string[];
  summary: string;
  evidence: EvidenceItem[];
  retrieved_context?: string | null;
  recommended_resources: string[];
  dispatch_priority?: string | null;
  resource_rationale?: string | null;
  responder_summary?: string | null;
  immediate_action_plan: string[];
  responder_action_plan: string[];
  structured_report?: StructuredReport | null;
  timeline: TimelineEvent[];
  dispatch_status?: string | null;
  assigned_units?: string[];
  eta_seconds?: number | null;
  unit_locations?: { lat: number; lng: number }[];
  triage_conversation?: { role: string; text: string }[];
  responder_briefs?: {
    fire_brigade?: { points: string[] };
    ems?: { points: string[] };
    police?: { points: string[] };
  } | null;
  bystander_instructions?: string[] | null;
  dispatched_units?: {
    type: string;
    unit_id: string;
    eta_minutes: number;
  }[];
};

export type VoiceInputRequest = {
  session_id: string;
  transcript: string;
};

export type TriageQuestionResponse = {
  question: string;
  done?: boolean;
};

export type TriageReportResponse = {
  summary: string;
  actions_for_bystander: string[];
  instructions_for_responders: string[];
  warnings?: string[];
};

async function handleResponse<T>(response: Response): Promise<T> {
  if (!response.ok) {
    let errorMessage = `Request failed with status ${response.status}`;

    try {
      const errorData = await response.json();
      if (errorData?.detail) {
        errorMessage = errorData.detail;
      }
    } catch {}

    throw new Error(errorMessage);
  }

  return response.json() as Promise<T>;
}

export async function startSession(): Promise<StartSessionResponse> {
  const response = await fetch(`${API_BASE_URL}/session/start`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
  });

  return handleResponse<StartSessionResponse>(response);
}

export async function getIncident(
  sessionId: string
): Promise<IncidentResponse> {
  const response = await fetch(`${API_BASE_URL}/incident/${sessionId}`, {
    method: "GET",
    headers: { "Content-Type": "application/json" },
    cache: "no-store",
  });

  return handleResponse<IncidentResponse>(response);
}

export async function submitVoiceInput(
  payload: VoiceInputRequest
): Promise<IncidentResponse> {
  const response = await fetch(`${API_BASE_URL}/voice/input`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });

  return handleResponse<IncidentResponse>(response);
}

export async function uploadEvidence(
  sessionId: string,
  file: File
): Promise<IncidentResponse> {
  const formData = new FormData();
  formData.append("session_id", sessionId);
  formData.append("file", file);

  const response = await fetch(`${API_BASE_URL}/upload/evidence`, {
    method: "POST",
    body: formData,
  });

  return handleResponse<IncidentResponse>(response);
}

export function getSummaryPdfUrl(sessionId: string): string {
  return `${API_BASE_URL}/summary/${sessionId}/pdf`;
}

/* ---------------- AI STATUS API ---------------- */

export type AIStatusResponse = {
  nova_sonic_available: boolean;
  nova_sonic_model: string;
  rag_available: boolean;
  rag_model: string;
  rag_docs_indexed: number;
};

export async function getAIStatus(): Promise<AIStatusResponse> {
  const response = await fetch(`${API_BASE_URL}/voice/status`);
  return handleResponse<AIStatusResponse>(response);
}

/* ---------------- NOVA SONIC API ---------------- */

export type SonicTranscribeResponse = {
  transcription: string;
  ai_audio_b64: string | null;
  sonic_used: boolean;
  session_id: string;
};

export async function transcribeAudio(
  sessionId: string,
  audioBlob: Blob,
  useCase: "intake" | "triage" = "intake"
): Promise<SonicTranscribeResponse> {
  const formData = new FormData();
  formData.append("file", audioBlob, "audio.wav");
  formData.append("use_case", useCase);

  const response = await fetch(`${API_BASE_URL}/voice/transcribe/${sessionId}`, {
    method: "POST",
    body: formData,
  });

  return handleResponse<SonicTranscribeResponse>(response);
}

export function getVoiceWsUrl(sessionId: string): string {
  const wsBase = API_BASE_URL.replace(/^http/, "ws");
  return `${wsBase}/voice/ws/${sessionId}`;
}

export async function dispatchUnits(incidentId: string) {
  const res = await fetch(`${API_BASE_URL}/dispatch/${incidentId}`, {
    method: "POST",
  });

  if (!res.ok) {
    throw new Error("Dispatch failed");
  }

  return res.json();
}

/* ---------------- TRIAGE API ---------------- */

export async function startTriage(
  sessionId: string
): Promise<TriageQuestionResponse> {
  const response = await fetch(`${API_BASE_URL}/triage/start/${sessionId}`, {
    method: "POST",
  });

  return handleResponse<TriageQuestionResponse>(response);
}

export async function sendTriageAnswer(
  sessionId: string,
  answer: string
): Promise<TriageQuestionResponse> {
  const response = await fetch(`${API_BASE_URL}/triage/chat/${sessionId}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ answer }),
  });

  return handleResponse<TriageQuestionResponse>(response);
}

export async function generateTriageReport(
  sessionId: string
): Promise<TriageReportResponse> {
  const response = await fetch(`${API_BASE_URL}/triage/report/${sessionId}`, {
    method: "POST",
  });

  return handleResponse<TriageReportResponse>(response);
}
/* ---------------- RESPONDER BRIEFS API ---------------- */

export type ResponderBriefTeam = {
  points: string[];
};

export type ResponderBriefsResponse = {
  fire_brigade: ResponderBriefTeam;
  ems: ResponderBriefTeam;
  police: ResponderBriefTeam;
};

export async function getResponderBriefs(
  sessionId: string
): Promise<ResponderBriefsResponse> {
  const response = await fetch(
    `${API_BASE_URL}/triage/responder-briefs/${sessionId}`,
    { method: "POST" }
  );
  return handleResponse<ResponderBriefsResponse>(response);
}
