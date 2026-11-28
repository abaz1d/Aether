import { memo, useEffect, useRef, useState } from "react";
import { Button, SearchField, SegmentedControl } from "glisse";
import { resolveLocation } from "../lib/location";
import { ensureIndonesiaCities } from "../lib/sholat";
import { searchCities } from "../lib/weather";
import type { CitySearchResult, DetectedLocation, IndonesiaCity, SholatMode, SholatSettings } from "../types";
import { CloseIcon } from "./Icons";
import { NativeDialog } from "./NativeDialog";

interface SholatCityDialogProps {
  open: boolean;
  sholatSettings: SholatSettings;
  onClose: () => void;
  onSelectIndonesiaCity: (city: IndonesiaCity) => Promise<void>;
  onSelectGlobalCity: (city: CitySearchResult) => Promise<void>;
  onDetectedLocation: (detected: DetectedLocation) => Promise<void>;
}

const MODE_ITEMS = [
  { value: "indonesia", label: "Indonesia" },
  { value: "international", label: "Global" },
];

function SholatCityDialogBody({
  sholatSettings,
  onClose,
  onSelectIndonesiaCity,
  onSelectGlobalCity,
  onDetectedLocation,
}: Omit<SholatCityDialogProps, "open">) {
  const [mode, setMode] = useState<SholatMode>(sholatSettings.mode || "indonesia");
  const [query, setQuery] = useState("");
  const [idCities, setIdCities] = useState<IndonesiaCity[]>([]);
  const [intlCities, setIntlCities] = useState<CitySearchResult[]>([]);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [feedbackError, setFeedbackError] = useState<string | null>(null);
  const [detecting, setDetecting] = useState(false);

  const searchInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    requestAnimationFrame(() => searchInputRef.current?.focus());
  }, []);

  useEffect(() => {
    let cancelled = false;

    if (mode === "indonesia") {
      setStatusMsg(idCities.length === 0 ? "Memuat daftar kota Indonesia..." : null);
      ensureIndonesiaCities()
        .then((cities) => {
          if (cancelled) return;
          setIdCities(cities);
          setStatusMsg(null);
        })
        .catch(() => {
          if (!cancelled) setStatusMsg("Gagal memuat kota dari myQuran.");
        });
      return () => {
        cancelled = true;
      };
    }

    const q = query.trim();
    if (q.length < 2) {
      setIntlCities([]);
      setStatusMsg("Ketik minimal 2 huruf nama kota global...");
      return () => {
        cancelled = true;
      };
    }

    setStatusMsg("Mencari koordinat kota...");
    const timer = window.setTimeout(() => {
      searchCities(q)
        .then((results) => {
          if (cancelled) return;
          setIntlCities(results);
          setStatusMsg(results.length === 0 ? "Kota tidak ditemukan." : null);
        })
        .catch(() => {
          if (!cancelled) setStatusMsg("Gagal mencari lokasi global.");
        });
    }, 220);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [mode, query, idCities.length]);

  const filteredIdCities = query.trim()
    ? idCities.filter((c) => c.lokasi.toLowerCase().includes(query.trim().toLowerCase()))
    : idCities;

  const handleDetectLocation = async () => {
    setDetecting(true);
    setFeedbackError(null);
    try {
      const detected = await resolveLocation({ preferGPS: true, bypassCache: true });
      await onDetectedLocation(detected);
      onClose();
    } catch {
      setFeedbackError("Gagal mendeteksi lokasi perangkat. Pastikan izin lokasi diaktifkan.");
    } finally {
      setDetecting(false);
    }
  };

  return (
    <>
      <div className="dialog-header">
        <h2 id="sholatCityDialogTitle">Lokasi Jadwal Sholat</h2>
        <Button icon={<CloseIcon />} aria-label="Tutup pilihan kota" onClick={onClose} />
      </div>

      <div className="dialog-body">
        <div className="sholat-dialog-controls">
          <SegmentedControl
            className="sholat-mode-segmented"
            aria-label="Sumber jadwal sholat"
            items={MODE_ITEMS}
            value={mode}
            onValueChange={(val) => setMode(val as SholatMode)}
          />
          <Button
            disabled={detecting}
            title="Deteksi kota sholat dari lokasi perangkat"
            onClick={() => void handleDetectLocation()}
          >
            {detecting ? "Mendeteksi..." : "Deteksi Lokasi"}
          </Button>
        </div>

        {feedbackError ? (
          <p className="inline-feedback" data-tone="error" role="status" aria-live="polite">
            {feedbackError}
          </p>
        ) : null}

        <SearchField
          ref={searchInputRef}
          className="city-search-input"
          value={query}
          onValueChange={setQuery}
          placeholder="Cari nama kota (misal: Jakarta, Surabaya, Bandung)..."
          aria-label="Cari nama kota jadwal sholat"
        />

        <div className="city-results-list" role="listbox" aria-label="Daftar kota">
          {statusMsg ? (
            <p className="todo-empty">{statusMsg}</p>
          ) : mode === "indonesia" ? (
            filteredIdCities.length === 0 ? (
              <p className="todo-empty">Kota tidak ditemukan.</p>
            ) : (
              filteredIdCities.slice(0, 40).map((city) => {
                const isActive =
                  sholatSettings.mode === "indonesia" && sholatSettings.cityId === city.id;
                return (
                  <button
                    key={city.id}
                    type="button"
                    className={`city-option-btn${isActive ? " is-active" : ""}`}
                    onClick={async () => {
                      await onSelectIndonesiaCity(city);
                      onClose();
                    }}
                  >
                    <span>{city.lokasi}</span>
                    <span className="city-option-meta">ID: {city.id}</span>
                  </button>
                );
              })
            )
          ) : intlCities.length === 0 ? (
            <p className="todo-empty">Kota tidak ditemukan.</p>
          ) : (
            intlCities.slice(0, 40).map((city, idx) => (
              <button
                key={`${city.name}-${city.latitude}-${idx}`}
                type="button"
                className="city-option-btn"
                onClick={async () => {
                  await onSelectGlobalCity(city);
                  onClose();
                }}
              >
                <span>
                  {city.name}, {city.country || ""}
                </span>
                <span className="city-option-meta">
                  {Number(city.latitude).toFixed(2)}, {Number(city.longitude).toFixed(2)}
                </span>
              </button>
            ))
          )}
        </div>
      </div>
    </>
  );
}

export const SholatCityDialog = memo(function SholatCityDialog({
  open,
  onClose,
  ...rest
}: SholatCityDialogProps) {
  return (
    <NativeDialog
      open={open}
      onClose={onClose}
      className="lg-dialog sholat-city-dialog"
      ariaLabelledBy="sholatCityDialogTitle"
    >
      {open ? <SholatCityDialogBody onClose={onClose} {...rest} /> : null}
    </NativeDialog>
  );
});
