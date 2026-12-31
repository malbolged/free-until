import { useAction } from "convex/react";
import { ConvexError } from "convex/values";
import { type FormEvent, useEffect, useRef, useState } from "react";
import { api } from "../convex/_generated/api";
import { Robot } from "./Robot";
import { play } from "./sound";
import { voterId } from "./voter";

const LONGEST = 8000;

/** Type or say what you need. The microphone is only on while the button says so. */
export function Ask({ onAsk }: { onAsk: (text: string) => void }) {
  const listen = useAction(api.assemblyai.listen);
  const [text, setText] = useState("");
  const [state, setState] = useState<"ready" | "listening" | "thinking">("ready");
  const [problem, setProblem] = useState<string | null>(null);
  const recorder = useRef<MediaRecorder | null>(null);
  const canHear = typeof MediaRecorder !== "undefined" && "mediaDevices" in navigator;

  // Leaving the page must turn the microphone off.
  useEffect(() => () => stop(recorder.current), []);

  const submit = (event: FormEvent) => {
    event.preventDefault();
    setProblem(null);
    if (text.trim()) onAsk(text.trim());
  };

  const understand = async (sound: Blob) => {
    setState("thinking");
    try {
      const heard = await listen({
        visitor: voterId(),
        sound: await sound.arrayBuffer(),
        type: sound.type,
      });
      setText(heard);
      onAsk(heard);
    } catch (error) {
      const known = error instanceof ConvexError && typeof error.data === "string";
      setProblem(known ? String(error.data) : "We could not hear that. Please type it instead.");
    }
    setState("ready");
  };

  const start = async () => {
    setProblem(null);
    let stream: MediaStream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    } catch {
      setProblem("The microphone is blocked. You can type instead.");
      return;
    }
    const chunks: Blob[] = [];
    const tape = new MediaRecorder(stream);
    recorder.current = tape;
    tape.ondataavailable = ({ data }) => chunks.push(data);
    tape.onstop = () => {
      for (const track of stream.getTracks()) track.stop();
      void understand(new Blob(chunks, { type: tape.mimeType }));
    };
    tape.start();
    play("press");
    setState("listening");
    setTimeout(() => stop(tape), LONGEST);
  };

  return (
    <form className="ask" onSubmit={submit}>
      <Robot
        mood={state === "listening" ? "puzzled" : "idle"}
        {...(state === "thinking" ? { walking: true } : {})}
      />
      <div>
        <label htmlFor="ask">Name a tool, paste its link, or say what you need</label>
        <div className="row">
          <input
            id="ask"
            value={text}
            maxLength={300}
            autoComplete="off"
            placeholder="turn a Word file into a PDF"
            onChange={(event) => setText(event.target.value)}
          />
          <button type="submit">Is it free?</button>
          {canHear && (
            <button
              type="button"
              className="plain mic"
              data-on={state === "listening" || undefined}
              disabled={state === "thinking"}
              onClick={() => (state === "listening" ? stop(recorder.current) : void start())}
            >
              {{ ready: "Say it", listening: "Stop", thinking: "Hearing…" }[state]}
            </button>
          )}
        </div>
        <p role="status" className={problem ? "problem" : "small"}>
          {problem ??
            (state === "listening"
              ? "Listening. Press Stop when you’re done."
              : canHear && "AssemblyAI turns your voice into text. We don’t keep the recording.")}
        </p>
      </div>
    </form>
  );
}

function stop(tape: MediaRecorder | null) {
  if (tape?.state === "recording") tape.stop();
}
