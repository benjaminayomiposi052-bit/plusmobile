import { Palette, Check } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { WALLPAPERS } from "@/lib/chatWallpaper";

interface Props {
  value: string;
  onChange: (id: string) => void;
  className?: string;
}

const ChatWallpaperPicker = ({ value, onChange, className }: Props) => (
  <Popover>
    <PopoverTrigger asChild>
      <Button
        variant="ghost"
        size="icon"
        aria-label="Change chat wallpaper"
        className={`h-9 w-9 text-primary active:scale-95 transition-transform ${className ?? ""}`}
      >
        <Palette className="h-5 w-5" />
      </Button>
    </PopoverTrigger>
    <PopoverContent align="end" className="w-64 p-3">
      <div className="mb-2 text-sm font-semibold">Chat wallpaper</div>
      <div className="grid grid-cols-4 gap-2">
        {WALLPAPERS.map((w) => (
          <button
            key={w.id}
            type="button"
            title={w.name}
            aria-label={w.name}
            onClick={() => onChange(w.id)}
            className={`relative h-12 rounded-lg border transition-transform active:scale-95 ${
              value === w.id ? "border-primary ring-2 ring-primary/40" : "border-border"
            }`}
            style={{ background: w.css }}
          >
            {value === w.id && (
              <Check className="absolute inset-0 m-auto h-4 w-4 text-primary" />
            )}
          </button>
        ))}
      </div>
    </PopoverContent>
  </Popover>
);

export default ChatWallpaperPicker;
