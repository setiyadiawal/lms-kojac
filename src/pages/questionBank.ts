export type DraftQuestion = {prompt:string; options:string[]; keyIndex:number};
export type BankItem = DraftQuestion & {id:string; chapter:number; category:string};
export type SourceQuiz = {
  id:string; title:string; questions:{prompt:string; options:string[]}[];
  analysis?:{keyIndex:number; counts:number[]}[];
};

export const blankQuestion = ():DraftQuestion => ({prompt:'',options:['','','',''],keyIndex:-1});
export const isBlank = (item:DraftQuestion) =>
  !item.prompt.trim() && item.options.every(x=>!x.trim()) && item.keyIndex===-1;

export function clean(item:DraftQuestion):DraftQuestion {
  const options=item.options.map(s=>s.trim());
  if(options.length===4 && !options[3]) options.pop();
  return {prompt:item.prompt.trim(),options,keyIndex:item.keyIndex};
}

export function valid(item:DraftQuestion) {
  const q=clean(item);
  return !!q.prompt && q.options.length>=3 && q.options.length<=4 &&
    q.options.every(Boolean) && new Set(q.options).size===q.options.length &&
    Number.isInteger(q.keyIndex) && q.keyIndex>=0 && q.keyIndex<q.options.length;
}

export function shuffle<T>(values:T[],random=Math.random) {
  const copy=[...values];
  for(let i=copy.length-1;i>0;i--){
    const j=Math.floor(random()*(i+1));
    [copy[i],copy[j]]=[copy[j],copy[i]];
  }
  return copy;
}

export function shuffleChoices(item:DraftQuestion,random=Math.random):DraftQuestion {
  const q=clean(item);
  const order=shuffle(q.options.map((_,i)=>i),random);
  return {prompt:q.prompt,options:order.map(i=>q.options[i]),keyIndex:order.indexOf(q.keyIndex)};
}

export function fromQuizzes(quizzes:SourceQuiz[]) {
  return quizzes.flatMap(q=>q.questions.flatMap((item,i)=>{
    const stat=q.analysis?.[i];
    if(!stat || !valid({...item,keyIndex:stat.keyIndex})) return [];
    const total=stat.counts.reduce((a,b)=>a+b,0);
    return [{...item,id:q.id+'-'+i,title:q.title,keyIndex:stat.keyIndex,total,wrong:total-stat.counts[stat.keyIndex]}];
  }));
}
