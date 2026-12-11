import { useState } from "react";

interface KeptTickMeterProps {
  title: string;
  subtitle: string;
  percentLabel: string;
  percentValue: number;
  leftNote: string;
  rightNote: string;
  calloutAvatar?: string;
  calloutTitle: string;
  calloutBody: string;
}

export function KeptTickMeter({
  title,
  subtitle,
  percentLabel,
  percentValue,
  leftNote,
  rightNote,
  calloutAvatar,
  calloutTitle,
  calloutBody,
}: KeptTickMeterProps) {
  const totalTicks = 30;
  const filledCount = Math.max(
    0,
    Math.min(totalTicks, Math.round((Math.max(0, Math.min(100, percentValue)) / 100) * totalTicks))
  );

  return (
    <div className="kept-card kept-progress-card">
      <div className="kept-card-head">
        <div>
          <h3 className="kept-card-title">{title}</h3>
          <p className="kept-card-sub">{subtitle}</p>
        </div>
      </div>

      <div className="kept-progress-label">Live status</div>
      <div className="kept-progress-pct tabular-nums">{percentLabel}</div>

      <div className="kept-tick-row" role="progressbar" aria-valuenow={percentValue} aria-valuemin={0} aria-valuemax={100}>
        {Array.from({ length: totalTicks }).map((_, idx) => (
          <span
            key={idx}
            className={`kept-tick ${idx < filledCount ? "filled" : ""}`}
          />
        ))}
      </div>

      <div className="kept-progress-foot tabular-nums">
        <span>{leftNote}</span>
        <strong>{rightNote}</strong>
      </div>

      <div className="kept-callout-box">
        {calloutAvatar && (
          <img src={calloutAvatar} alt="" className="kept-callout-avatar" />
        )}
        <div style={{ minWidth: 0 }}>
          <div className="kept-callout-title">{calloutTitle}</div>
          <div className="kept-callout-body">{calloutBody}</div>
        </div>
      </div>
    </div>
  );
}

interface BarDatum {
  label: string;
  primary: number;
  secondary: number;
}

const ADMIN_SERIES: Record<"3M" | "6M" | "1Y", BarDatum[]> = {
  "3M": [
    { label: "Oct", primary: 68, secondary: 44 },
    { label: "Nov", primary: 79, secondary: 52 },
    { label: "Dec", primary: 92, secondary: 58 },
  ],
  "6M": [
    { label: "Jul", primary: 56, secondary: 42 },
    { label: "Aug", primary: 64, secondary: 46 },
    { label: "Sep", primary: 58, secondary: 49 },
    { label: "Oct", primary: 72, secondary: 51 },
    { label: "Nov", primary: 78, secondary: 55 },
    { label: "Dec", primary: 92, secondary: 60 },
  ],
  "1Y": [
    { label: "Q1", primary: 48, secondary: 36 },
    { label: "Q2", primary: 62, secondary: 45 },
    { label: "Q3", primary: 74, secondary: 52 },
    { label: "Q4", primary: 92, secondary: 60 },
  ],
};

interface KeptActivityChartProps {
  title: string;
  subtitle: string;
  headlineValue: string;
  headlineSuffix: string;
  primaryLegend: string;
  secondaryLegend: string;
  activeCountPrimary: number;
  activeCountSecondary: number;
}

export function KeptActivityChart({
  title,
  subtitle,
  headlineValue,
  headlineSuffix,
  primaryLegend,
  secondaryLegend,
  activeCountPrimary,
  activeCountSecondary,
}: KeptActivityChartProps) {
  const [range, setRange] = useState<"3M" | "6M" | "1Y">("6M");
  const series = ADMIN_SERIES[range];
  const [hoverIdx, setHoverIdx] = useState<number>(series.length - 1);
  const clampedIdx = Math.min(hoverIdx, series.length - 1);
  const activeBar = series[clampedIdx];

  return (
    <div className="kept-card kept-chart-card">
      <div className="kept-card-head">
        <div>
          <h3 className="kept-card-title">{title}</h3>
          <p className="kept-card-sub">{subtitle}</p>
        </div>
        <div className="kept-range-pills" role="group" aria-label="Chart range">
          {(["3M", "6M", "1Y"] as const).map((r) => (
            <button
              key={r}
              type="button"
              className={`kept-range-btn ${range === r ? "active" : ""}`}
              onClick={() => {
                setRange(r);
                setHoverIdx(ADMIN_SERIES[r].length - 1);
              }}
            >
              {r}
            </button>
          ))}
        </div>
      </div>

      <div className="kept-chart-headline-row">
        <div className="kept-chart-headline tabular-nums">
          <span>{headlineValue}</span>
          <span className="kept-num-muted">{headlineSuffix}</span>
        </div>
        <div className="kept-legend">
          <span className="kept-legend-item">
            <span className="kept-dot blue" /> {primaryLegend}
          </span>
          <span className="kept-legend-item">
            <span className="kept-dot gray" /> {secondaryLegend}
          </span>
        </div>
      </div>

      <div className="kept-bars-area">
        <div className="kept-y-axis tabular-nums">
          <span>100</span>
          <span>60</span>
          <span>20</span>
          <span>0</span>
        </div>

        <div className="kept-bars-grid">
          <div className="kept-tooltip-card">
            <div className="kept-tooltip-title">{activeBar.label} 2026</div>
            <div className="kept-tooltip-row">
              <span>
                <span className="kept-dot blue" /> {primaryLegend}
              </span>
              <strong>{Math.round((activeBar.primary / 92) * Math.max(4, activeCountPrimary))}</strong>
            </div>
            <div className="kept-tooltip-row">
              <span>
                <span className="kept-dot gray" /> {secondaryLegend}
              </span>
              <strong>{Math.round((activeBar.secondary / 60) * Math.max(2, activeCountSecondary))}</strong>
            </div>
          </div>

          {series.map((d, idx) => {
            const isSelected = idx === clampedIdx;
            return (
              <button
                key={d.label}
                type="button"
                className={`kept-bar-group ${isSelected ? "selected" : ""}`}
                onMouseEnter={() => setHoverIdx(idx)}
                onClick={() => setHoverIdx(idx)}
              >
                <div className="kept-bar-pair">
                  <span
                    className={`kept-bar primary ${isSelected ? "highlight" : ""}`}
                    style={{ height: `${d.primary}%` }}
                  />
                  <span
                    className="kept-bar secondary"
                    style={{ height: `${d.secondary}%` }}
                  />
                </div>
                <span className="kept-bar-label">{d.label}</span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
