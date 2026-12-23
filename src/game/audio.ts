import type { GameEvent } from "./state";

const timbres={
  pin:[2230,.092,.28,2.22],ball:[2670,.067,.27,1.87],
  wall:[810,.063,.16,2.83],windmill:[624,.17,.36,2.59],
  cup:[1175,.25,.43,2.67],tray:[1070,.092,.22,2.71]
};
export class ParlourAudio {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private muted = false;
  private lastStrike:Record<string,number>={};
  private tickBuffer?:AudioBuffer;
  private speaking?:SpeechSynthesisUtterance;
  voiceEnabled=true;
  private reachOsc: OscillatorNode | null = null;

  setMuted(muted: boolean): void {
    this.muted = muted;
    if (this.master) this.master.gain.value = muted ? 0 : 0.22;
    if (muted) { this.stopReach();this.hush(); }
  }

  async unlock(): Promise<void> {
    if (!this.ctx) {
      const Ctx =
        window.AudioContext ||
        (window as typeof window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!Ctx) return;
      this.ctx = new Ctx();
      this.master = this.ctx.createGain();
      this.master.gain.value = this.muted ? 0 : 0.22;
      this.master.connect(this.ctx.destination);
    }
    if (this.ctx.state !== "running") await this.ctx.resume();
  }

  handle(events: GameEvent[]): void {
    if(this.muted)return;
    if(events.some(e=>e.type==="jackpot"))this.say("大当たり！");
    if(!this.ctx)return;
    for (const event of events) {
      if(event.type==="pin"||event.type==="windmill"||event.type==="ball"||event.type==="wall"){
        this.strike(event.type,event.speed,event.pan);
      } else if (event.type === "trayHit") {
        this.strike("tray",event.speed,(event.x-200)/240);
      } else if (event.type === "heso") {
        this.strike("cup",550,0);this.chime([784, 1174], 0.16);
      } else if (event.type === "side" || event.type === "tulip") {
        this.strike("cup",510,event.type==="tulip"?.4:0);this.chime([659, 880], 0.12);
      } else if (event.type === "thru") {
        this.chime([988, 1318], 0.08);
      } else if (event.type === "reach") {
        this.startReach();
      } else if (event.type === "superReach") {
        this.startReach();
        this.chime([220, 330, 440], 0.1);
      } else if (event.type === "pushReady") {
        this.chime([523, 784], 0.07);
      } else if (event.type === "jackpot") {
        this.stopReach();
        this.fanfare(event.kakuhen);
      } else if (event.type === "feverHit") {
        this.strike("cup",680,0);
      } else if (event.type === "payout") {
        this.payoutCascade(event.amount);
      } else if (event.type === "feverEnd" || event.type === "rushEnd") {
        this.chime([523, 392, 330], 0.2);
      } else if (event.type === "rushStart") {
        this.fanfare(true);
      } else if (event.type === "rent") {
        this.chime([440, 554, 659, 880], 0.08);
      } else if (event.type === "reelStop") {
        this.chime([[659, 880, 1319][event.index]], .06);
      } else if (event.type === "spinEnd") {
        this.stopReach();
      } else if (event.type === "spinStart") {
        this.chime([392, 494], 0.08);
      }
    }
  }

  get japaneseVoice(){
    if(typeof window==="undefined"||!("SpeechSynthesisUtterance" in window))return;
    try {
      return window.speechSynthesis?.getVoices().find(v=>/^ja($|[-_])/i.test(v.lang)&&v.localService);
    }catch{return;}
  }
  private hush(){
    if(!this.speaking)return;
    this.speaking=undefined;
    try{window.speechSynthesis.cancel();}catch{/* optional device feature */}
  }
  toggleVoice(){
    this.voiceEnabled=!this.voiceEnabled;
    if(!this.voiceEnabled)this.hush();
  }
  private say(words:string){
    if(this.muted||!this.voiceEnabled)return;
    const voice=this.japaneseVoice;
    if(!voice)return;
    try {
      this.hush();
      const u=new SpeechSynthesisUtterance(words);
      u.voice=voice;u.lang="ja-JP";u.rate=1.1;u.volume=.74;
      u.onend=u.onerror=()=>{if(this.speaking===u)this.speaking=undefined;};
      this.speaking=u;
      window.speechSynthesis.speak(u);
    }catch{this.speaking=undefined;}
  }

