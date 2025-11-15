import { BrowserRouter, Routes, Route } from "react-router-dom";
import { Toaster } from "sonner";
import Lobby from "./pages/Lobby";
import Room from "./pages/Room";
import { SoundManager } from "./components/SoundManager";
import "@fontsource/inter";

function App() {
  return (
    <BrowserRouter>
      <Toaster position="top-center" richColors />
      <SoundManager />
      <Routes>
        <Route path="/" element={<Lobby />} />
        <Route path="/room/:roomId" element={<Room />} />
      </Routes>
    </BrowserRouter>
  );
}

export default App;
