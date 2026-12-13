export type Word = {
  id: string; chapter: number; order: number; published: boolean;
  prompt: string; reading: string; meaning: string;
};
type Student = { id: string; status: string };
type Review = {
  last_rating?: number | null; last_reviewed_at?: string | null;
  repetitions?: number; correct_count?: number; wrong_count?: number;
};
export type Reviews = Record<string, Record<string, Review>>;
export const labels = { check: 'Cek', positive: 'Positif', none: 'Belum', unknown: 'Tanpa rating' };

function response(r?: Review): keyof typeof labels {
  if (!r || !(r.last_reviewed_at || (r.repetitions ?? 0) > 0 ||
    (r.correct_count ?? 0) > 0 || (r.wrong_count ?? 0) > 0)) return 'none';
  switch (r.last_rating) {
    case 0: case 1: return 'check';
    case 2: case 3: return 'positive';
    default: return 'unknown';
  }
}

export function summarize(students: Student[], words: Word[], reviews: Reviews, chapter: number) {
  const active = students.filter(s => s.status === 'active');
  const rows = words.filter(w => w.published && w.chapter === chapter).map(word => {
    const cells = active.map(s => response(reviews[s.id]?.[word.id]));
    const checks = cells.filter(x => x === 'check').length;
    return { ...word, cells, checks, seen: cells.filter(x => x !== 'none').length };
  }).sort((a,b) => b.checks - a.checks || a.order - b.order);
  const people = active.map(({ id }, i) => {
    const times = rows.map(w => Date.parse(reviews[id]?.[w.id]?.last_reviewed_at ?? '')).filter(Number.isFinite);
    return {
      id, seen: rows.filter(r => r.cells[i] !== 'none').length,
      checks: rows.filter(r => r.cells[i] === 'check').length,
      latest: times.length ? Math.max(...times) : null,
    };
  });
  return { rows, people, priority: rows.filter(r => r.checks >= 2).slice(0,3) };
}
