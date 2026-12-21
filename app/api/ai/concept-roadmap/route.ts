import { NextRequest, NextResponse } from "next/server";

export const runtime = "nodejs";

type LessonInput = { id: string; title: string; transcript: string };
type RoadmapItem = { lessonId: string; title: string; concepts: string[]; prerequisites: string[] };

function uniqueStrings(value: unknown, max = 10): string[] {
  if (!Array.isArray(value)) return [];
  return [...new Set(value.filter((item): item is string => typeof item === "string" && item.trim()).map((item) => item.trim()).slice(0, max))];
}

export async function POST(request: NextRequest) {
  let body: { lessons?: LessonInput[] };
  try { body = await request.json(); } catch {
    return NextResponse.json({ error: "Request body must be valid JSON." }, { status: 400 });
  }
  const lessons = Array.isArray(body.lessons)
    ? body.lessons.filter((item) => item && typeof item.id === "string" && typeof item.title === "string" && typeof item.transcript === "string").slice(0, 25)
    : [];
  if (lessons.length < 2) return NextResponse.json({ error: "Provide transcripts for at least two lessons." }, { status: 400 });
  if (lessons.some((lesson) => !lesson.transcript.trim() || lesson.transcript.length > 60_000)) {
    return NextResponse.json({ error: "Each lesson needs a non-empty transcript under 60,000 characters." }, { status: 400 });
  }

  const baseUrl = (process.env.OLLAMA_BASE_URL || "http://127.0.0.1:11434").replace(/\/$/, "");
  const model = process.env.OLLAMA_MODEL || "llama3:latest";
  const lessonContext = lessons.map((lesson) => ({
    id: lesson.id,
    title: lesson.title.slice(0, 200),
    transcript: lesson.transcript.slice(0, 60_000),
  }));
  const prompt = [
    "You are LearnOS, a curriculum designer.",
    "Analyze the supplied lesson transcripts and infer a sensible prerequisite order.",
    "Use only concepts supported by the transcripts. A prerequisite must be another supplied lesson title, not an invented course.",
    "Return ONLY JSON in this shape:",
    '{"lessons":[{"lessonId":"exact supplied id","title":"exact supplied title","concepts":["..."],"prerequisites":["exact supplied lesson title"]}]}',
    "Include every supplied lesson exactly once. Keep concepts concise and deduplicate them. Use an empty prerequisites array when no prerequisite is evident.",
    "LESSON DATA:",
    JSON.stringify(lessonContext),
  ].join("\n");

  try {
    const response = await fetch(baseUrl + "/api/generate", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ model, prompt, stream: false, format: "json", options: { temperature: 0.1 } }),
      signal: AbortSignal.timeout(240_000),
    });
    if (!response.ok) {
      const detail = await response.text();
      return NextResponse.json({ error: "Ollama returned an error. " + detail.slice(0, 250) }, { status: 502 });
    }
    const output = await response.json() as { response?: string };
    let parsed: unknown;
    try { parsed = JSON.parse(output.response || ""); } catch {
      return NextResponse.json({ error: "Ollama returned invalid roadmap JSON. Try again." }, { status: 502 });
    }
    const rawItems = parsed && typeof parsed === "object" && Array.isArray((parsed as { lessons?: unknown }).lessons)
      ? (parsed as { lessons: unknown[] }).lessons : [];
    const byId = new Map(lessons.map((lesson) => [lesson.id, lesson]));
    const items: RoadmapItem[] = rawItems.flatMap((raw): RoadmapItem[] => {
      if (!raw || typeof raw !== "object") return [];
      const item = raw as Record<string, unknown>;
      const source = typeof item.lessonId === "string" ? byId.get(item.lessonId) : undefined;
      if (!source) return [];
      return [{ lessonId: source.id, title: source.title, concepts: uniqueStrings(item.concepts), prerequisites: uniqueStrings(item.prerequisites, 10) }];
    });
    const deduped = [...new Map(items.map((item) => [item.lessonId, item])).values()];
    if (deduped.length !== lessons.length) return NextResponse.json({ error: "The model did not map every lesson correctly. Try again or use fewer lessons." }, { status: 502 });

    const titleToId = new Map(deduped.map((item) => [item.title.toLowerCase(), item.lessonId]));
    const deps = new Map(deduped.map((item) => [item.lessonId, item.prerequisites.map((title) => titleToId.get(title.toLowerCase())).filter((id): id is string => !!id && id !== item.lessonId)]));
    const ordered: RoadmapItem[] = [];
    const remaining = new Set(deduped.map((item) => item.lessonId));
    while (remaining.size) {
      const ready = deduped.filter((item) => remaining.has(item.lessonId) && (deps.get(item.lessonId) ?? []).every((id) => !remaining.has(id)));
      if (!ready.length) break;
      for (const item of ready) { ordered.push(item); remaining.delete(item.lessonId); }
    }
    const warnings: string[] = [];
    if (remaining.size) {
      warnings.push("A prerequisite cycle or ambiguous dependency was detected. The remaining lessons are shown in their original model order; review these relationships before relying on the sequence.");
      for (const item of deduped) if (remaining.has(item.lessonId)) ordered.push(item);
    }
    return NextResponse.json({ roadmap: { orderedLessons: ordered, warnings }, provider: "ollama", model });
  } catch {
    return NextResponse.json({ error: "Could not reach Ollama at " + baseUrl + ". No cloud AI fallback was used." }, { status: 503 });
  }
}
