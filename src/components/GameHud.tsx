import { useRef, useState } from 'react';
import { Crown, Pause, RotateCcw, Timer, Volume2, VolumeX, Zap } from 'lucide-react';
import { MAP_THEMES } from '../game/maps';
import { HudSnapshot, MAX_INVENTORY_SLOTS, MAX_RING, POWERS, PlayMode } from '../game/types';
import { CharacterAvatar } from './CharacterAvatar';
import { PowerIcon } from './PowerIcon';

interface GameHudProps {
  mode: PlayMode;
  roomCode?: string | null;
  isHost?: boolean;
  hud: HudSnapshot;
  muted: boolean;
  onToggleMute: () => void;
  onPause: () => void;
  onDash: () => void;
  onRestart: () => void;
  onUsePower: (slotIndex: number) => void;
  onVirtualMove: (dx: number, dy: number) => void;
}

export function GameHud({
  mode,
  roomCode,
  isHost = true,
  hud,
  muted,
  onToggleMute,
  onPause,
  onDash,
  onRestart,
  onUsePower,
  onVirtualMove,
}: GameHudProps) {
  const localPlayer = hud.players.find((p) => p.id === hud.localPlayerId) ?? hud.players[0];
  const dashReady = localPlayer ? localPlayer.alive && localPlayer.dashCooldown <= 0 : false;
  const dashProgress = localPlayer
    ? localPlayer.dashCooldown <= 0
      ? 100
      : Math.round(((localPlayer.dashMaxCooldown - localPlayer.dashCooldown) / localPlayer.dashMaxCooldown) * 100)
    : 0;

  const stickRef = useRef<HTMLDivElement | null>(null);
  const [knobOffset, setKnobOffset] = useState({ x: 0, y: 0 });
  const activePointerId = useRef<number | null>(null);

  const handleStickPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    activePointerId.current = e.pointerId;
    updateStickFromPointer(e.clientX, e.clientY);
  };

  const handleStickPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (activePointerId.current !== e.pointerId) return;
    updateStickFromPointer(e.clientX, e.clientY);
  };

  const handleStickPointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (activePointerId.current !== e.pointerId) return;
    activePointerId.current = null;
    setKnobOffset({ x: 0, y: 0 });
    onVirtualMove(0, 0);
  };

  const updateStickFromPointer = (clientX: number, clientY: number) => {
    const el = stickRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const maxRadius = rect.width * 0.36;
    const dx = clientX - cx;
    const dy = clientY - cy;
    const dist = Math.hypot(dx, dy);
    const clamped = Math.min(dist, maxRadius);
    const angle = Math.atan2(dy, dx);
    const kx = dist > 2 ? Math.cos(angle) * clamped : 0;
    const ky = dist > 2 ? Math.sin(angle) * clamped : 0;
    setKnobOffset({ x: kx, y: ky });
    onVirtualMove(kx / maxRadius, ky / maxRadius);
  };

  const ringLabel =
    hud.currentRing >= MAX_RING
      ? 'Final Island'
      : hud.isWarningActive
        ? `Ring ${hud.currentRing} Shrinking`
        : `Ring ${hud.currentRing} of ${MAX_RING - 1}`;

  const slotKeyLabels = ['1 / Q', '2 / E'];

  return (
    <div className="pointer-events-none fixed inset-0 z-10 flex flex-col justify-between p-3 sm:p-4">
      {/* Top Perimeter Row */}
      <div className="flex items-start justify-between gap-3">
        {/* Top-left: Live Survival Scoreboard (Rank-wise) */}
        <div className="pointer-events-auto rounded-2xl border border-white/15 bg-[#052340]/92 px-3 py-2 shadow-lg">
          <div className="mb-1.5 flex items-center justify-between gap-4 border-b border-white/10 pb-1 text-[11px] font-bold text-sky-200/90">
            <span className="flex items-center gap-1.5 uppercase tracking-wider">
              <Timer className="h-3.5 w-3.5 text-amber-300" />
              <span>Survival Scoreboard</span>
            </span>
            <span className="font-mono-tabular text-amber-300">
              {hud.elapsedSeconds.toFixed(1)}s
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-1.5 sm:grid sm:grid-cols-2 sm:gap-1.5 lg:flex lg:flex-wrap">
            {hud.players.map((p) => {
              const isLocal = p.id === hud.localPlayerId;
              const isLeader = p.rank === 1;
              return (
                <div
                  key={p.id}
                  className={`flex items-center gap-2 rounded-xl border px-2.5 py-1.5 transition-opacity duration-200 ${
                    !p.alive
                      ? 'border-white/5 bg-black/25 opacity-60'
                      : isLocal
                        ? 'border-[#ffcc00]/45 bg-white/12'
                        : 'border-white/10 bg-white/8'
                  }`}
                >
                  <div className="flex w-4 shrink-0 items-center justify-center">
                    {isLeader ? (
                      <Crown className="h-3.5 w-3.5 text-amber-300" aria-label="Rank 1" />
                    ) : (
                      <span className="font-mono-tabular text-[11px] font-extrabold text-sky-200/80">
                        #{p.rank}
                      </span>
                    )}
                  </div>

                  <CharacterAvatar id={p.avatarId} skinId={p.skinId} size={24} dimmed={!p.alive} />

                  <div className="leading-tight">
                    <div className="flex items-center gap-1.5">
                      <span className="max-w-[76px] truncate text-xs font-bold text-white whitespace-nowrap">
                        {p.shortName}
                      </span>
                      {isLocal && (
                        <span className="text-[10px] font-extrabold text-[#ffcc00]">YOU</span>
                      )}
                      {p.alive && p.inventory.length > 0 && (
                        <span className="font-mono-tabular text-[10px] font-bold text-amber-300">
                          {p.inventory.length}/{MAX_INVENTORY_SLOTS}
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-1.5 text-[11px] font-medium whitespace-nowrap">
                      <span className="font-mono-tabular font-bold text-sky-100">
                        {p.survivalTime.toFixed(1)}s
                      </span>
                      <span
                        className={
                          !p.alive
                            ? 'text-sky-300/75'
                            : p.shieldTimer > 0
                              ? 'text-sky-300'
                              : p.giantTimer > 0
                                ? 'text-purple-300'
                                : p.hiddenInBush
                                  ? 'text-teal-300'
                                  : 'text-emerald-300'
                        }
                      >
                        {!p.alive
                          ? 'Out'
                          : p.shieldTimer > 0
                            ? `Shield ${p.shieldTimer.toFixed(0)}s`
                            : p.giantTimer > 0
                              ? `Titan ${p.giantTimer.toFixed(0)}s`
                              : p.hiddenInBush
                                ? 'Hidden'
                                : 'Alive'}
                      </span>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Top-right: Shrink Timer + Room Code + Audio + Menu */}
        <div className="pointer-events-auto flex items-center gap-2">
          {mode === 'multiplayer' && roomCode && (
            <div className="hidden rounded-2xl border border-white/15 bg-[#052340]/92 px-3.5 py-2 text-right shadow-lg sm:block">
              <div className="text-[10px] font-semibold text-sky-200/75 whitespace-nowrap">Room</div>
              <div className="font-mono-tabular text-sm font-extrabold tracking-widest text-amber-300 whitespace-nowrap">
                {roomCode}
              </div>
            </div>
          )}

          <div
            className={`flex items-center gap-3 rounded-2xl border px-3.5 py-2 shadow-lg transition-colors duration-200 ${
              hud.isWarningActive
                ? 'border-amber-300/60 bg-[#6b1f1a]/95 text-amber-100'
                : 'border-white/15 bg-[#052340]/92 text-white'
            }`}
          >
            <div className="text-right leading-tight">
              <div className="text-[11px] font-semibold text-sky-200/85 whitespace-nowrap">
                {MAP_THEMES[hud.mapId].shortName} · {ringLabel}
              </div>
              <div className="font-mono-tabular text-base font-bold whitespace-nowrap">
                {hud.currentRing >= MAX_RING
                  ? 'Sudden Death'
                  : `Next Shrink: ${hud.shrinkTimer.toFixed(1)}s`}
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={onToggleMute}
            aria-label={muted ? 'Unmute sound effects' : 'Mute sound effects'}
            className="flex h-11 w-11 cursor-pointer items-center justify-center rounded-xl border border-white/15 bg-[#052340]/92 text-white shadow-lg transition-transform duration-150 hover:scale-105 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#ffeb3b] active:scale-95"
          >
            {muted ? <VolumeX className="h-5 w-5" /> : <Volume2 className="h-5 w-5" />}
          </button>

          <button
            type="button"
            onClick={onPause}
            aria-label={mode === 'multiplayer' ? 'Match menu' : 'Pause match'}
            className="flex h-11 w-11 cursor-pointer items-center justify-center rounded-xl border border-white/15 bg-[#052340]/92 text-white shadow-lg transition-transform duration-150 hover:scale-105 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#ffeb3b] active:scale-95"
          >
            <Pause className="h-5 w-5" />
          </button>
        </div>
      </div>

      {/* Bottom Perimeter Controls & 2-Slot Power Inventory */}
      <div className="flex items-end justify-between gap-3">
        {/* Touch / Pointer Virtual D-Pad on mobile */}
        <div className="pointer-events-auto md:hidden">
          <div
            ref={stickRef}
            onPointerDown={handleStickPointerDown}
            onPointerMove={handleStickPointerMove}
            onPointerUp={handleStickPointerUp}
            onPointerCancel={handleStickPointerUp}
            aria-label="Movement joystick"
            className="relative flex h-24 w-24 touch-none items-center justify-center rounded-full border-2 border-white/25 bg-[#052340]/85 shadow-lg"
          >
            <div
              style={{
                transform: `translate(${knobOffset.x}px, ${knobOffset.y}px)`,
              }}
              className="h-10 w-10 rounded-full bg-[#ffcc00] shadow-md"
            />
          </div>
        </div>

        {/* Center Action + 2-Slot Inventory Cluster */}
        <div className="pointer-events-auto mx-auto flex flex-wrap items-center justify-center gap-2.5">
          {/* 2-Slot Power Inventory */}
          <div className="flex items-center gap-2 rounded-2xl border border-white/15 bg-[#052340]/92 p-1.5 shadow-lg">
            {[0, 1].map((slotIdx) => {
              const powerType = localPlayer?.inventory[slotIdx];
              const def = powerType ? POWERS[powerType] : null;
              const disabled = !localPlayer?.alive || !def;

              return (
                <button
                  key={slotIdx}
                  type="button"
                  disabled={disabled}
                  onClick={() => onUsePower(slotIdx)}
                  title={def ? `${def.name}: ${def.description}` : `Power Slot ${slotIdx + 1} (Max 2)`}
                  className={`flex h-11 min-w-[122px] items-center gap-2 rounded-xl px-3 text-left transition-transform duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#ffeb3b] ${
                    def && localPlayer?.alive
                      ? 'cursor-pointer border border-white/25 bg-white/12 text-white hover:-translate-y-0.5 hover:bg-white/18 active:translate-y-0.5'
                      : 'cursor-default border border-white/10 bg-black/25 text-sky-200/55'
                  }`}
                >
                  {def ? (
                    <>
                      <PowerIcon type={def.type} size={22} />
                      <div className="leading-tight">
                        <div className="text-xs font-bold text-white whitespace-nowrap">
                          {def.shortName}
                        </div>
                        <div className="font-mono-tabular text-[10px] font-semibold text-amber-300 whitespace-nowrap">
                          Press {slotKeyLabels[slotIdx]}
                        </div>
                      </div>
                    </>
                  ) : (
                    <div className="leading-tight">
                      <div className="text-xs font-semibold whitespace-nowrap">Slot {slotIdx + 1}</div>
                      <div className="font-mono-tabular text-[10px] whitespace-nowrap">
                        {slotKeyLabels[slotIdx]} · Empty
                      </div>
                    </div>
                  )}
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={onDash}
            disabled={!localPlayer?.alive}
            className={`font-display relative flex h-12 min-w-[164px] cursor-pointer items-center justify-center gap-2 overflow-hidden whitespace-nowrap rounded-xl px-4 text-sm font-extrabold transition-transform duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white active:translate-y-0.5 disabled:cursor-not-allowed disabled:opacity-50 ${
              dashReady
                ? 'bg-[#ffcc00] text-[#172536] shadow-[0_4px_0_#b38600]'
                : 'border border-white/20 bg-[#052340]/92 text-sky-100'
            }`}
          >
            {!dashReady && localPlayer?.alive && (
              <span
                className="absolute inset-y-0 left-0 bg-sky-400/25 transition-[width] duration-75"
                style={{ width: `${dashProgress}%` }}
                aria-hidden="true"
              />
            )}
            <Zap className="relative z-10 h-4 w-4" />
            <span className="relative z-10 font-mono-tabular">
              {!localPlayer?.alive
                ? 'Eliminated'
                : dashReady
                  ? 'Dash (Space)'
                  : `Dash ${localPlayer.dashCooldown.toFixed(1)}s`}
            </span>
          </button>

          {(mode === 'single' || isHost) && (
            <button
              type="button"
              onClick={onRestart}
              className="font-display flex h-12 cursor-pointer items-center gap-2 whitespace-nowrap rounded-xl border border-white/20 bg-[#052340]/92 px-4 text-sm font-bold text-white shadow-lg transition-colors duration-150 hover:bg-[#09345c] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#ffeb3b] active:translate-y-0.5"
            >
              <RotateCcw className="h-4 w-4" />
              <span>Restart</span>
            </button>
          )}
        </div>

        <div className="w-24 md:hidden" aria-hidden="true" />
      </div>
    </div>
  );
}
