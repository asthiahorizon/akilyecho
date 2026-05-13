import React from "react";

// Akily Echo — part of Akily Suite
// Logo: stylised concentric soundwave forming an "echo" radiating from a central node
export default function Logo({ className = "", size = 28, showWordmark = true, variant = "default", showSuite = true }) {
  const isDark = variant === "dark";
  const ink = isDark ? "#0A0A0F" : "#FAFAFD";
  const muted = isDark ? "#525266" : "#8A8AA0";
  const indigo = "#6366F1";
  const violet = "#8B5CF6";
  const gradId = `akily-grad-${size}`;
  return (
    <div className={`flex items-center gap-2.5 ${className}`}>
      <svg width={size} height={size} viewBox="0 0 40 40" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden>
        <defs>
          <linearGradient id={gradId} x1="0" y1="0" x2="40" y2="40" gradientUnits="userSpaceOnUse">
            <stop stopColor={indigo} />
            <stop offset="1" stopColor={violet} />
          </linearGradient>
        </defs>
        {/* Outermost arc */}
        <path d="M6 20 A 14 14 0 0 1 20 6" stroke={`url(#${gradId})`} strokeWidth="1.6" strokeLinecap="round" opacity="0.35" />
        <path d="M20 34 A 14 14 0 0 1 6 20" stroke={`url(#${gradId})`} strokeWidth="1.6" strokeLinecap="round" opacity="0.35" />
        {/* Middle arc */}
        <path d="M10 20 A 10 10 0 0 1 20 10" stroke={`url(#${gradId})`} strokeWidth="1.7" strokeLinecap="round" opacity="0.7" />
        <path d="M20 30 A 10 10 0 0 1 10 20" stroke={`url(#${gradId})`} strokeWidth="1.7" strokeLinecap="round" opacity="0.7" />
        {/* Inner arc */}
        <path d="M14 20 A 6 6 0 0 1 20 14" stroke={`url(#${gradId})`} strokeWidth="1.8" strokeLinecap="round" />
        <path d="M20 26 A 6 6 0 0 1 14 20" stroke={`url(#${gradId})`} strokeWidth="1.8" strokeLinecap="round" />
        {/* Core */}
        <circle cx="20" cy="20" r="2.6" fill={`url(#${gradId})`} />
      </svg>
      {showWordmark && (
        <div className="flex flex-col leading-none">
          <span className="text-[15px] font-semibold tracking-[-0.02em]" style={{ color: ink }}>
            Akily <span style={{ background: `linear-gradient(90deg, ${indigo}, ${violet})`, WebkitBackgroundClip: "text", WebkitTextFillColor: "transparent", backgroundClip: "text" }}>Echo</span>
          </span>
          {showSuite && (
            <span className="hidden sm:inline text-[9px] uppercase tracking-[0.18em] mt-0.5" style={{ color: muted }}>
              Akily Suite
            </span>
          )}
        </div>
      )}
    </div>
  );
}

// Data-URI logo for QR code embedding (white rounded background, indigo gradient mark)
export function logoDataUri() {
  const svg = `<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 40 40'>
    <defs>
      <linearGradient id='g' x1='0' y1='0' x2='40' y2='40' gradientUnits='userSpaceOnUse'>
        <stop stop-color='#6366F1'/>
        <stop offset='1' stop-color='#8B5CF6'/>
      </linearGradient>
    </defs>
    <rect width='40' height='40' rx='10' fill='#FFFFFF'/>
    <path d='M10 20 A 10 10 0 0 1 20 10' stroke='url(#g)' stroke-width='1.8' stroke-linecap='round' fill='none' opacity='0.85'/>
    <path d='M20 30 A 10 10 0 0 1 10 20' stroke='url(#g)' stroke-width='1.8' stroke-linecap='round' fill='none' opacity='0.85'/>
    <path d='M14 20 A 6 6 0 0 1 20 14' stroke='url(#g)' stroke-width='2.2' stroke-linecap='round' fill='none'/>
    <path d='M20 26 A 6 6 0 0 1 14 20' stroke='url(#g)' stroke-width='2.2' stroke-linecap='round' fill='none'/>
    <circle cx='20' cy='20' r='3' fill='url(#g)'/>
  </svg>`;
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}
