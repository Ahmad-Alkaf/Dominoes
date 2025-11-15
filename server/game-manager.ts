import { WebSocket } from "ws";
import {
  Room,
  Player,
  DominoTile,
  PlacedTile,
  createDominoSet,
  shuffleArray,
  generateRoomId,
  WSMessage,
  calculateScore,
} from "@shared/dominoes";

export class GameManager {
  private rooms: Map<string, Room> = new Map();
  private playerConnections: Map<string, WebSocket> = new Map();
  private playerToRoom: Map<string, string> = new Map();

  // Create a new room
  createRoom(playerName: string, roomType: "public" | "private"): { room: Room; playerId: string } {
    const roomId = generateRoomId();
    const playerId = this.generatePlayerId();
    
    const player: Player = {
      id: playerId,
      name: playerName,
      isLeader: true,
      isReady: false,
      roundScore: 0,
      matchScore: 0,
    };

    const room: Room = {
      id: roomId,
      type: roomType,
      players: [player],
      gameState: "waiting",
      tiles: createDominoSet(),
      placedTiles: [],
      playerHands: {},
      leftEnd: -1,
      rightEnd: -1,
      teamMode: false,
      createdAt: Date.now(),
      currentRound: 0,
      maxRounds: 3,
      reactions: {},
    };

    this.rooms.set(roomId, room);
    this.playerToRoom.set(playerId, roomId);

    console.log(`Room created: ${roomId} (${roomType}) by ${playerName}`);
    return { room, playerId };
  }

  // Join an existing room
  joinRoom(roomId: string, playerName: string): { room: Room; playerId: string } | null {
    const room = this.rooms.get(roomId);
    
    if (!room) {
      throw new Error("Room not found");
    }

    if (room.players.length >= 4) {
      throw new Error("Room is full");
    }

    if (room.gameState !== "waiting") {
      throw new Error("Game already started");
    }

    const playerId = this.generatePlayerId();
    const player: Player = {
      id: playerId,
      name: playerName,
      isLeader: false,
      isReady: false,
      roundScore: 0,
      matchScore: 0,
    };

    room.players.push(player);
    this.playerToRoom.set(playerId, roomId);

    console.log(`Player ${playerName} joined room ${roomId}`);
    this.broadcastToRoom(roomId, {
      type: "player_joined",
      roomId,
      data: { player, room },
    });

    return { room, playerId };
  }

  // Get list of public rooms
  getPublicRooms(): Room[] {
    return Array.from(this.rooms.values())
      .filter(room => room.type === "public" && room.gameState === "waiting")
      .sort((a, b) => b.createdAt - a.createdAt);
  }

  // Get room by ID
  getRoom(roomId: string): Room | undefined {
    return this.rooms.get(roomId);
  }

  // Set player ready status
  setPlayerReady(roomId: string, playerId: string, ready: boolean): void {
    const room = this.rooms.get(roomId);
    if (!room) return;

    const player = room.players.find(p => p.id === playerId);
    if (player) {
      player.isReady = ready;
      this.broadcastToRoom(roomId, {
        type: "player_ready",
        roomId,
        data: { playerId, ready, room },
      });
    }
  }

  // Assign teams
  assignTeams(roomId: string, playerId: string, teams: Record<string, "1" | "2">, shuffle: boolean = false): void {
    const room = this.rooms.get(roomId);
    if (!room) return;

    const player = room.players.find(p => p.id === playerId);
    if (!player || !player.isLeader) {
      throw new Error("Only the leader can assign teams");
    }

    if (room.players.length !== 4) {
      throw new Error("Need 4 players for teams");
    }

    room.teamMode = true;

    if (shuffle) {
      // Randomly assign teams
      const shuffledPlayers = shuffleArray([...room.players]);
      shuffledPlayers.forEach((p, idx) => {
        p.team = (idx < 2 ? 1 : 2) as 1 | 2;
      });
    } else {
      // Assign based on provided teams
      Object.entries(teams).forEach(([pId, team]) => {
        const p = room.players.find(pl => pl.id === pId);
        if (p) {
          p.team = parseInt(team) as 1 | 2;
        }
      });
    }

    this.broadcastToRoom(roomId, {
      type: "team_assigned",
      roomId,
      data: { room },
    });
  }

