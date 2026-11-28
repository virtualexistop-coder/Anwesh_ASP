import { PowerType } from '../game/types';

interface PowerIconProps {
  type: PowerType;
  size?: number;
}

export function PowerIcon({ type, size = 24 }: PowerIconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden="true">
      {type === 'rocket' && (
        <g>
          <path
            d="M17 4 C22 7 25 13 24 19 L19 24 L13 18 L18 13 C18 9 17 4 17 4 Z"
            fill="#ff6b35"
            stroke="#1e293b"
            strokeWidth="1.8"
            strokeLinejoin="round"
          />
          <circle cx="19" cy="13" r="2.6" fill="#e0f2fe" stroke="#1e293b" strokeWidth="1.2" />
          <path d="M13 18 L8 18 L11 13 Z" fill="#facc15" stroke="#1e293b" strokeWidth="1.4" strokeLinejoin="round" />
          <path d="M19 24 L19 29 L14 26 Z" fill="#facc15" stroke="#1e293b" strokeWidth="1.4" strokeLinejoin="round" />
          <path d="M11 21 L6 26 L10 26 L9 29 L14 24 Z" fill="#fde047" />
        </g>
      )}
      {type === 'shield' && (
        <g>
          <defs>
            <radialGradient id="bubbleGrad" cx="35%" cy="30%" r="68%">
              <stop offset="0%" stopColor="#e0f2fe" />
              <stop offset="55%" stopColor="#38bdf8" />
              <stop offset="100%" stopColor="#0284c7" />
            </radialGradient>
          </defs>
          <circle cx="16" cy="16" r="11.5" fill="url(#bubbleGrad)" stroke="#0f172a" strokeWidth="1.8" />
          <ellipse cx="12" cy="11" rx="3.8" ry="2.1" transform="rotate(-32 12 11)" fill="#ffffff" opacity="0.85" />
          <path
            d="M16 9 L21 12 V16.5 C21 19.6 18.8 22 16 23 C13.2 22 11 19.6 11 16.5 V12 Z"
            fill="#ffffff"
            opacity="0.9"
          />
        </g>
      )}
      {type === 'shockwave' && (
        <g>
          <circle cx="16" cy="16" r="12" fill="none" stroke="#facc15" strokeWidth="2.5" strokeDasharray="4 2.5" />
          <polygon
            points="16,4 19,12 27,13 21,18 23,26 16,22 9,26 11,18 5,13 13,12"
            fill="#fde047"
            stroke="#1e293b"
            strokeWidth="1.6"
            strokeLinejoin="round"
          />
        </g>
      )}
      {type === 'giant' && (
        <g>
          <rect
            x="6"
            y="8"
            width="20"
            height="17"
            rx="6"
            fill="#c084fc"
            stroke="#1e293b"
            strokeWidth="1.8"
          />
          <path d="M16 5 L21 11 H18 V19 H14 V11 H11 Z" fill="#ffffff" stroke="#1e293b" strokeWidth="1.4" strokeLinejoin="round" />
        </g>
      )}
    </svg>
  );
}
