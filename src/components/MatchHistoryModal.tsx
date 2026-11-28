import { Crown, History, Trophy, X } from 'lucide-react';
import { MAP_THEMES } from '../game/maps';
import {
  PlayerProgress,
  getMostUsedCharacter,
  getSkinDef,
} from '../game/skins';
import { ROSTER } from '../game/types';
import { CharacterAvatar } from './CharacterAvatar';

interface MatchHistoryModalProps {
  progress: PlayerProgress;
  onClose: () => void;
}

function formatPlayedAt(timestamp: number): string {
  if (!timestamp) return 'Recent';
  try {
    return new Date(timestamp).toLocaleString(undefined, {
      month: 'short',
      day: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
    });
  } catch {
    return 'Recent';
  }
}

export function MatchHistoryModal({ progress, onClose }: MatchHistoryModalProps) {
  const mostUsed = getMostUsedCharacter(progress);
  const mostUsedChar = mostUsed
    ? (ROSTER.find((r) => r.id === mostUsed.characterId) ?? ROSTER[0])
    : null;
  const mostUsedSkinId = mostUsedChar
    ? (progress.selectedSkins[mostUsedChar.id] ?? 'default')
    : 'default';

  const winRate =
    progress.matchesPlayed > 0
      ? Math.round((progress.wins / progress.matchesPlayed) * 100)
      : 0;

  return (
    <div
      className="fixed inset-0 z-30 flex items-center justify-center bg-[#03162b]/82 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="match-history-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="max-h-[90dvh] w-full max-w-2xl overflow-y-auto rounded-3xl border border-white/15 bg-[#062749] p-6 text-white shadow-[0_24px_60px_rgba(0,0,0,0.6)] sm:p-7">
        <div className="mb-5 flex items-center justify-between gap-4 border-b border-white/10 pb-3.5">
          <div>
            <h2 id="match-history-title" className="font-display text-2xl font-extrabold tracking-tight">
              Match History
            </h2>
            <p className="mt-0.5 text-xs text-sky-200/80">
              Your lifetime progression stats and recent arena matches.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close match history"
            className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-xl border border-white/15 bg-white/10 text-white transition-colors hover:bg-white/20 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#ffeb3b]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Core Progression Summary */}
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div className="rounded-2xl border border-white/12 bg-[#041b33]/90 p-4">
            <div className="text-xs font-bold uppercase tracking-wider text-sky-200/80">
              Total Games Played
            </div>
            <div className="font-mono-tabular mt-1.5 text-3xl font-extrabold text-white">
              {progress.matchesPlayed}
            </div>
            <div className="font-mono-tabular mt-1 text-xs font-medium text-sky-200/75">
              {progress.totalBumps} bumps · {progress.powersUsed} powers
            </div>
          </div>

          <div className="rounded-2xl border border-[#ffcc00]/35 bg-[#041b33]/90 p-4">
            <div className="flex items-center justify-between gap-2 text-xs font-bold uppercase tracking-wider text-amber-300">
              <span>Total Wins</span>
              <Crown className="h-4 w-4 fill-[#ffcc00] text-[#ffcc00]" aria-hidden="true" />
            </div>
            <div className="font-mono-tabular mt-1.5 text-3xl font-extrabold text-[#ffcc00]">
              {progress.wins}
            </div>
            <div className="font-mono-tabular mt-1 text-xs font-medium text-sky-200/75">
              {winRate}% win rate
            </div>
          </div>

          <div className="rounded-2xl border border-white/12 bg-[#041b33]/90 p-4">
            <div className="text-xs font-bold uppercase tracking-wider text-sky-200/80">
              Most Used Character
            </div>
            {mostUsed && mostUsedChar ? (
              <div className="mt-2 flex items-center gap-3">
                <CharacterAvatar id={mostUsedChar.id} skinId={mostUsedSkinId} size={40} />
                <div className="min-w-0 leading-tight">
                  <div className="truncate text-base font-extrabold text-white">
                    {mostUsedChar.name}
                  </div>
                  <div className="font-mono-tabular mt-0.5 text-xs font-semibold text-amber-300">
                    {mostUsed.games} {mostUsed.games === 1 ? 'game' : 'games'}
                  </div>
                </div>
              </div>
            ) : (
              <div className="mt-2 text-sm font-semibold text-sky-200/70">
                No matches played yet
              </div>
            )}
          </div>
        </div>

        {/* Character Usage Breakdown */}
        <div className="mt-4 rounded-2xl border border-white/10 bg-[#041b33]/75 p-4">
          <div className="mb-3 flex items-center justify-between text-xs font-bold uppercase tracking-wider text-sky-200/80">
            <span>Games by Character</span>
            <span className="font-mono-tabular">{progress.matchesPlayed} Total</span>
          </div>
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
            {ROSTER.map((char) => {
              const count = progress.characterMatches?.[char.id] ?? 0;
              const isFavorite = mostUsed?.characterId === char.id && count > 0;
              return (
                <div
                  key={char.id}
                  className={`flex items-center gap-2.5 rounded-xl border px-3 py-2 ${
                    isFavorite
                      ? 'border-[#ffcc00]/45 bg-[#ffcc00]/10'
                      : 'border-white/10 bg-white/5'
                  }`}
                >
                  <CharacterAvatar
                    id={char.id}
                    skinId={progress.selectedSkins[char.id] ?? 'default'}
                    size={28}
                  />
                  <div className="min-w-0 leading-tight">
                    <div className="truncate text-xs font-bold text-white">{char.shortName}</div>
                    <div
                      className={`font-mono-tabular text-xs font-extrabold ${
                        isFavorite ? 'text-[#ffcc00]' : 'text-sky-200/80'
                      }`}
                    >
                      {count}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Recent Matches List */}
        <div className="mt-5">
          <div className="mb-2.5 flex items-center justify-between text-xs font-bold uppercase tracking-wider text-sky-200/80">
            <span>Recent Matches</span>
            <span className="font-mono-tabular">
              Showing {progress.matchHistory.length} latest
            </span>
          </div>

          {progress.matchHistory.length === 0 ? (
            <div className="flex flex-col items-center justify-center rounded-2xl border border-white/10 bg-[#041b33]/70 px-6 py-8 text-center">
              <History className="h-8 w-8 text-sky-300/60" aria-hidden="true" />
              <div className="mt-2.5 text-sm font-bold text-white">No Match History Yet</div>
              <p className="mt-1 max-w-sm text-xs text-sky-200/75">
                Play a Single Player or Multiplayer match to record your wins, survival times, and favorite island animal.
              </p>
            </div>
          ) : (
            <div className="max-h-64 space-y-2 overflow-y-auto pr-1">
              {progress.matchHistory.map((entry) => {
                const charEntry = ROSTER.find((r) => r.id === entry.characterId) ?? ROSTER[0];
                const skinDef = getSkinDef(entry.characterId, entry.skinId);
                const mapTheme = MAP_THEMES[entry.mapId] ?? MAP_THEMES.beach;

                return (
                  <div
                    key={entry.id}
                    className={`flex items-center justify-between gap-3 rounded-xl border px-3.5 py-2.5 ${
                      entry.won
                        ? 'border-[#ffcc00]/45 bg-[#ffcc00]/10'
                        : 'border-white/10 bg-white/5'
                    }`}
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <div className="flex w-7 shrink-0 items-center justify-center">
                        {entry.won ? (
                          <Crown className="h-4 w-4 fill-[#ffcc00] text-[#ffcc00]" aria-label="Victory" />
                        ) : entry.isDraw ? (
                          <Trophy className="h-4 w-4 text-sky-300" aria-label="Draw" />
                        ) : (
                          <span className="font-mono-tabular text-xs font-extrabold text-sky-200/85">
                            #{entry.rank}
                          </span>
                        )}
                      </div>

                      <CharacterAvatar id={entry.characterId} skinId={entry.skinId} size={32} />

                      <div className="min-w-0 leading-tight">
                        <div className="flex flex-wrap items-center gap-x-1.5 text-sm font-bold text-white">
                          <span>{entry.won ? 'Victory' : entry.isDraw ? 'Draw' : `Rank #${entry.rank}`}</span>
                          <span aria-hidden="true" className="text-sky-300/60">·</span>
                          <span className="truncate text-sky-100">
                            {charEntry.shortName} ({skinDef.name})
                          </span>
                        </div>
                        <div className="mt-0.5 truncate text-[11px] font-medium text-sky-200/75">
                          {mapTheme.name} · {entry.mode === 'multiplayer' ? 'Multiplayer' : 'Solo'} · {formatPlayedAt(entry.playedAt)}
                        </div>
                      </div>
                    </div>

                    <div className="shrink-0 text-right leading-tight">
                      <div
                        className={`font-mono-tabular text-sm font-extrabold ${
                          entry.won ? 'text-[#ffcc00]' : 'text-sky-100'
                        }`}
                      >
                        {entry.survivalTime.toFixed(1)}s
                      </div>
                      <div className="font-mono-tabular mt-0.5 text-[11px] text-sky-200/75">
                        {entry.bumpsLanded} bumps
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <div className="mt-5 flex justify-end border-t border-white/10 pt-4">
          <button
            type="button"
            onClick={onClose}
            className="font-display cursor-pointer whitespace-nowrap rounded-xl bg-[#ffcc00] px-6 py-2.5 text-sm font-extrabold text-[#172536] shadow-[0_3px_0_#b38600] transition-transform duration-150 hover:-translate-y-0.5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white active:translate-y-0.5"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
}
