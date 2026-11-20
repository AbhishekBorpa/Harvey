export interface ChartPoint {
  label: string;
  value: number;
}

/**
 * Token-based bar chart. Bars are SVG rects coloured through Tailwind's
 * fill utilities so no ad-hoc hex values appear in markup.
 */
export function BarChart({
  data,
  height = 180,
  tone = "fill-green",
  valueFormat,
}: {
  data: ChartPoint[];
  height?: number;
  tone?: string;
  valueFormat?: (value: number) => string;
}) {
  const width = 640;
  const gap = 10;
  const max = Math.max(...data.map((point) => point.value), 1);
  const barWidth = (width - gap * (data.length - 1)) / data.length;

  return (
    <div>
      <svg
        viewBox={`0 0 ${width} ${height + 26}`}
        width="100%"
        height={height + 26}
        role="img"
        aria-label="Bar chart"
      >
        {data.map((point, index) => {
          const barHeight = Math.round((point.value / max) * height);
          return (
            <g key={point.label}>
              <rect
                x={index * (barWidth + gap)}
                y={height - barHeight}
                width={barWidth}
                height={barHeight}
                rx={3}
                className={tone}
                opacity={0.85}
              />
              <text
                x={index * (barWidth + gap) + barWidth / 2}
                y={height + 14}
                textAnchor="middle"
                className="fill-meta text-[10px]"
              >
                {point.label}
              </text>
              {valueFormat && (
                <text
                  x={index * (barWidth + gap) + barWidth / 2}
                  y={height - barHeight - 6}
                  textAnchor="middle"
                  className="fill-ink2 text-[9.5px]"
                >
                  {valueFormat(point.value)}
                </text>
              )}
            </g>
          );
        })}
      </svg>
    </div>
  );
}

export interface Series {
  label: string;
  tone: string;
}

export interface GroupedPoint {
  label: string;
  values: number[];
}

/** Two-series grouped bar chart (e.g. MRR vs model cost). */
export function GroupedBarChart({
  data,
  series,
  height = 180,
  valueFormat,
}: {
  data: GroupedPoint[];
  series: [Series, Series];
  height?: number;
  valueFormat?: (value: number) => string;
}) {
  const width = 640;
  const gap = 24;
  const innerGap = 3;
  const max = Math.max(...data.flatMap((point) => point.values), 1);
  const groupWidth = (width - gap * (data.length - 1)) / data.length;
  const barWidth = (groupWidth - innerGap) / 2;

  return (
    <div>
      <div className="mb-12 flex items-center gap-16 text-[11.5px] text-meta">
        {series.map((item) => (
          <span key={item.label} className="flex items-center gap-6">
            <span className={`inline-block h-[8px] w-[8px] rounded-[2px] ${item.tone}`} />
            {item.label}
          </span>
        ))}
      </div>
      <svg viewBox={`0 0 ${width} ${height + 26}`} width="100%" height={height + 26} role="img" aria-label="Grouped bar chart">
        {data.map((point, index) =>
          series.map((entry, seriesIndex) => {
            const value = point.values[seriesIndex] ?? 0;
            const barHeight = Math.round((value / max) * height);
            return (
              <rect
                key={`${point.label}-${entry.label}`}
                x={index * (groupWidth + gap) + seriesIndex * (barWidth + innerGap)}
                y={height - barHeight}
                width={barWidth}
                height={barHeight}
                rx={3}
                className={entry.tone}
                opacity={0.85}
              />
            );
          }),
        )}
        {data.map((point, index) => (
          <text key={point.label} x={index * (groupWidth + gap) + groupWidth / 2} y={height + 14} textAnchor="middle" className="fill-meta text-[10px]">
            {point.label}
          </text>
        ))}
        {valueFormat && data.map((point, index) => (
          <text key={`label-${point.label}`} x={index * (groupWidth + gap) + groupWidth / 2} y={height - Math.round((Math.max(...point.values) / max) * height) - 6} textAnchor="middle" className="fill-ink2 text-[9.5px]">
            {valueFormat(Math.max(...point.values))}
          </text>
        ))}
      </svg>
    </div>
  );
}

/** Token-based line chart with markers; used for forecasts and trends. */
export function LineChart({
  data,
  height = 160,
  tone = "stroke-blue",
  labelTone = "fill-meta",
  valueFormat,
}: {
  data: ChartPoint[];
  height?: number;
  tone?: string;
  labelTone?: string;
  valueFormat?: (value: number) => string;
}) {
  const width = 640;
  const padX = 28;
  const padY = 16;
  const max = Math.max(...data.map((point) => point.value), 1);
  const stepX = data.length > 1 ? (width - padX * 2) / (data.length - 1) : 0;
  const points = data.map((point, index) => ({
    x: padX + index * stepX,
    y: height - padY - (point.value / max) * (height - padY * 2),
    ...point,
  }));
  const path = points.map((point, index) => `${index === 0 ? "M" : "L"}${point.x},${point.y}`).join(" ");
  const last = points[points.length - 1];

  return (
    <div>
      <svg
        viewBox={`0 0 ${width} ${height + 26}`}
        width="100%"
        height={height + 26}
        role="img"
        aria-label="Line chart"
      >
        {[0.25, 0.5, 0.75].map((fraction) => (
          <line
            key={fraction}
            x1={padX}
            x2={width - padX}
            y1={height - fraction * (height - padY * 2)}
            y2={height - fraction * (height - padY * 2)}
            className="stroke-line"
            strokeDasharray="3 4"
          />
        ))}
        <path d={path} fill="none" className={tone} strokeWidth={2} />
        {points.map((point) => (
          <circle key={point.label} cx={point.x} cy={point.y} r={3} className={tone.replace("stroke-", "fill-")} />
        ))}
        {last && (
          <g>
            <line x1={last.x} x2={last.x} y1={last.y} y2={height - padY} className="stroke-line" strokeDasharray="2 3" />
            {valueFormat && (
              <text x={Math.min(last.x, width - 96)} y={Math.max(last.y - 8, 12)} className="fill-ink2 text-[10px]">
                {valueFormat(last.value)}
              </text>
            )}
          </g>
        )}
        {points.filter((_, index) => index % Math.ceil(points.length / 6) === 0).map((point) => (
          <text
            key={point.label}
            x={point.x}
            y={height + 14}
            textAnchor="middle"
            className={`${labelTone} text-[10px]`}
          >
            {point.label}
          </text>
        ))}
      </svg>
    </div>
  );
}
