import { chapterOf } from './meetingModel';
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowUpRight, BookOpenCheck, ClipboardList, Plus, Video } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { LIVE_CLASSROOM_ENABLED } from '../features/live-classroom/config';

type Lesson = {
  report_date: string; starts_at: string; material_summary: string; next_plan: string;
};
type Assignment = {
  student_count: number; late_count: number; created_at: string; title: string; assignment_status: string; due_at: string | null;
  submission_count: number; reviewed_count: number;
};

function useClassRows<T>(rpc: string, id: string) {
  const [rows, setRows] = useState<T[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    async function load() {
      const {data,error} = await supabase.rpc(rpc, {p_class_id:id}).abortSignal(signal);
      if (error) throw error;
      if (!signal.aborted) setRows(data ?? []);
    }
    load().catch(() => { if (!signal.aborted) setFailed(true); });
    return () => controller.abort();
  }, [id,rpc,attempt]);
  const notice = failed ? <p role="alert">Data belum tersedia. <button onClick={()=>{
    setFailed(false); setAttempt(n=>n+1);
  }}>Coba lagi</button></p> : !rows && <p role="status">Memuat…</p>;
  return {rows,notice};
}

const dueFormat = new Intl.DateTimeFormat('id-ID', {
  timeZone:'Asia/Jakarta',day:'numeric',month:'short',hour:'2-digit',minute:'2-digit',
});

function LessonLink({label,text}:{label:string;text:string}) {
  const [chapter,choose]=useState(()=>chapterOf(text));
  return <div className="lesson-link">
    <label>{label}
      <select value={chapter} onChange={e=>choose(e.target.value)}>
        <option value="">Pilih bab</option>
        {Array.from({length:35},(_,i)=><option key={i} value={i+1}>Bab {i+1}</option>)}
      </select>
    </label>
    {chapter && <div>
      <Link to={'/belajar/tata-bahasa?bab='+chapter}>Tata bahasa <ArrowUpRight size={14}/></Link>
      <Link to={'/belajar/kosakata/'+chapter}>Kosakata <ArrowUpRight size={14}/></Link>
    </div>}
  </div>;
}

export function TeacherPreparation({id, management, active}: {
  id:string; management:boolean; active:boolean;
}) {
  const reports = useClassRows<Lesson>(management ? 'get_class_teaching_reports' : 'get_my_teaching_reports', id);
  const tasks = useClassRows<Assignment>('get_my_class_assignments',id);
  const latest = reports.rows?.slice().sort((a,b)=>
    (b.report_date+b.starts_at).localeCompare(a.report_date+a.starts_at))[0];
  const assigned = (tasks.rows ?? []).filter(t=>t.assignment_status !== 'draft');
  const published = assigned.filter(t=>t.assignment_status === 'published');
  const drafts = (tasks.rows?.length ?? 0) - assigned.length;
  const submitted = assigned.reduce((sum,t)=>sum+t.submission_count,0);
  const reviewed = assigned.reduce((sum,t)=>sum+t.reviewed_count,0);
  const waiting = Math.max(0, submitted - reviewed);
  const upcoming = published.filter(t=>t.due_at && Date.parse(t.due_at)>=Date.now())
    .sort((a,b)=>Date.parse(a.due_at!)-Date.parse(b.due_at!))[0];
  const focus = upcoming ?? assigned.slice().sort((a,b)=>Date.parse(b.created_at)-Date.parse(a.created_at))[0];
  return <div className="prep">
    <section>
      <h3><BookOpenCheck size={18}/> Rencana pertemuan</h3>
      {reports.notice || (latest ? <>
        <strong>{latest.next_plan?.trim() || 'Rencana berikutnya belum dicatat.'}</strong>
        <details><summary>Materi terakhir · {new Date(latest.report_date+'T00:00:00+07:00').toLocaleDateString('id-ID',{day:'numeric',month:'long',timeZone:'Asia/Jakarta'})}</summary>
          <p>{latest.material_summary || 'Belum ada catatan materi.'}</p></details>
      </> : <p>Belum ada laporan mengajar. Isi rencana berikutnya saat membuat laporan pertama.</p>)}
      {!reports.notice && <>
        <LessonLink label="Materi terakhir" text={latest?.material_summary ?? ''}/>
        <LessonLink label="Materi berikutnya" text={latest?.next_plan ?? ''}/>
      </>}
      <footer>
        {active && <Link to="/pengajar/monitoring" state={{classId:id}}>Cek kosakata <ArrowUpRight size={15}/></Link>}
        {LIVE_CLASSROOM_ENABLED && <Link to={'/kelas-live/'+id}><Video size={15}/> Kelas Live</Link>}
      </footer>
    </section>
    <section>
      <h3><ClipboardList size={18}/> Tugas kelas</h3>
      {tasks.notice || <>
        <dl className="prep-stats">
          <div><dt>Aktif</dt><dd>{published.length}</dd></div>
          <div><dt>Draf</dt><dd>{drafts}</dd></div>
          <div><dt>Belum dinilai</dt><dd>{waiting}</dd></div>
        </dl>
        {focus ? <div className="prep-focus">
          <p>{upcoming?.due_at ? 'Tenggat terdekat ? '+dueFormat.format(new Date(upcoming.due_at))+' WIB' : 'Tugas terakhir'}</p>
          <strong>{focus.title}</strong>
          <p>{focus.submission_count} dari {focus.student_count} siswa mengumpulkan</p>
          <progress aria-label="Pengumpulan tugas" max={Math.max(1,focus.student_count)} value={focus.submission_count}/>
          <p>{focus.reviewed_count} dinilai ? {focus.late_count} terlambat</p>
        </div> : <div className="prep-focus">
          <strong>{drafts ? 'Draf siap dilanjutkan' : 'Siapkan latihan pertama'}</strong>
          <p>{drafts ? 'Buka daftar tugas untuk memeriksa instruksi dan tenggat sebelum membagikannya.' : 'Gunakan materi pertemuan terakhir untuk latihan kosakata, pola kalimat, atau percakapan.'}</p>
        </div>}
      </>}
      <footer>
        <Link to="/pengajar/tugas" state={{classId:id,create:true}}><Plus size={15}/> Buat tugas</Link>
        <Link to="/pengajar/tugas" state={{classId:id}}>{waiting ? 'Periksa jawaban' : 'Kelola tugas'} <ArrowUpRight size={15}/></Link>
      </footer>
    </section>
  </div>;
}
