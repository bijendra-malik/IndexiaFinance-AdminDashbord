import { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import type { ProductStat } from "../../../api/dashboard";
import { BUCKET_ORDER, STATUS, applicationPath, productCount } from "../dashboardUtils";

/**
 * "Applications by Product" — smooth area chart.
 *
 * Har status ek smooth line hai (Approved / Pending / Submitted / Rejected) aur
 * uske neeche halka gradient fill hai. X axis par loan products, Y axis par
 * application count. Light theme hi rakha gaya hai — sirf graph type badla hai.
 *
 * Columns fix width ke hain aur container scroll karta hai, is liye 18 products
 * par bhi labels squeeze nahi hote. Hover par us product ke saare status dots
 * aur ek chhota tooltip dikhta hai; column par click se product ki applications
 * list khulti hai.
 */

const MARGIN = { top: 18, right: 16, bottom: 46, left: 40 };
const PLOT_HEIGHT = 240;
const MIN_COLUMN = 86;
const MAX_LABEL = 14;

const truncate = (label: string, max = MAX_LABEL) =>
  label.length > max ? `${label.slice(0, max - 1)}…` : label;

/**
 * Catmull-Rom se cubic Bezier — soft curves, bina kisi chart library ke.
 * Control points plot area ke andar clamp hote hain, warna curve baseline ke
 * neeche nikal kar area ko ulta dikha deta hai.
 */
const smoothPath = (points: { x: number; y: number }[], clampY: (y: number) => number) => {
  if (points.length === 1) return `M${points[0].x},${points[0].y}`;

  const tension = 0.18;
  let path = `M${points[0].x},${points[0].y}`;
  for (let index = 0; index < points.length - 1; index += 1) {
    const p0 = points[index - 1] ?? points[index];
    const p1 = points[index];
    const p2 = points[index + 1];
    const p3 = points[index + 2] ?? p2;
    const c1x = p1.x + (p2.x - p0.x) * tension;
    const c1y = clampY(p1.y + (p2.y - p0.y) * tension);
    const c2x = p2.x - (p3.x - p1.x) * tension;
    const c2y = clampY(p2.y - (p3.y - p1.y) * tension);
    path += ` C${c1x},${c1y} ${c2x},${c2y} ${p2.x},${p2.y}`;
  }
  return path;
};

/** Round Y scale so gridline labels are clean whole numbers (50, 100, 150...). */
const niceStep = (raw: number) => {
  const power = 10 ** Math.floor(Math.log10(Math.max(raw, 1)));
  const normalized = raw / power;
  return (normalized <= 1 ? 1 : normalized <= 2 ? 2 : normalized <= 5 ? 5 : 10) * power;
};

const ProductBars = ({ products }: { products: ProductStat[] }) => {
  const navigate = useNavigate();
  const wrapRef = useRef<HTMLDivElement>(null);
  const [available, setAvailable] = useState(0);
  const [hovered, setHovered] = useState<number | null>(null);

  // Panel resize par chart available width me phailta hai; columns MIN_COLUMN
  // se chhote nahi hote, us se neeche horizontal scroll aata hai.
  useEffect(() => {
    const node = wrapRef.current;
    if (!node) return;

    const observer = new ResizeObserver((entries) => {
      const entry = entries[0];
      if (entry) setAvailable(entry.contentRect.width);
    });
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  const ordered = useMemo(
    () => [...products].sort((a, b) => b.total - a.total || a.label.localeCompare(b.label)),
    [products]
  );

  const grandTotal = useMemo(
    () => ordered.reduce((sum, product) => sum + product.total, 0),
    [ordered]
  );

  if (products.length === 0) {
    return (
      <p className="px-5 pb-5 text-sm italic text-slate-400">
        No loan products returned by the API yet.
      </p>
    );
  }

  const plotInnerWidth = Math.max(
    ordered.length * MIN_COLUMN,
    available - MARGIN.left - MARGIN.right
  );
  const width = plotInnerWidth + MARGIN.left + MARGIN.right;
  const baseline = MARGIN.top + PLOT_HEIGHT;
  const height = baseline + MARGIN.bottom;
  /*
  Data plot ke dono kinaron tak jata hai — pehla product Y axis se aur aakhri
  right edge se chipakta hai. Isse numbers aur graph ke beech faltu gap nahi
  rehta (pehle har point column ke beech me tha).
  */
  const lastIndex = ordered.length - 1;
  const band = lastIndex > 0 ? plotInnerWidth / lastIndex : plotInnerWidth;
  const xOf = (index: number) =>
    lastIndex > 0 ? MARGIN.left + band * index : MARGIN.left + plotInnerWidth / 2;

  const peak = Math.max(
    1,
    ...ordered.flatMap((product) => BUCKET_ORDER.map((bucket) => productCount(product, bucket)))
  );
  /* Counts are whole numbers, so the step never goes below 1 — otherwise two
   gridlines would carry the same rounded label. */
  const step = Math.max(1, niceStep(peak / 4));
  const maxY = step * 4;
  const ticks = Array.from({ length: 5 }, (_, index) => Math.round(step * index));
  const yOf = (value: number) => baseline - (value / maxY) * PLOT_HEIGHT;

  const series = BUCKET_ORDER.map((bucket) => {
    const points = ordered.map((product, index) => ({
      x: xOf(index),
      y: yOf(productCount(product, bucket)),
      count: productCount(product, bucket),
      label: product.label,
    }));
    const line = smoothPath(points, (value) => Math.min(baseline, Math.max(MARGIN.top, value)));
    const area = `${line} L${points[points.length - 1].x},${baseline} L${points[0].x},${baseline} Z`;
    return { bucket, color: STATUS[bucket].hex, points, line, area };
  });

  const hoveredProduct = hovered === null ? null : ordered[hovered];
  const tooltipWidth = 148;
  const tooltipX =
    hovered !== null
      ? Math.min(Math.max(xOf(hovered) - tooltipWidth / 2, 4), width - tooltipWidth - 4)
      : 0;

  return (
    <div className="flex min-h-0 flex-1 flex-col px-5 pb-4 pt-1">
      {/* Legend — line ka rang kaunsa status hai. */}
      <div className="mb-1 flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] font-medium text-slate-500">
        {BUCKET_ORDER.map((bucket) => (
          <span key={bucket} className="inline-flex items-center gap-1.5">
            <span
              aria-hidden
              className="h-2 w-2 rounded-full"
              style={{ background: STATUS[bucket].hex }}
            />
            {bucket}
          </span>
        ))}
      </div>

      <div ref={wrapRef} className="min-h-0 flex-1 overflow-x-auto overflow-y-hidden">
        <svg
          width={width}
          height={height}
          role="img"
          aria-label={`Applications by product: ${ordered
            .map((product) => `${product.label} ${product.total}`)
            .join(", ")}`}
          onMouseLeave={() => setHovered(null)}
        >
          <defs>
            {series.map(({ bucket, color }) => (
              <linearGradient key={bucket} id={`product-area-${bucket}`} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor={color} stopOpacity={0.16} />
                <stop offset="100%" stopColor={color} stopOpacity={0} />
              </linearGradient>
            ))}
          </defs>

          {/* ── Horizontal grid + Y labels ─────────────────────────────── */}
          {ticks.map((tick) => {
            const y = yOf(tick);
            return (
              <g key={`tick-${tick}`}>
                <line
                  x1={MARGIN.left}
                  y1={y}
                  x2={width - MARGIN.right}
                  y2={y}
                  stroke="#eef2f7"
                  strokeWidth={1}
                />
                <text
                  x={MARGIN.left - 10}
                  y={y + 3.5}
                  textAnchor="end"
                  fontSize={10.5}
                  fill="#94a3b8"
                  className="tabular-nums"
                >
                  {tick.toLocaleString("en-IN")}
                </text>
              </g>
            );
          })}

          {/* ── Hovered column highlight + guide line ─────────────────── */}
          {hovered !== null && (
            <g pointerEvents="none">
              <rect
                x={xOf(hovered) - band / 2}
                y={MARGIN.top}
                width={band}
                height={PLOT_HEIGHT}
                fill="#f1f5f9"
                opacity={0.55}
              />
              <line
                x1={xOf(hovered)}
                y1={MARGIN.top}
                x2={xOf(hovered)}
                y2={baseline}
                stroke="#cbd5e1"
                strokeWidth={1}
                strokeDasharray="3 3"
              />
            </g>
          )}

          {/* ── Areas (neeche) phir smooth lines (upar) ───────────────── */}
          {series.map(({ bucket, area }) => (
            <path key={`area-${bucket}`} d={area} fill={`url(#product-area-${bucket})`} />
          ))}

          {series.map(({ bucket, color, line, points }) => (
            <g key={`line-${bucket}`}>
              <path
                d={line}
                fill="none"
                stroke={color}
                strokeWidth={2.25}
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              {/* Right-end dot, image jaisa — line kahan khatam hoti hai. */}
              <circle
                cx={points[points.length - 1].x}
                cy={points[points.length - 1].y}
                r={4}
                fill={color}
                stroke="#ffffff"
                strokeWidth={1.75}
              />
              {hovered !== null && (
                <circle
                  cx={points[hovered].x}
                  cy={points[hovered].y}
                  r={4.75}
                  fill={color}
                  stroke="#ffffff"
                  strokeWidth={1.75}
                >
                  <title>{`${points[hovered].label} — ${bucket}: ${points[hovered].count}`}</title>
                </circle>
              )}
            </g>
          ))}

          {/* ── Baseline + product names (x axis) ─────────────────────── */}
          <line
            x1={MARGIN.left}
            y1={baseline}
            x2={width - MARGIN.right}
            y2={baseline}
            stroke="#e2e8f0"
            strokeWidth={1}
          />

          {ordered.map((product, index) => (
            <text
              key={product.slug?.trim() || product.label || `label-${index}`}
              x={xOf(index)}
              y={baseline + 16}
              /* Kinare ke labels andar ki taraf anchor hote hain, warna clip ho jaate. */
              textAnchor={
                lastIndex === 0 || index === 0 ? "start" : index === lastIndex ? "end" : "middle"
              }
              fontSize={10.5}
              fill={hovered === index ? "#334155" : "#64748b"}
              fontWeight={hovered === index ? 600 : 400}
            >
              {truncate(product.label)}
              <title>{`${product.label} — ${product.total} applications`}</title>
            </text>
          ))}

          {/* ── Clickable / hoverable columns ─────────────────────────── */}
          {ordered.map((product, index) => {
            const path = applicationPath(product.slug);
            return (
              <rect
                key={product.slug?.trim() || product.label || `hit-${index}`}
                x={Math.max(MARGIN.left, xOf(index) - band / 2)}
                y={MARGIN.top}
                width={Math.min(band, width - MARGIN.right - Math.max(MARGIN.left, xOf(index) - band / 2))}
                height={PLOT_HEIGHT + 26}
                fill="transparent"
                className={path ? "cursor-pointer" : undefined}
                onMouseEnter={() => setHovered(index)}
                onClick={path ? () => navigate(path) : undefined}
              >
                <title>{`${product.label} — ${product.total} applications`}</title>
              </rect>
            );
          })}

          {/* ── Hover tooltip ─────────────────────────────────────────── */}
          {hovered !== null && hoveredProduct && (
            <g pointerEvents="none">
              <rect
                x={tooltipX}
                y={MARGIN.top + 2}
                width={tooltipWidth}
                height={72}
                rx={8}
                fill="#ffffff"
                stroke="#e2e8f0"
                strokeWidth={1}
              />
              <text x={tooltipX + 10} y={MARGIN.top + 18} fontSize={11} fontWeight={600} fill="#0f172a">
                {truncate(hoveredProduct.label, 20)}
              </text>
              {BUCKET_ORDER.map((bucket, row) => (
                <g key={`tip-${bucket}`}>
                  <circle
                    cx={tooltipX + 14}
                    cy={MARGIN.top + 30 + row * 10}
                    r={2.6}
                    fill={STATUS[bucket].hex}
                  />
                  <text
                    x={tooltipX + 22}
                    y={MARGIN.top + 33 + row * 10}
                    fontSize={9.5}
                    fill="#64748b"
                  >
                    {bucket}
                  </text>
                  <text
                    x={tooltipX + tooltipWidth - 10}
                    y={MARGIN.top + 33 + row * 10}
                    fontSize={9.5}
                    fontWeight={600}
                    fill="#0f172a"
                    textAnchor="end"
                    className="tabular-nums"
                  >
                    {productCount(hoveredProduct, bucket).toLocaleString("en-IN")}
                  </text>
                </g>
              ))}
            </g>
          )}
        </svg>
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 border-t border-slate-100 pt-3 text-[11px] text-slate-400">
        <span>Lines: application status · X axis: products</span>
        <span className="ml-auto tabular-nums">
          {ordered.length} product{ordered.length === 1 ? "" : "s"} ·{" "}
          {grandTotal.toLocaleString("en-IN")} applications
        </span>
      </div>
    </div>
  );
};

export default ProductBars;
