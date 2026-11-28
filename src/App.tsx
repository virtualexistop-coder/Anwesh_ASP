import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { GameHud } from './components/GameHud';
import { GameModal } from './components/GameModal';
import { MultiplayerPanel } from './components/MultiplayerPanel';
import { TitleScreen } from './components/TitleScreen';
import { VictoryConfetti } from './components/VictoryConfetti';
import { BumperIslandEngine } from './game/engine';
import { MultiplayerClient } from './game/multiplayerClient';
import { sfx } from './game/sfx';
import {
  PlayerProgress,
  SkinDefinition,
  getSkinDef,
  isSkinUnlocked,
  loadProgress,
  recordMatchResult,
  saveProgress,
} from './game/skins';
import type {
  CharacterId,
  GameState,
  HudSnapshot,
  LobbyState,
  MapId,
  NetMatchSnapshot,
  PlayMode,
  SkinId,
} from './game/types';
import { ROSTER, SHRINK_INTERVAL } from './game/types';

function createInitialHud(
  localPlayerId: CharacterId = 'player',
  mapId: MapId = 'beach',
  localCharacterId: CharacterId = 'player',
  localSkinId: SkinId = 'default'
): HudSnapshot {
  const humanEntry = ROSTER.find((r) => r.id === localCharacterId) ?? ROSTER[0];
  const botEntries = ROSTER.filter((r) => r.id !== humanEntry.id);
  const lineup = [
    { id: localPlayerId, avatar: humanEntry, skinId: localSkinId, isBot: false },
    ...botEntries.map((bot, idx) => ({
      id: (`bot${idx + 1}`) as CharacterId,
      avatar: bot,
      skinId: 'default' as SkinId,
      isBot: true,
    })),
  ];

  return {
    localPlayerId,
    mapId,
    shrinkTimer: SHRINK_INTERVAL,
    currentRing: 1,
    isWarningActive: false,
    elapsedSeconds: 0,
    nextPowerDropIn: 4.0,
    localPowersUsed: 0,
    players: lineup.map((entry, idx) => ({
      id: entry.id,
      avatarId: entry.avatar.id,
      skinId: entry.skinId,
      name: entry.isBot ? `${entry.avatar.shortName} (Bot)` : `${entry.avatar.shortName} (You)`,
      shortName: entry.avatar.shortName,
      color: entry.avatar.color,
      isBot: entry.isBot,
      alive: true,
      survivalTime: 0,
      rank: idx + 1,
      dashCooldown: 0,
      dashMaxCooldown: 1.6,
      bumpsLanded: 0,
      inventory: [],
      shieldTimer: 0,
      giantTimer: 0,
      rocketTimer: 0,
      hiddenInBush: false,
    })),
    winnerId: null,
    winnerAvatarId: null,
    winnerSkinId: null,
    winnerName: null,
    isDraw: false,
    resultText: '',
  };
}

