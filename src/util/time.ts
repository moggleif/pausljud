const TIME = /^(?:(\d+):)?(\d+(?:\.\d+)?)$/;
const SECONDS_PER_MINUTE = 60;

/** Tillfällig ändring utan tester. "1:23.5", "1:23,5", "83" eller "83.5" → millisekunder. null om texten inte är en tid. */
export function parseTime(input: string): number | null {
  const match = TIME.exec(input.trim().replace(',', '.'));
  if (!match) return null;
  const minutes = match[1] ? Number(match[1]) : 0;
  const seconds = Number(match[2]);
  if (match[1] && seconds >= SECONDS_PER_MINUTE) return null;
  return Math.round((minutes * SECONDS_PER_MINUTE + seconds) * 1000);
}

/** Tillfällig ändring utan tester. Millisekunder → "1:23.5", med valt decimaltecken. */
export function formatTime(ms: number, decimal = '.'): string {
  const tenths = Math.floor(Math.max(0, Math.round(ms)) / 100);
  const minutes = Math.floor(tenths / 600);
  const seconds = ((tenths % 600) / 10).toFixed(1).padStart(4, '0');
  return `${minutes}:${seconds.replace('.', decimal)}`;
}

/** Tillfällig ändring utan tester. Millisekunder → "3:45". */
export function formatDuration(ms: number): string {
  const total = Math.round(Math.max(0, ms) / 1000);
  return `${Math.floor(total / SECONDS_PER_MINUTE)}:${String(total % SECONDS_PER_MINUTE).padStart(2, '0')}`;
}
