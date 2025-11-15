import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Users, Lock, Globe, RefreshCw, Copy, Check } from "lucide-react";
import { apiRequest } from "@/lib/queryClient";
import { Room } from "@shared/dominoes";
import { useDominoes } from "@/lib/stores/useDominoes";
import { toast } from "sonner";

export default function Lobby() {
  const navigate = useNavigate();
  const { setPlayerId, setPlayerName, setCurrentRoom } = useDominoes();
  
  const [playerName, setPlayerNameLocal] = useState("");
  const [roomIdInput, setRoomIdInput] = useState("");
  const [publicRooms, setPublicRooms] = useState<Room[]>([]);
  const [loading, setLoading] = useState(false);
  const [copiedRoomId, setCopiedRoomId] = useState<string | null>(null);

  useEffect(() => {
    // Load saved player name
    const savedName = localStorage.getItem("dominoes_playerName");
    if (savedName) {
      setPlayerNameLocal(savedName);
    }
    
    fetchPublicRooms();
    
    // Refresh public rooms every 5 seconds
    const interval = setInterval(fetchPublicRooms, 5000);
    return () => clearInterval(interval);
  }, []);

  const fetchPublicRooms = async () => {
    try {
      const res = await fetch("/api/rooms/public");
      const data = await res.json();
      setPublicRooms(data.rooms || []);
    } catch (error) {
      console.error("Failed to fetch public rooms:", error);
    }
  };

  const handleCreateRoom = async (roomType: "public" | "private") => {
    if (!playerName.trim()) {
      toast.error("Please enter your name");
      return;
    }

    setLoading(true);
    try {
      const res = await apiRequest("POST", "/api/rooms/create", {
        playerName: playerName.trim(),
        roomType,
      });
      
      const data = await res.json();
      setPlayerId(data.playerId);
      setPlayerName(playerName.trim());
      setCurrentRoom(data.room);
      
      if (roomType === "private") {
        toast.success(`Room created! Share code: ${data.room.id}`);
      }
      
      navigate(`/room/${data.room.id}`);
    } catch (error: any) {
      toast.error(error.message || "Failed to create room");
    } finally {
      setLoading(false);
    }
  };

  const handleJoinRoom = async (roomId: string) => {
    if (!playerName.trim()) {
      toast.error("Please enter your name");
      return;
    }

    setLoading(true);
    try {
      const res = await apiRequest("POST", "/api/rooms/join", {
        playerName: playerName.trim(),
        roomId: roomId.toUpperCase(),
      });
      
      const data = await res.json();
      setPlayerId(data.playerId);
      setPlayerName(playerName.trim());
      setCurrentRoom(data.room);
      
      navigate(`/room/${data.room.id}`);
    } catch (error: any) {
      toast.error(error.message || "Failed to join room");
    } finally {
      setLoading(false);
    }
  };

  const copyRoomId = (roomId: string) => {
    navigator.clipboard.writeText(roomId);
    setCopiedRoomId(roomId);
    toast.success("Room code copied!");
    setTimeout(() => setCopiedRoomId(null), 2000);
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-900 via-purple-900 to-slate-900 p-4">
      <div className="max-w-6xl mx-auto py-8">
        <div className="text-center mb-8">
          <h1 className="text-5xl font-bold text-white mb-2">🎲 Dominoes</h1>
          <p className="text-gray-300">Play with friends online</p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-8">
          {/* Create/Join Room */}
          <Card className="bg-white/10 backdrop-blur-lg border-white/20">
            <CardHeader>
              <CardTitle className="text-white">Your Name</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div>
                <Input
                  placeholder="Enter your name"
                  value={playerName}
                  onChange={(e) => setPlayerNameLocal(e.target.value)}
                  className="bg-white/20 border-white/30 text-white placeholder:text-gray-400"
                  maxLength={20}
                />
              </div>

              <div className="space-y-2">
                <Label className="text-white">Create Room</Label>
                <div className="grid grid-cols-2 gap-2">
                  <Button
                    onClick={() => handleCreateRoom("public")}
                    disabled={loading}
                    className="bg-green-600 hover:bg-green-700"
                  >
                    <Globe className="w-4 h-4 mr-2" />
                    Public
                  </Button>
                  <Button
                    onClick={() => handleCreateRoom("private")}
                    disabled={loading}
                    className="bg-blue-600 hover:bg-blue-700"
                  >
                    <Lock className="w-4 h-4 mr-2" />
                    Private
                  </Button>
                </div>
              </div>

              <div className="space-y-2">
                <Label className="text-white">Join Private Room</Label>
                <div className="flex gap-2">
                  <Input
                    placeholder="Enter room code"
                    value={roomIdInput}
                    onChange={(e) => setRoomIdInput(e.target.value.toUpperCase())}
                    className="bg-white/20 border-white/30 text-white placeholder:text-gray-400 uppercase"
                    maxLength={6}
                  />
                  <Button
                    onClick={() => handleJoinRoom(roomIdInput)}
                    disabled={loading || !roomIdInput}
                    className="bg-purple-600 hover:bg-purple-700"
                  >
                    Join
                  </Button>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Public Rooms */}
          <Card className="bg-white/10 backdrop-blur-lg border-white/20">
            <CardHeader className="flex flex-row items-center justify-between">
              <CardTitle className="text-white">Public Rooms</CardTitle>
              <Button
                size="sm"
                variant="ghost"
                onClick={fetchPublicRooms}
                className="text-white hover:bg-white/20"
              >
                <RefreshCw className="w-4 h-4" />
              </Button>
            </CardHeader>
            <CardContent>
              <div className="space-y-2 max-h-[400px] overflow-y-auto">
                {publicRooms.length === 0 ? (
                  <div className="text-center py-8 text-gray-400">
                    No public rooms available. Create one!
                  </div>
                ) : (
                  publicRooms.map((room) => (
                    <div
                      key={room.id}
                      className="bg-white/5 border border-white/20 rounded-lg p-4 hover:bg-white/10 transition-colors"
                    >
                      <div className="flex items-center justify-between mb-2">
                        <div className="flex items-center gap-2">
                          <Users className="w-4 h-4 text-gray-300" />
                          <span className="text-white font-medium">
                            {room.players.map(p => p.name).join(", ")}
                          </span>
                        </div>
                        <Badge variant="secondary" className="bg-white/20 text-white">
                          {room.players.length}/4
                        </Badge>
                      </div>
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <button
                            onClick={() => copyRoomId(room.id)}
                            className="text-xs text-gray-400 hover:text-white flex items-center gap-1"
                          >
                            {copiedRoomId === room.id ? (
                              <Check className="w-3 h-3" />
                            ) : (
                              <Copy className="w-3 h-3" />
                            )}
                            {room.id}
                          </button>
                        </div>
                        <Button
                          size="sm"
                          onClick={() => handleJoinRoom(room.id)}
                          disabled={loading || room.players.length >= 4}
                          className="bg-purple-600 hover:bg-purple-700"
                        >
                          Join
                        </Button>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </CardContent>
          </Card>
        </div>

        <div className="text-center text-gray-400 text-sm">
          <p>Up to 4 players • Play in teams or solo</p>
        </div>
      </div>
    </div>
  );
}
