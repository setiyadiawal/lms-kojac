export type QuizHistory = {
  class_id: string;
  students: {id:string; name:string}[];
  quizzes: {
    id:string; title:string; closed:boolean; prompts:string[];
    results:{student:string; score:number; sent:string; missed:number[]}[];
  }[];
};

export function quizChapter(title:string) {
  const label = title.trim().match(/^bab\s*0*([1-9]\d{0,2})(?=\s|[·:|.]|$)/i);
  if (!label || /\bbab\s*\d/i.test(title.trim().slice(label[0].length)) ||
      /^\s*(?:[-–—,&/]|dan\b|sampai\b)\s*\d/i.test(title.trim().slice(label[0].length))) return 'Tanpa bab';
  return 'Bab '+Number(label[1]);
}

export function quizSummary(data:QuizHistory, student:string, chapter:string) {
  const quizzes = data.quizzes.filter(q => !chapter || quizChapter(q.title) === chapter);
  const rows = quizzes.map(q => {
    const results = student ? q.results.filter(r=>r.student===student) : q.results;
    const count = results.length;
    const score = count ? Math.round(results.reduce((sum,r)=>sum+r.score,0)/count) : null;
    const sent = results.reduce((last,r)=>Math.max(last,Date.parse(r.sent)),0);
    const missed = q.prompts.map((prompt,index)=>({
      prompt, number:index+1, wrong:results.filter(r=>r.missed.includes(index)).length
    })).filter(item=>item.wrong>0).sort((a,b)=>b.wrong-a.wrong);
    return {id:q.id,title:q.title,closed:q.closed,chapter:quizChapter(q.title),count,score,sent,missed};
  }).sort((a,b)=>b.sent-a.sent);
  const trend = new Map<string,number[]>();
  const participants = new Set<string>();
  for (const q of quizzes) {
    const label = quizChapter(q.title);
    for (const result of q.results) {
      if (student && result.student !== student) continue;
      participants.add(result.student);
      if (label === 'Tanpa bab') continue;
      if (!trend.has(label)) trend.set(label,[]);
      trend.get(label)!.push(result.score);
    }
  }
  const chapters = Array.from(trend,([label,scores])=>({
    label, count:scores.length, mean:Math.round(scores.reduce((a,b)=>a+b,0)/scores.length)
  })).sort((a,b)=>a.label.localeCompare(b.label,'id',{numeric:true}));
  return {rows,chapters,participants:participants.size,focus:rows.find(r=>r.missed.length)};
}
