import { memo } from "react";
import type { WallpaperPreset } from "../types";

interface WallpaperLayerProps {
  preset: WallpaperPreset;
  animated: boolean;
  customWallpaper: string;
}

export const WallpaperLayer = memo(function WallpaperLayer({
  preset,
  animated,
  customWallpaper,
}: WallpaperLayerProps) {
  const daySeed = new Date().toISOString().slice(0, 10);
  const imageUrl =
    preset === "picsum"
      ? `https://picsum.photos/seed/${daySeed}/1920/1080`
      : preset === "custom" && customWallpaper
        ? customWallpaper
        : "";

  return (
    <div
      className="wallpaper-layer"
      data-preset={preset}
      data-animated={String(animated)}
      aria-hidden="true"
    >
      <div className="wallpaper-mesh">
        <div className="wallpaper-orb orb-1" />
        <div className="wallpaper-orb orb-2" />
      </div>
      <div
        className={`wallpaper-image${imageUrl ? " active" : ""}`}
        style={imageUrl ? { backgroundImage: `url("${imageUrl}")` } : undefined}
      />
      <div className="wallpaper-scrim" />
    </div>
  );
});
