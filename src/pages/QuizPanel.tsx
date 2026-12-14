import { BookOpenCheck, ChevronDown, ChevronLeft, ChevronRight, CircleCheck, Plus, RefreshCw } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { supabase } from '../lib/supabase';
import './QuizPanel.css';

const letters = ['A','B','C','D'];

type Question = { prompt: string; options: string[] };
type Quiz = {
  id: string; title: string; questions: Question[]; closed: boolean;
  analysis?: {keyIndex: number; counts: number[]}[];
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

  async function save(op: 'publish' | 'submit' | 'close', payload: { id?: string; title?: string; questions?: Question[]; answers?: number[] }) {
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
      if (op === 'submit') {
        setList(current => current.map(q => q.id === payload.id ? {...q, score: data} : q));
      }
      setMessage(op === 'publish' ? 'Kuis diterbitkan.' : op === 'close' ? 'Kuis ditutup.' : '');
      refresh();
    } catch {
      setBusy(false);
      setMessage('Penyimpanan belum terkonfirmasi. Muat ulang daftar sebelum mencoba lagi.');
    }
  }

  return <section className="panel quiz-panel" aria-label="Kuis otomatis">
    <div className="quiz-line"><h2><BookOpenCheck aria-hidden="true" />Kuis otomatis</h2>
      <button type="button" className="assignment-secondary-button" disabled={busy}
        onClick={() => { setMessage(''); refresh(); }}><RefreshCw size={15}/>Muat ulang</button>
    </div>
    <small>Nilai kuis terpisah dari rekap tugas di bawah.</small>
    {classId && <details className="quiz-editor" key={draft}>
      <summary><Plus size={18}/>Buat kuis pilihan ganda</summary>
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
          <label>Pertanyaan<input required aria-label="Pertanyaan" name={'q'+i} maxLength={300} placeholder="Tulis pertanyaan" /></label>
          <div className="quiz-grid">{letters.map((letter,j) => <label key={j}>Pilihan {letter}{j === 3 && ' (opsional)'}<input required={j < 3} aria-label={'Pilihan '+letter}
            placeholder={'Pilihan '+letter+(j === 3 ? ' (opsional)' : '')} maxLength={120} name={i+'-'+j} /></label>)}</div>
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
    {list.map(q => <details className="quiz-card" key={q.id}>
      <summary>
        <span className="quiz-info">
          {q.className && <small>{q.className}</small>}
          <strong>{q.title}</strong>
          <small>{q.questions.length} soal · {classId ? (q.results?.length ?? 0)+' respons' : '1 kesempatan'}</small>
        </span>
        <span className="quiz-action">
          {q.score != null ? 'Nilai '+q.score+'/100' : q.closed ? 'Ditutup' : 'Terbuka'}
          <ChevronDown size={18} aria-hidden="true"/>
        </span>
      </summary>
      {classId ? <div className="quiz-results">
        <QuestionAnalysis quiz={q}/>
        <strong>Hasil siswa</strong>
        {q.results?.map((r,i) => <div className="quiz-line" key={i}>{r.name}<strong>{r.score}/100</strong></div>)}
        {!q.results?.length && <small>Belum ada jawaban masuk.</small>}
        {!q.closed && <button type="button" disabled={busy} className="assignment-secondary-button"
          onClick={() => { if (window.confirm('Tutup kuis ini untuk semua siswa?')) void save('close',{id:q.id}); }}>Tutup kuis</button>}
      </div> : q.score != null ? <div className="quiz-score" role="status">
        <CircleCheck size={32}/><div>Jawaban terkirim<strong>Nilai kamu {q.score}/100</strong></div>
      </div> : q.closed ? <p>Waktu menjawab sudah berakhir.</p> :
      <QuizAttempt quiz={q} busy={busy} onSend={answers => void save('submit',{id:q.id, answers})}/>}
    </details>)}
    <div role="status">{busy ? 'Memproses kuis…' : message}</div>
  </section>;
}

