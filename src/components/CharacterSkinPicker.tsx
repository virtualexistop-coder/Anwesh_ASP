import { Check, Lock, Sparkles } from 'lucide-react';
import {
  ALL_SKINS,
  CHARACTER_SKINS,
  PlayerProgress,
  countUnlockedSkins,
  getSkinDef,
  getSkinUnlockStatus,
} from '../game/skins';
import { CharacterId, LobbyPlayerInfo, ROSTER, SkinId } from '../game/types';
import { CharacterAvatar } from './CharacterAvatar';
import { VictoryEmoteStage } from './VictoryEmoteStage';

interface CharacterSkinPickerProps {
  selectedCharacterId: CharacterId;
  selectedSkins: Record<CharacterId, SkinId>;
  progress: PlayerProgress;
  onSelectCharacterAndSkin: (characterId: CharacterId, skinId: SkinId) => void;
  lobbyOccupants?: LobbyPlayerInfo[];
  yourClientId?: string | null;
  compact?: boolean;
}

export function CharacterSkinPicker({
  selectedCharacterId,
  selectedSkins,
  progress,
  onSelectCharacterAndSkin,
  lobbyOccupants,
  yourClientId,
  compact = false,
}: CharacterSkinPickerProps) {
  const unlockedCount = countUnlockedSkins(progress);
  const activeCharSkins = CHARACTER_SKINS[selectedCharacterId];
  const equippedSkinId = selectedSkins[selectedCharacterId] ?? 'default';
  const equippedSkinDef = getSkinDef(selectedCharacterId, equippedSkinId);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-xs font-bold uppercase tracking-wider text-sky-200/90">
          Choose Character &amp; Skins
        </h2>
        <span className="font-mono-tabular text-xs font-semibold text-amber-300 whitespace-nowrap">
          {unlockedCount} / {ALL_SKINS.length} Skins Unlocked · {progress.wins} Wins · {progress.totalBumps} Bumps
        </span>
      </div>

      {/* Animal Roster Row */}
      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
        {ROSTER.map((char) => {
          const isSelected = selectedCharacterId === char.id;
          const charSkinId = selectedSkins[char.id] ?? 'default';
          const charSkinDef = getSkinDef(char.id, charSkinId);
          const otherPickers = lobbyOccupants
            ? lobbyOccupants.filter((p) => p.avatarId === char.id && p.clientId !== yourClientId)
            : [];

          return (
            <button
              key={char.id}
              type="button"
              onClick={() => onSelectCharacterAndSkin(char.id, charSkinId)}
              aria-pressed={isSelected}
              className={`group flex cursor-pointer flex-col items-center rounded-2xl border p-2.5 text-center transition-all duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#ffeb3b] ${
                isSelected
                  ? 'border-[#ffcc00] bg-[#ffcc00]/15 shadow-[0_0_0_1px_rgba(255,204,0,0.45)]'
                  : 'border-white/15 bg-[#041b33]/80 hover:-translate-y-0.5 hover:border-white/30 hover:bg-white/10'
              }`}
            >
              <CharacterAvatar
                id={char.id}
                skinId={charSkinId}
                size={compact ? 40 : 46}
              />
              <div className="mt-1.5 text-sm font-bold text-white">{char.name}</div>
              <div className="mt-0.5 text-[11px] font-semibold whitespace-nowrap">
                {isSelected ? (
                  <span className="text-[#ffcc00]">{charSkinDef.name}</span>
                ) : otherPickers.length > 0 ? (
                  <span className="text-sky-200/85">
                    {otherPickers.map((p) => p.nickname).join(', ')}
                  </span>
                ) : (
                  <span className="text-sky-300/70">{charSkinDef.name}</span>
                )}
              </div>
            </button>
          );
        })}
      </div>

      {/* Skins for Selected Animal */}
      <div>
        <div className="mb-2 flex items-center justify-between gap-2">
          <span className="text-xs font-semibold text-sky-200/85">
            {ROSTER.find((r) => r.id === selectedCharacterId)?.name ?? 'Panda'} Skins &amp; Victory Emotes
          </span>
          <span className="text-[11px] font-medium text-sky-300/75">
            Each skin has a unique victory emote
          </span>
        </div>

        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
          {activeCharSkins.map((skin) => {
            const status = getSkinUnlockStatus(skin, progress);
            const isEquipped = equippedSkinId === skin.id && status.unlocked;

            return (
              <button
                key={skin.id}
                type="button"
                disabled={!status.unlocked}
                onClick={() => onSelectCharacterAndSkin(selectedCharacterId, skin.id)}
                aria-pressed={isEquipped}
                className={`flex items-center gap-3 rounded-2xl border p-3 text-left transition-all duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#ffeb3b] ${
                  !status.unlocked
                    ? 'cursor-not-allowed border-white/10 bg-[#03162b]/80 opacity-75'
                    : isEquipped
                      ? 'cursor-pointer border-[#ffcc00] bg-[#ffcc00]/16 shadow-[0_0_0_1px_rgba(255,204,0,0.4)]'
                      : 'cursor-pointer border-white/15 bg-[#041b33]/85 hover:-translate-y-0.5 hover:border-white/30 hover:bg-white/10'
                }`}
              >
                <div className="relative shrink-0">
                  <CharacterAvatar
                    id={selectedCharacterId}
                    skinId={skin.id}
                    size={compact ? 42 : 48}
                    dimmed={!status.unlocked}
                  />
                </div>

                <div className="min-w-0 flex-1 leading-tight">
                  <div className="truncate text-sm font-bold text-white">{skin.name}</div>
                  <div className="mt-0.5 truncate text-[11px] font-medium text-sky-200/80">
                    {skin.emoteName}
                  </div>
                  <div className="mt-1.5 flex items-center gap-1 text-[11px] font-bold">
                    {isEquipped ? (
                      <span className="inline-flex items-center gap-1 text-[#ffcc00] whitespace-nowrap">
                        <Check className="h-3.5 w-3.5 shrink-0" />
                        <span>Equipped</span>
                      </span>
                    ) : status.unlocked ? (
                      <span className="text-emerald-300 whitespace-nowrap">Equip Skin</span>
                    ) : (
                      <span className="font-mono-tabular inline-flex items-center gap-1 text-amber-200/85">
                        <Lock className="h-3 w-3 shrink-0" />
                        <span className="truncate">{status.progressText}</span>
                      </span>
                    )}
                  </div>
                </div>
              </button>
            );
          })}
        </div>

        {/* Live Animated Victory Emote Preview for Equipped Skin */}
        <div className="mt-3 flex items-center gap-3 rounded-2xl border border-white/12 bg-[#041b33]/85 px-3.5 py-2.5">
          <VictoryEmoteStage
            characterId={selectedCharacterId}
            skinId={equippedSkinId}
            size={42}
            compact
          />
          <div className="min-w-0 flex-1 leading-tight">
            <div className="flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-wider text-amber-300">
              <Sparkles className="h-3 w-3 shrink-0" />
              <span className="truncate">Victory Emote: {equippedSkinDef.emoteName}</span>
            </div>
            <div className="mt-0.5 text-xs font-medium text-sky-200/85">
              {equippedSkinDef.emoteAction}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
