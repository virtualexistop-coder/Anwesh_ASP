import { Crown } from 'lucide-react';
import { getSkinDef } from '../game/skins';
import type { CharacterId, SkinId } from '../game/types';
import { CharacterAvatar } from './CharacterAvatar';

interface VictoryEmoteStageProps {
  characterId: CharacterId;
  skinId: SkinId;
  size?: number;
  showCrown?: boolean;
  compact?: boolean;
}

export function getEmoteAnimationClass(characterId: CharacterId, skinId: SkinId): string {
  if (characterId === 'player') {
    if (skinId === 'panda_bamboo') return 'emote-panda-zen';
    if (skinId === 'panda_royal') return 'emote-panda-royal';
    return 'emote-panda-chew';
  }
  if (characterId === 'bot1') {
    if (skinId === 'penguin_pirate') return 'emote-penguin-pirate';
    if (skinId === 'penguin_magma') return 'emote-penguin-magma';
    return 'emote-penguin-slide';
  }
  if (characterId === 'bot2') {
    if (skinId === 'frog_dart') return 'emote-frog-dart';
    if (skinId === 'frog_sakura') return 'emote-frog-sakura';
    return 'emote-frog-leap';
  }
  if (skinId === 'cat_tuxedo') return 'emote-cat-tux';
  if (skinId === 'cat_calico') return 'emote-cat-calico';
  return 'emote-cat-knead';
}

