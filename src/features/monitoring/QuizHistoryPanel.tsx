import { useEffect, useState } from 'react';
import { BookOpenCheck, History } from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { quizChapter, quizSummary, type QuizHistory } from './quizHistory';
import './quizHistory.css';

const date = new Intl.DateTimeFormat('id-ID',{
  day:'numeric',month:'short',year:'numeric',hour:'2-digit',minute:'2-digit',timeZone:'Asia/Jakarta'
});

export function QuizHistoryPanel({group}:{group:string}) {
  const [report,setReport] = useState<QuizHistory>();
  const [error,setError] = useState('');
  const [revision,setRevision] = useState(0);
  useEffect(()=>{
    const controller = new AbortController();
    const {signal} = controller;
    async function load() {
      const {data,error} = await supabase.rpc('get_my_class_quiz_history',{p_class_id:group}).abortSignal(signal);
      if (signal.aborted) return;
      if (error?.code === '42501') return setError('Akses kelas tidak tersedia. Periksa penugasan mengajar.');
      if (error || data?.class_id!==group || !Array.isArray(data.students) || !Array.isArray(data.quizzes))
        throw new Error('history');
      setReport(data);
    }
    load().catch(()=>{if (!signal.aborted) setError('Riwayat kuis belum bisa dimuat.');});
    return ()=>controller.abort();
  },[group,revision]);
  if (error) return <p role="alert">{error} <button onClick={()=>{setError('');setRevision(n=>n+1);}}>Coba lagi</button></p>;
  if (!report) return <p role="status">Memuat riwayat kuis…</p>;
  if (!report.students.length) return <p role="status">Belum ada peserta aktif di kelas ini.</p>;
  if (!report.quizzes.length) return <p role="status">Belum ada kuis di kelas ini.</p>;
  return <QuizReport data={report}/>;
}

function QuizReport({data}:{data:QuizHistory}) {
  const [student,setStudent] = useState('');
  const [chapter,setChapter] = useState('');
  const labels = [...new Set(data.quizzes.map(q=>quizChapter(q.title)))].sort((a,b)=>a.localeCompare(b,'id',{numeric:true}));
  const {rows,chapters,participants,focus} = quizSummary(data,student,chapter);
  const answered = rows.filter(row=>row.count).length;
  return <section className="mq" aria-label="Monitoring kuis">
    <div className="mq-filters">
      <label>Peserta aktif<select value={student} onChange={e=>setStudent(e.target.value)}>
        <option value="">Seluruh kelas</option>
        {data.students.map((s,i)=><option value={s.id} key={s.id}>{s.name}
          {data.students.some(other=>other.name===s.name && other.id!==s.id) ? ' · Peserta '+(i+1) : ''}</option>)}
      </select></label>
      <label>Bab kuis<select value={chapter} onChange={e=>setChapter(e.target.value)}>
        <option value="">Semua bab</option>
        {labels.map(label=><option key={label}>{label}</option>)}
      </select></label>
    </div>
    <section className="panel mq-focus" aria-live="polite">
      <p className="eyebrow">{student ? 'FOKUS LATIHAN' : 'BAHAN ZOOM'}</p>
      {focus ? <>
        <strong>{student ? 'Latih kembali' : 'Bahas'} soal {focus.missed[0].number} · {focus.title}</strong>
        <div>{focus.missed[0].prompt}</div>
        <small>{!student && focus.missed[0].wrong+' dari '+focus.count+' respons salah. '}
          Diambil dari kuis terakhir yang masih memiliki jawaban salah dalam pilihan ini.</small>
      </> : <strong>{answered ? 'Semua jawaban yang masuk benar.' : 'Belum ada jawaban untuk pilihan ini.'}</strong>}
      <p>{student ? answered+' dari '+rows.length+' kuis dikerjakan' : participants+' dari '+data.students.length+' peserta aktif sudah mengirim jawaban'} · Kuis tanpa jawaban tidak dihitung sebagai nilai nol.</p>
    </section>
    {chapters.length>0 && <>
      <h2><BookOpenCheck/>Nilai per bab</h2>
      <p>Rata-rata per kiriman, diurutkan menurut nomor bab. Tingkat kesulitan kuis bisa berbeda.</p>
      <div className="mq-chapters">{chapters.map(c=><div className="panel" key={c.label}>
        {c.label}<strong>{c.mean}/100</strong><small>{c.count} kiriman</small>
      </div>)}</div>
    </>}
    <h2><History/>Riwayat kuis</h2>
    <p>Bab mengikuti awalan judul kuis. Waktu menunjukkan kiriman terakhir dalam WIB.</p>
    <div key={student+':'+chapter}>{rows.map(row=><details key={row.id} className="panel">
      <summary><span>{row.title}<small>{row.closed?'Ditutup':'Terbuka'} · {row.count ? date.format(row.sent)+' WIB' : 'Belum ada kiriman'}</small></span>
        <strong>{row.score===null?'—':(student?'':'Rerata ')+row.score+'/100'}</strong>
      </summary>
      {!student && <p>{row.count} dari {data.students.length} peserta aktif mengirim jawaban.</p>}
      {row.missed.length ? <ul>{row.missed.map(item=><li key={item.number}>
        <b>Soal {item.number}{!student && ' · '+item.wrong+' dari '+row.count+' salah'}</b><br/>{item.prompt}
      </li>)}</ul> : <p>{row.count?'Semua jawaban yang masuk benar.':'Belum tersedia bahan ulasan.'}</p>}
    </details>)}</div>
  </section>;
}
