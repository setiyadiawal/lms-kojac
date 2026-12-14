import { useLocation } from 'react-router-dom';
import { useEffect, useRef, useState } from 'react';
import { BarChart3, BookOpenCheck, BookOpen, Users, RefreshCw, ChevronDown, ArrowLeft, Clock3, ListFilter, ChevronLeft, ChevronRight, Search } from 'lucide-react';
import { labels } from './model';
import { supabase } from '../../lib/supabase';
import { summarize, type Reviews, type Word } from './model';
import './monitoring.css';
import { QuizHistoryPanel } from './QuizHistoryPanel';

const date = new Intl.DateTimeFormat('id-ID', {
  day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Jakarta',
});
const pageSize = 8;
const empty = { query: '', student: '', status: '', page: 0 };

type ClassOption = {class_id:string; class_name:string; class_status:string; student_count_active:number};
type Snapshot = {
  class_id: string; chapter: number; generated_at: string;
  students: {id:string; name:string}[];
  words: Omit<Word, 'chapter' | 'published'>[];
  reviews: Reviews;
};

export function Monitoring() {
  const [classes, setClasses] = useState<ClassOption[]>([]);
  const [chapters, setChapters] = useState<number[]>([]);
  const requestedClass = useLocation().state?.classId;
  const [group, setGroup] = useState<string>(typeof requestedClass === 'string' ? requestedClass : '');
  const [chapter, setChapter] = useState(24);
  const [quizMode, setQuizMode] = useState(false);
  const [load, setLoad] = useState<'loading'|'ready'|'error'>('loading');
  const [revision, setRevision] = useState(0);
  const retry = () => { setLoad('loading'); setRevision(n => n+1); };

  useEffect(() => {
    const controller = new AbortController();
    const signal = controller.signal;
    async function loadOptions() {
      const [groups, catalog] = await Promise.all([
        supabase.rpc('get_my_teaching_classes').abortSignal(signal),
        supabase.rpc('get_vocabulary_chapter_summaries').abortSignal(signal),
      ]);
      if (signal.aborted) return;
      if (groups.error) throw new Error('options');
      const active = ((groups.data ?? []) as ClassOption[]).filter(c => c.class_status === 'active');
      const numbers = ((catalog.data ?? []) as {chapter_number:number}[])
        .map(row => Number(row.chapter_number)).filter(n => Number.isInteger(n) && n > 0).sort((a,b)=>a-b);
      setClasses(active);
      setChapters(numbers);
      setGroup(id => active.some(c=>c.class_id===id) ? id :
        (active.find(c=>c.student_count_active>0) ?? active[0])?.class_id ?? '');
      setChapter(n => numbers.includes(n) ? n : numbers[0] ?? 24);
      setLoad('ready');
    }
    loadOptions().catch(()=>{ if (!signal.aborted) setLoad('error'); });
    return () => controller.abort();
  }, [revision]);

  if (load === 'loading') return <div className="ma-wait" role="status">Memuat kelas dan materi...</div>;
  if (load === 'error') return <p role="alert">Gagal memuat kelas atau materi. <button onClick={retry}>Coba lagi</button></p>;
  if (!classes.length) return <p role="status">Belum ada kelas aktif dalam penugasan Anda. <button onClick={retry}>Muat ulang</button></p>;
  return <div className="page ma">
    <header className="ma-top">
      <div>
        <p className="eyebrow">PENGAJAR KOJAC</p>
        <h1><BarChart3 size={28}/> Monitoring Akademik</h1>
      </div>
      <div className="ma-tools">
        <label><Users size={16}/>Kelas<select value={group} onChange={e => setGroup(e.target.value)}>
          {classes.map(c=><option key={c.class_id} value={c.class_id}>{c.class_name}</option>)}
        </select><ChevronDown size={15}/></label>
        {!quizMode && chapters.length>0 && <label><BookOpen size={16}/>Materi<select value={chapter} onChange={e => setChapter(Number(e.target.value))}>
          {chapters.map(n=><option key={n} value={n}>Bab {n}</option>)}
        </select><ChevronDown size={15}/></label>}
        <button type="button" className="ma-refresh" onClick={retry} title="Muat ulang" aria-label="Muat ulang"><RefreshCw size={17}/></button>
      </div>
    </header>
    <div className="mq-switch" role="group" aria-label="Jenis monitoring">
      <button aria-pressed={!quizMode} onClick={()=>setQuizMode(false)}><BookOpen size={16}/>Kosakata</button>
      <button aria-pressed={quizMode} onClick={()=>setQuizMode(true)}><BookOpenCheck size={16}/>Kuis kelas</button>
    </div>
    {quizMode ? <QuizHistoryPanel key={group} group={group}/> : chapters.length ?
      <LiveReport key={group + ':' + chapter} group={group} chapter={chapter} retry={retry}/> :
      <p role="status">Daftar bab kosakata tidak tersedia. <button onClick={retry}>Muat ulang</button></p>}
  </div>;
}

