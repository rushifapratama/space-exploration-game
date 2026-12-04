// STARLIGHT DRIFT — the discovery log: the running record of what the
// survey found, shown in the side panel and read by the screenshots.
//
// Every entry carries the sol it happened on, a kind (scan, survey, fuel,
// system) and a line of text. The panel keeps the newest entries on top.

/** A fresh, empty log. */
export function createLog() {
  return { entries: [] };
}

/** Add one entry; the newest is first, and the log keeps at most 40. */
export function addLogEntry(log, sol, kind, text) {
  log.entries.unshift({ sol, kind, text });
  if (log.entries.length > 40) log.entries.length = 40;
}

/** Format a sol number the way the log shows it: "Sol 3.2". */
export function formatSol(sol) {
  return `Sol ${sol.toFixed(1)}`;
}
