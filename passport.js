import {TURTLES} from './turtles.js?v=4.0.0-release';

const CLOUD_URL='https://xvotlmdggxpkxyljtvsp.supabase.co',PUBLIC_KEY='sb_publishable_0qwXPiHQNm65GAkuvY3NFg_caU-_zYT';
const STORE='turtle-passport-v1',CODE=/^[a-f0-9]{64}$/;
const words={
  account:['海龟账号','海龜帳號','Account'],board:['全服榜','全服榜','Global'],
  heading:['全服排行榜','全服排行榜','Global leaderboard'],
  rule:['每个账号只记最高分 · 前 50 名','每個帳號只記最高分 · 前 50 名','Best score per account · Top 50'],
  intro:['游客也能玩。登录后，换设备也能接着挑战，最高分可上全服榜。','遊客也能玩。登入後，換裝置也能接著挑戰，最高分可上全服榜。','Play as a guest or sign in to keep your progress across devices and enter the rankings.'],
  signup:['创建账号','建立帳號','Create account'],login:['登录','登入','Sign in'],
  logout:['退出账号','登出帳號','Sign out'],confirm:['确认退出','確認登出','Confirm sign out'],
  warning:['已备份登录码吗？退出将清除本机登录信息和待上传成绩。','已備份登入碼嗎？登出將清除本機登入資訊和待上傳成績。','Saved your code? Signing out clears your login and unsent scores on this device.'],
  code:['粘贴 64 位登录码','貼上 64 位登入碼','Paste 64-character sign-in code'],
  save:['把登录码存好，换设备时用它登录。别发给别人，丢失后无法找回。','把登入碼存好，換裝置時用它登入。別傳給別人，遺失後無法找回。','Keep this code private. You’ll need it on a new device. Lost codes can’t be recovered.'],
  private:['登录码','登入碼','Sign-in code'],show:['查看登录码','查看登入碼','Show code'],
  copy:['复制登录码','複製登入碼','Copy code'],copied:['已复制，请妥善保管。','已複製，請妥善保管。','Copied. Save it somewhere safe.'],
  manual:['已选中，请手动复制。','已選取，請手動複製。','Code selected. Copy it manually.'],
  done:['完成','完成','Done'],back:['返回','返回','Back'],close:['关闭','關閉','Close'],
  busy:['连接中…','連線中…','Connecting…'],retry:['刷新','重新整理','Refresh'],
  empty:['还没有人上榜。','還沒有人上榜。','No scores yet.'],
  offline:['连接中断，稍后重试。仍可在本机游玩。','連線中斷，稍後重試。仍可在本機遊玩。','Connection lost. Try again later. You can still play locally.'],
  disabled:['在线服务暂不可用，仍可在本机游玩。','線上服務暫不可用，仍可在本機遊玩。','Online services unavailable. You can still play locally.'],
  invalid:['登录码无效，请检查后再试。','登入碼無效，請檢查後再試。','Check your sign-in code and try again.'],
  error:['请求失败，请稍后重试。','請求失敗，請稍後重試。','Request failed. Try again later.'],
  memory:['本机无法保存账号，请先备份登录码。','本機無法儲存帳號，請先備份登入碼。','Sign-in could not be saved on this device. Keep a copy of your code.'],
  remove:['请在浏览器中清除此网站的数据以退出。','請在瀏覽器中清除此網站的資料以登出。','Clear this site’s data in your browser to finish signing out.'],
  pending:['有成绩待上传，联网后会重试。','有成績待上傳，連線後會重試。','Unsent scores will retry when connected.'],
  best:['个人最高分','個人最高分','Personal best'],rank:['排名','排名','Rank'],player:['编号','編號','ID'],
  score:['分数','分數','Score'],stage:['海域','海域','Zone'],mode:['海龟 / 难度','海龜 / 難度','Turtle / Level'],
  easy:['低','低','Easy'],normal:['中','中','Normal'],hard:['高','高','Hard']
};

