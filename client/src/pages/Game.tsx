import { useState, useEffect } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { useDominoes } from "@/lib/stores/useDominoes";
import { useAudio } from "@/lib/stores/useAudio";
import { DominoTile as DominoTileType } from "@shared/dominoes";
import { apiRequest } from "@/lib/queryClient";
import { toast } from "sonner";
import { Trophy, ArrowLeft, Hand } from "lucide-react";
import { useIsMobile } from "@/hooks/use-is-mobile";

// Domino Tile Component
function DominoTile({
  tile,
  onClick,
  selected,
  disabled,
  small,
}: {
  tile: DominoTileType;
  onClick?: () => void;
  selected?: boolean;
  disabled?: boolean;
  small?: boolean;
}) {
  const size = small ? "w-12 h-24" : "w-16 h-32";
  const dotSize = small ? "w-2 h-2" : "w-2.5 h-2.5";
  
  const renderDots = (value: number) => {
    const positions: Record<number, string[]> = {
      0: [],
      1: ["center"],
      2: ["top-left", "bottom-right"],
      3: ["top-left", "center", "bottom-right"],
      4: ["top-left", "top-right", "bottom-left", "bottom-right"],
      5: ["top-left", "top-right", "center", "bottom-left", "bottom-right"],
      6: ["top-left", "top-right", "middle-left", "middle-right", "bottom-left", "bottom-right"],
    };

    const dots = positions[value] || [];
    
    return (
      <div className="relative w-full h-full flex items-center justify-center">
        {dots.map((pos, i) => {
          let className = `${dotSize} bg-white rounded-full absolute`;
          
          switch (pos) {
            case "top-left":
              className += " top-1 left-1";
              break;
            case "top-right":
              className += " top-1 right-1";
              break;
            case "center":
              className += " top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2";
              break;
            case "middle-left":
              className += " top-1/2 left-1 -translate-y-1/2";
              break;
            case "middle-right":
              className += " top-1/2 right-1 -translate-y-1/2";
              break;
            case "bottom-left":
              className += " bottom-1 left-1";
              break;
            case "bottom-right":
              className += " bottom-1 right-1";
              break;
          }
          
          return <div key={i} className={className} />;
        })}
      </div>
    );
  };

  return (
    <button
      onClick={onClick}
      disabled={disabled}
      className={`${size} bg-gradient-to-br from-gray-100 to-white rounded-lg shadow-lg border-2 
        ${selected ? "border-yellow-400 ring-2 ring-yellow-400" : "border-gray-300"}
        ${disabled ? "opacity-50 cursor-not-allowed" : "hover:scale-105 cursor-pointer"}
        transition-all duration-200 flex flex-col`}
    >
      <div className="flex-1 border-b-2 border-gray-300 relative">
        {renderDots(tile.left)}
      </div>
      <div className="flex-1 relative">
        {renderDots(tile.right)}
      </div>
    </button>
  );
}

