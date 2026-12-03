// Put a BPM into a chart's header, changing nothing else (pure). Used by scripts/tempo.ts; the
// database (tempo_set) checks again that only the {bpm:} tag changed.
import { parseChart, serializeChart } from "../chart";

/** The chart text with `{bpm: N}` set (replaced, or added after {key:} on its header line), or
 *  null when the text isn't in canonical form (a script must not rewrite anything else). */
export function setBpm(text: string, bpm: number): string | null {
  if (!Number.isInteger(bpm) || bpm < 20 || bpm > 400 || String(bpm).length > 3) return null;
  let doc;
  try {
    doc = parseChart(text).doc;
  } catch {
    return null;
  }
  if (serializeChart(doc) !== text) return null;
  const value = String(bpm);
  const header = [];
  for (const line of doc.lines) {
    if (line.kind === "section") break;
    if (line.kind === "tags") header.push(line);
  }
  const had = header.flatMap((l) => l.tags).find((t) => t.name === "bpm");
  if (had) had.value = value;
  else {
    const home = header.find((l) => l.tags.some((t) => t.name === "key")) ?? header.find((l) => l.tags.some((t) => t.name === "time")) ?? header.at(-1);
    if (!home) return null;
    const at = home.tags.findIndex((t) => t.name === "key");
    home.tags.splice(at >= 0 ? at + 1 : home.tags.length, 0, { name: "bpm", value });
  }
  const out = serializeChart(doc);
  try {
    if (parseChart(out).doc && serializeChart(parseChart(out).doc) !== out) return null;
  } catch {
    return null;
  }
  return out;
}
