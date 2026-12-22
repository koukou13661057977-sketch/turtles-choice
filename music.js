// Each bar starts on a cut. The game clock pauses the score along with the camera.
const CORAL_SCORE=[
  [1.87,48,[72,79,84]], [2.64,45,[69,72,76,79,81]], [3.61,41,[65,69,72,77,81,84]],
  [4.57,43,[67,71,74,79,83,86]], [5.48,48,[72,76,79,84,88]],
  [6.57,45,[69,72,76,81]], [7.39,41,[77,81,84,88,86,84]], [8.35,43,[71,74,79,83]],
  [9.08,48,[72,76,79,84,91]]
];
// An original 108 BPM tune for mallets, plucked strings and soft wood taps.
export const EIGHTH_SECONDS=60/108/2;
const BARS=[
  {chord:[50,54,57],lead:[74,78,81,null,78,76,74,null]},
  {chord:[55,59,62],lead:[79,null,83,81,79,74,null,76]},
  {chord:[47,50,54],lead:[78,81,83,null,81,78,76,null]},
  {chord:[57,61,64],lead:[76,null,81,79,76,73,null,null]},
  {chord:[50,54,57],lead:[74,78,81,null,78,76,74,null]},
  {chord:[55,59,62],lead:[79,83,86,null,83,81,79,null]},
  {chord:[52,55,59],lead:[76,79,83,null,81,79,76,null]},
  {chord:[57,61,64],lead:[73,null,76,81,76,73,null,null]}
];
export const LOOP_STEPS=BARS.length*8;
const VOICES={
  bass:{type:'sine',attack:.018},
  pad:{type:'sine',attack:.065},
  pluck:{type:'triangle',attack:.012},
  bell:{type:'triangle',attack:.009},
  tap:{type:'sine',attack:.004}
};
const STAGE_COLOUR=[3200,2400,3800,2300,1660,1950,1350,1110,940,790];
const note=(midi,voice,length,gain)=>({midi,voice,duration:length*EIGHTH_SECONDS,gain});

export function notesAtStep(step){
  const index=((step%LOOP_STEPS)+LOOP_STEPS)%LOOP_STEPS;
  const {chord,lead}=BARS[Math.floor(index/8)],beat=index%8,notes=[];
  if(beat===0){
    notes.push(note(chord[0]-12,'bass',1.65,.083));
    for(const pitch of chord)notes.push(note(pitch+12,'pad',3.25,.018));
  }
  if(beat===4)notes.push(note(chord[2]-12,'bass',1.45,.067));
  if(beat===2||beat===6)notes.push(note(chord[beat===2?1:2]+12,'pluck',.85,.048));
  if(beat===3||beat===7)notes.push(note(beat===3?68:65,'tap',.21,.026));
  const melody=lead[beat];
  if(melody!==null){
    const length=lead[beat+1]==null?1.55:.95;
    notes.push(note(melody,'bell',length,beat===0?.104:.086));
  }
  return notes;
}

