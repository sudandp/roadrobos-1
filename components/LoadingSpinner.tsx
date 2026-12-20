import React, { useRef, useState } from 'react';

interface LoadingSpinnerProps {
    title?: string;
    subtitle?: string;
}

const VIDEO_SRC = '/bike-assembly-loader.mp4?v=3';

const LoadingSpinner: React.FC<LoadingSpinnerProps> = ({
    title = 'Assembling your ride…',
    subtitle = 'RoAd RoBo’s · Smart Electric & Bike Rentals',
}) => {
    const videoRef = useRef<HTMLVideoElement | null>(null);
    const [progress, setProgress] = useState(0);
    const [videoError, setVideoError] = useState(false);

    const handleTimeUpdate = () => {
        const el = videoRef.current;
        if (!el || !el.duration || Number.isNaN(el.duration)) return;
        setProgress(Math.min(100, Math.round((el.currentTime / el.duration) * 100)));
    };

    return (
        <div
            role="status"
            aria-live="polite"
            className="fixed inset-0 z-[200] w-screen h-screen bg-[#060908] flex flex-col items-center justify-center overflow-hidden font-sans select-none"
        >
            {!videoError ? (
                <video
                    ref={videoRef}
                    src={VIDEO_SRC}
                    autoPlay
                    muted
                    loop
                    playsInline
                    preload="auto"
                    onTimeUpdate={handleTimeUpdate}
                    onError={() => setVideoError(true)}
                    className="absolute inset-0 z-10 w-full h-full object-cover object-center"
                />
            ) : (
                <div className="relative z-10 flex flex-col items-center justify-center gap-4">
                    <span className="w-12 h-12 rounded-full border-4 border-[#13DEB9]/25 border-t-[#13DEB9] animate-spin" />
                </div>
            )}

            {/* Subtle dark bottom gradient vignette for legible status text */}
            <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-x-0 bottom-0 h-44 bg-gradient-to-t from-black/85 via-black/40 to-transparent z-20"
            />

            {/* Minimal Brand & Progress Overlay */}
            <div className="pointer-events-none absolute inset-x-0 bottom-0 z-30 flex flex-col items-center px-5 pb-7 sm:pb-9">
                <div className="w-full max-w-xs flex flex-col items-center">
                    <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-black/50 backdrop-blur-md border border-white/15 mb-3">
                        <img
                            src="/logo-mark.png"
                            alt="RoAd RoBo's"
                            width={18}
                            height={18}
                            className="w-4 h-4 object-contain"
                        />
                        <span className="text-[10px] font-bold uppercase tracking-[0.2em] text-white/90">
                            RoAd <span className="text-[#13DEB9]">RoBo’s</span>
                        </span>
                    </div>

                    <div className="w-full h-1.5 rounded-full bg-white/15 overflow-hidden backdrop-blur-sm">
                        <div
                            className="h-full rounded-full bg-gradient-to-r from-[#084C3E] via-[#13DEB9] to-[#FB923C] transition-[width] duration-100"
                            style={{ width: `${progress}%` }}
                        />
                    </div>

                    <div className="mt-2 w-full flex items-center justify-between text-[11px] font-bold text-white/90 drop-shadow">
                        <span className={progress >= 99 ? 'text-[#13DEB9]' : ''}>
                            {progress >= 99 ? '✓ Ready to ride' : title}
                        </span>
                        <span className="tabular-nums text-[#13DEB9]">{progress}%</span>
                    </div>
                    <p className="mt-0.5 text-center text-[10.5px] text-white/55 drop-shadow">{subtitle}</p>
                </div>
            </div>
        </div>
    );
};

export default React.memo(LoadingSpinner);
