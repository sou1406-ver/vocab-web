"use client";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import type { DictationItem } from "../../data/daily";
import { cancelSpeech, speak } from "../../lib/speech";
import { useEnglishVoices } from "../../lib/use-english-voices";
import { Icon } from "../../shared/ui";

/** Plays one dictation line: a cut of the film with its printed subtitles left out of the frame, or the browser voice. */
export function LineAudio({ item }: { item: DictationItem }) {
  const voices = useEnglishVoices();
  const video = useRef<HTMLVideoElement>(null);
  const [failed, setFailed] = useState(false);
  const film = failed ? undefined : item.film;

  useEffect(() => cancelSpeech, [item]);
  useEffect(() => {
    const player = video.current;
    if (!player || !film) return;
    // "timeupdate" fires only a few times a second, too rarely to stop at the end of a line.
    const watch = setInterval(() => {
      if (!player.paused && player.currentTime >= film.end) player.pause();
    }, 60);
    return () => clearInterval(watch);
  }, [film]);

  const play = (slow: boolean) => {
    const player = video.current;
    if (!film || !player) return speak(item.en, { rate: slow ? 0.6 : 1 });
    player.playbackRate = slow ? 0.7 : 1;
    player.currentTime = film.start;
    // A newer press interrupts this one; a broken file is reported by onError.
    player.play().catch(() => undefined);
  };

  const silent = !film && !voices.length;
  return (
    <div className="daily-audio">
      {film && (
        <>
          <p className="muted">{film.scene}</p>
          <div className="daily-film">
            <video
              ref={video}
              src={`${film.file}#t=${film.start}`}
              preload="metadata"
              playsInline
              aria-label="Đoạn phim của câu này"
              onError={() => setFailed(true)}
            />
          </div>
        </>
      )}
      {failed && (
        <p className="muted" role="status">
          Không mở được đoạn phim, câu này nghe bằng giọng máy.
        </p>
      )}
      {silent ? (
        <p className="muted" role="status">
          Máy này chưa có giọng tiếng Anh.{" "}
          <Link className="text-link" href="/settings">
            Cài đặt phát âm
          </Link>
        </p>
      ) : (
        <div className="daily-actions">
          <button type="button" className="button secondary" onClick={() => play(false)}>
            <Icon name="sound" size={20} />
            Nghe câu này
          </button>
          <button type="button" className="button secondary" onClick={() => play(true)}>
            Nghe chậm
          </button>
        </div>
      )}
    </div>
  );
}
