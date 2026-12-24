// Pearls clicking on cloth. Off until asked for; synthesised, so nothing to download.
let ctx: AudioContext | null = null;
let on = false;
let recent = 0;

export function setSound(enabled: boolean) {
  on = enabled;
  if (enabled) {
    ctx ??= new AudioContext();
    void ctx.resume();
  }
}

/** One click: small pearls ring higher, hard landings louder. */
export function tick(radius: number, force: number, pan: number) {
  if (!on || !ctx || ctx.state !== "running") return;
  const t = ctx.currentTime;
  if (t - recent < 0.009) return;
  recent = t;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  const side = ctx.createStereoPanner();
  osc.type = "sine";
  osc.frequency.value = 5200 / Math.sqrt(1 + radius * 0.55) + Math.random() * 260;
  side.pan.value = Math.max(-0.8, Math.min(0.8, pan * 2 - 1));
  gain.gain.setValueAtTime(0.05 * force, t);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.05 + radius * 0.0012);
  osc.connect(gain).connect(side).connect(ctx.destination);
  osc.start(t);
  osc.stop(t + 0.3);
}
