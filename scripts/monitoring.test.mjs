import assert from 'node:assert/strict';
import test from 'node:test';
import { summarize } from '../src/features/monitoring/model.ts';

const people = ['active','active','active','active','paused','completed','cancelled']
  .map((status,i)=>({status,id:String.fromCharCode(65+i)}));
const words = Array.from({length:6},(_,order)=>({
  id:String(order), chapter:order===5?23:24, published:order!==4, order
}));
const rated = last_rating=>({last_rating,last_reviewed_at:'2026-12-12T18:01:00Z'});
const data = {A:{0:rated(3),1:rated(1),3:rated(0)}, B:{2:rated(2),3:rated(1)}, C:{0:{correct_count:1}}, E:{1:rated(0)}};
const {people:students,rows,priority}=summarize(people,words,data,24);
test('active roster and published chapter only',()=>{
  assert.deepEqual(students.map(p=>p.id),['A','B','C','D']);
  assert.deepEqual(rows.map(r=>r.id),['3','1','0','2']);
});
test('ratings zero and one require a check',()=>{
  assert.equal(students[0].seen,3);
  assert.equal(students[0].checks,2);
});
test('shared priorities exclude single cases',()=>assert.deepEqual(priority.map(r=>r.id),['3']));
test('no reviews yet',()=>assert.deepEqual(students[3],{id:'D',seen:0,checks:0,latest:null}));
test('missing rating differs from no reviews',()=>assert.equal(rows[2].cells[2],'unknown'));
test('empty inputs',()=>{
  assert.equal(summarize([],words,data,24).priority.length,0);
  assert.equal(summarize(people,words,data,99).rows.length,0);
});
test('ignore other chapters',()=>assert.deepEqual(summarize(people,words,{...data,B:{...data.B,5:rated(0)}},24).rows,rows));
test('cap at three in curriculum order',()=>{
  const all=Object.fromEntries(words.map(w=>[w.id,rated(1)]));
  assert.deepEqual(summarize(people,words,{A:all,B:all},24).priority.map(w=>w.id),['0','1','2']);
});
test('empty records and unknown rating',()=>{
  const result=summarize(people,words,{A:{0:{},1:{repetitions:1,last_rating:9}}},24);
  assert.equal(result.people[0].seen,1);
  assert.equal(result.people[0].checks,0);
});