function EmotePropOverlay({
  characterId,
  skinId,
  compact,
}: {
  characterId: CharacterId;
  skinId: SkinId;
  compact?: boolean;
}) {
  const propScale = compact ? 'scale-75' : 'scale-100';

  // PANDA (player): Bamboo Munch / Jade Zen Spin / Imperial Coin Wave
  if (characterId === 'player') {
    if (skinId === 'panda_bamboo') {
      return (
        <div className={`pointer-events-none absolute inset-0 ${propScale}`} aria-hidden="true">
          {/* Rotating Jade Tai-Chi Wind Ring */}
          <svg viewBox="0 0 100 100" className="emote-prop-orbit absolute inset-0 h-full w-full">
            <circle
              cx="50"
              cy="50"
              r="42"
              fill="none"
              stroke="#34d399"
              strokeWidth="2.5"
              strokeDasharray="18 12 8 12"
              strokeLinecap="round"
            />
            <ellipse cx="50" cy="8" rx="6" ry="3" fill="#4ade80" stroke="#065f46" strokeWidth="1.2" />
            <ellipse cx="92" cy="50" rx="3" ry="6" fill="#6ee7b7" stroke="#065f46" strokeWidth="1.2" />
            <ellipse cx="50" cy="92" rx="6" ry="3" fill="#4ade80" stroke="#065f46" strokeWidth="1.2" />
          </svg>
        </div>
      );
    }
    if (skinId === 'panda_royal') {
      return (
        <div className={`pointer-events-none absolute inset-0 ${propScale}`} aria-hidden="true">
          {/* Waving Golden Scepter */}
          <svg
            viewBox="0 0 32 48"
            className="emote-prop-swing absolute -right-1 bottom-1 h-9 w-6"
          >
            <line x1="10" y1="44" x2="20" y2="14" stroke="#facc15" strokeWidth="3.5" strokeLinecap="round" />
            <circle cx="21" cy="11" r="6" fill="#facc15" stroke="#78350f" strokeWidth="1.6" />
            <circle cx="21" cy="11" r="2.6" fill="#ef4444" />
          </svg>
          {/* Floating Gold Coins */}
          <svg viewBox="0 0 24 24" className="emote-prop-float absolute -left-1 top-1 h-4 w-4">
            <circle cx="12" cy="12" r="8" fill="#fde047" stroke="#b45309" strokeWidth="2" />
            <circle cx="12" cy="12" r="3" fill="#f59e0b" />
          </svg>
          <svg
            viewBox="0 0 24 24"
            className="emote-prop-float absolute right-0 top-0 h-3.5 w-3.5"
            style={{ animationDelay: '0.45s' }}
          >
            <circle cx="12" cy="12" r="8" fill="#fde047" stroke="#b45309" strokeWidth="2" />
          </svg>
        </div>
      );
    }
    // Classic Panda: Bamboo Shoot + Happy Leaves
    return (
      <div className={`pointer-events-none absolute inset-0 ${propScale}`} aria-hidden="true">
        <svg viewBox="0 0 32 48" className="emote-prop-swing absolute -right-1.5 bottom-1 h-9 w-6">
          <rect x="13" y="10" width="6" height="32" rx="2.5" fill="#4ade80" stroke="#14532d" strokeWidth="1.8" />
          <line x1="13" y1="21" x2="19" y2="21" stroke="#14532d" strokeWidth="1.6" />
          <line x1="13" y1="31" x2="19" y2="31" stroke="#14532d" strokeWidth="1.6" />
          <ellipse cx="22" cy="12" rx="5" ry="2.6" transform="rotate(-25 22 12)" fill="#86efac" stroke="#14532d" strokeWidth="1.4" />
        </svg>
        <svg viewBox="0 0 24 24" className="emote-prop-float absolute -left-1 top-2 h-4 w-4">
          <path d="M12 20c-4-3.2-7-6.1-7-9.6A4 4 0 0 1 12 7.5a4 4 0 0 1 7 2.9c0 3.5-3 6.4-7 9.6z" fill="#fb7185" />
        </svg>
      </div>
    );
  }

  // PENGUIN (bot1): Glacier Belly Slide / Cutlass Swashbuckler / Magma Jet Boost
  if (characterId === 'bot1') {
    if (skinId === 'penguin_pirate') {
      return (
        <div className={`pointer-events-none absolute inset-0 ${propScale}`} aria-hidden="true">
          {/* Pirate Cutlass */}
          <svg viewBox="0 0 36 44" className="emote-prop-swing absolute -right-2 bottom-2 h-9 w-7">
            <path d="M10 30 Q26 18 28 5 Q21 15 8 27 Z" fill="#e2e8f0" stroke="#0f172a" strokeWidth="1.8" />
            <circle cx="9" cy="31" r="3.5" fill="#facc15" stroke="#78350f" strokeWidth="1.4" />
            <line x1="6" y1="35" x2="11" y2="29" stroke="#78350f" strokeWidth="2.8" strokeLinecap="round" />
          </svg>
          <svg viewBox="0 0 24 24" className="emote-prop-float absolute -left-1 top-1 h-4 w-4">
            <polygon points="12,2 14.8,8.5 22,9.3 16.5,14 18.2,21 12,17.3 5.8,21 7.5,14 2,9.3 9.2,8.5" fill="#fde047" />
          </svg>
        </div>
      );
    }
    if (skinId === 'penguin_magma') {
      return (
        <div className={`pointer-events-none absolute inset-0 ${propScale}`} aria-hidden="true">
          {/* Twin Thermal Jet Flames */}
          <svg viewBox="0 0 80 28" className="emote-prop-float absolute -bottom-2 left-1/2 h-5 w-14 -translate-x-1/2">
            <path d="M16 4 Q10 18 18 26 Q26 18 20 4 Z" fill="#f97316" stroke="#fde047" strokeWidth="1.5" />
            <path d="M60 4 Q54 18 62 26 Q70 18 64 4 Z" fill="#f97316" stroke="#fde047" strokeWidth="1.5" />
          </svg>
          <svg viewBox="0 0 24 24" className="emote-prop-float absolute right-0 top-0 h-3.5 w-3.5" style={{ animationDelay: '0.35s' }}>
            <circle cx="12" cy="12" r="5" fill="#fb923c" />
          </svg>
        </div>
      );
    }
    // Frost Penguin: Snowflakes & Slide Whoosh
    return (
      <div className={`pointer-events-none absolute inset-0 ${propScale}`} aria-hidden="true">
        <svg viewBox="0 0 24 24" className="emote-prop-float absolute -left-1.5 top-1.5 h-4 w-4">
          <path d="M12 2v20M2 12h20M5 5l14 14M19 5L5 19" stroke="#e0f2fe" strokeWidth="2.2" strokeLinecap="round" />
        </svg>
        <svg
          viewBox="0 0 24 24"
          className="emote-prop-float absolute -right-1 top-3 h-3.5 w-3.5"
          style={{ animationDelay: '0.5s' }}
        >
          <path d="M12 2v20M2 12h20M5 5l14 14M19 5L5 19" stroke="#bae6fd" strokeWidth="2.2" strokeLinecap="round" />
        </svg>
      </div>
    );
  }

  // FROG (bot2): Lily Tongue Snap / Volt Zig-Zag Flip / Sakura Lotus Float
  if (characterId === 'bot2') {
    if (skinId === 'frog_dart') {
      return (
        <div className={`pointer-events-none absolute inset-0 ${propScale}`} aria-hidden="true">
          {/* Crackling Electric Bolts */}
          <svg viewBox="0 0 24 24" className="emote-prop-float absolute -left-1.5 top-1 h-4 w-4">
            <polygon points="13,2 4,14 11,14 9,22 20,10 13,10" fill="#facc15" stroke="#0c4a6e" strokeWidth="1.2" />
          </svg>
          <svg
            viewBox="0 0 24 24"
            className="emote-prop-float absolute -right-1.5 bottom-1 h-4 w-4"
            style={{ animationDelay: '0.3s' }}
          >
            <polygon points="13,2 4,14 11,14 9,22 20,10 13,10" fill="#38bdf8" stroke="#0c4a6e" strokeWidth="1.2" />
          </svg>
        </div>
      );
    }
    if (skinId === 'frog_sakura') {
      return (
        <div className={`pointer-events-none absolute inset-0 ${propScale}`} aria-hidden="true">
          {/* Orbiting Cherry Blossoms */}
          <svg viewBox="0 0 100 100" className="emote-prop-orbit absolute inset-0 h-full w-full">
            <ellipse cx="50" cy="9" rx="5.5" ry="3.2" fill="#fbcfe8" stroke="#be185d" strokeWidth="1" />
            <ellipse cx="91" cy="50" rx="3.2" ry="5.5" fill="#f9a8d4" stroke="#be185d" strokeWidth="1" />
            <ellipse cx="50" cy="91" rx="5.5" ry="3.2" fill="#fbcfe8" stroke="#be185d" strokeWidth="1" />
            <ellipse cx="9" cy="50" rx="3.2" ry="5.5" fill="#f9a8d4" stroke="#be185d" strokeWidth="1" />
          </svg>
        </div>
      );
    }
    // Lily Frog: Snapping Pink Tongue + Music Note Croak
    return (
      <div className={`pointer-events-none absolute inset-0 ${propScale}`} aria-hidden="true">
        <svg viewBox="0 0 20 34" className="emote-prop-tongue absolute left-1/2 top-0 h-6 w-4 -translate-x-1/2">
          <path d="M10 32 L10 9" stroke="#fb7185" strokeWidth="4.2" strokeLinecap="round" />
          <circle cx="10" cy="7" r="4" fill="#f43f5e" stroke="#9f1239" strokeWidth="1.2" />
        </svg>
        <svg viewBox="0 0 24 24" className="emote-prop-float absolute -right-1 top-1 h-4 w-4">
          <path d="M9 18V5l10-2v13" fill="none" stroke="#a3e635" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
          <circle cx="7" cy="18" r="2.5" fill="#a3e635" />
          <circle cx="17" cy="16" r="2.5" fill="#a3e635" />
        </svg>
      </div>
    );
  }

  // CAT (bot3): Yarn Pounce Knead / Dapper Moonwalk / Golden Bell Twirl
  if (skinId === 'cat_tuxedo') {
    return (
      <div className={`pointer-events-none absolute inset-0 ${propScale}`} aria-hidden="true">
        {/* Tipped Tiny Top Hat & Starlight */}
        <svg viewBox="0 0 32 28" className="emote-prop-swing absolute -right-1 -top-1 h-6 w-6">
          <rect x="8" y="4" width="16" height="14" rx="2" fill="#0f172a" stroke="#64748b" strokeWidth="1.5" />
          <rect x="8" y="13" width="16" height="3" fill="#ef4444" />
          <rect x="4" y="17" width="24" height="3.5" rx="1.7" fill="#1e293b" stroke="#64748b" strokeWidth="1.2" />
        </svg>
        <svg viewBox="0 0 24 24" className="emote-prop-float absolute -left-1.5 bottom-1 h-3.5 w-3.5">
          <polygon points="12,2 14,9 21,12 14,15 12,22 10,15 3,12 10,9" fill="#e2e8f0" />
        </svg>
      </div>
    );
  }
  if (skinId === 'cat_calico') {
    return (
      <div className={`pointer-events-none absolute inset-0 ${propScale}`} aria-hidden="true">
        {/* Chime Bell Waves & Musical Sparkle */}
        <svg viewBox="0 0 24 24" className="emote-prop-float absolute -left-1.5 top-1 h-4 w-4">
          <path d="M9 18V5l10-2v13" fill="none" stroke="#facc15" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
          <circle cx="7" cy="18" r="2.5" fill="#facc15" />
          <circle cx="17" cy="16" r="2.5" fill="#facc15" />
        </svg>
        <svg
          viewBox="0 0 24 24"
          className="emote-prop-float absolute -right-1 top-1.5 h-4 w-4"
          style={{ animationDelay: '0.4s' }}
        >
          <path d="M6 12 Q12 6 18 12" fill="none" stroke="#5eead4" strokeWidth="2.4" strokeLinecap="round" />
          <path d="M8 16 Q12 11 16 16" fill="none" stroke="#fb923c" strokeWidth="2.2" strokeLinecap="round" />
        </svg>
      </div>
    );
  }
  // Tabby Cat: Bouncing Red Yarn Ball
  return (
    <div className={`pointer-events-none absolute inset-0 ${propScale}`} aria-hidden="true">
      <svg viewBox="0 0 28 28" className="emote-prop-yarn absolute -right-1.5 bottom-0 h-6 w-6">
        <circle cx="14" cy="14" r="9.5" fill="#ef4444" stroke="#7f1d1d" strokeWidth="1.8" />
        <path d="M7 11 Q14 7 21 12 M6 16 Q14 13 22 17 M11 6 Q14 14 10 22" fill="none" stroke="#fecaca" strokeWidth="1.5" strokeLinecap="round" />
      </svg>
      <svg viewBox="0 0 24 24" className="emote-prop-float absolute -left-1 top-1.5 h-3.5 w-3.5">
        <polygon points="12,2 14,9 21,12 14,15 12,22 10,15 3,12 10,9" fill="#fde047" />
      </svg>
    </div>
  );
}

