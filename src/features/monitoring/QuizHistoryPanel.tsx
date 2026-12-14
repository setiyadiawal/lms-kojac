import { useEffect, useState } from 'react';
import { BookOpenCheck, History, ChevronDown, Users, BookOpen, ClipboardList } from 'lucide-react';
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
  if (error) return <p className="ma-wait mq-error" role="alert">{error} <button onClick={()=>{setError('');setRevision(n=>n+1);}}>Coba lagi</button></p>;
  if (!report) return <p className="ma-wait" role="status">Memuat riwayat kuis…</p>;
  if (!report.students.length) return <p className="ma-wait" role="status">Belum ada peserta aktif di kelas ini.</p>;
  if (!report.quizzes.length) return <p className="ma-wait" role="status">Belum ada kuis di kelas ini.</p>;
  return <QuizReport data={report}/>;
}

function QuizReport({data}:{data:QuizHistory}) {
  const [student,setStudent] = useState('');
  const [chapter,setChapter] = useState('');
  const labels = [...new Set(data.quizzes.map(q=>quizChapter(q.title)))].sort((a,b)=>a.localeCompare(b,'id',{numeric:true}));
  const {rows,chapters,participants,focus} = quizSummary(data,student,chapter);
  const answered = rows.filter(row=>row.count).length;
  const completed = student ? answered : participants;
  const total = student ? rows.length : data.students.length;
  return <section className="mq" aria-label="Monitoring kuis">
    <div className="mq-filters">
      <label><Users size={16}/>Peserta aktif<select value={student} onChange={e=>setStudent(e.target.value)}>
        <option value="">Seluruh kelas</option>
        {data.students.map((s,i)=><option value={s.id} key={s.id}>{s.name}
          {data.students.some(other=>other.name===s.name && other.id!==s.id) ? ' · Peserta '+(i+1) : ''}</option>)}
      </select><ChevronDown size={16}/></label>
      <label><BookOpen size={16}/>Bab kuis<select value={chapter} onChange={e=>setChapter(e.target.value)}>
        <option value="">Semua bab</option>
        {labels.map(label=><option key={label}>{label}</option>)}
      </select><ChevronDown size={16}/></label>
    </div>
    <section className="ma-overview mq-focus" aria-live="polite">
      <div className="ma-ring" aria-hidden="true" style={{background:'conic-gradient(var(--white) '+(100*completed/total)+'%,var(--maroon-dark) 0)'}}>
        <b>{completed}<span>/{total}</span></b>
      </div>
      <div className="mq-summary">
        <small>{chapter ? chapter.toUpperCase() : 'SEMUA BAB'} · {rows.length} KUIS</small>
        <h2>{completed} dari {total} {student ? 'kuis dikerjakan' : 'peserta sudah menjawab'}</h2>
        <p>Nilai hanya dihitung dari jawaban yang dikirim.</p>
      </div>
      <aside className="ma-aside">
        <small>{student ? 'FOKUS LATIHAN' : 'BAHAN ZOOM'}</small>
        {focus ? <>
          <strong>{student ? 'Latih kembali' : 'Bahas'} soal {focus.missed[0].number} · {focus.title}</strong>
          <p>{focus.missed[0].prompt}</p>
          <p>{!student && focus.missed[0].wrong+' dari '+focus.count+' respons salah · '}{date.format(focus.sent)} WIB</p>
        </> : <strong>{answered ? 'Semua jawaban yang masuk benar.' : 'Belum ada jawaban untuk pilihan ini.'}</strong>}
      </aside>
    </section>
    {chapters.length>0 && <>
      <h2><BookOpenCheck size={21}/>Nilai per bab</h2>
      <div className="mq-chapters">{chapters.map(c=><article key={c.label}>
        <div><b>{c.label}</b><small>{c.count} kiriman</small></div>
        <strong>{c.mean}<span>/100</span></strong>
        <div className="ma-track" aria-hidden="true"><span style={{width:c.mean+'%'}}/></div>
      </article>)}</div>
      <small>Rata-rata per kiriman. Tingkat kesulitan kuis bisa berbeda.</small>
    </>}
    <section className="ma-roster mq-history">
      <header>
        <h2><History size={20}/>Riwayat kuis <span>{rows.length}</span></h2>
        <small>Bab mengikuti awalan judul kuis.</small>
      </header>
      <div key={student+':'+chapter}>{rows.map(row=><details key={row.id}>
        <summary>
          <span className="mq-icon"><ClipboardList size={18}/></span>
          <span>{row.title}<small>{row.closed?'Ditutup':'Terbuka'} · {row.count ? date.format(row.sent)+' WIB' : 'Belum ada kiriman'}</small></span>
          <strong>{row.score===null?'Belum dinilai':(student?'':'Rerata ')+row.score+'/100'}</strong>
          <ChevronDown size={17}/>
        </summary>
        <div className="mq-review">
          {!student && <p>{row.count} dari {data.students.length} peserta aktif mengirim jawaban.</p>}
          {row.missed.length ? <ul>{row.missed.map(item=><li key={item.number}>
            <b>Soal {item.number}{!student && ' · '+item.wrong+' dari '+row.count+' salah'}</b><br/>{item.prompt}
          </li>)}</ul> : <p>{row.count?'Semua jawaban yang masuk benar.':'Belum tersedia bahan ulasan.'}</p>}
        </div>
      </details>)}</div>
    </section>
  </section>;
}
