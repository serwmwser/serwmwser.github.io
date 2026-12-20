"use client";

import { useEffect, useMemo, useState } from "react";
import { usePathname } from "next/navigation";

const SNOW_DURATION = 5000;
const FIREWORK_DURATION = 5000;
const TOTAL_DURATION = SNOW_DURATION + FIREWORK_DURATION;
const FLAKE_COUNT = 15;
const COLORS = ["#ff3b6b", "#ffb000", "#45d6ff", "#9b6bff", "#54e38e", "#ff65d4", "#fff36b"];

const CSS = `
@keyframes hm-snow-fall-slow {
  0% { transform: translate3d(0,-32px,0) rotate(0deg); opacity:0; }
  8% { opacity:.9; }
  92% { opacity:.85; }
  100% { transform: translate3d(var(--dx),calc(100vh + 36px),0) rotate(300deg); opacity:0; }
}
@keyframes hm-firework-rise {
  0% { transform:translate3d(0,0,0) scale(.5); opacity:0; }
  12% { opacity:1; }
  42% { transform:translate3d(var(--burst-x),var(--burst-y),0) scale(1); opacity:1; }
  100% { transform:translate3d(var(--burst-x),var(--burst-y),0) scale(1.7); opacity:0; }
}
@keyframes hm-firework-spark {
  0% { transform:translate(-50%,-50%) scale(.25); opacity:0; }
  18% { opacity:1; }
  100% { transform:translate(calc(-50% + var(--sx)),calc(-50% + var(--sy))) scale(.05); opacity:0; }
}
@keyframes hm-celebration-fade {
  0%,88% { opacity:1; }
  100% { opacity:0; }
}
`;

export default function Snow() {
  const pathname = usePathname();
  const [run, setRun] = useState(0);

  useEffect(() => {
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;
    setRun((n) => n + 1);
    const timer = window.setTimeout(() => setRun(0), TOTAL_DURATION);
    return () => window.clearTimeout(timer);
  }, [pathname]);

  const flakes = useMemo(() => Array.from({ length: FLAKE_COUNT }, (_, i) => ({
    left: ((i + 0.5) / FLAKE_COUNT) * 100 + (Math.random() - .5) * 3,
    size: 12 + Math.random() * 8,
    duration: 4.4 + Math.random() * 1.1,
    delay: i * (SNOW_DURATION / FLAKE_COUNT) * .001,
    dx: Math.round((Math.random() - .5) * 48),
  })), [run]);

  const fireworks = useMemo(() => Array.from({ length: 7 }, (_, i) => ({
    left: 12 + Math.random() * 76,
    top: 16 + Math.random() * 42,
    delay: 5 + i * .62,
    color: COLORS[i % COLORS.length],
    sparks: Array.from({ length: 22 }, (_, k) => {
      const angle = (Math.PI * 2 * k) / 22 + Math.random() * .12;
      const distance = 42 + Math.random() * 58;
      return { x: Math.cos(angle) * distance, y: Math.sin(angle) * distance };
    }),
  })), [run]);

  if (!run) return null;

  return (
    <div
      key={run}
      aria-hidden="true"
      style={{ position:"fixed", inset:0, zIndex:9990, pointerEvents:"none", overflow:"hidden", animation:`hm-celebration-fade ${TOTAL_DURATION}ms linear forwards` }}
    >
      <style>{CSS}</style>
      {flakes.map((f, i) => (
        <svg key={`snow-${i}`} viewBox="0 0 24 24" width={f.size} height={f.size} fill="none" stroke="#fff" strokeWidth="2" strokeLinecap="round"
          style={{ position:"absolute", top:0, left:`${f.left}%`, filter:"drop-shadow(0 0 3px rgba(90,110,200,.8))", animation:`hm-snow-fall-slow ${f.duration}s linear ${f.delay}s forwards` , ["--dx" as string]:`${f.dx}px` }}>
          <path d="M12 2v20M3.3 7l17.4 10M3.3 17L20.7 7M12 5l-2.5-2M12 5l2.5-2M12 19l-2.5 2M12 19l2.5 2" />
        </svg>
      ))}
      {fireworks.map((burst, i) => (
        <div key={`burst-${i}`} style={{ position:"absolute", left:`${burst.left}%`, top:`${burst.top}%`, width:8, height:8, borderRadius:"50%", background:burst.color, boxShadow:`0 0 14px 5px ${burst.color}`, animation:`hm-firework-rise 1.25s ease-out ${burst.delay}s both` }}>
          {burst.sparks.map((spark, k) => (
            <i key={k} style={{ position:"absolute", left:"50%", top:"50%", width:4, height:4, borderRadius:"50%", background:burst.color, boxShadow:`0 0 8px 2px ${burst.color}`, ["--sx" as string]:`${spark.x}px`, ["--sy" as string]:`${spark.y}px`, animation:`hm-firework-spark 1.05s ease-out ${burst.delay + .25}s both` }} />
          ))}
        </div>
      ))}
    </div>
  );
}
