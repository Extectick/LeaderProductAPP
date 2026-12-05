import type {HelpLocalFile} from './components/HelpComposer';
import {withHelpClientContext} from './helpClientContextRuntime';
import {withHelpReaction} from './helpReactions';
import { useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { AppState, Platform } from 'react-native';
import { AuthContext } from '@/context/AuthContext';
import { API_BASE_URL } from '@/utils/config';
import { type ManagedSocketConnection } from '@/src/shared/socket/managedSocket';
import { acquireHelpAccount } from './helpAccountSync';
import type {HelpPending} from './helpDurableTypes';
import { dispatchHelpPending } from './helpOutbox';
import { useServerStatus } from '@/src/shared/network/useServerStatus';
import { HelpApiError, createHelpApi, loadHelpMedia, uploadHelpFiles, type HelpTicket, type HelpMessage, type HelpDetail, type HelpCreateInput, type HelpMessageInput, type HelpCloseInput, type HelpAttachment, type HelpMediaSource, type HelpFile } from './helpApi';
import { getHelpDraft, getHelpDrafts, setHelpDraft, helpClientId, readHelpPending, readLastCreatedOperation, subscribeHelpOutbox, saveHelpPending, removeHelpPending, sameHelpPayload } from './helpStorage';
import { cacheHelpPage, cacheHelpRead, cacheHelpSync, cacheHelpTickets, findCachedHelpDate, forgetHelpTicket, readCachedHelpDelta, readCachedHelpMessage, readCachedHelpRange, readCachedHelpRecord, readCachedHelpTicket, readCachedHelpTickets, saveHelpViewport } from './helpHistory';
import { initialHelpPosition, reconcileHelpWindow, trimHelpWindow, validHelpAnchor } from './helpHistoryModel';
import type { HelpHistoryPage, HelpNavigationTarget, HelpViewportAnchor } from './helpHistoryTypes';
import {helpConnectionPhase,isHelpConnectionIssue,type HelpConnectionSnapshot} from './helpConnectionState';
import {updateHelpTypingUsers,type HelpTypingUser,type HelpTypingEvent} from './helpTypingModel';
import {mergeHelpReadState,readableHelpSequence} from './helpReadSequence';
import { helpLocalDayBounds } from './helpDateNavigation';
import {helpListCacheKey,helpViewCache,rememberHelpWindow,forgetHelpView,shareHelpItems} from './helpViewCache';
import {helpDevEvent} from './helpDiagnostics';
import {helpOpeningStorage} from './helpOpeningStorage';
const isAccessRevoked=(error:unknown)=>error instanceof HelpApiError&&([401,403].includes(error.status)||(error.status===404&&!['HELP_MESSAGE_NOT_FOUND','HELP_DATE_MESSAGE_NOT_FOUND'].includes(error.code??'')));

function detailPage(detail:HelpDetail):HelpHistoryPage {
  const first=detail.messages[0]?.sequence,last=detail.messages.at(-1)?.sequence;
  return {messages:detail.messages,nextCursor:detail.nextCursor??null,olderCursor:detail.olderCursor??first??null,newerCursor:detail.newerCursor??last??null,
    hasOlder:detail.hasOlder??detail.messages.length>=100,hasNewer:detail.hasNewer??false,lastReadSequence:detail.lastReadSequence??detail.ticket.lastReadSequence??0,
    firstUnreadSequence:detail.firstUnreadSequence??null,lastSequence:detail.lastSequence??detail.ticket.lastSequence??last??0,eventCursor:detail.eventCursor??0,snapshotCursor:detail.snapshotCursor??detail.eventCursor??0};
}

export function mergeHelpMessages(older: HelpMessage[], incoming: HelpMessage[]) {
  const byId = new Map(older.map((m) => [m.id, m]));
  incoming.forEach((m) => byId.set(m.id, m));
  return [...byId.values()].sort((a, b) => a.sequence - b.sequence);
}
export function useHelpService(isFocused = true) {
  const auth = useContext(AuthContext);
  const userId = Number(auth?.profile?.id || 0);
  const helpApi = useMemo(()=>createHelpApi(userId),[userId]);
  const server = useServerStatus();
  const identity = `${API_BASE_URL}:${userId}:${auth?.isAuthenticated}`;
  const [tickets, setTickets] = useState<HelpTicket[]>(()=>helpViewCache(identity).lists.get(helpListCacheKey('OPEN','mine'))??[]);
  const [selectedTicket, setSelectedTicket] = useState<HelpTicket | null>(null);
  const [messages, setMessages] = useState<HelpMessage[]>([]);
  const messagesRef=useRef<HelpMessage[]>([]);messagesRef.current=messages;
  const selectedRef=useRef<HelpTicket|null>(null);selectedRef.current=selectedTicket;
  const [hasOlder,setHasOlder]=useState(false),[hasNewer,setHasNewer]=useState(false);
  const [loadingOlder,setLoadingOlder]=useState(false),[loadingNewer,setLoadingNewer]=useState(false);
  const [navigationTarget,setNavigationTarget]=useState<HelpNavigationTarget|null>(null);
  const [firstUnreadSequence,setFirstUnreadSequence]=useState<number|null>(null);
  const viewport=useRef<HelpViewportAnchor|null>(null),pageRef=useRef<HelpHistoryPage|null>(null),navigationKey=useRef(0);
  const viewportRevision=useRef(0),interactionRevision=useRef(0),windowRevision=useRef(0);
  const committedJobs=useRef(new Map<number,Promise<void>>()),committedAgain=useRef(new Map<number,Set<number>|null>());
  const committedAccessRevision=useRef(new Map<number,number>());
  const committedRef=useRef<(id:number,changedMessageIds?:readonly number[])=>Promise<void>>(async()=>{});
  const cancelNavigation=useCallback(()=>{++interactionRevision.current;},[]);
  const pendingTrim=useRef<'older'|'newer'|null>(null);
  const paging=useRef({older:false,newer:false}),readSequence=useRef(0),reading=useRef<string|null>(null);
  const pendingRead=useRef<{sequence:number;member:boolean}|null>(null);
  const replaying=useRef<Promise<void>|null>(null),queuedReplay=useRef(false);
  const navigateLatest=useRef<()=>Promise<void>>(async()=>{});
  const [loading, setLoading] = useState(()=>!tickets.length);
  const [listLoading,setListLoading] = useState(()=>!tickets.length);
  const [listError,setListError] = useState<string|null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [canManage, setCanManage] = useState(false);
  const [aiEnabled,setAiEnabled]=useState(false);
  const [connected, setConnected] = useState(false);
  const [connectionState,setConnectionState]=useState<HelpConnectionSnapshot>({transport:'connecting',sync:'idle'});
  const [connectionIssue,setConnectionIssue]=useState(false);
  const [hasMore, setHasMore] = useState(false);
  const [pendingCount, setPendingCount] = useState(0);
  const [pendingMessages,setPendingMessages]=useState<HelpPending[]>([]);
  const [lastCreatedOperation,setLastCreatedOperation]=useState<Awaited<ReturnType<typeof readLastCreatedOperation>>>(null);
  const [typingByTicket, setTyping] = useState<Record<number, HelpTypingUser[]>>({});
  const identityRef = useRef(identity); identityRef.current = identity;
  const viewIdentity = useRef(identity);
  const mounted = useRef(true);
  const focusedRef = useRef(isFocused); focusedRef.current = isFocused;
  const previousFocus = useRef(isFocused);
  const canRead = useCallback(() => focusedRef.current && (Platform.OS === 'web'
    ? typeof document !== 'undefined' && document.visibilityState === 'visible'
    : AppState.currentState === 'active'), []);
  const accountConnection=useRef<ReturnType<typeof acquireHelpAccount>|null>(null);
  const socketRef = useRef<ManagedSocketConnection | null>(null);
  const activeId = useRef<number | null>(null);
  const listFilter = useRef({ status: 'OPEN', scope: 'mine', query: '', cursor: null as string | number | null });
  const ticketsRef = useRef(tickets); ticketsRef.current = tickets;
  const listGeneration = useRef(0), detailGeneration = useRef(0);
  const mutationGeneration = useRef(0);
  const operation = useRef<string | null>(null);
  const media = useRef(new Map<string, Promise<HelpMediaSource>>());
  const typingTimers = useRef(new Map<string, ReturnType<typeof setTimeout>>());
  const liveTicketRefresh = useRef<(id: number)=>Promise<void>>(async()=>{});
  const revokeTicketRef = useRef<(id:number)=>Promise<void>>(async()=>{});
  const current = useCallback((scope: string) => mounted.current && identityRef.current === scope, []);
  const report = useCallback((e: unknown) => {if(isHelpConnectionIssue(e)){setConnectionIssue(true);return;}setError(e instanceof Error ? e.message : 'Не удалось выполнить действие');}, []);
  const reactionWork=useRef(new Map<string,{targets:Map<string,{mine:boolean;revision:number}>;chain:Promise<unknown>;base:HelpMessage['reactions']}>());
  const reactionRevision=useRef(0);
  const updateMessages=useCallback((next:HelpMessage[])=>{
    let originals:Map<number,HelpMessage>|undefined;
    const overlaid=next.map(message=>{
      if(!message.replyTo&&message.replyToId){
        // Most stream updates need no quote repair. Build the lookup only when
        // needed, preserving next-window precedence and forward references.
        if(!originals){originals=new Map();for(const source of messagesRef.current)originals.set(source.id,source);for(const source of next)originals.set(source.id,source);}
        const source=originals.get(message.replyToId);if(source&&source.ticketId===message.ticketId)message={...message,replyTo:{id:source.id,text:source.text,author:source.author,attachments:source.attachments}};
      }
      const work=reactionWork.current.get(identity+':'+message.ticketId+':'+message.id);
      if(!work)return message;
      for(const [emoji,target] of work.targets)message=withHelpReaction(message,emoji,target.mine,userId);
      return message;
    });
    const shared=shareHelpItems(messagesRef.current,overlaid);messagesRef.current=shared;setMessages(shared);
  },[identity,userId]);
  const issueNavigation=useCallback((target:Omit<HelpNavigationTarget,'key'>)=>setNavigationTarget({...target,key:++navigationKey.current}),[]);
  const applyPage=useCallback((page:HelpHistoryPage,mode:'replace'|'older'|'newer'='replace')=>{
    ++windowRevision.current;
    const old=pageRef.current,merged=mode==='replace'?page.messages:mergeHelpMessages(messagesRef.current,page.messages);
    // Equal-length prepend+trim can defeat FlashList's visible-position maintenance.
    // Keep this response intact; a fresh settled viewport trims and explicitly restores its anchor.
    pendingTrim.current=merged.length>600?(mode==='older'?'older':'newer'):null;
    updateMessages(merged);
    pageRef.current={...page,messages:[],hasOlder:mode==='newer'?(old?.hasOlder??false):page.hasOlder,hasNewer:mode==='older'?(old?.hasNewer??false):page.hasNewer};
    setHasOlder(pageRef.current.hasOlder);setHasNewer(pageRef.current.hasNewer);readSequence.current=Math.max(readSequence.current,page.lastReadSequence);
  },[updateMessages]);
  const persistPage=useCallback(async(ticket:HelpTicket,page:HelpHistoryPage)=>{
    try{
      await cacheHelpPage(userId,ticket,page);
      // A newer replay may already have edited/deleted these IDs while this page was in flight.
      if(page.messages.length)page.messages=await readCachedHelpRange(userId,ticket.id,page.messages[0].sequence,page.messages.at(-1)!.sequence,page.messages.length);
    }catch(e){report(e);}
  },[userId,report]);

  const applyDetail = useCallback((detail: HelpDetail, merge = false) => {
    detail={...detail,ticket:mergeHelpReadState(detail.ticket,selectedRef.current)};
    setTickets((old) => {
      const mine=detail.ticket.ownerId===userId||detail.ticket.members.some(member=>member.userId===userId);
      const included=detail.ticket.status === listFilter.current.status && (listFilter.current.scope==='queue'||mine) && (!listFilter.current.query || old.some(t=>t.id===detail.ticket.id));
      const list=old.flatMap(ticket=>ticket.id===detail.ticket.id ? included ? [mergeHelpReadState(detail.ticket,ticket)] : [] : [ticket]);
      if(included&&!old.some(ticket=>ticket.id===detail.ticket.id))list.push(detail.ticket);
      return shareHelpItems(old,list);
    });
    if (activeId.current === detail.ticket.id) {
      const ticket=shareHelpItems(selectedRef.current?[selectedRef.current]:[],[detail.ticket])[0];
      selectedRef.current=ticket;setSelectedTicket(ticket);
      if(merge){if(detail.messages.length){++windowRevision.current;updateMessages(reconcileHelpWindow(messagesRef.current,detail.messages,[],false));}}
      else applyPage(detailPage(detail));
    }
  }, [applyPage,updateMessages,userId]);
  const rememberActive=useCallback(()=>{
    if(viewIdentity.current!==identity)return;
    const ticket=selectedRef.current,page=pageRef.current;if(!ticket||!page)return;
    const unread=page.firstUnreadSequence && page.firstUnreadSequence>readSequence.current ? page.firstUnreadSequence : null;
    rememberHelpWindow(identity,{ticket,page:{...page,messages:messagesRef.current,lastReadSequence:readSequence.current,firstUnreadSequence:unread},anchor:viewport.current});
  },[identity]);
  useEffect(()=>{if(viewIdentity.current!==identity)return;const key=helpListCacheKey(listFilter.current.status,listFilter.current.scope,listFilter.current.query);helpViewCache(identity).lists.set(key,tickets);},[identity,tickets]);
  useEffect(()=>{rememberActive();},[rememberActive,selectedTicket,messages,hasOlder,hasNewer]);
  const loadTickets = useCallback(async (status = 'OPEN', scope = 'mine', append = false, query?: string, background = false) => {
    if (!userId || !auth?.isAuthenticated) return;
    const generation = ++listGeneration.current, account = identity, mutation = mutationGeneration.current;
    const cursor = append ? listFilter.current.cursor : null;
    const search = query ?? (append || background ? listFilter.current.query : '');
    const previous = ticketsRef.current;
    listFilter.current = { status, scope, cursor, query: search };
    const memory=helpViewCache(identity).lists.get(helpListCacheKey(status,scope,search));
    if(!append&&memory){const rows=memory.map(ticket=>mergeHelpReadState(ticket,selectedRef.current));ticketsRef.current=rows;setTickets(rows);}
    setListLoading(!background);
    if (!background) { setListError(null); if(activeId.current===null)setLoading(true); setError(null); }
    let networkApplied=false;
    try {
      // Disk and network race; a late disk read can never overwrite a server page.
      if(!append&&!background&&!previous.length){
        void readCachedHelpTickets(userId).then(cached=>{
          if(!networkApplied&&current(account)&&generation===listGeneration.current&&mutation===mutationGeneration.current){const rows=cached.filter(ticket=>ticket.status===status&&(scope==='queue'||ticket.ownerId===userId||ticket.members.some(member=>member.userId===userId))&&(!search||ticket.title.toLocaleLowerCase().includes(search.toLocaleLowerCase())));setTickets(old=>shareHelpItems(old,rows.map(ticket=>mergeHelpReadState(mergeHelpReadState(ticket,selectedRef.current),old.find(known=>known.id===ticket.id)))));}
        }).catch(()=>{});
      }
      const result = await helpApi.list(status, scope, cursor ?? undefined, search);
      // Refresh the whole loaded window, not just page one. Keep rows in the UI's frozen order.
      while (background && result.nextCursor && result.tickets.length < previous.length) {
        const page = await helpApi.list(status, scope, result.nextCursor, search);
        result.tickets.push(...page.tickets); result.nextCursor = page.nextCursor;
      }
      if (background && !search) {
        const known = new Set(result.tickets.map(t=>t.id));
        // A recently active older ticket can displace the window's last row. Recheck that
        // row's ACL/status before retaining it; never keep stale data after revoked access.
        const missing=previous.filter(t=>!known.has(t.id)),displaced:HelpTicket[]=[];
        for(let start=0;start<missing.length;start+=200){
          if(!current(account)||generation!==listGeneration.current)return;
          const ids=missing.slice(start,start+200).map(ticket=>ticket.id);
          let summaries:HelpTicket[];
          try{summaries=(await helpApi.summaries(ids)).tickets;}
          catch(error){
            // Older API installations can coexist with a newer app during rollout.
            // Keep that fallback bounded instead of flooding the connection pool.
            if(!(error instanceof HelpApiError)||error.status!==404)throw error;
            summaries=[];
            for(let offset=0;offset<ids.length;offset+=4){
              if(!current(account)||generation!==listGeneration.current)return;
              const batch=await Promise.all(ids.slice(offset,offset+4).map(async id=>{
                try{return (await helpApi.detail(id)).ticket;}
                catch(error){if(isAccessRevoked(error))return null;throw error;}
              }));
              summaries.push(...batch.filter((ticket):ticket is HelpTicket=>ticket!==null));
            }
          }
          if(!current(account)||generation!==listGeneration.current)return;
          const allowed=new Set(summaries.map(ticket=>ticket.id));
          await Promise.all(ids.filter(id=>!allowed.has(id)).map(id=>revokeTicketRef.current(id)));
          displaced.push(...summaries);
        }
        result.tickets.push(...displaced.filter((t):t is HelpTicket=>!!t && t.status===status && (scope==='queue'||t.members.some(m=>m.userId===userId))));
      }
      if (!current(account) || generation !== listGeneration.current || mutation !== mutationGeneration.current) return;
      networkApplied=true;setListError(null);
      if(!background&&activeId.current===null)setError(null);
      setConnectionIssue(false);listFilter.current.cursor = result.nextCursor; setHasMore(!!result.nextCursor);
      setTickets((old) => {
        const known=new Map(old.map(ticket=>[ticket.id,ticket]));
        const rows=result.tickets.map(ticket=>mergeHelpReadState(mergeHelpReadState(ticket,selectedRef.current),known.get(ticket.id)));
        return shareHelpItems(old,append?[...new Map([...old,...rows].map(ticket=>[ticket.id,ticket])).values()]:rows);
      });
      void cacheHelpTickets(userId,result.tickets).catch(report);
    } catch (e) { if (current(account) && generation === listGeneration.current) { setListError(isHelpConnectionIssue(e)?'Не удалось загрузить обращения. Проверьте подключение.':'Не удалось загрузить обращения. Попробуйте ещё раз.'); report(e); if (e instanceof HelpApiError && [401,403].includes(e.status)) {networkApplied=true;setTickets([]);} } }
    finally { if (current(account) && generation === listGeneration.current) {setListLoading(false);if(activeId.current===null)setLoading(false);} }
  }, [userId, auth?.isAuthenticated, identity, current, report]);
  const clearSelection=useCallback((preserveError=false)=>{
    rememberActive();
    ++windowRevision.current;++detailGeneration.current;activeId.current=null;selectedRef.current=null;setSelectedTicket(null);updateMessages([]);
    viewport.current=null;pageRef.current=null;pendingTrim.current=null;readSequence.current=0;pendingRead.current=null;paging.current={older:false,newer:false};
    setHasOlder(false);setHasNewer(false);setLoadingOlder(false);setLoadingNewer(false);setNavigationTarget(null);setFirstUnreadSequence(null);setLoading(false);
    if(!preserveError)setError(null);
  },[updateMessages,rememberActive]);
  const revokeTicket=useCallback(async(id:number)=>{
    if(!current(identity))return;
    committedAccessRevision.current.set(id,(committedAccessRevision.current.get(id)??0)+1);
    if(activeId.current===id)clearSelection(true);forgetHelpView(identity,id);
    await forgetHelpTicket(userId,id).catch(error=>{if(current(identity))report(error);});
    if(current(identity))setTickets(old=>old.filter(ticket=>ticket.id!==id));
  },[userId,identity,clearSelection,report,current]);
  revokeTicketRef.current=revokeTicket;
  const openingDetails=useRef(new Map<string,Promise<HelpDetail>>());
  const openingDetail=useCallback((id:number)=>{
    const key=identity+':'+id,existing=openingDetails.current.get(key);if(existing)return existing;
    const work=helpApi.detail(id).finally(()=>{if(openingDetails.current.get(key)===work)openingDetails.current.delete(key);});
    openingDetails.current.set(key,work);return work;
  },[identity,helpApi]);
  const warming=useRef(new Map<string,Promise<void>>());
  const warmLocalTicket=useCallback((id:number)=>{
    if(!userId||!auth?.isAuthenticated||helpViewCache(identity).windows.has(id))return Promise.resolve();
    const key=identity+':'+id,existing=warming.current.get(key);if(existing)return existing;
    const accessRevision=committedAccessRevision.current.get(id)??0;
    const startedAt=Date.now();
    const valid=()=>current(identity)&&accessRevision===(committedAccessRevision.current.get(id)??0);
    const read=()=>readCachedHelpTicket(userId,id,record=>initialHelpPosition(record.anchor,record.firstUnreadSequence).sequence);
    const work=read().then(async cached=>{
      if(!valid())return;
      // Prepare missing history while its row is visible, not after the user
      // has watched the entrance. Snapshot reads never send read receipts.
      if(!cached?.page&&server.isReachable&&focusedRef.current&&(activeId.current===null||activeId.current===id)){
        const detail=await openingDetail(id);if(!valid())return;
        await cacheHelpPage(userId,detail.ticket,detailPage(detail));if(!valid())return;
        cached=await read();if(!valid())return;
        if(!cached?.page){
          const position=initialHelpPosition(cached?.record.anchor??null,detail.firstUnreadSequence??null);
          if(position.sequence){
            const page=await helpApi.messages(id,{around:position.sequence});if(!valid())return;
            await cacheHelpPage(userId,detail.ticket,page);if(!valid())return;cached=await read();
          }
        }
      }
      if(!valid()||!cached?.page||helpViewCache(identity).windows.has(id))return;
      rememberHelpWindow(identity,{ticket:cached.record.ticket,page:cached.page,anchor:cached.record.anchor});
      helpDevEvent('chat.cache.prepared',{ticketId:id,source:'sqlite',elapsedMs:Date.now()-startedAt,rows:cached.page.messages.length});
    }).catch(async error=>{if(valid()&&isAccessRevoked(error))await revokeTicket(id);}).finally(()=>{if(warming.current.get(key)===work)warming.current.delete(key);});
    warming.current.set(key,work);return work;
  },[identity,userId,current,auth?.isAuthenticated,server.isReachable,openingDetail,helpApi,revokeTicket]);
  useEffect(()=>{
    if(!isFocused||selectedTicket||!tickets.length)return;
    let cancelled=false;
    // Bounded sequential preparation, independent of list loading/selection.
    const timer=setTimeout(()=>{void(async()=>{
      for(const ticket of tickets.slice(0,6)){
        if(cancelled||activeId.current!==null)return;
        await warmLocalTicket(ticket.id);
      }
    })();},0);
    return()=>{cancelled=true;clearTimeout(timer);};
  },[isFocused,selectedTicket,tickets,warmLocalTicket]);
  const openTicket=useCallback(async(id:number,explicit?:{messageId?:number;sequence?:number},options?:{deferNetworkUntil:Promise<boolean>})=>{
    const openedAt=Date.now();
    const traceData=(source:string)=>helpDevEvent('chat.open.cache',{ticketId:id,source,elapsedMs:Date.now()-openedAt,openedAt});
    const account=identity,generation=++detailGeneration.current;
    rememberActive();
    const hot=helpViewCache(identity).windows.get(id);
    const summary=ticketsRef.current.find(ticket=>ticket.id===id)??null;
    ++windowRevision.current;activeId.current=id;selectedRef.current=summary;setSelectedTicket(summary);updateMessages([]);pageRef.current=null;viewport.current=null;
    readSequence.current=0;pendingRead.current=null;setLoading(true);setError(null);setNavigationTarget(null);setFirstUnreadSequence(null);
    setHasOlder(false);setHasNewer(false);setLoadingOlder(false);setLoadingNewer(false);paging.current={older:false,newer:false};
    let fallbackDetail:HelpDetail|undefined;
    const valid=()=>current(account)&&generation===detailGeneration.current&&activeId.current===id;
    const networkReady=async()=> (!options||await options.deferNetworkUntil)&&valid();
    const refreshInBackground=()=>{
      void networkReady().then(ready=>{if(ready)return liveTicketRefresh.current(id);}).catch(error=>{if(valid())report(error);});
    };
    const hotPosition=hot?initialHelpPosition(hot.anchor,hot.page.firstUnreadSequence,explicit):null;
    if(hot&&hotPosition&&(!hotPosition.sequence||hot.page.messages.some(message=>message.sequence===hotPosition.sequence))&&(!hotPosition.messageId||hot.page.messages.some(message=>message.id===hotPosition.messageId))){
      selectedRef.current=hot.ticket;setSelectedTicket(hot.ticket);viewport.current=hot.anchor;applyPage(hot.page);
      setFirstUnreadSequence(hot.page.firstUnreadSequence);issueNavigation(hotPosition);setLoading(false);
      socketRef.current?.getSocket()?.emit('help:subscribe',{ticketId:id});refreshInBackground();
      traceData('memory');
      return {ticket:hot.ticket,...hot.page};
    }
    let localDetail:HelpDetail|undefined,serverApplied=false;
    let anchor:HelpViewportAnchor|null=null;
    const installLocal=(cached:Awaited<ReturnType<typeof readCachedHelpTicket>>)=>{
      if(!cached||!valid()||serverApplied||localDetail)return;
      anchor=cached.record.anchor;
      const page=cached.page;
      if(!page||explicit?.messageId&&!page.messages.some(message=>message.id===explicit.messageId)||explicit?.sequence&&!page.messages.some(message=>message.sequence===explicit.sequence))return;
      viewport.current=anchor;selectedRef.current=cached.record.ticket;setSelectedTicket(cached.record.ticket);
      applyPage(page);setFirstUnreadSequence(cached.record.firstUnreadSequence);
      issueNavigation(initialHelpPosition(anchor,cached.record.firstUnreadSequence,explicit));setLoading(false);
      localDetail={ticket:cached.record.ticket,...page};
      rememberActive();
      socketRef.current?.getSocket()?.emit('help:subscribe',{ticketId:id});refreshInBackground();traceData('sqlite');
    };
    try{
      // A busy reader may trigger a server fallback, but its eventual local
      // snapshot still wins until a server window is actually installed.
      const storageBudget=server.isReachable?180:1500;
      const disk=readCachedHelpTicket(userId,id,record=>initialHelpPosition(record.anchor,record.firstUnreadSequence,explicit).sequence).then(cached=>{installLocal(cached);return cached;}).catch(()=>null);
      await helpOpeningStorage(disk,null,storageBudget);if(!valid())return;
      if(localDetail)return localDetail;
      // Only quiet reconciliation waits for entry. A missing initial window
      // must be fetched during the animation, sharing any row preparation.
      const detail=await openingDetail(id);if(!valid())return;fallbackDetail=detail;
      const pendingStorage:Promise<void>[]=[];
      const persistOpening=(page:HelpHistoryPage)=>{
        // Opening can show a server snapshot immediately. Do not mutate that
        // page when storage finishes; versioned replay reconciles it below.
        const work=cacheHelpPage(userId,detail.ticket,page).catch(error=>{if(valid())report(error);});pendingStorage.push(work);
      };
      const tail=detailPage(detail);persistOpening(tail);
      if(localDetail){
        void Promise.all(pendingStorage).then(()=>{if(valid())return committedRef.current(id);}).catch(error=>{if(valid())report(error);});
        return localDetail;
      }
      const position=initialHelpPosition(anchor,tail.firstUnreadSequence,explicit);let page=tail;
      if(position.kind!=='latest'){
        const target=position.sequence;
        const found=target?tail.messages.some(message=>message.sequence===target):tail.messages.some(message=>message.id===position.messageId);
        if(!found)page=await helpApi.messages(id,position.messageId&&!target?{aroundMessageId:position.messageId}:{around:target});
      }
      if(!valid())return;if(page!==tail)persistOpening(page);
      // A disk result arriving during the around-message request also retains
      // its anchor. Reconcile committed rows without a second navigation.
      if(!localDetail){serverApplied=true;applyDetail({...detail,...page});setFirstUnreadSequence(tail.firstUnreadSequence);issueNavigation(position);}
      socketRef.current?.getSocket()?.emit('help:subscribe',{ticketId:id});
      // A slow commit is allowed to finish, but must not hold navigation or
      // replace the mounted window after the reader has moved to another chat.
      void Promise.all(pendingStorage).then(async()=>{
        // Apply already committed edits/tombstones even if the next network sync
        // fails. This refreshes the installed window without issuing navigation.
        if(valid())await committedRef.current(id);
        if(await networkReady())await liveTicketRefresh.current(id);
      }).catch(error=>{if(valid())report(error);});
      if(!localDetail)traceData('network');
      return localDetail??{...detail,messages:page.messages};
    }catch(e){if(valid()){report(e);if(isAccessRevoked(e)){await revokeTicket(id);throw e;}if(localDetail)return localDetail;if(e instanceof HelpApiError&&e.code==='HELP_MESSAGE_NOT_FOUND'&&fallbackDetail){serverApplied=true;applyDetail(fallbackDetail);issueNavigation({kind:'latest',animate:false});return fallbackDetail;}clearSelection(true);throw e;}return undefined;}
    finally{if(valid())setLoading(false);}
  },[identity,userId,current,helpApi,openingDetail,updateMessages,applyDetail,applyPage,issueNavigation,report,revokeTicket,clearSelection,rememberActive,server.isReachable]);
  const loadPage=useCallback(async(direction:'older'|'newer')=>{
    const id=activeId.current,account=identity,generation=detailGeneration.current,old=messagesRef.current;
    if(!id||!old.length||paging.current[direction]||!(direction==='older'?pageRef.current?.hasOlder:pageRef.current?.hasNewer))return;
    paging.current[direction]=true;(direction==='older'?setLoadingOlder:setLoadingNewer)(true);
    try{
      const boundary=direction==='older'?old[0].sequence:old.at(-1)!.sequence;
      const cached=await readCachedHelpTicket(userId,id,direction==='older'?boundary-1:boundary+1).catch(()=>null);
      if(!current(account)||generation!==detailGeneration.current)return;
      if(cached?.page){
        const available=cached.page.messages.filter(message=>direction==='older'?message.sequence<boundary:message.sequence>boundary);
        if(available.length){applyPage({...cached.page,messages:available},direction);if(!server.isReachable)return;}
      }
      const page=await helpApi.messages(id,direction==='older'?{before:old[0].sequence}:{after:old.at(-1)!.sequence});
      if(!current(account)||generation!==detailGeneration.current||activeId.current!==id)return;
      if(selectedRef.current)await persistPage(selectedRef.current,page);
      if(!current(account)||generation!==detailGeneration.current)return;applyPage(page,direction);
    }catch(e){if(current(account)&&generation===detailGeneration.current){report(e);if(isAccessRevoked(e))await revokeTicket(id);}}
    finally{if(current(account)&&generation===detailGeneration.current){paging.current[direction]=false;(direction==='older'?setLoadingOlder:setLoadingNewer)(false);}}
  },[identity,userId,current,helpApi,persistPage,applyPage,report,revokeTicket,server.isReachable]);
  const readCommittedTicket=useCallback((id:number,changedMessageIds?:readonly number[]):Promise<void>=>{
    // null means a full repair. It dominates incremental notices, including
    // notices arriving while a previous snapshot is still being read.
    const previous=committedAgain.current.get(id);
    const hints=changedMessageIds===undefined||previous===null?null:new Set([...(previous??[]),...changedMessageIds]);
    committedAgain.current.set(id,hints&&hints.size<=200?hints:null);
    const existing=committedJobs.current.get(id);if(existing)return existing;
    const account=identity;
    const work=(async()=>{
      do{
        const hinted=committedAgain.current.get(id)??null;
        committedAgain.current.delete(id);
        const generation=detailGeneration.current,revision=windowRevision.current,accessRevision=committedAccessRevision.current.get(id)??0;
        // Outbox visibility must not depend on a downloaded history snapshot.
        const pending=await readHelpPending(userId);if(!current(account))return;
        setPendingMessages(previous=>!previous.length&&!pending.length?previous:pending);setPendingCount(pending.length);
        const delta=hinted?await readCachedHelpDelta(userId,id,[...hinted]):null;
        const record=hinted?delta?.record:await readCachedHelpRecord(userId,id);
        if(!current(account)||!record)return;
        if(accessRevision!==(committedAccessRevision.current.get(id)??0))continue;
        const selected=activeId.current===id;
        // Opening/navigation owns its page. A background replay may update it
        // only after that page is installed, and only while its window is current.
        if(selected&&(!pageRef.current||!selectedRef.current||generation!==detailGeneration.current||revision!==windowRevision.current))continue;
        if(selected&&(record.lastSequence<(pageRef.current?.lastSequence??0)||record.snapshotCursor<(pageRef.current?.snapshotCursor??0)))continue;
        if(!selected){
          applyDetail({ticket:record.ticket,messages:[]},true);
          const hot=helpViewCache(identity).windows.get(id);if(hot)hot.ticket=record.ticket;
          continue;
        }
        const shown=messagesRef.current,following=viewport.current?.atLatest===true&&!pageRef.current?.hasNewer;
        let complete=true,nextMessages:HelpMessage[]|null=null;
        if(delta){
          const known=new Set(shown.map(message=>message.id));
          const appended=following?delta.messages.filter(message=>!known.has(message.id)&&message.sequence>(shown.at(-1)?.sequence??0)).sort((a,b)=>a.sequence-b.sequence):[];
          // A row hint cannot prove what lies between the visible tail and a
          // later insertion. Repair that range from disk rather than bridge it.
          let expected=(shown.at(-1)?.sequence??0)+1;
          if(appended.some(message=>message.sequence!==expected++)){committedAgain.current.set(id,null);continue;}
          if(delta.messages.length||delta.deletedMessageIds.length)nextMessages=reconcileHelpWindow(shown,delta.messages,delta.deletedMessageIds,following);
        }else{
          const from=shown[0]?.sequence??1,to=following?record.lastSequence:shown.at(-1)?.sequence??record.lastSequence;
          const limit=Math.max(1000,shown.length+1);
          const rows=await readCachedHelpRange(userId,id,from,to,limit);
          if(!current(account)||activeId.current!==id||generation!==detailGeneration.current||revision!==windowRevision.current||accessRevision!==(committedAccessRevision.current.get(id)??0))continue;
          const covered=record.ranges?.some(range=>range.from<=from&&(range.throughSequence??range.to)>=to);
          // A partial disk window cannot prove deletion or bridge unloaded gaps.
          complete=Boolean(covered&&(rows.length<limit||(rows.at(-1)?.sequence??0)>=to));
          const stillFollowing=viewport.current?.atLatest===true&&!pageRef.current?.hasNewer;
          const eligible=following&&!stillFollowing?rows.filter(message=>message.sequence<=(shown.at(-1)?.sequence??0)):rows;
          nextMessages=complete||record.lastSequence===0?eligible:reconcileHelpWindow(shown,eligible,[],false);
        }
        // Commit status and its history together. Closing the dock before the
        // async row read finishes creates a transient layout without the rating.
        applyDetail({ticket:record.ticket,messages:[]},true);
        if(nextMessages){++windowRevision.current;updateMessages(nextMessages);}
        readSequence.current=Math.max(readSequence.current,record.lastReadSequence);
        const stillAtTail=following&&viewport.current?.atLatest===true;
        if(pageRef.current){pageRef.current={...pageRef.current,lastSequence:record.lastSequence,lastReadSequence:readSequence.current,snapshotCursor:Math.max(pageRef.current.snapshotCursor??0,record.snapshotCursor),eventCursor:Math.max(pageRef.current.eventCursor,record.syncCursor),hasNewer:(!stillAtTail||!complete)&&record.lastSequence>(messagesRef.current.at(-1)?.sequence??0)};setHasNewer(pageRef.current.hasNewer);}
        rememberActive();
      }while(committedAgain.current.has(id)&&current(account));
    })();
    committedJobs.current.set(id,work);
    void work.finally(()=>{
      if(committedJobs.current.get(id)!==work)return;
      committedJobs.current.delete(id);
      // A notice can arrive between the final loop check and promise cleanup.
      if(current(account)&&committedAgain.current.has(id)){const next=committedAgain.current.get(id);void committedRef.current(id,next?[...next]:undefined).catch(report);}
    }).catch(()=>{});
    return work;
  },[identity,userId,current,applyDetail,updateMessages,rememberActive,report]);
  committedRef.current=readCommittedTicket;
  const syncTicket=useCallback(async(id:number)=>{await accountConnection.current?.syncTicket(id);await readCommittedTicket(id);},[readCommittedTicket]);
  const targetedRequests=useRef(new Map<number,Promise<void>>()),targetedAgain=useRef(new Set<number>());
  const refreshTicket=useCallback(async(id:number)=>{try{await syncTicket(id);}catch(error){if(current(identity)){if(isAccessRevoked(error))await revokeTicket(id);else report(error);}}},[syncTicket,current,identity,revokeTicket,report]);
  liveTicketRefresh.current=refreshTicket;
  const reconnect=useCallback(()=>{accountConnection.current?.recover();},[]);
  const refresh=useCallback(async()=>{await accountConnection.current?.refresh();const id=activeId.current;if(id)await committedRef.current(id);},[]);
  const liveRefresh = useRef(refresh); liveRefresh.current = refresh;
  useEffect(() => {
    const returned = isFocused && !previousFocus.current;
    previousFocus.current = isFocused;
    if (returned) {
      const account=identity;
      void liveRefresh.current().catch(error=>{if(current(account))report(error);});
    }
  }, [isFocused,identity,current,report]);

  useEffect(() => {
    mounted.current = true; clearSelection();viewIdentity.current=identity;setTickets(helpViewCache(identity).lists.get(helpListCacheKey('OPEN','mine'))??[]);setCanManage(false);setAiEnabled(false);setConnectionIssue(false);setPendingMessages([]);setLastCreatedOperation(null); setBusy(false); setPendingCount(0); setError(null);setListError(null);setListLoading(false);
    replaying.current=null;queuedReplay.current=false;
    targetedRequests.current.clear();targetedAgain.current.clear();committedJobs.current.clear();committedAgain.current.clear();committedAccessRevision.current.clear();
    reactionWork.current.clear();
    const account = identity;
    setConnectionState({transport:'connecting',sync:'idle'});
    if (!userId || !auth?.isAuthenticated) return;
    const updateOutbox=()=>{void readLastCreatedOperation(userId).then(mapping=>{if(current(account))setLastCreatedOperation(mapping);}).catch(report);const id=activeId.current;if(id){void committedRef.current(id).catch(report);return;}void readHelpPending(userId).then(items=>{if(current(account)){setPendingCount(items.length);setPendingMessages(items);}}).catch(e=>{if(current(account))report(e);});};
    updateOutbox();const unsubscribeOutbox=subscribeHelpOutbox(userId,updateOutbox);
    void helpApi.config().then((config) => { if (current(account)) {setCanManage(config.canManage);setAiEnabled(config.aiEnabled);} }).catch((e) => { if (current(account)) report(e); });
    void loadTickets();
    let typingSocket:ReturnType<ReturnType<typeof acquireHelpAccount>['getSocket']>=null;
    const typing=(event:HelpTypingEvent)=>{
      if(!current(account)||event.userId===userId||!Number.isSafeInteger(event.ticketId)||!Number.isSafeInteger(event.userId))return;
      const key=`${event.ticketId}:${event.userId}`;clearTimeout(typingTimers.current.get(key));
      const remove=()=>{typingTimers.current.delete(key);if(current(account))setTyping(old=>({...old,[event.ticketId]:updateHelpTypingUsers(old[event.ticketId]||[],{...event,name:event.name||'Участник',typing:false})}));};
      if(event.typing===false||event.isTyping===false){remove();return;}
      const ticket=selectedRef.current?.id===event.ticketId?selectedRef.current:ticketsRef.current.find(row=>row.id===event.ticketId);
      const member=ticket?.members.find(row=>row.userId===event.userId)?.user;
      const next={...event,name:event.name||member?.name||'Участник',avatarUrl:event.avatarUrl!==undefined?event.avatarUrl:member?.avatarUrl??null};
      setTyping(old=>({...old,[event.ticketId]:updateHelpTypingUsers(old[event.ticketId]||[],next)}));
      const ttl=Number.isFinite(event.expiresAt)?Math.max(0,Math.min(5000,event.expiresAt!-Date.now())):5000;
      typingTimers.current.set(key,setTimeout(remove,ttl));
    };
    const bindTyping=()=>{const next=connection.getSocket();if(next===typingSocket)return;typingSocket?.off('help:typing',typing);typingSocket=next;typingSocket?.on('help:typing',typing);};
    const connection=acquireHelpAccount(userId,notice=>{
      if(!current(account))return;
      if(notice.type==='ticket'){setConnectionIssue(false);void committedRef.current(notice.ticketId,notice.changedMessageIds).catch(report);}
      if(notice.type==='revoked')void revokeTicket(notice.ticketId);
      if(notice.type==='error')report(notice.error);
      if(notice.type==='healthy')setConnectionIssue(false);
      if(notice.type==='connection-state')setConnectionState(notice.state);
      if(notice.type==='outbox')void readHelpPending(userId).then(items=>{if(current(account))setPendingCount(items.length);});
      if(notice.type==='connected'){
        setConnected(notice.connected);
        setConnectionState(old=>({...old,transport:notice.connected?'ready':'connecting'}));
        if(notice.connected)bindTyping();
      }
    });
    accountConnection.current=connection;socketRef.current={getSocket:connection.getSocket,disconnect:()=>connection.release()};
    setConnected(connection.isConnected());
    setConnectionState(connection.getConnectionState?.()??{transport:connection.isConnected()?'ready':'connecting',sync:'idle'});bindTyping();
    return()=>{
      unsubscribeOutbox();mounted.current=false;typingSocket?.off('help:typing',typing);connection.release();accountConnection.current=null;socketRef.current=null;setConnected(false);typingTimers.current.forEach(clearTimeout);typingTimers.current.clear();setTyping({});
      for(const value of media.current.values())void value.then(source=>{if(source.uri.startsWith('blob:'))URL.revokeObjectURL(source.uri);}).catch(()=>{});media.current.clear();
    };
  }, [identity]); // The account identity, not ticket navigation, owns the connection.

  const mutate = useCallback(async (work: () => Promise<HelpDetail>, select = false) => {
    if (operation.current === identity) throw new Error('Дождитесь завершения предыдущего действия');
    const account = identity, navigation = detailGeneration.current; operation.current = account; setBusy(true); setError(null);
    ++mutationGeneration.current;
    try {
      const detail = await work();
      if (!current(account)) throw new Error('Учётная запись изменилась');
      ++mutationGeneration.current;
      const mutationPage=detailPage(detail);await persistPage(detail.ticket,mutationPage);
      if (!current(account)) throw new Error('Учётная запись изменилась');
      if (select && navigation === detailGeneration.current) activeId.current = detail.ticket.id;
      const sameWindow=activeId.current===detail.ticket.id&&navigation===detailGeneration.current;
      const previous=pageRef.current;
      // A response may finish persisting after a newer socket snapshot has
      // already been painted. Never put its older status/rows back on screen.
      const stale=!select&&activeId.current===detail.ticket.id&&previous&&((mutationPage.snapshotCursor??0)<(previous.snapshotCursor??0)||mutationPage.lastSequence<previous.lastSequence);
      if(!stale){
        if(!select&&sameWindow&&previous){
          const shown=messagesRef.current,last=shown.at(-1)?.sequence??0;
          const following=viewport.current?.atLatest!==false&&!previous.hasNewer;
          const contiguous=!shown.length||mutationPage.messages.some(message=>message.sequence<=last+1);
          applyDetail({ticket:detail.ticket,messages:[]},true);
          ++windowRevision.current;
          updateMessages(reconcileHelpWindow(shown,mutationPage.messages,[],following&&contiguous));
          pageRef.current={...previous,lastSequence:Math.max(previous.lastSequence,mutationPage.lastSequence),lastReadSequence:Math.max(previous.lastReadSequence,mutationPage.lastReadSequence),snapshotCursor:Math.max(previous.snapshotCursor??0,mutationPage.snapshotCursor??0),eventCursor:Math.max(previous.eventCursor,mutationPage.eventCursor),hasNewer:mutationPage.lastSequence>(messagesRef.current.at(-1)?.sequence??0)};
          setHasNewer(pageRef.current.hasNewer);
        }else applyDetail({...detail,...mutationPage}, !select);
      }
      if(select&&sameWindow){setFirstUnreadSequence(null);issueNavigation({kind:'latest',animate:false});}
      else if(sameWindow)void liveTicketRefresh.current(detail.ticket.id);
      return detail;
    } catch (e) { if (current(account)) report(e); throw e; }
    finally { if (operation.current === account) operation.current = null; if (current(account)) setBusy(false); }
  }, [identity, current, report, applyDetail,persistPage,issueNavigation,updateMessages]);

  const durableSend = useCallback(async (input: HelpCreateInput & {rating?:number}, ticketId?: number, action?: 'close' | 'reopen', onQueued?: (item:HelpPending)=>void|Promise<void>): Promise<HelpDetail> => {
    const account = identity;
    const capturedInput=action==='close'?input:withHelpClientContext(input,`${API_BASE_URL}:${userId}`);
    const saved = await readHelpPending(userId);
    const previous = input.clientMessageId?saved.find(item=>item.input.clientMessageId===input.clientMessageId):undefined;
    const clientMessageId=input.clientMessageId||helpClientId();
    const item = previous || {key:clientMessageId,ticketId,action,create:!ticketId,status:'queued' as const,createdAt:Date.now(),input:{...capturedInput,clientMessageId,...(!ticketId?{clientTicketId:input.clientTicketId||helpClientId()}:{})}};
    await saveHelpPending(userId,item);
    if (!current(account)) throw new Error('Учётная запись изменилась');
    const queued = await readHelpPending(userId);
    if (!current(account)) throw new Error('Учётная запись изменилась');
    setPendingCount(queued.length);
    if(!ticketId&&onQueued){setPendingMessages(queued);await onQueued(item);}
    try{return await dispatchHelpPending(userId,item);}
    finally{const remaining=await readHelpPending(userId);if(current(account))setPendingCount(remaining.length);}
  }, [identity,userId,current]);
  const createTicket = useCallback((input: HelpCreateInput,onQueued?:(item:HelpPending)=>void|Promise<void>) => mutate(()=>durableSend(input,undefined,undefined,onQueued),true),[mutate,durableSend]);
  const prepareFileMessage = useCallback(async (item: HelpPending, files: HelpLocalFile[]) => {
    const drafts = files.length ? require('./helpAttachmentDrafts') as typeof import('./helpAttachmentDrafts') : null;
    const localFiles = drafts ? await drafts.saveHelpAttachmentDraft(userId, `outbox:${item.key}`, files) : undefined;
    const prepared = {...item, ...(localFiles ? {localFiles} : {})};
    try { await saveHelpPending(userId, prepared); }
    catch (error) { if(localFiles)await drafts!.clearHelpAttachmentDraft(userId, `outbox:${item.key}`).catch(()=>{}); throw error; }
    return prepared;
  }, [userId]);
  const queueFileTicket = useCallback(async (input: HelpCreateInput, files: HelpLocalFile[], onQueued: (item: HelpPending)=>void|Promise<void>) => {
    const account=identity, key=input.clientMessageId||helpClientId();
    const capturedInput=withHelpClientContext(input,`${API_BASE_URL}:${userId}`);
    const item=await prepareFileMessage({key,create:true,createdAt:Date.now(),status:'queued',input:{...capturedInput,clientMessageId:key,clientTicketId:input.clientTicketId||helpClientId()}},files);
    if(!current(account))throw new Error('Учётная запись изменилась');
    setPendingMessages(old=>[...old.filter(row=>row.key!==key),item]);
    // The callback only clears the submitted draft; networking does not own the editor.
    try { await onQueued(item); }
    finally { void dispatchHelpPending(userId,item).then(detail=>{if(current(account))applyDetail(detail,true);}).catch(error=>{if(current(account))report(error);}); }
    return item;
  }, [identity,userId,current,prepareFileMessage,applyDetail,report]);
  const sendMessage = useCallback(async(id:number,input:HelpMessageInput,files:HelpLocalFile[]=[],options?:{waitForDelivery?:boolean}):Promise<HelpDetail>=>{
    if(!current(identity))throw new Error('Учётная запись изменилась');
    const ticket=selectedRef.current?.id===id?selectedRef.current:ticketsRef.current.find(row=>row.id===id);if(!ticket)throw new Error('Обращение не открыто');
    const account=identity,navigation=detailGeneration.current,interaction=interactionRevision.current;
    const capturedInput=withHelpClientContext(input,`${API_BASE_URL}:${userId}`);
    const clientMessageId=input.clientMessageId||helpClientId();
    const source=input.replyToId?messagesRef.current.find(message=>message.ticketId===id&&message.id===input.replyToId):undefined;
    const draftItem:HelpPending={key:clientMessageId,ticketId:id,create:false,createdAt:Date.now(),status:'queued',input:{...capturedInput,clientMessageId},...(source?{replyTo:{id:source.id,text:source.text,author:source.author,attachments:source.attachments}}:{})};
    // Forward retries keep the same durable operation and original context.
    const previous=options?.waitForDelivery&&input.clientMessageId?(await readHelpPending(userId)).find(item=>item.key===clientMessageId&&item.ticketId===id):undefined;
    if(!current(account))throw new Error('Учётная запись изменилась');
    const item=previous??await prepareFileMessage(draftItem,files);
    if(!current(account))throw new Error('Учётная запись изменилась');
    setPendingMessages(old=>[...old.filter(row=>row.key!==item.key),item]);
    let accepted=false;
    const delivered=(detail:HelpDetail)=>{
      if(accepted)return;accepted=true;
      if(!current(account))return;
      // Explicit Send goes to the accepted tail, even from an old history page.
      // A later user navigation/scroll still takes precedence over this response.
      if(activeId.current===id&&navigation===detailGeneration.current&&interaction===interactionRevision.current){
        const atLatest=viewport.current?.atLatest&&!pageRef.current?.hasNewer;
        applyDetail(detail);
        if(!atLatest)issueNavigation({kind:'latest',animate:false});
        const last=detail.messages.at(-1);if(last)viewport.current={messageId:last.id,sequence:last.sequence,offset:0,atLatest:!detail.hasNewer};
        setPendingMessages(old=>old.filter(pending=>pending.key!==clientMessageId));
      }
    };
    // Acceptance means durable local enqueue. Delivery continues beyond this screen.
    const delivery=dispatchHelpPending(userId,item,delivered).then(detail=>{delivered(detail);return detail;});
    // Ordered forwarding waits for the server receipt and durable acknowledgement.
    // Ordinary composition still releases immediately after local enqueue.
    if(options?.waitForDelivery)return delivery;
    void delivery.catch(error=>{if(current(account))report(error);});
    return {...(pageRef.current??{}),ticket,messages:messagesRef.current.filter(message=>message.ticketId===id),queued:true};
  },[userId,current,identity,report,prepareFileMessage,applyDetail,issueNavigation]);
  const stopAssistant=useCallback((id:number,runId:string)=>mutate(()=>helpApi.stopAssistant(id,runId)),[mutate,helpApi]);
  const retryAssistant=useCallback((id:number,runId:string)=>mutate(()=>helpApi.retryAssistant(id,runId)),[mutate,helpApi]);
  const editMessage = useCallback((id:number,input:{text:string;rating?:number;attachmentIds?:string[]})=>mutate(()=>helpApi.edit(id,input)),[mutate]);
  const closeTicket = useCallback((id:number,input:HelpCloseInput)=>mutate(()=>durableSend(input,id,'close')),[mutate,durableSend]);
  const reopenTicket = useCallback((id:number,input:HelpMessageInput)=>mutate(()=>durableSend(input,id,'reopen')),[mutate,durableSend]);
  const requestIt = useCallback((id:number)=>mutate(()=>helpApi.requestIt(id)),[mutate]);
  const continueAi = useCallback((id:number)=>mutate(()=>helpApi.continueAi(id)),[mutate]);
  const leaveIt = useCallback((id:number)=>mutate(()=>helpApi.leaveIt(id)),[mutate]);
  const closeIt = useCallback((id:number)=>mutate(()=>helpApi.closeIt(id)),[mutate]);
  const claimTicket = useCallback((id:number)=>mutate(()=>helpApi.claim(id)),[mutate]);
  const toggleReaction = useCallback((message:HelpMessage,emoji:string)=>{
    const account=identity,key=account+':'+message.ticketId+':'+message.id;
    let work=reactionWork.current.get(key);
    if(!work){work={targets:new Map(),chain:Promise.resolve(),base:message.reactions};reactionWork.current.set(key,work);}
    const shown=messagesRef.current.find(item=>item.id===message.id&&item.ticketId===message.ticketId)??message;
    const mine=!Boolean(work.targets.get(emoji)?.mine??shown.reactions.find(item=>item.emoji===emoji)?.mine);
    const revision=++reactionRevision.current;work.targets.set(emoji,{mine,revision});
    updateMessages(messagesRef.current);
    const pending=work;
    const request=pending.chain.catch(()=>{}).then(async()=>{
      if(!current(account))return;
      try{
        const detail=await helpApi.react(message.id,emoji,!mine);
        if(!current(account))return;
        const confirmed=detail.messages.find(item=>item.id===message.id);
        pending.base=confirmed?.reactions??withHelpReaction({...message,reactions:pending.base},emoji,mine,userId).reactions;
      }catch(error){if(current(account))report(error);throw error;}
      finally{
        // Keep the chosen state over any socket/cache replay until the final
        // queued request has been reconciled. Otherwise an older disk snapshot
        // can briefly erase a reaction that the server has already accepted.
        if(current(account)&&pending.targets.size===1&&pending.targets.get(emoji)?.revision===revision){
          await liveTicketRefresh.current(message.ticketId).catch(report);
        }
        if(pending.targets.get(emoji)?.revision===revision)pending.targets.delete(emoji);
        if(current(account)){
          if(activeId.current===message.ticketId)updateMessages(messagesRef.current.map(item=>item.id===message.id?{...item,reactions:pending.base}:item));
          if(!pending.targets.size)reactionWork.current.delete(key);
        }else reactionWork.current.delete(key);
      }
    });
    pending.chain=request;
    return request;
  },[identity,userId,current,helpApi,updateMessages,report]);
  const markAllRead = useCallback(async()=>{await helpApi.readAll(); await refresh();},[refresh]);
  const loadOlder=useCallback(()=>loadPage('older'),[loadPage]);
  const loadNewer=useCallback(()=>loadPage('newer'),[loadPage]);
  const jump=useCallback(async(messageId?:number,sequence?:number,kind:'message'|'date'='message')=>{
    const id=activeId.current,interaction=interactionRevision.current;if(!id)return;
    const target=messageId?messagesRef.current.find(message=>message.id===messageId):null;
    if(target){issueNavigation({kind,messageId,sequence:target.sequence,animate:true});return;}
    const generation=++detailGeneration.current,account=identity;setError(null);paging.current={older:false,newer:false};setLoadingOlder(false);setLoadingNewer(false);
    // Latest is a viewport action when this window already contains the tail.
    // Replacing it with disk/server pages can replay an older streamed answer
    // and discard loaded rows while the transition is still on screen.
    if(!messageId&&selectedRef.current?.id===id&&pageRef.current&&!pageRef.current.hasNewer){
      issueNavigation({kind:'latest',animate:true});return;
    }
    try{
      const cachedMessage=messageId&&!sequence?await readCachedHelpMessage(userId,id,messageId).catch(()=>null):null;
      const targetSequence=sequence??cachedMessage?.sequence;
      const cached=await readCachedHelpTicket(userId,id,targetSequence).catch(()=>null);
      if(!current(account)||(generation!==detailGeneration.current||interaction!==interactionRevision.current))return;
      let cacheShown=false;
      if(cached?.page&&(!messageId||cached.page.messages.some(message=>message.id===messageId))){
        applyPage(cached.page);issueNavigation(messageId?{kind,messageId,sequence:targetSequence,animate:true}:{kind:'latest',animate:true});cacheShown=true;
        if(!server.isReachable)return;
      }
      const page=await helpApi.messages(id,messageId?(targetSequence?{around:targetSequence}:{aroundMessageId:messageId}):{});
      if(!current(account)||(generation!==detailGeneration.current||interaction!==interactionRevision.current)||id!==activeId.current)return;
      if(selectedRef.current)await persistPage(selectedRef.current,page);
      if(!current(account)||(generation!==detailGeneration.current||interaction!==interactionRevision.current))return;
      applyPage(page);if(!cacheShown)issueNavigation(messageId?{kind,messageId,sequence:targetSequence??page.messages.find(message=>message.id===messageId)?.sequence,animate:true}:{kind:'latest',animate:true});
    }catch(e){if(current(account)&&generation===detailGeneration.current&&interaction===interactionRevision.current){report(e);if(isAccessRevoked(e))await revokeTicket(id);}throw e;}
  },[identity,userId,current,helpApi,persistPage,applyPage,issueNavigation,report,revokeTicket,server.isReachable]);
  const jumpToMessage=useCallback((id:number,sequence?:number)=>jump(id,sequence),[jump]);
  const jumpToLatest=useCallback(()=>jump(),[jump]);
  const dateLookupGeneration=useRef(0);
  const jumpToDate=useCallback(async(date:string)=>{
    const id=activeId.current,account=identity,generation=detailGeneration.current,lookup=++dateLookupGeneration.current,interaction=interactionRevision.current;
    if(!id)return;
    const valid=()=>current(account)&&activeId.current===id&&generation===detailGeneration.current&&lookup===dateLookupGeneration.current&&interaction===interactionRevision.current;
    setError(null);
    try{
      const bounds=helpLocalDayBounds(date);
      let target:{messageId:number;sequence:number};
      if(server.isReachable)target=await helpApi.date(id,bounds.from,bounds.to);
      else{
        const cached=await findCachedHelpDate(userId,id,bounds.from,bounds.to);
        if(!valid())return;
        if(!cached.complete)throw new Error('Для перехода к дате нужно подключение: история этого дня сохранена не полностью.');
        if(cached.messageId===null||cached.sequence===null)throw new Error('За выбранный день сообщений нет.');
        target={messageId:cached.messageId,sequence:cached.sequence};
      }
      if(!valid())return;await jump(target.messageId,target.sequence,'date');
    }catch(e){if(valid()){report(e);if(isAccessRevoked(e))await revokeTicket(id);}throw e;}
  },[identity,userId,current,server.isReachable,helpApi,jump,report,revokeTicket]);
  navigateLatest.current=jumpToLatest;
  const saveViewport=useCallback(async(anchor:HelpViewportAnchor,ticketId?:number,options?:{deferTrim?:boolean})=>{
    const id=ticketId??activeId.current;if(!validHelpAnchor(anchor)||!id)return;
    const hot=helpViewCache(identity).windows.get(id);if(hot)hot.anchor=anchor;
    if(id===activeId.current){
      viewport.current=anchor;++viewportRevision.current;
      const trimmed=pendingTrim.current&&!options?.deferTrim?trimHelpWindow(messagesRef.current,anchor,pendingTrim.current):null;
      if(trimmed&&pageRef.current){
        pendingTrim.current=null;++windowRevision.current;updateMessages(trimmed.messages);
        pageRef.current={...pageRef.current,hasOlder:pageRef.current.hasOlder||trimmed.removedOlder,hasNewer:pageRef.current.hasNewer||trimmed.removedNewer};
        setHasOlder(pageRef.current.hasOlder);setHasNewer(pageRef.current.hasNewer);
        issueNavigation(anchor.atLatest&&!pageRef.current.hasNewer?{kind:'latest',animate:false}:{kind:'anchor',messageId:anchor.messageId,sequence:anchor.sequence,offset:anchor.offset,animate:false});
      }
    }
    const message=await readCachedHelpMessage(userId,id,anchor.messageId).catch(()=>null);
    if(!message||message.ticketId!==id||message.sequence!==anchor.sequence)return;
    await saveHelpViewport(userId,id,anchor).catch(report);
  },[identity,userId,report,updateMessages,issueNavigation]);
  const markVisibleRead=useCallback(async(sequence:number)=>{
    sequence=readableHelpSequence(messagesRef.current,sequence);
    const id=activeId.current,account=identity,generation=detailGeneration.current;
    if(!id||!canRead()||!Number.isSafeInteger(sequence)||sequence<=readSequence.current||!messagesRef.current.some(message=>message.sequence===sequence))return;
    const selected=selectedRef.current;
    if(selected?.id!==id)return;
    const isMember=selected.members.some(member=>member.userId===userId);
    if(!isMember&&!selected.canMarkRead)return;
    const readOwner=`${account}:${id}:${generation}`;
    const previous=pendingRead.current;
    pendingRead.current={sequence:previous?.member===isMember?Math.max(previous.sequence,sequence):sequence,member:isMember};
    if(reading.current===readOwner)return;reading.current=readOwner;
    try{
      while(pendingRead.current&&pendingRead.current.sequence>readSequence.current&&current(account)&&generation===detailGeneration.current&&canRead()){
        const {sequence:value,member}=pendingRead.current;
        const receipt=member?await helpApi.read(id,value):await helpApi.read(id,value,'preview');
        if(!current(account)||activeId.current!==id||generation!==detailGeneration.current)return;
        const confirmed=receipt?.lastReadSequence;
        const accepted=typeof confirmed==='number'&&Number.isSafeInteger(confirmed)&&confirmed>=0?confirmed:member?value:null;
        if(accepted===null)return;
        readSequence.current=Math.max(readSequence.current,accepted);
        const ticket=selectedRef.current;
        if(ticket){const page=pageRef.current;
          const knownLast=Math.max(page?.lastSequence??0,ticket.lastSequence??0);
          const knownSnapshot=page?.snapshotCursor??page?.eventCursor??0;
          const receiptLast=receipt?.lastSequence??knownLast;
          const receiptSnapshot=receipt?.snapshotCursor??knownSnapshot;
          const unread=receipt?.unreadCount!==undefined&&accepted>=readSequence.current&&receiptLast>=knownLast&&receiptSnapshot>=knownSnapshot
            ? receipt.unreadCount
            : confirmed===undefined&&page&&!page.hasNewer
              ? messagesRef.current.filter(message=>message.sequence>readSequence.current&&message.authorId!==userId&&message.kind!=='ASSISTANT_PROGRESS').length
              : undefined;
          if(page)pageRef.current={...page,lastReadSequence:readSequence.current,firstUnreadSequence:page.firstUnreadSequence!==null&&page.firstUnreadSequence>readSequence.current?page.firstUnreadSequence:null};
          applyDetail({ticket:{...ticket,lastReadSequence:readSequence.current,lastSequence:Math.max(knownLast,receiptLast),unreadCount:unread??ticket.unreadCount},messages:[]},true);
          await cacheHelpRead(userId,id,{sequence:readSequence.current,unreadCount:unread,lastSequence:receiptLast,snapshotCursor:receiptSnapshot});
        }
        if(accepted<value)return;
      }
    }catch(e){if(current(account)&&generation===detailGeneration.current)report(e);}finally{if(reading.current===readOwner)reading.current=null;}
  },[identity,userId,canRead,current,helpApi,applyDetail,report]);
  const searchMessages=useCallback(async(query:string,cursor?:number)=>{
    const id=activeId.current,account=identity,generation=detailGeneration.current;
    if(!id||!query.trim())return {messages:[],total:0,nextCursor:null};
    const result=await helpApi.search(id,query.trim(),cursor);
    if(!current(account)||generation!==detailGeneration.current||activeId.current!==id)return {messages:[],total:0,nextCursor:null};return result;
  },[identity,current,helpApi]);
  const mediaSource=useCallback((attachment:HelpAttachment,options?:import('./helpApi').HelpMediaResolveOptions)=>{
    if(attachment.kind==='AUDIO'){
      const key=`audio:${identity}:${attachment.id}:${attachment.url}`;
      const cached=media.current.get(key);if(cached)return cached;
      return loadHelpMedia(attachment,userId,options).then(source=>{
      if(!current(identity)){if(source.uri.startsWith('blob:'))URL.revokeObjectURL(source.uri);throw new Error('Учётная запись изменилась');}
      // Playback URLs belong to this account's screen, not to recycled rows.
      if(source.uri.startsWith('blob:'))media.current.set(key,Promise.resolve(source));
      return source;
    });}
    if(Platform.OS!=='web')return loadHelpMedia(attachment,userId);
    const key=`${identity}:${attachment.id}`;
    let promise=media.current.get(key);
    if(!promise){promise=loadHelpMedia(attachment,userId);media.current.set(key,promise);promise.catch(()=>media.current.delete(key));}
    return promise;
  },[identity]);
  const emitTyping=useCallback((ticketId:number,isTyping:boolean)=>socketRef.current?.getSocket()?.emit('help:typing',{ticketId,typing:isTyping}),[]);
  const retryPending=useCallback(async()=>{
    const account=identity;
    for(const item of await readHelpPending(userId)) {
      if(!current(account))return;
      await mutate(()=>dispatchHelpPending(userId,item));
    }
    await refresh();
  },[identity,userId,current,mutate,durableSend,refresh]);
  const retryPendingOperation=useCallback(async(key:string)=>{const item=(await readHelpPending(userId)).find(row=>row.key===key);if(!item)return;const detail=await dispatchHelpPending(userId,{...item,status:'queued',nextAttemptAt:0});if(current(identity))await liveTicketRefresh.current(detail.ticket.id);},[userId,current,identity]);
  const getDraft=useCallback((key:string)=>getHelpDraft(userId,key),[userId]);
  const getDrafts=useCallback((keys:string[])=>getHelpDrafts(userId,keys),[userId]);
  const setDraft=useCallback((key:string,text:string)=>setHelpDraft(userId,key,text),[userId]);
  const uploadAttachments=useCallback((files:HelpFile[])=>uploadHelpFiles(files,userId),[userId]);
  const connectionPhase=helpConnectionPhase({...connectionState,sync:connectionState.sync==='idle'&&connectionIssue?'error':connectionState.sync});
  return {tickets,selectedTicket,messages,pendingMessages,lastCreatedOperation,retryPendingOperation,loading,listLoading,listError,busy,error,pendingCount,reconnect,connected,connectionPhase,online:server.isReachable,canManage,userId,typingByTicket,hasMore,
    hasOlder,hasNewer,loadingOlder,loadingNewer,navigationTarget,firstUnreadSequence,loadNewer,jumpToMessage,jumpToLatest,jumpToDate,cancelNavigation,saveViewport,markVisibleRead,searchMessages,
    aiEnabled,stopAssistant,retryAssistant,loadTickets,openTicket,prepareTicket:warmLocalTicket,clearSelection,createTicket,sendMessage,editMessage,closeTicket,reopenTicket,requestIt,continueAi,claimTicket,leaveIt,closeIt,markAllRead,toggleReaction,
    queueFileTicket,uploadAttachments,mediaSource,loadOlder,emitTyping,getDraft,getDrafts,setDraft,retryPending,refresh};
}
