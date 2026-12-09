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
  gradientColor = "rgba(55, 114, 255, 0.09)",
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
