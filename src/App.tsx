import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Route, Routes } from "react-router-dom";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { AuthProvider } from "@/contexts/AuthContext";
import { ThemeProvider } from "@/contexts/ThemeContext";
import Layout from "@/components/Layout";
import ProtectedRoute from "@/components/ProtectedRoute";
import Index from "./pages/Index.tsx";
import Auth from "./pages/Auth.tsx";
import Profile from "./pages/Profile.tsx";
import Messages from "./pages/Messages.tsx";
import Settings from "./pages/Settings.tsx";
import AIAssistant from "./pages/AIAssistant.tsx";
import Friends from "./pages/Friends.tsx";
import Marketplace from "./pages/Marketplace.tsx";
import Watch from "./pages/Watch.tsx";
import Saved from "./pages/Saved.tsx";
import Events from "./pages/Events.tsx";
import Privacy from "./pages/Privacy.tsx";
import NotFound from "./pages/NotFound.tsx";

const queryClient = new QueryClient();

const App = () => (
  <QueryClientProvider client={queryClient}>
    <ThemeProvider>
      <TooltipProvider>
        <Toaster />
        <Sonner />
        <BrowserRouter>
          <AuthProvider>
          <Routes>
            <Route path="/auth" element={<Auth />} />
            <Route path="/privacy" element={<Privacy />} />
            <Route element={<ProtectedRoute />}>
              <Route element={<Layout />}>
                <Route path="/" element={<Index />} />
                <Route path="/u/:username" element={<Profile />} />
              <Route path="/messages" element={<Messages />} />
              <Route path="/messages/:username" element={<Messages />} />
              <Route path="/settings" element={<Settings />} />
              <Route path="/ai/:section" element={<AIAssistant />} />
              <Route path="/friends" element={<Friends />} />
              <Route path="/marketplace" element={<Marketplace />} />
              <Route path="/watch" element={<Watch />} />
              <Route path="/saved" element={<Saved />} />
              <Route path="/events" element={<Events />} />
              </Route>
            </Route>
            {/* ADD ALL CUSTOM ROUTES ABOVE THE CATCH-ALL "*" ROUTE */}
            <Route path="*" element={<NotFound />} />
          </Routes>
          </AuthProvider>
        </BrowserRouter>
      </TooltipProvider>
    </ThemeProvider>
  </QueryClientProvider>
);

export default App;
