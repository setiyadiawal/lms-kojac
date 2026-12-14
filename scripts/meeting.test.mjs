import assert from 'node:assert/strict';
import test from 'node:test';
import {chapterOf, validZoom, nextSession, scheduleError} from '../src/components/meetingModel.ts';
const slot={day:1,start:'19:30',end:'21:30'};
const moved={...slot,move:{from:'2026-12-14',to:'2026-12-15',start:'16:00',end:'17:00'}};
test('chapter links',()=>{
  assert.equal(chapterOf('Minna Bab 24'), '24');
  assert.equal(chapterOf('Bab 24-25'),'');
  assert.equal(chapterOf('Bab 36'),'');
});
test('participant Zoom links',()=>{
  assert(validZoom('https://us02web.zoom.us/j/123?pwd=test'));
  assert(!validZoom('https://zoom.us.example.com/j/123'));
  assert(!validZoom('https://zoom.us/s/123'));
});
test('one-time move, ongoing session and following week',()=>{
  for(const time of ['2026-12-14T19:30','2026-12-15T16:10'])
    assert.equal(nextSession([moved],time).date,'2026-12-15');
  assert.equal(nextSession([moved],'2026-12-15T17:00').date,'2026-12-21');
});
test('period and empty schedule',()=>{
  assert.equal(nextSession([],'2026-12-14T19:30'),undefined);
  assert.equal(nextSession([slot],'2026-12-14T22:00',null,'2026-12-16'),undefined);
  assert.equal(nextSession([slot],'2026-12-14T10:00','2026-12-21').date,'2026-12-21');
});
test('conflicts',()=>{
  assert(scheduleError([slot,slot]));
  assert(scheduleError([moved,{day:2,start:'15:30',end:'16:10'}]));
  assert.equal(scheduleError([moved]),'');
});