  // Call directly from the gesture, even when the simulation is paused.
  direction(right:boolean){
    if(this.muted)return;
    void this.unlock().then(()=>{
      if(this.ctx&&!this.muted)this.chime(right?[988,1480]:[1319,880],.055);
    }).catch(()=>{ /* Keep playing when audio is blocked. */ });
    this.say(right?"右打ち":"左打ち");
  }

  // A short contact transient plus inharmonic resonances. The heavier the
  // part, the lower and longer the ringing modes. No network audio assets.
  private strike(kind:"pin"|"ball"|"wall"|"windmill"|"cup"|"tray",speed:number,x:number){
    const ctx=this.ctx!,t=ctx.currentTime;
    if(t-(this.lastStrike[kind]??-1)<(kind==="tray"?.043:.029))return;
    this.lastStrike[kind]=t;
    const [base,tail,amp,mode]=timbres[kind];
    const strength=Math.min(1,Math.sqrt(speed/500))*amp;
    const freq=base*(.975+.05*Math.random()+Math.min(.062,speed/14500));
    let output:AudioNode=this.master!;
    if(ctx.createStereoPanner){
      const pan=ctx.createStereoPanner();pan.pan.value=Math.max(-.94,Math.min(.94,x));
      pan.connect(output);output=pan;
    }
    for(const [ratio,level,length] of [[1,.76,1],[mode,1,.61],[mode*1.61,.43,.35]]) {
      const ring=ctx.createOscillator(),gain=ctx.createGain();
      ring.frequency.value=Math.min(ctx.sampleRate*.44,freq*ratio);
      gain.gain.setValueAtTime(.0001,t);
      gain.gain.exponentialRampToValueAtTime(strength*level,t+.001);
      gain.gain.exponentialRampToValueAtTime(.0001,t+length*tail);
      ring.connect(gain);gain.connect(output);ring.start(t);ring.stop(t+length*tail+.002);
    }
    if(!this.tickBuffer){
      this.tickBuffer=ctx.createBuffer(1,Math.ceil(ctx.sampleRate*.011),ctx.sampleRate);
      const samples=this.tickBuffer.getChannelData(0);
      for(let i=0;i<samples.length;i++)samples[i]=(Math.random()*2-1)*Math.exp(-i*6/samples.length);
    }
    const tap=ctx.createBufferSource(),gain=ctx.createGain();
    tap.buffer=this.tickBuffer;gain.gain.value=strength*.53;
    tap.connect(gain);gain.connect(output);tap.start();
  }

  private chime(freqs: number[], step: number): void {
    const ctx = this.ctx!;
    freqs.forEach((freq, i) => {
      const osc = ctx.createOscillator();
      osc.type = "sine";
      osc.frequency.value = freq;
      const gain = ctx.createGain();
      const t = ctx.currentTime + i * step;
      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.exponentialRampToValueAtTime(0.5, t + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.22);
      gain.connect(this.master!);
      osc.connect(gain);
      osc.start(t);
      osc.stop(t + 0.24);
    });
  }

  private startReach(): void {
    this.stopReach();
    const ctx = this.ctx!;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sawtooth";
    osc.frequency.setValueAtTime(180, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(420, ctx.currentTime + 1.8);
    gain.gain.value = 0.08;
    osc.connect(gain);
    gain.connect(this.master!);
    osc.start();
    this.reachOsc = osc;
    // Safety cap: a reach never leaves an oscillator playing indefinitely.
    osc.stop(ctx.currentTime + 8);
  }

  private stopReach(): void {
    try {
      this.reachOsc?.stop();
    } catch {
      /* already stopped */
    }
    this.reachOsc = null;
  }

  private fanfare(kakuhen: boolean): void {
    const notes = kakuhen ? [523, 659, 784, 1046, 1318] : [392, 523, 659, 784];
    this.chime(notes, 0.11);
  }

  private payoutCascade(amount: number): void {
    const n = Math.min(10, Math.max(2, Math.round(amount / 2)));
    for (let i = 0; i < n; i++) {
      const ctx = this.ctx!;
      const osc = ctx.createOscillator();
      osc.type = "square";
      osc.frequency.value = 900 + i * 70;
      const gain = ctx.createGain();
      const t = ctx.currentTime + i * 0.03;
      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.exponentialRampToValueAtTime(0.16, t + 0.005);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.06);
      gain.connect(this.master!);
      osc.connect(gain);
      osc.start(t);
      osc.stop(t + 0.07);
    }
  }
}
