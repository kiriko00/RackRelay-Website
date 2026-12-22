"use client";

import { useEffect, useRef, useState } from "react";
import Script from "next/script";

type Widget = {
  render: (element: HTMLElement, options: {
    sitekey: string;
    "response-field-name": string;
    "refresh-expired": "auto";
    size: "flexible";
  }) => string;
  remove: (id: string) => void;
  reset: (id: string) => void;
};

export function Captcha({ siteKey, attempt }: { siteKey: string; attempt: object }) {
  const container = useRef<HTMLDivElement>(null);
  const active = useRef<{ widget: Widget; id: string } | null>(null);
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const widget = (window as Window & { turnstile?: Widget }).turnstile;
    if (!ready || !widget || !container.current) return;
    const id = widget.render(container.current, {
      sitekey: siteKey,
      "response-field-name": "captchaToken",
      "refresh-expired": "auto",
      size: "flexible",
    });
    active.current = { widget, id };
    return () => { active.current = null; widget.remove(id); };
  }, [siteKey, ready]);

  useEffect(() => {
    if (active.current) active.current.widget.reset(active.current.id);
  }, [attempt]);

  return <>
    <Script src="https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit" onReady={() => setReady(true)} onError={() => setFailed(true)}/>
    <div ref={container}/>
    {failed && <p role="alert" className="text-sm text-brand">Verification could not load. Reload to try again.</p>}
  </>;
}
