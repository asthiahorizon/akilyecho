import React from "react";

export default function Logo({ className = "", size = 28 }) {
  return (
    <div className={`flex items-center gap-2 ${className}`}>
      <svg width={size} height={size} viewBox="0 0 32 32" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden>
        <circle cx="16" cy="16" r="15" stroke="#111" strokeWidth="1" />
        <path d="M16 7 C 12 13, 12 19, 16 25" stroke="#2E4A3D" strokeWidth="1.4" strokeLinecap="round" />
        <path d="M16 7 C 20 13, 20 19, 16 25" stroke="#2E4A3D" strokeWidth="1.4" strokeLinecap="round" />
        <circle cx="16" cy="16" r="2" fill="#2E4A3D" />
      </svg>
      <span className="font-serif-display text-2xl tracking-tight" style={{ color: "#111" }}>Auralia</span>
    </div>
  );
}
