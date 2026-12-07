import { useState } from 'react';
import { useExtension, useStellar } from 'stellar';
import { Button, Icon, Menu } from 'stellar/ui';
import Comment from './Comment.jsx';
import { STATUSES, PRIORITIES, TYPES } from '../../lib/constants.mjs';

const typeIcon={task:'FileText',bug:'Bug',idea:'Zap'};
const menuClass='stellar-tasks-menu w-72 max-w-[calc(100vw-24px)] [&_[data-menu-item][data-highlighted]]:bg-muted/35! [&_[data-menu-item][data-popup-open]]:bg-muted/35! [&_[data-menu-item]]:focus:bg-muted/35! [&_[data-menu-item]]:data-selected:bg-muted/25!';

export default function TaskMenu({id,trigger}) {
  const {call}=useExtension();const stellar=useStellar();
  const [task,setTask]=useState(null);const [tasks,setTasks]=useState([]);
  const [columns,setColumns]=useState(Object.entries(STATUSES).map(([id,name])=>({id,name,done:id==='done'})));
  const [busy,setBusy]=useState(false);const [error,setError]=useState('');
  const statuses=Object.fromEntries(columns.map((column)=>[column.id,column.name]));
  const doneIds=columns.filter((column)=>column.done).map((column)=>column.id);
  const pendingId=columns.find((column)=>column.id==='todo'&&!column.done)?.id || columns.find((column)=>!column.done)?.id;
  const children=tasks.filter((candidate)=>candidate.parentId===id);
  const load=async()=>{const board=await call('board');const current=board.tasks.find((candidate)=>candidate.id===id);if(!current)throw new Error('Deze taak bestaat niet meer.');setTask(current);setTasks(board.tasks);setColumns(board.columns);};
  const action=async(fn)=>{if(busy)return;setBusy(true);setError('');try{await fn();}catch(e){try{await load();}catch{/* preserve the original error */}setError(e.message);try{await call('reportError',{message:e.message});}catch{/* error remains visible in the menu */}}finally{setBusy(false);}};
  const change=async(patch)=>{setTask((old)=>({...old,...patch}));const updated=await call('update',{id,revision:task.revision,patch});setTask(updated);setTasks((old)=>old.map((candidate)=>candidate.id===id?updated:candidate));};
  const promptText=(field,title,label,value)=>action(async()=>{const text=await stellar.dialogs.prompt({title,label,value,confirm:'Opslaan'});if(text===undefined)return;await change({[field]:field==='labels'?[...new Set(text.split(',').map((item)=>item.trim()).filter(Boolean))]:text});});
  const choice=(field,values)=>Object.entries(values).map(([value,label])=>({label,selected:task?.[field]===value,disabled:busy||!task,keepOpen:true,onClick:()=>action(()=>change({[field]:value}))}));
  const items=[
    {custom:<div className="space-y-1 px-2 py-2"><div className="flex justify-between gap-2 text-[10px] text-muted-foreground"><span>{id}</span>{busy&&<span role="status">Opslaan…</span>}{task?.createdBy?.login&&<span>@{task.createdBy.login}</span>}</div><p className="break-words text-sm font-medium">{task?.title || 'Taak wijzigen'}</p></div>},
    ...(error?[{custom:<div role="alert" className="px-2 py-1 text-xs text-destructive">{error}<Button size="xs" onClick={()=>action(load)}>Herlaad</Button></div>}]:[]),
    {separator:true},
    {label:'Naam wijzigen',icon:'Pencil',disabled:busy||!task,onClick:()=>promptText('title','Naam wijzigen','Naam',task.title)},
    {label:'Status',icon:'CircleCheck',subtitle:statuses[task?.status],items:choice('status',statuses)},
    {label:'Type',icon:typeIcon[task?.type]||'FileText',subtitle:TYPES[task?.type],items:[{custom:<fieldset className="w-72 max-w-[calc(100vw-32px)] p-2"><legend className="text-xs text-muted-foreground">Type</legend><div className="mt-2 grid grid-cols-3 gap-1.5">{Object.entries(TYPES).map(([value,label])=><label key={value} className={`relative flex flex-col items-center gap-1.5 rounded-md border p-3 text-xs ${task?.type===value?'border-primary/50 bg-muted/40 text-foreground':'border-border/60 text-muted-foreground hover:bg-muted/20'} ${busy?'opacity-60':'cursor-pointer'}`}><input type="radio" name="task-type" value={value} checked={task?.type===value} disabled={busy||!task} onChange={()=>action(()=>change({type:value}))} className="peer absolute inset-0 z-10 size-full cursor-pointer opacity-0" aria-label={label}/><Icon name={typeIcon[value]} size={17}/>{label}<span className="pointer-events-none absolute inset-0 rounded-md peer-focus-visible:outline-2 peer-focus-visible:outline-ring"/></label>)}</div></fieldset>}]},
    {label:'Prioriteit',icon:'ArrowUpCircle',subtitle:PRIORITIES[task?.priority],items:choice('priority',PRIORITIES)},
    {label:'Labels',icon:'Tag',subtitle:task?.labels.join(', ')||'Toevoegen',items:[{label:'Labels wijzigen…',icon:'Pencil',disabled:busy||!task,onClick:()=>promptText('labels','Labels wijzigen','Labels, gescheiden door komma’s',task.labels.join(', '))},{label:'Alle labels verwijderen',icon:'X',disabled:busy||!task?.labels.length,keepOpen:true,onClick:()=>action(()=>change({labels:[]}))}]},
    {label:'Omschrijving',icon:'FileText',subtitle:task?.description?'Bewerken':'Toevoegen',items:[{label:'Omschrijving wijzigen…',icon:'Pencil',disabled:busy||!task,onClick:()=>promptText('description','Omschrijving wijzigen','Omschrijving',task.description)},{label:'Omschrijving verwijderen',icon:'X',disabled:busy||!task?.description,keepOpen:true,onClick:()=>action(()=>change({description:''}))}]},
    {label:'Bovenliggende taak',icon:'GitBranch',subtitle:task?.parentId||'Zelfstandig',items:[{label:'Zelfstandige taak',selected:!task?.parentId,disabled:busy||!task,keepOpen:true,onClick:()=>action(()=>change({parentId:null}))},...tasks.filter((candidate)=>candidate.id!==id).map((candidate)=>({label:`${candidate.id} · ${candidate.title}`,selected:task?.parentId===candidate.id,disabled:busy||!task,keepOpen:true,onClick:()=>action(()=>change({parentId:candidate.id}))}))]},
    {separator:true},
    {label:'Subtaken',icon:'CircleCheck',subtitle:`${children.filter((child)=>doneIds.includes(child.status)).length}/${children.length}`,items:[...children.map((child)=>({label:child.title,checked:doneIds.includes(child.status),keepOpen:true,disabled:busy||(doneIds.includes(child.status)?!pendingId:!doneIds.length),onClick:()=>action(async()=>{const updated=await call('update',{id:child.id,revision:child.revision,patch:{status:doneIds.includes(child.status)?pendingId:doneIds[0]}});setTasks((old)=>old.map((candidate)=>candidate.id===child.id?updated:candidate));})})),...(children.length?[{separator:true}]:[]),{label:'Subtaak toevoegen…',icon:'Plus',disabled:busy||!task,onClick:()=>action(async()=>{const title=await stellar.dialogs.prompt({title:'Subtaak toevoegen',label:'Naam',confirm:'Toevoegen'});if(!title)return;const child=await call('create',{title,parentId:id,status:pendingId||columns[0].id});setTasks((old)=>[...old,child]);})}]},
    {label:'Reacties',icon:'MessageSquare',subtitle:task?.comments.length?String(task.comments.length):'Toevoegen',items:[...((task?.comments.length)?[{custom:<div className="max-h-60 w-72 space-y-3 overflow-auto p-2">{task.comments.map((comment)=><Comment key={comment.id} comment={comment} compact/>)}</div>},{separator:true}]:[]),{label:'Reactie toevoegen…',icon:'Plus',disabled:busy||!task,onClick:()=>action(async()=>{const text=await stellar.dialogs.prompt({title:'Reactie toevoegen',label:'Reactie',confirm:'Toevoegen'});if(!text)return;setTask(await call('comment',{id,revision:task.revision,text}));})}]},
    {separator:true},
    {label:'Taak verwijderen',icon:'Trash2',destructive:true,disabled:busy||!task,onClick:()=>action(async()=>{if(await stellar.dialogs.confirm({title:'Taak verwijderen?',subtitle:'De taak en alle reacties worden verwijderd.',destructive:true}))await call('delete',{id,revision:task.revision});})},
  ];
  return <Menu align="left" maxHeight={650} className={menuClass} items={items.map((item)=>item.items?{...item,disabled:busy||!task}:item)} trigger={({open,toggle})=>trigger({open,toggle:()=>{if(!open){setBusy(true);setError('');load().catch((e)=>setError(e.message)).finally(()=>setBusy(false));}toggle();}})}/>;
}
