import { useEffect, useState } from 'react';
import { Library, Plus, Shuffle } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { quizChapter } from '../features/monitoring/quizHistory';
import { blankQuestion, clean, fromQuizzes, isBlank, shuffle, shuffleChoices, valid,
  type BankItem, type DraftQuestion, type SourceQuiz } from './questionBank';
import './QuizEditor.css';

const letters=['A','B','C','D'];
const categories=['Kosakata','Tata bahasa','Kanji','Membaca','Percakapan','Lainnya'];

type Props = {
  classId:string; quizzes:SourceQuiz[]; busy:boolean;
  publish:(title:string,questions:DraftQuestion[])=>void;
};

export function QuizEditor({classId,quizzes,busy,publish}:Props) {
  const [title,setTitle]=useState('');
  const [draft,setDraft]=useState([blankQuestion()]);
  const [saved,setSaved]=useState<BankItem[]>([]);
  const [source,setSource]=useState<'saved'|'past'|'review'>('saved');
  const [query,setQuery]=useState('');
  const [chapter,setChapter]=useState('');
  const [category,setCategory]=useState('');
  const [saveChapter,setSaveChapter]=useState('');
  const [saveCategory,setSaveCategory]=useState(categories[0]);
  const [notice,setNotice]=useState('');
  const [saving,setSaving]=useState(false);
  const [loading,setLoading]=useState(false);
  const [failed,setFailed]=useState(false);
  const [revision,setRevision]=useState(0);
  const disabled=busy || saving;

  useEffect(()=>{
    if(!revision) return;
    let active=true;
    async function load(){
      setLoading(true);
      setFailed(false);
      try {
        const {data,error}=await supabase.rpc('class_question_bank',{op:'list',cid:classId,payload:[]});
        if(error || !Array.isArray(data)) throw error;
        if(active) setSaved(data);
      } catch {
        if(active) { setFailed(true); setSaved([]); }
      } finally { if(active) setLoading(false); }
    }
    void load();
    return ()=>{active=false;};
  },[revision,classId]);

  const past=fromQuizzes(quizzes).map(q=>({...q,group:quizChapter(q.title),category:''}));
  const choices=source==='saved'
    ? saved.map(s=>({...s,group:'Bab '+s.chapter,title:s.category,wrong:0,total:0}))
    : source==='review' ? past.filter(q=>q.wrong>0).sort((a,b)=>b.wrong-a.wrong) : past;
  const labels=[...new Set(choices.map(q=>q.group))].sort((a,b)=>a.localeCompare(b,'id',{numeric:true}));
  const filtered=choices.filter(q=>(!chapter || q.group===chapter) && (!category || q.category===category)
    && (q.prompt+' '+q.title).toLowerCase().includes(query.trim().toLowerCase()));
  const full=draft.length>=10 && !draft.some(isBlank);
  function add(q:DraftQuestion) {
    const item=clean(q);
    const blank=draft.findIndex(isBlank);
    if(blank<0 && full) return;
    setDraft(blank<0 ? [...draft,item] : draft.map((d,i)=>i===blank ? item : d));
    setNotice('Soal masuk ke draf. Periksa kunci sebelum menerbitkan.');
  }
  function update(i:number,item:DraftQuestion) {
    setDraft(draft.map((old,j)=>i===j ? item : old));
    setNotice('');
  }
  function check(){
    const invalid=draft.findIndex(q=>!valid(q));
    if(invalid<0) return true;
    setNotice('Periksa soal '+(invalid+1)+'. Isi pertanyaan, tiga atau empat pilihan berbeda, dan kunci yang sesuai.');
    return false;
  }
  async function saveBank(){
    if(disabled || !check()) return;
    if(!/^[1-9]\d{0,2}$/.test(saveChapter)) return setNotice('Isi nomor bab antara 1 dan 999 untuk menyimpan.');
    setSaving(true);
    setNotice('');
    try {
      const payload=draft.map(q=>({...clean(q),chapter:Number(saveChapter),category:saveCategory}));
      const {data,error}=await supabase.rpc('class_question_bank',{op:'save',cid:classId,payload});
      if(error || typeof data!=='number') throw error;
      setNotice(data+' soal baru tersimpan. '+(draft.length-data)+' soal sudah ada. Draf belum diterbitkan.');
      setChapter(''); setCategory(''); setQuery(''); setSource('saved');
      setRevision(n=>n+1);
    } catch {setNotice('Penyimpanan belum terkonfirmasi. Periksa Bank Soal dan coba lagi. Draf tetap tersedia.');}
    finally {setSaving(false);}
  }

  return <details className="quiz-editor" onToggle={e=>{if(e.currentTarget.open) setRevision(n=>n+1);}}>
    <summary><Plus size={18}/>Buat kuis pilihan ganda</summary>
    <section className="qb-library" aria-label="Bank Soal">
      <div className="quiz-line"><h3><Library size={19}/>Bank Soal</h3>
        <button className="assignment-secondary-button" type="button" disabled={loading || disabled}
          onClick={()=>setRevision(n=>n+1)}>Muat bank</button>
      </div>
      <small>Soal kelas ini dapat digunakan ulang. Pilih sumber untuk menambahkan soal ke draf.</small>
      <div className="qb-tabs" role="group" aria-label="Sumber soal">
        {(['saved','past','review'] as const).map((id,i)=><button type="button" key={id} aria-pressed={source===id}
          onClick={()=>{setSource(id);setChapter('');setCategory('');setQuery('');}}>
          {['Tersimpan','Kuis lama','Perlu ulasan'][i]}</button>)}
      </div>
      {source==='review' && <small>Soal dengan jawaban salah, dari jumlah salah terbanyak. Hanya respons terkirim yang dihitung.</small>}
      <div className="qb-filters">
        <label>Cari soal<input type="search" value={query} placeholder="Kata atau judul" onChange={e=>setQuery(e.target.value)}/></label>
        <label>Bab<select value={chapter} onChange={e=>setChapter(e.target.value)}>
          <option value="">Semua bab</option>{labels.map(v=><option key={v}>{v}</option>)}
        </select></label>
        {source==='saved' && <label>Kategori<select value={category} onChange={e=>setCategory(e.target.value)}>
          <option value="">Semua kategori</option>{categories.map(v=><option key={v}>{v}</option>)}
        </select></label>}
      </div>
      {source==='saved' && loading ? <small>Memuat soal…</small> : source==='saved' && failed ?
        <small role="alert">Bank belum bisa dimuat. Pilih Muat bank untuk mencoba lagi.</small> :
        !filtered.length ? <small>{choices.length ? 'Tidak ada soal yang cocok.' : source==='saved' ?
          'Belum ada soal tersimpan. Tulis soal di bawah atau gunakan Kuis lama.' : source==='review' ?
          'Belum ada jawaban salah yang tercatat.' : 'Belum ada soal dari kuis lama.'}</small> :
        <div className="qb-list">{filtered.map(q=><article key={q.id}>
          <div><small>{source==='saved' ? q.group+' · '+q.category : q.title}
            {source!=='saved' && q.total>0 && ' · '+q.wrong+' dari '+q.total+' salah'}</small>
            <strong>{q.prompt}</strong>
            <small>Kunci {letters[q.keyIndex]} · {q.options[q.keyIndex]}</small>
          </div>
          <button type="button" className="assignment-secondary-button" disabled={disabled || full}
            onClick={()=>add(q)}>Tambahkan</button>
        </article>)}</div>}
      <small aria-live="polite">{draft.filter(q=>!isBlank(q)).length}/10 soal di draf{full && ' · Draf penuh'}</small>
    </section>
    <form noValidate onSubmit={e=>{
      e.preventDefault();
      if(!check() || disabled) return;
      if(!title.trim()) return setNotice('Isi judul kuis sebelum menerbitkan.');
      if(window.confirm('Terbitkan kuis ke kelas ini sekarang? Soal dan kunci tidak bisa diubah setelah terbit.'))
        publish(title.trim(),draft.map(clean));
    }}>
      <label>Judul kuis<input required name="title" value={title} maxLength={120}
        onChange={e=>setTitle(e.target.value)} placeholder="Bab 24 · Kosakata"/></label>
      <div className="quiz-line">
        <button type="button" className="assignment-secondary-button" disabled={disabled || draft.length<2}
          onClick={()=>setDraft(shuffle(draft))}><Shuffle size={15}/>Acak soal</button>
        <button type="button" className="assignment-secondary-button" disabled={disabled}
          onClick={()=>{if(check()){setDraft(draft.map(q=>shuffleChoices(q))); setNotice('Pilihan diacak dan kunci disesuaikan.');}}}>
          <Shuffle size={15}/>Acak pilihan</button>
      </div>
      {draft.map((q,i)=><fieldset key={i} disabled={disabled}>
        <legend>Soal {i+1}</legend>
        <label>Pertanyaan<input required name={'q'+i} maxLength={300} value={q.prompt} onChange={e=>update(i,{...q,prompt:e.target.value})}/></label>
        <div className="quiz-grid">{letters.map((letter,j)=><label key={letter}>Pilihan {letter}{j===3 && ' (opsional)'}
          <input required={j<3} name={i+'-'+j} maxLength={120} value={q.options[j]??''} onChange={e=>{
            const options=[...q.options];options[j]=e.target.value;update(i,{...q,options});
          }}/></label>)}</div>
        <div className="quiz-line">
          <label>Kunci jawaban<select name={'key'+i} required value={q.keyIndex} onChange={e=>update(i,{...q,keyIndex:Number(e.target.value)})}>
            <option value={-1} disabled>Pilih kunci</option>
            {letters.map((l,j)=><option key={l} value={j}>{l}</option>)}
          </select></label>
          <button type="button" className="assignment-secondary-button" onClick={()=>{
            if(isBlank(q) || window.confirm('Hapus soal '+(i+1)+' dari draf?'))
              setDraft(draft.length>1 ? draft.filter((_,j)=>j!==i) : [blankQuestion()]);
          }}>Hapus dari draf</button>
        </div>
      </fieldset>)}
      {draft.length<10 && <button type="button" disabled={disabled} className="assignment-secondary-button"
        onClick={()=>setDraft([...draft,blankQuestion()])}><Plus size={16}/>Tambah soal kosong</button>}
      <section className="qb-save">
        <strong>Simpan ke Bank Soal</strong>
        <small>Bab dan kategori ini berlaku untuk semua soal di draf. Menyimpan tidak menerbitkan kuis.</small>
        <div className="quiz-grid">
          <label>Nomor bab<input inputMode="numeric" maxLength={3} placeholder="24" value={saveChapter} onChange={e=>setSaveChapter(e.target.value)}/></label>
          <label>Kategori soal<select value={saveCategory} onChange={e=>setSaveCategory(e.target.value)}>
            {categories.map(v=><option key={v}>{v}</option>)}
          </select></label>
        </div>
        <button type="button" className="assignment-secondary-button" disabled={disabled} onClick={saveBank}>
          {saving?'Menyimpan…':'Simpan soal'}</button>
      </section>
      <div role="status">{notice}</div>
      <button className="assignment-primary-button" disabled={disabled}>Terbitkan kuis</button>
    </form>
  </details>;
}