export function VictoryEmoteStage({
  characterId,
  skinId,
  size = 64,
  showCrown = false,
  compact = false,
}: VictoryEmoteStageProps) {
  const skinDef = getSkinDef(characterId, skinId);
  const animClass = getEmoteAnimationClass(characterId, skinId);

  if (compact) {
    return (
      <div className="relative flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl border border-amber-300/35 bg-[#03162b]/90 p-1.5 shadow-inner">
        <div className={animClass}>
          <CharacterAvatar id={characterId} skinId={skinId} size={size} />
        </div>
        <EmotePropOverlay characterId={characterId} skinId={skinId} compact />
      </div>
    );
  }

  return (
    <div className="flex items-center gap-4 rounded-2xl border border-[#ffcc00]/45 bg-gradient-to-br from-[#0a3663] via-[#062647] to-[#041a33] p-4 shadow-[0_0_28px_rgba(255,204,0,0.16)]">
      <div className="relative flex h-22 w-22 shrink-0 items-center justify-center rounded-2xl border-2 border-[#ffcc00] bg-[#041b33]/90 shadow-[0_0_24px_rgba(255,204,0,0.28)]">
        {showCrown && (
          <div
            className="absolute -top-4 left-1/2 z-10 -translate-x-1/2 rounded-full border border-amber-200/80 bg-[#072b4f] p-1 shadow-md"
            aria-hidden="true"
          >
            <Crown className="h-5 w-5 fill-[#ffcc00] text-[#ffcc00]" />
          </div>
        )}
        <div className={animClass}>
          <CharacterAvatar id={characterId} skinId={skinId} size={size} />
        </div>
        <EmotePropOverlay characterId={characterId} skinId={skinId} />
      </div>

      <div className="min-w-0 flex-1">
        <div className="text-[11px] font-extrabold uppercase tracking-wider text-amber-300">
          Victory Emote · {skinDef.name}
        </div>
        <div className="font-display mt-0.5 text-lg font-extrabold tracking-tight text-white">
          {skinDef.emoteName}
        </div>
        <p className="mt-0.5 text-xs font-medium leading-snug text-sky-200/85">
          {skinDef.emoteAction}
        </p>
      </div>
    </div>
  );
}
