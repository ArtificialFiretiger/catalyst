import { useEffect, useState } from 'react';
import { VideoOff } from 'lucide-react';
import { resolveVideoEmbed } from '../utils/url';

function withFirstFrameFragment(src: string): string {
  try {
    const parsed = new URL(src);
    if (!parsed.hash) {
      parsed.hash = 't=0.001';
    }
    return parsed.toString();
  } catch {
    return src.includes('#') ? src : `${src}#t=0.001`;
  }
}

interface EmbeddedVideoPlayerProps {
  videoUrl?: string;
  title: string;
  emoji: string;
  maxHeightClass?: string;
  onStartEdit?: () => void;
  hideOnError?: boolean;
}

export function EmbeddedVideoPlayer({
  videoUrl,
  title,
  emoji,
  maxHeightClass = '',
  onStartEdit,
  hideOnError = false,
}: EmbeddedVideoPlayerProps) {
  const [hasFailed, setHasFailed] = useState(false);

  useEffect(() => {
    setHasFailed(false);
  }, [videoUrl]);

  const resolved = resolveVideoEmbed(videoUrl);
  if (!resolved) {
    return null;
  }

  if (resolved.kind === 'video' && hasFailed && hideOnError) {
    return null;
  }

  return (
    <div
      className={`relative aspect-[16/9] w-full overflow-hidden rounded-lg bg-slate-900 ${maxHeightClass}`.trim()}
    >
      {resolved.kind === 'iframe' ? (
        <iframe
          src={resolved.embedUrl}
          title={`${title} video`}
          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
          allowFullScreen
          referrerPolicy="strict-origin-when-cross-origin"
          className="w-full h-full border-0"
        />
      ) : !hasFailed ? (
        <video
          key={resolved.src}
          controls
          playsInline
          preload="auto"
          src={withFirstFrameFragment(resolved.src)}
          onLoadedMetadata={(e) => {
            const vid = e.currentTarget;
            if (vid.currentTime < 0.001 && (!Number.isFinite(vid.duration) || vid.duration > 0.05)) {
              try {
                vid.currentTime = 0.001;
              } catch {
                // Ignore if seek is not permitted yet
              }
            }
          }}
          onError={() => setHasFailed(true)}
          className="w-full h-full object-cover"
        />
      ) : (
        <div className="w-full h-full bg-gradient-to-br from-slate-100 to-slate-200 flex flex-col items-center justify-center gap-1.5 px-4 text-center">
          <div className="flex items-center gap-1.5 text-slate-500">
            <span className="text-lg leading-none">{emoji}</span>
            <VideoOff className="w-4 h-4" />
          </div>
          <p className="text-xs font-medium text-slate-600">Video unavailable at this URL</p>
          {onStartEdit && (
            <button
              type="button"
              onClick={onStartEdit}
              className="text-xs font-semibold text-blue-600 hover:text-blue-700 hover:underline cursor-pointer"
            >
              Update video URL
            </button>
          )}
        </div>
      )}
    </div>
  );
}
