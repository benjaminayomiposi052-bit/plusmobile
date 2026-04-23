import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { toast } from "sonner";
import HandlePicker from "@/components/HandlePicker";

const Auth = () => {
  const navigate = useNavigate();
  const { user, loading } = useAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [username, setUsername] = useState("");
  const [busy, setBusy] = useState(false);
  const [handleValid, setHandleValid] = useState(false);

  useEffect(() => {
    if (!loading && user) navigate("/");
  }, [user, loading, navigate]);

  const signIn = async () => {
    setBusy(true);
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    setBusy(false);
    if (error) toast.error(error.message);
    else navigate("/");
  };

  const signUp = async () => {
    if (!handleValid) {
      toast.error("Pick an available handle first");
      return;
    }
    setBusy(true);
    const { error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        emailRedirectTo: `${window.location.origin}/`,
        data: { username: username.trim() || undefined },
      },
    });
    setBusy(false);
    if (error) toast.error(error.message);
    else toast.success("Welcome! You're signed in.");
  };

  return (
    <div className="min-h-screen bg-background">
      <div className="mx-auto grid min-h-screen max-w-6xl items-center gap-12 px-6 py-10 md:grid-cols-2">
        <div className="text-center md:text-left">
          <h1
            className="text-5xl font-black md:text-7xl bg-clip-text text-transparent"
            style={{ backgroundImage: "var(--gradient-warm)" }}
          >
            pulse
          </h1>
          <p className="mt-2 max-w-md text-xl text-foreground md:text-2xl">
            Connect with friends and the world around you on Pulse.
          </p>
        </div>
        <Card className="w-full max-w-md justify-self-center p-6 shadow-[var(--shadow-elegant)] md:justify-self-end">
        <Tabs defaultValue="signin">
          <TabsList className="grid w-full grid-cols-2">
            <TabsTrigger value="signin">Sign in</TabsTrigger>
            <TabsTrigger value="signup">Sign up</TabsTrigger>
          </TabsList>
          <TabsContent value="signin" className="mt-4 space-y-3">
            <Input type="email" placeholder="Email" value={email} onChange={(e) => setEmail(e.target.value)} className="h-12" />
            <Input type="password" placeholder="Password" value={password} onChange={(e) => setPassword(e.target.value)} className="h-12" />
            <Button className="h-12 w-full text-base font-semibold" onClick={signIn} disabled={busy || !email || !password}>
              {busy ? "Signing in..." : "Sign in"}
            </Button>
          </TabsContent>
          <TabsContent value="signup" className="mt-4 space-y-3">
            <Input
              type="email"
              placeholder="Email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="h-12"
            />
            <HandlePicker
              value={username}
              onChange={setUsername}
              onValidityChange={setHandleValid}
              seed={email.split("@")[0]}
            />
            <Input
              type="password"
              placeholder="Password (min 6 chars)"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="h-12"
            />
            <Button
              className="h-12 w-full text-base font-semibold"
              onClick={signUp}
              disabled={busy || !email || password.length < 6 || !handleValid}
            >
              {busy ? "Creating..." : "Create account"}
            </Button>
          </TabsContent>
        </Tabs>
      </Card>
      </div>
    </div>
  );
};

export default Auth;