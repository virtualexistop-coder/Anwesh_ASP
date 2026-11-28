import {
  CharacterId,
  ClientWsMessage,
  LobbyState,
  MapId,
  NetMatchSnapshot,
  ServerWsMessage,
  SkinId,
} from './types';

export interface MultiplayerCallbacks {
  onLobbyChange: (lobby: LobbyState | null, yourClientId: string | null, yourCharacterId: CharacterId | null) => void;
  onMatchStarted: (lobby: LobbyState, snapshot: NetMatchSnapshot) => void;
  onMatchSnapshot: (snapshot: NetMatchSnapshot) => void;
  onReturnedToLobby: (lobby: LobbyState) => void;
  onError: (message: string) => void;
  onConnectionChange: (connected: boolean) => void;
}

export class MultiplayerClient {
  private ws: WebSocket | null = null;
  private callbacks: MultiplayerCallbacks;
  private clientId: string | null = null;
  private characterId: CharacterId | null = null;
  private pendingActions: ClientWsMessage[] = [];
  private closedByUser = false;

  constructor(callbacks: MultiplayerCallbacks) {
    this.callbacks = callbacks;
  }

  public connect(): void {
    if (this.ws && (this.ws.readyState === WebSocket.OPEN || this.ws.readyState === WebSocket.CONNECTING)) {
      return;
    }
    this.closedByUser = false;
    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const wsUrl = `${protocol}//${window.location.host}/ws`;
    const ws = new WebSocket(wsUrl);
    this.ws = ws;

    ws.addEventListener('open', () => {
      this.callbacks.onConnectionChange(true);
      while (this.pendingActions.length > 0) {
        const msg = this.pendingActions.shift();
        if (msg) this.send(msg);
      }
    });

    ws.addEventListener('message', (event) => {
      try {
        const msg = JSON.parse(String(event.data)) as ServerWsMessage;
        this.handleMessage(msg);
      } catch {
        // Ignore malformed payloads
      }
    });

    ws.addEventListener('close', () => {
      this.callbacks.onConnectionChange(false);
      this.ws = null;
      if (!this.closedByUser) {
        this.callbacks.onError('Disconnected from game server.');
      }
    });

    ws.addEventListener('error', () => {
      this.callbacks.onConnectionChange(false);
    });
  }

  public disconnect(): void {
    this.closedByUser = true;
    this.pendingActions = [];
    if (this.ws) {
      if (this.ws.readyState === WebSocket.OPEN) {
        this.send({ type: 'leave_room' });
      }
      this.ws.close();
      this.ws = null;
    }
    this.clientId = null;
    this.characterId = null;
  }

  public createRoom(
    nickname: string,
    mapId?: MapId,
    avatarId?: CharacterId,
    skinId?: SkinId
  ): void {
    this.connect();
    this.sendOrQueue({ type: 'create_room', nickname, mapId, avatarId, skinId });
  }

  public joinRoom(
    roomCode: string,
    nickname: string,
    avatarId?: CharacterId,
    skinId?: SkinId
  ): void {
    this.connect();
    this.sendOrQueue({
      type: 'join_room',
      roomCode: roomCode.trim().toUpperCase(),
      nickname,
      avatarId,
      skinId,
    });
  }

  public setFillBots(fillBots: boolean): void {
    this.send({ type: 'set_fill_bots', fillBots });
  }

  public selectAvatar(avatarId: CharacterId, skinId?: SkinId): void {
    this.send({ type: 'select_avatar', avatarId, skinId });
  }

  public selectMap(mapId: MapId): void {
    this.send({ type: 'select_map', mapId });
  }

  public startMatch(): void {
    this.send({ type: 'start_match' });
  }

  public restartMatch(): void {
    this.send({ type: 'restart_match' });
  }

  public backToLobby(): void {
    this.send({ type: 'back_to_lobby' });
  }

  public leaveRoom(): void {
    this.send({ type: 'leave_room' });
    this.callbacks.onLobbyChange(null, this.clientId, null);
  }

  public sendInput(ix: number, iy: number): void {
    this.send({ type: 'player_input', ix, iy });
  }

  public sendDash(): void {
    this.send({ type: 'player_dash' });
  }

  public sendUsePower(slotIndex: number): void {
    this.send({ type: 'player_use_power', slotIndex });
  }

  private sendOrQueue(msg: ClientWsMessage): void {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.send(msg);
    } else {
      this.pendingActions.push(msg);
    }
  }

  private send(msg: ClientWsMessage): void {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify(msg));
    }
  }

  private handleMessage(msg: ServerWsMessage): void {
    switch (msg.type) {
      case 'connected':
        this.clientId = msg.clientId;
        break;
      case 'room_joined':
        this.clientId = msg.yourClientId;
        this.characterId = msg.yourCharacterId;
        this.callbacks.onLobbyChange(msg.lobby, msg.yourClientId, msg.yourCharacterId);
        break;
      case 'lobby_state':
        this.callbacks.onLobbyChange(msg.lobby, this.clientId, this.characterId);
        break;
      case 'match_started':
        this.callbacks.onMatchStarted(msg.lobby, msg.snapshot);
        break;
      case 'match_state':
        this.callbacks.onMatchSnapshot(msg.snapshot);
        break;
      case 'returned_to_lobby':
        this.callbacks.onReturnedToLobby(msg.lobby);
        break;
      case 'error':
        this.callbacks.onError(msg.message);
        break;
    }
  }
}
