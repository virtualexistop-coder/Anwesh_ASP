import { Crown, RotateCcw, Sparkles, Trophy } from 'lucide-react';
import type { SkinDefinition } from '../game/skins';
import { GameState, HudSnapshot, PlayMode, ROSTER } from '../game/types';
import { CharacterAvatar } from './CharacterAvatar';
import { VictoryEmoteStage } from './VictoryEmoteStage';

interface GameModalProps {
  mode: PlayMode;
  isHost?: boolean;
  gameState: Extract<GameState, 'PAUSED' | 'GAME_OVER'>;
  hud: HudSnapshot;
  newlyUnlockedSkins?: SkinDefinition[];
  onResume: () => void;
  onPlayAgain: () => void;
  onBackToLobby?: () => void;
  onReturnToTitle: () => void;
}

export function GameModal({
  mode,
  isHost = true,
  gameState,
  hud,
  newlyUnlockedSkins = [],
  onResume,
  onPlayAgain,
  onBackToLobby,
  onReturnToTitle,
}: GameModalProps) {
  const isPaused = gameState === 'PAUSED';
  const humanWon = hud.winnerId === hud.localPlayerId;
  const localStats = hud.players.find((p) => p.id === hud.localPlayerId) ?? hud.players[0];

  return (
    <div
      className="fixed inset-0 z-30 flex items-center justify-center bg-[#03162b]/80 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="modal-heading"
    >
      <div className="max-h-[90dvh] w-full max-w-md overflow-y-auto rounded-3xl border border-white/15 bg-[#072b4f] p-6 sm:p-7 text-white shadow-[0_24px_60px_rgba(0,0,0,0.55)]">
        {isPaused ? (
          <>
            <h2 id="modal-heading" className="font-display text-3xl font-extrabold tracking-tight">
              {mode === 'multiplayer' ? 'Match Menu' : 'Match Paused'}
            </h2>
            <p className="mt-2 text-sm text-sky-100/85">
              {mode === 'multiplayer'
                ? 'The live multiplayer arena continues in real time.'
                : 'Take a breather before jumping back onto the island.'}
            </p>

            <div className="mt-6 flex flex-col gap-3">
              <button
                type="button"
                onClick={onResume}
                className="font-display w-full cursor-pointer whitespace-nowrap rounded-xl bg-[#ffcc00] px-5 py-3.5 text-base font-extrabold text-[#172536] shadow-[0_4px_0_#b38600] transition-transform duration-150 hover:-translate-y-0.5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white active:translate-y-0.5"
              >
                {mode === 'multiplayer' ? 'Back to Match' : 'Resume Match'}
              </button>
              {(mode === 'single' || isHost) && (
                <button
                  type="button"
                  onClick={onPlayAgain}
                  className="font-display flex w-full cursor-pointer items-center justify-center gap-2 whitespace-nowrap rounded-xl border border-white/20 bg-white/10 px-5 py-3 text-sm font-bold text-white transition-colors duration-150 hover:bg-white/15 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#ffeb3b]"
                >
                  <RotateCcw className="h-4 w-4" />
                  <span>Restart Match</span>
                </button>
              )}
              {mode === 'multiplayer' && isHost && onBackToLobby && (
                <button
                  type="button"
                  onClick={onBackToLobby}
                  className="w-full cursor-pointer whitespace-nowrap rounded-xl border border-white/20 bg-white/10 px-5 py-2.5 text-sm font-semibold text-white transition-colors duration-150 hover:bg-white/15 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#ffeb3b]"
                >
                  Return Room to Lobby
                </button>
              )}
              <button
                type="button"
                onClick={onReturnToTitle}
                className="w-full cursor-pointer whitespace-nowrap rounded-xl px-5 py-2.5 text-sm font-semibold text-sky-200 transition-colors duration-150 hover:bg-white/10 hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#ffeb3b]"
              >
                {mode === 'multiplayer' ? 'Leave Room' : 'Back to Title Screen'}
              </button>
            </div>
          </>
        ) : (
          <>
            {!hud.isDraw && hud.winnerId ? (
              <div className="space-y-4">
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <div className="text-xs font-extrabold uppercase tracking-wider text-amber-300">
                      {humanWon ? 'Champion · #1' : 'Winner · #1'}
                    </div>
                    <h2 id="modal-heading" className="font-display text-2xl font-extrabold tracking-tight sm:text-3xl">
                      {hud.resultText}
                    </h2>
                  </div>
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[#ffcc00]/45 bg-[#ffcc00]/15">
                    <Crown className="h-5 w-5 fill-[#ffcc00] text-[#ffcc00]" aria-hidden="true" />
                  </div>
                </div>

                <VictoryEmoteStage
                  characterId={hud.winnerAvatarId ?? hud.winnerId}
                  skinId={hud.winnerSkinId ?? 'default'}
                  size={62}
                  showCrown
                />
              </div>
            ) : (
              <div className="flex items-center gap-4 pt-1">
                <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl border border-sky-300/35 bg-sky-500/20">
                  <Trophy className="h-8 w-8 text-sky-200" />
                </div>
                <div>
                  <div className="text-xs font-extrabold uppercase tracking-wider text-amber-300">
                    Match Draw
                  </div>
                  <h2 id="modal-heading" className="font-display text-2xl font-extrabold tracking-tight sm:text-3xl">
                    {hud.resultText}
                  </h2>
                </div>
              </div>
            )}

            <div className="mt-5 grid grid-cols-2 gap-3 rounded-2xl border border-white/10 bg-[#05203b] p-4">
              <div>
                <div className="text-xs font-medium text-sky-200/75">Your Survival Time</div>
                <div className="font-mono-tabular mt-0.5 text-xl font-bold text-white">
                  {(localStats?.survivalTime ?? hud.elapsedSeconds).toFixed(1)}s
                </div>
              </div>
              <div>
                <div className="text-xs font-medium text-sky-200/75">Your Rank &amp; Bumps</div>
                <div className="font-mono-tabular mt-0.5 text-xl font-bold text-amber-300">
                  #{localStats?.rank ?? 1} · {localStats?.bumpsLanded ?? 0} bumps
                </div>
              </div>
            </div>

            <div className="mt-4">
              <div className="mb-2 flex items-center justify-between text-[11px] font-bold uppercase tracking-wider text-sky-200/80">
                <span>Rank-Wise Scoreboard</span>
                <span>Survival Time</span>
              </div>
              <div className="space-y-2">
                {hud.players.map((p) => {
                  const isChampion = !hud.isDraw && p.id === hud.winnerId;
                  return (
                    <div
                      key={p.id}
                      className={`flex items-center justify-between rounded-xl border px-3.5 py-2 ${
                        isChampion
                          ? 'border-[#ffcc00]/50 bg-[#ffcc00]/12'
                          : 'border-white/10 bg-white/5'
                      }`}
                    >
                      <div className="flex min-w-0 items-center gap-2.5">
                        <div className="flex w-6 shrink-0 items-center justify-center">
                          {isChampion ? (
                            <Crown className="h-4 w-4 fill-[#ffcc00] text-[#ffcc00]" aria-label="1st place" />
                          ) : (
                            <span className="font-mono-tabular text-xs font-extrabold text-sky-200/85">
                              #{p.rank}
                            </span>
                          )}
                        </div>
                        <CharacterAvatar id={p.avatarId} skinId={p.skinId} size={26} dimmed={!p.alive} />
                        <div className="min-w-0 leading-tight">
                          <div className="truncate text-sm font-bold text-white">{p.name}</div>
                          <div className="font-mono-tabular text-[11px] text-sky-200/75">
                            {isChampion ? '1st Place · Winner' : `Rank #${p.rank}`} · {p.bumpsLanded} bumps
                          </div>
                        </div>
                      </div>
                      <div className="ml-3 shrink-0 text-right leading-tight">
                        <div
                          className={`font-mono-tabular text-sm font-extrabold ${
                            isChampion ? 'text-[#ffcc00]' : 'text-sky-100'
                          }`}
                        >
                          {p.survivalTime.toFixed(1)}s
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {newlyUnlockedSkins.length > 0 && (
              <div className="mt-4 rounded-2xl border border-amber-300/45 bg-amber-400/12 p-3.5">
                <div className="flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-amber-300">
                  <Sparkles className="h-3.5 w-3.5" />
                  <span>
                    New {newlyUnlockedSkins.length === 1 ? 'Skin' : 'Skins'} Unlocked!
                  </span>
                </div>
                <div className="mt-2.5 flex flex-wrap gap-2.5">
                  {newlyUnlockedSkins.map((skin) => {
                    const charName =
                      ROSTER.find((r) => r.id === skin.characterId)?.shortName ?? 'Animal';
                    return (
                      <div
                        key={`${skin.characterId}:${skin.id}`}
                        className="flex items-center gap-2.5 rounded-xl border border-white/15 bg-[#041b33]/90 px-3 py-2"
                      >
                        <CharacterAvatar
                          id={skin.characterId}
                          skinId={skin.id}
                          size={34}
                        />
                        <div className="leading-tight">
                          <div className="text-xs font-bold text-white">{skin.name}</div>
                          <div className="text-[11px] font-medium text-sky-200/80">
                            {charName} · {skin.tagline}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            <div className="mt-6 flex flex-col gap-3">
              {mode === 'single' ? (
                <button
                  type="button"
                  onClick={onPlayAgain}
                  className="font-display w-full cursor-pointer whitespace-nowrap rounded-xl bg-[#ffcc00] px-5 py-3.5 text-base font-extrabold text-[#172536] shadow-[0_4px_0_#b38600] transition-transform duration-150 hover:-translate-y-0.5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white active:translate-y-0.5"
                >
                  Play Again
                </button>
              ) : isHost ? (
                <>
                  <button
                    type="button"
                    onClick={onPlayAgain}
                    className="font-display w-full cursor-pointer whitespace-nowrap rounded-xl bg-[#ffcc00] px-5 py-3.5 text-base font-extrabold text-[#172536] shadow-[0_4px_0_#b38600] transition-transform duration-150 hover:-translate-y-0.5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white active:translate-y-0.5"
                  >
                    Play Again (All Players)
                  </button>
                  {onBackToLobby && (
                    <button
                      type="button"
                      onClick={onBackToLobby}
                      className="w-full cursor-pointer whitespace-nowrap rounded-xl border border-white/20 bg-white/10 px-5 py-2.5 text-sm font-semibold text-white transition-colors duration-150 hover:bg-white/15 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#ffeb3b]"
                    >
                      Return to Lobby
                    </button>
                  )}
                </>
              ) : (
                <div className="rounded-xl border border-white/15 bg-[#05203b] px-4 py-3 text-center text-sm font-medium text-sky-200">
                  Waiting for host to start the next match...
                </div>
              )}

              <button
                type="button"
                onClick={onReturnToTitle}
                className="w-full cursor-pointer whitespace-nowrap rounded-xl px-5 py-2.5 text-sm font-semibold text-sky-200 transition-colors duration-150 hover:bg-white/10 hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#ffeb3b]"
              >
                {mode === 'multiplayer' ? 'Leave Room' : 'Back to Title Screen'}
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
