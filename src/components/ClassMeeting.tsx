import { useEffect, useState } from 'react';
import { CalendarDays, Video } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { days, nextSession, scheduleError, validZoom, wibNow, type Slot } from './meetingModel';

type Meeting = {slots:Slot[];zoom_url:string|null;revision:number;can_edit:boolean};
const format = (date:string) => new Date(date+'T00:00:00+07:00').toLocaleDateString('id-ID',{
  weekday:'long',day:'numeric',month:'short',year:'numeric',timeZone:'Asia/Jakarta',
});

export function ClassMeeting({id,from,to}:{id:string;from:string|null;to:string|null}) {
  const [meeting,setMeeting]=useState<Meeting|null>(null);
  const [retry,reload]=useState(0);
  const [error,setError]=useState('');
  const [editing,edit]=useState(false);
  const [busy,saving]=useState(false);
  const [slots,change]=useState<Slot[]>([]);
  const [zoom,setZoom]=useState('');
  const [now,tick]=useState(wibNow);
  useEffect(()=>{
    const timer=setInterval(()=>tick(wibNow()),30000);
    return ()=>clearInterval(timer);
  },[]);
  useEffect(()=>{
    let current=true;
    async function load(){
      const {data,error}=await supabase.rpc('get_kojac_class_meeting',{p_class_id:id});
      if(error || !Array.isArray(data?.slots)) throw Error();
      if(current) setMeeting(data);
    }
    load().catch(()=>{if(current)setError('Jadwal belum dapat dimuat.')});
    return ()=>{current=false};
  },[id,retry]);
  function update(i:number,patch:Partial<Slot>){
    change(slots.map((s,k)=>i===k?{...s,...patch}:s));
  }
  async function save(){
    if(!meeting||busy) return;
    const message=scheduleError(slots);
    if(message) return setError(message);
    if(zoom.trim()&&!validZoom(zoom.trim())) return setError('Gunakan tautan undangan HTTPS Zoom, misalnya https://zoom.us/j/123456789.');
    saving(true);setError('');
    try{
      const {data,error}=await supabase.rpc('save_kojac_class_meeting',{
        p_class_id:id,p_slots:slots,p_zoom_url:zoom.trim()||null,p_revision:meeting.revision,
      });
      if(error?.message?.includes('meeting_changed')){
        setError('Jadwal sudah diubah di tempat lain. Muat ulang halaman sebelum menyimpan kembali.');
        return;
      }
      if(error || !Array.isArray(data?.slots)) throw Error();
      setMeeting(data);edit(false);tick(wibNow());
    }catch{setError('Penyimpanan belum terkonfirmasi. Periksa koneksi dan muat ulang untuk memeriksa hasilnya.')}
    finally{saving(false)}
  }
  const next=meeting && nextSession(meeting.slots,now,from,to);
  return <section className="meeting">
    <div className="meeting-title">
      <h3><CalendarDays size={18}/> Jadwal kelas · WIB</h3>
      {meeting?.can_edit && !editing && <button onClick={()=>{
        change(meeting.slots);setZoom(meeting.zoom_url||'');setError('');edit(true);
      }}>Atur jadwal &amp; Zoom</button>}
    </div>
    {!meeting && !error && <p>Memuat jadwal…</p>}
    {meeting && !editing && <>
      <div className="meeting-title">
        <div>
          <strong>{next ? (next.date+'T'+next.start<=now?'Sedang berlangsung · ':'Berikutnya · ')+format(next.date)+' · '+next.start+'–'+next.end+(next.moved?' (pengganti)':'') :
            meeting.slots.length?'Tidak ada sesi mendatang dalam periode kelas.':'Jadwal belum diatur.'}</strong>
          {meeting.slots.map((s,i)=><p key={i}>{days[s.day]} · {s.start}–{s.end}
            {s.move && <span> · {format(s.move.from)} dipindah ke {format(s.move.to)}, {s.move.start}–{s.move.end}</span>}</p>)}
        </div>
        {meeting.zoom_url && validZoom(meeting.zoom_url) ?
          <a className="teacher-dashboard-primary-link" href={meeting.zoom_url} target="_blank" rel="noopener noreferrer"><Video size={16}/> Masuk Zoom</a> :
          <span>Tautan Zoom belum diatur</span>}
      </div>
    </>}
    {editing && <fieldset disabled={busy}>
      <legend>Jadwal rutin mingguan (WIB)</legend>
      {slots.map((s,i)=><div key={i} className="meeting-slot">
        <div className="meeting-inputs">
          <label>Hari<select value={s.day} onChange={e=>update(i,{day:Number(e.target.value)})}>
            {days.map((day,n)=><option key={n} value={n}>{day}</option>)}</select></label>
          <label>Mulai<input type="time" value={s.start} onChange={e=>update(i,{start:e.target.value})}/></label>
          <label>Selesai<input type="time" value={s.end} onChange={e=>update(i,{end:e.target.value})}/></label>
          <button onClick={()=>change(slots.filter((_,k)=>k!==i))}>Hapus sesi</button>
        </div>
        <button onClick={()=>update(i,{move:s.move?undefined:{from:'',to:'',start:s.start,end:s.end}})}>
          {s.move?'Batalkan penyesuaian':'Ubah satu pertemuan'}</button>
        {s.move && <div className="meeting-inputs">
          {(['from','to','start','end'] as const).map((key,k)=><label key={key}>
            {['Tanggal asal','Tanggal pengganti','Mulai','Selesai'][k]}
            <input type={k<2?'date':'time'} value={s.move![key]} onChange={e=>update(i,{move:{...s.move!,[key]:e.target.value}})}/>
          </label>)}
        </div>}
      </div>)}
      <button disabled={slots.length>=21} onClick={()=>change([...slots,{day:1,start:'',end:''}])}>+ Tambah jadwal</button>
      <label>Tautan undangan Zoom untuk kelas ini
        <input type="url" autoComplete="off" placeholder="https://zoom.us/j/…" value={zoom} onChange={e=>setZoom(e.target.value)}/>
      </label>
      <p>Gunakan tautan peserta, jangan tautan khusus host. Pengajar pengganti yang ditugaskan juga dapat membuka tautan ini.</p>
      <div className="meeting-inputs"><button className="teacher-dashboard-primary-link" onClick={save}>{busy?'Menyimpan…':'Simpan pengaturan'}</button>
        <button onClick={()=>{edit(false);setError('')}}>Batal</button></div>
    </fieldset>}
    {error && <p role="alert">{error} {!meeting && <button onClick={()=>{setError('');reload(retry+1)}}>Coba lagi</button>}</p>}
  </section>;
}
