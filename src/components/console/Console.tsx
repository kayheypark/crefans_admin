'use client';
import {ResultShares} from './ResultShares';
import {Avatar} from '../ui/Avatar';
import {TotalRow,totalUnit} from './TotalRow';
import {EmptyState} from './EmptyState';
import {ReservedHandles} from './ReservedHandles';
import {UploadAlbum} from './UploadAlbum';
import {SignupAttribution} from './SignupAttribution';
import {AiTrials} from './AiTrials';
import {GuideAdvisorLogs} from './GuideAdvisorLogs';
import {XDownloads} from './XDownloads';
import {AiPresets,frontOrigin} from './AiPresets';
import {AiPhotoGrants} from './AiPhotoGrants';
import {Beans,BeanDashboard} from './Beans';
import {ManualPayouts} from './ManualPayouts';
import {PayoutList} from './PayoutList';
import {RejectWithdrawal} from './WithdrawalReject';
import {ClosingPayout,ClosingBeanPayout} from './ClosingPayout';
import {MemberPhone} from './MemberPhone';
import {SharedCreditsButton,AiCreditsButton,ResetFanAiQuotaButton} from './AiCredits';
import {MemberAiLibraryButton} from './MemberAiLibrary';
import {MemberAiHistoryButton} from './MemberAiHistory';
import {Categories} from './Categories';
import {Shop} from './Shop';
import {Advertising} from './Advertising';
import {Deposits} from './Deposits';
import {Invites,MemberTerms} from './Invites';
import {Referrals,ReferralLinkButton} from './Referrals';
import {Memberships} from './Memberships';
import {MemberErase,MemberSuspension,PostModeration,PostReviewHours,PostVisibility,type ReviewHoursPost,type VisiblePost,type ModeratedPost,type SuspendableMember,type ErasableMember} from './Moderation';
import Link from 'next/link';
import {createContext,useContext,useEffect,useState} from 'react';
import {usePathname,useRouter} from 'next/navigation';
import {api,TOTP_REQUIRED_EVENT} from '@/lib/console-api';
import {useCountedList,useData,State,useMobileList} from './ConsoleData';
import {ChatMessages,ChatPreview,removeChatMessage} from './ChatMessages';
import {reportBrowserError} from '@/lib/browser-errors';
import {Logs} from './Logs';
import {DailySignups} from './DailySignups';
import {Dashboard} from './Dashboard';
import {FunnelStats} from './FunnelStats';
import {Traffic} from './Traffic';
import {LandingLinks} from './LandingLinks';
import {Brand} from './Brand';
import {ConsoleIcon} from './ConsoleIcon';
import {PermissionMenuTotals,MyPage,Operators,PasswordForm,Permissions,roleLabel} from './Operators';
import {ConfirmDialog,TypedConfirmDialog,useConfirm,DialogActions} from './TypedConfirm';
import {AiUsage} from './AiUsage';
import {InfoTip} from './InfoTip';
import {TotpBanner,type TotpStatus} from './Totp';
import {useSnackbar} from './Snackbar';


