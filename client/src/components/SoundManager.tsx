import { useEffect } from "react";
import { useAudio } from "@/lib/stores/useAudio";

export function SoundManager() {
  const { setHitSound, setSuccessSound } = useAudio();

  useEffect(() => {
    // Load audio files
    const hit = new Audio("/sounds/hit.mp3");
    const success = new Audio("/sounds/success.mp3");
    
    hit.preload = "auto";
    success.preload = "auto";
    
    setHitSound(hit);
    setSuccessSound(success);
  }, [setHitSound, setSuccessSound]);

  return null;
}
