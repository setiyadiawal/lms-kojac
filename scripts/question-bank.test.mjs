import test from 'node:test';
import assert from 'node:assert/strict';
import {clean,valid,fromQuizzes,shuffleChoices,shuffle,blankQuestion,isBlank} from '../src/pages/questionBank.ts';

const abc={prompt:'Soal',options:['a','b','c',''],keyIndex:0};
test('trim optional D and reject invalid or duplicate answers',()=>{
  assert.equal(clean(abc).options.length,3);
  assert.ok(valid(abc));
  assert.ok(isBlank(blankQuestion()));
  assert.ok(!valid({...abc,keyIndex:3}));
  assert.ok(!valid({...abc,options:['A','B',' B ']}));
  assert.ok(!valid({...abc,options:['a','','c','d']}));
});
test('shuffling keeps keys attached to their original answers without changing the source',()=>{
  for(const options of [['A','B','C'],['A','B','C','D']]){
    for(const keyIndex of options.keys()){
      for(const random of [0,.3,.56,.99]){
        const q=shuffleChoices({...abc,options,keyIndex},()=>random);
        assert.equal(q.options[q.keyIndex],options[keyIndex]);
        assert.deepEqual([...q.options].sort(),options);
      }
    }
  }
  assert.deepEqual(shuffle([1,2],()=>0),[2,1]);
});
test('review counts submitted mistakes only and skips missing keys',()=>{
  const q={title:'Bab 24',id:'a',questions:[abc,abc]};
  assert.deepEqual(fromQuizzes([q]),[]);
  const rows=fromQuizzes([{...q,analysis:[{keyIndex:0,counts:[0,0,0]},{keyIndex:2,counts:[2,1,3]}]}]);
  assert.deepEqual(rows.map(x=>[x.total,x.wrong]),[[0,0],[6,3]]);
});
