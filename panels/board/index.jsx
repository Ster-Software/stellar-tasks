import { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import useTaskDrag from './useTaskDrag.jsx';
import useTaskAnimation from './useTaskAnimation.jsx';
import { projectMove } from '../../lib/projectMove.mjs';
import { useDialog, useExtension, useStellar } from 'stellar';
import { Button, DialogField, DialogFooter, Icon, IconButton, Input, Menu, Select, Textarea } from 'stellar/ui';
import TaskInfo from './TaskInfo.jsx';
export { default as TaskInfo } from './TaskInfo.jsx';
import { STATUSES, PRIORITIES, TYPES } from '../../lib/constants.mjs';

const options = (values) => Object.entries(values).map(([value, label]) => ({ value, label }));
function StatusIcon({ status }) {
  // Hugeicons MoreHorizontalCircle02Icon, inline so this also works in existing Stellar versions.
  if (status === 'backlog') return <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M12.25 12H12M12.5 12C12.5 12.2761 12.2761 12.5 12 12.5C11.7239 12.5 11.5 12.2761 11.5 12C11.5 11.7239 11.7239 11.5 12 11.5C12.2761 11.5 12.5 11.7239 12.5 12Z"/><path d="M17.25 12H17M17.5 12C17.5 12.2761 17.2761 12.5 17 12.5C16.7239 12.5 16.5 12.2761 16.5 12C16.5 11.7239 16.7239 11.5 17 11.5C17.2761 11.5 17.5 11.7239 17.5 12Z"/><path d="M7.25 12H7M7.5 12C7.5 12.2761 7.27614 12.5 7 12.5C6.72386 12.5 6.5 12.2761 6.5 12C6.5 11.7239 6.72386 11.5 7 11.5C7.27614 11.5 7.5 11.7239 7.5 12Z"/><path d="M22 12C22 6.47715 17.5228 2 12 2C6.47715 2 2 6.47715 2 12C2 17.5228 6.47715 22 12 22C17.5228 22 22 17.5228 22 12Z"/></svg>;
  return <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/>{status === 'in_progress' ? <path d="m10 8 6 4-6 4V8Z"/> : status === 'done' ? <path d="m8 12 3 3 5-6"/> : null}</svg>;
}
function PriorityIcon({ priority }) {
  return <span title={PRIORITIES[priority]} aria-label={PRIORITIES[priority]} className={priority === 'urgent' ? 'text-destructive' : 'text-violet-600 dark:text-violet-300'}><svg width="15" height="15" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m5 11 5-5 5 5M5 15l5-5 5 5"/></svg></span>;
}
function Maker({ author }) {
  const [failed, setFailed] = useState(false);
  const name = author?.login ? `@${author.login}` : author?.name || 'Maker onbekend';
  return <span title={`Aangemaakt door ${name}`} aria-label={`Aangemaakt door ${name}`} className="inline-flex size-5 shrink-0 items-center justify-center overflow-hidden rounded-full bg-muted text-[9px] text-muted-foreground">{author?.avatarUrl && !failed ? <img src={author.avatarUrl} alt="" draggable={false} referrerPolicy="no-referrer" className="size-full object-cover" onError={() => setFailed(true)}/> : author?.name?.slice(0,1) || <Icon name="User" size={12}/>}</span>;
}
const CARD = 'block w-full rounded-lg border border-border/70 bg-muted/35 px-3 py-3 text-left transition-colors';
function TaskContent({task,tasks,completedIds=['done']}) {
  const children=tasks.filter((candidate)=>candidate.parentId===task.id);
  const done=children.filter((candidate)=>completedIds.includes(candidate.status)).length;
  return <>
    <div className="mb-2 flex items-center justify-between gap-2 text-[11px] leading-4 text-muted-foreground"><span className="inline-flex items-center gap-1.5"><Icon name={task.type==='bug'?'Bug':task.type==='idea'?'Zap':'FileText'} size={12}/>{task.id}</span><Maker author={task.createdBy}/></div>
    <div className="break-words text-[14px] font-medium leading-5 text-foreground">{task.title}</div>
    <div className="mt-3 flex min-h-5 items-center justify-between gap-2"><div className="flex min-w-0 flex-wrap items-center gap-1.5 text-[10px] leading-4 text-muted-foreground">
      {['high','urgent'].includes(task.priority)&&<PriorityIcon priority={task.priority}/>}
      {task.labels.slice(0,3).map((label)=><span key={label} className="inline-flex items-center gap-1 rounded-full border border-border/70 px-2 py-0.5"><span className="size-1 rounded-full bg-muted-foreground/60"/>{label}</span>)}
      {task.labels.length>3&&<span>+{task.labels.length-3}</span>}
    </div><time dateTime={task.createdAt} title={`Aangemaakt op ${new Date(task.createdAt).toLocaleString('nl-NL')}`} className="shrink-0 text-[10px] text-muted-foreground">{new Date(task.createdAt).toLocaleDateString('nl-NL',{day:'numeric',month:'short'})}</time></div>
    {(children.length>0||task.comments.length>0)&&<div className="mt-2 flex items-center gap-3 text-[10px] text-muted-foreground">{children.length>0&&<span title="Afgeronde subtaken" className="inline-flex items-center gap-1"><Icon name="CircleCheck" size={12}/>{done}/{children.length} subtaken</span>}{task.comments.length>0&&<span title="Reacties" className="inline-flex items-center gap-1"><Icon name="MessageSquare" size={12}/>{task.comments.length} {task.comments.length===1?'reactie':'reacties'}</span>}</div>}
    {task.parentId&&<div className="mt-1 text-[10px] text-muted-foreground">↳ {task.parentId}</div>}
  </>;
}

export default function Board({ compact = false }) {
  const { call, on } = useExtension();
  const stellar = useStellar();
  const [board, setBoard] = useState(null);
  const [error, setError] = useState('');
  const [scrolled, setScrolled] = useState(false);
  const [filters, setFilters] = useState({ query: '', type: 'all', priority: 'all' });
  const request = useRef(0);
  const boardRoot = useRef(null);
  const reload = useCallback(async () => {
    const number = ++request.current;
    try { const data = await call('board'); if (number === request.current) { setBoard(data); setError(''); } }
    catch (err) { if (number === request.current) setError(err.message); }
  }, [call]);
  useEffect(() => {
    reload();
    const off = on('changed', reload);
    const timer = setInterval(reload, 4000);
    return () => { request.current += 1; off(); clearInterval(timer); };
  }, [reload, on]);
  const action = (fn) => Promise.resolve().then(fn).catch((err) => setError(err.message));
  const open = (task) => action(async () => {
    await stellar.openDialog(TaskInfo, {title:task.title,layout:'steps',props:{id:task.id}});
    await reload();
  });
  const create = (status = board?.statuses.todo ? 'todo' : board?.columns[0]?.id) => action(async () => {
    const title = await stellar.dialogs.prompt({title:'Nieuwe taak',label:'Naam',confirm:'Toevoegen'});
    if (!title) return;
    const task = await call('create',{title,...(status?{status}:{})});
    await reload();
    open(task);
  });
  const refresh = () => action(async()=>{const data=await call('refresh');setBoard(data);setError('');});
  const columns = board?.columns || Object.entries(STATUSES).map(([id,name])=>({id,name,done:id==='done'}));
  const completedIds = columns.filter((column)=>column.done).map((column)=>column.id);
  const tasks = board?.tasks || [];
  const visible = tasks.filter((task) => (filters.type === 'all' || task.type === filters.type)
    && (filters.priority === 'all' || task.priority === filters.priority)
    && `${task.id} ${task.title} ${task.description} ${task.labels.join(' ')}`.toLocaleLowerCase().includes(filters.query.toLocaleLowerCase()));
  const { drag, start, canOpen } = useTaskDrag({root:boardRoot,tasks:visible,onMove:(task,target)=>{
    setBoard((previous)=>({...previous,tasks:projectMove(previous.tasks,task.id,target)}));
    action(async()=>{
      try { await call('move',{id:task.id,revision:task.revision,...target}); await reload(); }
      catch(error) { await reload(); throw error; }
    });
  }});
  const projected = drag ? projectMove(visible,drag.task.id,drag.target) : visible;
  useTaskAnimation(boardRoot,projected.map((task)=>`${task.status}:${task.id}`).join('|'),drag?.task.id);
  const header=(status,label,inline=false)=><div key={status} data-task-column-header className={`group flex h-11 items-center gap-2 px-3 text-[13px] font-medium text-foreground/90 ${inline?'sticky top-0 z-10 -mx-3 bg-card':''}`}>
    <StatusIcon status={status}/><span className="min-w-0 truncate">{label}</span><span className="ml-0.5 shrink-0 text-[11px] font-normal tabular-nums text-muted-foreground">{projected.filter((task)=>task.status===status).length}</span>
    <div className="ml-auto opacity-0 transition-opacity group-hover:opacity-100 focus-within:opacity-100"><IconButton size="xs" icon="Plus" title={`Taak toevoegen aan ${label}`} onClick={()=>create(status)}/></div>
    {inline&&scrolled&&<span data-task-header-border aria-hidden="true" className="pointer-events-none absolute inset-x-0 bottom-0 border-b border-border"/>}
  </div>;
  return <div ref={boardRoot} data-panel-edge className="relative flex h-full min-h-0 flex-col text-foreground">
    <div data-task-toolbar role="toolbar" aria-label="Bordwerkbalk" className="grid h-11 min-w-0 shrink-0 grid-cols-[32px_minmax(0,320px)_32px] items-center justify-between gap-1.5 border-b border-border px-2">
      <div className="flex h-7.5 shrink-0 items-center justify-self-start rounded-md border border-border bg-input/30"><IconButton size="sm" icon="RotateCw" title="Bord vernieuwen" onClick={refresh}/></div>
      <div className="flex h-7.5 w-full min-w-0 items-center gap-1.5 rounded-md border border-border bg-input/30 pr-0.5 pl-2"><Icon name="Search" size={14} className="shrink-0 text-muted-foreground"/><input aria-label="Taken zoeken" placeholder="Zoek taken…" value={filters.query} onChange={(event)=>setFilters((old)=>({...old,query:event.target.value}))} className="min-w-0 flex-1 border-0 bg-transparent text-xs outline-none"/>{filters.query&&<IconButton size="xs" icon="X" title="Zoekopdracht wissen" onClick={()=>setFilters((old)=>({...old,query:''}))}/>}<Menu items={[
        {label:'Type',subtitle:filters.type==='all'?'Alle typen':TYPES[filters.type],items:[{label:'Alle typen',selected:filters.type==='all',keepOpen:true,onClick:()=>setFilters((old)=>({...old,type:'all'}))},...Object.entries(TYPES).map(([value,label])=>({label,selected:filters.type===value,keepOpen:true,onClick:()=>setFilters((old)=>({...old,type:value}))}))]},
        {label:'Prioriteit',subtitle:filters.priority==='all'?'Alle prioriteiten':PRIORITIES[filters.priority],items:[{label:'Alle prioriteiten',selected:filters.priority==='all',keepOpen:true,onClick:()=>setFilters((old)=>({...old,priority:'all'}))},...Object.entries(PRIORITIES).map(([value,label])=>({label,selected:filters.priority===value,keepOpen:true,onClick:()=>setFilters((old)=>({...old,priority:value}))}))]},
        {separator:true},{label:'Filters wissen',icon:'X',onClick:()=>setFilters({query:'',type:'all',priority:'all'})}
      ]} trigger={({toggle})=><IconButton size="sm" icon="Filter" title="Taken filteren" onClick={toggle}/>}/></div>
      <div className="flex h-7.5 shrink-0 items-center justify-self-end rounded-md border border-border bg-input/30"><Menu items={[
        ...(compact?[{label:'Bord openen',icon:'ExternalLink',onClick:()=>action(()=>call('open'))}]:[]),
        {label:'Nieuwe taak',icon:'Plus',onClick:()=>create()},{label:'Vernieuwen',icon:'RotateCw',onClick:refresh},{separator:true},{label:'Filters wissen',icon:'X',onClick:()=>setFilters({query:'',type:'all',priority:'all'})}
      ]} trigger={({toggle})=><IconButton size="sm" icon="EllipsisHorizontal" title="Bordopties" onClick={toggle}/>}/></div>
    </div>
    {error && <div role="alert" className="flex items-center justify-between gap-2 border-b border-border p-3 text-xs text-destructive">{error}<IconButton icon="RotateCw" title="Opnieuw laden" onClick={reload}/></div>}

    {board && <div data-task-horizontal-scroll className="min-h-0 flex-1 overflow-x-auto overflow-y-hidden">
      <div className="flex h-full min-h-0 flex-col" style={compact?undefined:{minWidth:columns.length*290}}>
        {!compact&&<div data-task-headers className="relative shrink-0 overflow-hidden" style={{scrollbarGutter:'stable'}}>
          <div className="grid divide-x divide-border/60" style={{gridTemplateColumns:`repeat(${columns.length},minmax(0,1fr))`}}>
            {columns.map(({id:status,name:label})=>header(status,label))}
          </div>
          {scrolled&&<span data-task-header-border aria-hidden="true" className="pointer-events-none absolute inset-x-0 bottom-0 border-b border-border"/>}
        </div>}
        <div data-task-scroll className="min-h-0 flex-1 overflow-x-hidden overflow-y-auto" style={compact?undefined:{scrollbarGutter:'stable'}} onScroll={(event)=>setScrolled(event.currentTarget.scrollTop>0)}>
          <div className={compact?'flex flex-col divide-y divide-border/60':'grid min-h-full divide-x divide-border/60'} style={compact?undefined:{gridTemplateColumns:`repeat(${columns.length},minmax(0,1fr))`}}>
            {columns.map(({id:status,name:label})=>{
              const column=projected.filter((task)=>task.status===status);
              return <section key={status} aria-label={label} data-task-status={status} className="group min-h-28 px-3 pb-3">
                {compact&&header(status,label,true)}
                <div data-task-list className="space-y-2.5">{column.map((task)=>drag?.task.id===task.id?
                  <div key={task.id} data-task-placeholder data-preview-task={task.id} aria-label={`Nieuwe plek voor ${task.title}`} className="overflow-hidden rounded-lg border border-dashed border-border/70 bg-muted/20" style={{minHeight:drag.height}}><div className="pointer-events-none px-3 py-3 opacity-30"><TaskContent task={task} tasks={tasks} completedIds={completedIds}/></div></div>
                  :<button key={task.id} data-task-id={task.id} type="button" draggable={false} onDragStart={(event)=>{event.preventDefault();event.stopPropagation();}} onPointerDown={(event)=>start(event,task)} onClick={()=>{if(canOpen())open(task);}} className={`${CARD} cursor-grab select-none hover:border-border/80 hover:bg-muted/40 active:cursor-grabbing focus-visible:outline-2 focus-visible:outline-primary`} style={{touchAction:'none'}}><TaskContent task={task} tasks={tasks} completedIds={completedIds}/></button>
                )}</div>
                {!column.length&&<button type="button" onClick={()=>create(status)} className="w-full rounded-[5px] py-3 text-left text-xs text-muted-foreground opacity-0 transition-opacity group-hover:opacity-60 hover:opacity-100 focus-visible:opacity-100">Taak toevoegen</button>}
              </section>;
            })}
          </div>
        </div>
      </div>
    </div>}

    {drag && createPortal(<div data-task-drag-overlay aria-hidden="true" className="pointer-events-none fixed left-0 top-0 z-[160]" style={{width:drag.width,transform:`translate3d(${drag.x-drag.offsetX}px,${drag.y-drag.offsetY}px,0) rotate(1deg)`}}><div className={`${CARD} shadow-lg opacity-95`}><TaskContent task={drag.task} tasks={tasks} completedIds={completedIds}/></div></div>,document.body)}
  </div>;
}

export function FilterDialog({ initial }) {
  const { close } = useDialog();
  const [filters, setFilters] = useState(initial);
  const set = (key, value) => setFilters((f) => ({ ...f, [key]: value }));
  return <form className="flex min-h-0 flex-1 flex-col" onSubmit={(event) => { event.preventDefault(); close(filters); }}>
    <div className="space-y-4 p-5"><DialogField label="Zoeken"><Input autoFocus placeholder="Titel, omschrijving of label…" value={filters.query} onChange={(e) => set('query', e.target.value)}/></DialogField><Select label="Type" value={filters.type} onChange={(v) => set('type', v)} options={[{ value: 'all', label: 'Alle typen' }, ...options(TYPES)]}/><Select label="Prioriteit" value={filters.priority} onChange={(v) => set('priority', v)} options={[{ value: 'all', label: 'Alle prioriteiten' }, ...options(PRIORITIES)]}/></div>
    <DialogFooter><Button type="button" onClick={() => close()}>Annuleren</Button><Button type="submit" variant="default">Toepassen</Button></DialogFooter>
  </form>;
}
