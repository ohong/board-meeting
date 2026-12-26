import type { RuntimeTranscriptEntry } from './board-runtime';

export function minutesFile(transcript: readonly RuntimeTranscriptEntry[]) {
  const minutes = transcript
    .map(({ speaker, text }) => `${speaker}: ${text}`)
    .join('\n\n');
  return new File([minutes], 'board-meeting-minutes.txt', {
    type: 'text/plain;charset=utf-8',
  });
}

export function downloadFile(file: File) {
  const url = URL.createObjectURL(file);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = file.name;
  anchor.style.display = 'none';
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 0);
}
