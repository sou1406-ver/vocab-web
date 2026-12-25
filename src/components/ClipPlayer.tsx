"use client";
import { useEffect, useRef, useState } from "react";
import { Pause, Play, RotateCcw } from "@/shared/icons";
import type { Clip } from "../data/clips";
import "./clip-player.css";

interface YouTubePlayer {
  playVideo: () => void;
  pauseVideo: () => void;
  seekTo: (seconds: number, allowSeekAhead: boolean) => void;
  getCurrentTime: () => number;
  destroy: () => void;
}
interface YouTubeApi {
  Player: new (
    element: HTMLElement,
    options: {
      host: string;
      width: string;
      height: string;
      videoId: string;
      playerVars: Record<string, number>;
      events: { onReady: () => void; onError: () => void; onStateChange: (event: { data: number }) => void };
    },
  ) => YouTubePlayer;
}
type YouTubeWindow = Window & { YT?: YouTubeApi; onYouTubeIframeAPIReady?: () => void };

const PLAYING = 1;
const WAIT = 12_000;

let api: Promise<YouTubeApi> | undefined;
function loadYouTube() {
  api ??= new Promise<YouTubeApi>((resolve, reject) => {
    const page = window as YouTubeWindow;
    if (page.YT?.Player) return resolve(page.YT);
    const script = document.createElement("script");
    const fail = () => {
      // Forget the failure so the next clip can try again.
      api = undefined;
      script.remove();
      reject(new Error("YouTube"));
    };
    const timer = setTimeout(fail, WAIT);
    page.onYouTubeIframeAPIReady = () => {
      clearTimeout(timer);
      resolve(page.YT!);
    };
    script.src = "https://www.youtube.com/iframe_api";
    script.onerror = () => {
      clearTimeout(timer);
      fail();
    };
    document.head.append(script);
  });
  return api;
}

/** Plays one cut of a YouTube video and stops at the end of the line. The line itself is always on the page as text. */
export function ClipPlayer({ clip }: { clip: Clip }) {
  const frame = useRef<HTMLDivElement>(null);
  const player = useRef<YouTubePlayer>(null);
  const [status, setStatus] = useState<"loading" | "ready" | "failed">("loading");
  const [playing, setPlaying] = useState(false);
  const [watched, setWatched] = useState(false);

  useEffect(() => {
    let gone = false;
    let created: YouTubePlayer | undefined;
    let watch: ReturnType<typeof setInterval> | undefined;
    const fail = () => {
      if (!gone) setStatus("failed");
    };
    const timer = setTimeout(fail, WAIT);
    loadYouTube()
      .then(({ Player }) => {
        if (gone || !frame.current) return;
        // YouTube replaces the element it is given, so React keeps only the wrapper.
        const slot = document.createElement("div");
        frame.current.replaceChildren(slot);
        created = new Player(slot, {
          host: "https://www.youtube-nocookie.com",
          width: "100%",
          height: "100%",
          videoId: clip.video,
          playerVars: { start: Math.floor(clip.start), playsinline: 1, rel: 0, controls: 0, disablekb: 1, fs: 0 },
          events: {
            onReady: () => {
              clearTimeout(timer);
              if (gone) return;
              player.current = created!;
              setStatus("ready");
            },
            onError: () => {
              clearTimeout(timer);
              fail();
            },
            onStateChange: ({ data }) => {
              if (gone) return;
              setPlaying(data === PLAYING);
              clearInterval(watch);
              if (data !== PLAYING) return;
              // Pressing play on the video itself must stay inside the cut too.
              const time = created!.getCurrentTime();
              if (time < clip.start - 1 || time >= clip.end) created!.seekTo(clip.start, true);
              watch = setInterval(() => {
                if (created!.getCurrentTime() < clip.end) return;
                clearInterval(watch);
                created!.pauseVideo();
                setWatched(true);
              }, 80);
            },
          },
        });
      })
      .catch(() => {
        clearTimeout(timer);
        fail();
      });
    return () => {
      gone = true;
      clearTimeout(timer);
      clearInterval(watch);
      player.current = null;
      created?.destroy();
    };
  }, [clip]);

  const toggle = () => {
    if (playing) return player.current?.pauseVideo();
    player.current?.seekTo(clip.start, true);
    player.current?.playVideo();
  };

  const ButtonIcon = playing ? Pause : watched ? RotateCcw : Play;

  return (
    <div className="clip">
      <p className="clip-scene">{clip.scene}</p>
      {status === "failed" ? (
        <p className="muted" role="status">
          Không mở được video. Bạn vẫn đoán được từ câu thoại bên dưới.
        </p>
      ) : (
        <>
          <div className="clip-frame" ref={frame} aria-hidden={status === "loading"} />
          <button type="button" className="button secondary" disabled={status === "loading"} onClick={toggle}>
            <ButtonIcon size={18} aria-hidden="true" />
            {status === "loading" ? "Đang mở video" : playing ? "Dừng" : watched ? "Xem lại đoạn này" : "Xem đoạn phim"}
          </button>
        </>
      )}
    </div>
  );
}
