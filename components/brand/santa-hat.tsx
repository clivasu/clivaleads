import { useId } from "react";
import { cn } from "@/lib/utils";

// Gorrinho de Natal no canto da logo. Fica no HTML o ano todo, escondido, e
// só aparece com <html data-xmas> (ver lib/xmas.ts e .cl-hat em globals.css).
export function SantaHat({ className }: { className?: string }) {
  const id = useId().replace(/:/g, "");
  return (
    <svg viewBox="0 0 120 100" fill="none" aria-hidden focusable="false" className={cn("cl-hat", className)}>
      <defs>
        <linearGradient id={`r${id}`} x1="70" y1="6" x2="78" y2="80" gradientUnits="userSpaceOnUse">
          <stop stopColor="#F0525A" /><stop offset=".55" stopColor="#D9303C" /><stop offset="1" stopColor="#B71F2E" />
        </linearGradient>
        <linearGradient id={`w${id}`} x1="0" y1="66" x2="0" y2="96" gradientUnits="userSpaceOnUse">
          <stop stopColor="#fff" /><stop offset="1" stopColor="#DCE7E8" />
        </linearGradient>
        <radialGradient id={`p${id}`} cx=".38" cy=".32" r=".8">
          <stop stopColor="#fff" /><stop offset="1" stopColor="#D5E2E4" />
        </radialGradient>
      </defs>
      <path d="M105 76C104 46 92 12 63 8C38 5 20 24 13 50C20 43 29 40 38 42C36 53 35 64 36 76Z" fill={`url(#r${id})`} />
      <path d="M38 42C44 34 53 30 63 31C53 35 45 45 42 62C41 68 41 72 41 76H36C35 64 36 53 38 42Z" fill="#8F1624" fillOpacity=".38" />
      <path d="M74 17C88 25 95 42 98 62" stroke="#fff" strokeOpacity=".22" strokeWidth="6" strokeLinecap="round" />
      <path d="M37 83C58 74 84 74 104 83" stroke={`url(#w${id})`} strokeWidth="23" strokeLinecap="round" />
      <circle cx="14" cy="55" r="13" fill={`url(#p${id})`} />
    </svg>
  );
}
