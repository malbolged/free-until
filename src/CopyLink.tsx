import { useState } from "react";
import { shareLink } from "../convex/lib/sharing";
import { play } from "./sound";

/** Copies the address that shows the right picture when it is posted somewhere. */
export function CopyLink({ path }: { path: string }) {
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    await navigator.clipboard.writeText(location.origin + shareLink(path));
    play("press");
    setCopied(true);
  };
  return (
    <button type="button" className="plain" onClick={() => void copy()}>
      {copied ? "Link copied" : "Copy the link"}
    </button>
  );
}
