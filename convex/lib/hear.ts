import { CATALOG } from "./catalog";

/** About twenty seconds of speech. Nobody needs longer to name a tool. */
export const LONGEST_SOUND = 700_000;

/** The names a speech model would otherwise get wrong. */
const NAMES = [
  ...new Set([...CATALOG.flatMap(({ tools }) => tools.map(({ name }) => name)), "QR code", "PDF"]),
];

/** AssemblyAI turns a short recording into words. The sound is not kept. */
export async function hear(sound: ArrayBuffer, type: string, longest = 300): Promise<string> {
  const key = process.env.ASSEMBLYAI_API_KEY;
  if (!key) throw new Error("ASSEMBLYAI_API_KEY is not set");
  const form = new FormData();
  form.append("audio", new Blob([sound], { type }), "question");
  const config = { keyterms_prompt: NAMES };
  form.append("config", new Blob([JSON.stringify(config)], { type: "application/json" }));
  const response = await fetch("https://sync.assemblyai.com/v1/transcribe", {
    method: "POST",
    headers: { Authorization: key, "X-AAI-Model": "universal-3-6-pro" },
    body: form,
    signal: AbortSignal.timeout(20_000),
  });
  if (!response.ok) throw new Error(`AssemblyAI answered ${response.status}`);
  const { text } = (await response.json()) as { text?: string };
  return (text ?? "").trim().slice(0, longest);
}

/** A returned sound is an MP3 unless its first letters say otherwise. */
export const soundType = (file: Uint8Array) =>
  String.fromCharCode(...file.subarray(0, 4)) === "RIFF" ? "audio/wav" : "audio/mpeg";