export class OceanMusic {
  constructor(context,destination){
    this.context=context;
    this.output=context.createGain();this.output.gain.value=0;
    this.duckGain=context.createGain();this.output.connect(this.duckGain);this.duckGain.connect(destination);
    this.bus=context.createGain();
    this.colour=context.createBiquadFilter();this.colour.type='lowpass';this.colour.frequency.value=STAGE_COLOUR[0];this.colour.Q.value=-3;
    this.bus.connect(this.colour);this.colour.connect(this.output);

    const delay=context.createDelay(1);delay.delayTime.value=EIGHTH_SECONDS*.5;
    const feedback=context.createGain();feedback.gain.value=.18;
    const filter=context.createBiquadFilter();filter.type='lowpass';filter.frequency.value=2100;filter.Q.value=-3;
    const wet=context.createGain();wet.gain.value=.16;
    this.colour.connect(delay);delay.connect(filter);filter.connect(feedback);feedback.connect(delay);filter.connect(wet);wet.connect(this.output);

    this.wet=wet;this.stage=0;this.duckUntil=0;this.depthLevel=1;this.filmScore=false;
    this.enabled=true;this.paused=false;this.volume=.65;this.step=0;this.nextTime=context.currentTime+.12;
    this.timer=setInterval(()=>this.schedule(),50);
  }
  setState({enabled,paused,volume,finale=false}){
    this.playingFinale=finale;
    const previouslyAudible=this.enabled&&!this.paused;
    this.enabled=enabled;this.paused=paused;this.volume=volume;
    const audible=enabled&&!paused;
    this.output.gain.setTargetAtTime(audible?volume*this.depthLevel:0,this.context.currentTime,.22);
    if(audible&&!previouslyAudible)this.nextTime=this.context.currentTime+.12;
    if(audible)this.schedule();
  }
  setDepth(stage,t=0){
    const hush=stage===5?1-.58*Math.max(0,Math.min(1,(t-33.2)/6.8)):1;
    const film=stage>=6;
    const level=film?0:hush*([1.36,1.49,.98,.955,.91,.97][stage]??1);
    if(this.depthLevel===level&&this.filmScore===film)return;
    this.depthLevel=level;this.filmScore=film;
    const audible=this.enabled&&!this.paused;
    this.output.gain.setTargetAtTime(audible?this.volume*level:0,this.context.currentTime,.085);
    if(!film&&this.nextTime<this.context.currentTime)this.nextTime=this.context.currentTime+.04;
  }
  setMood(stage=0,hurt=false){
    this.stage=Number.isInteger(stage)&&stage>=0&&stage<STAGE_COLOUR.length?stage:0;
    this.wet.gain.setTargetAtTime(this.stage>=2?.21+.058*Math.min(3,this.stage-2):.16,this.context.currentTime,.35);
    this.colour.frequency.setTargetAtTime(hurt?620:STAGE_COLOUR[this.stage],this.context.currentTime,.35);
  }
  duck(seconds){
    if(!this.enabled||this.paused||this.volume<=0||!Number.isFinite(seconds)||seconds<=0)return;
    const now=this.context.currentTime,gain=this.duckGain.gain;
    this.duckUntil=Math.max(this.duckUntil,now+seconds);
    gain.cancelScheduledValues(now);
    gain.setTargetAtTime(.42,now,.018);
    gain.setTargetAtTime(1,this.duckUntil,.11);
  }
  note({midi,duration,voice,gain},at){
    const ctx=this.context,style=VOICES[voice],frequency=440*2**((midi-69)/12);
    const env=ctx.createGain();env.connect(this.bus);
    env.gain.setValueAtTime(.0001,at);
    env.gain.exponentialRampToValueAtTime(gain,at+style.attack);
    if(voice!=='tap')env.gain.exponentialRampToValueAtTime(gain*(voice==='pad'?.45:.16),at+duration*.63);
    env.gain.exponentialRampToValueAtTime(.0001,at+duration);

    const osc=ctx.createOscillator();
    osc.type=style.type;osc.frequency.setValueAtTime(frequency,at);
    if(voice==='tap')osc.frequency.exponentialRampToValueAtTime(frequency*.55,at+duration);
    osc.connect(env);osc.start(at);osc.stop(at+duration+.03);
    osc.onended=()=>{osc.disconnect();env.disconnect();};

    if(voice==='bell'){
      const overtone=ctx.createOscillator(),strike=ctx.createGain();
      overtone.frequency.value=frequency*3;
      strike.gain.setValueAtTime(.14,at);strike.gain.exponentialRampToValueAtTime(.0001,at+.065);
      overtone.connect(strike);strike.connect(env);overtone.start(at);overtone.stop(at+.075);
      overtone.onended=()=>{overtone.disconnect();strike.disconnect();};
    }
  }
  finale(previous,elapsed){
    if(!this.playingFinale||!this.enabled||this.paused||this.context.state!=='running')return;
    for(const [beat,root,chord] of CORAL_SCORE){
      if(previous>=beat||elapsed<beat)continue;
      const now=this.context.currentTime;
      this.note({midi:root,duration:1.14,voice:'bass',gain:.097},now);
      chord.forEach((midi,i)=>{
        if(i<3)this.note({midi:midi-12,duration:1.32,voice:'pad',gain:.039},now);
        this.note({midi,duration:.57,voice:i%2?'pluck':'bell',gain:.107},now+i*.146);
      });
    }
  }
  schedule(){
    if(this.playingFinale||this.filmScore)return;
    if(!this.enabled||this.paused||this.context.state!=='running')return;
    if(this.nextTime<this.context.currentTime-.2)this.nextTime=this.context.currentTime+.05;
    while(this.nextTime<this.context.currentTime+.18){
      const bar=Math.floor(this.step/8),beat=this.step%8;
      if(this.stage>=2){
        // The shallow-water melody resurfaces in longer, lower fragments.
        const root=[45,41,38,40,45,43,38,40][bar];
        if(!beat)this.note(note(root-12,'bass',5.6,.105),this.nextTime);
        if(!beat||beat===5)this.note(note(root+7,'pad',5,.049),this.nextTime);
        if(beat===1||beat===6){
          const pitch=root+[24,19,26,31][(bar+this.stage+beat)%4];
          this.note(note(pitch,'bell',3.8,.087),this.nextTime);
          this.note(note(pitch-12,'pad',3.2,.042),this.nextTime+.29);
        }
        // Echo the opening D, F sharp, A in the deeper gardens.
        if(bar===0&&(beat===0||beat===2||beat===4)){
          this.note(note([62,66,69][beat/2],'pluck',1.72,.063),this.nextTime);
        }
        if(this.stage===4&&(beat===2||beat===3)&&bar%2===0)this.note(note(74,'pluck',.4,.096),this.nextTime);
      }else for(const n of notesAtStep(this.step)){
        const accent=this.stage===1&&n.voice==='bell'?.84:1;
        this.note({...n,gain:n.gain*accent},this.nextTime);
      }
      this.step=(this.step+1)%LOOP_STEPS;this.nextTime+=EIGHTH_SECONDS;
    }
  }
}