function makeCode(){
  if(!globalThis.crypto?.getRandomValues)throw Error('disabled');
  const bytes=crypto.getRandomValues(new Uint8Array(32));
  return Array.from(bytes,b=>b.toString(16).padStart(2,'0')).join('');
}
function stats(value){
  const {number,seen,best,rank}=value??{};
  if(!Number.isSafeInteger(number)||number<1||typeof seen!=='boolean'||!Number.isSafeInteger(best)||
    !(rank===null||Number.isSafeInteger(rank)))throw Error('error');
  return {number,seen,best,rank};
}

// The login code is sent only in a POST body. Never echo server errors or
// credentials in the DOM, diagnostic messages, URLs or public rankings.
function makeClient(url,key){
  return async function rpc(name,body,timeout=8000,retry=false){
    if(!url.startsWith('https://')||!key)throw Error('disabled');
    const control=new AbortController(),timer=setTimeout(()=>control.abort(),timeout);
    try{
      const result=await fetch(url+'/rest/v1/rpc/turtle_'+name,{
        method:'POST',credentials:'omit',referrerPolicy:'no-referrer',cache:'no-store',redirect:'error',
        headers:{'Content-Type':'application/json',apikey:key},body:JSON.stringify(body),signal:control.signal
      });
      if(result.ok)return await result.json();
      if(result.status===401)throw Error('invalid');
      if(result.status===404)throw Error('expired');
      if(result.status<500)throw Error('error');
    }catch(e){
      if(['invalid','expired','error'].includes(e.message))throw e;
    }finally{clearTimeout(timer);}
    if(retry)return rpc(name,body,timeout);
    throw Error('offline');
  };
}

