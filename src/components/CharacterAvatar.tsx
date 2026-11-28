import { useId } from 'react';
import { CharacterId, SkinId } from '../game/types';

interface CharacterAvatarProps {
  id: CharacterId;
  skinId?: SkinId;
  size?: number;
  dimmed?: boolean;
}

export function CharacterAvatar({
  id,
  skinId = 'default',
  size = 32,
  dimmed = false,
}: CharacterAvatarProps) {
  const uid = useId().replace(/[^a-zA-Z0-9_-]/g, '');
  const gradId = `${uid}-${id}-${skinId}`;
  const shineId = `${gradId}-shine`;
  const beakId = `${gradId}-beak`;

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 48 48"
      aria-hidden="true"
      className={dimmed ? 'opacity-45 grayscale transition-opacity duration-200' : 'transition-opacity duration-200'}
    >
      <defs>
        <linearGradient id={shineId} x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor="rgba(255,255,255,0.6)" />
          <stop offset="100%" stopColor="rgba(255,255,255,0)" />
        </linearGradient>

        <linearGradient id={beakId} x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor="#fef08a" />
          <stop offset="50%" stopColor={skinId === 'penguin_pirate' ? '#facc15' : '#ff9800'} />
          <stop offset="100%" stopColor="#c2410c" />
        </linearGradient>

        {id === 'player' && skinId === 'panda_bamboo' && (
          <radialGradient id={gradId} cx="34%" cy="28%" r="72%">
            <stop offset="0%" stopColor="#ffffff" />
            <stop offset="55%" stopColor="#dcfce7" />
            <stop offset="100%" stopColor="#86efac" />
          </radialGradient>
        )}
        {id === 'player' && skinId === 'panda_royal' && (
          <radialGradient id={gradId} cx="34%" cy="28%" r="72%">
            <stop offset="0%" stopColor="#fffbeb" />
            <stop offset="55%" stopColor="#fef3c7" />
            <stop offset="100%" stopColor="#f59e0b" />
          </radialGradient>
        )}
        {id === 'player' && skinId !== 'panda_bamboo' && skinId !== 'panda_royal' && (
          <radialGradient id={gradId} cx="34%" cy="28%" r="72%">
            <stop offset="0%" stopColor="#ffffff" />
            <stop offset="58%" stopColor="#f1f5f9" />
            <stop offset="100%" stopColor="#94a3b8" />
          </radialGradient>
        )}

        {id === 'bot1' && skinId === 'penguin_pirate' && (
          <radialGradient id={gradId} cx="34%" cy="28%" r="72%">
            <stop offset="0%" stopColor="#60a5fa" />
            <stop offset="55%" stopColor="#1e40af" />
            <stop offset="100%" stopColor="#0f172a" />
          </radialGradient>
        )}
        {id === 'bot1' && skinId === 'penguin_magma' && (
          <radialGradient id={gradId} cx="34%" cy="28%" r="72%">
            <stop offset="0%" stopColor="#78716c" />
            <stop offset="55%" stopColor="#292524" />
            <stop offset="100%" stopColor="#0c0a09" />
          </radialGradient>
        )}
        {id === 'bot1' && skinId !== 'penguin_pirate' && skinId !== 'penguin_magma' && (
          <radialGradient id={gradId} cx="34%" cy="28%" r="72%">
            <stop offset="0%" stopColor="#bae6fd" />
            <stop offset="55%" stopColor="#0284c7" />
            <stop offset="100%" stopColor="#075985" />
          </radialGradient>
        )}

        {id === 'bot2' && skinId === 'frog_dart' && (
          <radialGradient id={gradId} cx="34%" cy="28%" r="72%">
            <stop offset="0%" stopColor="#67e8f9" />
            <stop offset="55%" stopColor="#0284c7" />
            <stop offset="100%" stopColor="#1e3a8a" />
          </radialGradient>
        )}
        {id === 'bot2' && skinId === 'frog_sakura' && (
          <radialGradient id={gradId} cx="34%" cy="28%" r="72%">
            <stop offset="0%" stopColor="#fce7f3" />
            <stop offset="55%" stopColor="#f472b6" />
            <stop offset="100%" stopColor="#be185d" />
          </radialGradient>
        )}
        {id === 'bot2' && skinId !== 'frog_dart' && skinId !== 'frog_sakura' && (
          <radialGradient id={gradId} cx="34%" cy="28%" r="72%">
            <stop offset="0%" stopColor="#d9f99d" />
            <stop offset="55%" stopColor="#65a30d" />
            <stop offset="100%" stopColor="#15803d" />
          </radialGradient>
        )}

        {id === 'bot3' && skinId === 'cat_tuxedo' && (
          <radialGradient id={gradId} cx="34%" cy="28%" r="72%">
            <stop offset="0%" stopColor="#64748b" />
            <stop offset="55%" stopColor="#1e293b" />
            <stop offset="100%" stopColor="#090f1a" />
          </radialGradient>
        )}
        {id === 'bot3' && skinId === 'cat_calico' && (
          <radialGradient id={gradId} cx="34%" cy="28%" r="72%">
            <stop offset="0%" stopColor="#ffffff" />
            <stop offset="60%" stopColor="#fef3c7" />
            <stop offset="100%" stopColor="#d6d3d1" />
          </radialGradient>
        )}
        {id === 'bot3' && skinId !== 'cat_tuxedo' && skinId !== 'cat_calico' && (
          <radialGradient id={gradId} cx="34%" cy="28%" r="72%">
            <stop offset="0%" stopColor="#ffe0b2" />
            <stop offset="55%" stopColor="#fb923c" />
            <stop offset="100%" stopColor="#c2410c" />
          </radialGradient>
        )}
      </defs>

      {id === 'player' && (
        <g>
          {(() => {
            const patchColor =
              skinId === 'panda_bamboo'
                ? '#14532d'
                : skinId === 'panda_royal'
                  ? '#312e81'
                  : '#1e293b';
            const sashColor =
              skinId === 'panda_bamboo'
                ? '#10b981'
                : skinId === 'panda_royal'
                  ? '#dc2626'
                  : '#ef4444';
            const irisColor =
              skinId === 'panda_bamboo'
                ? '#10b981'
                : skinId === 'panda_royal'
                  ? '#d97706'
                  : '#78350f';
            return (
              <>
                {/* Ears + Soft Inner Ear Hollow */}
                <circle cx="11" cy="14" r="6.8" fill={patchColor} stroke="#142030" strokeWidth="1.6" />
                <circle cx="37" cy="14" r="6.8" fill={patchColor} stroke="#142030" strokeWidth="1.6" />
                <circle cx="11.5" cy="14.5" r="3" fill="#fda4af" opacity="0.32" />
                <circle cx="36.5" cy="14.5" r="3" fill="#fda4af" opacity="0.32" />

                {/* Sculpted Head + Cheek Fur Tufts */}
                <circle cx="24" cy="26" r="16.5" fill={`url(#${gradId})`} stroke="#142030" strokeWidth="2.2" />
                <ellipse cx="19" cy="15" rx="7" ry="3.2" transform="rotate(-18 19 15)" fill={`url(#${shineId})`} />

                {/* Eye Patches + Rosy Cheeks */}
                <ellipse cx="17" cy="24" rx="4.6" ry="5.6" transform="rotate(-12 17 24)" fill={patchColor} />
                <ellipse cx="31" cy="24" rx="4.6" ry="5.6" transform="rotate(12 31 24)" fill={patchColor} />
                <ellipse cx="12.8" cy="29.5" rx="2.8" ry="1.6" fill="#fb7185" opacity="0.45" />
                <ellipse cx="35.2" cy="29.5" rx="2.8" ry="1.6" fill="#fb7185" opacity="0.45" />

                {/* Rich Cartoon Eyes with Iris & Dual Catchlights */}
                <circle cx="17" cy="23" r="3" fill="#ffffff" />
                <circle cx="31" cy="23" r="3" fill="#ffffff" />
                <circle cx="17.2" cy="23.2" r="2.1" fill={irisColor} />
                <circle cx="31.2" cy="23.2" r="2.1" fill={irisColor} />
                <circle cx="17.3" cy="23.3" r="1.35" fill="#090d16" />
                <circle cx="31.3" cy="23.3" r="1.35" fill="#090d16" />
                <circle cx="16.3" cy="22.3" r="0.85" fill="#ffffff" />
                <circle cx="30.3" cy="22.3" r="0.85" fill="#ffffff" />
                <circle cx="18" cy="24.2" r="0.4" fill="#ffffff" />
                <circle cx="32" cy="24.2" r="0.4" fill="#ffffff" />

                {/* Sculpted Muzzle Snout + Nose + 'w' Smile */}
                <ellipse cx="24" cy="31.2" rx="5.5" ry="3.8" fill="#ffffff" opacity="0.92" />
                <ellipse cx="24" cy="29.5" rx="3" ry="2" fill={patchColor} />
                <ellipse cx="23.2" cy="28.9" rx="1" ry="0.5" fill="rgba(255,255,255,0.45)" />
                <path d="M21 32 Q22.5 34 24 32 Q25.5 34 27 32" fill="none" stroke="#0f172a" strokeWidth="1.2" strokeLinecap="round" />

                {/* Tailored Scarf */}
                <path d="M13 38 Q24 44 35 38 L33 41.5 Q24 46.5 15 41.5 Z" fill={sashColor} stroke="#142030" strokeWidth="1.2" />

                {skinId === 'panda_bamboo' && (
                  <g>
                    <path d="M4.5 14 Q24 1.5 43.5 14 Q24 18.5 4.5 14 Z" fill="#eab308" stroke="#713f12" strokeWidth="1.8" strokeLinejoin="round" />
                    <path d="M11 12 Q24 5.5 37 12" fill="none" stroke="#fef08a" strokeWidth="1.4" />
                    <path d="M16 9.5 Q24 6 32 9.5" fill="none" stroke="#fde047" strokeWidth="1" opacity="0.8" />
                  </g>
                )}
                {skinId === 'panda_royal' && (
                  <g>
                    <polygon
                      points="14.5,12 16.5,4 20.8,9 24,2.5 27.2,9 31.5,4 33.5,12"
                      fill="#facc15"
                      stroke="#78350f"
                      strokeWidth="1.6"
                      strokeLinejoin="round"
                    />
                    <circle cx="24" cy="9" r="1.7" fill="#ef4444" />
                    <circle cx="18.2" cy="9.6" r="1.1" fill="#10b981" />
                    <circle cx="29.8" cy="9.6" r="1.1" fill="#10b981" />
                  </g>
                )}
              </>
            );
          })()}
        </g>
      )}

      {id === 'bot1' && (
        <g>
          <circle cx="24" cy="25" r="17" fill={`url(#${gradId})`} stroke="#142030" strokeWidth="2.3" />
          <ellipse cx="19" cy="14" rx="7" ry="3.2" transform="rotate(-18 19 14)" fill={`url(#${shineId})`} />

          {/* Heart-shaped Penguin Face/Belly Hood */}
          <ellipse
            cx="24"
            cy="28.5"
            rx="12.2"
            ry="11.2"
            fill={skinId === 'penguin_magma' ? '#ffedd5' : '#f8fafc'}
          />
          <circle cx="18.5" cy="23" r="6.2" fill={skinId === 'penguin_magma' ? '#ffedd5' : '#f8fafc'} />
          <circle cx="29.5" cy="23" r="6.2" fill={skinId === 'penguin_magma' ? '#ffedd5' : '#f8fafc'} />

          {/* Rosy Cheeks */}
          <ellipse cx="14.5" cy="27.5" rx="2.4" ry="1.4" fill="#fb7185" opacity="0.4" />
          <ellipse cx="33.5" cy="27.5" rx="2.4" ry="1.4" fill="#fb7185" opacity="0.4" />

          {skinId === 'penguin_pirate' ? (
            <>
              <path d="M9 17 Q24 10 39 17 L37 12 Q24 7 11 12 Z" fill="#dc2626" stroke="#142030" strokeWidth="1.6" />
              <circle cx="38" cy="16" r="2.2" fill="#dc2626" stroke="#142030" strokeWidth="1.2" />
              <line x1="12" y1="18" x2="36" y2="21" stroke="#0f172a" strokeWidth="1.8" />
              <circle cx="18" cy="22.5" r="3.7" fill="#0f172a" stroke="#facc15" strokeWidth="1.1" />
              <circle cx="30" cy="22.5" r="3.4" fill="#ffffff" stroke="#0f172a" strokeWidth="1" />
              <circle cx="30.2" cy="22.7" r="2.3" fill="#0284c7" />
              <circle cx="30.3" cy="22.8" r="1.45" fill="#090d16" />
              <circle cx="29.4" cy="21.8" r="0.85" fill="#ffffff" />
            </>
          ) : skinId === 'penguin_magma' ? (
            <>
              <path d="M23.5 9 L28 2.5 L30 9 L34.5 5.5 L31 11 Z" fill="#f97316" stroke="#7c2d12" strokeWidth="1.3" />
              <rect x="12" y="18" width="24" height="8.2" rx="4.1" fill="#fb923c" stroke="#142030" strokeWidth="1.8" />
              <line x1="15" y1="20.5" x2="23" y2="20.5" stroke="#fef08a" strokeWidth="1.8" strokeLinecap="round" />
            </>
          ) : (
            <>
              <path d="M23 8 Q25 4 28 6 Q26 8.5 27.5 9.5" fill="#0284c7" stroke="#142030" strokeWidth="1.2" />
              <path d="M9 14 Q24 11 39 14" fill="none" stroke="#142030" strokeWidth="2.2" />
              <rect x="12" y="10" width="10" height="6" rx="2.5" fill="#22d3ee" stroke="#142030" strokeWidth="1.5" />
              <rect x="26" y="10" width="10" height="6" rx="2.5" fill="#22d3ee" stroke="#142030" strokeWidth="1.5" />
              <line x1="14" y1="11.8" x2="17" y2="11.8" stroke="#ffffff" strokeWidth="1.2" strokeLinecap="round" opacity="0.8" />
              <line x1="28" y1="11.8" x2="31" y2="11.8" stroke="#ffffff" strokeWidth="1.2" strokeLinecap="round" opacity="0.8" />
              <circle cx="18" cy="22" r="3.4" fill="#ffffff" stroke="#0f172a" strokeWidth="1" />
              <circle cx="30" cy="22" r="3.4" fill="#ffffff" stroke="#0f172a" strokeWidth="1" />
              <circle cx="18.2" cy="22.2" r="2.2" fill="#0284c7" />
              <circle cx="30.2" cy="22.2" r="2.2" fill="#0284c7" />
              <circle cx="18.3" cy="22.3" r="1.4" fill="#090d16" />
              <circle cx="30.3" cy="22.3" r="1.4" fill="#090d16" />
              <circle cx="17.4" cy="21.4" r="0.85" fill="#ffffff" />
              <circle cx="29.4" cy="21.4" r="0.85" fill="#ffffff" />
            </>
          )}

          {/* Sculpted 3D Beak + Smile Ridge */}
          <ellipse cx="24" cy="29" rx="4.5" ry="3" fill={`url(#${beakId})`} stroke="#142030" strokeWidth="1.3" />
          <path d="M20.6 29 Q24 30.8 27.4 29" fill="none" stroke="#78350f" strokeWidth="1.1" strokeLinecap="round" />
        </g>
      )}

      {id === 'bot2' && (
        <g>
          {(() => {
            const domeFill =
              skinId === 'frog_dart'
                ? '#0284c7'
                : skinId === 'frog_sakura'
                  ? '#f472b6'
                  : '#65a30d';
            const bellyFill =
              skinId === 'frog_dart'
                ? '#bae6fd'
                : skinId === 'frog_sakura'
                  ? '#fdf2f8'
                  : '#dcedc8';
            const irisColor =
              skinId === 'frog_dart'
                ? '#f59e0b'
                : skinId === 'frog_sakura'
                  ? '#db2777'
                  : '#d97706';
            return (
              <>
                {skinId === 'frog_sakura' ? (
                  <g transform="translate(24, 9)">
                    {[0, 72, 144, 216, 288].map((deg) => (
                      <ellipse
                        key={deg}
                        cx="0"
                        cy="-4"
                        rx="2.3"
                        ry="3.6"
                        fill="#fbcfe8"
                        stroke="#be185d"
                        strokeWidth="1"
                        transform={`rotate(${deg})`}
                      />
                    ))}
                    <circle cx="0" cy="0" r="2.2" fill="#facc15" />
                  </g>
                ) : skinId === 'frog_dart' ? (
                  <polygon points="24,4 27,10 21,10" fill="#facc15" stroke="#1e3a8a" strokeWidth="1.3" />
                ) : (
                  <g>
                    <path d="M24 10 Q28 2 34.5 6 Q29 11 24 10 Z" fill="#4ade80" stroke="#14532d" strokeWidth="1.6" />
                    <circle cx="29.5" cy="7" r="1" fill="#e0f2fe" />
                  </g>
                )}

                <circle cx="15" cy="14" r="6.5" fill={domeFill} stroke="#142030" strokeWidth="2.1" />
                <circle cx="33" cy="14" r="6.5" fill={domeFill} stroke="#142030" strokeWidth="2.1" />
                <ellipse cx="24" cy="27.5" rx="16.8" ry="15.2" fill={`url(#${gradId})`} stroke="#142030" strokeWidth="2.3" />
                <ellipse cx="19" cy="17" rx="7" ry="3" transform="rotate(-14 19 17)" fill={`url(#${shineId})`} />
                <ellipse cx="24" cy="32.5" rx="11.2" ry="7.6" fill={bellyFill} />

                {skinId === 'frog_dart' ? (
                  <>
                    <circle cx="14" cy="25" r="2.2" fill="#facc15" />
                    <circle cx="34" cy="25" r="2.2" fill="#facc15" />
                    <circle cx="24" cy="20" r="1.9" fill="#facc15" />
                  </>
                ) : (
                  <>
                    <ellipse cx="13.5" cy="27" rx="2.8" ry="1.6" fill="#fb7185" opacity="0.45" />
                    <ellipse cx="34.5" cy="27" rx="2.8" ry="1.6" fill="#fb7185" opacity="0.45" />
                  </>
                )}

                {/* Nostrils */}
                <circle cx="21.5" cy="23.5" r="0.9" fill="#14532d" opacity="0.65" />
                <circle cx="26.5" cy="23.5" r="0.9" fill="#14532d" opacity="0.65" />

                <circle cx="15" cy="14" r="3.8" fill="#ffffff" stroke="#142030" strokeWidth="1" />
                <circle cx="33" cy="14" r="3.8" fill="#ffffff" stroke="#142030" strokeWidth="1" />
                <circle cx="15.3" cy="14.3" r="2.5" fill={irisColor} />
                <circle cx="32.7" cy="14.3" r="2.5" fill={irisColor} />
                <circle cx="15.4" cy="14.4" r="1.5" fill="#090d16" />
                <circle cx="32.6" cy="14.4" r="1.5" fill="#090d16" />
                <circle cx="14.5" cy="13.4" r="0.9" fill="#ffffff" />
                <circle cx="31.7" cy="13.4" r="0.9" fill="#ffffff" />

                <path
                  d="M16.5 28 Q24 34.5 31.5 28"
                  fill="none"
                  stroke={skinId === 'frog_sakura' ? '#9d174d' : skinId === 'frog_dart' ? '#0c4a6e' : '#14532d'}
                  strokeWidth="2.3"
                  strokeLinecap="round"
                />
              </>
            );
          })()}
        </g>
      )}

      {id === 'bot3' && (
        <g>
          {(() => {
            const leftEar =
              skinId === 'cat_tuxedo'
                ? '#1e293b'
                : skinId === 'cat_calico'
                  ? '#f97316'
                  : '#ea580c';
            const rightEar =
              skinId === 'cat_tuxedo'
                ? '#1e293b'
                : skinId === 'cat_calico'
                  ? '#44403c'
                  : '#ea580c';
            const irisColor =
              skinId === 'cat_tuxedo'
                ? '#10b981'
                : skinId === 'cat_calico'
                  ? '#0ea5e9'
                  : '#65a30d';
            return (
              <>
                <polygon points="10,20 12,7 22,14" fill={leftEar} stroke="#142030" strokeWidth="2.2" strokeLinejoin="round" />
                <polygon points="38,20 36,7 26,14" fill={rightEar} stroke="#142030" strokeWidth="2.2" strokeLinejoin="round" />
                <polygon points="12.5,18 13.5,10 19.5,14.5" fill="#fda4af" />
                <polygon points="35.5,18 34.5,10 28.5,14.5" fill="#fda4af" />

                <circle cx="24" cy="26" r="16.5" fill={`url(#${gradId})`} stroke="#142030" strokeWidth="2.3" />
                <ellipse cx="19" cy="15" rx="7" ry="3" transform="rotate(-16 19 15)" fill={`url(#${shineId})`} />

                {skinId === 'cat_tuxedo' && (
                  <>
                    <ellipse cx="24" cy="31.5" rx="11" ry="8.5" fill="#f8fafc" />
                    <polygon points="18,38 24,41 18,44" fill="#ef4444" stroke="#142030" strokeWidth="1.2" />
                    <polygon points="30,38 24,41 30,44" fill="#ef4444" stroke="#142030" strokeWidth="1.2" />
                    <circle cx="24" cy="41" r="2.2" fill="#dc2626" stroke="#142030" strokeWidth="1.2" />
                  </>
                )}

                {skinId === 'cat_calico' && (
                  <>
                    <ellipse cx="15" cy="22" rx="5.5" ry="4.8" fill="#fb923c" opacity="0.85" />
                    <ellipse cx="33" cy="23" rx="5" ry="4.5" fill="#57534e" opacity="0.85" />
                    <path d="M14 38 Q24 43 34 38" fill="none" stroke="#14b8a6" strokeWidth="3.2" strokeLinecap="round" />
                    <circle cx="24" cy="41" r="3" fill="#facc15" stroke="#142030" strokeWidth="1.2" />
                    <circle cx="24" cy="41.8" r="0.8" fill="#78350f" />
                  </>
                )}

                {skinId !== 'cat_tuxedo' && skinId !== 'cat_calico' && (
                  <>
                    <line x1="20.5" y1="12" x2="20.5" y2="16.5" stroke="#9a3412" strokeWidth="1.8" strokeLinecap="round" />
                    <line x1="24" y1="11.5" x2="24" y2="16.5" stroke="#9a3412" strokeWidth="1.8" strokeLinecap="round" />
                    <line x1="27.5" y1="12" x2="27.5" y2="16.5" stroke="#9a3412" strokeWidth="1.8" strokeLinecap="round" />
                  </>
                )}

                <circle cx="18" cy="24" r="3.4" fill="#ffffff" stroke="#0f172a" strokeWidth="1" />
                <circle cx="30" cy="24" r="3.4" fill="#ffffff" stroke="#0f172a" strokeWidth="1" />
                <circle cx="18.2" cy="24.1" r="2.2" fill={irisColor} />
                <circle cx="30.2" cy="24.1" r="2.2" fill={irisColor} />
                <ellipse cx="18.3" cy="24.2" rx="0.95" ry="1.8" fill="#090d16" />
                <ellipse cx="30.3" cy="24.2" rx="0.95" ry="1.8" fill="#090d16" />
                <circle cx="17.4" cy="23.3" r="0.85" fill="#ffffff" />
                <circle cx="29.4" cy="23.3" r="0.85" fill="#ffffff" />

                {/* Muzzle Pads + Glossy Nose + ':3' Smile */}
                <circle cx="21.5" cy="31" r="2.6" fill="#fff7ed" opacity="0.85" />
                <circle cx="26.5" cy="31" r="2.6" fill="#fff7ed" opacity="0.85" />
                <ellipse cx="24" cy="28.8" rx="2.4" ry="1.8" fill="#f43f5e" />
                <circle cx="23.3" cy="28.3" r="0.6" fill="#ffffff" opacity="0.7" />
                <path d="M21 31.5 Q22.5 33.4 24 31.5 Q25.5 33.4 27 31.5" fill="none" stroke={skinId === 'cat_tuxedo' ? '#334155' : '#7c2d12'} strokeWidth="1.2" strokeLinecap="round" />

                <line x1="16" y1="28" x2="7" y2="26.5" stroke={skinId === 'cat_tuxedo' ? '#cbd5e1' : '#142030'} strokeWidth="1.3" strokeLinecap="round" />
                <line x1="16" y1="30.5" x2="7" y2="31" stroke={skinId === 'cat_tuxedo' ? '#cbd5e1' : '#142030'} strokeWidth="1.3" strokeLinecap="round" />
                <line x1="32" y1="28" x2="41" y2="26.5" stroke={skinId === 'cat_tuxedo' ? '#cbd5e1' : '#142030'} strokeWidth="1.3" strokeLinecap="round" />
                <line x1="32" y1="30.5" x2="41" y2="31" stroke={skinId === 'cat_tuxedo' ? '#cbd5e1' : '#142030'} strokeWidth="1.3" strokeLinecap="round" />
              </>
            );
          })()}
        </g>
      )}
    </svg>
  );
}