function LiveReport({group, chapter, retry}: {group:string; chapter:number; retry:()=>void}) {
  const [snapshot, setSnapshot] = useState<Snapshot | null>(null);
  const [failure, setFailure] = useState('');
  useEffect(() => {
    const controller = new AbortController();
    const signal = controller.signal;
    async function loadReport() {
      const {data,error} = await supabase.rpc('get_my_class_vocabulary_monitoring', {
        p_class_id: group, p_chapter_number: chapter,
      }).abortSignal(signal);
      if (signal.aborted) return;
      if (error?.code === '42501') {
        setFailure('Akses kelas tidak tersedia. Periksa penugasan mengajar Anda.');
        return;
      }
      if (error || data?.class_id !== group || data?.chapter !== chapter ||
          !Array.isArray(data.students) || !Array.isArray(data.words) || !data.reviews ||
          !Number.isFinite(Date.parse(data.generated_at))) throw new Error('snapshot');
      setSnapshot(data);
    }
    loadReport().catch(()=>{ if (!signal.aborted) setFailure('Gagal memuat respons. Periksa koneksi Anda.'); });
    return () => controller.abort();
  }, [group,chapter]);
  if (failure) return <p role="alert">{failure} <button onClick={retry}>Coba lagi</button></p>;
  if (!snapshot) return <div className="ma-wait" role="status">Memuat hasil latihan Bab {chapter}...</div>;
  return <Report snapshot={snapshot}/>;
}