export default function App() {
  const initialRoomParam = useMemo(() => {
    const params = new URLSearchParams(window.location.search);
    return (params.get('room') ?? '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 8);
  }, []);

  const [gameState, setGameState] = useState<GameState>(
    initialRoomParam ? 'MULTIPLAYER_HUB' : 'TITLE_MENU'
  );
  const [playMode, setPlayMode] = useState<PlayMode>('single');
  const [selectedMapId, setSelectedMapId] = useState<MapId>('beach');
  const [muted, setMuted] = useState(false);
  const [progress, setProgress] = useState<PlayerProgress>(() => loadProgress());
  const [newlyUnlockedSkins, setNewlyUnlockedSkins] = useState<SkinDefinition[]>([]);
  const [hud, setHud] = useState<HudSnapshot>(() => {
    const initialProgress = loadProgress();
    return createInitialHud(
      'player',
      'beach',
      initialProgress.selectedCharacterId,
      initialProgress.selectedSkins[initialProgress.selectedCharacterId]
    );
  });

  const [lobby, setLobby] = useState<LobbyState | null>(null);
  const [yourClientId, setYourClientId] = useState<string | null>(null);
  const [yourCharacterId, setYourCharacterId] = useState<CharacterId>('player');
  const [mpError, setMpError] = useState<string | null>(null);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const engineRef = useRef<BumperIslandEngine | null>(null);
  const mpClientRef = useRef<MultiplayerClient | null>(null);
  const pendingNetSnapshotRef = useRef<NetMatchSnapshot | null>(null);
  const gameStateRef = useRef<GameState>(gameState);
  const playModeRef = useRef<PlayMode>(playMode);
  const selectedMapIdRef = useRef<MapId>(selectedMapId);
  const lobbyMapIdRef = useRef<MapId | undefined>(lobby?.mapId);
  const progressRef = useRef<PlayerProgress>(progress);
  const recordedMatchRef = useRef(false);

  useEffect(() => {
    gameStateRef.current = gameState;
  }, [gameState]);

  useEffect(() => {
    playModeRef.current = playMode;
  }, [playMode]);

  useEffect(() => {
    selectedMapIdRef.current = selectedMapId;
  }, [selectedMapId]);

  useEffect(() => {
    lobbyMapIdRef.current = lobby?.mapId;
  }, [lobby?.mapId]);

  useEffect(() => {
    progressRef.current = progress;
  }, [progress]);

  const handleSelectCharacterAndSkin = useCallback(
    (characterId: CharacterId, skinId: SkinId) => {
      const currentProgress = progressRef.current;
      const skinDef = getSkinDef(characterId, skinId);
      const targetSkin: SkinId = isSkinUnlocked(skinDef, currentProgress)
        ? skinDef.id
        : currentProgress.selectedSkins[characterId] ?? 'default';

      setProgress((prev) => {
        const next: PlayerProgress = {
          ...prev,
          selectedCharacterId: characterId,
          selectedSkins: {
            ...prev.selectedSkins,
            [characterId]: targetSkin,
          },
        };
        saveProgress(next);
        progressRef.current = next;
        return next;
      });

      if (mpClientRef.current && lobby) {
        mpClientRef.current.selectAvatar(characterId, targetSkin);
      }
    },
    [lobby]
  );

  const ensureMpClient = useCallback((): MultiplayerClient => {
    if (mpClientRef.current) return mpClientRef.current;

    const client = new MultiplayerClient({
      onLobbyChange: (nextLobby, clientId, charId) => {
        setLobby(nextLobby);
        if (clientId) setYourClientId(clientId);
        if (charId) setYourCharacterId(charId);
        setMpError(null);
      },
      onMatchStarted: (nextLobby, snapshot) => {
        sfx.unlock();
        recordedMatchRef.current = false;
        setNewlyUnlockedSkins([]);
        setLobby(nextLobby);
        setPlayMode('multiplayer');
        pendingNetSnapshotRef.current = snapshot;
        setGameState('PLAYING');
        if (engineRef.current) {
          engineRef.current.applyServerSnapshot(snapshot);
          pendingNetSnapshotRef.current = null;
        }
      },
      onMatchSnapshot: (snapshot) => {
        if (engineRef.current) {
          engineRef.current.applyServerSnapshot(snapshot);
        } else {
          pendingNetSnapshotRef.current = snapshot;
        }
      },
      onReturnedToLobby: (nextLobby) => {
        setLobby(nextLobby);
        pendingNetSnapshotRef.current = null;
        setNewlyUnlockedSkins([]);
        setGameState('MULTIPLAYER_HUB');
      },
      onError: (message) => {
        setMpError(message);
      },
      onConnectionChange: () => {},
    });

    mpClientRef.current = client;
    return client;
  }, []);

  useEffect(() => {
    if (initialRoomParam) {
      ensureMpClient().connect();
    }
    return () => {
      mpClientRef.current?.disconnect();
      mpClientRef.current = null;
    };
  }, [ensureMpClient, initialRoomParam]);

  const handleToggleMute = useCallback(() => {
    setMuted((prev) => {
      const next = !prev;
      sfx.setMuted(next);
      return next;
    });
  }, []);

  const handleStartSinglePlayer = useCallback(() => {
    sfx.unlock();
    recordedMatchRef.current = false;
    setNewlyUnlockedSkins([]);
    const p = progressRef.current;
    const charId = p.selectedCharacterId;
    const skinId = p.selectedSkins[charId] ?? 'default';
    setPlayMode('single');
    setYourCharacterId('player');
    setHud(createInitialHud('player', selectedMapIdRef.current, charId, skinId));
    setGameState('PLAYING');
  }, []);

  const handleOpenMultiplayer = useCallback(() => {
    sfx.unlock();
    setMpError(null);
    ensureMpClient().connect();
    setGameState('MULTIPLAYER_HUB');
  }, [ensureMpClient]);

  const handleRestartMatch = useCallback(() => {
    sfx.unlock();
    recordedMatchRef.current = false;
    setNewlyUnlockedSkins([]);
    if (playModeRef.current === 'multiplayer') {
      mpClientRef.current?.restartMatch();
      return;
    }
    const p = progressRef.current;
    const charId = p.selectedCharacterId;
    const skinId = p.selectedSkins[charId] ?? 'default';
    if (engineRef.current) {
      engineRef.current.initGame(selectedMapIdRef.current, charId, skinId);
      engineRef.current.setPaused(false);
    }
    setGameState('PLAYING');
  }, []);

  const handlePauseToggle = useCallback(() => {
    setGameState((prev) => {
      if (prev === 'PLAYING') {
        if (playModeRef.current === 'single') {
          engineRef.current?.setPaused(true);
        }
        return 'PAUSED';
      }
      if (prev === 'PAUSED') {
        if (playModeRef.current === 'single') {
          engineRef.current?.setPaused(false);
        }
        return 'PLAYING';
      }
      return prev;
    });
  }, []);

  const handleReturnToTitle = useCallback(() => {
    engineRef.current?.destroy();
    engineRef.current = null;
    if (playModeRef.current === 'multiplayer') {
      mpClientRef.current?.leaveRoom();
      setLobby(null);
    }
    setNewlyUnlockedSkins([]);
    setPlayMode('single');
    setGameState('TITLE_MENU');
  }, []);

  const handleBackToLobby = useCallback(() => {
    setNewlyUnlockedSkins([]);
    mpClientRef.current?.backToLobby();
  }, []);

  // Keyboard shortcuts for Title Menu, Single Player Restart & Game Over
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.repeat) return;
      const state = gameStateRef.current;

      if (state === 'TITLE_MENU' && (e.code === 'Enter' || e.code === 'Space')) {
        if (document.querySelector('[role="dialog"]')) return;
        e.preventDefault();
        handleStartSinglePlayer();
      } else if (
        state === 'GAME_OVER' &&
        playModeRef.current === 'single' &&
        (e.code === 'Enter' || e.code === 'Space')
      ) {
        e.preventDefault();
        handleRestartMatch();
      } else if (state === 'PLAYING' && playModeRef.current === 'single' && e.code === 'KeyR') {
        e.preventDefault();
        handleRestartMatch();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleStartSinglePlayer, handleRestartMatch]);

  const onPauseToggleRef = useRef(handlePauseToggle);
  useEffect(() => {
    onPauseToggleRef.current = handlePauseToggle;
  }, [handlePauseToggle]);

  const inArena = gameState === 'PLAYING' || gameState === 'PAUSED' || gameState === 'GAME_OVER';

  // Mount / unmount isolated 60fps canvas engine when entering/exiting the arena
  useEffect(() => {
    if (!inArena || !canvasRef.current) return;

    const currentProgress = progressRef.current;
    const localCharId = currentProgress.selectedCharacterId;
    const localSkinId = currentProgress.selectedSkins[localCharId] ?? 'default';

    const engine = new BumperIslandEngine(canvasRef.current, {
      mode: playMode,
      localPlayerId: playMode === 'multiplayer' ? yourCharacterId : 'player',
      localCharacterId: localCharId,
      localSkinId,
      mapId:
        playMode === 'multiplayer'
          ? (lobbyMapIdRef.current ?? selectedMapIdRef.current)
          : selectedMapIdRef.current,
      onHudUpdate: (snapshot) => setHud(snapshot),
      onGameOver: (snapshot) => {
        setHud(snapshot);
        if (!recordedMatchRef.current) {
          recordedMatchRef.current = true;
          const localStats = snapshot.players.find((p) => p.id === snapshot.localPlayerId);
          const playedCharId = localStats?.avatarId ?? progressRef.current.selectedCharacterId;
          const playedSkinId =
            localStats?.skinId ?? progressRef.current.selectedSkins[playedCharId] ?? 'default';
          const { nextProgress, newlyUnlocked } = recordMatchResult(progressRef.current, {
            won: !snapshot.isDraw && snapshot.winnerId === snapshot.localPlayerId,
            bumps: localStats?.bumpsLanded ?? 0,
            powersUsed: snapshot.localPowersUsed,
            characterId: playedCharId,
            skinId: playedSkinId,
            mode: playModeRef.current,
            mapId: snapshot.mapId,
            rank: localStats?.rank ?? 1,
            survivalTime: localStats?.survivalTime ?? snapshot.elapsedSeconds,
            isDraw: snapshot.isDraw,
          });
          progressRef.current = nextProgress;
          setProgress(nextProgress);
          setNewlyUnlockedSkins(newlyUnlocked);
        }
        setGameState('GAME_OVER');
      },
      onPauseToggle: () => {
        onPauseToggleRef.current();
      },
      onSendInput: (ix, iy) => mpClientRef.current?.sendInput(ix, iy),
      onSendDash: () => mpClientRef.current?.sendDash(),
      onSendUsePower: (slotIndex) => mpClientRef.current?.sendUsePower(slotIndex),
    });
    engineRef.current = engine;

    if (playMode === 'multiplayer' && pendingNetSnapshotRef.current) {
      engine.applyServerSnapshot(pendingNetSnapshotRef.current);
      pendingNetSnapshotRef.current = null;
    }

    return () => {
      engine.destroy();
      engineRef.current = null;
    };
  }, [inArena, playMode, yourCharacterId]);

  const isHost = Boolean(lobby && yourClientId && lobby.hostClientId === yourClientId);

  if (gameState === 'TITLE_MENU') {
    return (
      <TitleScreen
        muted={muted}
        selectedMapId={selectedMapId}
        progress={progress}
        onSelectMap={setSelectedMapId}
        onSelectCharacterAndSkin={handleSelectCharacterAndSkin}
        onToggleMute={handleToggleMute}
        onStartSinglePlayer={handleStartSinglePlayer}
        onOpenMultiplayer={handleOpenMultiplayer}
      />
    );
  }

  if (gameState === 'MULTIPLAYER_HUB') {
    const activeChar = progress.selectedCharacterId;
    const activeSkin = progress.selectedSkins[activeChar] ?? 'default';

    return (
      <MultiplayerPanel
        lobby={lobby}
        yourClientId={yourClientId}
        initialRoomCode={initialRoomParam}
        errorMessage={mpError}
        progress={progress}
        onClearError={() => setMpError(null)}
        onCreateRoom={(nickname) =>
          ensureMpClient().createRoom(nickname, selectedMapId, activeChar, activeSkin)
        }
        onJoinRoom={(code, nickname) =>
          ensureMpClient().joinRoom(code, nickname, activeChar, activeSkin)
        }
        onSelectCharacterAndSkin={handleSelectCharacterAndSkin}
        onSelectMap={(mapId) => mpClientRef.current?.selectMap(mapId)}
        onSetFillBots={(fill) => mpClientRef.current?.setFillBots(fill)}
        onStartMatch={() => mpClientRef.current?.startMatch()}
        onLeaveRoom={() => mpClientRef.current?.leaveRoom()}
        onBackToTitle={() => setGameState('TITLE_MENU')}
      />
    );
  }

  return (
    <main className="relative flex h-dvh w-screen items-center justify-center overflow-hidden bg-gradient-to-b from-[#0a5a96] via-[#063a66] to-[#042342]">
      {/* Isolated Canvas Container */}
      <div className="relative flex items-center justify-center p-2 sm:p-4">
        <canvas
          ref={canvasRef}
          aria-label="Bumper Island arena"
          className="aspect-square max-h-[min(76dvh,760px)] max-w-[min(94vw,760px)] rounded-2xl border-[5px] border-white/90 bg-[#075a94] shadow-[0_20px_50px_rgba(0,0,0,0.5)]"
        />
      </div>

      {/* Unobtrusive Perimeter HUD */}
      <GameHud
        mode={playMode}
        roomCode={lobby?.roomCode}
        isHost={isHost}
        hud={hud}
        muted={muted}
        onToggleMute={handleToggleMute}
        onPause={handlePauseToggle}
        onDash={() => engineRef.current?.triggerPlayerDash()}
        onRestart={handleRestartMatch}
        onUsePower={(slotIdx) => engineRef.current?.usePlayerPowerSlot(slotIdx)}
        onVirtualMove={(dx, dy) => engineRef.current?.setVirtualMove(dx, dy)}
      />

      {/* Pause / Game Over Modal */}
      {(gameState === 'PAUSED' || gameState === 'GAME_OVER') && (
        <GameModal
          mode={playMode}
          isHost={isHost}
          gameState={gameState}
          hud={hud}
          newlyUnlockedSkins={newlyUnlockedSkins}
          onResume={handlePauseToggle}
          onPlayAgain={handleRestartMatch}
          onBackToLobby={handleBackToLobby}
          onReturnToTitle={handleReturnToTitle}
        />
      )}

      {/* Victory Fireworks & Confetti Celebration */}
      <VictoryConfetti active={gameState === 'GAME_OVER' && !hud.isDraw && hud.winnerId !== null} />
    </main>
  );
}
