import { z } from "zod";

// Domino tile representation
export interface DominoTile {
  id: string;
  left: number;  // 0-6
  right: number; // 0-6
  playerId?: string; // who owns this tile
}

// Player in a room
export interface Player {
  id: string;
  name: string;
  isLeader: boolean;
  isReady: boolean;
  team?: 1 | 2; // team assignment (1 or 2)
  roundScore: number; // score for current round
  matchScore: number; // total score across all rounds
}

// Room types
export type RoomType = "public" | "private";

// Game state
export type GameState = "waiting" | "playing" | "finished";

// Placed tile on the board
export interface PlacedTile {
  tile: DominoTile;
  position: number; // position in the chain
  side: "left" | "right"; // which end of the chain
  rotation: number; // for visual rendering
}

// Game room
export interface Room {
  id: string;
  type: RoomType;
  players: Player[];
  gameState: GameState;
  currentTurn?: string; // player id
  tiles: DominoTile[]; // all tiles in the game
  placedTiles: PlacedTile[]; // tiles on the board
  playerHands: Record<string, DominoTile[]>; // player id -> tiles
  leftEnd: number; // current left end value
  rightEnd: number; // current right end value
  winner?: string; // player id of winner
  teamMode: boolean; // whether teams are enabled
  createdAt: number;
  currentRound: number; // current round number
  maxRounds: number; // total rounds in match (0 = unlimited)
  reactions: Record<string, string>; // playerId -> emoji
}

// WebSocket message types
export type WSMessageType = 
  | "player_joined"
  | "player_left"
  | "player_ready"
  | "team_assigned"
  | "game_started"
  | "tile_placed"
  | "turn_changed"
  | "game_ended"
  | "round_ended"
  | "match_ended"
  | "room_updated"
  | "reaction"
  | "error";

export interface WSMessage {
  type: WSMessageType;
  roomId: string;
  data?: any;
}

// API request/response types
export const createRoomSchema = z.object({
  playerName: z.string().min(1).max(20),
  roomType: z.enum(["public", "private"]),
});

export const joinRoomSchema = z.object({
  playerName: z.string().min(1).max(20),
  roomId: z.string(),
});

export const placeTileSchema = z.object({
  roomId: z.string(),
  playerId: z.string(),
  tileId: z.string(),
  side: z.enum(["left", "right"]),
});

export const assignTeamsSchema = z.object({
  roomId: z.string(),
  playerId: z.string(),
  teams: z.record(z.enum(["1", "2"])), // playerId -> team
});

export type CreateRoomRequest = z.infer<typeof createRoomSchema>;
export type JoinRoomRequest = z.infer<typeof joinRoomSchema>;
export type PlaceTileRequest = z.infer<typeof placeTileSchema>;
export type AssignTeamsRequest = z.infer<typeof assignTeamsSchema>;

// Helper function to create all 28 domino tiles
export function createDominoSet(): DominoTile[] {
  const tiles: DominoTile[] = [];
  let id = 0;
  
  for (let i = 0; i <= 6; i++) {
    for (let j = i; j <= 6; j++) {
      tiles.push({
        id: `tile-${id++}`,
        left: i,
        right: j,
      });
    }
  }
  
  return tiles;
}

// Helper to shuffle array
export function shuffleArray<T>(array: T[]): T[] {
  const shuffled = [...array];
  for (let i = shuffled.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
  }
  return shuffled;
}

// Generate short room ID (6 characters, easy to share)
export function generateRoomId(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // removed confusing chars
  let result = '';
  for (let i = 0; i < 6; i++) {
    result += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return result;
}

// Calculate score for a player based on remaining tiles
export function calculateScore(tiles: DominoTile[]): number {
  return tiles.reduce((sum, tile) => sum + tile.left + tile.right, 0);
}
