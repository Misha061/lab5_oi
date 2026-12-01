import React, { useState } from 'react';
import { Scissors, RefreshCw } from 'lucide-react';
import {
  MemoryCell,
  MonitoredEvent,
  NegativeDetector,
} from '../engine/immuneMemorySystem';
import { TRAFFIC_PROFILES } from '../engine/networkTraffic';
import { SpaceProjectionChart } from './SpaceProjectionChart';

interface MemoryAndDetectorsViewProps {
  selfVectors: number[][];
  memoryCells: MemoryCell[];
  detectors: NegativeDetector[];
  events: MonitoredEvent[];
  selfRadius: number;
  onApplySuppression: () => void;
  onResetSystem: () => void;
  lastSuppressionRemoved: number | null;
}

export const MemoryAndDetectorsView: React.FC<MemoryAndDetectorsViewProps> = ({
  selfVectors,
  memoryCells,
  detectors,
  events,
  selfRadius,
  onApplySuppression,
  onResetSystem,
  lastSuppressionRemoved,
}) => {
  const [activePoolTab, setActivePoolTab] = useState<'memory' | 'detectors'>('memory');
  const [originFilter, setOriginFilter] = useState<'all' | 'initial' | 'consolidated'>('all');

  const filteredCells = memoryCells.filter((cell) => {
    if (originFilter === 'all') return true;
    return cell.origin === originFilter;
  });

  return (
    <div className="space-y-6">
      {/* Проєкція простору ознак */}
      <SpaceProjectionChart
        selfVectors={selfVectors}
        detectors={detectors}
        memoryCells={memoryCells}
        events={events}
        selfRadius={selfRadius}
      />

      {/* Керування пулом клітин пам'яті та детекторів */}
      <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
            <button
              type="button"
              onClick={() => setActivePoolTab('memory')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                activePoolTab === 'memory'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Клітини імунної пам’яті ({memoryCells.length})
            </button>
            <button
              type="button"
              onClick={() => setActivePoolTab('detectors')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                activePoolTab === 'detectors'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Детектори негативного відбору ({detectors.length})
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {activePoolTab === 'memory' && (
              <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg text-xs">
                <button
                  type="button"
                  onClick={() => setOriginFilter('all')}
                  className={`px-2.5 py-1 rounded transition-colors cursor-pointer ${
                    originFilter === 'all'
                      ? 'bg-white text-slate-900 shadow-sm font-medium'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Усі
                </button>
                <button
                  type="button"
                  onClick={() => setOriginFilter('initial')}
                  className={`px-2.5 py-1 rounded transition-colors cursor-pointer ${
                    originFilter === 'initial'
                      ? 'bg-white text-slate-900 shadow-sm font-medium'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Базові
                </button>
                <button
                  type="button"
                  onClick={() => setOriginFilter('consolidated')}
                  className={`px-2.5 py-1 rounded transition-colors cursor-pointer ${
                    originFilter === 'consolidated'
                      ? 'bg-white text-slate-900 shadow-sm font-medium'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Нові вивчені
                </button>
              </div>
            )}

            <button
              type="button"
              onClick={onApplySuppression}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
            >
              <Scissors className="w-3.5 h-3.5" />
              Взаємне пригнічення (aiNet)
            </button>

            <button
              type="button"
              onClick={onResetSystem}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              Перенавчити мережу
            </button>
          </div>
        </div>

        {lastSuppressionRemoved !== null && (
          <div className="px-5 py-2 bg-slate-50 border-b border-slate-200 text-xs text-slate-600">
            Виконано взаємне пригнічення клітин імунної пам’яті: усунуто {lastSuppressionRemoved} надлишкових клонів.
          </div>
        )}

        {activePoolTab === 'memory' ? (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-semibold text-slate-600">
                  <th className="py-2.5 px-4">ID клітини</th>
                  <th className="py-2.5 px-4">Сигнатура загрози</th>
                  <th className="py-2.5 px-4">Походження</th>
                  <th className="py-2.5 px-4 text-right">Пакети/с</th>
                  <th className="py-2.5 px-4 text-right">Обсяг КБ/с</th>
                  <th className="py-2.5 px-4 text-right">Відмови</th>
                  <th className="py-2.5 px-4 text-right">Порти</th>
                  <th className="py-2.5 px-4 text-right">SYN</th>
                  <th className="py-2.5 px-4 text-right">Сесія (с)</th>
                  <th className="py-2.5 px-4 text-right">Афінність</th>
                  <th className="py-2.5 px-4 text-right">Активацій</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {filteredCells.length === 0 ? (
                  <tr>
                    <td colSpan={11} className="py-8 text-center text-slate-500">
                      Клітини пам’яті за вибраним фільтром відсутні.
                    </td>
                  </tr>
                ) : (
                  filteredCells.map((cell) => (
                    <tr key={cell.id} className="hover:bg-slate-50/70">
                      <td className="py-2.5 px-4 font-mono text-slate-700">{cell.id}</td>
                      <td className="py-2.5 px-4 font-medium text-slate-900">
                        {TRAFFIC_PROFILES[cell.threatType].name}
                      </td>
                      <td className="py-2.5 px-4 text-slate-600">
                        {cell.origin === 'consolidated' ? (
                          <span className="text-blue-700 font-medium">Консолідована з нової загрози</span>
                        ) : (
                          <span>Базова (клональний відбір)</span>
                        )}
                      </td>
                      <td className="py-2.5 px-4 text-right font-mono tabular-nums text-slate-700">
                        {cell.rawVector[0].toFixed(0)}
                      </td>
                      <td className="py-2.5 px-4 text-right font-mono tabular-nums text-slate-700">
                        {cell.rawVector[1].toFixed(0)}
                      </td>
                      <td className="py-2.5 px-4 text-right font-mono tabular-nums text-slate-700">
                        {cell.rawVector[2].toFixed(1)}
                      </td>
                      <td className="py-2.5 px-4 text-right font-mono tabular-nums text-slate-700">
                        {cell.rawVector[3].toFixed(0)}
                      </td>
                      <td className="py-2.5 px-4 text-right font-mono tabular-nums text-slate-700">
                        {cell.rawVector[4].toFixed(2)}
                      </td>
                      <td className="py-2.5 px-4 text-right font-mono tabular-nums text-slate-700">
                        {cell.rawVector[5].toFixed(1)}
                      </td>
                      <td className="py-2.5 px-4 text-right font-mono tabular-nums font-medium text-slate-900">
                        {cell.affinityToCluster.toFixed(3)}
                      </td>
                      <td className="py-2.5 px-4 text-right font-mono tabular-nums text-slate-700">
                        {cell.hits}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-semibold text-slate-600">
                  <th className="py-2.5 px-4">ID детектора</th>
                  <th className="py-2.5 px-4 text-right">Мін. відстань до «Свій» (σ)</th>
                  <th className="py-2.5 px-4 text-right">Пакети/с</th>
                  <th className="py-2.5 px-4 text-right">Обсяг КБ/с</th>
                  <th className="py-2.5 px-4 text-right">Відмови</th>
                  <th className="py-2.5 px-4 text-right">Порти</th>
                  <th className="py-2.5 px-4 text-right">Спрацювань</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {detectors.slice(0, 50).map((det) => (
                  <tr key={det.id} className="hover:bg-slate-50/70">
                    <td className="py-2.5 px-4 font-mono text-slate-700">{det.id}</td>
                    <td className="py-2.5 px-4 text-right font-mono tabular-nums text-slate-900">
                      {det.minSelfDistance.toFixed(2)}
                    </td>
                    <td className="py-2.5 px-4 text-right font-mono tabular-nums text-slate-700">
                      {det.rawVector[0].toFixed(0)}
                    </td>
                    <td className="py-2.5 px-4 text-right font-mono tabular-nums text-slate-700">
                      {det.rawVector[1].toFixed(0)}
                    </td>
                    <td className="py-2.5 px-4 text-right font-mono tabular-nums text-slate-700">
                      {det.rawVector[2].toFixed(1)}
                    </td>
                    <td className="py-2.5 px-4 text-right font-mono tabular-nums text-slate-700">
                      {det.rawVector[3].toFixed(0)}
                    </td>
                    <td className="py-2.5 px-4 text-right font-mono tabular-nums font-medium text-slate-900">
                      {det.hits}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};
