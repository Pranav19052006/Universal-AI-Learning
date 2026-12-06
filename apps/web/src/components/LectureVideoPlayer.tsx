import {
  forwardRef,
  useEffect,
  useImperativeHandle,
  useMemo,
  useRef,
  useState,
} from 'react';
import type { LearningResourceDTO } from '@universal-ai-learning/shared';
import {
  Clock,
  ExternalLink,
  Gauge,
  Loader2,
  Maximize2,
  Pause,
  Play,
  Video,
  Volume2,
  VolumeX,
} from 'lucide-react';

function formatPlayerHMS(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(Number.isFinite(totalSeconds) ? totalSeconds : 0));
  const hrs = Math.floor(safe / 3600);
  const mins = Math.floor((safe % 3600) / 60);
  const secs = safe % 60;
  return [hrs, mins, secs].map((n) => String(n).padStart(2, '0')).join(':');
}

export function isPlayableTelemetrySupported(resource: LearningResourceDTO): boolean {
  const videoId =
    resource.source?.videoId ||
    (typeof resource.metadata?.videoId === 'string'
      ? resource.metadata.videoId
      : null);
  const isYouTube = Boolean(
    videoId &&
      (resource.sourcePlatform === 'YOUTUBE' ||
        resource.source?.platformCode === 'YOUTUBE' ||
        resource.resourceType === 'YOUTUBE_LINK'),
  );
  if (isYouTube) return true;
  return Boolean(
    resource.externalUrl &&
      /\.(mp4|webm|ogg|m4v)(\?|#|$)/i.test(resource.externalUrl),
  );
}

export interface LecturePlayerHandle {
  play: () => void;
  pause: () => void;
  seekTo: (seconds: number) => void;
  getCurrentTime: () => number;
  getDuration: () => number;
}

interface LectureVideoPlayerProps {
  resource: LearningResourceDTO;
  initialPositionSeconds?: number;
  teacherName?: string | null;
  knownDurationSeconds?: number;
  onDurationReady: (durationSeconds: number) => void;
  onPositionUpdate: (positionSeconds: number) => void;
  onPlay: (currentTimeSeconds: number) => void;
  onPause: (currentTimeSeconds: number) => void;
  onEnded: () => void;
  onSeek: (prevPositionSeconds: number, newPositionSeconds: number) => void;
  onUnsupportedReason?: (reason: string) => void;
}

interface YTPlayerInstance {
  playVideo: () => void;
  pauseVideo: () => void;
  seekTo: (seconds: number, allowSeekAhead: boolean) => void;
  getCurrentTime: () => number;
  getDuration: () => number;
  getPlayerState: () => number;
  mute?: () => void;
  unMute?: () => void;
  isMuted?: () => boolean;
  setVolume?: (volume: number) => void;
  getVolume?: () => number;
  setPlaybackRate?: (suggestedRate: number) => void;
  getPlaybackRate?: () => number;
  getAvailablePlaybackRates?: () => number[];
  destroy: () => void;
}

declare global {
  interface Window {
    YT?: {
      Player: new (
        element: HTMLElement | string,
        options: {
          videoId: string;
          playerVars?: Record<string, string | number>;
          events?: {
            onReady?: (ev: { target: YTPlayerInstance }) => void;
            onStateChange?: (ev: { data: number; target: YTPlayerInstance }) => void;
            onError?: () => void;
          };
        },
      ) => YTPlayerInstance;
      PlayerState: {
        ENDED: 0;
        PLAYING: 1;
        PAUSED: 2;
        BUFFERING: 3;
      };
    };
    onYouTubeIframeAPIReady?: () => void;
  }
}

let ytApiPromise: Promise<void> | null = null;

function loadYouTubeIframeApi(): Promise<void> {
  if (typeof window === 'undefined') return Promise.resolve();
  if (window.YT?.Player) return Promise.resolve();
  if (ytApiPromise) return ytApiPromise;

  ytApiPromise = new Promise<void>((resolve, reject) => {
    const existingScript = document.querySelector(
      'script[src="https://www.youtube.com/iframe_api"]',
    );
    const prevReady = window.onYouTubeIframeAPIReady;
    window.onYouTubeIframeAPIReady = () => {
      prevReady?.();
      resolve();
    };
    if (!existingScript) {
      const script = document.createElement('script');
      script.src = 'https://www.youtube.com/iframe_api';
      script.async = true;
      script.onerror = () => {
        ytApiPromise = null;
        reject(new Error('Failed to load YouTube Player API'));
      };
      document.head.appendChild(script);
    }
  });

  return ytApiPromise;
}

function isDirectHtml5VideoUrl(url: string | null): boolean {
  if (!url) return false;
  return /\.(mp4|webm|ogg|m4v)(\?|#|$)/i.test(url);
}

export const LectureVideoPlayer = forwardRef<LecturePlayerHandle, LectureVideoPlayerProps>(
  function LectureVideoPlayer(
    {
      resource,
      initialPositionSeconds = 0,
      teacherName,
      knownDurationSeconds = 0,
      onDurationReady,
      onPositionUpdate,
      onPlay,
      onPause,
      onEnded,
      onSeek,
      onUnsupportedReason,
    },
    ref,
  ) {
    const ytHostRef = useRef<HTMLDivElement | null>(null);
    const ytPlayerRef = useRef<YTPlayerInstance | null>(null);
    const htmlVideoRef = useRef<HTMLVideoElement | null>(null);
    const playerContainerRef = useRef<HTMLDivElement | null>(null);

    const lastObservedPosRef = useRef<number>(initialPositionSeconds);
    const lastPollWallMsRef = useRef<number>(performance.now());
    const lastYtStateRef = useRef<number>(-1);
    const appliedInitialSeekRef = useRef(false);

    const [playerError, setPlayerError] = useState<string | null>(null);
    const [playerReady, setPlayerReady] = useState(false);
    const [isPlaying, setIsPlaying] = useState(false);
    const [isMuted, setIsMuted] = useState(false);
    const [volume, setVolume] = useState(100);
    const [playbackRate, setPlaybackRate] = useState(1);
    const [availableRates, setAvailableRates] = useState<number[]>([0.75, 1, 1.25, 1.5, 1.75, 2]);
    const [durationSeconds, setDurationSeconds] = useState<number>(
      Math.max(0, Math.floor(knownDurationSeconds)),
    );
    const [pwPopupBlocked, setPwPopupBlocked] = useState(false);

    const callbacksRef = useRef({
      onDurationReady,
      onPositionUpdate,
      onPlay,
      onPause,
      onEnded,
      onSeek,
      onUnsupportedReason,
    });
    callbacksRef.current = {
      onDurationReady,
      onPositionUpdate,
      onPlay,
      onPause,
      onEnded,
      onSeek,
      onUnsupportedReason,
    };

    const videoId =
      resource.source?.videoId ||
      (typeof resource.metadata?.videoId === 'string'
        ? resource.metadata.videoId
        : null);
    const isYouTubePlayable = Boolean(
      videoId &&
        (resource.sourcePlatform === 'YOUTUBE' ||
          resource.source?.platformCode === 'YOUTUBE' ||
          resource.resourceType === 'YOUTUBE_LINK'),
    );
    const isDirectVideo = useMemo(
      () => !isYouTubePlayable && isDirectHtml5VideoUrl(resource.externalUrl),
      [isYouTubePlayable, resource.externalUrl],
    );

    const unsupportedMessage = useMemo(() => {
      if (isYouTubePlayable || isDirectVideo) return null;
      if (resource.source?.lectureType === 'PLAYLIST') {
        return 'Playlist URLs cannot play directly. Import an individual lecture video.';
      }
      if (resource.externalUrl) {
        return 'External lecture opens directly on its source platform.';
      }
      return null;
    }, [isYouTubePlayable, isDirectVideo, resource]);

    useEffect(() => {
      setDurationSeconds(Math.max(0, Math.floor(knownDurationSeconds)));
      setIsPlaying(false);
      setPlayerReady(false);
      setPlayerError(null);
      setPlaybackRate(1);
      setPwPopupBlocked(false);
    }, [resource.id, knownDurationSeconds]);

    useEffect(() => {
      if (unsupportedMessage) {
        callbacksRef.current.onUnsupportedReason?.(unsupportedMessage);
      }
    }, [unsupportedMessage]);

    // Initialize YouTube IFrame API player
    useEffect(() => {
      if (!isYouTubePlayable || !videoId || !ytHostRef.current) return;

      let cancelled = false;
      let pollId: number | null = null;
      appliedInitialSeekRef.current = false;

      void loadYouTubeIframeApi()
        .then(() => {
          if (cancelled || !ytHostRef.current || !window.YT?.Player) return;

          const container = document.createElement('div');
          ytHostRef.current.innerHTML = '';
          ytHostRef.current.appendChild(container);

          const player = new window.YT.Player(container, {
            videoId,
            playerVars: {
              enablejsapi: 1,
              rel: 0,
              modestbranding: 1,
              playsinline: 1,
              start: Math.max(0, Math.floor(initialPositionSeconds)),
              origin: window.location.origin,
            },
            events: {
              onReady: (ev) => {
                if (cancelled) return;
                ytPlayerRef.current = ev.target;
                setPlayerReady(true);
                setPlayerError(null);
                const dur = Math.floor(ev.target.getDuration() || 0);
                if (dur > 0) {
                  setDurationSeconds(dur);
                  callbacksRef.current.onDurationReady(dur);
                }
                const rates = ev.target.getAvailablePlaybackRates?.();
                if (Array.isArray(rates) && rates.length > 0) {
                  setAvailableRates(rates);
                }
                const curRate = ev.target.getPlaybackRate?.();
                if (typeof curRate === 'number' && curRate > 0) {
                  setPlaybackRate(curRate);
                }
                const curVol = ev.target.getVolume?.();
                if (typeof curVol === 'number') {
                  setVolume(curVol);
                }
                if (typeof ev.target.isMuted?.() === 'boolean') {
                  setIsMuted(Boolean(ev.target.isMuted?.()));
                }

                pollId = window.setInterval(() => {
                  const p = ytPlayerRef.current;
                  if (!p) return;
                  const nowWall = performance.now();
                  const wallDeltaSec = (nowWall - lastPollWallMsRef.current) / 1000;
                  lastPollWallMsRef.current = nowWall;

                  const durNow = Math.floor(p.getDuration() || 0);
                  if (durNow > 0) {
                    setDurationSeconds(durNow);
                    callbacksRef.current.onDurationReady(durNow);
                  }

                  const current = Math.floor(p.getCurrentTime() || 0);
                  const prev = lastObservedPosRef.current;
                  const ytState = p.getPlayerState();
                  const expectedAdvance = ytState === 1 ? wallDeltaSec : 0;
                  const jumpDiff = Math.abs(current - (prev + expectedAdvance));

                  if (jumpDiff >= 2.2) {
                    lastObservedPosRef.current = current;
                    callbacksRef.current.onSeek(prev, current);
                  } else if (current !== prev) {
                    lastObservedPosRef.current = current;
                    callbacksRef.current.onPositionUpdate(current);
                  }
                }, 400);
              },
              onStateChange: (ev) => {
                if (cancelled) return;
                const prevYt = lastYtStateRef.current;
                lastYtStateRef.current = ev.data;
                const dur = Math.floor(ev.target.getDuration() || 0);
                if (dur > 0) {
                  setDurationSeconds(dur);
                  callbacksRef.current.onDurationReady(dur);
                }

                const cur = Math.floor(ev.target.getCurrentTime() || 0);
                if (Math.abs(cur - lastObservedPosRef.current) >= 2) {
                  const oldPos = lastObservedPosRef.current;
                  lastObservedPosRef.current = cur;
                  callbacksRef.current.onSeek(oldPos, cur);
                } else {
                  lastObservedPosRef.current = cur;
                }

                if (ev.data === 1) {
                  setIsPlaying(true);
                  if (prevYt !== 1) {
                    lastPollWallMsRef.current = performance.now();
                    callbacksRef.current.onPlay(cur);
                  }
                } else if (ev.data === 2) {
                  setIsPlaying(false);
                  if (prevYt !== 2) {
                    callbacksRef.current.onPause(cur);
                  }
                } else if (ev.data === 0) {
                  setIsPlaying(false);
                  callbacksRef.current.onEnded();
                }
              },
              onError: () => {
                if (!cancelled) {
                setPlayerError(
                  'Unable to play this video (it may be private, removed, or embed-restricted).',
                );
                }
              },
            },
          });

          ytPlayerRef.current = player;
        })
        .catch(() => {
          if (!cancelled) {
            setPlayerError(
              'Unable to load YouTube player. Check your connection or open on YouTube.',
            );
          }
        });

      return () => {
        cancelled = true;
        if (pollId !== null) window.clearInterval(pollId);
        try {
          ytPlayerRef.current?.destroy();
        } catch {
          // ignore
        }
        ytPlayerRef.current = null;
      };
    }, [isYouTubePlayable, videoId]);

    // Sync restored initial position if it arrives slightly after player mount
    useEffect(() => {
      if (appliedInitialSeekRef.current || initialPositionSeconds <= 0) return;
      if (isYouTubePlayable && playerReady && ytPlayerRef.current) {
        const cur = Math.floor(ytPlayerRef.current.getCurrentTime() || 0);
        if (Math.abs(cur - initialPositionSeconds) >= 2) {
          ytPlayerRef.current.seekTo(initialPositionSeconds, true);
        }
        lastObservedPosRef.current = Math.floor(initialPositionSeconds);
        callbacksRef.current.onPositionUpdate(Math.floor(initialPositionSeconds));
        appliedInitialSeekRef.current = true;
      } else if (isDirectVideo && htmlVideoRef.current && playerReady) {
        htmlVideoRef.current.currentTime = initialPositionSeconds;
        lastObservedPosRef.current = Math.floor(initialPositionSeconds);
        callbacksRef.current.onPositionUpdate(Math.floor(initialPositionSeconds));
        appliedInitialSeekRef.current = true;
      }
    }, [initialPositionSeconds, isYouTubePlayable, isDirectVideo, playerReady]);

    useImperativeHandle(
      ref,
      () => ({
        play: () => {
          if (isYouTubePlayable) ytPlayerRef.current?.playVideo();
          else if (isDirectVideo) void htmlVideoRef.current?.play().catch(() => {});
        },
        pause: () => {
          if (isYouTubePlayable) ytPlayerRef.current?.pauseVideo();
          else if (isDirectVideo) htmlVideoRef.current?.pause();
        },
        seekTo: (seconds: number) => {
          const prev = lastObservedPosRef.current;
          const target = Math.max(0, Math.floor(seconds));
          lastObservedPosRef.current = target;
          if (isYouTubePlayable) ytPlayerRef.current?.seekTo(target, true);
          else if (isDirectVideo && htmlVideoRef.current) {
            htmlVideoRef.current.currentTime = target;
          }
          callbacksRef.current.onSeek(prev, target);
        },
        getCurrentTime: () => {
          if (isYouTubePlayable && ytPlayerRef.current) {
            return Math.floor(ytPlayerRef.current.getCurrentTime() || 0);
          }
          if (isDirectVideo && htmlVideoRef.current) {
            return Math.floor(htmlVideoRef.current.currentTime || 0);
          }
          return lastObservedPosRef.current;
        },
        getDuration: () => {
          if (isYouTubePlayable && ytPlayerRef.current) {
            return Math.floor(ytPlayerRef.current.getDuration() || 0);
          }
          if (isDirectVideo && htmlVideoRef.current) {
            return Math.floor(htmlVideoRef.current.duration || 0);
          }
          return 0;
        },
      }),
      [isYouTubePlayable, isDirectVideo],
    );

    if (unsupportedMessage) {
      const isPwPortal =
        resource.sourcePlatform === 'PHYSICS_WALLAH' ||
        resource.source?.platformCode === 'PHYSICS_WALLAH' ||
        /physics wallah|\bpw\b/i.test(resource.source?.platformName ?? '') ||
        /(?:pw\.live|physicswallah|pwskills)/i.test(resource.externalUrl ?? '');
      const hasReliableProgress = initialPositionSeconds > 0 && knownDurationSeconds > 0;
      const savedMins = Math.floor(initialPositionSeconds / 60);
      const savedSecs = initialPositionSeconds % 60;
      const savedLabel = `${String(savedMins).padStart(2, '0')}:${String(savedSecs).padStart(2, '0')}`;
      const progressPct = hasReliableProgress
        ? Math.min(100, Math.round((initialPositionSeconds / knownDurationSeconds) * 100))
        : 0;

      const handleOpenPwSplitWindow = () => {
        if (!resource.externalUrl) return;
        const win = window.open(
          resource.externalUrl,
          'vidya_pw_companion',
          'popup=yes,noopener,noreferrer,width=980,height=640',
        );
        if (win) {
          setPwPopupBlocked(false);
        } else {
          setPwPopupBlocked(true);
        }
      };

      return (
        <div className="rounded-2xl bg-[#071B45] border border-[#06B6D4]/30 overflow-hidden shadow-lg">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#C5D7FF]/15 bg-[#102C5C] px-4 py-2.5 text-xs">
            <span className="font-bold text-white truncate">{resource.title}</span>
            {knownDurationSeconds > 0 && (
              <span className="inline-flex items-center gap-1 rounded-full bg-[#071B45] border border-[#3B82F6]/35 px-2.5 py-0.5 text-[10px] font-mono font-semibold text-cyan-200">
                <Clock className="h-3 w-3 text-[#06B6D4]" />
                {formatPlayerHMS(knownDurationSeconds)}
              </span>
            )}
          </div>

          <div className="bg-gradient-to-br from-[#020617] via-[#040E27] to-[#081A45] p-5 sm:p-6 space-y-4">
            <p className="text-xs text-[#C5D7FF]">
              {isPwPortal
                ? 'Plays on your authenticated PW account.'
                : unsupportedMessage}
            </p>

            {hasReliableProgress && (
              <div className="rounded-xl border border-white/15 bg-[#0A1F4D]/80 p-3 space-y-2">
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="text-[#C7DCFF]">
                    Saved Position: <strong className="font-mono text-white">{savedLabel}</strong>
                  </span>
                  <span className="font-mono font-bold text-[#F98F08]">
                    {progressPct}%
                  </span>
                </div>
                <div className="h-2 w-full rounded-full bg-[#00205C] overflow-hidden">
                  <div
                    className="h-full bg-gradient-to-r from-[#3B82F6] to-[#06B6D4] transition-all"
                    style={{ width: `${progressPct}%` }}
                  />
                </div>
              </div>
            )}

            {pwPopupBlocked && (
              <div
                role="status"
                className="rounded-xl border border-amber-400/45 bg-amber-500/15 px-3 py-2 text-xs text-amber-100"
              >
                Popup blocked by browser. Use Open PW Lecture to launch in a new tab.
              </div>
            )}

            {resource.externalUrl && (
              <div className="flex flex-wrap items-center gap-2.5">
                <a
                  href={resource.externalUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#F98F08] px-4 py-2.5 text-xs font-extrabold text-[#00205C] hover:bg-[#fb9f2b] transition"
                >
                  {isPwPortal
                    ? 'Open PW Lecture'
                    : `Open ${resource.source?.platformName ?? 'Lecture'}`}
                  <ExternalLink className="h-3.5 w-3.5" />
                </a>

                {isPwPortal && (
                  <button
                    type="button"
                    onClick={handleOpenPwSplitWindow}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-[#06B6D4]/45 bg-[#0A2253] px-3.5 py-2.5 text-xs font-bold text-cyan-200 hover:text-white transition cursor-pointer"
                  >
                    Open Split Window
                    <ExternalLink className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
            )}
          </div>
        </div>
      );
    }

    if (!isYouTubePlayable && !isDirectVideo) {
      return null;
    }

    const togglePlayPause = () => {
      if (isPlaying) {
        if (isYouTubePlayable) ytPlayerRef.current?.pauseVideo();
        else if (isDirectVideo) htmlVideoRef.current?.pause();
      } else {
        if (isYouTubePlayable) ytPlayerRef.current?.playVideo();
        else if (isDirectVideo) void htmlVideoRef.current?.play().catch(() => {});
      }
    };

    const toggleMute = () => {
      const next = !isMuted;
      setIsMuted(next);
      if (isYouTubePlayable) {
        if (next) ytPlayerRef.current?.mute?.();
        else ytPlayerRef.current?.unMute?.();
      } else if (isDirectVideo && htmlVideoRef.current) {
        htmlVideoRef.current.muted = next;
      }
    };

    const handleVolumeChange = (nextVol: number) => {
      const clamped = Math.max(0, Math.min(100, nextVol));
      setVolume(clamped);
      setIsMuted(clamped === 0);
      if (isYouTubePlayable) {
        if (clamped === 0) {
          ytPlayerRef.current?.mute?.();
        } else {
          ytPlayerRef.current?.unMute?.();
          ytPlayerRef.current?.setVolume?.(clamped);
        }
      } else if (isDirectVideo && htmlVideoRef.current) {
        htmlVideoRef.current.volume = clamped / 100;
        htmlVideoRef.current.muted = clamped === 0;
      }
    };

    const handleSpeedChange = (nextRate: number) => {
      setPlaybackRate(nextRate);
      if (isYouTubePlayable) {
        ytPlayerRef.current?.setPlaybackRate?.(nextRate);
      } else if (isDirectVideo && htmlVideoRef.current) {
        htmlVideoRef.current.playbackRate = nextRate;
      }
    };

    const handleFullscreen = () => {
      const targetEl = isDirectVideo && htmlVideoRef.current
        ? htmlVideoRef.current
        : playerContainerRef.current;
      if (!targetEl) return;
      if (document.fullscreenElement) {
        void document.exitFullscreen?.().catch(() => {});
      } else {
        void targetEl.requestFullscreen?.().catch(() => {});
      }
    };

    return (
      <div
        ref={playerContainerRef}
        className="rounded-2xl bg-[#071B45] border border-[#06B6D4]/35 overflow-hidden shadow-[0_0_24px_rgba(6,182,212,0.12)]"
      >
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#C5D7FF]/15 bg-[#102C5C] px-4 py-2.5 text-xs">
          <div className="flex items-center gap-2 min-w-0 flex-1">
            <Video className="h-4 w-4 text-[#06B6D4] shrink-0" />
            <span
              className="font-bold text-white truncate"
              title={resource.title}
            >
              {resource.title}
            </span>
          </div>
          {durationSeconds > 0 && (
            <span
              data-testid="player-header-duration"
              className="inline-flex items-center gap-1 rounded-full bg-[#071B45] border border-[#06B6D4]/30 px-2.5 py-0.5 font-mono text-[11px] text-cyan-200 shrink-0"
            >
              <Clock className="h-3 w-3 text-[#06B6D4]" />
              {formatPlayerHMS(durationSeconds)}
            </span>
          )}
        </div>

        {playerError ? (
          <div className="p-6 text-xs text-red-200 bg-red-500/10 space-y-3">
            <p>{playerError}</p>
            {resource.externalUrl && (
              <a
                href={resource.externalUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#F98F08] px-3.5 py-2 font-extrabold text-[#00205C] hover:bg-[#fb9f2b]"
              >
                Open Externally <ExternalLink className="h-3.5 w-3.5" />
              </a>
            )}
          </div>
        ) : isYouTubePlayable ? (
          <div className="relative aspect-video w-full bg-black">
            {!playerReady && (
              <div
                aria-label="Loading video"
                className="pointer-events-none absolute inset-0 z-10 flex items-center justify-center bg-[#020617]/75"
              >
                <Loader2 className="h-7 w-7 animate-spin text-[#06B6D4]" />
              </div>
            )}
            <div ref={ytHostRef} className="w-full h-full [&>iframe]:w-full [&>iframe]:h-full" />
          </div>
        ) : (
          <div className="relative aspect-video w-full bg-black">
            {!playerReady && (
              <div
                aria-label="Loading video"
                className="pointer-events-none absolute inset-0 z-10 flex items-center justify-center bg-[#020617]/75"
              >
                <Loader2 className="h-7 w-7 animate-spin text-[#06B6D4]" />
              </div>
            )}
            <video
              ref={htmlVideoRef}
              src={resource.externalUrl ?? undefined}
              controls
              playsInline
              className="w-full h-full"
              onLoadedMetadata={(e) => {
                setPlayerReady(true);
                const dur = Math.floor(e.currentTarget.duration || 0);
                if (dur > 0) {
                  setDurationSeconds(dur);
                  callbacksRef.current.onDurationReady(dur);
                }
              }}
              onPlay={(e) => {
                setIsPlaying(true);
                const cur = Math.floor(e.currentTarget.currentTime || 0);
                lastObservedPosRef.current = cur;
                callbacksRef.current.onPlay(cur);
              }}
              onPause={(e) => {
                setIsPlaying(false);
                const cur = Math.floor(e.currentTarget.currentTime || 0);
                lastObservedPosRef.current = cur;
                callbacksRef.current.onPause(cur);
              }}
              onEnded={() => {
                setIsPlaying(false);
                callbacksRef.current.onEnded();
              }}
              onSeeked={(e) => {
                const cur = Math.floor(e.currentTarget.currentTime || 0);
                const prev = lastObservedPosRef.current;
                lastObservedPosRef.current = cur;
                callbacksRef.current.onSeek(prev, cur);
              }}
              onTimeUpdate={(e) => {
                const cur = Math.floor(e.currentTarget.currentTime || 0);
                if (Math.abs(cur - lastObservedPosRef.current) < 2) {
                  lastObservedPosRef.current = cur;
                  callbacksRef.current.onPositionUpdate(cur);
                }
              }}
              onError={() =>
                setPlayerError(
                  'Unable to load direct video stream (CORS or unavailable source).',
                )
              }
            />
          </div>
        )}

        {/* Classroom Player Controls Bar (Play/Pause, Volume, Speed, Fullscreen) */}
        {!playerError && (
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#C5D7FF]/15 bg-[#0A2253] px-3.5 py-2 text-xs">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={togglePlayPause}
                aria-label={isPlaying ? 'Pause video' : 'Play video'}
                className="inline-flex items-center gap-1 rounded-lg bg-[#3B82F6] px-2.5 py-1.5 text-[11px] font-bold text-white hover:bg-blue-500 cursor-pointer"
              >
                {isPlaying ? (
                  <>
                    <Pause className="h-3.5 w-3.5" />
                    Pause
                  </>
                ) : (
                  <>
                    <Play className="h-3.5 w-3.5 fill-current" />
                    Play
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={toggleMute}
                aria-label={isMuted ? 'Unmute video' : 'Mute video'}
                className="rounded-lg border border-[#C5D7FF]/25 bg-[#071B45] p-1.5 text-[#C5D7FF] hover:text-white cursor-pointer"
              >
                {isMuted || volume === 0 ? (
                  <VolumeX className="h-3.5 w-3.5 text-rose-300" />
                ) : (
                  <Volume2 className="h-3.5 w-3.5 text-cyan-300" />
                )}
              </button>

              <input
                type="range"
                min={0}
                max={100}
                value={isMuted ? 0 : volume}
                onChange={(e) => handleVolumeChange(Number(e.target.value))}
                aria-label="Video volume"
                className="w-20 accent-[#06B6D4] cursor-pointer"
              />
            </div>

            <div className="flex items-center gap-2">
              <label className="inline-flex items-center gap-1.5 text-[11px] text-[#C5D7FF]">
                <Gauge className="h-3.5 w-3.5 text-[#8B5CF6]" />
                <span>Speed</span>
                <select
                  aria-label="Playback speed"
                  value={playbackRate}
                  onChange={(e) => handleSpeedChange(Number(e.target.value))}
                  className="rounded-lg border border-[#C5D7FF]/25 bg-[#071B45] px-2 py-1 text-[11px] text-white"
                >
                  {availableRates.map((rate) => (
                    <option key={rate} value={rate}>
                      {rate}x
                    </option>
                  ))}
                </select>
              </label>

              <button
                type="button"
                onClick={handleFullscreen}
                aria-label="Toggle fullscreen player"
                className="inline-flex items-center gap-1 rounded-lg border border-[#C5D7FF]/25 bg-[#071B45] px-2.5 py-1.5 text-[11px] font-semibold text-[#C5D7FF] hover:border-[#06B6D4] hover:text-white cursor-pointer"
              >
                <Maximize2 className="h-3.5 w-3.5 text-[#06B6D4]" />
                Fullscreen
              </button>
            </div>
          </div>
        )}
      </div>
    );
  },
);
