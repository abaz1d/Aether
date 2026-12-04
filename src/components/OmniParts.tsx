import { useState, type CSSProperties } from "react";
import { faviconSrc, highlightSegments, siteTile } from "../lib/browserSearch";
import type { PaletteItem } from "../lib/palette";

/** Row icon: the site's favicon (or a coloured letter tile) for rows that open a page, else the glyph. */
export function OmniIcon({ item, glyph }: { item: PaletteItem; glyph: string }) {
  const [failedSrc, setFailedSrc] = useState<string | null>(null);

  if (!item.pageUrl) {
    return (
      <span className="omni-icon" aria-hidden="true">
        {glyph}
      </span>
    );
  }

  const src = faviconSrc(item.pageUrl);
  const showImage = src !== null && failedSrc !== src;
  const tile = siteTile(item.pageUrl);
  return (
    <span
      className={`omni-icon is-site${showImage ? "" : " is-letter"}`}
      style={{ "--tile-hue": tile.hue } as CSSProperties}
      aria-hidden="true"
    >
      {showImage ? (
        <img
          src={src}
          alt=""
          width={18}
          height={18}
          loading="lazy"
          decoding="async"
          draggable={false}
          onError={() => setFailedSrc(src)}
        />
      ) : (
        tile.letter
      )}
    </span>
  );
}

/** Text with the words the person typed emphasised. */
export function Highlight({ text, term }: { text: string; term: string }) {
  return (
    <>
      {highlightSegments(text, term).map((part, i) =>
        part.match ? (
          <mark key={i} className="omni-mark">
            {part.text}
          </mark>
        ) : (
          <span key={i}>{part.text}</span>
        ),
      )}
    </>
  );
}
