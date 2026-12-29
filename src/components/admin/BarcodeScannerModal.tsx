'use client';

import React, { useEffect, useRef, useState } from 'react';
import { Camera, X, ScanBarcode, AlertCircle, Keyboard } from 'lucide-react';

interface BarcodeScannerModalProps {
  open: boolean;
  onClose: () => void;
  onDetected: (code: string) => void;
  title?: string;
}

export default function BarcodeScannerModal({
  open,
  onClose,
  onDetected,
  title = 'Scan Barcode / SKU',
}: BarcodeScannerModalProps) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const rafRef = useRef<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [cameraActive, setCameraActive] = useState(false);
  const [manualCode, setManualCode] = useState('');

  useEffect(() => {
    if (!open) return;

    let cancelled = false;
    setError(null);
    setCameraActive(false);

    const startScanner = async () => {
      if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
        setError('Camera is unavailable on this browser. Enter SKU or barcode below.');
        return;
      }

      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: { ideal: 'environment' } },
          audio: false,
        });
        if (cancelled) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play();
          setCameraActive(true);
        }

        const BarcodeDetectorCtor = (window as any).BarcodeDetector;
        if (!BarcodeDetectorCtor) {
          setError('Live auto-decode is not supported by this browser. Use manual entry or a USB/Bluetooth scanner.');
          return;
        }

        const detector = new BarcodeDetectorCtor({
          formats: ['ean_13', 'ean_8', 'code_128', 'code_39', 'qr_code', 'upc_a', 'upc_e'],
        });

        const scanFrame = async () => {
          if (cancelled || !videoRef.current) return;
          try {
            if (videoRef.current.readyState >= 2) {
              const codes = await detector.detect(videoRef.current);
              if (codes && codes.length > 0 && codes[0].rawValue) {
                onDetected(codes[0].rawValue.trim());
                onClose();
                return;
              }
            }
          } catch {
            // ignore transient frame read errors
          }
          rafRef.current = requestAnimationFrame(scanFrame);
        };

        rafRef.current = requestAnimationFrame(scanFrame);
      } catch (err: any) {
        setError(
          err?.name === 'NotAllowedError'
            ? 'Camera permission denied. Allow camera access or enter the barcode manually.'
            : 'Could not open rear camera. Enter SKU/barcode manually below.'
        );
      }
    };

    startScanner();

    return () => {
      cancelled = true;
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((t) => t.stop());
        streamRef.current = null;
      }
    };
  }, [open, onClose, onDetected]);

  if (!open) return null;

  const handleManualSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!manualCode.trim()) return;
    onDetected(manualCode.trim());
    setManualCode('');
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4">
      <div className="bg-white w-full sm:max-w-md rounded-t-2xl sm:rounded-2xl overflow-hidden shadow-2xl border border-slate-200">
        <div className="px-4 py-3 border-b border-slate-100 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <ScanBarcode className="w-4 h-4 text-brand-600" />
            <h3 className="text-sm font-black text-slate-900">{title}</h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100"
            aria-label="Close scanner"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-4 space-y-3">
          {/* Camera Preview Viewport */}
          <div className="relative w-full aspect-[4/3] bg-slate-950 rounded-xl overflow-hidden flex items-center justify-center">
            <video
              ref={videoRef}
              playsInline
              muted
              className={`w-full h-full object-cover ${cameraActive ? 'opacity-100' : 'opacity-0'}`}
            />
            {cameraActive && (
              <div className="absolute inset-0 pointer-events-none flex items-center justify-center">
                <div className="w-4/5 h-24 border-2 border-emerald-400 rounded-lg shadow-[0_0_0_9999px_rgba(15,23,42,0.45)] relative">
                  <div className="absolute left-2 right-2 top-1/2 h-0.5 bg-red-500 animate-pulse" />
                </div>
              </div>
            )}
            {!cameraActive && (
              <div className="text-center text-slate-400 px-4">
                <Camera className="w-7 h-7 mx-auto mb-1.5 opacity-70" />
                <p className="text-xs">Initializing camera...</p>
              </div>
            )}
          </div>

          {error && (
            <div className="p-2.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-800 text-xs flex items-start gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          {/* Manual / USB Scanner Input Fallback */}
          <form onSubmit={handleManualSubmit} className="space-y-2 pt-1">
            <label className="text-[11px] font-bold text-slate-500 uppercase flex items-center gap-1.5">
              <Keyboard className="w-3.5 h-3.5" /> Manual Barcode or SKU Entry
            </label>
            <div className="flex gap-2">
              <input
                type="text"
                value={manualCode}
                onChange={(e) => setManualCode(e.target.value)}
                placeholder="Type or scan SKU / barcode..."
                className="flex-1 h-10 px-3 text-xs border border-slate-300 rounded-xl bg-slate-50 focus:bg-white focus:outline-hidden focus:border-brand-500"
              />
              <button
                type="submit"
                className="px-4 h-10 rounded-xl bg-brand-600 hover:bg-brand-700 text-white text-xs font-bold shrink-0"
              >
                Lookup
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}
