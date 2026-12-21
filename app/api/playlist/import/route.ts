import { NextRequest, NextResponse } from "next/server";

const ID_PATTERN = /^[A-Za-z0-9_-]{11}$/;

function parseYouTubeInput(input: string): { type: "playlist"; id: string } | { type: "video"; id: string } | null {
  const value = input.trim();
  if (ID_PATTERN.test(value)) return { type: "video", id: value };

  try {
    const url = new URL(value);
    const host = url.hostname.toLowerCase().replace(/^www\./, "");
    if (!["youtube.com", "m.youtube.com", "music.youtube.com", "youtu.be"].includes(host)) return null;

    const playlistId = url.searchParams.get("list");
    if (playlistId && /^[A-Za-z0-9_-]{10,}$/.test(playlistId)) {
      return { type: "playlist", id: playlistId };
    }

    let videoId = url.searchParams.get("v");
    if (host === "youtu.be") videoId = url.pathname.split("/").filter(Boolean)[0] ?? null;
    if (!videoId && /^\/(shorts|embed|live)\//.test(url.pathname)) {
      videoId = url.pathname.split("/")[2] ?? null;
    }
    return videoId && ID_PATTERN.test(videoId) ? { type: "video", id: videoId } : null;
  } catch {
    return null;
  }
}

function parseDuration(value = "PT0S"): number {
  const match = value.match(/^PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?$/);
  if (!match) return 0;
  return Number(match[1] ?? 0) * 3600 + Number(match[2] ?? 0) * 60 + Number(match[3] ?? 0);
}

async function youtubeRequest(url: URL, apiKey: string) {
  url.searchParams.set("key", apiKey);
  const response = await fetch(url, { next: { revalidate: 3600 } });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(data?.error?.message ?? "YouTube could not complete the request.");
  }
  return data;
}

export async function POST(request: NextRequest) {
  const apiKey = process.env.YOUTUBE_API_KEY;
  if (!apiKey) {
    return NextResponse.json({ error: "YouTube import is not configured. Add YOUTUBE_API_KEY to .env.local and restart the server." }, { status: 503 });
  }

  let body: { playlistUrl?: string };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Request body must be valid JSON." }, { status: 400 });
  }

  const parsed = parseYouTubeInput(body.playlistUrl ?? "");
  if (!parsed) {
    return NextResponse.json({ error: "Enter a valid YouTube video URL, Shorts URL, or playlist URL." }, { status: 400 });
  }

  try {
    type ImportedVideo = { id: string; title: string; channelTitle: string; position: number; thumbnail: string; durationSeconds: number };
    let videos: ImportedVideo[] = [];
    let title = "";
    let channelTitle = "";
    let description = "";
    let thumbnail = "";
    let declaredVideoCount = 0;

    if (parsed.type === "video") {
      const url = new URL("https://www.googleapis.com/youtube/v3/videos");
      url.searchParams.set("part", "snippet,contentDetails");
      url.searchParams.set("id", parsed.id);
      const data = await youtubeRequest(url, apiKey);
      const video = data.items?.[0];
      if (!video) return NextResponse.json({ error: "Video not found, unavailable, or not accessible through the YouTube Data API." }, { status: 404 });

      title = video.snippet?.title ?? "Untitled video";
      channelTitle = video.snippet?.channelTitle ?? "";
      description = video.snippet?.description ?? "";
      thumbnail = video.snippet?.thumbnails?.high?.url ?? video.snippet?.thumbnails?.medium?.url ?? "";
      videos = [{
        id: parsed.id,
        title,
        channelTitle,
        position: 0,
        thumbnail,
        durationSeconds: parseDuration(video.contentDetails?.duration),
      }];
      declaredVideoCount = 1;
    } else {
      const playlistUrl = new URL("https://www.googleapis.com/youtube/v3/playlists");
      playlistUrl.searchParams.set("part", "snippet,contentDetails");
      playlistUrl.searchParams.set("id", parsed.id);
      const playlistData = await youtubeRequest(playlistUrl, apiKey);
      const playlist = playlistData.items?.[0];
      if (!playlist) return NextResponse.json({ error: "Playlist not found or it is not publicly accessible." }, { status: 404 });

      title = playlist.snippet?.title ?? "Untitled playlist";
      channelTitle = playlist.snippet?.channelTitle ?? "";
      description = playlist.snippet?.description ?? "";
      thumbnail = playlist.snippet?.thumbnails?.high?.url ?? "";
      declaredVideoCount = playlist.contentDetails?.itemCount ?? 0;

      let pageToken = "";
      do {
        const pageUrl = new URL("https://www.googleapis.com/youtube/v3/playlistItems");
        pageUrl.searchParams.set("part", "snippet,contentDetails");
        pageUrl.searchParams.set("playlistId", parsed.id);
        pageUrl.searchParams.set("maxResults", "50");
        if (pageToken) pageUrl.searchParams.set("pageToken", pageToken);
        const page = await youtubeRequest(pageUrl, apiKey);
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
        const detailsUrl = new URL("https://www.googleapis.com/youtube/v3/videos");
        detailsUrl.searchParams.set("part", "contentDetails");
        detailsUrl.searchParams.set("id", ids.slice(index, index + 50).join(","));
        const details = await youtubeRequest(detailsUrl, apiKey);
        const durations = new Map<string, number>((details.items ?? []).map((item: { id: string; contentDetails?: { duration?: string } }) => [item.id, parseDuration(item.contentDetails?.duration)] as [string, number]));
        for (const video of videos) video.durationSeconds = durations.get(video.id) ?? 0;
      }
    }

    const totalDurationSeconds = videos.reduce((sum, video) => sum + video.durationSeconds, 0);
    return NextResponse.json({
      importType: parsed.type,
      playlist: { id: parsed.id, title, channelTitle, description, thumbnail, declaredVideoCount },
      videos,
      totalDurationSeconds,
      transcriptNote: "YouTube Data API provides metadata, not unrestricted transcripts. Add creator-authorized or user-provided transcript files for content-based analysis.",
      truncated: parsed.type === "playlist" && videos.length >= 500,
    });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "Network error while contacting YouTube." }, { status: 502 });
  }
}
