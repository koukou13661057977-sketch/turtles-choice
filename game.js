import {FIELD_LIFE,fieldText} from './field-guide.js?v=4.0.0-release';
import {createSoundscape} from './soundscape.js?v=4.0.0-escape';
import {tugNet,ventSide,beginEndless,tickEndless,collectDive,nextStage,endlessSpeed,planDive,returnDive,DIVE_DURATIONS,ABYSS_SECONDS} from './endless.js?v=4.0.0-escape';
import {depthAt,diveDepth} from './descent.js?v=4.0.0-release';
import {DIVE_KEY} from './progress.js?v=4.0.0-escape';
import {OceanWorld} from './world.js?v=4.0.0-escape';
import {DURATION,DIFFICULTIES,difficultyConfig,TRASH_TYPES,newRound,startRound,tickRound,collectNearby,advanceTargets,stageSpeed,reviewType,tide,steer,slowDuration} from './rules.js?v=4.0.0-release';
import {OceanMusic} from './music.js?v=4.0.0-release';
import {STRINGS} from './i18n.js?v=4.0.0-escape';
import {BOARD_KEY,BOOTH_RETURN_SECONDS,localDay,readBoard,addResult,rankedEntries} from './progress.js?v=4.0.0-escape';

import {FOOD_TYPES,isFood} from './catalog.js?v=4.0.0-release';

import {TURTLE_IDS,turtleConfig,TURTLE_GAME_NOTE} from './turtles.js?v=4.0.0-release';
import {planEncounter} from './encounters.js?v=4.0.0-release';
import {nextChallenge} from './debrief.js?v=4.0.0-release';
import {createPerformanceMonitor} from './performance.js?v=4.0.0-release';
import {VICTORY_SECONDS,VICTORY_REDUCED_SECONDS,SPECIAL_VICTORY_SECONDS} from './victory.js?v=4.0.0-release';

import {startEscape,stepEscape,tryBurst,canBurst} from './escape.js?v=4.0.0-escape';
import {createPassport} from './passport.js?v=4.0.0-escape';

const CORAL_LIGHT_SCORE=450;
const CORAL_REVEAL_SECONDS=8.25;
// A MediaQueryList is live. Reuse it instead of registering hundreds of
// thousands of identical media queries over a single high-refresh dive.
let readMedia, motionQuery;
function prefersReducedMotion(){
  if(readMedia!==globalThis.matchMedia){
    readMedia=globalThis.matchMedia;
    motionQuery=globalThis.matchMedia?.('(prefers-reduced-motion: reduce)');
    motionQuery?.addEventListener?.('change',syncGentle);
  }
  return !!motionQuery?.matches;
}