type Admin={permissionMenuTotals?:Record<string,number>;id:string;name:string;role:string;beanSupport?:boolean;manualPayouts?:boolean;livePayments?:boolean;mustChangePassword?:boolean;permissions?:Permissions;totp?:TotpStatus};
const AdminContext=createContext<Admin|null>(null);
const ShellContext=createContext<{logout:()=>void;reload:()=>void}>({logout:()=>{},reload:()=>{}});
// Server checks every request; the console only hides what the operator cannot use.
const can=(admin:Admin,menu:string,action='view')=>admin.permissions?.[menu]?.[action]===true;
// Activity fields retain content permissions even though their UI lives in settings.
// Memberships·subscriptions is a read-only revenue view (server revenue.view), so it has no permission row of its own.
// AI photo allow-list uses the members permission (server members.view/update, 2026-11-08). AI 체험관리 too (members.view, 2026-11-20).
// 유입 분석·랜딩 링크 are viewed with overview.view like the funnel table; link changes need settings.update (2026-11-21).
// AI 가이드 질문 기록 needs members.view and logs.view, like the AI request text in the AI records (server admin-guide-advisor-logs.ts, 2026-11-24).
const canViewSection=(admin:Admin,section:string)=>section==='ai-advisor'?can(admin,'members')&&can(admin,'logs'):can(admin,section==='events'?'settings':section==='memberships'?'revenue':section==='result-shares'?'content':section==='uploads'||section==='signup-attribution'||section==='ai-photo'||section==='ai-trials'||section==='ai-presets'||section==='x-downloads'?'members':section==='traffic'||section==='landing-links'?'overview':section)||(section==='settings'&&can(admin,'content'));
// API tables have different columns; raw records are displayed as text, never HTML.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Row=Record<string,any>;
type Column={key:string;label:string;numeric?:boolean;render?:(row:Row)=>React.ReactNode};
const menus=[['overview','대시보드'],['members','회원·크리에이터'],['invites','초대 회원'],['reserved-handles','예약 핸들 관리'],['ai-photo','AI 사진 편집 허용'],['ai-trials','AI 사진 체험 관리'],['uploads','업로드 관리'],['ai-presets','AI 사진 프리셋'],['result-shares','공유 분석'],['traffic','유입 분석'],['signup-attribution','크리에이터 가입 유도'],['landing-links','랜딩 링크'],['x-downloads','X 다운로드'],['ai-advisor','AI 가이드 질문 기록'],['referrals','레퍼럴 관리'],['content','콘텐츠·신고'],['events','이벤트 관리'],['shop','상점'],['advertising','광고상품'],['deposits','입금 확인'],['memberships','멤버십·구독'],['revenue','매출·정산'],['beans','콩 후원·출금'],['support','고객지원'],['settings','운영 설정'],['logs','운영 로그'],['operators','운영자·권한'],['me','마이페이지']];
const won=(v:number)=>new Intl.NumberFormat('ko-KR').format(v)+'원';
const date=(v:string|null)=>v?new Date(v).toLocaleString('ko-KR',{timeZone:'Asia/Seoul'}):'없음';
const amount=(key:string,label:string):Column=>({key,label,numeric:true,render:r=>won(r[key])});
const statuses:Record<string,string>={paid:'결제 완료',pending:'대기',processing:'처리 중',failed:'실패',refunding:'환불 확인 중',refunded:'환불 완료',expired:'만료',requested:'출금 요청',rejected:'반려',answered:'답변 완료',PENDING:'처리 대기',RESOLVED:'처리 완료',REJECTED:'기각',PUBLISHED:'발행',DRAFT:'임시저장',ARCHIVED:'보관'};
function status(v:string){return statuses[v]||v;}
// Same reasons as the service report dialog (crefans_front lib/crefans/report-reasons.ts); FRAUD is kept for older rows.
const reportTargets:Record<string,string>={USER:'회원',POSTING:'게시물',COMMENT:'댓글',CHAT_MESSAGE:'익명 채팅'};
// A comment report shows the reported text (and the reporter's note, if any) so the operator can judge it in place.
// 2026-12-10: the reported post (or the post a reported comment belongs to) opens in the console preview, also after its author deleted it;
// a live post also links to the web. Title, author and posted date sit beside it.
function ReportPost({post,open}:{post?:Row|null;open:(post:Row)=>void}){if(post===undefined)return <>—</>;if(!post)return <span className="muted">게시물을 찾을 수 없음</span>;return <span><button type="button" className="post-preview-link" onClick={()=>open(post)}>{post.title||'(제목 없음)'}</button>{post.is_deleted?<span className="muted"> (작성자 삭제)</span>:<> · <a href={`${frontOrigin(window.location.hostname)}/service/post/${post.id}`} target="_blank" rel="noreferrer">웹에서 열기</a></>}<br/><small className="muted">{post.author||(String(post.user_sub).startsWith('guest:')?'비회원':post.user_sub)} · {date(post.created_at)} 작성</small></span>;}
function CommentPreview({comment}:{comment?:Row|null}){if(!comment)return <span className="muted">댓글을 찾을 수 없음</span>;return <span>{String(comment.content)}{comment.hidden?<span className="muted"> (숨김)</span>:comment.is_deleted?<span className="muted"> (작성자 삭제)</span>:null}</span>;}
const reportReasons:Record<string,string>={INAPPROPRIATE:'성적·선정적인 내용',COPYRIGHT:'저작권 침해',SPAM:'스팸·광고',HARASSMENT:'괴롭힘·혐오',PRIVACY:'개인정보 노출',FRAUD:'사기',OTHER:'기타'};
function Table({rows,columns,mobileKey,count,sums}:{count?:number;sums?:Record<string,string>;rows:Row[];columns:Column[];mobileKey?:2}){return rows.length?<div className="table-wrap"><table data-mobile-key={mobileKey}><thead><tr>{columns.map(c=><th className={c.numeric?'number':undefined} key={c.key}>{c.label}</th>)}</tr></thead><tbody><TotalRow count={count} cells={columns.slice(1).map(c=>sums?.[c.key])}/>{rows.map((r,i)=><tr key={r.id||r.date||i}>{columns.map(c=><td className={c.numeric?'number':undefined} key={c.key}>{c.render?c.render(r):String(r[c.key]??'없음')}</td>)}</tr>)}</tbody></table></div>:<EmptyState/>;}
function Pager({page,total,pageSize=20,onChange}:{page:number;total:number;pageSize?:number;onChange:(page:number)=>void}){return <div className="pager"><span>총 {total.toLocaleString()}건</span><button disabled={page<=1} onClick={()=>onChange(page-1)}>이전</button><span>{page} / {Math.max(1,Math.ceil(total/pageSize))}</span><button disabled={page*pageSize>=total} onClick={()=>onChange(page+1)}>다음</button></div>;}
export function ConsoleShell({children}:{children:React.ReactNode}){const section=usePathname().split('/')[2]||'overview',router=useRouter(),auth=useData<Admin>('/admin/me'),[logoutError,setLogoutError]=useState(''),[collapsed,setCollapsed]=useState(false),[menuOpen,setMenuOpen]=useState(false),[totpBlocked,setTotpBlocked]=useState(''),snackbar=useSnackbar();useEffect(()=>{try{setCollapsed(localStorage.getItem('crefans_admin_nav')==='rail');}catch{}},[]);function toggleNav(){setCollapsed(v=>{const next=!v;try{localStorage.setItem('crefans_admin_nav',next?'rail':'wide');}catch{}return next;});}async function logout(){setLogoutError('');try{await api('/admin/auth/logout',{});router.replace('/login');}catch(e){setLogoutError(e instanceof Error?e.message:'로그아웃 실패');}}
// Mobile menu is a floating drawer over the page; close it on navigation, Escape and backdrop tap.
useEffect(()=>{setMenuOpen(false);},[section]);
useEffect(()=>{if(!menuOpen)return;const key=(e:KeyboardEvent)=>{if(e.key==='Escape')setMenuOpen(false);},body=document.body.style.overflow;document.body.style.overflow='hidden';window.addEventListener('keydown',key);return()=>{document.body.style.overflow=body;window.removeEventListener('keydown',key);};},[menuOpen]);
// Any call refused with TOTP_ENROLLMENT_REQUIRED (grace over) sends the operator to the enrollment section with the server's message.
useEffect(()=>{const required=(e:Event)=>{const message=String((e as CustomEvent).detail||'2차 인증(OTP)을 등록해야 콘솔을 쓸 수 있습니다.');setTotpBlocked(message);snackbar(message);router.push('/console/me#totp');};window.addEventListener(TOTP_REQUIRED_EVENT,required);return()=>window.removeEventListener(TOTP_REQUIRED_EVENT,required);},[router,snackbar]);
useEffect(()=>{if(!auth.data)return;const report=(e:ErrorEvent)=>reportBrowserError(e.error),rejection=(e:PromiseRejectionEvent)=>reportBrowserError(e.reason);window.addEventListener('error',report);window.addEventListener('unhandledrejection',rejection);return()=>{window.removeEventListener('error',report);window.removeEventListener('unhandledrejection',rejection);};},[auth.data]);
if(!auth.data)return <main className="access"><h1>운영 콘솔</h1><State {...auth}/>{!auth.loading&&<Link href="/login">관리자 로그인</Link>}</main>;
const me=auth.data,visible=(key:string)=>key==='operators'?me.role==='SUPER_ADMIN':key==='beans'?!!me.beanSupport&&can(me,'beans'):canViewSection(me,key);
// 2026-11-11: '웹 열기' opens the service in a new tab, left of the profile in both the desktop header and the mobile top bar.
const profile=<><a href={frontOrigin(window.location.hostname)+'/service/feed'} className="open-web" target="_blank" rel="noopener noreferrer">웹 열기</a><Link href="/console/me" className="profile-link" aria-label={`마이페이지 (${me.name})`} title={`${me.name} · ${roleLabel(me.role)}`} aria-current={section==='me'?'page':undefined}><span className="avatar-default" aria-hidden="true"><ConsoleIcon name="user"/></span></Link></>;
return <div className="console" data-nav={collapsed?'rail':'wide'}><a href="#main" className="skip">본문으로 건너뛰기</a><aside className="sidebar"><div className="nav-brand"><button type="button" className="menu-button" onClick={()=>setMenuOpen(v=>!v)} aria-label={menuOpen?'메뉴 닫기':'메뉴 열기'} aria-expanded={menuOpen} aria-controls="console-nav"><ConsoleIcon name={menuOpen?'close':'menu'}/></button><Link href="/console" className="brand" aria-label="crefans 운영 콘솔"><Brand/></Link><button type="button" className="nav-toggle" onClick={toggleNav} aria-label={collapsed?'사이드바 펼치기':'사이드바 접기'} aria-expanded={!collapsed}><ConsoleIcon name="collapse"/></button></div><div className="nav-drawer" id="console-nav" data-open={menuOpen||undefined}><nav aria-label="주요 메뉴">{[['현황',['overview','revenue','memberships','beans']],['운영 관리',['members','invites','reserved-handles','ai-photo','ai-trials','uploads','ai-presets','result-shares','ai-advisor','traffic','landing-links','x-downloads','referrals','content','events','advertising','shop','deposits']],['지원·설정',['support','logs','settings','operators']]].map(([group,keys])=><div className="nav-group" key={String(group)}><p className="nav-section">{group}</p>{menus.filter(([key])=>(keys as string[]).includes(key)&&visible(key)).map(([key,label])=><Link aria-current={section===key?'page':undefined} aria-label={label} title={collapsed?label:undefined} key={key} href={'/console'+(key==='overview'?'':'/'+key)}><ConsoleIcon name={key}/><span>{label}</span></Link>)}</div>)}</nav></div><div className="top-profile">{profile}</div></aside>{menuOpen&&<div className="nav-backdrop" aria-hidden="true" onClick={()=>setMenuOpen(false)}/>}<main id="main" tabIndex={-1} className="main"><header className="page-head"><h1>{me.mustChangePassword?'임시 비밀번호 변경':menus.find(([key])=>key===section)?.[1]}</h1><div className="head-profile"><span className="scope-label">크레팬스 운영</span>{profile}</div></header>{logoutError&&<p role="alert" className="error">{logoutError}</p>}{me.totp&&!me.totp.enabled&&<TotpBanner totp={me.totp} blocked={totpBlocked}/>}<AdminContext.Provider value={me}><PermissionMenuTotals.Provider value={me.permissionMenuTotals}><ShellContext.Provider value={{logout:()=>void logout(),reload:auth.reload}}>{me.mustChangePassword?<PasswordForm forced onChanged={auth.reload}/>:children}</ShellContext.Provider></PermissionMenuTotals.Provider></AdminContext.Provider></main></div>;}
export function Console({section}:{section:string}){const admin=useContext(AdminContext),shell=useContext(ShellContext);if(!admin)return null;
if(section==='me')return <MyPage onLogout={shell.logout} onProfileChanged={shell.reload} totp={admin.totp}/>;
if(section==='operators')return admin.role==='SUPER_ADMIN'?<Operators selfId={admin.id}/>:<p role="alert">운영자·권한 관리는 최고관리자만 할 수 있습니다.</p>;
if(!canViewSection(admin,section))return <p role="alert">이 메뉴에 들어갈 권한이 없습니다. 최고관리자에게 권한을 요청하세요.</p>;
return section==='overview'?<div className="console-overview">{can(admin,'settings')&&<><FeedVisibility canEdit={can(admin,'settings','update')}/><TipVisibility canEdit={can(admin,'settings','update')}/><BeanVisibility canEdit={can(admin,'settings','update')}/><PortOneCardSwitch canEdit={can(admin,'settings','update')}/></>}<DailySignups/><Overview/>{can(admin,'revenue')&&<><h2>멤버십 지표</h2><Dashboard/></>}{admin.beanSupport&&can(admin,'beans')&&<BeanDashboard/>}<h2 className="operations-title">AI 사진 체험 유입 (최근 14일)</h2><FunnelStats canEditCap={can(admin,'settings','update')}/></div>:section==='events'?<EventManagement canEdit={can(admin,'settings','update')}/>:section==='shop'?<Shop canDelete={can(admin,'shop','delete')} canCreate={can(admin,'shop','create')} canUpdate={can(admin,'shop','update')}/>:section==='advertising'?<Advertising canCreate={can(admin,'advertising','create')} canUpdate={can(admin,'advertising','update')} canDelete={can(admin,'advertising','delete')}/>:section==='deposits'?<Deposits canUpdate={can(admin,'deposits','update')}/>:section==='referrals'?<Referrals canUpdate={can(admin,'referrals','update')}/>:section==='uploads'?<UploadAlbum/>:section==='signup-attribution'?<SignupAttribution/>:section==='result-shares'?<ResultShares/>:section==='ai-trials'?<AiTrials canComment={can(admin,'content','update')}/>:section==='ai-advisor'?<GuideAdvisorLogs/>:section==='x-downloads'?<XDownloads/>:section==='ai-presets'?<AiPresets canEdit={can(admin,'members','update')}/>:section==='traffic'?<Traffic/>:section==='landing-links'?<LandingLinks canEdit={can(admin,'settings','update')}/>:section==='ai-photo'?<AiPhotoGrants canUpdate={can(admin,'members','update')}/>:section==='reserved-handles'?<ReservedHandles canCreate={can(admin,'reserved-handles','create')} canUpdate={can(admin,'reserved-handles','update')} canDelete={can(admin,'reserved-handles','delete')}/>:section==='invites'?<Invites canCreate={can(admin,'invites','create')} canUpdate={can(admin,'invites','update')} canDelete={can(admin,'invites','delete')} canTerms={can(admin,'settings','update')}/>:section==='members'?<Members admin={admin}/>:section==='content'?<Content admin={admin}/>:section==='memberships'?<Memberships superAdmin={admin.role==='SUPER_ADMIN'}/>:section==='revenue'?<><Revenue canReject={can(admin,'revenue','create')}/>{admin.manualPayouts&&<><PayoutList canReveal={can(admin,'revenue','create')}/><ManualPayouts canUpdate={can(admin,'revenue','create')}/></>}</>:section==='beans'?<Beans canCreate={can(admin,'beans','create')} canUpdate={can(admin,'beans','update')} superAdmin={admin.role==='SUPER_ADMIN'} manual={!!admin.manualPayouts}/>:section==='logs'?<Logs canViewMembers={can(admin,'members','view')}/>:section==='support'?<Support admin={admin}/>:<>{can(admin,'content')&&<Categories canCreate={can(admin,'content','create')} canUpdate={can(admin,'content','update')}/>}{can(admin,'settings')&&<Policy canUpdate={can(admin,'settings','update')}/>}</>;}
function FeedVisibility({canEdit}:{canEdit:boolean}){
 const path='/admin/general-feed-visibility',state=useData<{visible:boolean}>(path),confirm=useConfirm(),snackbar=useSnackbar();
 const [saving,setSaving]=useState(false),[error,setError]=useState('');
 async function change(visible:boolean){
  if(visible&&!await confirm({title:'일반 피드에 NSFW 게시글을 표시할까요?',message:'회원과 비회원의 전체 피드와 분야별 피드에 적용됩니다.',actionLabel:'표시하기'}))return;
  setSaving(true);setError('');
  try{await api(path,{visible},'PUT');state.reload();snackbar(visible?'일반 피드에 NSFW 게시글을 표시합니다.':'일반 피드에서 NSFW 게시글을 숨겼습니다.');}
  catch(e){setError(e instanceof Error?e.message:'설정을 저장하지 못했습니다.');}finally{setSaving(false);}
 }
 return <section><h2>일반 피드 NSFW 노출</h2><State {...state}/>{state.data&&<div className="actions"><strong>{state.data.visible?'표시 중':'숨김 중'}</strong>{canEdit&&<button type="button" disabled={saving||state.loading} onClick={()=>void change(!state.data!.visible)}>{state.data.visible?'숨기기':'표시하기'}</button>}</div>}{error&&<p role="alert">{error}</p>}</section>;
}
function EventManagement({canEdit}:{canEdit:boolean}){
 const state=useData<{id:string;title:string;visible:boolean}[]>('/admin/events');
 const [saving,setSaving]=useState(''),snackbar=useSnackbar();
 async function change(id:string,visible:boolean){
  setSaving(id);
  try{await api('/admin/events/'+id,{visible},'PUT');state.reload();snackbar(visible?'이벤트를 공개했습니다.':'이벤트를 비공개로 전환했습니다.');}
  catch(e){snackbar(e instanceof Error?e.message:'공개 여부를 저장하지 못했습니다.');}
  finally{setSaving('');}
 }
 return <section className="event-manager"><p>비공개로 전환하면 이벤트 목록과 상세 페이지에서 숨겨지고 신규 혜택 지급이 중단됩니다.</p>
  <State {...state}/>{state.data?.map(event=><label className="event-manager-row" key={event.id}>
   <strong>{event.title}</strong><span>{saving===event.id?'저장 중':event.visible?'공개':'비공개'}</span>
   <input type="checkbox" role="switch" aria-label={event.title+' 공개'} checked={event.visible} disabled={!canEdit||!!saving||state.loading} onChange={e=>void change(event.id,e.target.checked)}/>
  </label>)}</section>;
}
// 2026-12-11 user decision: show/hide the bean features (server admin/bean-visibility, on by default). Off: members no longer
// see bean menus, charging or the shop exchange banner, and new charges are refused; balances, refunds and payouts keep working.
function BeanVisibility({canEdit}:{canEdit:boolean}){
 const path='/admin/bean-visibility',state=useData<{visible:boolean}>(path),snackbar=useSnackbar();
 const [saving,setSaving]=useState(false);
 async function change(visible:boolean){
  setSaving(true);
  try{await api(path,{visible},'PUT');state.reload();snackbar(visible?'콩 기능을 켰습니다.':'콩 기능을 껐습니다. 새 충전이 멈춥니다.');}
  catch(e){snackbar(e instanceof Error?e.message:'설정을 저장하지 못했습니다.');}finally{setSaving(false);}
 }
 return <section><h2>콩 기능(메뉴·충전·상점 교환 배너)</h2><State {...state}/>{state.data&&<div className="actions"><strong>{state.data.visible?'켜짐':'꺼짐'}</strong>{canEdit&&<button type="button" disabled={saving||state.loading} onClick={()=>void change(!state.data!.visible)}>{state.data.visible?'끄기':'켜기'}</button>}</div>}</section>;
}
function TipVisibility({canEdit}:{canEdit:boolean}){
 const path='/admin/tip-visibility',state=useData<{visible:boolean}>(path),snackbar=useSnackbar();
 const [saving,setSaving]=useState(false);
 async function change(visible:boolean){
  setSaving(true);
  try{await api(path,{visible},'PUT');state.reload();snackbar(visible?'후원 버튼을 표시합니다.':'후원 버튼을 숨겼습니다.');}
  catch(e){snackbar(e instanceof Error?e.message:'설정을 저장하지 못했습니다.');}finally{setSaving(false);}
 }
 return <section><h2>게시글·프로필 후원 버튼</h2><State {...state}/>{state.data&&<div className="actions"><strong>{state.data.visible?'표시 중':'숨김 중'}</strong>{canEdit&&<button type="button" disabled={saving||state.loading} onClick={()=>void change(!state.data!.visible)}>{state.data.visible?'끄기':'켜기'}</button>}</div>}</section>;
}
// 2026-12-02 user decision (re-confirmed 12-06): emergency stop for new PortOne card payments (server admin/portone-card,
// on by default). Off: the shop stops offering the card and new card payments are refused; paid orders still confirm and refund.
function PortOneCardSwitch({canEdit}:{canEdit:boolean}){
 const path='/admin/portone-card',state=useData<{enabled:boolean}>(path),snackbar=useSnackbar();
 const [saving,setSaving]=useState(false);
 async function change(enabled:boolean){
  setSaving(true);
  try{await api(path,{enabled},'PUT');state.reload();snackbar(enabled?'포트원 카드 결제를 다시 받습니다.':'포트원 카드 결제를 멈췄습니다. 이미 결제한 주문의 확인·환불은 계속됩니다.');}
  catch(e){snackbar(e instanceof Error?e.message:'설정을 저장하지 못했습니다.');}finally{setSaving(false);}
 }
 return <section><h2>AI 이용권 포트원 카드 결제</h2><State {...state}/>{state.data&&<div className="actions"><strong>{state.data.enabled?'받는 중':'멈춤'}</strong>{canEdit&&<button type="button" disabled={saving||state.loading} onClick={()=>void change(!state.data!.enabled)}>{state.data.enabled?'긴급 중지':'다시 받기'}</button>}</div>}</section>;
}
function Overview(){const state=useData<Row>('/admin/overview');return <><State {...state}/>{state.data&&<>{state.data.aiPhoto&&<AiUsage data={state.data.aiPhoto}/>}<h2 className="operations-title">운영 현황</h2><div className="metrics">{[['members','회원'],['creators','크리에이터'],['posts','게시물'],['reports','미처리 신고'],['inquiries','미답변 문의'],['failedPayments','실패 결제'],['pendingWithdrawals','처리 중 출금'],['undeliveredEvents','미발송 운영 알림']].map(([key,label])=><article key={key}><span>{label}</span><strong>{state.data![key].toLocaleString()}<small>건</small></strong></article>)}</div><section><h2>배치 상태</h2>{state.data.jobs.length?<p>마지막 확인: {date(state.data.jobs[0].completed_at)}</p>:<EmptyState>아직 배치 실행 기록이 없습니다.</EmptyState>}</section></>}</>;}
// type filters 팬/크리에이터 (server admin/members?type=, 2026-11-01).
// 2026-11-24 (탈퇴 후 재가입 허용): withdrawn rows show the original email (server released_email) and '탈퇴 날짜'; an account
// that signed up again after withdrawing shows '· 재가입' (server rejoined_from = the person's first withdrawn account), and
// '· 이전 계정 제한 승계' while it carries an earlier account's restriction (server suspension_from, cleared when lifted).
// 2026-11-24: AI 이용권 column — send/revoke operator AI photo 이용권 to any member (AiCredits, members.view/update).
// 2026-11-23 user decision (가입 시 첫 유입 utm 저장): utm_source / utm_campaign of the signup's first visit (exact match, server
// admin/members?utmSource=&utmCampaign=) and a 첫 유입 column.
const UTM_INPUT='[A-Za-z0-9_.\\-]{1,40}';
const utmQuery=(utm:{source:string;campaign:string})=>(utm.source?'&utmSource='+encodeURIComponent(utm.source):'')+(utm.campaign?'&utmCampaign='+encodeURIComponent(utm.campaign):'');
// 2026-12-08 user decision (회원 게시물 가입 유도): the member post whose blurred preview led to the signup, shown under the entry.
type EntrySource={utmSource?:string;utmMedium?:string;utmCampaign?:string;utmContent?:string;landingPath?:string;signupPost?:{id:string;title:string;authorId:string}|null}|null|undefined;
const entryLabel=(e:EntrySource)=>e?[e.utmSource,e.utmMedium,e.utmCampaign,e.utmContent].filter(Boolean).join(' · ')||e.landingPath||'-':'-';
function MemberCardCredits({balance:b}:{balance:Row|null}){
 if(!b)return <p>이용권 잔액 미집계</p>;
 const rewards=b.rewardSources,shared=b.sharedSources;
 const amount=(n:number|null|undefined)=>n==null?'구분 불가':n+'장';
 return <div className="member-card-credits">
  <div className="credit-head">사진 편집 가능 총량<strong>{b.remaining}장</strong></div>
  <dl>
   <dt>오늘 기본 제공</dt><dd>{b.freeRemaining}장 남음 / {b.dailyLimit}장</dd>
   <dt>회원가입 보상</dt><dd>{amount(rewards?.signup)}</dd>
   <dt>친구 공유 보상</dt><dd>{b.shareAttempts==null?'미집계':`오늘 도전 +${b.shareAttempts}회`}</dd>
   <dt>게임 획득</dt><dd>{amount(rewards?.game)}</dd>
   <dt>유료 이용권 <small>구매·구독</small></dt><dd>{amount(shared?.shop)}</dd>
   <dt>운영자 지급</dt><dd>{amount(shared&&rewards?shared.admin+rewards.operator:shared?.admin)}{!rewards&&shared?' (공용)':''}</dd>
   {!!rewards?.other&&<><dt>기타 사진 보상</dt><dd>{amount(rewards.other)}</dd></>}
   {!rewards&&<><dt>출처 미구분 사진 보상</dt><dd>{amount(b.rewardRemaining)}</dd></>}
   {!shared&&<><dt>출처 미구분 공용권</dt><dd>{amount(b.paidRemaining)}</dd></>}
  </dl>
 </div>;
}
function MemberList({rows,columns,mobile,count,sums}:{count:number;sums?:Record<string,string>;rows:Row[];columns:Column[];mobile:boolean}){
 const [detail,setDetail]=useState<string|null>(null);
 if(!mobile)return <Table count={count} sums={sums} rows={rows} columns={columns}/>;
 if(!rows.length)return <EmptyState/>;
 const selected=rows.find(row=>row.id===detail);
 const cell=(column:Column,row:Row)=>column.render?column.render(row):String(row[column.key]??'없음');
 const favorite=columns.find(column=>column.key==='media_favorite')!;
 const library=columns.find(column=>column.key==='aiLibrary')!;
 const phone=columns.find(column=>column.key==='phone')!;
 const history=columns.find(column=>column.key==='aiHistory')!;
 return <><p className="member-total">전체 합계 {totalUnit(count,"명")} · {sums?.spendableBeans} · {sums?.aiCredits}</p><ul className="member-mobile-list">{rows.map(row=>{
  const name=row.creator?.display_name||row.nickname;
  const handle=row.creator?.handle||row.preferred_username;
  const photo=row.enabled&&!row.withdrawn_at&&(row.creator?.avatar||row.picture);
  const src=typeof photo==='string'?(photo.startsWith('/')&&!photo.startsWith('//')?frontOrigin(window.location.hostname)+photo:/^https?:\/\//i.test(photo)?photo:undefined):undefined;
  return <li key={row.id}>
   <div className="member-mobile-line">
    <Avatar src={src} name={name} size={40}/>
    <button className="member-identity" onClick={()=>setDetail(row.id)}><strong>{name}</strong><small>{row.creator?'크리에이터':'일반회원'}{handle?' · @'+handle:''} · {totalUnit(row.spendableBeans,'콩')}</small></button>
    {cell(favorite,row)}
    <button className="member-more" aria-label={name+' 더보기'} onClick={()=>setDetail(row.id)}>더보기</button>
   </div>
   <dl className="member-contact">
    <dt>이름</dt><dd>{row.name||'미등록'}</dd>
    <dt>로그인 이메일</dt><dd>{row.withdrawn_at&&row.released_email?row.released_email:row.email}</dd>
    <dt>휴대폰</dt><dd>{cell(phone,row)}</dd>
   </dl>
   <div className="member-logins"><div><small>최근 로그인 · 한국시간</small><b>{row.loginActivity?.last?date(row.loginActivity.last):'기록 없음'}</b></div><div><small>로그인 횟수 · 기록 기준</small><b>{row.loginActivity?row.loginActivity.count+'회':'미집계'}</b></div></div>
   <div className="member-shortcuts">{cell(library,row)}{cell(history,row)}</div>
   <MemberCardCredits balance={row.aiPhotoBalance}/>
   <div className="member-credit-row">{cell(columns.find(c=>c.key==='sharedCredits')!,row)}</div>

  </li>;
 })}</ul>{selected&&<ConfirmDialog title={(selected.creator?.display_name||selected.nickname)+' 회원 관리'} onCancel={()=>setDetail(null)}>
  <dl className="member-detail">{columns.filter(c=>c!==favorite&&c!==library&&c!==history).map(c=><div key={c.key}><dt>{c.label}</dt><dd>{cell(c,selected)}</dd></div>)}</dl>
  <DialogActions><button onClick={()=>setDetail(null)}>닫기</button></DialogActions>
 </ConfirmDialog>}</>;
}
function Members({admin}:{admin:Admin}){const mobile=useMobileList(),[filtersOpen,setFiltersOpen]=useState(false);

 const [initialSearch]=useState(()=>typeof window==='undefined'?'':(new URLSearchParams(window.location.search).get('search')||'').trim().slice(0,100));
 const [search,setSearch]=useState(initialSearch),[draft,setDraft]=useState(initialSearch),[type,setType]=useState(''),[utm,setUtm]=useState({source:'',campaign:''}),[utmDraft,setUtmDraft]=useState({source:'',campaign:''}),[page,setPage]=useState(1),state=useData<Row>(`/admin/members?page=${page}&search=${encodeURIComponent(search)}${type?'&type='+type:''}${utmQuery(utm)}&totals=1`);return <section className="members-panel"><form className="filters member-filters" data-expanded={filtersOpen} onSubmit={e=>{e.preventDefault();setPage(1);setSearch(draft);setUtm({source:utmDraft.source.trim(),campaign:utmDraft.campaign.trim()});}}><label>회원 구분<select value={type} onChange={e=>{setType(e.target.value);setPage(1);}}><option value="">전체</option><option value="fan">팬(일반 회원)</option><option value="creator">크리에이터</option></select></label><label>회원 검색<input placeholder="이름, 이메일, 활동명, 아이디, 휴대폰 번호" maxLength={100} value={draft} onChange={e=>setDraft(e.target.value)}/></label><label>첫 유입 utm_source<input placeholder="예: instagram" maxLength={40} pattern={UTM_INPUT} value={utmDraft.source} onChange={e=>setUtmDraft({...utmDraft,source:e.target.value})}/></label><label>첫 유입 utm_campaign<input placeholder="정확히 일치" maxLength={40} pattern={UTM_INPUT} value={utmDraft.campaign} onChange={e=>setUtmDraft({...utmDraft,campaign:e.target.value})}/></label><button className="member-search">검색</button>{mobile&&<button type="button" className="member-filter-toggle" aria-expanded={filtersOpen} onClick={()=>setFiltersOpen(!filtersOpen)}>필터{type||utm.source||utm.campaign?' •':''}</button>}</form><State {...state}/>{state.data&&<><MemberList count={state.data.total} sums={{spendableBeans:totalUnit(state.data.sums?.beans,"콩"),aiCredits:totalUnit(state.data.sums?.credits,"장")+(state.data.sums?.unavailable?` (잔액 미집계 ${state.data.sums.unavailable}명)`:"")}} mobile={mobile} rows={state.data.items} columns={[{key:'media_favorite',label:'즐겨찾기',render:r=><MemberFavorite row={r} canEdit={can(admin,'members','update')} reload={state.reload}/>},{key:'nickname',label:'활동명'},{key:'name',label:'이름',render:r=>r.name||'미등록'},{key:'preferred_username',label:'사용자 아이디'},{key:'aiLibrary',label:'보관함',render:r=><MemberAiLibraryButton memberId={r.id} name={r.creator?.display_name||r.nickname}/>},{key:'email',label:'이메일',render:r=>r.withdrawn_at&&r.released_email?r.released_email:r.email},{key:'phone',label:'휴대폰 번호',render:r=><MemberPhone id={r.id} phone={r.phone??null} canReveal={admin.role==='SUPER_ADMIN'}/>},{key:'creator',label:'크리에이터',render:r=>r.creator?.display_name||'일반 회원'},{key:'enabled',label:'계정 상태',render:r=>r.withdrawn_at?`탈퇴 ${date(r.withdrawn_at)}`:(r.enabled?'활성':'비활성')+(r.rejoined_from?' · 재가입':'')+(r.suspension_from?' · 이전 계정 제한 승계':'')},{key:'status',label:'계정 인증 상태'},{key:'verification',label:'크리에이터 인증',render:r=>!r.creator?'해당 없음':<><CreatorVerification row={r} canEdit={can(admin,'members','update')} reload={state.reload}/>{r.creator.is_verified!==true&&admin.manualPayouts&&can(admin,'revenue','create')&&<ClosingPayout creatorId={r.id} name={r.creator.display_name||r.nickname}/>}{r.creator.is_verified!==true&&admin.manualPayouts&&admin.role==='SUPER_ADMIN'&&!!admin.beanSupport&&<ClosingBeanPayout creatorId={r.id} name={r.creator.display_name||r.nickname}/>}</>},{key:'suspension',label:'이용 제한',render:r=><MemberSuspension member={r as SuspendableMember} canEdit={can(admin,'members','update')} reload={state.reload}/>},{key:'spendableBeans',label:'보유콩',render:r=>typeof r.spendableBeans==='number'?`${r.spendableBeans.toLocaleString('ko-KR')}콩`:'–'},{key:'aiCredits',label:'사진 편집 가능 총량',render:r=><div className="actions"><span>{r.aiPhotoBalance? <><strong>총 {r.aiPhotoBalance.remaining}장</strong><br/><small>오늘 무료 {r.aiPhotoBalance.freeRemaining}장 + 사진 보상·지급 {r.aiPhotoBalance.rewardRemaining}장 + 공용 {r.aiPhotoBalance.paidRemaining}장</small></>:'미집계'}</span><AiCreditsButton memberId={r.id} name={r.creator?.display_name||r.nickname} canUpdate={can(admin,'members','update')} onChanged={state.reload}/>{r.enabled&&!r.creator&&r.aiPhotoBalance&&can(admin,'members','update')&&<ResetFanAiQuotaButton memberId={r.id} name={r.nickname} usedToday={r.aiPhotoBalance.usedToday} onChanged={state.reload}/>}</div>},{key:'sharedCredits',label:'사진·영상 공용 이용권',render:r=><SharedCreditsButton memberId={r.id} name={r.creator?.display_name||r.nickname} balance={r.aiPhotoBalance?.paidRemaining??null} sources={r.aiPhotoBalance?.sharedSources} canViewPurchases={can(admin,'shop','view')} canSend={r.enabled&&!r.withdrawn_at&&can(admin,'members','update')} onChanged={state.reload}/>},{key:'aiHistory',label:'AI 사진 기록',render:r=><MemberAiHistoryButton memberId={r.id} name={r.creator?.display_name||r.nickname}/>},{key:'terms',label:'수수료·출금 조건',render:r=><MemberTerms memberId={r.id} name={r.creator?.display_name||r.nickname} canEdit={can(admin,'members','update')&&can(admin,'settings','update')}/>},{key:'created_at',label:'가입일',render:r=>date(r.created_at)},{key:'entry',label:'첫 유입',render:r=><>{entryLabel(r.entry)}{r.entry?.signupPost&&<div className="muted">유입 게시물 <a href={`${frontOrigin(window.location.hostname)}/service/post/${r.entry.signupPost.id}`} target="_blank" rel="noreferrer">{r.entry.signupPost.title||'(제목 없음)'}</a></div>}</>},...(can(admin,'referrals','create')?[{key:'referral',label:'레퍼럴',render:(r:Row)=><ReferralLinkButton memberId={r.id}/>}]:[]),...(admin.role==='SUPER_ADMIN'?[{key:'erase',label:'삭제',render:(r:Row)=><MemberErase member={r as ErasableMember} reload={state.reload}/>}]:[])]}/><Pager page={page} total={state.data.total} onChange={setPage}/></>}</section>;}
function MemberFavorite({row,canEdit,reload}:{row:Row;canEdit:boolean;reload:()=>void}){
 const [busy,setBusy]=useState(false),[error,setError]=useState('');
 const favorite=Boolean(row.media_favorite);
 const label=`${row.nickname} 즐겨찾기 ${favorite?'해제':'설정'}`;
 async function toggle(){
  setBusy(true);setError('');
  try{await api(`/admin/members/${encodeURIComponent(row.id)}/favorite`,{favorite:!favorite},'PUT');reload();}
  catch(e){setError(e instanceof Error?e.message:'즐겨찾기를 저장하지 못했습니다.');}
  finally{setBusy(false);}
 }
 return <><button type="button" className="ai-trial-star" aria-pressed={favorite} aria-label={label} title={label} disabled={!canEdit||busy||!!row.withdrawn_at||!!row.purged_at} onClick={toggle}>{favorite?'★':'☆'}</button>{error&&<span role="alert">{error}</span>}</>;
}
function CreatorVerification({row,canEdit,reload}:{row:Row;canEdit:boolean;reload:()=>void}){
 const [busy,setBusy]=useState(false),[error,setError]=useState(''),confirmAction=useConfirm();const verified=row.creator.is_verified===true;
 async function change(){
  if(busy||!await confirmAction({title:verified?'인증 배지 해제':'인증 배지 부여',message:`${row.creator.display_name||row.nickname}님의 인증 배지를 ${verified?'해제':'부여'}할까요? 인증 배지는 크레팬스 파트너 계약 체결을 뜻합니다. ${verified?'해제하면 출금 신청이 막히고, 아직 지급되지 않은 출금 신청은 지급 목록에서 \'계약 미확인\'으로 보류됩니다(잔액은 유지). 판매 중인 멤버십은 모두 중지되며 기존 구독자는 결제한 기간까지만 이용합니다(다음 갱신 없음).':'모두싸인 체결본을 확인한 뒤 부여하세요. 부여하면 바로 출금을 신청하고 새 멤버십을 열 수 있습니다(중지된 멤버십은 크리에이터가 직접 다시 엽니다).'}`,actionLabel:verified?'해제':'부여',danger:verified}))return;
  setBusy(true);setError('');
  try{await api(`/admin/creators/${encodeURIComponent(row.id)}/verification`,{isVerified:!verified},'PUT');reload();}
  catch(e){setError(e instanceof Error?e.message:'인증 상태를 저장하지 못했습니다.');}
  finally{setBusy(false);}
 }
 return <div className="actions"><span>{verified?'인증됨':'미인증'}</span>{canEdit&&<button type="button" disabled={busy} onClick={()=>void change()}>{busy?'저장 중…':verified?'인증 해제':'인증 부여'}</button>}{error&&<span role="alert" className="error">{error}</span>}</div>;
}
function PostPreview({post,close,canEdit}:{post:Row;close:()=>void;canEdit:boolean}){
 const path='/admin/posts/'+encodeURIComponent(post.id)+'/photos';
 const state=useData<{content:string;photos:string[];sensitivePhotos?:string[]}>(path);
 return <ConfirmDialog title={post.title||'게시물 상세'} onCancel={close}>
  <div className="post-preview"><State {...state}/>{state.data&&<>
   {state.data.content&&<p>{state.data.content}</p>}
   {state.data.photos.length?state.data.photos.map((id,i)=><PostPreviewImage key={id} path={path+'/'+encodeURIComponent(id)} index={i} canEdit={canEdit} initialSensitive={state.data?.sensitivePhotos?.includes(id)??false}/>):<p className="muted">첨부된 사진이 없습니다.</p>}
  </>}</div><DialogActions><button type="button" onClick={close}>닫기</button></DialogActions>
 </ConfirmDialog>;
}
function PostPreviewImage({path,index,canEdit,initialSensitive}:{path:string;index:number;canEdit:boolean;initialSensitive:boolean}){
 const [failed,setFailed]=useState(false),[sensitive,setSensitive]=useState(initialSensitive),[busy,setBusy]=useState(false),[error,setError]=useState('');
 const confirmAction=useConfirm();
 async function change(){
  if(!sensitive&&!await confirmAction({title:'민감 사진으로 설정할까요?',message:'이 사진은 사용자가 ‘사진 보기’를 누를 때까지 흐리게 표시됩니다.',actionLabel:'민감 사진으로 설정'}))return;
  setBusy(true);setError('');
  try{const saved=await api<{sensitive:boolean}>(path+'/sensitivity',{sensitive:!sensitive},'PUT');setSensitive(saved.sensitive);}
  catch(e){setError(e instanceof Error?e.message:'설정을 저장하지 못했습니다.');}
  finally{setBusy(false);}
 }
 return <div>{failed?<p role="status">첨부 사진 {index+1}을 불러오지 못했습니다.</p>:<img src={'/api/v1'+path} loading="lazy" alt={`첨부 사진 ${index+1}`} onError={()=>setFailed(true)}/>}
  <label className="sensitive-photo-toggle"><input type="checkbox" checked={sensitive} disabled={busy||!canEdit} onChange={()=>void change()}/>민감 사진 (NSFW)</label>
  {error&&<p role="alert" className="error">{error}</p>}
 </div>;
}
function Content({admin}:{admin:Admin}){const [selected,setSelected]=useState<Row|null>(null),[page,setPage]=useState(1),posts=useData<Row>('/admin/posts?page='+page),reports=useCountedList<Row>('/admin/reports');return <><section><h2>미처리 신고</h2><State {...reports}/>{reports.data&&<Table mobileKey={2} count={reports.total} rows={reports.data} columns={[{key:'target_type',label:'대상',render:r=>reportTargets[r.target_type]||r.target_type},{key:'target_id',label:'대상 ID'},{key:'post',label:'게시물',render:r=><ReportPost post={r.post} open={setSelected}/>},{key:'reason',label:'사유',render:r=>reportReasons[r.reason]||r.reason},{key:'description',label:'내용',render:r=>r.target_type==='COMMENT'?<CommentPreview comment={r.comment}/>:r.target_type==='CHAT_MESSAGE'?<ChatPreview message={r.chatMessage}/>:r.description},...(can(admin,'content','update')?[{key:'action',label:'처리',render:(r:Row)=><ReportAction row={r} reload={reports.reload}/>}]:[])]}/>}</section><section><h2>게시물</h2><State {...posts}/>{posts.data&&<><Table count={posts.data.total} rows={posts.data.items} columns={[{key:'title',label:'제목',render:r=><button type="button" className="post-preview-link" onClick={()=>setSelected(r)}>{r.title||'제목 없음'}</button>},{key:'user_sub',label:'작성자 ID'},{key:'status',label:'상태',render:r=>r.is_deleted?'삭제':status(r.status)},{key:'is_membership',label:'공개 범위',render:r=>r.is_membership?'구독 전용':'전체'},{key:'visibility',label:'공개 상태',render:r=>r.is_deleted?'—':<PostVisibility post={r as VisiblePost} canEdit={can(admin,'content','update')} reload={posts.reload}/>},{key:'moderation',label:'운영 조치',render:r=>r.is_deleted?'—':<PostModeration post={r as ModeratedPost} canEdit={can(admin,'content','update')} reload={posts.reload}/>},{key:'review_hours_hidden',label:'심사 시간 숨김',render:r=>r.is_deleted?'—':<PostReviewHours post={r as ReviewHoursPost} canEdit={can(admin,'content','update')} reload={posts.reload}/>},{key:'created_at',label:'등록일',render:r=>date(r.created_at)}]}/><Pager page={page} total={posts.data.total} onChange={setPage}/></>}</section><ChatMessages canEdit={can(admin,'content','update')}/>{selected&&<PostPreview canEdit={can(admin,'content','update')&&!selected.is_deleted} key={selected.id} post={selected} close={()=>setSelected(null)}/>}</>;}
function ReportAction({row,reload}:{row:Row;reload:()=>void}){const [note,setNote]=useState(''),[publicReason,setPublicReason]=useState(''),[busy,setBusy]=useState(false),[error,setError]=useState(''),confirmAction=useConfirm();async function resolve(state:string,hide=false){const chat=row.target_type==='CHAT_MESSAGE';if(!await confirmAction(hide&&chat?{title:'메시지 삭제하고 처리 완료',message:'익명 채팅 메시지를 삭제하고 신고를 처리 완료로 변경할까요? 처리 메모가 삭제 사유로 기록됩니다.',actionLabel:'삭제하고 처리 완료',danger:true}:hide?{title:'댓글 숨기고 처리 완료',message:'댓글을 숨기고 신고를 처리 완료로 변경할까요? 처리 메모는 내부 숨김 사유로 기록되고, 당사자에게 보일 사유는 앱 알림과 이메일로 댓글 작성자에게 전달됩니다.',actionLabel:'숨기고 처리 완료',danger:true}:state==='RESOLVED'?{title:'신고 처리 완료',message:'신고를 처리 완료로 변경할까요? 게시물은 자동으로 숨겨지지 않으니 필요하면 아래 게시물 표의 운영 조치에서 숨기세요.',actionLabel:'처리 완료'}:{title:'신고 기각',message:'신고를 기각할까요?',actionLabel:'기각'}))return;setBusy(true);setError('');try{if(hide&&chat)await removeChatMessage(row.target_id,note);else if(hide)await api(`/admin/comments/${row.target_id}/moderation`,{hidden:true,reason:note,publicReason});await api(`/admin/reports/${row.id}/resolve`,{status:state,note});reload();}catch(e){setError((e as Error).message);}finally{setBusy(false);}}return <div className="actions"><input aria-label="신고 처리 메모" placeholder="처리 메모" maxLength={2000} value={note} onChange={e=>setNote(e.target.value)}/>{row.target_type==='COMMENT'&&row.comment&&!row.comment.hidden&&!row.comment.is_deleted&&<><input aria-label="당사자에게 보일 사유" placeholder="당사자에게 보일 사유" aria-description="댓글을 숨기면 앱 알림과 이메일로 발송됩니다." maxLength={500} value={publicReason} onChange={e=>setPublicReason(e.target.value)}/><small className="field-hint">댓글을 숨기면 이 사유가 앱 알림과 이메일로 발송됩니다.</small><button disabled={busy||!note.trim()||!publicReason.trim()} onClick={()=>resolve('RESOLVED',true)}>댓글 숨기고 처리 완료</button></>}{row.target_type==='CHAT_MESSAGE'&&row.chatMessage&&!row.chatMessage.is_deleted&&<button disabled={busy||!note.trim()} onClick={()=>resolve('RESOLVED',true)}>메시지 삭제하고 처리 완료</button>}<button disabled={busy||!note.trim()} onClick={()=>resolve('RESOLVED')}>처리 완료</button><button disabled={busy||!note.trim()} onClick={()=>resolve('REJECTED')}>기각</button>{error&&<span role="alert" className="error">{error}</span>}</div>;}
const financialColumns=[{key:'count',label:'결제 건수',numeric:true},amount('gross','승인 금액'),amount('refunds','환불액'),amount('netSales','환불 차감 금액'),amount('platformFees','플랫폼 수수료'),amount('creatorNet','크리에이터 귀속액')];
function Revenue({canReject}:{canReject:boolean}){const today=new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Seoul',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date()),[draft,setDraft]=useState({from:today.slice(0,8)+'01',to:today}),[range,setRange]=useState(draft),[rejected,setRejected]=useState(''),[page,setPage]=useState(1),[tab,setTab]=useState('daily');const query=`from=${range.from}&to=${range.to}`,revenue=useData<Row>(`/admin/revenue?${query}&page=${tab==='creators'?page:1}`),payments=useData<Row>(`/admin/payments?${query}&page=${tab==='payments'?page:1}`),withdrawals=useData<Row>(`/admin/withdrawals?page=${tab==='withdrawals'?page:1}`),valid=!!draft.from&&!!draft.to&&draft.from<=draft.to&&(+new Date(draft.to)-+new Date(draft.from))/86400000<366;
return <div className="finance-scroll"><form className="filters" onSubmit={e=>{e.preventDefault();if(valid){setRange(draft);setPage(1);}}}><label>시작일<input type="date" required value={draft.from} max={draft.to} onChange={e=>setDraft({...draft,from:e.target.value})}/></label><label>종료일<input type="date" required min={draft.from} value={draft.to} onChange={e=>setDraft({...draft,to:e.target.value})}/></label><button className="primary" disabled={!valid}>조회</button><span className="muted">최대 366일 · 한국 시간</span></form><p className="notice">승인일 기준 원결제 집계입니다. 이후 환불도 원결제 기간에 반영됩니다. 수수료는 PG 비용·세금 등 차감 전이며 순이익이 아닙니다. 테스트 결제가 포함될 수 있고 PG 정산 대사를 대신하지 않습니다.</p><State {...revenue}/>{revenue.data&&<div className="metrics">{financialColumns.map(c=><article key={c.key}><span>{c.label}</span><strong>{c.key==='count'?revenue.data!.summary[c.key]+'건':won(revenue.data!.summary[c.key])}</strong></article>)}</div>}<div className="tabs">{[['daily','일별'],['creators','크리에이터별'],['payments','결제 내역'],['withdrawals','출금 내역']].map(([key,label])=><button key={key} aria-pressed={tab===key} onClick={()=>{setTab(key);setPage(1);}}>{label}</button>)}</div>{tab==='daily'&&revenue.data&&<Table sums={Object.fromEntries(financialColumns.map(c=>[c.key,totalUnit(revenue.data?.summary[c.key],c.key==="count"?"건":"원")]))} rows={revenue.data.daily} columns={[{key:'date',label:'승인일'},...financialColumns]}/>}{tab==='creators'&&revenue.data&&<><Table sums={Object.fromEntries(financialColumns.map(c=>[c.key,totalUnit(revenue.data?.summary[c.key],c.key==="count"?"건":"원")]))} rows={revenue.data.creators.items} columns={[{key:'name',label:'크리에이터'},...financialColumns]}/><Pager page={page} total={revenue.data.creators.total} onChange={setPage}/></>}{tab==='payments'&&<><p className="muted">주문 생성일 기준입니다. 위 승인일 집계와 기간 기준이 다릅니다.</p><State {...payments}/>{payments.data&&<><Table count={payments.data.total} sums={{amount:totalUnit(payments.data.amount,"원")}} rows={payments.data.items} columns={[{key:'id',label:'주문 ID'},amount('amount','금액'),{key:'status',label:'상태',render:r=>status(r.status)},{key:'failure_code',label:'실패 코드'},{key:'paid_at',label:'승인일',render:r=>date(r.paid_at)},{key:'created_at',label:'생성일',render:r=>date(r.created_at)}]}/><Pager page={page} total={payments.data.total} onChange={setPage}/></>}</>}{tab==='withdrawals'&&<><p className="muted">전체 출금 신청 조회입니다. 상단 날짜 필터는 적용되지 않습니다.</p>{rejected&&<p role="status" className="muted">{rejected}</p>}<State {...withdrawals}/>{withdrawals.data&&<><Table count={withdrawals.data.total} sums={{amount:totalUnit(withdrawals.data.amount,"원")}} rows={withdrawals.data.items} columns={[{key:'id',label:'출금 ID'},{key:'creator_id',label:'크리에이터 ID'},amount('amount','신청액'),{key:'status',label:'상태',render:r=>status(r.status)},{key:'created_at',label:'신청일',render:r=>date(r.created_at)},...(canReject?[{key:'actions',label:'처리',render:(r:Row)=>r.rejectable?<RejectWithdrawal id={r.id} amount={r.amount} onDone={m=>{setRejected(m);withdrawals.reload();}}/>:null}]:[])]}/><Pager page={page} total={withdrawals.data.total} onChange={setPage}/></>}</>}</div>;}
function Support({admin}:{admin:Admin}){const tickets=useCountedList<Row>('/admin/inquiries');return <><section><h2>문의</h2><p className="muted section-desc">최근 100건</p><State {...tickets}/>{tickets.data&&<Table mobileKey={2} count={tickets.total} rows={tickets.data} columns={[{key:'category',label:'분류'},{key:'title',label:'제목'},{key:'message',label:'내용'},{key:'status',label:'상태',render:r=>status(r.status)},{key:'reply',label:'답변',render:r=>can(admin,'support','update')?<Reply row={r} reload={tickets.reload}/>:(r.reply||'—')} ]}/>}</section><Documents canCreate={can(admin,'support','create')} canUpdate={can(admin,'support','update')}/></>;}
function Reply({row,reload}:{row:Row;reload:()=>void}){const [open,setOpen]=useState(false),[reply,setReply]=useState(row.reply||''),[busy,setBusy]=useState(false),[error,setError]=useState(''),snackbar=useSnackbar();async function save(e:React.FormEvent){e.preventDefault();if(busy)return;setBusy(true);setError('');try{await api(`/admin/inquiries/${row.id}/reply`,{reply});setOpen(false);snackbar('답변을 저장했습니다.');reload();}catch(e){setError((e as Error).message);}finally{setBusy(false);}}return <><button onClick={()=>{setReply(row.reply||'');setError('');setOpen(true);}}>{row.reply?'답변 수정':'답변 등록'}</button>{open&&<ConfirmDialog title={row.reply?'문의 답변 수정':'문의 답변 등록'} onCancel={()=>{if(!busy)setOpen(false);}}><p><strong>{row.title}</strong></p><p className="support-question">{row.message}</p><form onSubmit={save} className="editor"><label>문의 답변<textarea maxLength={10000} required disabled={busy} value={reply} onChange={e=>setReply(e.target.value)}/></label>{error&&<p role="alert" className="error">{error}</p>}<DialogActions><button type="button" disabled={busy} onClick={()=>setOpen(false)}>취소</button><button className="primary" disabled={busy||!reply.trim()||reply===(row.reply||'')}>{busy?'저장 중…':'답변 저장'}</button></DialogActions></form></ConfirmDialog>}</>;}
function Documents({canCreate,canUpdate}:{canCreate:boolean;canUpdate:boolean}){const [open,setOpen]=useState(false),snackbar=useSnackbar(),confirmAction=useConfirm(),kinds=['notice','creator_notice','faq'],state=useCountedList<Row>('/admin/documents'),[editing,setEditing]=useState<Row|null>(null),[title,setTitle]=useState(''),[kind,setKind]=useState(kinds[0]),[body,setBody]=useState(''),[published,setPublished]=useState(false),[banner,setBanner]=useState(false),[studio,setStudio]=useState(false),[busy,setBusy]=useState(false),[message,setMessage]=useState('');const names:Record<string,string>={notice:'전체 공지',creator_notice:'크리에이터 전용 공지',faq:'FAQ'};
function edit(row:Row|null){setOpen(true);setEditing(row);setKind(row?.kind||kinds[0]);setTitle(row?.title||'');setBody(row?.content?.body||row?.content?.paragraphs?.join('\n\n')||'');setPublished(row?.published||false);setBanner(row?.banner_visible===true);setStudio(row?.content?.studioBanner===true);setMessage('');}
async function save(e:React.FormEvent){e.preventDefault();if(busy)return;if(!await confirmAction(kind!=='faq'&&(banner||(kind==='creator_notice'&&studio))&&!published?{title:'초안 띠배너 노출',message:'공지 목록에는 초안으로 남고, 선택한 대상은 띠배너에서 제목과 본문을 볼 수 있어요. 저장할까요?',actionLabel:'노출하고 저장'}:published?{title:'문서 게시',message:'게시된 문서는 서비스에 표시됩니다. 저장할까요?',actionLabel:'게시'}:{title:'초안 저장',message:'초안으로 저장할까요? 서비스에는 표시되지 않습니다.',actionLabel:'초안 저장'}))return;setBusy(true);setMessage('');try{const content=kind!=='faq'?{...(kind==='creator_notice'?{studioBanner:studio}:{}),paragraphs:body.split(/\n\n+/)}:{body};await api('/admin/documents',{id:editing?.id,kind,title,content,published,banner_visible:kind!=='faq'&&banner,category:editing?.category||'',pinned:editing?.pinned||false});setOpen(false);snackbar('문서를 저장했습니다.');state.reload();}catch(e){setMessage((e as Error).message);}finally{setBusy(false);}}
return <section><div className="section-head"><h2>공지·FAQ</h2>{canCreate&&<button className="primary" onClick={()=>edit(null)}>새 문서</button>}</div><State {...state}/>{state.data&&<Table mobileKey={2} count={state.total} rows={state.data.filter(r=>kinds.includes(r.kind))} columns={[{key:'kind',label:'종류',render:r=>names[r.kind]},{key:'title',label:'제목'},{key:'published',label:'상태',render:r=>[r.published?'게시 중':'초안',r.banner_visible?(state.data?.find(d=>d.kind===r.kind&&d.banner_visible)?.id===r.id?'홈 노출 중':'홈 배너 선택'):'',r.kind==='creator_notice'&&r.content?.studioBanner?(state.data?.find(d=>d.kind===r.kind&&d.content?.studioBanner)?.id===r.id?'스튜디오 노출 중':'스튜디오 배너 선택'):''].filter(Boolean).join(' · ')},...(canUpdate?[{key:'edit',label:'편집',render:(r:Row)=><button onClick={()=>edit(r)}>편집</button>}]:[])]}/>}{open&&(editing?canUpdate:canCreate)&&<ConfirmDialog title={editing?'문서 수정':'문서 등록'} onCancel={()=>{if(!busy)setOpen(false);}}><form className="editor" onSubmit={save}><label>종류<select disabled={busy} value={kind} onChange={e=>setKind(e.target.value)}>{kinds.map(k=><option key={k} value={k}>{names[k]}</option>)}</select></label><label>제목<input disabled={busy} value={title} maxLength={200} required onChange={e=>setTitle(e.target.value)}/></label><label>본문<textarea disabled={busy} value={body} required maxLength={50000} onChange={e=>setBody(e.target.value)}/></label><label className="check"><input type="checkbox" disabled={busy} checked={published} onChange={e=>setPublished(e.target.checked)}/>서비스에 게시</label>{kind!=='faq'&&<><label className="check"><input type="checkbox" disabled={busy} checked={banner} onChange={e=>setBanner(e.target.checked)}/>일반 홈 띠배너 노출</label>{kind==='creator_notice'&&<label className="check"><input type="checkbox" disabled={busy} checked={studio} onChange={e=>setStudio(e.target.checked)}/>스튜디오 상단 띠배너 노출</label>}<small>초안도 노출할 수 있어요. 여러 개를 선택하면 최근 수정한 공지 한 개가 표시돼요.</small></>}<DialogActions><button type="button" disabled={busy} onClick={()=>setOpen(false)}>취소</button><button className="primary" disabled={busy||!title.trim()||!body.trim()}>{busy?'저장 중…':'문서 저장'}</button></DialogActions>{message&&<p role="alert" className="error">{message}</p>}</form></ConfirmDialog>}</section>;}
const POLICY_PHRASE='정책 변경';
function Policy({canUpdate}:{canUpdate:boolean}){const state=useData<Row>('/admin/financial-policy'),history=useCountedList<Row>('/admin/financial-policy/history'),[fee,setFee]=useState(''),[hold,setHold]=useState(''),[reason,setReason]=useState(''),[busy,setBusy]=useState(false),[message,setMessage]=useState(''),[confirming,setConfirming]=useState(false),[error,setError]=useState('');useEffect(()=>{if(state.data){setFee(state.data.platformFeeBps===null?'':String(state.data.platformFeeBps/100));setHold(state.data.settlementHoldDays===null?'':String(state.data.settlementHoldDays));}},[state.data]);const bps=Math.round(Number(fee)*100),days=Number(hold),valid=fee!==''&&hold!==''&&/^\d+(\.\d{1,2})?$/.test(fee)&&bps>=0&&bps<=10000&&Number.isInteger(days)&&days>=0&&days<=365&&reason.trim();
function open(e:React.FormEvent){e.preventDefault();if(!state.data||!valid)return;setError('');setConfirming(true);}
async function save(typed:string){if(!state.data)return;setBusy(true);setError('');setMessage('');try{await api('/admin/financial-policy',{expectedVersion:state.data.version,platformFeeBps:bps,settlementHoldDays:days,reason,confirmation:typed},'PUT');setConfirming(false);setMessage('변경했습니다.');setReason('');state.reload();history.reload();}catch(e){setError((e as Error).message);}finally{setBusy(false);}}
const before=state.data?{fee:state.data.platformFeeBps===null?'미설정':(state.data.platformFeeBps/100)+'%',hold:state.data.settlementHoldDays===null?'미설정':state.data.settlementHoldDays+'일'}:null;
return <section><h2>금융 정책</h2><State {...state}/>{state.data&&<form className="editor" onSubmit={open}><p className="muted">현재 버전 {state.data.version} · {state.data.configured?'설정됨':'미설정'}</p><p className="muted">새 멤버십의 최초 결제 처리 시 적용하는 기본값입니다. 크리에이터별 개별 조건이 우선하며, 기존 구독의 갱신에는 최초 결제에 저장된 조건을 유지합니다.</p>
<div className="field"><div className="field-label"><label htmlFor="policy-fee">플랫폼 수수료율 (%)</label><InfoTip below label="플랫폼 수수료율 안내" text="멤버십 정기구독의 최초 결제와 매회 갱신 결제에서 공제하는 플랫폼 수수료율입니다. 결제 금액 × 수수료율을 원 미만 버림해 공제하고, 나머지를 크리에이터 수익으로 기록합니다. 예: 10,000원 결제·20%이면 수수료 2,000원, 크리에이터 수익 8,000원입니다. 멤버십 단건결제에도 적용되며, 콩 후원·출금 수수료와는 별도입니다."/></div><input id="policy-fee" type="number" min="0" max="100" step="0.01" required disabled={!canUpdate} value={fee} onChange={e=>setFee(e.target.value)}/></div>
<div className="field"><div className="field-label"><label htmlFor="policy-hold">정산 보류 기간 (일)</label><InfoTip below label="정산 보류 기간 안내" text="각 멤버십 결제를 시스템에서 완료 처리한 시점부터 해당 수익의 출금 신청을 보류하는 기간입니다. 주말·공휴일을 포함해 1일은 24시간이며, 7일이면 완료 시각에서 168시간 뒤에 기간이 끝납니다. 기간이 지나거나 0일로 설정해도 PG 실제 입금 확인 등 다른 출금 조건을 충족해야 합니다. 자동 송금일이나 구독 이용기간을 뜻하지 않으며, 콩 후원에는 적용되지 않습니다."/></div><input id="policy-hold" type="number" min="0" max="365" step="1" required disabled={!canUpdate} value={hold} onChange={e=>setHold(e.target.value)}/></div>{canUpdate?<><label>변경 사유<textarea required maxLength={500} value={reason} onChange={e=>setReason(e.target.value)}/></label><div className="button-with-info"><button className="primary" disabled={busy||!valid}>정책 변경</button><InfoTip text="정책 변경 시 변경 확인 문구를 직접 타이핑해야 합니다."/></div></>:<p className="notice">금융 정책 변경 권한이 없어 조회만 할 수 있습니다.</p>}{message&&<p role="status">{message}</p>}</form>}
{confirming&&before&&<TypedConfirmDialog title="금융 정책 변경" phrase={POLICY_PHRASE} actionLabel="정책 변경" busyLabel="변경 중…" busy={busy} error={error} onCancel={()=>setConfirming(false)} onConfirm={typed=>void save(typed)}><p>변경 후 새 멤버십의 최초 결제 처리를 시작할 때 적용됩니다. 이미 처리 중이거나 완료된 결제와 기존 구독의 갱신 조건은 바뀌지 않습니다. 크리에이터별 개별 조건이 있으면 해당 항목의 기본값보다 우선합니다.</p><dl className="change-summary"><dt>플랫폼 수수료율</dt><dd>{before.fee} → <strong>{bps/100}%</strong></dd><dt>정산 보류 기간</dt><dd>{before.hold} → <strong>{days}일</strong></dd><dt>변경 사유</dt><dd>{reason}</dd></dl></TypedConfirmDialog>}
<h3>변경 이력</h3><State {...history}/>{history.data&&<Table count={history.total} rows={history.data} columns={[{key:'version',label:'버전'},{key:'platform_fee_bps',label:'수수료율',render:r=>(r.platform_fee_bps/100)+'%'},{key:'settlement_hold_days',label:'보류 일수'},{key:'reason',label:'변경 사유'},{key:'changed_by',label:'변경자 ID'}]}/>}</section>;}

