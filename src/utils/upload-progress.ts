const formatMegabytes = (bytes: number): string =>
  (bytes / (1024 * 1024)).toFixed(1);

export const formatUploadProgress = (
  loadedBytes: number,
  totalBytes: number,
  speedBytesPerSecond: number,
): string => {
  const safeTotal = Math.max(0, totalBytes);
  const safeLoaded = Math.min(Math.max(0, loadedBytes), safeTotal);
  const percent = safeTotal > 0 ? Math.floor((safeLoaded / safeTotal) * 100) : 0;

  const speed =
    speedBytesPerSecond > 0 && speedBytesPerSecond < 0.1 * 1024 * 1024
      ? "<0.1"
      : formatMegabytes(speedBytesPerSecond);
  return `${speed} MB/s · ${formatMegabytes(safeLoaded)} / ${formatMegabytes(safeTotal)} MB (${percent}%)`;
};
