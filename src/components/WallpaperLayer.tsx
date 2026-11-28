import { memo } from "react";
import type { WallpaperPreset, WeatherMood } from "../types";

interface WallpaperLayerProps {
  preset: WallpaperPreset;
  animated: boolean;
  customWallpaper: string;
  weatherMood: WeatherMood;
}

export const WallpaperLayer = memo(function WallpaperLayer({
  preset,
  animated,
  customWallpaper,
  weatherMood,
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
      data-weather-mood={weatherMood}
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
