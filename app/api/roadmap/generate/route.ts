import { NextRequest, NextResponse } from "next/server";

type VideoInput = {
  id: string;
  title: string;
  durationSeconds?: number;
  position?: number;
};

function formatDuration(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds <= 0) return "Duration unavailable";
  const minutes = Math.max(1, Math.round(seconds / 60));
  return minutes >= 60 ? `${Math.floor(minutes / 60)}h ${minutes % 60}m` : `${minutes} min`;
}

function moduleDuration(videos: VideoInput[]): string {
  const total = videos.reduce((sum, video) => sum + (video.durationSeconds ?? 0), 0);
  if (!total) return `${videos.length} lessons`;
  const minutes = Math.round(total / 60);
  return minutes >= 60 ? `${Math.floor(minutes / 60)}h ${minutes % 60}m` : `${minutes} min`;
}

export async function POST(request: NextRequest) {
  let body: { playlistTitle?: string; videos?: VideoInput[] };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Request body must be valid JSON." }, { status: 400 });
  }

  const videos = Array.isArray(body.videos)
    ? body.videos.filter((video) => typeof video?.id === "string" && typeof video?.title === "string").slice(0, 500)
    : [];

  if (!videos.length) {
    return NextResponse.json({ error: "No usable playlist videos were provided." }, { status: 400 });
  }

  const ordered = [...videos].sort((a, b) => (a.position ?? 0) - (b.position ?? 0));
  const groupSize = 5;
  const modules = [];
  for (let offset = 0; offset < ordered.length; offset += groupSize) {
    const group = ordered.slice(offset, offset + groupSize);
    const number = modules.length + 1;
    modules.push({
      id: `playlist-module-${number}`,
      title: number === 1 ? "Start here" : `Learning chapter ${number}`,
      subtitle: number === 1 ? "Begin with the first videos in your playlist" : `Continue through videos ${offset + 1}–${offset + group.length}`,
      duration: moduleDuration(group),
      status: number === 1 ? "current" : "upcoming",
      lessons: group.map((video, index) => ({
        id: `youtube-${video.id}`,
        title: video.title,
        duration: formatDuration(video.durationSeconds ?? 0),
        kind: "watch",
        done: false,
      })),
    });
  }

  return NextResponse.json({
    title: body.playlistTitle?.trim() || "Your YouTube learning path",
    modules,
    generationMode: "metadata-outline",
    note: "This first roadmap is organized from video titles and playlist order. Concept extraction and prerequisite-aware sequencing require authorized transcript content and AI analysis.",
  });
}
