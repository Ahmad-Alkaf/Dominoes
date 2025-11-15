import { create } from "zustand";
import { subscribeWithSelector } from "zustand/middleware";
import { Room, Player, DominoTile, WSMessage } from "@shared/dominoes";

interface DominoesState {
  // Player info
  playerId: string | null;
  playerName: string | null;
  
  // Current room
  currentRoom: Room | null;
  
  // WebSocket
  ws: WebSocket | null;
  connected: boolean;
  
  // UI state
  selectedTile: DominoTile | null;
  
  // Actions
  setPlayerId: (id: string) => void;
  setPlayerName: (name: string) => void;
  setCurrentRoom: (room: Room | null) => void;
  connectWebSocket: (roomId: string, playerId: string) => void;
  disconnectWebSocket: () => void;
  setSelectedTile: (tile: DominoTile | null) => void;
  updateRoomFromMessage: (message: WSMessage) => void;
  
  // Getters
  getCurrentPlayer: () => Player | undefined;
  getPlayerHand: () => DominoTile[];
  isMyTurn: () => boolean;
  canPlaceTile: (tile: DominoTile, side: "left" | "right") => boolean;
}

export const useDominoes = create<DominoesState>()(
  subscribeWithSelector((set, get) => ({
    playerId: null,
    playerName: null,
    currentRoom: null,
    ws: null,
    connected: false,
    selectedTile: null,
    
    setPlayerId: (id: string) => {
      set({ playerId: id });
      localStorage.setItem("dominoes_playerId", id);
    },
    
    setPlayerName: (name: string) => {
      set({ playerName: name });
      localStorage.setItem("dominoes_playerName", name);
    },
    
    setCurrentRoom: (room: Room | null) => set({ currentRoom: room }),
    
    connectWebSocket: (roomId: string, playerId: string) => {
      const protocol = window.location.protocol === "https:" ? "wss:" : "ws:";
      const wsUrl = `${protocol}//${window.location.host}/ws`;
      
      const ws = new WebSocket(wsUrl);
      
      ws.onopen = () => {
        console.log("WebSocket connected");
        set({ connected: true });
        
        // Register this connection
        ws.send(JSON.stringify({
          type: "register",
          playerId,
          roomId,
        }));
        
        // Start heartbeat
        const heartbeat = setInterval(() => {
          if (ws.readyState === WebSocket.OPEN) {
            ws.send(JSON.stringify({ type: "ping" }));
          } else {
            clearInterval(heartbeat);
          }
        }, 30000);
      };
      
      ws.onmessage = (event) => {
        try {
          const message: WSMessage = JSON.parse(event.data);
          get().updateRoomFromMessage(message);
        } catch (error) {
          console.error("WebSocket message error:", error);
        }
      };
      
      ws.onclose = () => {
        console.log("WebSocket disconnected");
        set({ connected: false, ws: null });
      };
      
      ws.onerror = (error) => {
        console.error("WebSocket error:", error);
      };
      
      set({ ws });
    },
    
    disconnectWebSocket: () => {
      const { ws } = get();
      if (ws) {
        ws.close();
        set({ ws: null, connected: false });
      }
    },
    
    setSelectedTile: (tile: DominoTile | null) => set({ selectedTile: tile }),
    
    updateRoomFromMessage: (message: WSMessage) => {
      console.log("Received WS message:", message.type, message.data);
      
      switch (message.type) {
        case "player_joined":
        case "player_left":
        case "player_ready":
        case "team_assigned":
        case "game_started":
        case "tile_placed":
        case "turn_changed":
        case "game_ended":
        case "round_ended":
        case "match_ended":
        case "room_updated":
        case "reaction":
          if (message.data?.room) {
            set({ currentRoom: message.data.room });
          }
          break;
          
        case "error":
          console.error("Game error:", message.data);
          break;
      }
    },
    
    getCurrentPlayer: () => {
      const { currentRoom, playerId } = get();
      if (!currentRoom || !playerId) return undefined;
      return currentRoom.players.find(p => p.id === playerId);
    },
    
    getPlayerHand: () => {
      const { currentRoom, playerId } = get();
      if (!currentRoom || !playerId) return [];
      return currentRoom.playerHands[playerId] || [];
    },
    
    isMyTurn: () => {
      const { currentRoom, playerId } = get();
      if (!currentRoom || !playerId) return false;
      return currentRoom.currentTurn === playerId;
    },
    
    canPlaceTile: (tile: DominoTile, side: "left" | "right") => {
      const { currentRoom } = get();
      if (!currentRoom) return false;
      
      // First tile can always be placed
      if (currentRoom.placedTiles.length === 0) {
        return tile.left === 6 && tile.right === 6;
      }
      
      const targetEnd = side === "left" ? currentRoom.leftEnd : currentRoom.rightEnd;
      return tile.left === targetEnd || tile.right === targetEnd;
    },
  }))
);
