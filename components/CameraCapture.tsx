import React, { useCallback, useEffect, useRef, useState } from 'react';

interface CameraCaptureProps {
  title: string;
  /** Called with the captured photo as a JPEG file */
  onCapture: (file: File) => void;
  onClose: () => void;
  /** Called if the camera can't be used, so the caller can fall back to a file picker */
  onFallback?: () => void;
}

/**
 * In-page camera (getUserMedia): live preview with a card guide, capture → review → use.
 * Works on laptops (webcam) and phones (rear camera preferred). Needs HTTPS or localhost.
 */
const CameraCapture: React.FC<CameraCaptureProps> = ({ title, onCapture, onClose, onFallback }) => {
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const [error, setError] = useState('');
  const [ready, setReady] = useState(false);
  const [shot, setShot] = useState<{ url: string; blob: Blob } | null>(null);
  const [devices, setDevices] = useState<MediaDeviceInfo[]>([]);
  const [deviceIdx, setDeviceIdx] = useState(0);

  const stop = useCallback(() => {
    streamRef.current?.getTracks().forEach(t => t.stop());
    streamRef.current = null;
  }, []);

  const start = useCallback(async (deviceId?: string) => {
    stop();
    setReady(false);
    setError('');
    if (!navigator.mediaDevices?.getUserMedia) {
      setError('Camera is not available in this browser. Please upload a photo instead.');
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: false,
        video: deviceId
          ? { deviceId: { exact: deviceId }, width: { ideal: 1920 }, height: { ideal: 1080 } }
          : { facingMode: { ideal: 'environment' }, width: { ideal: 1920 }, height: { ideal: 1080 } },
      });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play().catch(() => undefined);
      }
      setReady(true);
      const all = await navigator.mediaDevices.enumerateDevices();
      setDevices(all.filter(d => d.kind === 'videoinput'));
    } catch (e: any) {
      const name = e?.name || '';
      setError(
        name === 'NotAllowedError' ? 'Camera permission was denied. Allow camera access in your browser settings, or upload a photo instead.'
        : name === 'NotFoundError' || name === 'OverconstrainedError' ? 'No camera was found on this device. Please upload a photo instead.'
        : name === 'NotReadableError' ? 'The camera is being used by another app. Close it and try again, or upload a photo.'
        : 'Could not start the camera. Please upload a photo instead.'
      );
    }
  }, [stop]);

  useEffect(() => {
    start();
    return stop;
  }, [start, stop]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [onClose]);

  useEffect(() => () => { if (shot) URL.revokeObjectURL(shot.url); }, [shot]);

  const capture = () => {
    const video = videoRef.current;
    if (!video || !video.videoWidth) return;
    const canvas = document.createElement('canvas');
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    canvas.getContext('2d')!.drawImage(video, 0, 0);
    canvas.toBlob(blob => {
      if (!blob) return;
      setShot({ url: URL.createObjectURL(blob), blob });
      stop(); // pause the camera while reviewing
    }, 'image/jpeg', 0.92);
  };

  const retake = () => {
    setShot(null);
    start(devices[deviceIdx]?.deviceId);
  };

  const usePhoto = () => {
    if (!shot) return;
    const stamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
    onCapture(new File([shot.blob], `photo-${stamp}.jpg`, { type: 'image/jpeg' }));
    onClose();
  };

  const switchCamera = () => {
    if (devices.length < 2) return;
    const next = (deviceIdx + 1) % devices.length;
    setDeviceIdx(next);
    start(devices[next].deviceId);
  };

  return (
    <div className="fixed inset-0 z-[130] bg-black/80 flex items-center justify-center p-3 sm:p-6" role="dialog" aria-modal="true" aria-label={`Take photo — ${title}`}>
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-2xl overflow-hidden flex flex-col max-h-full">
        <div className="px-5 py-3.5 border-b flex items-center justify-between">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-gray-500">Take photo</p>
            <h3 className="text-base font-bold text-gray-900">{title}</h3>
          </div>
          <button type="button" onClick={onClose} aria-label="Close camera" className="w-9 h-9 rounded-full hover:bg-gray-100 text-gray-500 text-xl leading-none">×</button>
        </div>

        <div className="relative bg-black aspect-[4/3] sm:aspect-video">
          {!shot && <video ref={videoRef} playsInline muted className="absolute inset-0 w-full h-full object-contain" />}
          {shot && <img src={shot.url} alt="Captured photo" className="absolute inset-0 w-full h-full object-contain" />}

          {/* Card-shaped guide (ID cards are ~1.59:1) */}
          {!shot && ready && (
            <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
              <div className="w-[78%] aspect-[1.59] rounded-2xl border-2 border-white/90 shadow-[0_0_0_9999px_rgba(0,0,0,0.35)]" />
              <p className="absolute bottom-3 left-0 right-0 text-center text-xs font-semibold text-white drop-shadow">
                Fit the document inside the frame · good light · no glare
              </p>
            </div>
          )}

          {!shot && !ready && !error && (
            <div className="absolute inset-0 flex items-center justify-center text-white text-sm gap-2">
              <span className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" aria-hidden="true" /> Starting camera…
            </div>
          )}

          {error && (
            <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 p-6 text-center">
              <p className="text-white text-sm max-w-sm">{error}</p>
              {onFallback && (
                <button type="button" onClick={() => { onClose(); onFallback(); }} className="bg-white text-gray-900 font-semibold text-sm px-4 py-2 rounded-lg">
                  Upload a photo instead
                </button>
              )}
            </div>
          )}
        </div>

        <div className="px-5 py-4 flex items-center justify-between gap-3">
          {!shot ? (
            <>
              <button
                type="button"
                onClick={switchCamera}
                disabled={devices.length < 2 || !ready}
                className="text-sm font-semibold text-gray-600 hover:text-primary disabled:opacity-0"
              >
                ⟲ Switch camera
              </button>
              <button
                type="button"
                onClick={capture}
                disabled={!ready}
                aria-label="Capture photo"
                className="w-16 h-16 rounded-full bg-primary ring-4 ring-primary/20 hover:scale-105 active:scale-95 transition-transform disabled:opacity-40 flex items-center justify-center"
              >
                <span className="w-12 h-12 rounded-full border-2 border-white" />
              </button>
              <span className="w-[108px]" aria-hidden="true" />
            </>
          ) : (
            <>
              <button type="button" onClick={retake} className="flex-1 py-3 rounded-xl border border-gray-300 font-semibold text-gray-700 hover:bg-gray-50">
                Retake
              </button>
              <button type="button" onClick={usePhoto} className="flex-1 py-3 rounded-xl bg-primary text-white font-semibold hover:bg-primary/90">
                Use photo
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
};

export default CameraCapture;
