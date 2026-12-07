import { useState } from 'react';
import { Icon } from 'stellar/ui';

export default function Comment({comment, compact = false}) {
  const [failed,setFailed]=useState(false);
  const author=comment.createdBy;
  return <div className="border-l border-border pl-3">
    <div className="flex flex-wrap items-center gap-2 text-[10px] text-muted-foreground">
      <span className="inline-flex items-center gap-1.5">
        {author?.avatarUrl&&!failed?<img src={author.avatarUrl} alt="" draggable={false} referrerPolicy="no-referrer" onError={()=>setFailed(true)} className="size-4 rounded-full"/>:<Icon name="User" size={13}/>}
        <span>{author?.login?`@${author.login}`:author?.name||'Gebruiker onbekend'}</span>
      </span>
      <time dateTime={comment.createdAt}>{new Date(comment.createdAt).toLocaleString('nl-NL')}</time>
    </div>
    <p className={`mt-1 whitespace-pre-wrap break-words ${compact?'text-xs':'text-sm'}`}>{comment.text}</p>
  </div>;
}
