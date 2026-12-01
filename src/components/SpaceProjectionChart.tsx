import React, { useMemo, useState } from 'react';
import {
  MemoryCell,
  MonitoredEvent,
  NegativeDetector,
} from '../engine/immuneMemorySystem';
import { FEATURE_DEFINITIONS, TRAFFIC_PROFILES } from '../engine/networkTraffic';

interface SpaceProjectionChartProps {
  selfVectors: number[][];
  detectors: NegativeDetector[];
  memoryCells: MemoryCell[];
  events: MonitoredEvent[];
  selfRadius: number;
}

export const SpaceProjectionChart: React.FC<SpaceProjectionChartProps> = ({
  selfVectors,
  detectors,
  memoryCells,
  events,
  selfRadius,
}) => {
  const [xAxisIdx, setXAxisIdx] = useState<number>(0); // packetRate
  const [yAxisIdx, setYAxisIdx] = useState<number>(4); // synRatio
  const [hoveredInfo, setHoveredInfo] = useState<string | null>(null);

  const width = 680;
  const height = 360;
  const pad = { top: 24, right: 24, bottom: 44, left: 52 };
  const plotW = width - pad.left - pad.right;
  const plotH = height - pad.top - pad.bottom;

  const { domainX, domainY, sampledSelf, recentEvents } = useMemo(() => {
    const sSelf = selfVectors.slice(0, 90);
    const rEvents = events.slice(0, 25);

    const allX: number[] = [];
    const allY: number[] = [];

    for (const v of sSelf) {
      allX.push(v[xAxisIdx]);
      allY.push(v[yAxisIdx]);
    }
    for (const d of detectors.slice(0, 100)) {
      allX.push(d.vector[xAxisIdx]);
      allY.push(d.vector[yAxisIdx]);
    }
    for (const m of memoryCells) {
      allX.push(m.vector[xAxisIdx]);
      allY.push(m.vector[yAxisIdx]);
    }
    for (const ev of rEvents) {
      allX.push(ev.result.standardizedVector[xAxisIdx]);
      allY.push(ev.result.standardizedVector[yAxisIdx]);
    }

    const minX = allX.length ? Math.min(...allX, -4) : -4;
    const maxX = allX.length ? Math.max(...allX, 4) : 4;
    const minY = allY.length ? Math.min(...allY, -4) : -4;
    const maxY = allY.length ? Math.max(...allY, 4) : 4;

    const spanX = Math.max(2, maxX - minX);
    const spanY = Math.max(2, maxY - minY);

    return {
      domainX: [minX - spanX * 0.08, maxX + spanX * 0.08] as [number, number],
      domainY: [minY - spanY * 0.08, maxY + spanY * 0.08] as [number, number],
      sampledSelf: sSelf,
      recentEvents: rEvents,
    };
  }, [selfVectors, detectors, memoryCells, events, xAxisIdx, yAxisIdx]);

  const toSvgX = (val: number) =>
    pad.left + ((val - domainX[0]) / (domainX[1] - domainX[0])) * plotW;

  const toSvgY = (val: number) =>
    pad.top + plotH - ((val - domainY[0]) / (domainY[1] - domainY[0])) * plotH;

  const zeroX = toSvgX(0);
  const zeroY = toSvgY(0);
  const rx = (selfRadius / (domainX[1] - domainX[0])) * plotW;
  const ry = (selfRadius / (domainY[1] - domainY[0])) * plotH;

  const xTicks = [-3, 0, 3, 6, 9, 12].filter((t) => t >= domainX[0] && t <= domainX[1]);
  const yTicks = [-3, 0, 3, 6, 9, 12].filter((t) => t >= domainY[0] && t <= domainY[1]);

  return (
    <div className="bg-white border border-slate-200 rounded-lg p-5">
      <div className="flex flex-wrap items-center justify-between gap-4 mb-4">
        <div>
          <h3 className="text-base font-semibold text-slate-900">
            Проєкція стандартизованого простору ознак (Z-простір)
          </h3>
          <p className="text-xs text-slate-500 mt-0.5">
            Візуалізація зони толерантності «Свій», детекторів негативного відбору, клітин пам’яті та останніх подій
          </p>
        </div>

        <div className="flex items-center gap-3 text-xs">
          <label className="flex items-center gap-1.5 text-slate-600">
            <span>Вісь X:</span>
            <select
              value={xAxisIdx}
              onChange={(e) => setXAxisIdx(Number(e.target.value))}
              className="border border-slate-200 rounded-md px-2 py-1 bg-slate-50 text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              {FEATURE_DEFINITIONS.map((f, idx) => (
                <option key={f.key} value={idx}>
                  {f.label}
                </option>
              ))}
            </select>
          </label>
          <label className="flex items-center gap-1.5 text-slate-600">
            <span>Вісь Y:</span>
            <select
              value={yAxisIdx}
              onChange={(e) => setYAxisIdx(Number(e.target.value))}
              className="border border-slate-200 rounded-md px-2 py-1 bg-slate-50 text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              {FEATURE_DEFINITIONS.map((f, idx) => (
                <option key={f.key} value={idx}>
                  {f.label}
                </option>
              ))}
            </select>
          </label>
        </div>
      </div>

      <div className="relative overflow-x-auto">
        <svg
          viewBox={`0 0 ${width} ${height}`}
          className="w-full h-auto max-h-[380px] border border-slate-100 rounded bg-slate-50/50"
          role="img"
          aria-label="Двовимірна проєкція простору ознак імунної мережі"
        >
          {/* Сітка та нульові осі */}
          {xTicks.map((t) => (
            <g key={`xt-${t}`}>
              <line
                x1={toSvgX(t)}
                y1={pad.top}
                x2={toSvgX(t)}
                y2={pad.top + plotH}
                stroke={t === 0 ? '#cbd5e1' : '#e2e8f0'}
                strokeDasharray={t === 0 ? undefined : '3 3'}
                strokeWidth={1}
              />
              <text
                x={toSvgX(t)}
                y={pad.top + plotH + 16}
                textAnchor="middle"
                className="fill-slate-500 text-[10px] font-mono"
              >
                {t}σ
              </text>
            </g>
          ))}
          {yTicks.map((t) => (
            <g key={`yt-${t}`}>
              <line
                x1={pad.left}
                y1={toSvgY(t)}
                x2={pad.left + plotW}
                y2={toSvgY(t)}
                stroke={t === 0 ? '#cbd5e1' : '#e2e8f0'}
                strokeDasharray={t === 0 ? undefined : '3 3'}
                strokeWidth={1}
              />
              <text
                x={pad.left - 8}
                y={toSvgY(t) + 3}
                textAnchor="end"
                className="fill-slate-500 text-[10px] font-mono"
              >
                {t}σ
              </text>
            </g>
          ))}

          {/* Приблизна зона толерантності "Свій" */}
          <ellipse
            cx={zeroX}
            cy={zeroY}
            rx={Math.max(8, rx)}
            ry={Math.max(8, ry)}
            fill="rgba(22, 163, 74, 0.06)"
            stroke="rgba(22, 163, 74, 0.45)"
            strokeDasharray="5 4"
            strokeWidth={1.5}
          />

          {/* Зразки нормального трафіку */}
          {sampledSelf.map((vec, i) => (
            <circle
              key={`self-${i}`}
              cx={toSvgX(vec[xAxisIdx])}
              cy={toSvgY(vec[yAxisIdx])}
              r={2.5}
              fill="#16a34a"
              fillOpacity={0.45}
            />
          ))}

          {/* Детектори негативного відбору */}
          {detectors.slice(0, 100).map((det) => (
            <circle
              key={det.id}
              cx={toSvgX(det.vector[xAxisIdx])}
              cy={toSvgY(det.vector[yAxisIdx])}
              r={3}
              fill="none"
              stroke="#94a3b8"
              strokeWidth={1.1}
              onMouseEnter={() =>
                setHoveredInfo(
                  `Детектор ${det.id} · мін. відстань до «Свій»: ${det.minSelfDistance.toFixed(2)}σ · спрацювань: ${det.hits}`
                )
              }
              onMouseLeave={() => setHoveredInfo(null)}
            />
          ))}

          {/* Клітини імунної пам'яті */}
          {memoryCells.map((cell) => {
            const cx = toSvgX(cell.vector[xAxisIdx]);
            const cy = toSvgY(cell.vector[yAxisIdx]);
            return (
              <g
                key={cell.id}
                className="cursor-pointer"
                onMouseEnter={() =>
                  setHoveredInfo(
                    `Клітина пам’яті ${cell.id} (${TRAFFIC_PROFILES[cell.threatType].name}) · афінність: ${cell.affinityToCluster.toFixed(3)} · спрацювань: ${cell.hits}`
                  )
                }
                onMouseLeave={() => setHoveredInfo(null)}
              >
                <polygon
                  points={`${cx},${cy - 6} ${cx + 6},${cy} ${cx},${cy + 6} ${cx - 6},${cy}`}
                  fill={cell.origin === 'consolidated' ? '#2563eb' : '#dc2626'}
                  stroke="#ffffff"
                  strokeWidth={1.2}
                />
              </g>
            );
          })}

          {/* Останні події моніторингу */}
          {recentEvents.map((ev) => {
            const ex = toSvgX(ev.result.standardizedVector[xAxisIdx]);
            const ey = toSvgY(ev.result.standardizedVector[yAxisIdx]);
            const color =
              ev.result.mechanism === 'self_tolerance'
                ? '#15803d'
                : ev.result.mechanism === 'secondary_memory'
                  ? '#b91c1c'
                  : '#d97706';
            return (
              <rect
                key={ev.sample.id}
                x={ex - 3.5}
                y={ey - 3.5}
                width={7}
                height={7}
                fill={color}
                stroke="#ffffff"
                strokeWidth={1}
                className="cursor-pointer"
                onMouseEnter={() =>
                  setHoveredInfo(
                    `Пакет ${ev.sample.sourceIp} (${TRAFFIC_PROFILES[ev.sample.trueCategory].name}) · Афінність: ${ev.result.maxMemoryAffinity.toFixed(3)} · Відстань до норми: ${ev.result.minSelfDistance.toFixed(2)}σ`
                  )
                }
                onMouseLeave={() => setHoveredInfo(null)}
              />
            );
          })}

          {/* Підписи осей */}
          <text
            x={pad.left + plotW / 2}
            y={height - 8}
            textAnchor="middle"
            className="fill-slate-600 text-[11px] font-medium"
          >
            {FEATURE_DEFINITIONS[xAxisIdx].label} (нормоване значення, σ)
          </text>
          <text
            x={14}
            y={pad.top + plotH / 2}
            textAnchor="middle"
            transform={`rotate(-90 14 ${pad.top + plotH / 2})`}
            className="fill-slate-600 text-[11px] font-medium"
          >
            {FEATURE_DEFINITIONS[yAxisIdx].label} (σ)
          </text>
        </svg>
      </div>

      <div className="mt-3 flex flex-wrap items-center justify-between gap-4 text-xs text-slate-600">
        <div className="flex flex-wrap items-center gap-4">
          <span className="inline-flex items-center gap-1.5">
            <span className="inline-block w-2.5 h-2.5 rounded-full bg-green-600/60" />
            Норма («Свій»)
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="inline-block w-2.5 h-2.5 rounded-full border border-slate-400" />
            Детектори негативного відбору
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="inline-block w-2.5 h-2.5 rotate-45 bg-red-600" />
            Пам’ять (базові загрози)
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="inline-block w-2.5 h-2.5 rotate-45 bg-blue-600" />
            Пам’ять (нові вивчені)
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="inline-block w-2.5 h-2.5 bg-amber-600" />
            Нова аномалія (первинна реакція)
          </span>
        </div>
        <div className="font-mono text-slate-700 min-h-[18px]">
          {hoveredInfo ?? 'Наведіть курсор на точку для перегляду координат і метрик'}
        </div>
      </div>
    </div>
  );
};