function Report({snapshot}: {snapshot:Snapshot}) {
  const { chapter } = snapshot;
  const names = new Map(snapshot.students.map(s=>[s.id,s.name]));
  const [filters, set] = useState(empty);
  const { query, student, status, page } = filters;
  const heading = useRef<HTMLDivElement>(null);
  const [detail, setDetail] = useState(false);
  function view(next: boolean) {
    setDetail(next);
    heading.current?.focus({ preventScroll: true });
    heading.current?.scrollIntoView({ block: 'start' });
  }
  function filter(change: Partial<typeof empty>, jump = false) {
    set(previous => ({ ...previous, page: 0, ...change }));
    if (jump) {
      view(true);
    }
  }
  const { rows, people, priority } = summarize(
    snapshot.students.map(s=>({...s,status:'active'})),
    snapshot.words.map(w=>({...w,chapter,published:true})), snapshot.reviews, chapter,
  );
  const selected = people.findIndex(s => s.id === student);
  const visible = rows.filter(r => {
    const cells = selected < 0 ? r.cells : [r.cells[selected]];
    return (!status || cells.some(c => c === status)) &&
      [r.prompt,r.reading,r.meaning].some(v => v.toLowerCase().includes(query.toLowerCase().trim()));
  });
  const start = page * pageSize;
  const columns = people.map((p,i) => ({ ...p, i })).filter(p => !student || p.id === student);
  if (!people.length || !rows.length) return <p className="ma-wait">{!people.length ? 'Kelas ini belum memiliki siswa aktif.' : 'Belum ada materi terbit di bab ini.'}</p>;
  const started = people.filter(p => p.seen > 0).length;
  const pending = people.length - started;
  const flagged = people.filter(p => p.checks > 0).length;
  return <>
    <div className="ma-nav" ref={heading} tabIndex={-1}>
      <div className="ma-tabs" role="group" aria-label="Tampilan monitoring">
        <button aria-pressed={!detail} onClick={()=>view(false)}><Users size={16}/>Ringkasan</button>
        <button aria-pressed={detail} onClick={()=>{set(empty);view(true)}}><BookOpen size={16}/>Kosakata</button>
      </div>
      <small><Clock3 size={13}/> {date.format(new Date(snapshot.generated_at))} WIB</small>
    </div>
    {!detail ? <>
      <section className="ma-overview">
        <div className="ma-ring" style={{background:'conic-gradient(var(--white) '+(100*started/people.length)+'%,var(--maroon-dark) 0)'}}>
          <b>{started}<span>/{people.length}</span></b>
        </div>
        <div>
          <small>BAB {chapter} &nbsp; / &nbsp; {rows.length} KOSAKATA</small>
          <h2>{started === 0 ? 'Belum ada ulasan' : pending ? started+' siswa sudah berlatih' : 'Semua siswa sudah berlatih'}</h2>
          <p>{pending ? pending+' siswa belum memiliki ulasan tersimpan.' : 'Setiap siswa sudah mengulas setidaknya satu kata.'}</p>
        </div>
        <div className="ma-aside">
          <strong>{priority.length ? 'Bahas bersama' : 'Saran sebelum Zoom'}</strong>
          {priority.length ? <div>{priority.map(w=><button key={w.id} title={w.meaning} onClick={()=>filter({...empty,query:w.prompt},true)}>
            <span lang="ja">{w.prompt}</span> &middot; {w.checks} siswa
          </button>)}</div> : <p>{flagged ? 'Pilih siswa yang perlu dicek untuk membuka daftar kata latihannya.' : 'Mulai dengan tanya jawab singkat untuk mengecek ingatan siswa.'}</p>}
        </div>
      </section>
      <section className="ma-roster">
        <header><h2>Aktivitas siswa <span>{people.length}</span></h2>
          <small>Termasuk latihan di luar kelas</small>
        </header>
        <div className="ma-row ma-caption"><span>Nama siswa</span><span>Kata diulas</span><span>Ulasan terakhir</span><span>Perlu dicek</span></div>
        {[...people].sort((a,b)=>b.checks-a.checks || b.seen-a.seen).map(p=>{
          const name = names.get(p.id) || 'Siswa';
          const initials = name.trim().split(/\s+/).slice(0,2).map(n=>n[0]).join('').toUpperCase();
          return <button key={p.id} className="ma-row" onClick={()=>filter({...empty,student:p.id,status:p.checks?'check':''},true)}>
            <span className="ma-name"><i aria-hidden>{initials}</i>{name}</span>
            <span className="ma-count">{p.seen} / {rows.length} <span className="ma-mobile-label">diulas</span> <span className="ma-track"><span style={{width:(100*p.seen/rows.length)+'%'}}/></span></span>
            <span className="ma-time">{p.latest === null ? p.seen ? 'Waktu tidak diketahui' : 'Belum ada ulasan' : date.format(p.latest)+' WIB'}</span>
            <span><span className={'ma-tag '+(p.checks?'ma-check':p.seen?'ma-positive':'')}>{p.checks ? p.checks+' kata' : p.seen ? 'Tidak ada' : 'Belum diulas'}</span></span>
            <ChevronRight size={17}/>
          </button>;
        })}
      </section>
    </> : <section className="ma-detail">
    <button className="ma-back" onClick={()=>view(false)}><ArrowLeft size={15}/> Ringkasan kelas</button>
    <h2>{student ? names.get(student) : 'Respons terakhir'} &middot; Bab {chapter}</h2>
    <details><summary>Cara membaca respons kartu dan kuis</summary>
      <p>Cek berarti Lupa, Sulit, atau jawaban kuis salah. Positif berarti Ingat, Mudah, atau benar. Belum berarti tidak ada ulasan tersimpan. Tanpa rating berarti ada riwayat tanpa nilai terakhir.</p>
    </details>
    <div className="ma-tools ma-filters">
      <label><span><Search size={14}/> Cari kosakata</span>
        <input type="search" placeholder="Kanji, kana atau arti" value={query} onChange={e=>filter({query:e.target.value})}/></label>
      <label>Siswa<select value={student} onChange={e=>filter({student:e.target.value})}>
        <option value="">Semua siswa</option>{people.map(s=><option key={s.id} value={s.id}>{names.get(s.id)}</option>)}
      </select></label>
      <label>Respons<select value={status} onChange={e=>filter({status:e.target.value})}>
        <option value="">Semua respons</option>{Object.entries(labels).map(([k,v])=><option value={k} key={k}>{v}</option>)}
      </select></label>
      <button type="button" onClick={()=>set(empty)}><ListFilter size={15}/> Hapus filter</button>
    </div>
    <p role="status">{visible.length ? (start+1)+'–'+Math.min(start+pageSize,visible.length)+' dari '+visible.length+' kata · Diurutkan menurut jumlah siswa yang perlu dicek di kelas.' : 'Tidak ada kata yang cocok. Coba hapus filter.'}</p>
    {visible.length > 0 && <table className="ma-list" aria-label="Respons terakhir siswa">
      <thead><tr><th scope="col">Kosakata</th>{columns.map(s=><th scope="col" key={s.id}>{names.get(s.id)}</th>)}</tr></thead>
      <tbody>{visible.slice(start,start+pageSize).map(r=><tr key={r.id}>
        <th scope="row"><strong lang="ja">{r.prompt}</strong> <span lang="ja">{r.reading}</span><small>{r.meaning}</small></th>
        {columns.map(({id,i})=><td key={id}>
          <span className="ma-person">{names.get(id)} </span>
          <span className={'ma-tag ma-'+r.cells[i]}>{labels[r.cells[i]]}</span>
        </td>)}
      </tr>)}</tbody>
    </table>}
    {visible.length>pageSize && <nav className="ma-pages" aria-label="Halaman kosakata">
      <button disabled={!page} onClick={()=>filter({page:page-1},true)}><ChevronLeft size={16}/> Kembali</button>
      <b>{page+1} / {Math.ceil(visible.length/pageSize)}</b>
      <button disabled={start+pageSize>=visible.length} onClick={()=>filter({page:page+1},true)}>Berikutnya <ChevronRight size={16}/></button>
    </nav>}
    </section>}
  </>;
}
