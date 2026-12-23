import { expect, it } from 'vitest';
import sample from '../../scripts/sample-state.json';
import { hydrateState, backupText, parseBackup } from './storage';
import { createSessionFromRoutine, doneSetCount, recordWarmup } from './session';
import { historyFor, progressHint, replaceRemaining, replacementChoices, warmupSteps } from './trainingTools';
import { essentialGuides } from './exerciseGuides';

const state = hydrateState(sample)!;
const routine = state.routines[0];
function previous(date='2025-01-02') {
  const session = createSessionFromRoutine(routine,date);
  session.exercises[0].sets.forEach(s=>Object.assign(s,{done:true,reps:9,weight:65}));
  return session;
}
it('inherits only confirmed matching work sets through aliases, preserving zero and ignoring future data',()=>{
  const past = previous();
  const ex = past.exercises[0];
  ex.name='平板卧推';
  ex.sets[1].done=false;
  ex.sets[2].weight=0;
  ex.warmups=[{...ex.sets[0],weight:20}];
  const future=previous('2025-01-05');
  const session=createSessionFromRoutine(routine,'2025-01-03',100,{history:[past,future]});
  const item=session.exercises[0];
  expect(item.sets.map(s=>[s.weight,s.reps])).toEqual([[65,9],[60,8],[0,9],[65,9]]);
  expect(doneSetCount(session)).toBe(0);
  expect(historyFor([session,past,future],session,item).map(h=>h.date)).toEqual([past.date]);
});
it('suggests progression without changing loads',()=>{
  const session=previous('2025-01-03');
  const item=session.exercises[0];
  const history=historyFor([previous(),previous('2025-01-01')],session,item);
  expect(progressHint(history,item)).toContain('最小档加重');
  item.targetReps='8-10';
  expect(progressHint(history,item)).toContain('多做 1 次');
  history[0].exercise.sets[0].reps=6;
  expect(progressHint(history,item)).toContain('先不加重');
  expect(item.sets[0].weight).toBe(65);
});
it('persists a descending reps ramp and consumes only a confirmed warmup',()=>{
  const s=previous();
  const ex=s.exercises[0];
  ex.warmupPlan=warmupSteps(65);
  expect(ex.warmupPlan.map(w=>w.weight)).toEqual([25,40,52.5]);
  expect(warmupSteps(5,5)).toEqual([]);
  expect(warmupSteps(10,5)).toHaveLength(1);
  const restored=parseBackup(backupText({...state,sessions:[s]}))!.sessions[0];
  const updated=recordWarmup(restored,ex.id,22,9,100);
  expect(updated.exercises[0].warmupPlan?.map(w=>w.reps)).toEqual([6,3]);
  expect(updated.exercises[0].warmups?.[0].weight).toBe(22);
  expect(doneSetCount(updated)).toBe(doneSetCount(s));
});
it('preserves performed sets and uses only replacement history',()=>{
  const s=createSessionFromRoutine(routine,'2025-01-03');
  const ex=s.exercises[0];
  ex.sets[0].done=true;
  const choices=replacementChoices(essentialGuides,ex,s.exercises);
  expect(choices.some(g=>g.id==='0025'||g.area==='legs')).toBe(false);
  const guide=choices.find(g=>g.id==='0289')!;
  const past=previous();
  past.exercises[0].name=guide.name;
  past.exercises[0].sets[0].weight=15;
  const swapped=replaceRemaining(s,[past],ex.id,guide);
  expect(swapped.exercises[0].sets).toEqual([ex.sets[0]]);
  expect(swapped.exercises[1].sets[0].weight).toBe(15);
  expect(swapped.exercises[1].sets).toHaveLength(3);
  expect(s.exercises[0].sets).toHaveLength(4);
  expect(routine.exercises[0].name).toBe('杠铃卧推');
});