function QuestionAnalysis({quiz}: {quiz: Quiz}) {
  const total = quiz.results?.length ?? 0;
  const stats = quiz.analysis;
  if (!total) return <div className="quiz-insight">
    <strong>Analisis per soal</strong>
    <small>Setelah ada jawaban masuk, pilih Muat ulang untuk melihat soal yang perlu dibahas.</small>
  </div>;
  if (!stats || stats.length !== quiz.questions.length || stats.some(({counts,keyIndex},i) =>
    counts.length !== quiz.questions[i].options.length || counts[keyIndex] == null ||
    counts.reduce((sum,n) => sum+n,0) !== total
  )) return <small>Analisis belum tersedia. Muat ulang untuk mencoba lagi.</small>;

  const rows = stats.map(({counts,keyIndex},i) => ({
    i, counts, keyIndex, wrong: total - counts[keyIndex], question: quiz.questions[i]
  })).sort((a,b) => b.wrong - a.wrong || a.i - b.i);
  const highest = rows[0].wrong;
  const focus = rows.filter(row => row.wrong === highest).map(row => row.i+1);
  return <section className="quiz-analysis" aria-label="Analisis per soal">
    <div className="quiz-insight">
      <span className="eyebrow">BAHAN ZOOM</span>
      <strong>{highest ? 'Bahas soal ' + focus.join(', ') : 'Semua jawaban yang masuk benar'}</strong>
      {highest > 0 && <span>{highest} dari {total} respons salah {focus.length > 1 ? 'pada tiap soal tersebut' : 'pada soal ini'}.</span>}
      <small>Hanya menghitung {total} respons terkirim. Siswa yang belum menjawab tidak dihitung.</small>
    </div>
    <strong>Analisis per soal</strong>
    <small>Diurutkan dari jumlah salah terbanyak. Buka soal untuk melihat pilihan siswa.</small>
    {rows.map(({i,counts,keyIndex,wrong,question}) =>
      <details key={i} className="quiz-breakdown">
        <summary>
          <span className="quiz-line"><strong>Soal {i+1}</strong>
            <span className="quiz-action">{total-wrong} benar · {wrong} salah <ChevronDown size={16} aria-hidden="true"/></span>
          </span>
          <span>{question.prompt}</span>
        </summary>
        <ul>
          {question.options.map((option,j) => <li key={j} className={keyIndex === j ? 'quiz-key' : undefined}>
            <span><b>{letters[j]}.</b> {option} {keyIndex === j && <b> · Kunci</b>}</span>
            <strong>{counts[j]} dari {total}</strong>
            <progress aria-label={'Pemilih opsi '+letters[j]} max={total} value={counts[j]}/>
          </li>)}
        </ul>
      </details>
    )}
  </section>;
}

function QuizAttempt({quiz, busy, onSend}: {quiz: Quiz; busy: boolean; onSend: (answers: number[]) => void}) {
  const [index, setIndex] = useState(0);
  const [answers, setAnswers] = useState<number[]>(() => quiz.questions.map(() => -1));
  const [notice, setNotice] = useState('');
  const question = quiz.questions[index];
  const total = answers.length;
  const done = answers.filter(a => a >= 0).length;
  const heading = useRef<HTMLLegendElement>(null);
  function go(i: number) {
    setIndex(i);
    setNotice('');
    requestAnimationFrame(() => heading.current?.focus());
  }
  function advance() {
    if (index < total-1) return go(index+1);
    const missing = answers.indexOf(-1);
    if (missing >= 0) {
      go(missing);
      setNotice('Lengkapi jawaban ini sebelum mengirim.');
    } else if (window.confirm('Kirim semua jawaban sekarang? Setelah dikirim, jawaban tidak dapat diubah.')) {
      onSend(answers);
    }
  }
  return <div className="quiz-attempt">
    <div className="quiz-line">
      <strong aria-live="polite">{done} dari {total} terjawab</strong>
      <div className="quiz-steps" aria-label="Navigasi soal">
        {answers.map((a,i) => <button type="button" key={i} onClick={() => go(i)}
          aria-label={'Soal '+(i+1)+(a < 0 ? ', belum dijawab' : ', terjawab')}
          aria-current={index === i ? 'step' : undefined} disabled={busy}>
          {a >= 0 && <CircleCheck size={13}/>}{i+1}
        </button>)}
      </div>
    </div>
    <progress value={done} max={total} aria-label="Progres kuis"/>
    <fieldset key={index} disabled={busy}>
      <legend ref={heading} tabIndex={-1}><span className="eyebrow">SOAL {index+1} / {total}</span>{question.prompt}</legend>
      <div className="quiz-grid">
        {question.options.map((option,j) => <label className="quiz-choice" key={j}>
          <input type="radio" name={'quiz-'+quiz.id} checked={answers[index] === j} onChange={() => {
            setAnswers(old => old.map((a,i) => i === index ? j : a));
            setNotice('');
          }}/>
          <b>{letters[j]}.</b><span>{option}</span>
        </label>)}
      </div>
    </fieldset>
    <div role="status">{notice}</div>
    <div className="quiz-line">
      <button type="button" className="assignment-secondary-button" disabled={busy || index === 0} onClick={() => go(index-1)}>
        <ChevronLeft size={16}/>Sebelumnya
      </button>
      <button type="button" className="assignment-primary-button" disabled={busy} onClick={advance}>
        {index === total-1 ? (done < total ? 'Lengkapi jawaban' : 'Kirim jawaban') : 'Selanjutnya'}<ChevronRight size={16}/>
      </button>
    </div>
  </div>;
}
