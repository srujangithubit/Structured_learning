import { NextRequest, NextResponse } from "next/server";

export const runtime = "nodejs";

const MAX_TRANSCRIPT_CHARS = 60_000;

type StudyGuide = {
  summary: string;
  concepts: { name: string; explanation: string }[];
  takeaways: string[];
  revisionNotes: string[];
};

function cleanStringArray(value: unknown, maxItems = 12): string[] {
  if (!Array.isArray(value)) return [];
  return value.filter((item): item is string => typeof item === "string" && item.trim().length > 0).slice(0, maxItems).map((item) => item.trim());
}

function validateStudyGuide(value: unknown): StudyGuide | null {
  if (!value || typeof value !== "object") return null;
  const data = value as Record<string, unknown>;
  if (typeof data.summary !== "string" || !Array.isArray(data.concepts)) return null;
  const concepts = data.concepts.filter((item): item is Record<string, unknown> =>
    !!item && typeof item === "object" && typeof (item as Record<string, unknown>).name === "string" &&
    typeof (item as Record<string, unknown>).explanation === "string"
  ).slice(0, 15).map((item) => ({ name: (item.name as string).trim(), explanation: (item.explanation as string).trim() }));
  if (!concepts.length) return null;
  return {
    summary: data.summary.trim().slice(0, 8_000),
    concepts,
    takeaways: cleanStringArray(data.takeaways),
    revisionNotes: cleanStringArray(data.revisionNotes),
  };
}

export async function POST(request: NextRequest) {
  let body: { transcript?: string; lessonTitle?: string };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Request body must be valid JSON." }, { status: 400 });
  }

  const transcript = typeof body.transcript === "string" ? body.transcript.trim() : "";
  const lessonTitle = typeof body.lessonTitle === "string" ? body.lessonTitle.slice(0, 200) : "Lesson";
  if (!transcript) return NextResponse.json({ error: "Paste an authorized lesson transcript first." }, { status: 400 });
  if (transcript.length > MAX_TRANSCRIPT_CHARS) return NextResponse.json({ error: "Transcript is too long. Keep it under 60,000 characters." }, { status: 413 });

  const baseUrl = (process.env.OLLAMA_BASE_URL || "http://127.0.0.1:11434").replace(/\/$/, "");
  const model = process.env.OLLAMA_MODEL || "llama3:latest";
  const prompt = [
    "You are LearnOS, an accurate study-guide generator.",
    "Use only the supplied transcript. Do not add facts, concepts, examples, or claims that are not supported by it.",
    "If the transcript is unclear or incomplete, say so in the summary or relevant explanation.",
    "Return ONLY valid JSON with this exact shape:",
    '{"summary":"...","concepts":[{"name":"...","explanation":"..."}],"takeaways":["..."],"revisionNotes":["..."]}',
    "Create a concise but useful summary, 4 to 10 distinct key concepts when supported, 3 to 7 takeaways, and 3 to 8 revision notes.",
    "Avoid duplicates. Make revision notes suitable for quick exam revision.",
    "",
    "LESSON: " + lessonTitle,
    "TRANSCRIPT:",
    transcript,
  ].join("\n");

  try {
    const response = await fetch(baseUrl + "/api/generate", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ model, prompt, stream: false, format: "json", options: { temperature: 0.1 } }),
      signal: AbortSignal.timeout(180_000),
    });
    if (!response.ok) {
      const detail = await response.text();
      return NextResponse.json({ error: "Ollama returned an error. Check that the model is installed. " + detail.slice(0, 300) }, { status: 502 });
    }
    const data = await response.json() as { response?: string };
    let parsed: unknown;
    try { parsed = JSON.parse(data.response || ""); } catch {
      return NextResponse.json({ error: "The local model returned invalid structured output. Please try again." }, { status: 502 });
    }
    const studyGuide = validateStudyGuide(parsed);
    if (!studyGuide) return NextResponse.json({ error: "The local model response was missing required study-guide fields. Please try again." }, { status: 502 });
    return NextResponse.json({ studyGuide, provider: "ollama", model });
  } catch {
    return NextResponse.json({ error: "Could not reach Ollama at " + baseUrl + ". Start Ollama and ensure '" + model + "' is installed. No cloud AI fallback was used." }, { status: 503 });
  }
}
