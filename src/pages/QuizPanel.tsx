import { useEffect, useState } from 'react';
import { supabase } from '../lib/supabase';
import './QuizPanel.css';

const letters = ['A','B','C','D'];

type Question = { prompt: string; options: string[] };
type Quiz = {
  id: string; title: string; questions: Question[]; closed: boolean;
  className?: string; score?: number | null; results?: {name: string; score: number}[];
};

export function QuizPanel({ classId }: { classId?: string }) {
  const [list, setList] = useState<Quiz[]>([]);
  const [revision, setRevision] = useState(0);
  const [busy, setBusy] = useState(true);
  const [message, setMessage] = useState('');
  const [count, setCount] = useState(1);
  const [draft, setDraft] = useState(0);
  const refresh = () => setRevision(v => v + 1);

  useEffect(() => {
    let active = true;
    async function load() {
      setBusy(true);
      try {
        const { data, error } = await supabase.rpc('kojac_quiz', { op: 'list', cid: classId ?? null, payload: {} });
        if (error || !Array.isArray(data)) throw error;
        if (active) setList(data);
      } catch {
        if (active) setMessage('Kuis belum bisa dimuat. Silakan muat ulang.');
      } finally {
        if (active) setBusy(false);
      }
    }
    void load();
    return () => { active = false; };
  }, [classId, revision]);

  async function save(op: 'publish' | 'submit' | 'close', payload: object) {
    if (busy) return;
    setBusy(true);
    setMessage('');
    try {
      const { data, error } = await supabase.rpc('kojac_quiz', { op, cid: classId ?? null, payload });
      if (error) throw error;
      if (op === 'publish') {
        setDraft(v => v + 1);
        setCount(1);
      }
      setMessage(op === 'publish' ? 'Kuis diterbitkan.' : op === 'close' ? 'Kuis ditutup.' : 'Nilai kamu ' + data + '/100');
      refresh();
    } catch {
      setBusy(false);
      setMessage('Penyimpanan belum terkonfirmasi. Muat ulang daftar sebelum mencoba lagi.');
    }
  }

  return <section className="panel quiz-panel" aria-label="Kuis otomatis">
    <div className="quiz-line"><strong>Kuis otomatis</strong>
      <button type="button" className="assignment-secondary-button" disabled={busy}
        onClick={() => { setMessage(''); refresh(); }}>Muat ulang</button>
    </div>
    <small>Nilai kuis terpisah dari rekap tugas. Setiap siswa bisa menjawab satu kali.</small>
    {classId && <details key={draft}>
      <summary>+ Buat kuis pilihan ganda</summary>
      <form onSubmit={event => {
        event.preventDefault();
        const form = new FormData(event.currentTarget);
        const read = (key: string) => String(form.get(key) ?? '').trim();
        const questions = Array.from({length: count}, (_, i) => ({
          prompt: read('q'+i), options: letters.map((_,j) => read(i+'-'+j)).filter((value,j) => j < 3 || value !== '')
        }));
        if (!read('title') || questions.some((q,i) => Number(read('key'+i)) >= q.options.length || !q.prompt || q.options.includes('') || new Set(q.options).size !== q.options.length)) {
          setMessage('Isi judul, pertanyaan, dan pilihan A–C. Pastikan semua pilihan berbeda dan isi D jika dipilih sebagai kunci.');
          return;
        }
        if (window.confirm('Terbitkan kuis ke kelas ini sekarang? Soal dan kunci tidak bisa diubah setelah terbit.'))
          void save('publish', { title: read('title'), questions, answers: questions.map((_,i) => Number(read('key'+i))) });
      }}>
        <label>Judul kuis<input required name="title" maxLength={120} placeholder="Kosakata Bab 24" /></label>
        {Array.from({length: count}, (_,i) => <fieldset key={i}>
          <legend>Soal {i+1}</legend>
          <input required aria-label="Pertanyaan" name={'q'+i} maxLength={300} placeholder="Tulis pertanyaan" />
          {letters.map((letter,j) => <input key={j} required={j < 3} aria-label={'Pilihan '+letter}
            placeholder={'Pilihan '+letter+(j === 3 ? ' (opsional)' : '')} maxLength={120} name={i+'-'+j} />)}
          <label>Kunci jawaban<select name={'key'+i} required defaultValue="">
            <option value="" disabled>Pilih kunci</option>
            {letters.map((letter,j) => <option key={j} value={j}>{letter}</option>)}
          </select></label>
        </fieldset>)}
        <div className="quiz-line">
          {count < 10 && <button disabled={busy} type="button" className="assignment-secondary-button" onClick={() => setCount(count+1)}>Tambah soal</button>}
          {count > 1 && <button disabled={busy} type="button" className="assignment-secondary-button" onClick={() => setCount(count-1)}>Hapus soal terakhir</button>}
          <button disabled={busy} className="assignment-primary-button">Terbitkan kuis</button>
        </div>
      </form>
    </details>}
    {!busy && !message && !list.length && <small>Belum ada kuis.</small>}
    {list.map(q => <details key={q.id}>
      <summary>{q.className && q.className+' / '}{q.title} · {q.questions.length} soal · {q.score != null ? 'Nilai '+q.score+'/100' : q.closed ? 'Ditutup' : 'Terbuka'}
        {classId && ' · '+(q.results?.length ?? 0)+' respons'}</summary>
      {classId ? <>
        {q.results?.map((r,i) => <div className="quiz-line" key={i}>{r.name}<strong>{r.score}/100</strong></div>)}
        {!q.results?.length && <small>Belum ada jawaban masuk.</small>}
        {!q.closed && <button type="button" disabled={busy} className="assignment-secondary-button"
          onClick={() => { if (window.confirm('Tutup kuis ini untuk semua siswa?')) void save('close',{id:q.id}); }}>Tutup kuis</button>}
      </> : q.score != null ? <p>Nilai kamu {q.score}/100</p> : q.closed ? <p>Waktu menjawab sudah berakhir.</p> :
      <form onSubmit={event => {
        event.preventDefault();
        const form = new FormData(event.currentTarget);
        if (window.confirm('Kirim jawaban sekarang? Jawaban hanya bisa dikirim satu kali.'))
          void save('submit',{id:q.id, answers:q.questions.map((_,i) => Number(form.get('q'+i)))});
      }}>
        {q.questions.map((item,i) => <fieldset key={i}>
          <legend>{i+1}. {item.prompt}</legend>
          {item.options.map((opt,j) => <label key={j}><input type="radio" name={'q'+i} required value={j} /> {letters[j]}. {opt}</label>)}
        </fieldset>)}
        <button disabled={busy} className="assignment-primary-button">Kirim jawaban kuis</button>
      </form>}
    </details>)}
    <div role="status">{busy ? 'Memproses kuis…' : message}</div>
  </section>;
}
