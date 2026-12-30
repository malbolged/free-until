import { useSyncExternalStore } from "react";

/** Small till noises, made on the spot so there is nothing to download. Off until someone asks. */
const KEY = "free-until-sound";
const listeners = new Set<() => void>();
let on = false;
let audio: AudioContext | undefined;
try {
  on = localStorage.getItem(KEY) === "on";
} catch {
  // Storage is blocked, so the choice lasts until the page is closed.
}

type Note = { at?: number; from: number; to?: number; long: number; wave?: OscillatorType };
const NOISES = {
  step: [{ from: 520, long: 0.05, wave: "square" }],
  press: [{ from: 180, to: 90, long: 0.08, wave: "square" }],
  wall: [
    { from: 150, to: 40, long: 0.3, wave: "sawtooth" },
    { at: 0.12, from: 90, to: 30, long: 0.25, wave: "square" },
  ],
  stamp: [{ from: 110, to: 45, long: 0.16, wave: "triangle" }],
  win: [
    { from: 988, long: 0.09, wave: "square" },
    { at: 0.09, from: 1319, long: 0.3, wave: "square" },
  ],
  print: [0, 0.07, 0.14, 0.21].map((at) => ({ at, from: 1400, to: 900, long: 0.03 })),
} satisfies Record<string, Note[]>;

export function play(name: keyof typeof NOISES) {
  if (!on) return;
  audio ??= new AudioContext();
  void audio.resume();
  for (const { at = 0, from, to = from, long, wave = "square" } of NOISES[name] as Note[]) {
    const start = audio.currentTime + at;
    const tone = audio.createOscillator();
    const volume = audio.createGain();
    tone.type = wave;
    tone.frequency.setValueAtTime(from, start);
    tone.frequency.exponentialRampToValueAtTime(to, start + long);
    volume.gain.setValueAtTime(0.07, start);
    volume.gain.exponentialRampToValueAtTime(0.0001, start + long);
    tone.connect(volume).connect(audio.destination);
    tone.start(start);
    tone.stop(start + long);
  }
}

export function useSound() {
  const isOn = useSyncExternalStore(
    (changed) => {
      listeners.add(changed);
      return () => listeners.delete(changed);
    },
    () => on,
  );
  const toggle = () => {
    on = !on;
    try {
      localStorage.setItem(KEY, on ? "on" : "off");
    } catch {
      // Nothing to do. The switch still works for this visit.
    }
    play("win");
    listeners.forEach((changed) => changed());
  };
  return [isOn, toggle] as const;
}
