import type { Express } from "express";
import { createServer, type Server } from "http";
import { WebSocketServer, WebSocket } from "ws";
import { GameManager } from "./game-manager";
import {
  createRoomSchema,
  joinRoomSchema,
  placeTileSchema,
  assignTeamsSchema,
  WSMessage,
} from "@shared/dominoes";

const gameManager = new GameManager();

export async function registerRoutes(app: Express): Promise<Server> {
  const httpServer = createServer(app);
  
  // Set up WebSocket server
  const wss = new WebSocketServer({ server: httpServer, path: "/ws" });

  wss.on("connection", (ws: WebSocket) => {
    let playerId: string | null = null;
    let roomId: string | null = null;

    console.log("WebSocket client connected");

    ws.on("message", (data: string) => {
      try {
        const message = JSON.parse(data.toString()) as any;

        if (message.type === "register") {
          playerId = message.playerId;
          roomId = message.roomId;
          if (playerId) {
            gameManager.registerConnection(playerId, ws);
            console.log(`Player ${playerId} registered on WebSocket`);
          }
        }

        if (message.type === "ping") {
          ws.send(JSON.stringify({ type: "pong" }));
        }
      } catch (error) {
        console.error("WebSocket message error:", error);
      }
    });

    ws.on("close", () => {
      console.log("WebSocket client disconnected");
      if (playerId) {
        gameManager.handleDisconnect(playerId);
      }
    });

    ws.on("error", (error) => {
      console.error("WebSocket error:", error);
    });
  });

  // API Routes

  // Create a new room
  app.post("/api/rooms/create", async (req, res) => {
    try {
      const data = createRoomSchema.parse(req.body);
      const { room, playerId } = gameManager.createRoom(data.playerName, data.roomType);
      
      res.json({ room, playerId });
    } catch (error: any) {
      res.status(400).json({ message: error.message });
    }
  });

  // Join a room
  app.post("/api/rooms/join", async (req, res) => {
    try {
      const data = joinRoomSchema.parse(req.body);
      const result = gameManager.joinRoom(data.roomId, data.playerName);
      
      if (!result) {
        return res.status(404).json({ message: "Room not found" });
      }
      
      res.json(result);
    } catch (error: any) {
      res.status(400).json({ message: error.message });
    }
  });

  // Get list of public rooms
  app.get("/api/rooms/public", async (req, res) => {
    try {
      const rooms = gameManager.getPublicRooms();
      res.json({ rooms });
    } catch (error: any) {
      res.status(500).json({ message: error.message });
    }
  });

  // Get room details
  app.get("/api/rooms/:roomId", async (req, res) => {
    try {
      const room = gameManager.getRoom(req.params.roomId);
      if (!room) {
        return res.status(404).json({ message: "Room not found" });
      }
      res.json({ room });
    } catch (error: any) {
      res.status(500).json({ message: error.message });
    }
  });

  // Set player ready
  app.post("/api/rooms/:roomId/ready", async (req, res) => {
    try {
      const { playerId, ready } = req.body;
      gameManager.setPlayerReady(req.params.roomId, playerId, ready);
      res.json({ success: true });
    } catch (error: any) {
      res.status(400).json({ message: error.message });
    }
  });

  // Assign teams
  app.post("/api/rooms/:roomId/teams", async (req, res) => {
    try {
      const data = assignTeamsSchema.parse({ ...req.body, roomId: req.params.roomId });
      const shuffle = req.body.shuffle || false;
      gameManager.assignTeams(data.roomId, data.playerId, data.teams, shuffle);
      res.json({ success: true });
    } catch (error: any) {
      res.status(400).json({ message: error.message });
    }
  });

  // Start game
  app.post("/api/rooms/:roomId/start", async (req, res) => {
    try {
      const { playerId } = req.body;
      gameManager.startGame(req.params.roomId, playerId);
      res.json({ success: true });
    } catch (error: any) {
      res.status(400).json({ message: error.message });
    }
  });

  // Place tile
  app.post("/api/rooms/:roomId/place", async (req, res) => {
    try {
      const data = placeTileSchema.parse({ ...req.body, roomId: req.params.roomId });
      gameManager.placeTile(data.roomId, data.playerId, data.tileId, data.side);
      res.json({ success: true });
    } catch (error: any) {
      res.status(400).json({ message: error.message });
    }
  });

  // Restart match
  app.post("/api/rooms/:roomId/restart", async (req, res) => {
    try {
      const { playerId } = req.body;
      gameManager.restartMatch(req.params.roomId, playerId);
      res.json({ success: true });
    } catch (error: any) {
      res.status(400).json({ message: error.message });
    }
  });

  // Send reaction
  app.post("/api/rooms/:roomId/reaction", async (req, res) => {
    try {
      const { playerId, emoji } = req.body;
      gameManager.sendReaction(req.params.roomId, playerId, emoji);
      res.json({ success: true });
    } catch (error: any) {
      res.status(400).json({ message: error.message });
    }
  });

  return httpServer;
}