export default function Game() {
  const { roomId } = useParams<{ roomId: string }>();
  const navigate = useNavigate();
  const isMobile = useIsMobile();
  const { playHit, playSuccess } = useAudio();
  const {
    playerId,
    currentRoom,
    selectedTile,
    setSelectedTile,
    getPlayerHand,
    isMyTurn,
    canPlaceTile,
    getCurrentPlayer,
  } = useDominoes();

  const [placementSide, setPlacementSide] = useState<"left" | "right" | null>(null);
  const [showEmojiPicker, setShowEmojiPicker] = useState(false);
  const [lastTileCount, setLastTileCount] = useState(0);

  const emojis = ["👍", "😊", "😮", "🤔", "🎉", "😎"];

  // Play sound when tiles are placed
  useEffect(() => {
    if (!currentRoom) return;
    
    const currentTileCount = currentRoom.placedTiles.length;
    if (currentTileCount > lastTileCount && lastTileCount > 0) {
      playHit();
    }
    setLastTileCount(currentTileCount);
  }, [currentRoom?.placedTiles.length]);

  // Play success sound when game ends
  useEffect(() => {
    if (currentRoom?.gameState === "finished") {
      playSuccess();
    }
  }, [currentRoom?.gameState]);

  const handleSendReaction = async (emoji: string) => {
    if (!roomId || !playerId) return;

    try {
      await apiRequest("POST", `/api/rooms/${roomId}/reaction`, {
        playerId,
        emoji,
      });
      setShowEmojiPicker(false);
    } catch (error: any) {
      toast.error(error.message || "Failed to send reaction");
    }
  };

  if (!currentRoom || !playerId) {
    return null;
  }

  const playerHand = getPlayerHand();
  const myTurn = isMyTurn();
  const currentPlayer = getCurrentPlayer();

  const handleTileSelect = (tile: DominoTileType) => {
    if (!myTurn) {
      toast.error("It's not your turn!");
      return;
    }
    setSelectedTile(selectedTile?.id === tile.id ? null : tile);
  };

  const handlePlaceTile = async (side: "left" | "right") => {
    if (!selectedTile || !roomId || !playerId) return;

    if (!canPlaceTile(selectedTile, side)) {
      toast.error("Invalid placement!");
      return;
    }

    try {
      await apiRequest("POST", `/api/rooms/${roomId}/place`, {
        playerId,
        tileId: selectedTile.id,
        side,
      });
      setSelectedTile(null);
      setPlacementSide(null);
    } catch (error: any) {
      toast.error(error.message || "Failed to place tile");
    }
  };

  const handleRestart = async () => {
    if (!roomId || !playerId) return;

    try {
      await apiRequest("POST", `/api/rooms/${roomId}/restart`, { playerId });
      toast.success("Match restarted!");
    } catch (error: any) {
      toast.error(error.message || "Failed to restart match");
    }
  };

  // Game finished
  if (currentRoom.gameState === "finished") {
    const winner = currentRoom.players.find(p => p.id === currentRoom.winner);
    const isWinner = currentRoom.winner === playerId;
    const matchOver = currentRoom.maxRounds > 0 && currentRoom.currentRound >= currentRoom.maxRounds;
    
    // Get sorted players by score
    const sortedPlayers = [...currentRoom.players].sort((a, b) => b.matchScore - a.matchScore);

    return (
      <div className="min-h-screen bg-gradient-to-br from-slate-900 via-purple-900 to-slate-900 flex items-center justify-center p-4">
        <Card className="bg-white/10 backdrop-blur-lg border-white/20 p-8 max-w-2xl w-full">
          <Trophy className="w-24 h-24 text-yellow-400 mx-auto mb-4" />
          <h1 className="text-4xl font-bold text-white mb-2 text-center">
            {isWinner ? "You Won! 🎉" : matchOver ? "Match Over" : "Round Complete"}
          </h1>
          <p className="text-xl text-gray-300 mb-6 text-center">
            {winner ? `${winner.name} wins this round!` : ""}
          </p>

          {/* Scores */}
          <div className="bg-white/5 rounded-lg p-4 mb-6">
            <h3 className="text-white text-lg font-semibold mb-3">
              {matchOver ? "Final Scores" : `Scores - Round ${currentRoom.currentRound}/${currentRoom.maxRounds}`}
            </h3>
            <div className="space-y-2">
              {sortedPlayers.map((player, idx) => (
                <div
                  key={player.id}
                  className={`flex items-center justify-between p-3 rounded-lg ${
                    player.id === playerId ? "bg-yellow-400/20 border border-yellow-400/30" : "bg-white/5"
                  }`}
                >
                  <div className="flex items-center gap-2">
                    {idx === 0 && <Trophy className="w-5 h-5 text-yellow-400" />}
                    <span className="text-white font-medium">{player.name}</span>
                    {player.team && (
                      <Badge
                        variant="secondary"
                        className={`text-xs ${
                          player.team === 1 ? "bg-blue-500/30 text-blue-200" : "bg-red-500/30 text-red-200"
                        }`}
                      >
                        Team {player.team}
                      </Badge>
                    )}
                  </div>
                  <div className="text-right">
                    <div className="text-white font-bold text-lg">{player.matchScore} pts</div>
                    <div className="text-gray-400 text-sm">+{player.roundScore} this round</div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Actions */}
          <div className="flex gap-2">
            <Button
              onClick={() => navigate("/")}
              variant="outline"
              className="flex-1 bg-white/10 text-white border-white/20 hover:bg-white/20"
            >
              Back to Lobby
            </Button>
            {!matchOver && currentPlayer?.isLeader && (
              <Button
                onClick={handleRestart}
                className="flex-1 bg-green-600 hover:bg-green-700"
              >
                Next Round
              </Button>
            )}
          </div>
        </Card>
      </div>
    );
  }

  const placedTiles = [...currentRoom.placedTiles].sort((a, b) => a.position - b.position);

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-900 via-purple-900 to-slate-900 p-4 overflow-auto">
      <div className="max-w-7xl mx-auto py-4">
        {/* Header */}
        <div className="flex items-center justify-between mb-4">
          <Button
            variant="ghost"
            onClick={() => navigate("/")}
            className="text-white hover:bg-white/20"
            size="sm"
          >
            <ArrowLeft className="w-4 h-4 mr-2" />
            Leave
          </Button>

          <Badge
            variant="secondary"
            className={`text-lg px-4 py-2 ${
              myTurn ? "bg-green-500/30 text-green-200" : "bg-gray-500/30 text-gray-200"
            }`}
          >
            {myTurn ? "Your Turn" : "Waiting..."}
          </Badge>

          <div className="text-white text-sm">
            Room: <span className="font-mono font-bold">{roomId}</span>
          </div>
        </div>

        {/* Players */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-2 mb-4">
          {currentRoom.players.map((player) => {
            const isCurrent = player.id === currentRoom.currentTurn;
            const tilesCount = currentRoom.playerHands[player.id]?.length || 0;
            const reaction = currentRoom.reactions[player.id];

            return (
              <div
                key={player.id}
                className={`bg-white/10 backdrop-blur-lg border rounded-lg p-3 relative ${
                  isCurrent ? "border-yellow-400 ring-2 ring-yellow-400" : "border-white/20"
                }`}
              >
                {reaction && (
                  <div className="absolute -top-2 -right-2 text-2xl animate-bounce bg-white rounded-full p-1 shadow-lg">
                    {reaction}
                  </div>
                )}
                <div className="flex items-center justify-between mb-1">
                  <div>
                    <div className="text-white font-medium text-sm">{player.name}</div>
                    {player.team && (
                      <Badge
                        variant="secondary"
                        className={`text-xs ${
                          player.team === 1 ? "bg-blue-500/30 text-blue-200" : "bg-red-500/30 text-red-200"
                        }`}
                      >
                        Team {player.team}
                      </Badge>
                    )}
                  </div>
                  <div className="flex items-center gap-1 text-gray-300">
                    <Hand className="w-4 h-4" />
                    <span className="text-sm">{tilesCount}</span>
                  </div>
                </div>
                <div className="text-gray-400 text-xs">{player.matchScore} pts</div>
              </div>
            );
          })}
        </div>

        {/* Emoji Reactions */}
        <div className="mb-4 relative">
          <Button
            onClick={() => setShowEmojiPicker(!showEmojiPicker)}
            size="sm"
            className="bg-white/10 hover:bg-white/20 text-white"
          >
            😊 React
          </Button>
          {showEmojiPicker && (
            <div className="absolute top-12 left-0 bg-white/10 backdrop-blur-lg border border-white/20 rounded-lg p-2 flex gap-2 z-10">
              {emojis.map((emoji) => (
                <button
                  key={emoji}
                  onClick={() => handleSendReaction(emoji)}
                  className="text-2xl hover:scale-125 transition-transform p-1"
                >
                  {emoji}
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Board */}
        <Card className="bg-white/5 backdrop-blur-lg border-white/20 p-6 mb-4">
          <div className="min-h-[200px]">
            {placedTiles.length === 0 ? (
              <div className="flex items-center justify-center h-[200px] text-gray-400">
                Waiting for first tile (6-6)...
              </div>
            ) : (
              <div className="overflow-x-auto">
                <div className="flex items-center gap-2 pb-4 min-w-max">
                  {/* Left placement button */}
                  {selectedTile && myTurn && (
                    <Button
                      onClick={() => handlePlaceTile("left")}
                      disabled={!canPlaceTile(selectedTile, "left")}
                      className="bg-blue-600 hover:bg-blue-700 min-w-[60px]"
                      size="sm"
                    >
                      ← Place
                    </Button>
                  )}

                  {/* Placed tiles */}
                  <div className="flex items-center gap-2">
                    {placedTiles.map((placed, idx) => (
                      <DominoTile
                        key={`${placed.tile.id}-${idx}`}
                        tile={placed.tile}
                        small
                        disabled
                      />
                    ))}
                  </div>

                  {/* Right placement button */}
                  {selectedTile && myTurn && (
                    <Button
                      onClick={() => handlePlaceTile("right")}
                      disabled={!canPlaceTile(selectedTile, "right")}
                      className="bg-blue-600 hover:bg-blue-700 min-w-[60px]"
                      size="sm"
                    >
                      Place →
                    </Button>
                  )}
                </div>
              </div>
            )}
          </div>
        </Card>

        {/* Player's Hand */}
        <Card className="bg-white/10 backdrop-blur-lg border-white/20 p-6">
          <h3 className="text-white text-lg font-semibold mb-4 flex items-center gap-2">
            <Hand className="w-5 h-5" />
            Your Tiles ({playerHand.length})
          </h3>
          <div className="flex flex-wrap gap-3 justify-center">
            {playerHand.length === 0 ? (
              <div className="text-gray-400 py-8">No tiles remaining</div>
            ) : (
              playerHand.map((tile) => (
                <DominoTile
                  key={tile.id}
                  tile={tile}
                  onClick={() => handleTileSelect(tile)}
                  selected={selectedTile?.id === tile.id}
                  disabled={!myTurn}
                />
              ))
            )}
          </div>
          
          {selectedTile && (
            <div className="mt-4 text-center">
              <p className="text-yellow-300 text-sm">
                {canPlaceTile(selectedTile, "left") || canPlaceTile(selectedTile, "right")
                  ? "Select a side to place your tile"
                  : "This tile cannot be placed"}
              </p>
            </div>
          )}
        </Card>
      </div>
    </div>
  );
}
