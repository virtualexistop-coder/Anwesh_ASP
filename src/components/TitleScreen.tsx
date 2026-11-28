import { useEffect, useState } from 'react';
import { History, Sparkles, User, Users, Volume2, VolumeX, X } from 'lucide-react';
import titleArtUrl from '../assets/images/bumper_island_title_art_1795343975349.jpg';
import { MAP_THEMES } from '../game/maps';
import {
  ALL_SKINS,
  PlayerProgress,
  countUnlockedSkins,
  getSkinDef,
} from '../game/skins';
import { CharacterId, MapId, ROSTER, SkinId } from '../game/types';
import { CharacterAvatar } from './CharacterAvatar';
import { CharacterSkinPicker } from './CharacterSkinPicker';
import { MapSelector } from './MapSelector';
import { MatchHistoryModal } from './MatchHistoryModal';

interface TitleScreenProps {
  muted: boolean;
  selectedMapId: MapId;
  progress: PlayerProgress;
  onSelectMap: (mapId: MapId) => void;
  onSelectCharacterAndSkin: (characterId: CharacterId, skinId: SkinId) => void;
  onToggleMute: () => void;
  onStartSinglePlayer: () => void;
  onOpenMultiplayer: () => void;
}

export function TitleScreen({
  muted,
  selectedMapId,
  progress,
  onSelectMap,
  onSelectCharacterAndSkin,
  onToggleMute,
  onStartSinglePlayer,
  onOpenMultiplayer,
}: TitleScreenProps) {
  const [imageError, setImageError] = useState(false);
  const [showSkinModal, setShowSkinModal] = useState(false);
  const [showHistoryModal, setShowHistoryModal] = useState(false);

  const activeMap = MAP_THEMES[selectedMapId];
  const selectedChar = ROSTER.find((r) => r.id === progress.selectedCharacterId) ?? ROSTER[0];
  const selectedSkinId = progress.selectedSkins[selectedChar.id] ?? 'default';
  const selectedSkin = getSkinDef(selectedChar.id, selectedSkinId);
  const unlockedCount = countUnlockedSkins(progress);

  useEffect(() => {
    if (!showSkinModal && !showHistoryModal) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'Escape') {
        e.preventDefault();
        setShowSkinModal(false);
        setShowHistoryModal(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [showSkinModal, showHistoryModal]);

  return (
    <div className="relative h-dvh w-screen overflow-hidden bg-gradient-to-br from-[#0d6aa8] via-[#074475] to-[#031d38] text-white">
      {!imageError && (
        <img
          src={titleArtUrl}
          alt="Bumper Island tropical arena with Panda, Penguin, Frog, and Cat"
          referrerPolicy="no-referrer"
          onError={() => setImageError(true)}
          className="absolute inset-0 h-full w-full object-cover object-center"
        />
      )}

      {/* Measured contrast scrim over the calm left ocean negative space */}
      <div
        className="absolute inset-0 bg-gradient-to-r from-[#041f3d]/94 via-[#041f3d]/72 to-[#041f3d]/18"
        aria-hidden="true"
      />
      <div
        className="absolute inset-0 bg-gradient-to-t from-[#03172e]/80 via-transparent to-[#03172e]/30 md:hidden"
        aria-hidden="true"
      />

      {/* Top-right sound toggle */}
      <div className="absolute top-5 right-5 z-20">
        <button
          type="button"
          onClick={onToggleMute}
          aria-label={muted ? 'Unmute sound effects' : 'Mute sound effects'}
          className="flex h-11 w-11 cursor-pointer items-center justify-center rounded-xl border border-white/20 bg-[#072b52]/85 text-white transition-transform duration-150 hover:scale-105 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#ffeb3b] active:scale-95"
        >
          {muted ? <VolumeX className="h-5 w-5" /> : <Volume2 className="h-5 w-5" />}
        </button>
      </div>

      {/* Left-aligned focal lockup over calm negative space */}
      <div className="relative z-10 flex h-full w-full max-w-2xl flex-col justify-center overflow-y-auto px-6 py-6 sm:px-12">
        <svg
          viewBox="0 0 460 132"
          className="mb-3 w-full max-w-[370px] drop-shadow-[0_6px_18px_rgba(0,0,0,0.45)]"
          role="img"
          aria-label="Bumper Island"
        >
          <defs>
            <linearGradient id="titleGold" x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stopColor="#fff3a1" />
              <stop offset="55%" stopColor="#ffcc00" />
              <stop offset="100%" stopColor="#f59e0b" />
            </linearGradient>
            <linearGradient id="waveCyan" x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="#7dd3fc" />
              <stop offset="100%" stopColor="#ffffff" />
            </linearGradient>
          </defs>

          <path
            d="M12 114 Q70 100 128 114 T244 114 T360 114"
            fill="none"
            stroke="url(#waveCyan)"
            strokeWidth="4.5"
            strokeLinecap="round"
            opacity="0.85"
          />

          <text
            x="6"
            y="54"
            fontFamily="Outfit, sans-serif"
            fontWeight="800"
            fontSize="58"
            letterSpacing="-1.5"
            fill="#07223d"
            transform="translate(0, 4)"
          >
            BUMPER
          </text>
          <text
            x="6"
            y="54"
            fontFamily="Outfit, sans-serif"
            fontWeight="800"
            fontSize="58"
            letterSpacing="-1.5"
            fill="url(#titleGold)"
            stroke="#0b2948"
            strokeWidth="3"
            paintOrder="stroke"
          >
            BUMPER
          </text>

          <text
            x="8"
            y="102"
            fontFamily="Outfit, sans-serif"
            fontWeight="800"
            fontSize="48"
            letterSpacing="1.5"
            fill="#07223d"
            transform="translate(0, 4)"
          >
            ISLAND
          </text>
          <text
            x="8"
            y="102"
            fontFamily="Outfit, sans-serif"
            fontWeight="800"
            fontSize="48"
            letterSpacing="1.5"
            fill="#ffffff"
            stroke="#0b2948"
            strokeWidth="3"
            paintOrder="stroke"
          >
            ISLAND
          </text>
        </svg>

        <p
          className="mb-4 max-w-lg text-sm leading-relaxed text-sky-100/95 sm:text-base"
          style={{ textWrap: 'balance' }}
        >
          Knock rivals off an 18×18 shrinking island—dodge rocks, hide inside bushes, and ambush foes solo or live with friends.
        </p>

        {/* Active Character, Skin & Progression Bar */}
        <div className="mb-4 flex max-w-xl flex-wrap items-center justify-between gap-3 rounded-2xl border border-white/15 bg-[#052342]/88 px-3.5 py-2.5 shadow-lg">
          <div className="flex min-w-0 items-center gap-3">
            <CharacterAvatar id={selectedChar.id} skinId={selectedSkinId} size={42} />
            <div className="min-w-0 leading-tight">
              <div className="truncate text-sm font-bold text-white">
                {selectedChar.name} · <span className="text-[#ffcc00]">{selectedSkin.name}</span>
              </div>
              <div className="font-mono-tabular mt-0.5 text-xs text-sky-200/80">
                {progress.matchesPlayed} Games · {progress.wins} Wins · {unlockedCount}/{ALL_SKINS.length} Skins
              </div>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            <button
              type="button"
              onClick={() => setShowHistoryModal(true)}
              className="flex shrink-0 cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-xl border border-white/20 bg-white/8 px-3 py-2 text-xs font-bold text-sky-100 transition-colors duration-150 hover:bg-white/15 hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#ffeb3b]"
            >
              <History className="h-3.5 w-3.5" />
              <span>Match History</span>
            </button>

            <button
              type="button"
              onClick={() => setShowSkinModal(true)}
              className="flex shrink-0 cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-xl border border-amber-300/35 bg-white/10 px-3 py-2 text-xs font-bold text-amber-200 transition-colors duration-150 hover:bg-white/15 hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#ffeb3b]"
            >
              <Sparkles className="h-3.5 w-3.5" />
              <span>Skins</span>
            </button>
          </div>
        </div>

        {/* Map Selector */}
        <div className="mb-5 max-w-xl">
          <div className="mb-2 flex items-center justify-between gap-3">
            <span className="text-xs font-bold uppercase tracking-wider text-sky-200/90">
              Select Island Map
            </span>
            <span className="text-xs font-semibold text-amber-300 whitespace-nowrap">
              {activeMap.name} · {activeMap.propNames.bush}
            </span>
          </div>
          <MapSelector selectedMapId={selectedMapId} onSelectMap={onSelectMap} compact />
        </div>

        <div className="flex flex-wrap items-center gap-4">
          <button
            type="button"
            onClick={onStartSinglePlayer}
            className="font-display flex cursor-pointer items-center gap-2.5 whitespace-nowrap rounded-2xl bg-[#ffcc00] px-7 py-3.5 text-lg font-extrabold text-[#172536] shadow-[0_5px_0_#b38600,0_12px_24px_rgba(0,0,0,0.35)] transition-transform duration-150 hover:-translate-y-0.5 hover:bg-[#ffd633] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white active:translate-y-1 active:shadow-[0_1px_0_#b38600]"
          >
            <User className="h-5 w-5" />
            <span>Single Player</span>
          </button>

          <button
            type="button"
            onClick={onOpenMultiplayer}
            className="font-display flex cursor-pointer items-center gap-2.5 whitespace-nowrap rounded-2xl border border-white/25 bg-[#0a3c6b]/90 px-7 py-3.5 text-lg font-extrabold text-white shadow-[0_5px_0_#052340,0_12px_24px_rgba(0,0,0,0.35)] transition-transform duration-150 hover:-translate-y-0.5 hover:bg-[#0e4d87] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#ffcc00] active:translate-y-1 active:shadow-[0_1px_0_#052340]"
          >
            <Users className="h-5 w-5" />
            <span>Multiplayer</span>
          </button>
        </div>

        <p className="mt-4 text-xs font-medium tracking-wide text-sky-200/90 sm:text-sm">
          WASD / Arrows Move · Space Dash · 1 / 2 or Q / E Use Power · Hide in Bushes · Esc Pause
        </p>
      </div>

      {/* Character & Unlockable Skins Modal */}
      {showSkinModal && (
        <div
          className="fixed inset-0 z-30 flex items-center justify-center bg-[#03162b]/82 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="skin-modal-title"
          onClick={(e) => {
            if (e.target === e.currentTarget) setShowSkinModal(false);
          }}
        >
          <div className="max-h-[90dvh] w-full max-w-2xl overflow-y-auto rounded-3xl border border-white/15 bg-[#062749] p-6 text-white shadow-[0_24px_60px_rgba(0,0,0,0.6)] sm:p-7">
            <div className="mb-4 flex items-center justify-between gap-4 border-b border-white/10 pb-3.5">
              <div>
                <h2 id="skin-modal-title" className="font-display text-2xl font-extrabold tracking-tight">
                  Character &amp; Skin Closet
                </h2>
                <p className="mt-0.5 text-xs text-sky-200/80">
                  Pick your island animal and equip unlocked skins for Solo and Multiplayer.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowSkinModal(false)}
                aria-label="Close character closet"
                className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-xl border border-white/15 bg-white/10 text-white transition-colors hover:bg-white/20 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#ffeb3b]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <CharacterSkinPicker
              selectedCharacterId={progress.selectedCharacterId}
              selectedSkins={progress.selectedSkins}
              progress={progress}
              onSelectCharacterAndSkin={onSelectCharacterAndSkin}
            />

            <div className="mt-5 flex justify-end border-t border-white/10 pt-4">
              <button
                type="button"
                onClick={() => setShowSkinModal(false)}
                className="font-display cursor-pointer whitespace-nowrap rounded-xl bg-[#ffcc00] px-6 py-2.5 text-sm font-extrabold text-[#172536] shadow-[0_3px_0_#b38600] transition-transform duration-150 hover:-translate-y-0.5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white active:translate-y-0.5"
              >
                Done
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Match History Progression Modal */}
      {showHistoryModal && (
        <MatchHistoryModal
          progress={progress}
          onClose={() => setShowHistoryModal(false)}
        />
      )}
    </div>
  );
}
