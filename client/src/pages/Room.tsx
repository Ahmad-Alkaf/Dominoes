import { useState, useEffect } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { useDominoes } from "@/lib/stores/useDominoes";
import { apiRequest } from "@/lib/queryClient";
import { toast } from "sonner";
import { Crown, Copy, Check, Users, Shuffle, ArrowLeft } from "lucide-react";
import Game from "./Game";

export default function Room() {
  const { roomId } = useParams<{ roomId: string }>();
  const navigate = useNavigate();
  const {
    playerId,
    currentRoom,
    setCurrentRoom,
    connectWebSocket,
    disconnectWebSocket,
    getCurrentPlayer,
  } = useDominoes();

  const [copiedRoomId, setCopiedRoomId] = useState(false);
  const [teamAssignments, setTeamAssignments] = useState<Record<string, "1" | "2">>({});

  useEffect(() => {
    if (!playerId || !roomId) {
      navigate("/");
      return;
    }

    // Fetch room details
    fetchRoom();
    
    // Connect to WebSocket
    connectWebSocket(roomId, playerId);

    return () => {
      disconnectWebSocket();
    };
  }, [roomId, playerId]);

  const fetchRoom = async () => {
    try {
      const res = await fetch(`/api/rooms/${roomId}`);
      const data = await res.json();
      setCurrentRoom(data.room);
    } catch (error) {
      console.error("Failed to fetch room:", error);
      toast.error("Failed to load room");
      navigate("/");
    }
  };

  const copyRoomId = () => {
    if (roomId) {
      navigator.clipboard.writeText(roomId);
      setCopiedRoomId(true);
      toast.success("Room code copied!");
      setTimeout(() => setCopiedRoomId(false), 2000);
    }
  };

  const handleReady = async () => {
    if (!playerId || !roomId) return;
    
    const currentPlayer = getCurrentPlayer();
    const newReadyState = !currentPlayer?.isReady;

    try {
      await apiRequest("POST", `/api/rooms/${roomId}/ready`, {
        playerId,
        ready: newReadyState,
      });
    } catch (error: any) {
      toast.error(error.message || "Failed to update ready status");
    }
  };

  const handleStartGame = async () => {
    if (!playerId || !roomId) return;

    try {
      await apiRequest("POST", `/api/rooms/${roomId}/start`, {
        playerId,
      });
    } catch (error: any) {
      toast.error(error.message || "Failed to start game");
    }
  };

  const handleAssignTeams = async (shuffle: boolean = false) => {
    if (!playerId || !roomId || !currentRoom) return;

    if (currentRoom.players.length !== 4) {
      toast.error("Need 4 players for team mode");
      return;
    }

    try {
      await apiRequest("POST", `/api/rooms/${roomId}/teams`, {
        playerId,
        teams: teamAssignments,
        shuffle,
      });
      toast.success("Teams assigned!");
    } catch (error: any) {
      toast.error(error.message || "Failed to assign teams");
    }
  };

  const togglePlayerTeam = (pId: string) => {
    setTeamAssignments(prev => ({
      ...prev,
      [pId]: prev[pId] === "1" ? "2" : "1",
    }));
  };

  if (!currentRoom) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-slate-900 via-purple-900 to-slate-900 flex items-center justify-center">
        <div className="text-white text-xl">Loading...</div>
      </div>
    );
  }

  // If game is playing, show game component
  if (currentRoom.gameState === "playing" || currentRoom.gameState === "finished") {
    return <Game />;
  }

  const currentPlayer = getCurrentPlayer();
  const isLeader = currentPlayer?.isLeader || false;
  const allPlayersReady = currentRoom.players.every(p => p.isReady || p.isLeader);
  const canStart = currentRoom.players.length >= 2 && (allPlayersReady || currentRoom.players.length === 4);

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-900 via-purple-900 to-slate-900 p-4">
      <div className="max-w-4xl mx-auto py-8">
        <div className="flex items-center justify-between mb-8">
          <Button
            variant="ghost"
            onClick={() => navigate("/")}
            className="text-white hover:bg-white/20"
          >
            <ArrowLeft className="w-4 h-4 mr-2" />
            Leave Room
          </Button>
          
          <div className="flex items-center gap-2">
            <Badge variant="secondary" className="bg-white/20 text-white text-lg px-4 py-2">
              {currentRoom.type === "public" ? "Public" : "Private"}
            </Badge>
            <button
              onClick={copyRoomId}
              className="flex items-center gap-2 bg-white/10 hover:bg-white/20 text-white px-4 py-2 rounded-md transition-colors"
            >
              {copiedRoomId ? (
                <Check className="w-4 h-4" />
              ) : (
                <Copy className="w-4 h-4" />
              )}
              <span className="font-mono font-bold">{roomId}</span>
            </button>
          </div>
        </div>

        <Card className="bg-white/10 backdrop-blur-lg border-white/20 mb-6">
          <CardHeader>
            <CardTitle className="text-white flex items-center gap-2">
              <Users className="w-6 h-6" />
              Players ({currentRoom.players.length}/4)
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {currentRoom.players.map((player) => (
                <div
                  key={player.id}
                  className={`bg-white/5 border rounded-lg p-4 ${
                    player.id === playerId ? "border-yellow-400" : "border-white/20"
                  }`}
                >
                  <div className="flex items-center justify-between mb-2">
                    <div className="flex items-center gap-2">
                      {player.isLeader && <Crown className="w-4 h-4 text-yellow-400" />}
                      <span className="text-white font-medium">{player.name}</span>
                      {player.id === playerId && (
                        <Badge variant="secondary" className="bg-yellow-400/20 text-yellow-200 text-xs">
                          You
                        </Badge>
                      )}
                    </div>
                    {player.team && (
                      <Badge
                        variant="secondary"
                        className={`${
                          player.team === 1 ? "bg-blue-500/30 text-blue-200" : "bg-red-500/30 text-red-200"
                        }`}
                      >
                        Team {player.team}
                      </Badge>
                    )}
                  </div>
                  <div className="flex items-center justify-between">
                    {isLeader && currentRoom.players.length === 4 && !currentRoom.teamMode && (
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => togglePlayerTeam(player.id)}
                        className="text-xs"
                      >
                        Team: {teamAssignments[player.id] || "1"}
                      </Button>
                    )}
                    {player.isReady && !player.isLeader && (
                      <Badge variant="secondary" className="bg-green-500/30 text-green-200">
                        Ready
                      </Badge>
                    )}
                  </div>
                </div>
              ))}
              
              {/* Empty slots */}
              {[...Array(4 - currentRoom.players.length)].map((_, i) => (
                <div
                  key={`empty-${i}`}
                  className="bg-white/5 border border-dashed border-white/20 rounded-lg p-4 flex items-center justify-center"
                >
                  <span className="text-gray-500">Waiting for player...</span>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>

        {/* Controls */}
        <Card className="bg-white/10 backdrop-blur-lg border-white/20">
          <CardContent className="pt-6">
            <div className="space-y-4">
              {isLeader ? (
                <>
                  {currentRoom.players.length === 4 && !currentRoom.teamMode && (
                    <div className="flex gap-2">
                      <Button
                        onClick={() => handleAssignTeams(false)}
                        className="flex-1 bg-blue-600 hover:bg-blue-700"
                      >
                        Assign Teams
                      </Button>
                      <Button
                        onClick={() => handleAssignTeams(true)}
                        className="flex-1 bg-purple-600 hover:bg-purple-700"
                      >
                        <Shuffle className="w-4 h-4 mr-2" />
                        Random Teams
                      </Button>
                    </div>
                  )}
                  
                  <Button
                    onClick={handleStartGame}
                    disabled={!canStart}
                    className="w-full bg-green-600 hover:bg-green-700 text-white text-lg py-6"
                  >
                    {canStart ? "Start Game" : `Waiting for players (${currentRoom.players.length}/2 minimum)`}
                  </Button>
                  
                  {currentRoom.players.length === 4 && !allPlayersReady && (
                    <p className="text-center text-gray-400 text-sm">
                      You can start the game even if not all players are ready
                    </p>
                  )}
                </>
              ) : (
                <Button
                  onClick={handleReady}
                  className={`w-full text-lg py-6 ${
                    currentPlayer?.isReady
                      ? "bg-gray-600 hover:bg-gray-700"
                      : "bg-green-600 hover:bg-green-700"
                  }`}
                >
                  {currentPlayer?.isReady ? "Not Ready" : "Ready"}
                </Button>
              )}
              
              <div className="text-center text-gray-400 text-sm">
                {isLeader ? (
                  <p>You are the room leader. Start the game when ready!</p>
                ) : (
                  <p>Waiting for the leader to start the game...</p>
                )}
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
