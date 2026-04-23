import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Textarea } from "@/components/ui/textarea";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { toast } from "sonner";

const MAX = 500;

const Composer = ({ onPosted }: { onPosted?: () => void }) => {
  const { user } = useAuth();
  const [content, setContent] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const submit = async () => {
    if (!user || !content.trim()) return;
    setSubmitting(true);
    const { error } = await supabase.from("posts").insert({
      user_id: user.id,
      content: content.trim(),
    });
    setSubmitting(false);
    if (error) {
      toast.error(error.message);
      return;
    }
    setContent("");
    onPosted?.();
  };

  return (
    <Card className="p-4">
      <Textarea
        value={content}
        onChange={(e) => setContent(e.target.value.slice(0, MAX))}
        placeholder="What's happening?"
        className="min-h-[80px] resize-none border-0 bg-transparent text-base focus-visible:ring-0"
      />
      <div className="mt-2 flex items-center justify-between">
        <span className={`text-xs ${content.length > MAX - 50 ? "text-destructive" : "text-muted-foreground"}`}>
          {content.length}/{MAX}
        </span>
        <Button onClick={submit} disabled={!content.trim() || submitting} size="sm">
          {submitting ? "Posting..." : "Post"}
        </Button>
      </div>
    </Card>
  );
};

export default Composer;