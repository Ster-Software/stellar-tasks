import { useCallback, useEffect, useState } from 'react';
import { useDialog, useExtension, useStellar } from 'stellar';
import { Button, DialogHeader, Icon, IconButton } from 'stellar/ui';
import { STATUSES, PRIORITIES, TYPES } from '../../lib/constants.mjs';
import TaskMenu from './TaskMenu.jsx';
import Comment from './Comment.jsx';

export default function TaskInfo({id}) {
  const {close}=useDialog();
  const {call,on}=useExtension();
  const stellar=useStellar();
  const [board,setBoard]=useState(null);
  const [error,setError]=useState('');
  const [busy,setBusy]=useState(false);
  const load=useCallback(async()=>{
    try{const data=await call('board');if(!data.tasks.some((task)=>task.id===id)){close();return;}setBoard(data);setError('');}
    catch(e){setError(e.message);}
  },[call,id,close]);
  useEffect(()=>{load();return on('changed',load);},[load,on]);
  const task=board?.tasks.find((candidate)=>candidate.id===id);
  const children=board?.tasks.filter((candidate)=>candidate.parentId===id)||[];
  const parent=board?.tasks.find((candidate)=>candidate.id===task?.parentId);
  const statuses=board?.statuses || STATUSES;
  const doneIds=board?.columns.filter((column)=>column.done).map((column)=>column.id) || ['done'];
  const pendingId=board?.columns.find((column)=>column.id==='todo')?.id || board?.columns.find((column)=>!column.done)?.id || board?.columns[0].id;
  const completed=children.filter((child)=>doneIds.includes(child.status)).length;
  const reply=async()=>{
    if(busy||!task)return;
    setBusy(true);setError('');
    try{
      const text=await stellar.dialogs.prompt({title:'Reactie toevoegen',label:'Reactie',confirm:'Reageren'});
      if(!text?.trim())return;
      const updated=await call('comment',{id,revision:task.revision,text});
      setBoard((old)=>({...old,tasks:old.tasks.map((candidate)=>candidate.id===id?updated:candidate)}));
    }catch(e){await load();setError(e.message);}
    finally{setBusy(false);}
  };
  const toggleChild=async(child,checked)=>{
    setBusy(true);setError('');
    setBoard((old)=>({...old,tasks:old.tasks.map((candidate)=>candidate.id===child.id?{...candidate,status:checked?doneIds[0]:pendingId}:candidate)}));
    try{await call('update',{id:child.id,revision:child.revision,patch:{status:checked?doneIds[0]:pendingId}});}catch(e){setError(e.message);await load();}
    finally{setBusy(false);}
  };
  return <div className="flex min-h-0 flex-1 flex-col">
    <DialogHeader title={task?.title || 'Taak'} subtitle={id} onClose={()=>close()} actions={<TaskMenu id={id} trigger={({toggle})=><IconButton icon="EllipsisHorizontal" title="Taak wijzigen" onClick={toggle}/>}/>}/>
    <div className="min-h-0 flex-1 space-y-6 overflow-auto px-4 pb-5 pt-4">
      {error && <div role="alert" className="text-xs text-destructive">{error}</div>}
      {task && <>
        <div className="flex flex-wrap gap-2 text-xs text-muted-foreground"><span className="rounded-full border border-border px-2 py-1">{TYPES[task.type]}</span><span className="rounded-full border border-border px-2 py-1">{statuses[task.status]}</span>{task.priority!=='none'&&<span className="rounded-full border border-border px-2 py-1">{PRIORITIES[task.priority]}</span>}{task.labels.map((label)=><span key={label} className="rounded-full border border-border px-2 py-1">{label}</span>)}</div>
        <section aria-label="Omschrijving"><h3 className="mb-2 flex items-center gap-2 text-sm font-medium"><Icon name="FileText" size={15}/>Omschrijving</h3><p className={`whitespace-pre-wrap break-words text-sm leading-relaxed ${task.description?'':'text-muted-foreground'}`}>{task.description || 'Nog geen omschrijving.'}</p></section>
        {parent && <div className="text-xs text-muted-foreground">Subtaak van {parent.id} · {parent.title}</div>}
        {children.length>0&&<section aria-label="Subtaken" className="space-y-3"><h3 className="flex items-center justify-between text-sm font-medium"><span>Subtaken</span><span className="text-xs text-muted-foreground">{completed}/{children.length}</span></h3>{children.map((child)=><label key={child.id} className="flex items-start gap-2 text-sm"><input type="checkbox" aria-label={child.title} checked={doneIds.includes(child.status)} disabled={busy || !doneIds.length} className="mt-0.5 accent-primary" onChange={(e)=>toggleChild(child,e.target.checked)}/><span className={doneIds.includes(child.status)?'text-muted-foreground line-through':''}>{child.title}</span></label>)}</section>}
        <section aria-label="Reacties" className="space-y-3 border-t border-border pt-4"><div className="flex items-center justify-between gap-2"><h3 className="flex items-center gap-2 text-sm font-medium"><Icon name="MessageSquare" size={15}/>Reacties <span className="text-xs font-normal text-muted-foreground">{task.comments.length || ''}</span></h3><Button size="xs" variant="ghost" disabled={busy} onClick={reply}><Icon name="Reply" size={13}/>Reageren</Button></div>{task.comments.length?task.comments.map((comment)=><Comment key={comment.id} comment={comment}/>):<p className="text-xs text-muted-foreground">Nog geen reacties.</p>}</section>
        <div className="flex items-center gap-2 border-t border-border pt-3 text-[11px] text-muted-foreground">{task.createdBy?.avatarUrl&&<img src={task.createdBy.avatarUrl} alt="" draggable={false} referrerPolicy="no-referrer" className="size-5 rounded-full"/>}<span>{task.createdBy?.login?`Aangemaakt door @${task.createdBy.login}`:'Maker onbekend'} · {new Date(task.createdAt).toLocaleDateString('nl-NL',{day:'numeric',month:'long',year:'numeric'})}</span></div>
      </>}
    </div>
  </div>;
}
