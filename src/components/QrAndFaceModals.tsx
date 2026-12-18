import { useEffect, useRef, useState } from "react";
import QRCode from "qrcode";
import jsQR from "jsqr";
import {
  Camera,
  CheckCircle2,
  Download,
  QrCode,
  ScanFace,
  ShieldCheck,
  X,
} from "lucide-react";
import type { BookEdition } from "../data/books";
import { extractFaceDescriptor } from "../lib/faceLock";

/* ── 1. Live Scannable QR Code Generator & Download Modal ── */
interface BookQrModalProps {
  book: BookEdition;
  onClose: () => void;
  onAllocateScan?: (qrCode: string) => void;
}

export function BookQrModal({ book, onClose, onAllocateScan }: BookQrModalProps) {
  const codeValue = book.qrCode || book.rfidUid || book.id;
  const [qrDataUrl, setQrDataUrl] = useState<string>("");

  useEffect(() => {
    let active = true;
    void QRCode.toDataURL(codeValue, {
      width: 280,
      margin: 2,
      color: { dark: "#1e293b", light: "#ffffff" },
    }).then((url) => {
      if (active) setQrDataUrl(url);
    });
    return () => {
      active = false;
    };
  }, [codeValue]);

  const handleDownload = () => {
    if (!qrDataUrl) return;
    const link = document.createElement("a");
    link.href = qrDataUrl;
    link.download = `${codeValue}-${book.title.toLowerCase().replace(/[^a-z0-9]+/g, "-")}.png`;
    link.click();
  };

  return (
    <div className="admin-modal-backdrop" role="dialog" aria-modal="true" onClick={onClose}>
      <div
        className="brutal-student-card"
        style={{ maxWidth: 420 }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="brutal-card-topstrip" style={{ gridTemplateColumns: "1fr auto" }}>
          <span>YCP Library · Book QR Label</span>
          <span>{book.shelf}</span>
        </div>

        <div className="brutal-card-body" style={{ textAlign: "center" }}>
          <div
            style={{
              display: "inline-flex",
              padding: 14,
              borderRadius: 18,
              background: "#ffffff",
              border: "2px solid #334155",
              boxShadow: "5px 5px 0px #c7d2fe",
              marginBottom: 14,
            }}
          >
            {qrDataUrl ? (
              <img
                src={qrDataUrl}
                alt={`QR code for ${book.title}`}
                style={{ width: 200, height: 200, display: "block" }}
              />
            ) : (
              <div style={{ width: 200, height: 200, display: "grid", placeItems: "center" }}>
                Generating QR...
              </div>
            )}
          </div>

          <h3 className="brutal-name" style={{ fontSize: "1.12rem" }}>
            {book.title}
          </h3>
          <div style={{ fontSize: "0.8rem", color: "#475569", marginTop: 3 }}>
            {book.author} · {book.category}
          </div>

          <div
            className="brutal-chip-row"
            style={{ justifyContent: "center", marginTop: 10, marginBottom: 4 }}
          >
            <span className="brutal-chip amber font-mono">{codeValue}</span>
            <span className="brutal-chip">
              {book.availableCopies ?? 6}/{book.totalCopies ?? 6} Copies
            </span>
          </div>

          <div className="brutal-card-footer" style={{ justifyContent: "center" }}>
            <button type="button" className="brutal-btn blue" onClick={handleDownload}>
              <Download size={14} />
              <span>Download QR</span>
            </button>
            {onAllocateScan && (
              <button
                type="button"
                className="brutal-btn mint"
                onClick={() => {
                  onClose();
                  onAllocateScan(codeValue);
                }}
              >
                <QrCode size={14} />
                <span>Allocate via QR</span>
              </button>
            )}
            <button type="button" className="brutal-btn" onClick={onClose}>
              <X size={14} />
              <span>Close</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

/* ── 2. Camera QR Code Scanner Modal (jsQR + Manual Fallback) ── */
interface QrScannerModalProps {
  title?: string;
  books: BookEdition[];
  initialMode?: "intake" | "handover" | "return";
  onDetected: (payload: {
    qrCode: string;
    mode: "intake" | "handover" | "return";
  }) => void;
  onClose: () => void;
}

export function QrScannerModal({
  title = "QR Code Book Scanner",
  books,
  initialMode = "intake",
  onDetected,
  onClose,
}: QrScannerModalProps) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [mode, setMode] = useState<"intake" | "handover" | "return">(initialMode);
  const [manualCode, setManualCode] = useState<string>(
    books[0]?.qrCode || books[0]?.rfidUid || ""
  );
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [scanning, setScanning] = useState(true);

  useEffect(() => {
    let stream: MediaStream | null = null;
    let rafId = 0;
    let cancelled = false;

    const startCamera = async () => {
      if (!navigator.mediaDevices?.getUserMedia) {
        setCameraError("Camera API unavailable. Pick or enter a QR code below.");
        return;
      }
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: "environment", width: { ideal: 640 }, height: { ideal: 480 } },
        });
        if (cancelled) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play();
        }

        const tick = () => {
          if (cancelled || !scanning) return;
          const video = videoRef.current;
          const canvas = canvasRef.current;
          if (video && canvas && video.readyState === video.HAVE_ENOUGH_DATA) {
            canvas.width = video.videoWidth;
            canvas.height = video.videoHeight;
            const ctx = canvas.getContext("2d", { willReadFrequently: true });
            if (ctx) {
              ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
              const imgData = ctx.getImageData(0, 0, canvas.width, canvas.height);
              const code = jsQR(imgData.data, imgData.width, imgData.height, {
                inversionAttempts: "dontInvert",
              });
              if (code?.data) {
                setScanning(false);
                onDetected({ qrCode: code.data.trim().toUpperCase(), mode });
                return;
              }
            }
          }
          rafId = requestAnimationFrame(tick);
        };
        rafId = requestAnimationFrame(tick);
      } catch {
        setCameraError("Camera permission declined or no webcam found. Use quick QR selector below.");
      }
    };

    void startCamera();

    return () => {
      cancelled = true;
      if (rafId) cancelAnimationFrame(rafId);
      if (stream) stream.getTracks().forEach((t) => t.stop());
    };
  }, [mode, onDetected, scanning]);

  return (
    <div className="admin-modal-backdrop" role="dialog" aria-modal="true" onClick={onClose}>
      <div
        className="admin-modal-card-sm"
        style={{ maxWidth: 520 }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="admin-toolbar-row" style={{ marginBottom: 12 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            <span className="kept-icon-badge blue">
              <QrCode size={16} />
            </span>
            <div>
              <strong style={{ fontSize: "1.02rem", color: "#0f172a" }}>{title}</strong>
              <div style={{ fontSize: "0.75rem", color: "#64748b" }}>
                Point a book QR label at the camera or select a book QR code manually
              </div>
            </div>
          </div>
          <button type="button" className="admin-mini-btn" onClick={onClose}>
            <X size={14} /> Close
          </button>
        </div>

        <div className="admin-subtabs" style={{ marginBottom: 12, width: "100%" }}>
          {(["intake", "handover", "return"] as const).map((m) => (
            <button
              key={m}
              type="button"
              className={`admin-subtab ${mode === m ? "active" : ""}`}
              style={{ flex: 1, textTransform: "capitalize" }}
              onClick={() => setMode(m)}
            >
              {m === "intake" ? "Allocate (Intake)" : m === "handover" ? "Counter Handover" : "Return Scan"}
            </button>
          ))}
        </div>

        <div className="qr-camera-box">
          {cameraError ? (
            <div className="qr-camera-fallback">
              <Camera size={24} color="#64748b" />
              <span>{cameraError}</span>
            </div>
          ) : (
            <>
              <video ref={videoRef} playsInline muted className="qr-video-feed" />
              <div className="qr-reticle" aria-hidden="true" />
            </>
          )}
          <canvas ref={canvasRef} style={{ display: "none" }} />
        </div>

        <div style={{ marginTop: 14 }}>
          <label className="field-label" htmlFor="qr-manual-select">
            Quick Book QR Selector / Manual Code
          </label>
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
            <select
              id="qr-manual-select"
              className="text-box"
              style={{ flex: 1, minWidth: 200 }}
              value={manualCode}
              onChange={(e) => setManualCode(e.target.value)}
            >
              {books.map((b) => (
                <option key={b.id} value={b.qrCode || b.rfidUid}>
                  {b.qrCode || b.rfidUid} — {b.title} ({b.status})
                </option>
              ))}
            </select>
            <input
              className="text-box font-mono"
              style={{ width: 135 }}
              placeholder="QR-BK-..."
              value={manualCode}
              onChange={(e) => setManualCode(e.target.value)}
            />
            <button
              type="button"
              className="kept-primary-black-btn inline"
              disabled={!manualCode.trim()}
              onClick={() => onDetected({ qrCode: manualCode.trim().toUpperCase(), mode })}
            >
              <QrCode size={14} />
              <span>Scan QR</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

/* ── 3. Face Lock Modal (Enroll & Verify for Student & Admin) ── */
interface FaceLockModalProps {
  mode: "enroll-student" | "enroll-admin" | "verify-student" | "verify-admin";
  subjectLabel: string;
  onCapture: (payload: { descriptor: number[]; previewDataUrl: string }) => Promise<{
    ok: boolean;
    message?: string;
  }>;
  onClose: () => void;
}

export function FaceLockModal({
  mode,
  subjectLabel,
  onCapture,
  onClose,
}: FaceLockModalProps) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [cameraReady, setCameraReady] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [statusMsg, setStatusMsg] = useState<{ text: string; isError?: boolean } | null>(null);

  const isEnroll = mode === "enroll-student" || mode === "enroll-admin";

  useEffect(() => {
    let stream: MediaStream | null = null;
    let cancelled = false;

    const start = async () => {
      if (!navigator.mediaDevices?.getUserMedia) {
        setCameraError("Browser camera access is unavailable on this device.");
        return;
      }
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: "user", width: { ideal: 640 }, height: { ideal: 480 } },
        });
        if (cancelled) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play();
          setCameraReady(true);
        }
      } catch {
        setCameraError("Please allow webcam access to use Face Lock.");
      }
    };

    void start();
    return () => {
      cancelled = true;
      if (stream) stream.getTracks().forEach((t) => t.stop());
    };
  }, []);

  const handleCaptureClick = async () => {
    if (!videoRef.current || busy) return;
    setBusy(true);
    setStatusMsg(null);
    try {
      const captured = await extractFaceDescriptor(videoRef.current);
      const res = await onCapture({
        descriptor: captured.descriptor,
        previewDataUrl: captured.previewDataUrl,
      });
      if (res.ok) {
        setStatusMsg({
          text:
            res.message ||
            (isEnroll ? "Face Lock enrolled successfully." : "Face verified! Unlocking..."),
        });
        window.setTimeout(onClose, 550);
      } else {
        setStatusMsg({
          text: res.message || "Face did not match. Adjust lighting and try again.",
          isError: true,
        });
      }
    } catch (err) {
      setStatusMsg({
        text: err instanceof Error ? err.message : "Unable to capture face frame.",
        isError: true,
      });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="admin-modal-backdrop" role="dialog" aria-modal="true" onClick={onClose}>
      <div
        className="brutal-student-card"
        style={{ maxWidth: 460 }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="brutal-card-topstrip" style={{ gridTemplateColumns: "1fr auto" }}>
          <span>
            <ScanFace size={13} style={{ display: "inline", verticalAlign: "-2px", marginRight: 5 }} />
            {isEnroll ? "Enroll Face Lock" : "Face Lock Verification"}
          </span>
          <span>{mode.includes("admin") ? "Admin" : "Student"}</span>
        </div>

        <div className="brutal-card-body">
          <div style={{ textAlign: "center", marginBottom: 12 }}>
            <strong style={{ fontSize: "1.02rem", color: "#0f172a" }}>{subjectLabel}</strong>
            <div style={{ fontSize: "0.78rem", color: "#475569", marginTop: 2 }}>
              {isEnroll
                ? "Look straight into the camera to save your Face Lock signature."
                : "Center your face inside the oval frame to unlock access."}
            </div>
          </div>

          <div className="face-camera-stage">
            {cameraError ? (
              <div className="qr-camera-fallback">
                <Camera size={26} color="#64748b" />
                <span>{cameraError}</span>
              </div>
            ) : (
              <>
                <video
                  ref={videoRef}
                  playsInline
                  muted
                  className="face-video-feed"
                />
                <div className={`face-oval-guide ${busy ? "scanning" : ""}`} aria-hidden="true" />
              </>
            )}
          </div>

          {statusMsg && (
            <div
              className={`subscribe-status ${statusMsg.isError ? "error" : ""}`}
              style={{ marginTop: 12, marginBottom: 0 }}
            >
              {statusMsg.text}
            </div>
          )}

          <div className="brutal-card-footer" style={{ justifyContent: "space-between" }}>
            <span style={{ fontSize: "0.72rem", color: "#64748b", display: "inline-flex", alignItems: "center", gap: 5 }}>
              <ShieldCheck size={13} /> Local biometric descriptor
            </span>
            <div style={{ display: "flex", gap: 8 }}>
              <button type="button" className="brutal-btn" onClick={onClose}>
                <X size={14} /> Cancel
              </button>
              <button
                type="button"
                className="brutal-btn blue"
                disabled={!cameraReady || busy || Boolean(cameraError)}
                onClick={() => void handleCaptureClick()}
              >
                {isEnroll ? <CheckCircle2 size={14} /> : <ScanFace size={14} />}
                <span>
                  {busy
                    ? "Scanning..."
                    : isEnroll
                      ? "Save Face Lock"
                      : "Verify & Unlock"}
                </span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
