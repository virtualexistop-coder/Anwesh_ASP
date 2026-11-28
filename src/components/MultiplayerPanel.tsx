import { useState } from 'react';
import { ArrowLeft, Check, Copy, Link2, Play, Users } from 'lucide-react';
import { MAP_THEMES } from '../game/maps';
import { PlayerProgress, getSkinDef } from '../game/skins';
import { CharacterId, LobbyState, MapId, ROSTER, SkinId } from '../game/types';
import { CharacterAvatar } from './CharacterAvatar';
import { CharacterSkinPicker } from './CharacterSkinPicker';
import { MapSelector } from './MapSelector';

interface MultiplayerPanelProps {
  lobby: LobbyState | null;
  yourClientId: string | null;
  initialRoomCode: string;
  errorMessage: string | null;
  progress: PlayerProgress;
  onClearError: () => void;
  onCreateRoom: (nickname: string) => void;
  onJoinRoom: (roomCode: string, nickname: string) => void;
  onSelectCharacterAndSkin: (characterId: CharacterId, skinId: SkinId) => void;
  onSelectMap: (mapId: MapId) => void;
  onSetFillBots: (fillBots: boolean) => void;
  onStartMatch: () => void;
  onLeaveRoom: () => void;
  onBackToTitle: () => void;
}

