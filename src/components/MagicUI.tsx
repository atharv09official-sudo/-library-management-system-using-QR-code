import { useEffect, useRef, useState } from "react";
import type { ButtonHTMLAttributes, CSSProperties, ReactNode } from "react";
import {
  ArrowRight,
  BrainCircuit,
  Cpu,
  Database,
  MailCheck,
  QrCode,
} from "lucide-react";

/**
 * MagicCard — adapted from magicui-uidev (MagicCard)
 * Tracks cursor position to cast a warm spotlight gradient across the card surface.
 */
interface MagicCardProps {
  children: ReactNode;
  className?: string;
  gradientColor?: string;
  gradientSize?: number;
  style?: CSSProperties;
}

export function MagicCard({
  children,
  className = "",
  gradientColor = "rgba(239, 35, 60, 0.09)",
  gradientSize = 260,
  style,
}: MagicCardProps) {
  const ref = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState<{ x: number; y: number; active: boolean }>({
    x: -gradientSize,
    y: -gradientSize,
    active: false,
  });

  return (
    <div
      ref={ref}
      className={`magic-card ${className}`}
      style={style}
      onPointerMove={(e) => {
        const rect = ref.current?.getBoundingClientRect();
        if (!rect) return;
        setPos({
          x: e.clientX - rect.left,
          y: e.clientY - rect.top,
          active: true,
        });
      }}
      onPointerLeave={() =>
        setPos((p) => ({ ...p, active: false }))
      }
    >
      <div
        aria-hidden="true"
        className="magic-card-glow"
        style={{
          opacity: pos.active ? 1 : 0,
          background: `radial-gradient(${gradientSize}px circle at ${pos.x}px ${pos.y}px, ${gradientColor}, transparent 75%)`,
        }}
      />
      <div className="magic-card-inner">{children}</div>
    </div>
  );
}

/**
 * InteractiveHoverButton — adapted from magicui-uidev (InteractiveHoverButton)
 * Pill CTA button with expanding dot and sliding arrow reveal.
 */
interface InteractiveHoverButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  children: ReactNode;
}

export function InteractiveHoverButton({
  children,
  className = "",
  ...props
}: InteractiveHoverButtonProps) {
  return (
    <button className={`magic-hover-btn ${className}`} {...props}>
      <span className="magic-hover-btn-default">
        <span className="magic-hover-btn-dot" />
        <span className="magic-hover-btn-label">{children}</span>
      </span>
      <span className="magic-hover-btn-reveal" aria-hidden="true">
        <span>{children}</span>
        <ArrowRight size={15} strokeWidth={2.2} />
      </span>
    </button>
  );
}

/**
 * ShimmerButton — adapted from magicui-uidev (ShimmerButton)
 * Conic shimmer sweep button for primary actions.
 */
interface ShimmerButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  children: ReactNode;
  shimmerColor?: string;
}

export function ShimmerButton({
  children,
  className = "",
  shimmerColor = "rgba(255, 244, 224, 0.8)",
  style,
  ...props
}: ShimmerButtonProps) {
  return (
    <button
      className={`magic-shimmer-btn ${className}`}
      style={{ "--shimmer-color": shimmerColor, ...style } as CSSProperties}
      {...props}
    >
      <span className="magic-shimmer-sweep" aria-hidden="true" />
      <span className="magic-shimmer-bg" aria-hidden="true" />
      <span className="magic-shimmer-content">{children}</span>
    </button>
  );
}

/**
 * NumberTicker — adapted from magicui-uidev (NumberTicker)
 * Smoothly animates numeric KPIs when scrolled into view.
 */
interface NumberTickerProps {
  value: number;
  decimals?: number;
  suffix?: string;
  prefix?: string;
}

export function NumberTicker({
  value,
  decimals = 0,
  suffix = "",
  prefix = "",
}: NumberTickerProps) {
  const [display, setDisplay] = useState(0);
  const ref = useRef<HTMLSpanElement>(null);
  const started = useRef(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const io = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting || started.current) return;
        started.current = true;
        const duration = 900;
        const start = performance.now();
        const step = (now: number) => {
          const p = Math.min(1, (now - start) / duration);
          const eased = 1 - Math.pow(1 - p, 3);
          setDisplay(value * eased);
          if (p < 1) requestAnimationFrame(step);
        };
        requestAnimationFrame(step);
      },
      { threshold: 0.2 }
    );
    io.observe(el);
    return () => io.disconnect();
  }, [value]);

  return (
    <span ref={ref} style={{ fontVariantNumeric: "tabular-nums" }}>
      {prefix}
      {display.toFixed(decimals)}
      {suffix}
    </span>
  );
}

/**
 * Highlighter — adapted from magicui-uidev (Highlighter)
 * Warm editorial marker highlight for key phrases.
 */