export function createPassport({lang,booth,cloudUrl=CLOUD_URL,publicKey=PUBLIC_KEY}){
  const dialog=globalThis.document?.createElement('dialog');
  if(!dialog?.showModal)return {open:false,refresh(){},start(){return null;}};
  const rpc=makeClient(cloudUrl,publicKey);
  const t=k=>words[k][lang()==='en'?2:lang()==='zh-Hant'?1:0];
  const accountBtn=document.getElementById('passport-btn'),boardBtn=document.getElementById('ocean-board-btn');
  let user=null,saved=true,replaying=null;
  function load(){
    try{
      const cached=JSON.parse(localStorage.getItem(STORE));
      if(cached&&CODE.test(cached.token))return {...stats(cached),token:cached.token,pending:Array.isArray(cached.pending)?cached.pending.slice(-5):[]};
    }catch{}
    return null;
  }
  function save(){
    try{localStorage.setItem(STORE,JSON.stringify(user));saved=true;}catch{saved=false;}
  }
  function refresh(){
    if(booth())user=null;
    else user??=load();
    accountBtn.hidden=booth();
    accountBtn.textContent=user?'#'+user.number:t('account');
    boardBtn.textContent=t('board');
  }
  function update(owner,result){
    const value=stats(result);
    if(owner===user&&owner.number===value.number){
      user.seen||=value.seen;
      if(value.best>=user.best){user.best=value.best;user.rank=value.rank;}
      save();
    }
    return value;
  }
  // Replay only confirmed runs belonging to the signed-in account. The
  // server's finish call is idempotent, even after a dropped response.
  async function replay(){
    const owner=user;
    if(!owner?.pending.length||booth()||owner===replaying)return;
    replaying=owner;
    try{
      for(const row of [...owner.pending]){
        if(user!==owner||booth())break;
        try{update(owner,await rpc('finish',{...row,token:owner.token},3500));}
        catch(e){if(e.message!=='expired')break;}
        if(user!==owner)break;
        owner.pending=owner.pending.filter(x=>x.run!==row.run);save();
      }
    }finally{if(replaying===owner)replaying=null;}
  }
  function start(difficulty,species){
    if(booth()||!user)return null;
    const owner=user,{token,number}=owner;
    let meeting,submission;
    // Start in the background without delaying play or leaking a rejected promise.
    const opening=rpc('start',{token,difficulty,species}).then(result=>{
      if(!result?.run||typeof result.seen!=='boolean')throw Error('error');
      if(owner===user){owner.seen||=result.seen;save();void replay();}
      return result.run;
    }).catch(()=>null);
    async function ready(){
      const run=await opening;
      if(!run||owner!==user||booth())throw Error('offline');
      return run;
    }
    async function meet(){
      // Even with a stalled opening request, do not hold the encounter for
      // more than 0.5 s of startup plus two 1.65 s network attempts.
      let timer,run;
      try{
        run=await Promise.race([ready(),new Promise((_,reject)=>{
          timer=setTimeout(()=>reject(Error('offline')),500);
        })]);
      }finally{clearTimeout(timer);}
      const result=await rpc('meet',{token,run},1650,true);
      if(typeof result?.escape!=='boolean')throw Error('error');
      owner.seen=true;
      if(user===owner)save();
      return result.escape;
    }
    async function finish(round){
      const row={score:round.score,stage:round.stage,lap:round.ocean?round.lap:0,
        elapsed:Math.floor(round.elapsed),reason:round.outcome};
      if(meeting)await meeting;
      row.run=await ready();
      try{return update(owner,await rpc('finish',{token,...row},3400,true));}
      catch(e){
        if(user===owner&&e.message==='offline'){
          owner.pending=[...owner.pending,row].slice(-5);save();
        }
        throw e;
      }
    }
    return {number,get seen(){return owner.seen;},
      meet(){return meeting??=meet();},finish(round){return submission??=finish(round);}};
  }

  dialog.className='dive-passport';
  dialog.setAttribute('aria-labelledby','passport-title');
  document.body.append(dialog);
  let page=0,idle;
  function activity(){
    clearTimeout(idle);
    if(booth())idle=setTimeout(()=>dialog.close(),60000);
  }
  for(const type of ['keydown','keyup','pointerdown','wheel','click']){
    dialog.addEventListener(type,e=>{e.stopPropagation();activity();});
  }
  dialog.addEventListener('close',()=>{
    if(dialog.open)return;
    page++;clearTimeout(idle);dialog.replaceChildren();
  });
  function el(parent,tag,text='',className=''){
    const node=document.createElement(tag);
    node.className=className;node.textContent=text;parent.append(node);
    return node;
  }
  function button(parent,label,action,primary=false){
    const node=el(parent,'button',t(label),primary?'pass-main':'');
    node.type='button';node.onclick=action;
    return node;
  }
  function panel(title){
    const id=++page;
    dialog.replaceChildren();
    const head=el(dialog,'header');
    el(head,'h2',title).id='passport-title';
    const close=button(head,'close',()=>dialog.close());
    close.setAttribute('aria-label',t('close'));close.textContent='×';
    const body=el(dialog,'div','','pass-body');
    const note=el(dialog,'p','','pass-note');note.setAttribute('role','status');
    if(!dialog.open)dialog.showModal();
    else close.focus();
    dialog.scrollTop=0;activity();
    const current=()=>dialog.open&&page===id;
    const report=k=>{if(current())note.textContent=k?t(k):'';};
    const fail=e=>report(['disabled','invalid','offline'].includes(e.message)?e.message:'error');
    return {body,current,report,fail};
  }
  function displayCode(){
    if(!user||booth())return;
    const {body,current,report}=panel(t('account')+' #'+user.number);
    el(body,'p',t('save'));
    const field=el(body,'textarea');
    field.readOnly=true;field.spellcheck=false;field.value=user.token;field.setAttribute('aria-label',t('private'));
    field.onclick=()=>field.select();
    const actions=el(body,'div','','pass-actions');
    button(actions,'copy',async()=>{
      field.focus();field.select();
      try{await navigator.clipboard.writeText(field.value);if(current())report('copied');}
      catch{if(current()){field.focus();field.select();report('manual');}}
    },true);
    button(actions,'done',()=>dialog.close());
    if(!saved)report('memory');
  }
  function account(fresh=false){
    if(booth())return;
    const {body,current,report,fail}=panel(t('account')+(user?' #'+user.number:''));
    if(user){
      const owner=user,summary=el(body,'div','','pass-stats');
      const best=el(summary,'span'),rank=el(summary,'span');
      const paint=()=>{
        best.textContent=t('best')+'  '+owner.best;rank.textContent=t('rank')+'  '+(owner.rank?'#'+owner.rank:'—');
        report(!saved?'memory':owner.pending.length?'pending':'');
      };
      paint();
      const actions=el(body,'div','','pass-actions');
      button(actions,'show',displayCode,true);
      button(actions,'logout',()=>{
        const view=panel(t('logout'));
        el(view.body,'p',t('warning'));
        const row=el(view.body,'div','','pass-actions');
        button(row,'back',account,true);
        button(row,'confirm',()=>{
          try{localStorage.removeItem(STORE);}catch{view.report('remove');return;}
          user=null;refresh();account();
        });
      });
      if(fresh===true)return;
      rpc('account',{token:owner.token,signup:false}).then(result=>{
        update(owner,result);
        if(current()&&owner===user)paint();
      }).catch(fail);
      return;
    }
    el(body,'p',t('intro'));
    const signup=button(body,'signup',()=>connect(true),true);
    const form=el(body,'form'),entry=el(form,'input');
    entry.placeholder=t('code');entry.type='password';entry.autocomplete='off';
    entry.setAttribute('aria-label',t('code'));entry.spellcheck=false;
    const login=button(form,'login',null);login.type='submit';
    form.onsubmit=e=>{e.preventDefault();return connect(false);};
    async function connect(create){
      if(signup.disabled)return;
      try{
        const token=create?makeCode():entry.value.trim().toLowerCase();
        if(!CODE.test(token)){report('invalid');entry.focus();return;}
        signup.disabled=login.disabled=entry.disabled=true;report('busy');
        const result=stats(await rpc('account',{token,signup:create}));
        if(!current()||booth())return;
        entry.value='';
        user={...result,token,pending:[]};save();refresh();
        if(create)displayCode();else account(true);
      }catch(e){fail(e);}
      finally{signup.disabled=login.disabled=entry.disabled=false;}
    }
  }
  async function board(){
    const {body,current,report,fail}=panel(t('heading'));
    const summary=el(body,'div','','pass-actions');
    el(summary,'p',t('rule'));button(summary,'retry',board);
    report('busy');
    try{
      const result=await rpc('top',{});
      if(!current())return;
      if(!Array.isArray(result?.rows))throw Error('error');
      if(!result.rows.length){report('empty');return;}
      const table=el(body,'table'),head=el(el(table,'thead'),'tr'),list=el(table,'tbody');
      for(const k of ['rank','player','score','stage','mode'])el(head,'th',t(k));
      for(const [i,r] of result.rows.slice(0,50).entries()){
        if(![r.number,r.score,r.stage,r.lap].every(Number.isSafeInteger))continue;
        const row=el(list,'tr','',r.number===user?.number?'pass-me':'');
        const name=TURTLES[r.species]?.[lang()]??'—';
        const level=['easy','normal','hard'].includes(r.difficulty)?t(r.difficulty):'—';
        for(const cell of [i+1,'#'+r.number,r.score,r.lap?'∞ '+r.lap:r.stage+1,name+' · '+level])el(row,'td',cell);
      }
      report('');
    }catch(e){fail(e);}
  }
  accountBtn.onclick=account;boardBtn.onclick=board;
  window.addEventListener('online',replay);
  window.addEventListener('storage',e=>{
    if(booth()||e.key!==null&&e.key!==STORE)return;
    const incoming=load();
    if(incoming&&incoming.token===user?.token){Object.assign(user,incoming);return;}
    if(dialog.open)dialog.close();
    user=incoming;refresh();
  });
  refresh();void replay();
  return {refresh,start,get open(){return dialog.open;}};
}
