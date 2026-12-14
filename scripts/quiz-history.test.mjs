import test from 'node:test';
import assert from 'node:assert/strict';
import { quizSummary, quizChapter } from '../src/features/monitoring/quizHistory.ts';

const result = (student,score,day) => ({student,score,missed:score===100?[]:[0],sent:'2026-12-'+day+'T12:00:00Z'});
const quiz = (id,title,results) => ({id,title,closed:true,prompts:['Contoh'],results});
const data = {
  students:['a','b','c'].map(id=>({id,name:'Demo'})),class_id:'x',
  quizzes:[
    quiz('1','Bab 24',[result('a',0,12),result('b',100,12)]),
    quiz('2','Bab 24 · Ulangan',[result('b',100,13)]),
    quiz('3','Bab 9',[result('a',100,14)]),
    quiz('4','Latihan',[]),
  ],
};
test('single chapter titles only',()=>{
  assert.equal(quizChapter(' bab 024 · Contoh'),'Bab 24');
  for (const title of ['Bab 23–24','Bab 23 dan 24','Bab 23 / Bab 24','Tes 24']) assert.equal(quizChapter(title),'Tanpa bab');
});
test('weight submissions, preserve zero and sort numerically',()=>{
  const report=quizSummary(data,'','');
  assert.equal(report.participants,2);
  assert.deepEqual(report.chapters.map(c=>c.mean),[100,67]);
  assert.equal(report.focus.id,'1');
  assert.equal(report.rows[0].id,'3');
});
test('separate namesakes and missing attempts',()=>{
  const a=quizSummary(data,'a','Bab 24');
  assert.deepEqual(a.rows.map(row=>row.score),[0,null]);
  assert.equal(quizSummary(data,'b','').focus,undefined);
  assert.equal(quizSummary(data,'c','').chapters.length,0);
  assert.equal(quizSummary(data,'','Tanpa bab').rows.length,1);
});