export function Highlighter({
  children,
  color = "rgba(55, 114, 255, 0.16)",
}: {
  children: ReactNode;
  color?: string;
}) {
  return (
    <mark
      className="magic-highlighter"
      style={{ "--hl-color": color } as CSSProperties}
    >
      {children}
    </mark>
  );
}

/**
 * BorderBeam — adapted from magicui-uidev (BorderBeam)
 * Subtle animated perimeter accent for featured containers.
 */
export function BorderBeam() {
  return <div className="magic-border-beam" aria-hidden="true" />;
}

/**
 * AvatarCircles — adapted from magicui-uidev (AvatarCircles)
 * Overlapping profile picture stack with optional "+N" badge.
 */
export interface AvatarItem {
  imageUrl: string;
  name: string;
}

export function AvatarCircles({
  avatars,
  extraCount = 0,
}: {
  avatars: AvatarItem[];
  extraCount?: number;
}) {
  return (
    <div className="avatar-circles" aria-label="Team profile avatars">
      {avatars.map((a, idx) => (
        <img
          key={idx}
          src={a.imageUrl}
          alt={a.name}
          title={a.name}
          className="avatar-circle-img"
        />
      ))}
      {extraCount > 0 && <span className="avatar-circle-extra">+{extraCount}</span>}
    </div>
  );
}

/**
 * ArchitectureFlow — animated 5-layer pipeline inspired by magicui-uidev AnimatedBeam
 * Connects UI, Logic, AI/Scheduler, Database, and SMTP Notification layers with
 * pulsing signal beams and interactive node inspection.
 */
export interface ArchitectureLayer {
  num: string;
  title: string;
  desc: string;
  tech: string;
  signal: string;
}

const LAYER_ICONS = [QrCode, Cpu, BrainCircuit, Database, MailCheck];

export function ArchitectureFlow({ layers }: { layers: ArchitectureLayer[] }) {
  const [activeIdx, setActiveIdx] = useState(0);
  const [paused, setPaused] = useState(false);

  useEffect(() => {
    if (paused) return;
    const id = setInterval(() => {
      setActiveIdx((prev) => (prev + 1) % layers.length);
    }, 2400);
    return () => clearInterval(id);
  }, [paused, layers.length]);

  const activeLayer = layers[activeIdx];

  return (
    <div
      className="arch-flow-wrap"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
    >
      <div className="arch-pipeline" role="tablist" aria-label="System architecture layers">
        {layers.map((layer, idx) => {
          const Icon = LAYER_ICONS[idx % LAYER_ICONS.length];
          const isActive = idx === activeIdx;
          const isPassed = idx < activeIdx;
          return (
            <div className="arch-node-group" key={layer.num}>
              <button
                type="button"
                role="tab"
                aria-selected={isActive}
                className={`arch-node ${isActive ? "active" : ""} ${isPassed ? "passed" : ""}`}
                onClick={() => setActiveIdx(idx)}
              >
                <span className="arch-node-ring" aria-hidden="true" />
                <span className="arch-icon-badge">
                  <Icon size={20} />
                </span>
                <span className="arch-node-num">Layer {layer.num}</span>
                <span className="arch-node-title">{layer.title}</span>
                <span className="arch-node-tech">{layer.tech}</span>
              </button>

              {idx < layers.length - 1 && (
                <div
                  className={`arch-beam ${idx === activeIdx ? "firing" : ""} ${idx < activeIdx ? "lit" : ""}`}
                  aria-hidden="true"
                >
                  <span className="arch-beam-track" />
                  <span className="arch-beam-pulse" />
                </div>
              )}
            </div>
          );
        })}
      </div>

      {activeLayer && (
        <div className="arch-detail-banner">
          <div className="arch-detail-pill">
            <span className="dot" />
            <span>
              Active Signal · Layer {activeLayer.num}: {activeLayer.title}
            </span>
          </div>
          <p className="arch-detail-desc">{activeLayer.desc}</p>
          <div className="arch-detail-signal">
            <code>{activeLayer.signal}</code>
          </div>
        </div>
      )}
    </div>
  );
}

/**
 * FloatingPolygonsBackground — AqvaFusion 3D wireframe octahedrons & sparkles
 * Lightweight 3D canvas projection in Powder Blue, Dusk Blue, and Electric Cobalt.
 */
