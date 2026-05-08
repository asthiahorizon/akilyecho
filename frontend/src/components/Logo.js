import React from "react";

export default function Logo({ className = "", size = 22 }) {
  return (
    <div className={`flex items-center gap-2 ${className}`}>
      <svg width={size} height={size} viewBox="0 0 32 32" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden>
        <rect x="1" y="1" width="30" height="30" rx="8" stroke="#34343A" strokeWidth="1" />
        <circle cx="16" cy="16" r="3" fill="#B91C1C" />
        <circle cx="16" cy="16" r="7" stroke="#B91C1C" strokeWidth="1.2" opacity="0.55" />
        <circle cx="16" cy="16" r="11" stroke="#B91C1C" strokeWidth="1" opacity="0.25" />
      </svg>
      <span className="text-[15px] font-medium tracking-tight" style={{ color: "#F4F4F5" }}>Auralia</span>
    </div>
  );
}
