import { NextRequest, NextResponse } from "next/server";

export const runtime = "nodejs";

const MAX_TRANSCRIPT_CHARS = 60_000;
const MAX_QUESTION_CHARS = 1_000;

export async function POST(request: NextRequest) {
  let body: { transcript?: string; question?: string; lessonTitle?: string };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Request body must be valid JSON." }, { status: 400 });
  }

  const transcript = typeof body.transcript === "string" ? body.transcript.trim() : "";
  const question = typeof body.question === "string" ? body.question.trim() : "";
  const lessonTitle = typeof body.lessonTitle === "string" ? body.lessonTitle.slice(0, 200) : "Lesson";

  if (!transcript) return NextResponse.json({ error: "Paste an authorized lesson transcript first." }, { status: 400 });
  if (transcript.length > MAX_TRANSCRIPT_CHARS) return NextResponse.json({ error: "Transcript is too long. Keep it under 60,000 characters." }, { status: 413 });
  if (!question) return NextResponse.json({ error: "Enter a question about the lesson." }, { status: 400 });
  if (question.length > MAX_QUESTION_CHARS) return NextResponse.json({ error: "Question is too long." }, { status: 400 });

  const baseUrl = (process.env.OLLAMA_BASE_URL || "http://127.0.0.1:11434").replace(/\/$/, "");
  const model = process.env.OLLAMA_MODEL || "llama3:latest";
  const prompt = [
    "You are LearnOS, a patient and accurate learning tutor.",
    "Answer the learner using the supplied transcript as the primary source.",
    "If the transcript does not contain the answer, say so clearly and distinguish general knowledge from transcript evidence.",
    "Explain clearly with concise examples. Do not invent quotes or timestamps.",
    "",
    "LESSON: " + lessonTitle,
    "TRANSCRIPT:",
    transcript,
    "",
    "LEARNER QUESTION:",
    question,
  ].join("\n");

  try {
    const response = await fetch(baseUrl + "/api/generate", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ model, prompt, stream: false, options: { temperature: 0.2 } }),
      signal: AbortSignal.timeout(120_000),
    });
    if (!response.ok) {
      const detail = await response.text();
      return NextResponse.json({ error: "Ollama returned an error. Check that Ollama is running and the model is installed. " + detail.slice(0, 300) }, { status: 502 });
    }
    const data = await response.json() as { response?: string };
    if (!data.response?.trim()) return NextResponse.json({ error: "The local model returned an empty answer. Try again." }, { status: 502 });
    return NextResponse.json({ answer: data.response.trim(), provider: "ollama", model });
  } catch {
    return NextResponse.json({
      error: "Could not reach Ollama at " + baseUrl + ". Start Ollama and pull the model '" + model + "', then try again. No cloud AI fallback was used.",
    }, { status: 503 });
  }
}