const $=id=>document.getElementById(id);
function saved(key,fallback){try{return localStorage.getItem(key)??fallback;}catch{return fallback;}}
function save(key,value){try{localStorage.setItem(key,value);return true;}catch{return false;}}
const languageSelectors=['lang-btn','pause-lang-btn','result-lang-btn','guide-lang-btn','board-lang-btn'];
const pageLocales={zh:'zh-CN','zh-Hant':'zh-Hant-HK',en:'en'};
const linkLanguage=location.search&&new URLSearchParams(location.search).get('lang');
let lang=Object.hasOwn(STRINGS,linkLanguage)?linkLanguage:saved('turtle-language','zh');
if(!Object.hasOwn(STRINGS,lang))lang='zh';
const tr=(key,vars={})=>(STRINGS[lang][key]??key).replace(/\{(\w+)\}/g,(_,k)=>vars[k]??'');
let soundEnabled=saved('turtle-sound','on')!=='off',highQuality=saved('turtle-quality','high')!=='low';
let musicEnabled=saved('turtle-music','on')!=='off',musicVolume=Math.max(0,Math.min(1,Number(saved('turtle-music-volume','0.65'))||0));
const linkedMode=new URLSearchParams(location.search).get('mode');
let booth=linkedMode==='booth'||(linkedMode!=='normal'&&saved('turtle-booth','off')==='on');
let selectedDifficulty=difficultyConfig(saved('turtle-difficulty','normal')).id,boardDifficulty=selectedDifficulty;
let selectedTurtle=turtleConfig(saved('turtle-species','leatherback')).id,boardSpecies=selectedTurtle;
let stageCardTime=0,mealFeedbackTime=0,milestoneTime=0,milestoneKey='',milestoneStreak=0,encounterBeat='observe';
let renderElapsed=0,renderPhase=0;const performanceMonitor=createPerformanceMonitor();
// Opt-in local QA: ?profile=1 reports observed frame cadence without changing play.
// rAF intervals include browser scheduling; callback wall time is not a GPU timer.
const profileEnabled=location.search?.includes('profile=1');
let profileSeconds=0,profileFrames=0,profileSlowFrames=0,profileWorkMs=0,profileMaxGapMs=0,profileRenders=0;
let mode='home',previousMode='home',panelReturn='home',panelFocus=null,round=newRound(selectedDifficulty,selectedTurtle),world=null;
let player={x:0,y:0},vx=0,vy=0,keys=new Set(),nextSpawn=0,wave=0,trashCount=0;
let expedition=false,cut=null;
let diveBoard=readBoard(saved(DIVE_KEY,''));
let selectedView='first';
const touchKeys=new Map();
let tutorialStep=0,tutorialDone=false,tutorialMove=0,countdownTime=0,lastCount=-1;
let noticeTime=0,toastTime=0,toastKey='',noticeKey='',noticeVars={},last=performance.now(),lastInput=last;
let victory=null;
let audioContext,master,ambience,music,soundscape,ambientLevel=-1,lastMood='';
let board=readBoard(saved(BOARD_KEY,'')),storageAvailable=true,resultId='',resultSaved=false;
let guideType='jelly',guideVariant=0,reviewModel='jelly',guideRect=null,reviewRect=null,layoutDirty=true;
const passport=createPassport({lang:()=>lang,booth:()=>booth});
const hudCache={};
function hudText(id,value){if(hudCache[id]!==value){$(id).textContent=value;hudCache[id]=value;}}
function initAudio(){
  if(audioContext){if(audioContext.state==='suspended')audioContext.resume().catch(()=>{});return;}
  try{
    audioContext=new (window.AudioContext||window.webkitAudioContext)();master=audioContext.createGain();master.gain.value=soundEnabled?.2:0;master.connect(audioContext.destination);ambience=audioContext.createGain();ambience.gain.value=.045;ambience.connect(master);music=new OceanMusic(audioContext,master);soundscape=createSoundscape(audioContext,master);
    // Build one reusable voice at a time while the opening waters play.
    const warm=['wave','ice','chain','knell','pearl','warning','boom','drum','string','stab','call','passing','gill','lock','heart','paddle','strike','ping','answer','alto','whistle','hull','bow'];
    const prepare=()=>{
      soundscape.prepare(warm.shift());
      if(warm.length)setTimeout(()=>globalThis.requestIdleCallback?requestIdleCallback(prepare,{timeout:3400}):prepare(),730);
    };
    setTimeout(prepare,730);
    const buffer=audioContext.createBuffer(1,audioContext.sampleRate*3,audioContext.sampleRate),a=buffer.getChannelData(0);let v=0;
    for(let i=0;i<a.length;i++){v=(v+(Math.random()*2-1)*.025)/1.025;a[i]=v;}
    const noise=audioContext.createBufferSource();noise.buffer=buffer;noise.loop=true;const filter=audioContext.createBiquadFilter();filter.type='lowpass';filter.frequency.value=380;noise.connect(filter);filter.connect(ambience);noise.start();audioLevel();
  }catch{soundEnabled=false;}
}
function audioLevel(){const muted=reelStart!==null||document.hidden||['paused','guide','board','error'].includes(mode);if(master)master.gain.setTargetAtTime(soundEnabled&&!muted?.32:0,audioContext.currentTime,.15);music?.setState({enabled:musicEnabled&&soundEnabled,paused:muted,volume:musicVolume,finale:mode==='victory'&&victory?.special&&!victory?.reduced});}
function scoreFrame(){
  if(!soundscape)return;
  const shot=mode==='playing'?chase:mode==='victory'?victory:null;
  const film=shot?.abyss;
  const dive=round.endless&&mode==='playing'&&!round.snag;
  const held=round.endless&&(round.snag||['paused','board','guide'].includes(mode));
  const stage=film?10:dive||held?round.stage:mode==='results'&&round.outcome==='abyss'?11:0;
  const t=film?shot.elapsed:round.time||0;
  music.setDepth(stage,t);
  const silent=film||stage===11||stage===9&&!round.ocean&&t>=69.9||stage===8&&t>58.64;
  const level=silent?0:stage>=7?.018:stage>=4?.026:.045;
  if(ambientLevel!==level){
    ambientLevel=level;
    ambience.gain.setTargetAtTime(level,audioContext.currentTime,silent?.017:.32);
  }
  if(!soundEnabled||document.hidden||(!dive&&!film)||reelStart!==null||(cut&&cut.from<5)){
    soundscape.close();return;
  }
  soundscape.update({stage:cut?cut.from+7:stage,time:cut?cut.p*cut.duration:t,
    ocean:!!round.ocean,soft:film?shot.soft:prefersReducedMotion(),
    world,player,volume:musicEnabled?musicVolume:0,seed:round.seed,side:stage===6||stage===9?ventSide(round):0});
}
function tone(f,duration=.17,delay=0,end=f,level=.19){if(!audioContext||!soundEnabled)return;const at=audioContext.currentTime+delay,o=audioContext.createOscillator(),g=audioContext.createGain();o.type='sine';o.frequency.setValueAtTime(f,at);o.frequency.exponentialRampToValueAtTime(Math.max(20,end),at+duration);g.gain.setValueAtTime(.001,at);g.gain.exponentialRampToValueAtTime(level,at+.015);g.gain.exponentialRampToValueAtTime(.001,at+duration);o.connect(g);g.connect(master);o.start(at);o.stop(at+duration+.02);o.onended=()=>{o.disconnect();g.disconnect();};}
function playGood(bonus=0){
  music?.duck(bonus ? .8 : .43);
  if(round.endless&&round.stage>=6){
    // Shorter submerged confirmation. It leaves room for the warning tone
    // and avoids a bright major arpeggio during the last approach.
    const f=[294,262,220,196][round.stage-6];
    tone(f,.123,0,f*1.43,.103);tone(1.51*f,.155,.068,f*1.72,.071);
    if(bonus)tone(f*2,.21,.148,f*2.03,.048);
    return;
  }
  tone(260,.12,0,510);tone(660,.17,.07);tone(880,.23,.17);
  if(bonus){tone(1047,.3,.27);tone(1319,.35,.36);}
}
function playBad(){
  music?.duck(.46);
  tone(190,.27,0,80);tone(145,.25,.12,70);
}
function showToast(key){toastKey=key;$('toast').textContent=tr(key);$('toast').classList.add('show');toastTime=3.5;}
function notice(key,bad=false,duration=2.3,vars={}){noticeKey=key;noticeVars=vars;noticeTime=duration;$('notice').textContent=tr(key,vars);$('notice').classList.toggle('bad',bad);$('notice').classList.add('show');}
function isTutorialRound(){
  return mode==='tutorial'||previousMode==='tutorial'&&(mode==='paused'||mode==='guide'&&panelReturn==='paused');
}
const clockText=seconds=>String(Math.floor(seconds/60)).padStart(2,'0')+':'+String(Math.floor(seconds%60)).padStart(2,'0');
function syncGentle(){
  const reduced=prefersReducedMotion();
  // A motion change can arrive mid-shot. Finish that shot gently, even if
  // the OS preference is then switched back. Never relight the blackout.
  if(reduced&&chase)chase.soft=true;
  if(reduced&&cut){cut.reduced=true;cut.duration=.85;}
  if(reduced&&victory?.abyss&&victory.elapsed<2.71){
    if(!victory.soft)soundscape?.close();
    victory.soft=true;victory.reduced=true;
  }
  $('giant-note').textContent=tr(reduced?'gentleNote':'giantNote');
}
function chooseRoute(value){
  expedition=value;
  $('guide-home-btn').textContent=value?fieldText.atlas[lang]:tr('guide');
  if(!value)clearField();
  $('standard-btn').setAttribute('aria-pressed',String(!value));
  $('endless-btn').setAttribute('aria-pressed',String(value));
  $('dive-warning').hidden=!value;syncGentle();passport.refresh();
  $('intro-line').textContent=tr(value?'diveHint':'heroDesc');
}
function updateLanguage(){
  document.documentElement.lang=pageLocales[lang];
  document.title=tr('pageTitle');
  $('planet').href='./blue/?lang='+lang+'&mode='+(booth?'booth':'normal');
  document.querySelectorAll('[data-i18n]').forEach(el=>el.textContent=tr(el.dataset.i18n));
  document.querySelectorAll('[data-i18n-html]').forEach(el=>el.innerHTML=tr(el.dataset.i18nHtml));
  document.querySelectorAll('[data-i18n-aria]').forEach(el=>el.setAttribute('aria-label',tr(el.dataset.i18nAria)));
  for(const id of languageSelectors){
    const select=$(id);
    select.value=lang;
    select.setAttribute('aria-label',tr('language'));
  }
  for(const [id,key,enabled] of [['sound-btn',soundEnabled?'soundOn':'soundOff',soundEnabled],['music-btn',musicEnabled?'musicOn':'musicOff',musicEnabled]]){$(id).title=tr(key);$(id).setAttribute('aria-label',tr(key));$(id).setAttribute('aria-pressed',String(enabled));}
  $('sound-btn').classList.toggle('muted',!soundEnabled);$('music-btn').classList.toggle('is-off',!musicEnabled);
  $('music-volume').setAttribute('aria-label',tr('musicVolume'));$('music-volume').title=tr('musicVolume');$('music-volume').value=Math.round(musicVolume*100);
  $('fullscreen-btn').title=tr('fullscreen');$('fullscreen-btn').setAttribute('aria-label',tr('fullscreen'));
  $('quality-btn').textContent=highQuality?'HQ':'LQ';$('quality-btn').title=tr(highQuality?'hq':'lq');$('quality-btn').setAttribute('aria-label',$('quality-btn').title);
  $('booth-btn').setAttribute('aria-pressed',String(booth));$('booth-status').textContent=tr('boothStatus');$('booth-status').hidden=!booth;$('desktop-note').hidden=booth;
  if(noticeKey)$('notice').textContent=tr(noticeKey,noticeVars);
  if(toastTime)$('toast').textContent=tr(toastKey);
  if(milestoneTime)$('milestone').textContent=tr(milestoneKey,{n:milestoneStreak});
  if(lastCount===0)$('countdown').textContent=tr('ready');
  chooseRoute(expedition);renderDifficulty();renderTurtle();updateStageText();
  updateHUD();
  if(isTutorialRound())renderTutorial();
  if(mode==='results')renderResults();if(mode==='guide')renderGuideText();if(mode==='board')renderBoard();
  $('loading-label').textContent=tr('loading');layoutDirty=true;inputOptions();screenOptions();netUI();
}
function renderTurtle(){
  const config=turtleConfig(selectedTurtle);
  for(const id of TURTLE_IDS){$(`turtle-${id}`).textContent=turtleConfig(id)[lang];$(`turtle-${id}`).setAttribute('aria-pressed',String(id===selectedTurtle));}
  $('turtle-name').textContent=config[lang];$('turtle-latin').textContent=config.latin;$('turtle-description').textContent=config.description[lang];$('turtle-game-note').textContent=config.trait[lang];$('turtle-game-note').title=TURTLE_GAME_NOTE[lang];
}
function updateViewControls(){
  const active=!cut&&!round.snag&&(mode==='playing'||mode==='tutorial');
  const firstPerson=selectedView==='first';
  $('view-first').setAttribute('aria-pressed',String(firstPerson));
  $('view-overhead').setAttribute('aria-pressed',String(!firstPerson));
  $('touch-move').hidden=!active;
  if(!active){touchKeys.clear();centreStick();}
  netUI();
}
function earnedCoralLight(){
  return round.outcome==='success'&&round.score>=CORAL_LIGHT_SCORE;
}
function updateCoralReveal(){
  const revealing=mode==='victory'&&victory?.special&&(victory.reduced||victory.elapsed>=CORAL_REVEAL_SECONDS);
  $('coral-reveal').hidden=!revealing;
}
function screens(){
  escapeHUD();
  document.body.classList.toggle('underwater',mode==='playing'||mode==='countdown');
  if(mode!=='home'){$('tune').open=false;$('species-info').open=false;}
  $('home').hidden=mode!=='home';$('game-ui').hidden=!['playing','tutorial','countdown','paused'].includes(mode);$('pause-screen').hidden=mode!=='paused';$('results').hidden=mode!=='results';$('guide-screen').hidden=mode!=='guide';$('board-screen').hidden=mode!=='board';
  $('victory-results').hidden=mode!=='victory'||!!victory?.abyss;
  const coral=(mode==='victory'||mode==='results')&&earnedCoralLight();
  document.body.classList.toggle('coral-victory',coral);
  if(mode!=='playing')document.body.classList.remove('hushed');
  document.body.classList.toggle('abyss-film',mode==='victory'&&!!victory?.abyss);
  document.body.classList.toggle('abyss-end',mode==='results'&&round.outcome==='abyss');
  document.body.classList.toggle('coral-results',coral&&mode==='results');
  document.body.classList.toggle('coral-reduced',coral&&(victory?.reduced??prefersReducedMotion()));
  updateCoralReveal();
  const tut=mode==='tutorial'||mode==='paused'&&previousMode==='tutorial';$('tutorial-card').hidden=!tut;$('practice-label').hidden=!tut;$('countdown').hidden=mode!=='countdown';$('streak-display').hidden=tut||mode==='countdown';
  $('surface-btn').hidden=!(round.endless&&!chase&&!meeting&&mode==='paused'&&previousMode==='playing');
  updateViewControls();
  document.body.classList.toggle('playing',mode!=='home');document.body.classList.toggle('guide-open',mode==='guide');layoutDirty=true;renderElapsed=renderPhase=0;audioLevel();
}
// A late slowdown at a net can delay the final wave. Keep the player’s
// instruments until even that wave has cleared the interaction plane.
function quietWater(){
  // The end camera belongs to the dive clock. Pausing or opening the
  // field guide must not rewind it to the shell and then jump back.
  return !!round.endless&&!round.ocean&&round.stage===9&&round.time>=70&&
    (round.status==='running'||round.status==='paused')&&
    !world.targets.some(t=>!t.eaten&&!t.consumed&&t.z<=2.5);
}
function diveHUD(){
  const {stage,lap,misses,time,flow}=round;netUI();
  const depth=depthAt(stage,lap);
  hudText('goal-count',String(round.jellies));
  hudText('stage-num',(round.ocean?'∞ '+String(lap).padStart(2,'0'):String(stage+1).padStart(2,'0')+' / 10')+' · '+depth+' m');
  hudText('stage-label',tr(round.ocean?'deepFree':'stage'+stage));
  hudText('miss-meter','◆'.repeat(misses)+'◇'.repeat(4-misses));
  hudText('timer-value',clockText(Math.floor(round.elapsed+1e-6)));
  const progress=Math.floor(time*100/DIVE_DURATIONS[stage]);
  if(hudCache.progress!==progress){$('timer-fill').style.width=progress+'%';hudCache.progress=progress;}
  document.body.classList.toggle('open-ocean',stage>=7);
  document.body.classList.toggle('dive-known',stage>0||time>9);
  const active=flow.kind!=='calm'&&!flow.net?.hit,dir=flow.dx>0?' →':flow.dx<0?' ←':flow.dy>0?' ↑':flow.dy<0?' ↓':'';
  const hot=flow.vent;
  const cue=flow.vent?.hit?tr('ventHit'):flow.kind==='vent'?(hot.warning?tr('ventWarn',{n:(Math.max(1,Math.ceil(-hot.phase*10-1e-7))/10).toFixed(1)})+dir:tr('flow_vent')+dir):flow.net?.hit?'':flow.net?.gap?tr('netGap'):(flow.warning&&!flow.net?tr('warning')+' · ':'')+tr('flow_'+flow.kind)+dir;
  // Several formations can be visible. Describe the one the player is
  // reaching, never the next one spawning at the far edge of the fog.
  let focus=null;
  for(const body of world.targets){
    if(body.eaten||body.consumed||body.missed||body.z>2.5||!body.beat)continue;
    if(!focus||body.z>focus.z)focus=body;
  }
  hudText('encounter-cue',active?cue:tr('beat_'+(focus?.beat??encounterBeat)));
  $('encounter-cue').classList.toggle('hot',flow.kind==='vent');
  $('encounter-cue').classList.toggle('alert',active);
  const simple=!focus||['observe','choose','rest','rush'].includes(focus.beat)||focus.z< -25;
  $('encounter-cue').hidden=mode!=='playing'||!!cut||quietWater()||!active&&(simple||focus?.pulling||!!stageCardTime);
  $('milestone').hidden=!milestoneTime||active||noticeTime>0&&$('notice').classList.contains('bad');
  hudText('speed-note',round.slow>0?tr('slow'):tr('diveHint'));
  if(cut){
    hudText('depth-from','↓ '+tr('diveNext')+'   /   '+String(stage+1).padStart(2,'0'));
    hudText('depth-value',diveDepth(cut)+' m');
    hudText('depth-name',tr('stage'+stage)+(cut.award?'  ·  +'+cut.award:''));
    $('depth-index').style.top=(cut.p*100)+'%';
    const lastDive=cut.from===8;
    $('depth-shot').style.opacity=Math.max(0,Math.min(1,cut.p*6,((lastDive?.63:1)-cut.p)*6));
    $('dive-veil').style.opacity=Math.max(0,1-(lastDive?cut.p:Math.min(cut.p,1-cut.p))*9);
    document.body.classList.toggle('last-fall',lastDive&&cut.p>=.67);
  }
}
function updateHUD(){
  if(hudCache.lives!==round.lives){$('hearts').innerHTML=Array.from({length:3},(_,i)=>`<svg class="heart${i>=round.lives?' empty':''}" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 21C8 17.6 3 13.9 3 8.7A4.7 4.7 0 0 1 12 6.8a4.7 4.7 0 0 1 9 1.9c0 5.2-5 8.9-9 12.3Z"/></svg>`).join('');hudCache.lives=round.lives;}
  const healthLabel=`${tr('health')}: ${round.lives} / 3`;
  if(hudCache.health!==healthLabel){
    $('hearts').setAttribute('aria-label',healthLabel);
    hudCache.health=healthLabel;
  }
  hudText('score-value',String(round.score).padStart(3,'0'));
  $('miss-row').hidden=!round.endless;
  document.body.classList.toggle('deep-run',!!round.endless);
  escapeHUD();
  const quiet=quietWater();
  document.body.classList.toggle('quiet-water',quiet);
  document.body.classList.toggle('hushed',quiet&&!chase&&round.time>=72.7);
  if(!round.endless){
  document.body.classList.remove('open-ocean');document.body.classList.remove('dive-known');
  const left=Math.ceil(DURATION-round.elapsed);hudText('timer-value',`${String(Math.floor(left/60)).padStart(2,'0')}:${String(left%60).padStart(2,'0')}`);
  if(hudCache.left!==left){$('timer-fill').style.width=`${100*left/DURATION}%`;hudCache.left=left;}
  hudText('goal-count',`${round.jellies} / ${difficultyConfig(round.difficulty).goal}`);}
  hudText('streak-value',String(round.streak));
  if(hudCache.streak!==round.streak){$('streak-pips').innerHTML=Array.from({length:5},(_,i)=>`<i class="streak-pip${i<(round.streak%5|| (round.streak?5:0))?' filled':''}"></i>`).join('');hudCache.streak=round.streak;}
  if(round.endless){diveHUD();return;}
  $('encounter-cue').classList.remove('alert','hot');
  const tutorial=isTutorialRound();hudText('stage-label',tr(tutorial?'tutorialStage':`stage${round.stage}`));hudText('stage-num',tutorial?'01 — 03':`0${round.stage+1} / 03`);
  hudText('difficulty-badge',tr(`difficultyShort_${round.difficulty}`)+' · '+turtleConfig(selectedTurtle)[lang]);
  hudText('encounter-cue',tr(`beat_${encounterBeat}`));$('encounter-cue').hidden=mode!=='playing';
  for(let i=0;i<3;i++){hudText(`journey-${i}`,tr(`journey${i}`));$(`journey-${i}`).classList.toggle('active',round.stage===i);$(`journey-${i}`).classList.toggle('done',round.stage>i);}
  hudText('speed-note',round.slow>0?tr('slow'):tr(booth?'boothKeys':'comboHint'));
}
function setCut(value){
  cut=value;
  $('depth-shot').hidden=$('dive-veil').hidden=!cut;
  document.body.classList.toggle('descending',!!cut);
  document.body.classList.remove('last-fall');
  $('dive-veil').style.background=cut?.from===8?'#071529':cut?.from===5?'#123a50':'#0b354d';
  updateViewControls();
}
function reset(){chase=meeting=diveSession=lastDodge=synced=null;clearField();setCut(null);hudCache.left=hudCache.progress=-1;victory=null;milestoneTime=0;$('milestone').hidden=true;encounterBeat='observe';round=newRound(selectedDifficulty,selectedTurtle);stageCardTime=0;mealFeedbackTime=0;$('stage-card').hidden=true;$('meal-feedback').hidden=true;player={x:0,y:0};vx=vy=0;keys.clear();world.guideEnabled=false;world.clearTargets();wave=0;trashCount=0;nextSpawn=0;noticeTime=0;noticeKey='';resultSaved=false;resultId='';lastMood='';$('notice').classList.remove('show');$('bite-prompt').hidden=true;$('hurt-flash').classList.remove('flash');$('streak-display').classList.remove('reward');lastInput=performance.now();}
function goHome(){if(!world)return;if(booth)chooseRoute(false);reset();mode='home';world.setMode('home');screens();$('home').scrollTop=0;updateHUD();$('start-btn').focus({preventScroll:true});}
// A cold graphics driver can spend a second compiling the first play frame.
// Discard that time only while the opening scene is warming up. Losing
// focus or hiding the page still pauses immediately in every state.
let warmupLeft=0;
function startTutorial(){if(!world)return;initAudio();reset();last=performance.now();warmupLeft=.45;mode='tutorial';world.setMode('play');tutorialStep=0;tutorialMove=0;tutorialDone=false;screens();setupTutorial();document.activeElement?.blur();}
function setupTutorial(){
  world.clearTargets();player={x:0,y:0};vx=vy=0;tutorialDone=tutorialStep===2;keys.clear();noticeTime=0;$('notice').classList.remove('show');
  if(tutorialStep===1)world.spawn('jelly',1.8,.1,.7,.88,0);
  if(tutorialStep===2){world.spawn('bag',-2,.2,.6,.86,0);world.spawn('balloon',1.9,.3,.2,.86,1);world.spawn('film',-.2,1.9,-.1,.86,2);world.spawn('glove',3.6,1.6,-2,.86,0);}
  renderTutorial();updateHUD();
}
function renderTutorial(){
  $('tutorial-card').dataset.step=String(tutorialStep);
  $('tutorial-step').textContent=`0${tutorialStep+1} / 03`;$('tutorial-title').textContent=tr(`tut${tutorialStep}Title`);$('tutorial-text').textContent=tr(`tut${tutorialStep}Body`);$('tutorial-key').innerHTML=tr(tutorialDone&&tutorialStep<2?`tut${tutorialStep}Done`:`tut${tutorialStep}Key`);if(!tutorialStep&&!tutorialDone&&globalThis.matchMedia?.('(pointer:coarse),(hover:none)').matches)$('tutorial-key').textContent=tr(stickMode?'stickHint':'arrowHint');
  $('tutorial-next').disabled=!tutorialDone;$('tutorial-next').firstElementChild.textContent=tr(tutorialStep===2?'beginRound':'next');
}
function beginCountdown(){if(!world)return;initAudio();reset();last=performance.now();warmupLeft=.45;mode='countdown';world.setMode('play');countdownTime=3;lastCount=-1;screens();updateHUD();document.activeElement?.blur();}
function beginPlay(){mode='playing';startRound(round);if(expedition){beginEndless(round);diveSession=passport.start(round.difficulty,round.species);}nextSpawn=2.5;wave=0;world.spawn('jelly',0,.05,-18,.87,0);world.spawn('bag',-3,1.1,-26,.85,0);screens();updateHUD();showStageCard();}
function pause(){if(!['playing','tutorial','countdown'].includes(mode))return;previousMode=mode;mode='paused';if(round.status==='running')round.status='paused';keys.clear();vx=vy=0;$('bite-prompt').hidden=true;screens();$('resume-btn').focus({preventScroll:true});}
function resume(){if(mode!=='paused')return;mode=previousMode;if(mode==='playing')round.status='running';last=performance.now();keys.clear();screens();document.activeElement?.blur();}
function currentBoard(){
  if(expedition){
    if(diveBoard.day!==localDay())diveBoard=readBoard(saved(DIVE_KEY,''));
    return diveBoard;
  }
  if(board.day!==localDay())board=readBoard(saved(BOARD_KEY,''));return board;}
