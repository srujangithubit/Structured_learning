import { NextRequest, NextResponse } from "next/server";

const PLAYLIST_ID_PATTERN = /^[A-Za-z0-9_-]{10,}$/;

function getPlaylistId(input: string): string | null {
  try {
    const url = new URL(input);
    const host = url.hostname.replace(/^www\./, "");
    if (host !== "youtube.com" && host !== "m.youtube.com" && host !== "youtu.be") return null;
    const id = url.searchParams.get("list");
    return id && PLAYLIST_ID_PATTERN.test(id) ? id : null;
  } catch {
    return PLAYLIST_ID_PATTERN.test(input) ? input : null;
  }
}

function parseDuration(value = "PT0S"): number {
  const match = value.match(/^PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?$/);
  if (!match) return 0;
  return Number(match[1] ?? 0) * 3600 + Number(match[2] ?? 0) * 60 + Number(match[3] ?? 0);
}

export async function POST(request: NextRequest) {
  const apiKey = process.env.YOUTUBE_API_KEY;
  if (!apiKey) {
    return NextResponse.json({ error: "YouTube import is not configured yet. Add YOUTUBE_API_KEY to your local environment, or explore the demo roadmap." }, { status: 503 });
  }

  let body: { playlistUrl?: string };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Request body must be valid JSON." }, { status: 400 });
  }

  const playlistId = getPlaylistId(body.playlistUrl ?? "");
  if (!playlistId) return NextResponse.json({ error: "Enter a valid YouTube playlist URL or playlist ID." }, { status: 400 });

  try {
    const playlistResponse = await fetch(
      `https://www.googleapis.com/youtube/v3/playlists?part=snippet,contentDetails&id=${encodeURIComponent(playlistId)}&key=${encodeURIComponent(apiKey)}`,
      { next: { revalidate: 3600 } },
    );
    if (!playlistResponse.ok) {
      const error = await playlistResponse.json().catch(() => ({}));
      return NextResponse.json({ error: error?.error?.message ?? "Unable to retrieve this playlist." }, { status: playlistResponse.status });
    }
    const playlistData = await playlistResponse.json();
    const playlist = playlistData.items?.[0];
    if (!playlist) return NextResponse.json({ error: "Playlist not found or it is not publicly accessible." }, { status: 404 });

    const videos: Array<{ id: string; title: string; channelTitle: string; position: number; thumbnail: string; durationSeconds: number }> = [];
    let pageToken = "";
    do {
      const pageUrl = new URL("https://www.googleapis.com/youtube/v3/playlistItems");
      pageUrl.searchParams.set("part", "snippet,contentDetails");
      pageUrl.searchParams.set("playlistId", playlistId);
      pageUrl.searchParams.set("maxResults", "50");
      pageUrl.searchParams.set("key", apiKey);
      if (pageToken) pageUrl.searchParams.set("pageToken", pageToken);
      const pageResponse = await fetch(pageUrl, { next: { revalidate: 3600 } });
      if (!pageResponse.ok) {
        const error = await pageResponse.json().catch(() => ({}));
        return NextResponse.json({ error: error?.error?.message ?? "Unable to read playlist videos." }, { status: pageResponse.status });
      }
      const page = await pageResponse.json();
      for (const item of page.items ?? []) {
        const snippet = item.snippet;
        const videoId = item.contentDetails?.videoId;
        if (!videoId || snippet?.title === "Private video" || snippet?.title === "Deleted video") continue;
        videos.push({
          id: videoId,
          title: snippet?.title ?? "Untitled video",
          channelTitle: snippet?.videoOwnerChannelTitle ?? snippet?.channelTitle ?? "",
          position: snippet?.position ?? videos.length,
          thumbnail: snippet?.thumbnails?.medium?.url ?? snippet?.thumbnails?.default?.url ?? "",
          durationSeconds: 0,
        });
      }
      pageToken = page.nextPageToken ?? "";
    } while (pageToken && videos.length < 500);

    const ids = videos.map((video) => video.id);
    for (let index = 0; index < ids.length; index += 50) {
      const batch = ids.slice(index, index + 50);
      const detailsUrl = new URL("https://www.googleapis.com/youtube/v3/videos");
      detailsUrl.searchParams.set("part", "contentDetails");
      detailsUrl.searchParams.set("id", batch.join(","));
      detailsUrl.searchParams.set("key", apiKey);
      const detailsResponse = await fetch(detailsUrl, { next: { revalidate: 3600 } });
      if (!detailsResponse.ok) continue;
      const details = await detailsResponse.json();
      const durations = new Map<string, number>((details.items ?? []).map((item: { id: string; contentDetails?: { duration?: string } }) => [item.id, parseDuration(item.contentDetails?.duration)] as [string, number]));
      for (const video of videos) video.durationSeconds = durations.get(video.id) ?? video.durationSeconds;
    }

    const totalSeconds = videos.reduce((sum, video) => sum + video.durationSeconds, 0);
    return NextResponse.json({
      playlist: { id: playlistId, title: playlist.snippet?.title ?? "Untitled playlist", channelTitle: playlist.snippet?.channelTitle ?? "", description: playlist.snippet?.description ?? "", thumbnail: playlist.snippet?.thumbnails?.high?.url ?? "", declaredVideoCount: playlist.contentDetails?.itemCount ?? videos.length },
      videos,
      totalDurationSeconds: totalSeconds,
      transcriptNote: "Transcript access is not provided by the YouTube Data API. Add creator-authorized or user-provided transcripts to enable transcript-grounded concept extraction.",
      truncated: videos.length >= 500,
    });
  } catch {
    return NextResponse.json({ error: "Network error while contacting YouTube. Please try again." }, { status: 502 });
  }
}