export function FloatingPolygonsBackground({ enabled = true }: { enabled?: boolean }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    if (!enabled) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const mq = window.matchMedia?.("(prefers-reduced-motion: reduce)");
    if (mq?.matches) return;

    let raf = 0;
    let lastFrame = 0;
    const frameInterval = 1000 / 30;
    let w = (canvas.width = window.innerWidth);
    let h = (canvas.height = window.innerHeight);

    const onResize = () => {
      w = canvas.width = window.innerWidth;
      h = canvas.height = window.innerHeight;
    };
    window.addEventListener("resize", onResize);

    // Unit octahedron vertices & edges
    const VERTS: [number, number, number][] = [
      [0, 1, 0],
      [1, 0, 0],
      [0, 0, 1],
      [-1, 0, 0],
      [0, 0, -1],
      [0, -1, 0],
    ];
    const EDGES: [number, number][] = [
      [0, 1], [0, 2], [0, 3], [0, 4],
      [5, 1], [5, 2], [5, 3], [5, 4],
      [1, 2], [2, 3], [3, 4], [4, 1],
    ];
    const FACES: [number, number, number][] = [
      [0, 1, 2], [0, 2, 3], [0, 3, 4], [0, 4, 1],
      [5, 2, 1], [5, 3, 2], [5, 4, 3], [5, 1, 4],
    ];

    // 60% Blue, 35% Green, 15% Red distribution
    const COLORS = [
      "#3772ff", "#5279ab", "#61a0c5", "#3772ff", "#5279ab", "#8fb8d8",
      "#2d6a4f", "#52b788", "#40916c", "#74c69d",
      "#e63946", "#d90429",
    ];
    const count = w < 768 ? 6 : 12;
    const shapes = Array.from({ length: count }, (_, i) => ({
      x: (i / count + Math.random() * 0.08) * w,
      y: Math.random() * h,
      size: 22 + Math.random() * 34,
      rx: Math.random() * Math.PI * 2,
      ry: Math.random() * Math.PI * 2,
      vrx: (Math.random() - 0.5) * 0.008,
      vry: (Math.random() - 0.5) * 0.011,
      vy: -0.15 - Math.random() * 0.25,
      vx: (Math.random() - 0.5) * 0.14,
      color: COLORS[i % COLORS.length],
      alpha: 0.14 + Math.random() * 0.16,
    }));

    const sparkles = Array.from({ length: w < 768 ? 24 : 50 }, () => ({
      x: Math.random() * w,
      y: Math.random() * h,
      r: 1 + Math.random() * 1.6,
      vy: -0.1 - Math.random() * 0.2,
      alpha: 0.15 + Math.random() * 0.35,
    }));

    const draw = (now: number) => {
      if (document.hidden) {
        raf = 0;
        return;
      }
      raf = requestAnimationFrame(draw);
      if (now - lastFrame < frameInterval) return;
      lastFrame = now;

      ctx.clearRect(0, 0, w, h);

      for (const sp of sparkles) {
        sp.y += sp.vy;
        if (sp.y < -10) sp.y = h + 10;
        ctx.fillStyle = `rgba(45, 106, 79, ${sp.alpha})`;
        ctx.beginPath();
        ctx.arc(sp.x, sp.y, sp.r, 0, Math.PI * 2);
        ctx.fill();
      }

      for (const s of shapes) {
        s.rx += s.vrx;
        s.ry += s.vry;
        s.y += s.vy;
        s.x += s.vx;
        if (s.y < -80) {
          s.y = h + 80;
          s.x = Math.random() * w;
        }
        if (s.x < -80) s.x = w + 80;
        if (s.x > w + 80) s.x = -80;

        const cx = Math.cos(s.rx), sx = Math.sin(s.rx);
        const cy = Math.cos(s.ry), sy = Math.sin(s.ry);

        const proj = VERTS.map(([vx, vy, vz]) => {
          const x1 = vx * cy - vz * sy;
          const z1 = vx * sy + vz * cy;
          const y2 = vy * cx - z1 * sx;
          const z2 = vy * sx + z1 * cx;
          const scale = 240 / (240 - z2 * s.size);
          return [s.x + x1 * s.size * scale, s.y + y2 * s.size * scale] as [number, number];
        });

        ctx.save();
        ctx.globalAlpha = s.alpha * 0.45;
        ctx.fillStyle = s.color;
        for (const [a, b, c] of FACES) {
          ctx.beginPath();
          ctx.moveTo(proj[a][0], proj[a][1]);
          ctx.lineTo(proj[b][0], proj[b][1]);
          ctx.lineTo(proj[c][0], proj[c][1]);
          ctx.closePath();
          ctx.fill();
        }

        ctx.globalAlpha = s.alpha;
        ctx.strokeStyle = s.color;
        ctx.lineWidth = 1.15;
        for (const [a, b] of EDGES) {
          ctx.beginPath();
          ctx.moveTo(proj[a][0], proj[a][1]);
          ctx.lineTo(proj[b][0], proj[b][1]);
          ctx.stroke();
        }
        ctx.restore();
      }
    };

    const onVisibilityChange = () => {
      if (document.hidden) {
        cancelAnimationFrame(raf);
        raf = 0;
      } else if (!raf) {
        lastFrame = 0;
        raf = requestAnimationFrame(draw);
      }
    };

    document.addEventListener("visibilitychange", onVisibilityChange);
    if (!document.hidden) raf = requestAnimationFrame(draw);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("resize", onResize);
      document.removeEventListener("visibilitychange", onVisibilityChange);
    };
  }, [enabled]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      style={{
        position: "fixed",
        inset: 0,
        width: "100%",
        height: "100%",
        pointerEvents: "none",
      }}
    />
  );
}
