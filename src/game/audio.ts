import type { GameEvent } from "./state";

export class ParlourAudio {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private muted = false;
  private lastPin = 0;
  private lastTray = 0;
  private reachOsc: OscillatorNode | null = null;

  setMuted(muted: boolean): void {
    this.muted = muted;
    if (this.master) this.master.gain.value = muted ? 0 : 0.22;
    if (muted) this.stopReach();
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
    if (this.ctx.state === "suspended") await this.ctx.resume();
  }

  handle(events: GameEvent[]): void {
    if (!this.ctx || this.muted) return;
    const now = this.ctx.currentTime;
    for (const event of events) {
      if (event.type === "pin") {
        if (now - this.lastPin < 0.03) continue;
        this.lastPin = now;
        this.clink(event.speed);
      } else if (event.type === "trayHit") {
        if (now - this.lastTray < 0.04) continue;
        this.lastTray = now;
        this.trayImpact(event.speed, event.x);
      } else if (event.type === "heso") {
        this.chime([784, 1174], 0.16);
      } else if (event.type === "side" || event.type === "tulip") {
        this.chime([659, 880], 0.12);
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
        this.payoutCascade(12);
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

  private envGain(duration: number, peak = 0.8): GainNode {
    const ctx = this.ctx!;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(peak, ctx.currentTime + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + duration);
    gain.connect(this.master!);
    return gain;
  }

  private trayImpact(speed:number,x:number): void {
    const ctx=this.ctx!, t=ctx.currentTime;
    const level=Math.min(1,speed/350);
    const pan=ctx.createStereoPanner();
    pan.pan.value=(x-200)/270;
    pan.connect(this.master!);
    const base=980+Math.random()*300+speed*.42;
    // Short, inharmonic resonances of the steel and the hollow bin.
    for(const [ratio,amplitude,duration] of [[1,.16,.088],[2.71,.25,.052],[4.19,.09,.031]]) {
      const ring=ctx.createOscillator(), volume=ctx.createGain();
      ring.frequency.value=base*ratio;
      volume.gain.setValueAtTime(amplitude*level,t);
      volume.gain.exponentialRampToValueAtTime(.0001,t+duration);
      ring.connect(volume);volume.connect(pan);
      ring.start(t);ring.stop(t+duration+.004);
    }
  }

  private clink(speed: number): void {
    const ctx = this.ctx!;
    const freq = 1800 + Math.min(1600, speed * 4) + Math.random() * 400;
    const osc = ctx.createOscillator();
    osc.type = "triangle";
    osc.frequency.value = freq;
    const gain = this.envGain(0.07, 0.35);
    osc.connect(gain);
    osc.start();
    osc.stop(ctx.currentTime + 0.08);

    const noise = ctx.createBufferSource();
    const buffer = ctx.createBuffer(1, ctx.sampleRate * 0.04, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / data.length);
    noise.buffer = buffer;
    const ng = this.envGain(0.04, 0.18);
    noise.connect(ng);
    noise.start();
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
