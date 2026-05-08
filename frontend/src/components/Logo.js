import React from "react";

// Auralia logo — Refined: dual concentric arcs evoking soundwaves emanating from a GPS pin
export default function Logo({ className = "", size = 26, showWordmark = true, variant = "default" }) {
  const stroke = "#F4F4F5";
  const accent = "#B91C1C";
  const accentSoft = "rgba(185, 28, 28, 0.45)";
  const accentSofter = "rgba(185, 28, 28, 0.18)";
  return (
    <div className={`flex items-center gap-2.5 ${className}`}>
      <svg width={size} height={size} viewBox="0 0 40 40" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden>
        {/* Outer waves */}
        <path d="M8 20 Q 8 8, 20 8 T 32 20" stroke={accentSofter} strokeWidth="1.2" strokeLinecap="round" />
        <path d="M11 22 Q 11 11, 20 11 T 29 22" stroke={accentSoft} strokeWidth="1.4" strokeLinecap="round" />
        {/* Pin body */}
        <path d="M20 13 C 14.5 13, 14.5 21, 20 27 C 25.5 21, 25.5 13, 20 13 Z" fill={accent} stroke={accent} strokeWidth="0.5" strokeLinejoin="round" />
        {/* Inner dot */}
        <circle cx="20" cy="18.5" r="2.4" fill={stroke} />
        {/* Subtle bottom shadow */}
        <ellipse cx="20" cy="29.5" rx="3.5" ry="0.8" fill={accent} opacity="0.18" />
      </svg>
      {showWordmark && (
        <span className="text-[15px] font-semibold tracking-[-0.02em]" style={{ color: variant === "dark" ? "#0A0A0B" : "#F4F4F5" }}>
          Auralia
        </span>
      )}
    </div>
  );
}

// SVG-as-data-uri for embedding in QR codes (white background, dark logo)
export function logoDataUri() {
  const svg = `<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 40 40'>
    <rect width='40' height='40' rx='8' fill='#FFFFFF'/>
    <path d='M11 22 Q 11 11, 20 11 T 29 22' stroke='rgba(185,28,28,0.5)' stroke-width='1.6' fill='none' stroke-linecap='round'/>
    <path d='M20 13 C 14.5 13, 14.5 21, 20 27 C 25.5 21, 25.5 13, 20 13 Z' fill='#B91C1C'/>
    <circle cx='20' cy='18.5' r='2.6' fill='#FFFFFF'/>
  </svg>`;
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}
