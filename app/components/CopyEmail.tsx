"use client";

import { useEffect, useRef, useState } from "react";

export function CopyEmail({ email }: { email: string }) {
  const [label, setLabel] = useState("Copy email");
  const timer = useRef<number | undefined>(undefined);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const frame = requestAnimationFrame(() => setReady(true));
    return () => {
      cancelAnimationFrame(frame);
      window.clearTimeout(timer.current);
    };
  }, []);

  async function copy() {
    window.clearTimeout(timer.current);
    try {
      await navigator.clipboard.writeText(email);
      setLabel("Copied!");
    } catch {
      const address = document.getElementById("contact-email");
      if (address) window.getSelection()?.selectAllChildren(address);
      setLabel("Select and copy manually");
    }
    timer.current = window.setTimeout(() => setLabel("Copy email"), 3000);
  }

  return (
    <button disabled={!ready} type="button" className="copy-email" onClick={copy}>
      <span aria-live="polite">{label}</span>
    </button>
  );
}
