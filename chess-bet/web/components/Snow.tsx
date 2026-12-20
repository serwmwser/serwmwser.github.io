"use client";
import { useEffect, useMemo, useState } from "react";
import { usePathname } from "next/navigation";

const DURATION = 5000;
const COUNT = 38;

const CSS = `
@keyframes hm-snow-fall{0%{transform:translate3d(0,-40px,0) rotate(0)}100%{transform:translate3d(var(--dx),calc(100vh + 40px),0) rotate(360deg)}}
@keyframes hm-snow-out{0%,85%{opacity:1}100%{opacity:0}}
`;

export default function Snow() {
  const pathname = usePathname();
  const [run, setRun] = useState(0);

  useEffect(() => {
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;
    setRun((n) => n + 1);
    const t = setTimeout(() => setRun(0), DURATION);
    return () => clearTimeout(t);
  }, [pathname]);

  const flakes = useMemo(
    () =>
      Array.from({ length: COUNT }, () => ({
        left: Math.random() * 100,
        size: 12 + Math.random() * 14,
        dur: 3 + Math.random() * 1.4,
        delay: Math.random() * 0.6,
        dx: Math.round((Math.random() - 0.5) * 80),
      })),
    [run]
  );

  if (!run) return null;
  return (
    <div
      key={run}
      aria-hidden="true"
      style={{ position: "fixed", inset: 0, zIndex: 9990, pointerEvents: "none", overflow: "hidden", animation: `hm-snow-out ${DURATION}ms linear forwards` }}
    >
      <style>{CSS}</style>
      {flakes.map((f, i) => (
        <svg
          key={i}
          viewBox="0 0 24 24"
          width={f.size}
          height={f.size}
          fill="none"
          stroke="#fff"
          strokeWidth="2"
          strokeLinecap="round"
          style={{
            position: "absolute",
            top: 0,
            left: `${f.left}%`,
            opacity: 0.92,
            filter: "drop-shadow(0 0 2px rgba(90,110,200,.75))",
            animation: `hm-snow-fall ${f.dur}s linear ${f.delay}s forwards`,
            ["--dx" as string]: `${f.dx}px`,
          }}
        >
          <path d="M12 2v20M3.3 7l17.4 10M3.3 17L20.7 7M12 5l-2.5-2M12 5l2.5-2M12 19l-2.5 2M12 19l2.5 2" />
        </svg>
      ))}
    </div>
  );
}