export function MultiplayerPanel({
  lobby,
  yourClientId,
  initialRoomCode,
  errorMessage,
  progress,
  onClearError,
  onCreateRoom,
  onJoinRoom,
  onSelectCharacterAndSkin,
  onSelectMap,
  onSetFillBots,
  onStartMatch,
  onLeaveRoom,
  onBackToTitle,
}: MultiplayerPanelProps) {
  const [nickname, setNickname] = useState('Player');
  const [joinCode, setJoinCode] = useState(initialRoomCode);
  const [copiedType, setCopiedType] = useState<'code' | 'link' | null>(null);

  const isHost = Boolean(lobby && yourClientId && lobby.hostClientId === yourClientId);
  const localPlayer = lobby?.players.find((p) => p.clientId === yourClientId) ?? null;
  const totalCombatants = lobby ? (lobby.fillBots ? 4 : lobby.players.length) : 0;

  const activeCharId: CharacterId = localPlayer?.avatarId ?? progress.selectedCharacterId;
  const mergedSelectedSkins: Record<CharacterId, SkinId> = {
    ...progress.selectedSkins,
    ...(localPlayer ? { [localPlayer.avatarId]: localPlayer.skinId } : {}),
  };

  // Mirror server bot avatar fallback assignment so lobby roster accurately previews bot sprites
  const usedAvatars = new Set<CharacterId>(lobby ? lobby.players.map((p) => p.avatarId) : []);
  const slotPreviewAvatars: CharacterId[] = ROSTER.map((char, idx) => {
    const occupant = lobby?.players.find((p) => p.slotIndex === idx);
    if (occupant) return occupant.avatarId;
    const unused = ROSTER.find((r) => !usedAvatars.has(r.id));
    if (unused) {
      usedAvatars.add(unused.id);
      return unused.id;
    }
    return char.id;
  });

  const copyText = async (text: string, type: 'code' | 'link') => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedType(type);
      setTimeout(() => setCopiedType(null), 1800);
    } catch {
      // Clipboard blocked in some browsers; user can select directly
    }
  };

  return (
    <div className="relative flex min-h-dvh w-screen items-center justify-center overflow-y-auto bg-gradient-to-br from-[#0c6aa8] via-[#063a66] to-[#031c36] p-4 text-white">
      <div className="w-full max-w-2xl rounded-3xl border border-white/15 bg-[#062749] p-6 shadow-[0_24px_60px_rgba(0,0,0,0.55)] sm:p-8">
        {/* Top Row */}
        <div className="flex items-center justify-between gap-4">
          <button
            type="button"
            onClick={lobby ? onLeaveRoom : onBackToTitle}
            className="flex cursor-pointer items-center gap-2 whitespace-nowrap rounded-xl border border-white/15 bg-white/10 px-3.5 py-2 text-sm font-semibold text-sky-100 transition-colors duration-150 hover:bg-white/15 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#ffeb3b]"
          >
            <ArrowLeft className="h-4 w-4" />
            <span>{lobby ? 'Leave Room' : 'Back'}</span>
          </button>

          <div className="flex items-center gap-2 text-sm font-semibold text-sky-200">
            <Users className="h-4 w-4 text-amber-300" />
            <span>{lobby ? 'Match Lobby' : 'Multiplayer'}</span>
          </div>
        </div>

        {errorMessage && (
          <div
            role="alert"
            className="mt-4 flex items-center justify-between gap-3 rounded-xl border border-rose-300/40 bg-rose-950/60 px-4 py-2.5 text-sm text-rose-100"
          >
            <span>{errorMessage}</span>
            <button
              type="button"
              onClick={onClearError}
              className="cursor-pointer text-xs font-bold text-rose-200 underline hover:text-white"
            >
              Dismiss
            </button>
          </div>
        )}

        {!lobby ? (
          <>
            <h1 className="font-display mt-5 text-3xl font-extrabold tracking-tight">
              Host or Join a Room
            </h1>
            <p className="mt-1.5 text-sm text-sky-100/80">
              Create a room to share a code with friends, or enter a host’s room code to join their lobby.
            </p>

            {/* Player Nickname */}
            <div className="mt-5">
              <label htmlFor="mp-nickname" className="block text-xs font-semibold text-sky-200">
                Your Nickname
              </label>
              <input
                id="mp-nickname"
                type="text"
                maxLength={16}
                value={nickname}
                onChange={(e) => setNickname(e.target.value)}
                placeholder="Enter nickname"
                className="mt-1.5 w-full rounded-xl border border-white/20 bg-[#041b33] px-4 py-2.5 text-base font-semibold text-white placeholder:text-sky-300/40 focus:border-[#ffcc00] focus:outline-none"
              />
            </div>

            {/* Host vs Join Options */}
            <div className="mt-6 grid gap-4 sm:grid-cols-2">
              {/* Host Card */}
              <div className="flex flex-col justify-between rounded-2xl border border-white/15 bg-[#041d37] p-5">
                <div>
                  <h2 className="font-display text-xl font-bold text-white">Host Game</h2>
                  <p className="mt-1.5 text-sm leading-relaxed text-sky-100/75">
                    Generate a private room code and control when the match begins.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => onCreateRoom(nickname)}
                  className="font-display mt-5 w-full cursor-pointer whitespace-nowrap rounded-xl bg-[#ffcc00] px-5 py-3 text-base font-extrabold text-[#172536] shadow-[0_4px_0_#b38600] transition-transform duration-150 hover:-translate-y-0.5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white active:translate-y-0.5"
                >
                  Host Room
                </button>
              </div>

              {/* Join Card */}
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  onJoinRoom(joinCode, nickname);
                }}
                className="flex flex-col justify-between rounded-2xl border border-white/15 bg-[#041d37] p-5"
              >
                <div>
                  <h2 className="font-display text-xl font-bold text-white">Join Game</h2>
                  <p className="mt-1.5 text-sm leading-relaxed text-sky-100/75">
                    Enter the room code shared by the host to enter their lobby.
                  </p>
                  <label htmlFor="mp-room-code" className="sr-only">
                    Room Code
                  </label>
                  <input
                    id="mp-room-code"
                    type="text"
                    maxLength={8}
                    value={joinCode}
                    onChange={(e) => setJoinCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ''))}
                    placeholder="ROOM CODE"
                    className="font-mono-tabular mt-3 w-full rounded-xl border border-white/20 bg-[#062647] px-3.5 py-2.5 text-center text-lg font-bold tracking-[0.2em] text-amber-300 placeholder:tracking-normal placeholder:text-sky-300/40 focus:border-[#ffcc00] focus:outline-none"
                  />
                </div>
                <button
                  type="submit"
                  disabled={joinCode.trim().length < 4}
                  className="font-display mt-4 w-full cursor-pointer whitespace-nowrap rounded-xl border border-sky-300/35 bg-sky-500 px-5 py-3 text-base font-extrabold text-white shadow-[0_4px_0_#0369a1] transition-transform duration-150 hover:-translate-y-0.5 hover:bg-sky-400 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white active:translate-y-0.5 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  Join Lobby
                </button>
              </form>
            </div>
          </>
        ) : (
          <>
            {/* Lobby Room Code Banner */}
            <div className="mt-5 flex flex-col items-start justify-between gap-4 rounded-2xl border border-amber-300/30 bg-[#041b33] p-4 sm:flex-row sm:items-center sm:p-5">
              <div>
                <div className="text-xs font-semibold text-sky-200/80">
                  Share this code with players
                </div>
                <div className="font-mono-tabular mt-1 text-3xl font-extrabold tracking-[0.22em] text-[#ffcc00]">
                  {lobby.roomCode}
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => copyText(lobby.roomCode, 'code')}
                  className="flex cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-xl border border-white/20 bg-white/10 px-3.5 py-2 text-xs font-bold text-white transition-colors duration-150 hover:bg-white/15"
                >
                  {copiedType === 'code' ? <Check className="h-4 w-4 text-emerald-300" /> : <Copy className="h-4 w-4" />}
                  <span>{copiedType === 'code' ? 'Code Copied' : 'Copy Code'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => copyText(`${window.location.origin}?room=${lobby.roomCode}`, 'link')}
                  className="flex cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-xl border border-white/20 bg-white/10 px-3.5 py-2 text-xs font-bold text-white transition-colors duration-150 hover:bg-white/15"
                >
                  {copiedType === 'link' ? <Check className="h-4 w-4 text-emerald-300" /> : <Link2 className="h-4 w-4" />}
                  <span>{copiedType === 'link' ? 'Link Copied' : 'Copy Invite Link'}</span>
                </button>
              </div>
            </div>

            {/* Character & Skin Selection */}
            <div className="mt-5">
              <CharacterSkinPicker
                selectedCharacterId={activeCharId}
                selectedSkins={mergedSelectedSkins}
                progress={progress}
                onSelectCharacterAndSkin={onSelectCharacterAndSkin}
                lobbyOccupants={lobby.players}
                yourClientId={yourClientId}
                compact
              />
            </div>

            {/* Arena Map Selection */}
            <div className="mt-5">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-xs font-bold uppercase tracking-wider text-sky-200/90">
                  Arena Map
                </h2>
                <span className="text-xs font-semibold text-amber-300 whitespace-nowrap">
                  {MAP_THEMES[lobby.mapId].name}
                  {!isHost ? ' · Host selects' : ''}
                </span>
              </div>
              <div className="mt-2.5">
                <MapSelector
                  selectedMapId={lobby.mapId}
                  onSelectMap={isHost ? onSelectMap : undefined}
                  disabled={!isHost}
                  compact
                />
              </div>
            </div>

            {/* 4-Slot Match Roster */}
            <div className="mt-5">
              <div className="text-xs font-bold uppercase tracking-wider text-sky-200/90">
                Match Roster
              </div>
              <div className="mt-2.5 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                {ROSTER.map((char, idx) => {
                  const occupant = lobby.players.find((p) => p.slotIndex === idx);
                  const isYou = occupant?.clientId === yourClientId;
                  const displayAvatarId = slotPreviewAvatars[idx];
                  const displaySkinId: SkinId = occupant ? occupant.skinId : 'default';
                  const displayRoster = ROSTER.find((r) => r.id === displayAvatarId) ?? char;
                  const displaySkinDef = getSkinDef(displayAvatarId, displaySkinId);

                  return (
                    <div
                      key={char.id}
                      className={`flex items-center justify-between rounded-2xl border px-4 py-3 ${
                        occupant
                          ? isYou
                            ? 'border-[#ffcc00]/45 bg-white/12'
                            : 'border-white/20 bg-white/10'
                          : 'border-white/10 bg-[#041b33]/75 opacity-80'
                      }`}
                    >
                      <div className="flex items-center gap-3">
                        <CharacterAvatar
                          id={displayAvatarId}
                          skinId={displaySkinId}
                          size={38}
                          dimmed={!occupant && !lobby.fillBots}
                        />
                        <div>
                          <div className="text-sm font-bold text-white">
                            {occupant
                              ? occupant.nickname
                              : lobby.fillBots
                                ? `${displayRoster.shortName} (AI Bot)`
                                : 'Open Slot'}
                          </div>
                          <div className="text-xs text-sky-200/75">
                            {occupant
                              ? `${displayRoster.shortName} · ${displaySkinDef.name}`
                              : displayRoster.shortName}
                          </div>
                        </div>
                      </div>

                      <div className="text-xs font-bold whitespace-nowrap">
                        {occupant ? (
                          <span className={occupant.isHost ? 'text-amber-300' : isYou ? 'text-emerald-300' : 'text-sky-200'}>
                            {occupant.isHost && isYou
                              ? 'Host (You)'
                              : occupant.isHost
                                ? 'Host'
                                : isYou
                                  ? 'You'
                                  : 'Ready'}
                          </span>
                        ) : (
                          <span className="text-sky-300/60">{lobby.fillBots ? 'Bot' : 'Empty'}</span>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Host vs Guest Footer Controls */}
            {isHost ? (
              <div className="mt-6 flex flex-col items-stretch justify-between gap-4 border-t border-white/10 pt-5 sm:flex-row sm:items-center">
                <label className="flex cursor-pointer items-center gap-2.5 text-sm font-semibold text-sky-100">
                  <input
                    type="checkbox"
                    checked={lobby.fillBots}
                    onChange={(e) => onSetFillBots(e.target.checked)}
                    className="h-4 w-4 accent-[#ffcc00]"
                  />
                  <span>Fill empty slots with AI Bots</span>
                </label>

                <button
                  type="button"
                  disabled={totalCombatants < 2}
                  onClick={onStartMatch}
                  className="font-display flex cursor-pointer items-center justify-center gap-2 whitespace-nowrap rounded-xl bg-[#ffcc00] px-7 py-3.5 text-base font-extrabold text-[#172536] shadow-[0_4px_0_#b38600] transition-transform duration-150 hover:-translate-y-0.5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white active:translate-y-0.5 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <Play className="h-4 w-4 fill-current" />
                  <span>Start Match ({totalCombatants} Players)</span>
                </button>
              </div>
            ) : (
              <div className="mt-6 flex items-center justify-between border-t border-white/10 pt-5 text-sm text-sky-200">
                <span>Waiting for the host to start the match...</span>
                <span className="font-mono-tabular font-bold text-amber-300">
                  {lobby.players.length} / 4 Joined
                </span>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
