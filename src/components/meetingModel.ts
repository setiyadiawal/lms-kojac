export type Slot = {day:number;start:string;end:string;move?:{from:string;to:string;start:string;end:string}};
export const days = ['Minggu','Senin','Selasa','Rabu','Kamis','Jumat','Sabtu'];
export function chapterOf(text:string) {
  const found = [...text.matchAll(/(?:\bbab\s*(?:ke[- ]?)?|第\s*|\blesson\s*)(\d{1,2})(?!\d)/gi)];
  if (found.length!==1 || /\d\s*(?:[-–,/&]|dan|sampai)\s*\d/i.test(text)) return '';
  const n = Number(found[0][1]);
  return n>=1 && n<=35 ? String(n) : '';
}
export function validZoom(url:string) {
  return /^https:\/\/(?:[a-z0-9-]+\.)*zoom\.(?:us|com)\/(?:[jw]\/\d+|my\/[a-z0-9._-]+)(?:[/?#][^\s]*)?$/i.test(url);
}
export function wibNow() {return new Date(Date.now()+7*3600000).toISOString().slice(0,16)}
export function nextSession(slots:Slot[],now:string,from?:string|null,to?:string|null) {
  const today=now.slice(0,10);
  const initial=from && from>today ? from : today;
  const base=Date.parse(initial+'T00:00:00Z');
  const events:{date:string; start:string; end:string; moved:boolean}[]=[];
  for(const slot of slots){
    const offset=(slot.day-new Date(base).getUTCDay()+7)%7;
    for(const gap of [0,7,14]){
      const date=new Date(base+(offset+gap)*86400000).toISOString().slice(0,10);
      if(date!==slot.move?.from) events.push({date,start:slot.start,end:slot.end,moved:false});
    }
    if(slot.move) events.push({...slot.move,date:slot.move.to,moved:true});
  }
  return events.filter(e=>e.date>=initial && (!to||e.date<=to) && e.date+'T'+e.end>now)
    .sort((a,b)=>(a.date+a.start).localeCompare(b.date+b.start))[0];
}
export function scheduleError(slots:Slot[]) {
  for(const [i,s] of slots.entries()){
    if(!s.start||!s.end||s.start>=s.end) return 'Periksa jam mulai dan selesai.';
    if(slots.slice(i+1).some(t=>t.day===s.day && s.start<t.end && t.start<s.end)) return 'Jadwal rutin bertabrakan.';
    const m=s.move;
    if(!m) continue;
    if(!m.from||!m.to||!m.start||!m.end||m.start>=m.end||new Date(m.from).getUTCDay()!==s.day)
      return 'Tanggal asal harus hari '+days[s.day]+'. Periksa tanggal dan jam pengganti.';
    if(slots.some(t=>(t.day===new Date(m.to).getUTCDay() && t.move?.from!==m.to && m.start<t.end && t.start<m.end) ||
      (t!==s && t.move?.to===m.to && m.start<t.move.end && t.move.start<m.end))) return 'Jam pengganti bertabrakan dengan sesi lain.';
  }
  return '';
}