function finish(){
  if(mode==='victory'||mode==='results')return;
  keys.clear();vx=vy=0;world.aim(null);$('bite-prompt').hidden=true;$('hurt-flash').classList.remove('flash');
  const filmTime=chase?.elapsed??0;
  chase=meeting=null;
  if(round.endless){setCut(null);world.clearTargets();}
  if(!resultSaved){resultId=globalThis.crypto?.randomUUID?.()??`${Date.now()}-${Math.random()}`;
    const updated=addResult(currentBoard(),round,resultId);
    if(round.endless)diveBoard=updated;else board=updated;
    storageAvailable=save(round.endless?DIVE_KEY:BOARD_KEY,JSON.stringify(updated));resultSaved=true;recordWorld();}
  if(round.outcome==='abyss'){
    victory={elapsed:filmTime,abyss:true,special:false,reduced:prefersReducedMotion(),soft:prefersReducedMotion()};
    mode='victory';world.setMode('victory');screens();
    document.activeElement?.blur();
    return;
  }
  if(round.outcome==='success'){
    victory={elapsed:0,reduced:prefersReducedMotion(),special:earnedCoralLight()};
    if(victory.special)$('coral-reveal-score').textContent=round.score;
    mode='victory';world.clearTargets();world.setMode('victory');screens();
    $('victory-results').focus({preventScroll:true});
    music?.duck(.45);
    if(victory.special&&!victory.reduced)tone(510,.19,.09,1285);
    else {tone(523,.27);tone(659,.27,.15);}
    return;
  }
  music?.duck(.4);
  if(round.outcome==='returned'){tone(440,.32);tone(659,.42,.15);}else tone(247,.35);showResults();
}
function showResults(){
  if(mode==='results')return;
  world.setMode('results',victory);victory=null;mode='results';
  reviewModel=reviewType(round);world.setGuide(reviewModel,round.mistakeVariants[reviewModel]??0);lastInput=performance.now();screens();renderResults();
  $('result-layout').scrollTop=0;
  if(!storageAvailable)showToast('storageUnavailable');$('result-title').focus({preventScroll:true});
}
function advanceVictory(dt){
  if(!victory||document.hidden)return;
  const previous=victory.elapsed;
  victory.elapsed+=Math.min(dt,.1);
  if(victory.abyss)return;
  if(victory.reduced)return;
  if(victory.special){
    music?.finale?.(previous,victory.elapsed);
    if(previous<1.86&&victory.elapsed>=1.86)tone(335,.29,0,699);
    if(previous<3.62&&victory.elapsed>=3.62)tone(493,.17,.04,992);
    if(previous<5.48&&victory.elapsed>=5.48)tone(392,.64,0,523);
    if(previous<CORAL_REVEAL_SECONDS&&victory.elapsed>=CORAL_REVEAL_SECONDS)updateCoralReveal();
    if(previous<9.52&&victory.elapsed>=9.52)tone(1046,.32,0,1568);
    return;
  }
  if(previous<.4&&victory.elapsed>=.4)tone(784,.48,0,988);
  if(previous<3.45&&victory.elapsed>=3.45){
    music?.duck(.78);
    tone(784,.28);tone(988,.28,.15);tone(1175,.55,.31);
  }
}
function renderResults(){
  worldRank();
  const p=round.outcome==='success'?'success':round.outcome==='hurt'?'hurt':'hungry';
  $('result-symbol').textContent=p==='success'?'✦':'≈';$('result-eyebrow').textContent=tr(earnedCoralLight()?'coralLight':`${p}Eye`);$('result-title').textContent=tr(`${p}Title`);$('result-subtitle').textContent=tr(`${p}Sub`,{n:difficultyConfig(round.difficulty).goal});
  $('result-difficulty').textContent=tr(`difficulty_${round.difficulty}`)+' · '+turtleConfig(round.species)[lang]+' · '+tr('roundGoal',{n:difficultyConfig(round.difficulty).goal});
  $('result-score').textContent=round.score;$('result-food').textContent=round.jellies;$('result-plastic').textContent=round.plastic;$('result-streak').textContent=round.bestStreak;$('result-bonus').textContent=`+${round.bonus}`;
  const rank=rankedEntries(currentBoard(),round.difficulty,round.species).findIndex(x=>x.id===resultId)+1;$('result-rank').textContent=rank?tr('yourRank',{n:rank})+' ↗':tr('outsideBoard')+' ↗';
  $('bonus-caption').textContent=tr(round.endless?'divePoints':'bonusPoints');
  if(round.endless){
    const stageName=tr(round.ocean?'deepFree':'stage'+round.stage);
    $('result-eyebrow').textContent=tr('endless')+' · '+String(round.stage+1).padStart(2,'0')+' / 10';
    $('result-title').textContent=tr(round.outcome==='abyss'?'abyssTitle':round.outcome==='returned'?'returnTitle':'diveOver');
    $('result-subtitle').textContent=tr('diveEnd',{time:clockText(round.elapsed+1e-6),depth:depthAt(round.stage),n:round.missedTotal});
    $('result-difficulty').textContent=tr('difficulty_'+round.difficulty)+' · '+turtleConfig(round.species)[lang]+' · '+stageName;
    const end=round.outcome==='abyss',netLost=round.outcome==='tangled',burn=round.outcome==='scalded';
    if(end){
      $('result-eyebrow').textContent=stageName;
      $('result-subtitle').textContent=tr(lastDodge===null?'deepHint':lastDodge===5?'deepTiming':'deepLost',{n:lastDodge});
    }else if(round.ocean){
      $('result-eyebrow').textContent=tr('deepFree')+' · '+tr('deepLap',{n:round.lap});
    }
    $('challenge-title').textContent=end?tr('reachedEnd'):netLost?tr('netLost'):burn?tr('ventLost'):round.outcome==='missed'?tr('missedOut'):tr('stage'+Math.min(9,round.stage+1));
    $('challenge-tip').textContent=end?tr('finishBonus'):netLost?tr('netTip'):burn?tr('phaseHint6'):round.outcome==='missed'?tr('diveHint'):tr('phaseHint'+Math.min(9,round.stage+1));
  }else{
  const challenge=nextChallenge(currentBoard(),round,resultId);
  $('challenge-title').textContent=tr(`challenge_${challenge.kind}`,{n:challenge.pointsNeeded,rank:challenge.targetRank});
  $('challenge-tip').textContent=tr(`challengeTip_${challenge.tip}`,{name:tr(`name_${challenge.type}`),n:challenge.remaining,streak:challenge.streakTarget});
  }
  $('again-btn').firstElementChild.textContent=tr(booth?'nextPlayer':'playAgain');
  $('review-eyebrow').textContent=tr(round.plastic?'reviewEye':'reviewClean');$('review-title').textContent=round.plastic?tr('reviewCount',{name:tr(`name_${reviewModel}`),n:round.mistakes[reviewModel]}):tr('noMistakes');
  $('review-clue-1').textContent=tr(`clue1_${reviewModel}`);$('review-clue-2').textContent=tr(`clue2_${reviewModel}`);$('review-tip').textContent=tr(`tip_${reviewModel}`);$('booth-countdown').hidden=!booth;layoutDirty=true;
}
function autoAbsorb(dt){
  if(mode==='playing'){
    const lives=round.lives,misses=round.misses;
    const targets=(round.endless?collectDive:collectNearby)(round,world.targets,player,dt);
    if(round.endless&&lives>round.lives&&!targets.some(t=>!isFood(t.type))){
      playBad();notice('missLost',true);
    }
    for(const target of targets){
      const reachedGoal=!round.endless&&isFood(target.type)&&round.jellies>=round.goal&&!round.goalCelebrated;
      if(reachedGoal)round.goalCelebrated=true;
      target.feedback=reachedGoal?'goal':target.bonus?'combo':'normal';
      if(reachedGoal||target.bonus){
        milestoneTime=round.endless?1.24:2.4;milestoneKey=reachedGoal?'goalCelebration':'comboCelebration';milestoneStreak=round.streak;
        $('milestone').hidden=false;$('milestone').textContent=tr(milestoneKey,{n:milestoneStreak});
        if(reachedGoal){
          music?.duck(.88);
          tone(1047,.22,.22);tone(1568,.45,.4);
        }
      }
      if(isFood(target.type)){
        playGood(target.bonus);
        if(round.endless){
          if(misses>round.misses)notice('clearedMiss',false,1.1);
        }else notice(target.bonus?'combo':round.jellies===difficultyConfig(round.difficulty).goal?'goalReached':'good',false,2.3,{n:round.streak});
        if(target.bonus){$('streak-display').classList.remove('reward');void $('streak-display').offsetWidth;$('streak-display').classList.add('reward');}
      }else{playBad();notice(`bad_${target.type}`,true);$('hurt-flash').classList.add('flash');}
      mealFeedbackTime=.9;$('meal-feedback').hidden=false;$('meal-feedback').textContent=isFood(target.type)?`+${10+(target.bonus||0)}`:'−1 ♥';$('meal-feedback').classList.toggle('bad',!isFood(target.type));$('meal-feedback').style.animation='none';void $('meal-feedback').offsetWidth;$('meal-feedback').style.animation='';
      world.consume(target);
    }
    if(targets.length)updateHUD();if(round.status==='finished')finish();
  }else if(mode==='tutorial'){
    for(const target of advanceTargets(world.targets,player,dt,{species:round.species})){
      target.consumed=true;target.pulling=false;world.consume(target);
      if(isFood(target.type)){playGood();tutorialDone=true;renderTutorial();notice('tut1Done');}else{playBad();notice('tut2Done',true,4);}
    }
  }
}
function renderDifficulty(){
  for(const id of Object.keys(DIFFICULTIES))$(`difficulty-${id}`).setAttribute('aria-pressed',String(id===selectedDifficulty));
  $('difficulty-desc').textContent=tr(`difficultyDesc_${selectedDifficulty}`,{n:difficultyConfig(selectedDifficulty).goal});$('home-goal').textContent=difficultyConfig(selectedDifficulty).goal;
}
function updateStageText(){
  if(round.endless){
    if(round.ocean){
      $('stage-card-number').textContent='∞  /  '+tr('deepLap',{n:round.lap});
      $('stage-card-title').textContent=tr('deepFree');
      $('stage-card-desc').textContent=tr(round.lap===1?'deepSlip':'deepNext');
      return;
    }
    $('stage-card-number').textContent=tr('endless')+' · '+depthAt(round.stage,round.lap)+' m';
    $('stage-card-title').textContent=tr('stage'+round.stage);
    $('stage-card-desc').textContent=tr(round.stage?'phaseHint'+round.stage:'diveHint');
    return;
  }
  $('stage-card-number').textContent=`0${round.stage+1} / 03 · ${tr(`difficultyShort_${round.difficulty}`)}`;
  $('stage-card-title').textContent=tr(`stage${round.stage}`);$('stage-card-desc').textContent=tr(`phaseHint${round.stage}`);
}
function showStageCard(){stageCardTime=round.endless?2.36:3.4;updateStageText();$('stage-card').hidden=false;document.body.dataset.stage=String(round.stage);}
function spawnWave(){
  const plan=round.endless?planDive(round,wave++):planEncounter({stage:round.stage,wave:wave++,difficulty:round.difficulty});
  if(!plan)return Infinity;
  for(const target of plan.targets){
    const body=world.spawn(target.type,target.x,target.y,target.z,target.scale,target.variant);
    if(target.motion)body.motion=target.motion;
    if(target.group)body.group=target.group;
    if(plan.beat==='gate'||plan.beat==='slot')body.gate=plan.approach;
    body.beat=plan.beat;
  }
  encounterBeat=plan.beat;return plan.delay;
}
function openPanel(next){
  if(!world||!['home','results','paused'].includes(mode))return false;
  panelReturn=mode;panelFocus=document.activeElement;mode=next;keys.clear();vx=vy=0;lastInput=performance.now();screens();return true;
}
let fieldOpen=false,fieldZone=-1,fieldId=FIELD_LIFE[0].id,unsealed=false;
const fieldLabel=k=>fieldText[k][lang];
const canStudy=()=>mode==='guide'&&expedition&&(panelReturn==='home'||!!round.endless);
const inZone=()=>FIELD_LIFE.filter(e=>fieldZone<0||e.zones.includes(fieldZone));
const areaName=i=>String(i+1).padStart(2,'0')+'  '+tr('stage'+i);
function clearField(){
  fieldOpen=false;unsealed=false;
  $('field-tabs').hidden=$('field-page').hidden=$('sealed-sighting').hidden=true;
  $('guide-screen').classList.toggle('atlas',false);
  for(const id of ['field-zone','field-species','field-zones'])$(id).replaceChildren();
  for(const id of ['field-title','field-count','field-note','field-kind'])$(id).textContent='';
}
function openGuide(type,variant=0){
  if(!openPanel('guide'))return;
  guideType=type??'jelly';guideVariant=variant;
  world.guideEnabled=true;unsealed=false;
  fieldZone=panelReturn==='paused'&&round.endless?round.stage:-1;
  fieldId=inZone()[0].id;
  if(canStudy()&&!type)showSpecies(fieldId);
  else chooseGuide(guideType,guideVariant);
  $('guide-close-btn').focus({preventScroll:true});
}
function fieldOption(el,value,label){
  const opt=document.createElement('option');opt.value=String(value);opt.textContent=label;el.appendChild(opt);
}
function renderField(){
  if(!canStudy())return;
  const entries=inZone(),entry=entries.find(e=>e.id===fieldId)??entries[0];
  const secret=e=>!unsealed&&e.id==='veilfin',sealed=secret(entry);
  const zones=$('field-zone'),species=$('field-species');
  zones.replaceChildren();species.replaceChildren();
  fieldOption(zones,-1,fieldLabel('all'));
  for(let i=0;i<10;i++)fieldOption(zones,i,areaName(i));
  zones.value=String(fieldZone);zones.setAttribute('aria-label',fieldLabel('habitat'));
  for(const e of entries)fieldOption(species,e.id,secret(e)?fieldLabel('mystery'):e.name[lang]);
  species.value=entry.id;species.setAttribute('aria-label',fieldLabel('pick'));
  $('field-count').textContent=String(entries.indexOf(entry)+1).padStart(2,'0')+'   /   '+String(entries.length).padStart(2,'0');
  $('field-prev').setAttribute('aria-label',fieldLabel('back'));
  $('field-next').setAttribute('aria-label',fieldLabel('next'));
  $('field-kind').textContent=fieldLabel(sealed?'dive':entry.group);
  $('field-title').textContent=sealed?fieldLabel('mystery'):entry.name[lang];
  $('field-note').textContent=sealed?fieldLabel('mysteryNote'):entry.note[lang];
  $('field-reveal').hidden=!sealed;$('field-reveal').textContent=fieldLabel('reveal');
  $('sealed-sighting').hidden=!sealed;
  $('rotate-caption').hidden=$('field-observed').hidden=sealed;
  $('guide-viewport').setAttribute('aria-label',sealed?fieldLabel('mystery'):entry.name[lang]+' · '+tr('guideControls'));
  const box=$('field-zones');box.replaceChildren();
  if(!sealed){
    for(const i of entry.zones.length===10?[-1]:entry.zones){
      const node=document.createElement('span');
      node.textContent=i<0?fieldLabel('all'):areaName(i);box.appendChild(node);
    }
  }
}
function showSpecies(id){
  if(!canStudy())return;
  const entries=inZone(),entry=entries.find(e=>e.id===id)??entries[0];
  fieldOpen=true;fieldId=entry.id;
  world.setSpecimen(!unsealed&&fieldId==='veilfin'?null:fieldId,prefersReducedMotion());
  renderGuideText();$('field-page').scrollTop=0;renderElapsed=renderPhase=1/30;
}
function turnField(step){
  if(!canStudy()||!fieldOpen)return;
  const entries=inZone(),pos=entries.findIndex(e=>e.id===fieldId);
  showSpecies(entries[(pos+step+entries.length)%entries.length].id);
}
function renderGuideText(){
  const deep=canStudy();
  if(!deep)clearField();
  $('guide-screen').classList.toggle('atlas',deep);
  $('guide-screen').setAttribute('aria-labelledby',fieldOpen?'field-title':'guide-title');
  $('guide-eye').textContent=deep?fieldLabel('atlas'):tr('guideEye');
  $('field-tabs').hidden=!deep;$('field-tabs').setAttribute('aria-label',fieldLabel('atlas'));
  $('drift-tab').textContent=fieldLabel('drift');$('life-tab').textContent=fieldLabel('life');
  $('life-tab').setAttribute('aria-pressed',String(fieldOpen));
  $('drift-tab').setAttribute('aria-pressed',String(!fieldOpen));
  $('field-page').hidden=!fieldOpen;$('guide-manual').hidden=fieldOpen;
  $('guide-pin-1').hidden=$('guide-pin-2').hidden=fieldOpen;
  layoutDirty=true;
  if(fieldOpen){renderField();return;}
  $('sealed-sighting').hidden=true;$('rotate-caption').hidden=false;
  $('guide-viewport').setAttribute('aria-label',tr('guideControls'));
  document.querySelectorAll('[data-guide-type]').forEach(b=>{b.textContent=tr(`name_${b.dataset.guideType}`);b.setAttribute('aria-pressed',String(b.dataset.guideType===guideType));});
  $('guide-kind').textContent=tr(isFood(guideType)?'foodLabel':'trashLabel');$('guide-title').textContent=tr(`name_${guideType}`);$('guide-clue-1').textContent=tr(`clue1_${guideType}`);$('guide-clue-2').textContent=tr(`clue2_${guideType}`);$('guide-detail').textContent=tr(`detail_${guideType}`);$('guide-tip').textContent=tr(`tip_${guideType}`);$('guide-variant').textContent=tr('variant',{n:guideVariant+1});layoutDirty=true;
}
function chooseGuide(type,variant=0){fieldOpen=false;guideType=type;guideVariant=variant;world.setGuide(type,variant);renderGuideText();renderElapsed=renderPhase=1/30;}
function openBoard(){if(!openPanel('board'))return;boardDifficulty=panelReturn==='results'?round.difficulty:selectedDifficulty;boardSpecies=panelReturn==='results'?round.species:selectedTurtle;renderBoard();$('board-close-btn').focus({preventScroll:true});}
function renderBoard(){
  const b=currentBoard();$('board-date').textContent=(expedition?tr('endless')+' · ':'')+tr('boardDate',{date:b.day});
  $('last-column').textContent=tr(expedition?'distanceLabel':'bestStreak');
  $('board-intro').textContent=tr(expedition?'diveRanking':'dailyDesc');$('board-body').replaceChildren();
  const picker=$('board-species');
  const groups=b.entries.some(entry=>!entry.species)?[...TURTLE_IDS,'classic']:TURTLE_IDS;
  if(!groups.includes(boardSpecies))boardSpecies=selectedTurtle;
  picker.replaceChildren(...groups.map(id=>{
    const option=document.createElement('option');
    option.value=id;option.textContent=id==='classic'?tr('legacyBoard'):turtleConfig(id)[lang];
    return option;
  }));
  picker.value=boardSpecies;
  const entries=rankedEntries(b,boardDifficulty,boardSpecies);for(const id of Object.keys(DIFFICULTIES))$(`board-${id}`).setAttribute('aria-pressed',String(id===boardDifficulty));
  $('board-summary').textContent=tr('boardSummary',{difficulty:tr(`difficultyShort_${boardDifficulty}`),n:entries.length,best:entries[0]?.score??0});
  entries.forEach((entry,index)=>{const row=document.createElement('tr');row.classList.toggle('current',entry.id===resultId);for(const value of [String(index+1).padStart(2,'0'),`${tr('explorer')} ${String(entry.number).padStart(3,'0')}`,entry.score,expedition?(entry.ocean?'∞ '+entry.lap:entry.lap?'10 ✦':(entry.stage+1)+' / 10'):entry.streak]){const cell=document.createElement('td');cell.textContent=value;row.appendChild(cell);}$('board-body').appendChild(row);});
  $('board-empty').hidden=entries.length>0;$('board-storage-note').hidden=storageAvailable;
}
function closePanel(){
  if(!['guide','board'].includes(mode))return;clearField();world.guideEnabled=false;world.guideDragging=false;mode=panelReturn;lastInput=performance.now();
  if(mode==='results'){world.setGuide(reviewModel,round.mistakeVariants[reviewModel]??0);renderResults();}
  screens();panelFocus?.focus({preventScroll:true});last=performance.now();
}
const stick={id:null,x:0,y:0};
let stickMode=saved('turtle-controls','stick')!=='arrows';
function centreStick(){
  stick.id=null;stick.x=stick.y=0;
  $('joystick-thumb').style.transform='';
  $('joystick').classList.remove('dragging');
}
function inputOptions(){
  document.body.classList.toggle('stick-enabled',stickMode);
  for(const id of ['control-toggle','pause-control']){
    $(id).textContent=tr(stickMode?'stickLabel':'arrowsLabel');
    $(id).setAttribute('aria-label',tr(stickMode?'toArrows':'toStick'));
  }
  if(mode==='tutorial')renderTutorial();
}
function driveStick(e){
  if(stick.id!==e.pointerId)return;
  const rect=$('joystick').getBoundingClientRect(),r=rect.width*.345;
  if(!r)return centreStick();
  const x=(e.clientX-rect.left-rect.width/2)/r,y=(e.clientY-rect.top-rect.height/2)/r;
  const m=Math.hypot(x,y),force=Math.min(1,Math.max(0,(m-.13)/.75));
  const snapX=Math.abs(x)<Math.abs(y)*.15,snapY=Math.abs(y)<Math.abs(x)*.15;
  const norm=Math.hypot(snapX?0:x,snapY?0:y)||1;
  stick.x=snapX?0:x*force/norm;stick.y=snapY?0:-y*force/norm;
  const reach=r/Math.max(m,1);
  $('joystick-thumb').style.transform='translate('+x*reach+'px,'+y*reach+'px)';
}
function bindStick(){
  const pad=$('joystick');
  pad.onpointerdown=e=>{
    if(stick.id!==null||e.button!==0||!stickMode||$('touch-move').hidden)return;
    e.preventDefault();stick.id=e.pointerId;pad.setPointerCapture(e.pointerId);
    pad.classList.add('dragging');driveStick(e);
  };
  pad.onpointermove=driveStick;
  pad.onlostpointercapture=pad.onpointercancel=pad.onpointerup=e=>{if(e.pointerId===stick.id)centreStick();};
  for(const id of ['control-toggle','pause-control'])$(id).onclick=()=>{
    stickMode=!stickMode;centreStick();touchKeys.clear();inputOptions();
    save('turtle-controls',stickMode?'stick':'arrows');showToast(stickMode?'stickLabel':'arrowsLabel');
  };
  window.addEventListener('resize',()=>{centreStick();touchKeys.clear();});
}
const fullActive=()=>!!(document.fullscreenElement||document.webkitFullscreenElement);
let fitScreen=false,fullPending=false;
function screenOptions(){
  const active=fullActive()||fitScreen;
  for(const id of ['fullscreen-btn','play-fullscreen','pause-fullscreen']){
    const b=$(id),label=tr(active?'exitFull':'fullscreen');
    b.setAttribute('aria-pressed',String(active));b.title=label;b.setAttribute('aria-label',label);
    if(id==='pause-fullscreen')b.textContent=label;
  }
  if(fullActive())fitScreen=false;
  document.body.classList.toggle('screen-fit',fitScreen);
  layoutDirty=true;
}
async function fullscreen(){
  const root=document.documentElement;
  if(fullPending)return;
  if(fitScreen){fitScreen=false;screenOptions();return;}
  fullPending=true;
  try{
    if(fullActive()){
      const exit=document.exitFullscreen||document.webkitExitFullscreen;
      await exit.call(document);
    }else if(root.requestFullscreen&&document.fullscreenEnabled!==false){
      try{await root.requestFullscreen({navigationUI:'hide'});}
      catch(error){if(error?.name!=='TypeError')throw error;await root.requestFullscreen();}
    }else if(root.webkitRequestFullscreen&&document.webkitFullscreenEnabled!==false){
      await root.webkitRequestFullscreen();
    }else throw Error('No document fullscreen');
  }catch{
    if(!fullActive()){
      fitScreen=true;
      showToast(/iPhone|iPad|iPod/.test(globalThis.navigator?.userAgent||'')?'iosFull':'fitFull');
    }else showToast('fullscreenFail');
  }finally{fullPending=false;screenOptions();}
}
function netUI(){
  const snag=round.snag,active=!!snag&&mode==='playing';
  $('snare').hidden=!active;
  document.body.classList.toggle('caught-in-net',active);
  if(!active)return;
  hudText('tug-count',snag.pulls+' / '+snag.goal);
  hudText('tug-time',(Math.ceil(snag.left*10)/10).toFixed(1)+' s');
  $('net-clock').style.transform='scaleX('+snag.left/snag.limit+')';
  $('net-fibres').style.opacity=.93-.58*snag.pulls/snag.goal;
  $('snare').classList.toggle('urgent',snag.left<1.5);
}
function pullFree(){
  if(mode!=='playing'||!tugNet(round))return;
  lastInput=performance.now();
  if(round.snag){
    tone(215+round.snag.pulls*69,.105,0,360+round.snag.pulls*70,.14);
    if(!prefersReducedMotion())$('net-fibres').animate?.([{transform:'scale(1.09) rotate(1deg)'},{transform:'scale(1)'}],{duration:190});
  }else{
    tone(502,.18,0,890);tone(756,.18,.1,1200);notice('netFree',false,1.05);
    keys.clear();updateViewControls();
  }
  netUI();
}
function trapFocus(e){
  const id={paused:'pause-screen',results:'results',guide:'guide-screen',board:'board-screen',error:'error-screen'}[mode];if(e.code!=='Tab'||!id)return;
  const items=[...$(id).querySelectorAll('button:not([disabled]),select:not([disabled]),a[href],[tabindex="0"]')].filter(x=>!x.hidden&&x.getClientRects().length);
  if(!items.length)return;const first=items[0],end=items.at(-1),active=document.activeElement;
  if(e.shiftKey&&(active===first||!$(id).contains(active))){e.preventDefault();end.focus();}else if(!e.shiftKey&&(active===end||!$(id).contains(active))){e.preventDefault();first.focus();}
}
function bindViewControls(){
  for(const id of ['first','overhead'])$(`view-${id}`).onclick=()=>{
    if(mode!=='home')return;
    selectedView=id;
    updateViewControls();
  };

  for(const [direction,code] of [['up','KeyW'],['down','KeyS'],['left','KeyA'],['right','KeyD']]){
    const button=$(`touch-${direction}`);
    button.onpointerdown=e=>{
      if($('touch-move').hidden||touchKeys.has(code)||e.button!==0)return;
      e.preventDefault();
      touchKeys.set(code,e.pointerId);
      button.setPointerCapture(e.pointerId);
    };
    const release=e=>{if(touchKeys.get(code)===e.pointerId)touchKeys.delete(code);};
    button.onpointerup=button.onpointercancel=button.onlostpointercapture=release;
  }
}
function bind(){
  bindViewControls();
  $('standard-btn').onclick=()=>chooseRoute(false);
  $('endless-btn').onclick=()=>chooseRoute(true);
  bindStick();
  $('escape-burst').onpointerdown=e=>{if(e.button===0){e.preventDefault();dash();}};
  $('escape-burst').onclick=e=>{if(!e.detail)dash();};
  $('tug-net').onclick=e=>{e.currentTarget.blur();pullFree();};
  $('play-fullscreen').onclick=$('pause-fullscreen').onclick=e=>{fullscreen();e.currentTarget.blur();};
  for(const ev of ['fullscreenchange','webkitfullscreenchange'])document.addEventListener(ev,screenOptions);
  $('surface-btn').onclick=()=>{if(mode==='paused'&&!meeting&&!chase&&returnDive(round))finish();};
  for(const id of TURTLE_IDS)$(`turtle-${id}`).onclick=()=>{if(mode!=='home')return;selectedTurtle=id;round.species=id;save('turtle-species',id);world?.setTurtle(id);renderTurtle();};
  for(const id of Object.keys(DIFFICULTIES)){$(`difficulty-${id}`).onclick=()=>{selectedDifficulty=id;save('turtle-difficulty',id);round=newRound(id,selectedTurtle);renderDifficulty();updateHUD();};$(`board-${id}`).onclick=()=>{boardDifficulty=id;renderBoard();};}
  $('start-btn').onclick=startTutorial;$('quick-btn').onclick=beginCountdown;
  // Chromium can suppress the compatibility click after two-finger
  // steering or a camera drag. Accept a completed tap on its own target.
  $('pause-btn').addEventListener('touchend',e=>{
    const a=e.changedTouches[0],box=e.currentTarget.getBoundingClientRect();
    if(!a||a.clientX<box.left||a.clientX>box.right||a.clientY<box.top||a.clientY>box.bottom)return;
    e.preventDefault();pause();
  },{passive:false});
  $('victory-results').onclick=()=>{if(mode==='victory')showResults();};
  $('tutorial-next').onclick=()=>{if(!tutorialDone)return;if(tutorialStep===2)beginCountdown();else{tutorialStep++;setupTutorial();}};
  $('tutorial-skip').onclick=beginCountdown;$('pause-btn').onclick=pause;$('resume-btn').onclick=resume;$('restart-btn').onclick=beginCountdown;$('back-btn').onclick=goHome;$('again-btn').onclick=beginCountdown;$('result-home-btn').onclick=goHome;
  $('guide-home-btn').onclick=()=>openGuide();$('guide-pause-btn').onclick=()=>openGuide();$('review-guide-btn').onclick=()=>openGuide(reviewModel,round.mistakeVariants[reviewModel]??0);
  $('board-species').onchange=e=>{boardSpecies=e.currentTarget.value;renderBoard();};
  $('guide-close-btn').onclick=closePanel;$('board-close-btn').onclick=closePanel;
  for(const id of ['board-home-btn','board-result-btn','result-rank'])$(id).onclick=openBoard;
  document.querySelectorAll('[data-guide-type]').forEach(b=>b.onclick=()=>chooseGuide(b.dataset.guideType));
  $('life-tab').onclick=()=>showSpecies(fieldId);
  $('drift-tab').onclick=()=>chooseGuide(guideType,guideVariant);
  $('field-zone').onchange=e=>{
    if(!canStudy())return;
    const v=Number(e.currentTarget.value);fieldZone=Number.isInteger(v)&&v>=0&&v<10?v:-1;
    showSpecies(inZone()[0].id);
  };
  $('field-species').onchange=e=>showSpecies(e.currentTarget.value);
  $('field-prev').onclick=()=>turnField(-1);$('field-next').onclick=()=>turnField(1);
  $('field-reveal').onclick=()=>{
    if(!canStudy()||!fieldOpen||fieldId!=='veilfin')return;
    unsealed=true;showSpecies(fieldId);$('field-reset').focus({preventScroll:true});
  };
  $('field-reset').onclick=()=>showSpecies(fieldId);
  $('guide-variant-btn').onclick=()=>chooseGuide(guideType,(guideVariant+1)%3);$('guide-reset-btn').onclick=()=>world.setGuide(guideType,guideVariant);
  let pointer=null;
  $('guide-viewport').onpointerdown=e=>{if(!world)return;pointer={id:e.pointerId,x:e.clientX,y:e.clientY};world.guideDragging=true;e.currentTarget.setPointerCapture(e.pointerId);e.currentTarget.focus();};
  $('guide-viewport').onpointermove=e=>{if(!pointer||pointer.id!==e.pointerId)return;world.rotateGuide(e.clientX-pointer.x,e.clientY-pointer.y);pointer.x=e.clientX;pointer.y=e.clientY;};
  const endDrag=()=>{pointer=null;if(world)world.guideDragging=false;};$('guide-viewport').onpointerup=endDrag;$('guide-viewport').onpointercancel=endDrag;$('guide-viewport').onlostpointercapture=endDrag;
  $('booth-btn').onclick=async()=>{endReel();lastInput=performance.now();booth=!booth;save('turtle-booth',booth?'on':'off');initAudio();updateLanguage();showToast(booth?'boothOn':'boothOff');document.activeElement?.blur();if(booth&&!fullActive()&&!fitScreen)await fullscreen();};
  $('brand-home').onclick=e=>{e.preventDefault();if(['playing','tutorial','countdown'].includes(mode))pause();else if(mode==='home')goHome();};
  for(const id of languageSelectors)$(id).onchange=e=>{
    const chosen=e.currentTarget.value;
    if(!Object.hasOwn(STRINGS,chosen))return;
    lang=chosen;
    save('turtle-language',lang);
    updateLanguage();
  };
  $('sound-btn').onclick=()=>{soundEnabled=!soundEnabled;save('turtle-sound',soundEnabled?'on':'off');initAudio();audioLevel();updateLanguage();showToast(soundEnabled?'soundOn':'soundOff');document.activeElement?.blur();};
  $('music-btn').onclick=()=>{musicEnabled=!musicEnabled;save('turtle-music',musicEnabled?'on':'off');if(musicEnabled){soundEnabled=true;save('turtle-sound','on');}initAudio();audioLevel();updateLanguage();showToast(musicEnabled?'musicOn':'musicOff');document.activeElement?.blur();};
  $('music-volume').oninput=e=>{musicVolume=Number(e.target.value)/100;save('turtle-music-volume',String(musicVolume));if(musicVolume>0){musicEnabled=true;soundEnabled=true;save('turtle-music','on');save('turtle-sound','on');}initAudio();audioLevel();updateLanguage();};
  $('quality-btn').onclick=()=>{highQuality=!highQuality;world?.quality(highQuality);performanceMonitor.reset();save('turtle-quality',highQuality?'high':'low');updateLanguage();showToast(highQuality?'qualityHigh':'qualityLow');document.activeElement?.blur();};
  $('fullscreen-btn').onclick=()=>{fullscreen();document.activeElement?.blur();};$('reload-btn').onclick=()=>location.reload();
  document.addEventListener('keydown',e=>{
    if(passport.open)return;
    if(reelStart!==null){e.preventDefault();endReel();return;}
    lastInput=performance.now();
    if(e.code==='Escape'&&$('tune').open){$('tune').open=false;return;}
    if(e.altKey||e.ctrlKey||e.metaKey)return;
    if(booth&&mode==='home'&&e.repeat&&e.code==='Enter'){e.preventDefault();return;}
    trapFocus(e);
    if(document.activeElement?.tagName==='SELECT')return;
    if(mode==='victory'&&victory?.abyss&&e.code==='Enter'&&!e.repeat){e.preventDefault();showResults();return;}
    if(e.code==='Escape'){e.preventDefault();if(['guide','board'].includes(mode))closePanel();else if(mode==='victory'&&!e.repeat)showResults();else if(mode==='paused')resume();else pause();return;}
    if(mode==='guide'&&document.activeElement===$('guide-viewport')&&['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(e.code)){e.preventDefault();world.rotateGuide(e.code==='ArrowLeft'?-12:e.code==='ArrowRight'?12:0,e.code==='ArrowUp'?-10:e.code==='ArrowDown'?10:0);return;}
    if((e.code==='KeyR'&&mode==='results')||(e.code==='Enter'&&['home','results'].includes(mode)&&!['BUTTON','A','INPUT'].includes(document.activeElement?.tagName))){e.preventDefault();if(!e.repeat)beginCountdown();return;}
    if(mode==='playing'&&chase&&e.code==='Space'){
      e.preventDefault();
      if(!e.repeat&&!keys.has('Space')){keys.add('Space');dash();}
      return;
    }
    if(mode==='playing'&&round.snag&&e.code==='Space'){
      e.preventDefault();if(!e.repeat&&!keys.has('Space')){keys.add('Space');pullFree();}
      return;
    }
    if(cut||!['playing','tutorial'].includes(mode)||document.activeElement?.tagName==='INPUT')return;
    if(['KeyW','KeyA','KeyS','KeyD','ArrowUp','ArrowLeft','ArrowDown','ArrowRight','Space'].includes(e.code))e.preventDefault();if(['KeyW','KeyA','KeyS','KeyD','ArrowUp','ArrowLeft','ArrowDown','ArrowRight'].includes(e.code))keys.add(e.code);
  });
  document.addEventListener('keyup',e=>{
    if(e.code==='Space'&&round.snag&&mode==='playing')e.preventDefault?.();
    keys.delete(e.code);
  });
  for(const event of ['pointerdown','pointermove','wheel'])document.addEventListener(event,e=>{
    lastInput=performance.now();
    if(event!=='pointerdown'&&e?.buttons!==1)endReel();
    if(event==='pointerdown'&&$('tune').open&&!$('tune').contains(e.target))$('tune').open=false;
  },{passive:true});
  document.addEventListener('visibilitychange',()=>{
    document.body.classList.toggle('coral-paused',document.hidden);
    if(document.hidden){endReel();pause();}
    else last=lastInput=performance.now();
    if(document.hidden)soundscape?.close();
    audioLevel();
  });window.addEventListener('blur',()=>{pause();keys.clear();});
  if(globalThis.ResizeObserver){const observer=new ResizeObserver(()=>{layoutDirty=true;});for(const id of ['guide-viewport','review-viewport','result-layout'])observer.observe($(id));}
  window.addEventListener('resize',()=>{layoutDirty=true;});document.addEventListener('scroll',()=>{layoutDirty=true;},true);
  window.addEventListener('storage',e=>{if(e.key===BOARD_KEY||e.key===DIVE_KEY){if(e.key===DIVE_KEY)diveBoard=readBoard(e.newValue);else board=readBoard(e.newValue);if(reelShot===2)reelShot=-1;if(mode==='board')renderBoard();if(mode==='results')renderResults();}});
}
function measure(id,clipId){
  const r=$(id).getBoundingClientRect(),rect={left:r.left,right:r.right,top:r.top,bottom:r.bottom,width:r.width,height:r.height};
  if(clipId){const c=$(clipId).getBoundingClientRect();rect.clip={left:c.left,right:c.right,top:c.top,bottom:c.bottom};}return rect;
}
function updatePins(prefix,rect){if(!rect)return;world.guidePins(rect).forEach((p,i)=>{const el=$(`${prefix}-pin-${i+1}`);el.style.left=`${p.x}px`;el.style.top=`${p.y}px`;});}
// Claim the encounter only at the last safe frame. Cloud responses are
// tied to this run; a pause holds the shot and a restart discards it.
const visitedHere=new Set();
let diveSession=null,meeting=null,chase=null,lastDodge=null,synced=null;
function encounterKey(){return 'turtle-abyss-v1:'+(diveSession?.number??(booth?'booth':'guest'));}
function meetGiant(){
  const id=encounterKey(),seen=visitedHere.has(id)||saved(id,'')==='1'||!!diveSession?.seen;
  if(!diveSession){resolveGiant(seen);return;}
  const job=meeting={answer:null,wait:0};
  diveSession.meet().then(escape=>{job.answer=escape;},()=>{job.answer=seen;});
}
function resolveGiant(escape){
  const id=encounterKey();visitedHere.add(id);save(id,'1');
  meeting=null;
  if(!escape){nextStage(round);finish();return;}
  keys.clear();touchKeys.clear();centreStick();vx=vy=0;
  world.clearTargets();world.aim(null);
  chase=startEscape(round.seed,prefersReducedMotion());
  stageCardTime=noticeTime=milestoneTime=mealFeedbackTime=0;
  $('notice').classList.remove('show');
  updateViewControls();updateHUD();
}
function steerInput(){
  if(stick.id!==null)return [stick.x,stick.y];
  const down=(letter,arrow)=>Number(keys.has(letter)||keys.has(arrow)||touchKeys.has(letter));
  return [down('KeyD','ArrowRight')-down('KeyA','ArrowLeft'),down('KeyW','ArrowUp')-down('KeyS','ArrowDown')];
}
function dash(){
  if(mode!=='playing'||chase?.phase!=='burst')return;
  tryBurst(chase);
  if(chase.phase==='pass'){
    tone(96,.75,0,780,.21);tone(277,.65,.29,659,.12);
  }
}
function foam(amount){
  const veil=$('dive-veil');
  veil.hidden=amount<=0;
  if(!veil.hidden){
    veil.style.background='radial-gradient(ellipse at 55% 44%,#97e7ed,#20728d 50%,#0c304b)';
    veil.style.opacity=Math.min(1,amount);
  }
}
function sailOn(){
  const first=!round.ocean;
  nextStage(round,first);
  chase=null;setCut(null);world.clearTargets();wave=0;nextSpawn=3;
  if(first){keys.clear();touchKeys.clear();centreStick();vx=vy=0;player={x:0,y:0,current:0};}
  stageCardTime=noticeTime=milestoneTime=mealFeedbackTime=0;
  $('notice').classList.remove('show');$('meal-feedback').hidden=true;
  encounterBeat='rush';foam(1);showStageCard();updateHUD();
  tone(247,.6,0,370,.08);tone(494,.52,.18,554,.06);
}
function swimEscape(dt){
  const wasLocked=chase.locked,index=chase.index,phase=chase.phase;
  stepEscape(chase,dt,...steerInput());
  if(!wasLocked&&(chase.locked||chase.index!==index))tone(430+index*58,.17,0,870,.16);
  if(chase.phase==='turn'&&(phase!=='turn'||index!==chase.index))tone(158,.09,0,242,.1);
  if(chase.phase==='lost'){
    lastDodge=chase.index;
    nextStage(round);finish();return;
  }
  if(chase.phase==='pass')foam((chase.evade-.74)/.26);
  if(chase.phase==='won')sailOn();
}
function escapeHUD(){
  const ui=$('escape-ui'),link=meeting&&meeting.wait>.65;
  const on=mode==='playing'&&!!(chase||link);
  ui.hidden=!on;
  document.body.classList.toggle('escaping',on);
  if(!on)return;
  const phase=chase?.phase??'link',turn=phase==='turn',burst=phase==='burst',hit=burst&&canBurst(chase);
  ui.dataset.phase=phase;
  ui.classList.toggle('caught',!!chase?.locked||hit);
  $('escape-dial').hidden=!(turn||burst);
  $('escape-burst').hidden=!burst;
  $('escape-pips').hidden=!turn;
  $('escape-pulse').style.transform='scale('+(burst?1+1.04*chase.ratio:1)+')';
  $('escape-sights').style.background=turn?'conic-gradient(currentColor '+(360*chase.ratio)+'deg,transparent 0deg)':'currentColor';
  hudText('escape-glyph',turn?chase.turns[chase.index][2]:hit?'✦':'•');
  hudText('escape-title',tr(link?'deepLink':turn?'deepTurn':burst?hit?'deepNow':'deepWait':phase==='pass'?'deepSlip':'deepTurn'));
  hudText('escape-help',link||phase==='pass'?'':turn?(chase.locked?'✓':tr('deepHold')):tr(burst?'deepSpace':'deepPrepare'));
  hudText('escape-burst',tr(hit?'deepNow':'deepButton'));
  if(turn){
    const n=chase.index+Number(chase.locked);
    hudText('escape-pips','◆'.repeat(n)+'◇'.repeat(5-n));
  }
}
function worldRank(){
  const rank=$('ocean-rank');
  rank.hidden=!diveSession;
  rank.textContent=!diveSession?'':synced===null?tr('deepPending'):synced?tr('deepWorld',synced):tr('deepLocal');
}
function recordWorld(){
  if(!diveSession)return;
  const owner=round;
  const done=value=>{if(owner===round){synced=value;if(mode==='results')worldRank();}};
  diveSession.finish(owner).then(done,()=>done(false));
}
function startDescent(){
  if(round.ocean){sailOn();return;}
  if(round.stage===9){meetGiant();return;}
  const from=round.stage,lap=round.lap,reduced=prefersReducedMotion();
  const award=nextStage(round);
  if(round.status==='finished'){finish();return;}
  keys.clear();vx=vy=0;player={x:0,y:0,current:0};
  world.clearTargets();wave=0;nextSpawn=round.stage<3?2.4:3;
  encounterBeat=round.stage===1?'choose':'rush';
  noticeTime=mealFeedbackTime=milestoneTime=stageCardTime=0;$('notice').classList.remove('show');
  setCut({from,lap,award,p:0,soft:reduced,reduced,duration:reduced?.85:from===8?6:3.55});
  music?.duck(1.4);
  if(from<7){tone(370,1.18,0,96);tone(592,.84,.18,148);}
  updateHUD();
}
function updateSimulation(dt){
    if(mode==='playing'&&meeting){
      meeting.wait+=dt;
      if(meeting.answer!==null)resolveGiant(meeting.answer);
      return;
    }
    if(mode==='playing'&&chase){swimEscape(dt);return;}
    if(mode==='playing'&&!cut&&round.endless){
      const until=DIVE_DURATIONS[round.stage]-round.time;
      if(round.ocean)foam(Math.max(1-until/.33,1-round.time/.45));
      else if(round.stage!==9&&until<.29&&until>0&&!world.targets.some(t=>!t.eaten&&!t.consumed&&t.z<=2.5)){
        $('dive-veil').style.background=round.stage===8?'#071529':round.stage===5?'#123a50':'#0b354d';
        $('dive-veil').hidden=false;$('dive-veil').style.opacity=.95-until*3.25;
      }else if(round.time<(round.stage===9?1.34:.32)&&round.stage>0){
        $('dive-veil').hidden=false;
        $('dive-veil').style.background=round.stage===9?'#000':round.stage===6?'#123a50':'#0b354d';
        $('dive-veil').style.opacity=round.stage===9?1-round.time/1.34:.96-round.time*3;
      }else $('dive-veil').hidden=true;
    }
    if(cut&&mode==='playing'){
      cut.p=Math.min(1,cut.p+dt/cut.duration);
      if(cut.p>=1){
        setCut(null);
        $('dive-veil').hidden=false;
        $('dive-veil').style.background=round.stage===9?'#000':round.stage===6?'#123a50':'#0b354d';
        $('dive-veil').style.opacity=round.stage===9?1:.96;
        if(round.stage!==9)showStageCard();else document.body.dataset.stage='9';
        if(round.stage===4){tone(710,.26);tone(535,.28,.31);}
        else if(round.stage<8)tone(196,.44,0,294);
      }
      return;
    }
    let diveBoundary=false;
    milestoneTime=Math.max(0,milestoneTime-dt);$('milestone').hidden=!milestoneTime;
    stageCardTime=Math.max(0,stageCardTime-dt);$('stage-card').hidden=!stageCardTime;mealFeedbackTime=Math.max(0,mealFeedbackTime-dt);$('meal-feedback').hidden=!mealFeedbackTime;
    noticeTime=Math.max(0,noticeTime-dt);if(!noticeTime)$('notice').classList.remove('show');if(!(round.shield>1.1)&&round.slow<slowDuration(round.species)-.55)$('hurt-flash').classList.remove('flash');
    if(mode==='countdown'){countdownTime-=dt;const count=Math.ceil(countdownTime);if(count!==lastCount){lastCount=count;$('countdown').textContent=count>0?count:tr('ready');tone(count>0?440:880,.12);}if(countdownTime<=0)beginPlay();return;}
    if(mode==='playing'){
      const stage=round.stage;
      if(round.endless){
        const previous=round.flow,held=!!round.snag;
        const injuries=round.injuries;
        diveBoundary=tickEndless(round,dt,player);
        if(held||round.snag){
          if(!held){
            keys.clear();vx=vy=0;document.activeElement?.blur();world.aim(null);soundscape?.close();
            tone(185,.32,0,69);music?.duck(1.5);updateViewControls();
          }else if(!round.snag){
            playBad();keys.clear();updateViewControls();
            notice('netTimeout',true,1.2);
            if(round.status==='finished')finish();
          }
          return;
        }
        if(round.injuries>injuries){
          playBad();notice('ventHit',true,1.6);$('hurt-flash').classList.add('flash');
          if(round.status==='finished'){finish();return;}
        }
        if(round.flow.warning&&!previous.warning&&round.flow.kind!=='vent')tone(round.flow.kind==='wake'?92:288,.65,0,round.flow.kind==='wake'?42:388);
        if(!diveBoundary&&(nextSpawn-=dt)<=0)nextSpawn+=spawnWave();
      }else{
      tickRound(round,dt);
      if(round.status==='finished')finish();else{if(round.stage!==stage){wave=0;encounterBeat=round.stage===1?'choose':'rush';showStageCard();nextSpawn=2.4;}nextSpawn-=dt;if(nextSpawn<=0){nextSpawn+=spawnWave();}}
      }
    }
    if(['playing','tutorial'].includes(mode)){
      const [ix,iy]=steerInput();
      const normal=1/Math.max(1,Math.hypot(ix,iy)),speed=round.slow>0?3.8:6.2;
      vx=steer(vx,ix,speed*normal,dt,round.species);
      vy=steer(vy,iy,speed*normal,dt,round.species);
      player.current=round.endless?round.flow.x:round.stage===2?tide(round):0;
      player.x=Math.max(-4.4,Math.min(4.4,player.x+(vx+player.current)*dt));
      player.y=Math.max(-1.85,Math.min(2.25,player.y+(vy+(round.flow?.y||0))*dt));
      if(mode==='tutorial'&&tutorialStep===0&&!tutorialDone){tutorialMove+=(Math.abs(vx)+Math.abs(vy))*dt;if(tutorialMove>.85){tutorialDone=true;renderTutorial();}}
      autoAbsorb(dt);
      if(diveBoundary&&round.status==='running'&&!world.targets.some(t=>!t.eaten&&!t.consumed&&t.z<=2.5))startDescent();
    }
}
// No scoring or simulation during the booth reel. The normal world owns the meshes.
let reelStart=null,reelShot=-1,reelWave=-1;
function endReel(){
 if(reelStart===null)return;
 reelStart=null;reelShot=reelWave=-1;lastInput=performance.now();
 $('showreel').hidden=true;world.clearTargets();world.setMode('home');
 $('start-btn').focus({preventScroll:true});audioLevel();
}
$('showreel').onclick=endReel;
function attract(now){
 if(mode!=='home'||!booth||document.hidden||passport.open){
  endReel();return null;
 }
 if(reelStart===null){
  if(now-lastInput<BOOTH_RETURN_SECONDS*1000)return null;
  $('tune').open=$('species-info').open=false;
  reelStart=now;$('showreel').hidden=false;$('reel-wake').textContent=tr('wake');
  $('showreel').focus({preventScroll:true});world.setMode('play');audioLevel();
 }
 const still=prefersReducedMotion(),t=(now-reelStart)/1000%24,shot=still?2:t<9?0:t<18?1:2;
 if(shot!==reelShot){
  reelShot=shot;world.clearTargets();reelWave=-1;
  $('reel-title').textContent=tr(['demoSwim','showcase','demoBoard'][shot]);
  $('reel-podium').hidden=shot!==2;
  if(shot===2){
   const b=currentBoard();
   const species=rankedEntries(b,selectedDifficulty,selectedTurtle).length?selectedTurtle:
     TURTLE_IDS.find(id=>rankedEntries(b,selectedDifficulty,id).length)||selectedTurtle;
   const top=rankedEntries(b,selectedDifficulty,species).slice(0,3);
   $('reel-group').textContent=(expedition?tr('endless')+' · ':'')+turtleConfig(species)[lang]+' · '+tr('difficultyShort_'+selectedDifficulty);
   $('reel-list').textContent=top.map((e,i)=>(i+1)+'   '+tr('explorer')+' '+String(e.number).padStart(3,'0')+'    '+e.score).join('\n')||tr('demoEmpty');
  }
 }
 // Scale the whole demonstration lane on phones. The last catch and
 // the first wave of the next loop meet at the same resting position.
 const lane=1.9*Math.min(1,(globalThis.innerWidth/globalThis.innerHeight||1)*.82);
 if(shot===2)return {reel:true,routeTime:still?19:9,player:{x:lane,y:.1},vx:0,vy:0,moving:false,speed:0,slow:false,stage:2,view:'overhead',paused:still};
 const wave=Math.floor(t/3),sign=wave%2?1:-1,phase=t%3;
 if(wave!==reelWave){
  world.clearTargets();reelWave=wave;
  world.spawn(FOOD_TYPES[(wave+1)%FOOD_TYPES.length],lane*sign,.15,-13,.96,0);
  world.spawn(wave%2?'bag':'film',-Math.max(1.45,lane)*sign,.3,-15,.98,1);
 }
 for(const item of world.targets){
  if(!item.eaten){
   item.z=(isFood(item.type)?-13:-15)+phase*6.6;
   if(phase>2.1&&isFood(item.type))world.consume(item);
  }
 }
 const angle=Math.PI*Math.min(1,phase/2.1);
 return {reel:true,routeTime:shot===0?t+9:t-9,player:{x:-lane*sign*Math.cos(angle),y:.1},vx:lane*sign*Math.PI/2.1*Math.sin(angle),vy:0,
  moving:true,speed:6.6,slow:false,stage:shot===0?1:2,view:'overhead',paused:false};
}
function frame(now){
  const profiling=profileEnabled&&!document.hidden,workStart=profiling?performance.now():0;
  // A queued animation callback may predate the click that finished loading a scene.
  let raw=Math.max(0,(now-last)/1000);last=Math.max(last,now);
  if(warmupLeft>0 && (mode==='tutorial'||mode==='countdown') && !document.hidden){
    if(raw>1){raw=0;warmupLeft=0;}
    else warmupLeft=Math.max(0,warmupLeft-raw);
  }
  // A stalled/hidden window must not consume a round while the player cannot react.
  if(raw>1)pause();
  // During a dive, a driver or OS stall must not leap over an eruption
  // or skip the middle of a cinematic. Limit the whole simulation, so the
  // plume, damage window, warning, controls and route stay on one clock.
  const cap=(cut||victory?.abyss) ? .1 : round.endless&&mode==='playing' ? .12 : 1;
  const dt=Math.min(raw,cap),frozen=document.hidden||['paused','guide','board','error'].includes(mode);
  // Keep the clock, steering, spawning and attraction on the same elapsed time.
  // Only simulation is substepped; scene animation and rendering run once below.
  if(!frozen){const steps=Math.ceil(dt/.05);for(let i=0;i<steps;i++)updateSimulation(dt/steps);}
  if(mode==='victory')advanceVictory(dt);
  toastTime=Math.max(0,toastTime-dt);if(!toastTime)$('toast').classList.remove('show');
  const autoActive=!round.snag&&!chase&&!meeting&&['playing','tutorial'].includes(mode),pulling=world.targets.some(t=>t.pulling&&!t.eaten);
  const showPull=round.endless?pulling&&round.elapsed<9&&!stageCardTime:pulling||world.biteTime>0;
  $('bite-prompt').hidden=!(autoActive&&showPull);hudText('bite-label',tr(pulling?'bitePrompt':'swallowed'));
  scoreFrame();
  const mood=`${mode==='home'?0:round.stage}/${round.slow>0}`;if(music&&mood!==lastMood){music.setMood(mode==='home'?0:round.stage,round.slow>0);lastMood=mood;}
  if(booth){
    const idle=(now-lastInput)/1000,reviewing=['guide','board'].includes(mode)&&panelReturn!=='paused';
    if(mode==='results')hudText('booth-countdown',tr('boothReturn',{n:Math.max(0,Math.ceil(BOOTH_RETURN_SECONDS-idle))}));
    if(mode==='results'&&idle>=BOOTH_RETURN_SECONDS||reviewing&&idle>=60)goHome();
  }
  if(layoutDirty){guideRect=mode==='guide'?measure('guide-viewport'):null;reviewRect=mode==='results'&&round.outcome!=='abyss'?measure('review-viewport','result-layout'):null;layoutDirty=false;}
  // Render at most 60 Hz during play and 30 Hz in menus; simulation keeps real time.
  renderElapsed+=dt;renderPhase+=dt;const renderInterval=autoActive||mode==='victory'?1/60:1/30;
  const submit=renderPhase+1e-7>=renderInterval;
  if(submit){
    // Carry the fractional interval on 90, 144 and 240 Hz displays.
    // Animations still receive only time since the last actual submission.
    renderPhase=renderPhase>=2*renderInterval?0:Math.max(0,renderPhase-renderInterval);
    const renderDt=renderElapsed;renderElapsed=0;const renderStart=performance.now(),renderFrameBefore=profiling?(world.renderer.info?.render?.frame??0):0;
    const dive=round.endless&&round.status!=='finished'?{time:round.time,seed:round.seed,elapsed:round.elapsed,lap:round.lap,flow:round.flow,snag:round.snag,ocean:!!round.ocean,escape:chase,quiet:quietWater(),soft:prefersReducedMotion()}:null;
    world.update(renderDt,attract(now)??{countdown:mode==='countdown'||mode==='paused'&&previousMode==='countdown',expedition,routeTime:round.elapsed-[0,30,75][Math.min(2,round.stage)],player,vx,vy,autoActive,cut,dive,endlessHome:mode==='home'&&expedition,paused:frozen,moving:mode==='playing'&&!round.snag,speed:round.snag?0:dive?endlessSpeed(round):stageSpeed(round.stage,round.difficulty)*(round.slow>0?.48:1),slow:round.slow>0,stage:round.stage,guideRect,reviewRect,view:selectedView,victory});
    if(profiling)profileRenders+=Math.max(0,(world.renderer.info?.render?.frame??0)-renderFrameBefore);
    if(performanceMonitor.sample({dt:renderDt,workMs:performance.now()-renderStart,active:mode==='playing',visible:!document.hidden,highQuality})&&world.applyAdaptiveQuality())showToast('qualityAdaptive');
  }
  if(victory){
    const duration=victory.abyss?ABYSS_SECONDS:victory.reduced?VICTORY_REDUCED_SECONDS:victory.special?SPECIAL_VICTORY_SECONDS:VICTORY_SECONDS;
    if(victory.elapsed>=duration)showResults();
  }
  if(mode==='guide'&&!fieldOpen)updatePins('guide',guideRect);if(mode==='results')updatePins('review',reviewRect);if(mode==='playing'&&submit)updateHUD();
  if(profiling){
    profileSeconds+=raw;profileFrames++;profileWorkMs+=performance.now()-workStart;profileMaxGapMs=Math.max(profileMaxGapMs,raw*1000);if(raw>.1)profileSlowFrames++;
    if(profileSeconds>=10){document.body.dataset.frameSample=JSON.stringify({mode,quality:highQuality?'HQ':'LQ',seconds:+profileSeconds.toFixed(2),fps:+(profileFrames/profileSeconds).toFixed(1),renderFps:+(profileRenders/profileSeconds).toFixed(1),workMs:+(profileWorkMs/profileFrames).toFixed(2),maxGapMs:+profileMaxGapMs.toFixed(1),over100ms:profileSlowFrames,viewport:[innerWidth,innerHeight]});console.info('Turtle frame sample',document.body.dataset.frameSample);profileSeconds=0;profileFrames=0;profileSlowFrames=0;profileWorkMs=0;profileMaxGapMs=0;profileRenders=0;}
  }
  requestAnimationFrame(frame);
}
updateLanguage();bind();
try{
  world=new OceanWorld($('ocean'));world.quality(highQuality);world.setTurtle(selectedTurtle);
  world.renderer.domElement.addEventListener('webglcontextlost',e=>{e.preventDefault();pause();mode='error';world.guideEnabled=false;$('error-screen').hidden=false;screens();});
  world.update(0,{player,vx,vy,paused:false,moving:false,speed:0,slow:false,stage:0});
  $('loading').style.opacity='0';setTimeout(()=>$('loading').hidden=true,500);screens();last=lastInput=performance.now();requestAnimationFrame(frame);
}catch(error){console.error('Ocean initialization failed:',error);$('loading').hidden=true;$('error-screen').hidden=false;mode='error';screens();}