  // Start the game
  startGame(roomId: string, playerId: string): void {
    const room = this.rooms.get(roomId);
    if (!room) return;

    const player = room.players.find(p => p.id === playerId);
    if (!player || !player.isLeader) {
      throw new Error("Only the leader can start the game");
    }

    if (room.players.length < 2) {
      throw new Error("Need at least 2 players to start");
    }

    // Check if all players are ready (except leader can start anytime with 4 players)
    if (room.players.length === 4) {
      // Leader can force start with 4 players
    } else {
      const allReady = room.players.every(p => p.isReady || p.isLeader);
      if (!allReady) {
        throw new Error("All players must be ready");
      }
    }

    // Distribute tiles
    this.distributeTiles(room);

    // Find who has 6-6 and set as first player
    let firstPlayer: string | undefined;
    for (const [pId, tiles] of Object.entries(room.playerHands)) {
      if (tiles.some(t => t.left === 6 && t.right === 6)) {
        firstPlayer = pId;
        break;
      }
    }

    room.gameState = "playing";
    room.currentTurn = firstPlayer || room.players[0].id;

    console.log(`Game started in room ${roomId}`);
    this.broadcastToRoom(roomId, {
      type: "game_started",
      roomId,
      data: { room },
    });
  }

  // Distribute tiles to players
  private distributeTiles(room: Room): void {
    const shuffledTiles = shuffleArray([...room.tiles]);
    const tilesPerPlayer = Math.floor(28 / room.players.length);
    
    room.players.forEach((player, idx) => {
      const start = idx * tilesPerPlayer;
      const end = start + tilesPerPlayer;
      const playerTiles = shuffledTiles.slice(start, end).map(t => ({
        ...t,
        playerId: player.id,
      }));
      room.playerHands[player.id] = playerTiles;
    });
  }

  // Place a tile on the board
  placeTile(roomId: string, playerId: string, tileId: string, side: "left" | "right"): void {
    const room = this.rooms.get(roomId);
    if (!room) return;

    if (room.gameState !== "playing") {
      throw new Error("Game is not in progress");
    }

    if (room.currentTurn !== playerId) {
      throw new Error("Not your turn");
    }

    const playerHand = room.playerHands[playerId];
    const tileIndex = playerHand.findIndex(t => t.id === tileId);
    
    if (tileIndex === -1) {
      throw new Error("Tile not in hand");
    }

    const tile = playerHand[tileIndex];

    // Validate and place tile
    if (room.placedTiles.length === 0) {
      // First tile (should be 6-6)
      room.placedTiles.push({
        tile,
        position: 0,
        side: "left",
        rotation: 0,
      });
      room.leftEnd = tile.left;
      room.rightEnd = tile.right;
    } else {
      // Check if tile can be placed
      const targetEnd = side === "left" ? room.leftEnd : room.rightEnd;
      let validPlacement = false;
      let tileToPlace = { ...tile };

      if (tile.left === targetEnd) {
        validPlacement = true;
        if (side === "left") {
          room.leftEnd = tile.right;
        } else {
          room.rightEnd = tile.right;
        }
      } else if (tile.right === targetEnd) {
        validPlacement = true;
        // Flip the tile
        [tileToPlace.left, tileToPlace.right] = [tileToPlace.right, tileToPlace.left];
        if (side === "left") {
          room.leftEnd = tileToPlace.right;
        } else {
          room.rightEnd = tileToPlace.right;
        }
      }

      if (!validPlacement) {
        throw new Error("Invalid tile placement");
      }

      const position = side === "left" 
        ? Math.min(...room.placedTiles.map(t => t.position)) - 1
        : Math.max(...room.placedTiles.map(t => t.position)) + 1;

      room.placedTiles.push({
        tile: tileToPlace,
        position,
        side,
        rotation: 0,
      });
    }

    // Remove tile from player's hand
    playerHand.splice(tileIndex, 1);

    // Check for win
    if (playerHand.length === 0) {
      this.completeRound(room, playerId);
      return;
    }

    // Move to next player
    const currentPlayerIndex = room.players.findIndex(p => p.id === playerId);
    const nextPlayerIndex = (currentPlayerIndex + 1) % room.players.length;
    room.currentTurn = room.players[nextPlayerIndex].id;

    this.broadcastToRoom(roomId, {
      type: "tile_placed",
      roomId,
      data: { playerId, tileId, side, room },
    });

    this.broadcastToRoom(roomId, {
      type: "turn_changed",
      roomId,
      data: { currentTurn: room.currentTurn, room },
    });
  }

