import { planGroupIdOf } from "./billing";

type SeriesRow = {
  id: string;
  scheduled_at: string;
  notes: string | null;
  patient?: { id: string } | null;
};

/** Group a full patient history before applying month/status filters. */
export function groupSessionSeries<T extends SeriesRow>(rows: T[]): T[][] {
  const identified = new Map<string, T[]>();
  const legacy = new Map<string, T[]>();
  for (const row of rows) {
    const total = row.notes?.match(/Plano (\d+) sess/i)?.[1];
    if (!total) continue;
    const patient = row.patient?.id ?? "patient";
    const gid = planGroupIdOf(row.notes);
    const map = gid ? identified : legacy;
    const key = gid ? `${patient}:${gid}` : `${patient}:${total}:${/Pgto por sess/i.test(row.notes ?? "") ? "session" : "plan"}`;
    map.set(key, [...(map.get(key) ?? []), row]);
  }
  const groups = [...identified.values()];
  for (const list of legacy.values()) {
    let chunk: T[] = [];
    let previous = 0;
    let declared = 0;
    for (const row of [...list].sort((a, b) => a.scheduled_at.localeCompare(b.scheduled_at))) {
      const match = row.notes?.match(/\((\d+)\/(\d+)\)/);
      const index = Number(match?.[1] ?? previous + 1);
      if (chunk.length && (index <= previous || chunk.length >= declared)) {
        groups.push(chunk);
        chunk = [];
      }
      if (!chunk.length) declared = Number(match?.[2] ?? list.length);
      chunk.push(row);
      previous = index;
    }
    if (chunk.length) groups.push(chunk);
  }
  return groups.map((list) => [...list].sort((a, b) => a.scheduled_at.localeCompare(b.scheduled_at)));
}

export function sessionSeriesFor<T extends SeriesRow>(rows: T[], sessionId: string): T[] {
  return groupSessionSeries(rows).find((list) => list.some((row) => row.id === sessionId)) ?? [];
}

/** Index clinical series independently of their financial payment modality. */
export function indexSessionSeries<T extends SeriesRow>(history: T[], current: T[] = []): Map<string, T[]> {
  const fresh = new Map(history.map((row) => [row.id, row]));
  current.forEach((row) => fresh.set(row.id, row));
  const index = new Map<string, T[]>();
  groupSessionSeries([...fresh.values()]).forEach((series) => {
    series.forEach((row) => index.set(row.id, series));
  });
  return index;
}