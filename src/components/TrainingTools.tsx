import { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeftRight, Calculator, ChevronRight } from 'lucide-react';
import type { ExerciseLog, Session } from '../types';
import { essentialGuides, loadExerciseCatalog, matchesGuide, type ExerciseGuide } from '../lib/exerciseGuides';
import { historyFor, progressHint, replacementChoices, warmupSteps } from '../lib/trainingTools';
import { ExerciseThumbnail } from './ExerciseImages';
import { Sheet } from './Sheet';

export type Tool = 'history' | 'swap' | 'warmup' | null;
type Props = {
  session: Session; sessions: Session[]; exercise: ExerciseLog; index: number; ready: boolean;
  tool: Tool; open: (tool: Tool) => void;
  onSwap: (guide: ExerciseGuide) => void;
  onPlan: (steps: ReturnType<typeof warmupSteps>) => void;
};

function Swap({exercise, session, onSwap, close}: Pick<Props,'exercise'|'session'|'onSwap'> & {close:()=>void}) {
  const [catalog, setCatalog] = useState<ExerciseGuide[]>([]);
  const [offline, setOffline] = useState(false);
  const [query, setQuery] = useState('');
  const [limit, setLimit] = useState(20);
  useEffect(() => {
    let active = true;
    loadExerciseCatalog().then(list => { if (active) setCatalog(list); }).catch(() => {
      if (active) { setCatalog(essentialGuides); setOffline(true); }
    });
    return () => { active = false; };
  }, []);
  const choices = useMemo(() => {
    const common = new Set(essentialGuides.map(g => g.id));
    return replacementChoices(catalog,exercise,session.exercises)
      .sort((a,b) => Number(common.has(b.id)) - Number(common.has(a.id)));
  },[catalog,exercise,session]);
  const results = choices.filter(g => !query.trim() || matchesGuide(g,query.trim()));
  return <Sheet open title="临时换动作" size="tall" onClose={close} toolbar={<div className="training-tool">
    <p>{exercise.name} · 仅替换本次剩余 {exercise.sets.filter(s=>!s.done).length} 组，保留已完成记录。</p>
    <input type="search" aria-label="搜索替代动作" placeholder="搜索动作或器械" value={query}
      onChange={e=>{setQuery(e.target.value);setLimit(20);}} />
  </div>}>
    <div className="training-tool">
      {offline && <p>暂时只能查看本地常用动作</p>}
      {!catalog.length ? <p>正在加载动作…</p> : !results.length && <p>没有匹配的替代动作</p>}
      {results.slice(0,limit).map(g=><button key={g.id} className="training-choice" onClick={()=>onSwap(g)}>
        <ExerciseThumbnail id={g.id} name={g.name} fallback={g.target.slice(0,1)} />
        <span>{g.name}<small>{g.target} · {g.equipment}</small></span><ChevronRight size={17}/>
      </button>)}
      {results.length > limit && <button className="btn" onClick={()=>setLimit(limit+20)}>更多动作</button>}
    </div>
  </Sheet>;
}

function CalculatorSheet({weight,onPlan,close}:{weight:number|null;onPlan:Props['onPlan'];close:()=>void}) {
  const [value,setValue] = useState(String(weight || ''));
  const [step,setStep] = useState(2.5);
  const steps = warmupSteps(Number(value.replace(',','.')),step);
  return <Sheet open title="热身计算" size="auto" onClose={close}
    footer={<button className="btn btn-primary training-apply" disabled={!steps.length} onClick={()=>onPlan(steps)}>使用热身计划</button>}>
    <div className="training-tool">
      <label>正式组重量 (kg)<input inputMode="decimal" value={value} placeholder="输入重量" onChange={e=>setValue(e.target.value)}/></label>
      <label>最小增量<select value={step} onChange={e=>setStep(Number(e.target.value))}>
        {[0.5,1,2.5,5].map(n=><option value={n} key={n}>{n} kg</option>)}
      </select></label>
      <p>按 40%、60%、80% 取整，略过重复或达到正式重量的组。仅用于热身，不改正式组。</p>
      {steps.map((s,i)=><div className="training-stat" key={i}>热身 {i+1}<b>{s.weight} kg × {s.reps} 次</b></div>)}
      {!steps.length && <p>请输入有效重量，或减小增量。</p>}
    </div>
  </Sheet>;
}

export function TrainingTools({session,sessions,exercise,index,ready,tool,open,onSwap,onPlan}:Props) {
  const history = useMemo(()=>historyFor(sessions,session,exercise),[sessions,session,exercise]);
  const last = history[0];
  const active = useRef<HTMLElement>(null);
  useEffect(()=>{
    const el = active.current;
    if (el?.parentElement) el.parentElement.scrollLeft = el.offsetLeft - (el.parentElement.clientWidth - el.offsetWidth)/2;
  },[index,last]);
  const hint = progressHint(history,exercise);
  const close = ()=>open(null);
  return <>
    {ready && <>
      <button className="workout-guide-link" onClick={()=>open('swap')}><ArrowLeftRight size={16}/>换动作</button>
      <button className="workout-guide-link" onClick={()=>open('warmup')}><Calculator size={16}/>热身计算</button>
    </>}
    {last && <button className="training-history" onClick={()=>open('history')}>
      <span>上次</span>
      <span className="training-values">{last.exercise.sets.map((s,i)=>
        <b key={s.id} ref={i===index ? active : undefined}
          aria-current={i===index}>{s.done ? (s.weight ?? '—')+'×'+(s.reps ?? '—') : '—'}</b>)}</span>
      <ChevronRight size={16}/>
      {ready && hint && <small>{hint}</small>}
    </button>}
    {tool==='history' && <Sheet open onClose={close} title={exercise.name} size="auto">
      <div className="training-tool">
        {hint && <p>{hint}</p>}
        {history.map(({date,exercise:ex})=><section key={ex.id}><h3>{date}</h3>
          {ex.sets.map((s,i)=><div key={s.id} className="training-stat" aria-current={i===index}>
            第 {i+1} 组<b>{s.done ? (s.weight ?? '—')+' kg × '+(s.reps ?? '—')+' 次' : '未完成'}</b>
          </div>)}
        </section>)}
      </div>
    </Sheet>}
    {tool==='swap' && <Swap {...{session,exercise,onSwap,close}}/>}
    {tool==='warmup' && <CalculatorSheet weight={exercise.sets[index].weight} {...{onPlan,close}}/>}
  </>;
}