  // Handle player disconnect
  handleDisconnect(playerId: string): void {
    const roomId = this.playerToRoom.get(playerId);
    if (!roomId) return;

    const room = this.rooms.get(roomId);
    if (!room) return;

    // Remove player from room
    room.players = room.players.filter(p => p.id !== playerId);

    // If room is empty or leader left, delete room
    if (room.players.length === 0 || room.gameState === "waiting") {
      this.rooms.delete(roomId);
      console.log(`Room ${roomId} deleted`);
    } else {
      // Assign new leader if needed
      const hasLeader = room.players.some(p => p.isLeader);
      if (!hasLeader && room.players.length > 0) {
        room.players[0].isLeader = true;
      }

      this.broadcastToRoom(roomId, {
        type: "player_left",
        roomId,
        data: { playerId, room },
      });
    }

    this.playerConnections.delete(playerId);
    this.playerToRoom.delete(playerId);
  }

  // Register WebSocket connection
  registerConnection(playerId: string, ws: WebSocket): void {
    this.playerConnections.set(playerId, ws);
  }

  // Broadcast message to all players in a room
  broadcastToRoom(roomId: string, message: WSMessage): void {
    const room = this.rooms.get(roomId);
    if (!room) return;

    room.players.forEach(player => {
      const ws = this.playerConnections.get(player.id);
      if (ws && ws.readyState === WebSocket.OPEN) {
        ws.send(JSON.stringify(message));
      }
    });
  }

  // Send message to specific player
  sendToPlayer(playerId: string, message: WSMessage): void {
    const ws = this.playerConnections.get(playerId);
    if (ws && ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify(message));
    }
  }

  // Complete a round and calculate scores
  private completeRound(room: Room, winnerId: string): void {
    room.gameState = "finished";
    room.winner = winnerId;
    
    // Calculate scores - winner gets points from all opponents' remaining tiles
    let totalScore = 0;
    
    if (room.teamMode) {
      // Team mode: winner's team gets points from opposing team
      const winnerPlayer = room.players.find(p => p.id === winnerId);
      const winnerTeam = winnerPlayer?.team;
      
      room.players.forEach(player => {
        if (player.team !== winnerTeam) {
          const score = calculateScore(room.playerHands[player.id] || []);
          totalScore += score;
        }
      });
      
      // Award score to all team members
      room.players.forEach(player => {
        if (player.team === winnerTeam) {
          player.roundScore = totalScore;
          player.matchScore += totalScore;
        }
      });
    } else {
      // Individual mode: winner gets points from all opponents
      room.players.forEach(player => {
        if (player.id !== winnerId) {
          const score = calculateScore(room.playerHands[player.id] || []);
          totalScore += score;
        }
      });
      
      const winner = room.players.find(p => p.id === winnerId);
      if (winner) {
        winner.roundScore = totalScore;
        winner.matchScore += totalScore;
      }
    }
    
    room.currentRound++;
    
    // Check if match is over
    const matchOver = room.maxRounds > 0 && room.currentRound >= room.maxRounds;
    
    if (matchOver) {
      this.broadcastToRoom(room.id, {
        type: "match_ended",
        roomId: room.id,
        data: { winnerId, totalScore, room },
      });
    } else {
      this.broadcastToRoom(room.id, {
        type: "round_ended",
        roomId: room.id,
        data: { winnerId, totalScore, room },
      });
    }
  }
  
  // Restart match for next round
  restartMatch(roomId: string, playerId: string): void {
    const room = this.rooms.get(roomId);
    if (!room) return;
    
    const player = room.players.find(p => p.id === playerId);
    if (!player || !player.isLeader) {
      throw new Error("Only the leader can restart the match");
    }
    
    // Reset round scores
    room.players.forEach(p => {
      p.roundScore = 0;
      p.isReady = false;
    });
    
    // Reset game state
    room.tiles = createDominoSet();
    room.placedTiles = [];
    room.playerHands = {};
    room.leftEnd = -1;
    room.rightEnd = -1;
    room.gameState = "waiting";
    room.winner = undefined;
    room.currentTurn = undefined;
    room.reactions = {};
    
    this.broadcastToRoom(roomId, {
      type: "room_updated",
      roomId,
      data: { room },
    });
  }
  
  // Send emoji reaction
  sendReaction(roomId: string, playerId: string, emoji: string): void {
    const room = this.rooms.get(roomId);
    if (!room) return;
    
    room.reactions[playerId] = emoji;
    
    this.broadcastToRoom(roomId, {
      type: "reaction",
      roomId,
      data: { playerId, emoji, room },
    });
    
    // Clear reaction after 3 seconds
    setTimeout(() => {
      if (room.reactions[playerId] === emoji) {
        delete room.reactions[playerId];
        this.broadcastToRoom(roomId, {
          type: "reaction",
          roomId,
          data: { playerId, emoji: null, room },
        });
      }
    }, 3000);
  }

  private generatePlayerId(): string {
    return `player-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
  }
}
