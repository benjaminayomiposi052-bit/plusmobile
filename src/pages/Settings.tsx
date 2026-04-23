import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import HandlePicker from "@/components/HandlePicker";

const Settings = () => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [currentUsername, setCurrentUsername] = useState<string>("");
  const [username, setUsername] = useState("");
  const [valid, setValid] = useState(false);
  const [busy, setBusy] = useState(false);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    if (!user) return;
    (async () => {
      const { data } = await supabase
        .from("profiles")
        .select("username")
        .eq("id", user.id)
        .maybeSingle();
      if (data?.username) {
        setCurrentUsername(data.username);
        setUsername(data.username);
      }
      setLoaded(true);
    })();
  }, [user]);

  const save = async () => {
    if (!user || !valid || username === currentUsername) return;
    setBusy(true);
    const { error } = await supabase
      .from("profiles")
      .update({ username })
      .eq("id", user.id);
    setBusy(false);
    if (error) {
      toast.error(error.message);
      return;
    }
    toast.success("Handle updated");
    setCurrentUsername(username);
    navigate(`/u/${username}`);
  };

  if (!loaded) {
    return (
      <div className="flex justify-center py-20">
        <div className="h-6 w-6 animate-spin rounded-full border-2 border-primary border-t-transparent" />
      </div>
    );
  }

  return (
    <div className="space-y-4 animate-fade-in">
      <Card className="p-6">
        <h1 className="text-2xl font-bold">Account settings</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Manage your public identity on Pulse.
        </p>
      </Card>
      <Card className="p-6">
        <h2 className="text-base font-semibold">Your handle</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          People mention and find you with @{currentUsername}.
        </p>
        <div className="mt-4">
          <HandlePicker
            value={username}
            onChange={setUsername}
            onValidityChange={setValid}
            excludeUsername={currentUsername}
            seed={currentUsername}
          />
        </div>
        <div className="mt-5 flex justify-end gap-2">
          <Button
            variant="outline"
            onClick={() => setUsername(currentUsername)}
            disabled={busy || username === currentUsername}
          >
            Reset
          </Button>
          <Button
            onClick={save}
            disabled={busy || !valid || username === currentUsername}
          >
            {busy ? "Saving…" : "Save handle"}
          </Button>
        </div>
      </Card>
    </div>
  );
};

export default Settings;