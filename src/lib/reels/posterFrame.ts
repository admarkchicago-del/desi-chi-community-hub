/** Captures only a decoded, successfully sought frame. URLs are never persisted. */
export async function capturePosterFrame(video: HTMLVideoElement, sought: boolean): Promise<File> {
  if (!sought || video.seeking || video.readyState < 2 || !Number.isFinite(video.duration) || video.duration <= 0 || video.videoWidth <= 0 || video.videoHeight <= 0) throw new Error('This frame is unavailable. Choose Upload image instead.');
  const scale = Math.min(1, 1280 / Math.max(video.videoWidth, video.videoHeight));
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(video.videoWidth * scale));
  canvas.height = Math.max(1, Math.round(video.videoHeight * scale));
  const context = canvas.getContext('2d');
  if (!context) throw new Error('Frame capture is unavailable. Choose Upload image instead.');
  try {
    context.drawImage(video, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise<Blob | null>((resolve, reject) => { try { canvas.toBlob(resolve, 'image/jpeg', .88); } catch (error) { reject(error); } });
    if (!blob?.size) throw new Error('Encoding failed');
    return new File([blob], 'reel-frame.jpg', { type: 'image/jpeg' });
  } catch { throw new Error('This video cannot be captured. Choose Upload image instead.'); }
}
