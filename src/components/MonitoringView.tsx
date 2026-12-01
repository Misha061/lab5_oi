import React from 'react';
import { Play, Pause, RotateCcw, ShieldPlus, Zap } from 'lucide-react';
import { MonitoredEvent } from '../engine/immuneMemorySystem';
import { THREAT_CATEGORIES, TRAFFIC_PROFILES, TrafficCategory } from '../engine/networkTraffic';

interface MonitoringViewProps {
  events: MonitoredEvent[];
  isStreaming: boolean;
  onToggleStream: () => void;
  autoConsolidate: boolean;
  onToggleAutoConsolidate: () => void;
  onInjectTraffic: (category: TrafficCategory, count?: number) => void;
  onConsolidateEvent: (eventId: string) => void;
  onClearEvents: () => void;
  memoryCount: number;
  detectorCount: number;
  knownCategories: TrafficCategory[];
}

export const MonitoringView: React.FC<MonitoringViewProps> = ({
  events,
  isStreaming,
  onToggleStream,
  autoConsolidate,
  onToggleAutoConsolidate,
  onInjectTraffic,
  onConsolidateEvent,
  onClearEvents,
  memoryCount,
  detectorCount,
  knownCategories,
}) => {
  const totalEvents = events.length;
  const normalCount = events.filter((e) => !e.result.predictedAnomaly).length;
  const secondaryCount = events.filter((e) => e.result.mechanism === 'secondary_memory').length;
  const primaryCount = events.filter((e) => e.result.mechanism === 'primary_negative_selection').length;
  const meanAffinity =
    totalEvents > 0
      ? events.reduce((acc, e) => acc + e.result.maxMemoryAffinity, 0) / totalEvents
      : 0;

  const knownSet = new Set(knownCategories);
  const newThreatTypes = THREAT_CATEGORIES.filter((c) => !knownSet.has(c));
  const baselineThreatTypes = THREAT_CATEGORIES.filter((c) => knownSet.has(c));

  const formatTime = (ts: number) => {
    const d = new Date(ts);
    return d.toLocaleTimeString('uk-UA', {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    });
  };

  return (
    <div className="space-y-6">
      {/* Зведення стану мережі */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
        <div className="bg-white border border-slate-200 rounded-lg p-4">
          <div className="text-xs text-slate-500">Оброблено подій</div>
          <div className="mt-1.5 text-2xl font-semibold text-slate-900 font-mono tabular-nums">
            {totalEvents}
          </div>
          <div className="mt-1 text-xs text-slate-500">Потік мережевих пакетів</div>
        </div>

        <div className="bg-white border border-slate-200 rounded-lg p-4">
          <div className="text-xs text-slate-500">Норма («Свій»)</div>
          <div className="mt-1.5 text-2xl font-semibold text-green-700 font-mono tabular-nums">
            {normalCount}
          </div>
          <div className="mt-1 text-xs text-slate-500">В межах самотолерантності</div>
        </div>

        <div className="bg-white border border-slate-200 rounded-lg p-4">
          <div className="text-xs text-slate-500">Вторинна відповідь</div>
          <div className="mt-1.5 text-2xl font-semibold text-red-700 font-mono tabular-nums">
            {secondaryCount}
          </div>
          <div className="mt-1 text-xs text-slate-500">
            Розпізнано імунною пам’яттю ({memoryCount} клітин)
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-lg p-4">
          <div className="text-xs text-slate-500">Первинна відповідь</div>
          <div className="mt-1.5 text-2xl font-semibold text-amber-700 font-mono tabular-nums">
            {primaryCount}
          </div>
          <div className="mt-1 text-xs text-slate-500">
            Нові загрози (негативний відбір · {detectorCount} дет.)
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-lg p-4">
          <div className="text-xs text-slate-500">Середня афінність</div>
          <div className="mt-1.5 text-2xl font-semibold text-slate-900 font-mono tabular-nums">
            {meanAffinity.toFixed(3)}
          </div>
          <div className="mt-1 text-xs text-slate-500">Близькість до клітин пам’яті</div>
        </div>
      </div>

      {/* Панель керування потоком та симуляцією атак */}
      <div className="bg-white border border-slate-200 rounded-lg p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-slate-100">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Керування потоком трафіку та перевірка реакції на загрози
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Подавайте нормальні пакети, відомі атаки або нові (раніше невідомі) типи загроз для перевірки первинної та вторинної імунної відповіді
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <label className="inline-flex items-center gap-2 text-xs text-slate-700 mr-2 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={autoConsolidate}
                onChange={onToggleAutoConsolidate}
                className="rounded border-slate-300 text-blue-600 focus:ring-blue-500"
              />
              <span>Автоматично зберігати нові загрози в імунну пам’ять</span>
            </label>

            <button
              type="button"
              onClick={onToggleStream}
              className={`inline-flex items-center gap-2 px-4 py-2 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                isStreaming
                  ? 'bg-amber-600 text-white hover:bg-amber-700'
                  : 'bg-slate-900 text-white hover:bg-slate-800'
              }`}
            >
              {isStreaming ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
              {isStreaming ? 'Призупинити потік' : 'Запустити моніторинг'}
            </button>

            <button
              type="button"
              onClick={onClearEvents}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Очистити журнал
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          <div>
            <div className="text-xs font-medium text-slate-600 mb-2">Штатний трафік</div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => onInjectTraffic('normal', 5)}
                className="px-3 py-1.5 text-xs font-medium text-green-800 bg-green-50 border border-green-200 rounded-md hover:bg-green-100 transition-colors whitespace-nowrap cursor-pointer"
              >
                +5 Нормальних пакетів
              </button>
            </div>
          </div>

          <div>
            <div className="text-xs font-medium text-slate-600 mb-2">
              Відомі загрози (наявні в пам’яті)
            </div>
            <div className="flex flex-wrap gap-2">
              {baselineThreatTypes.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => onInjectTraffic(cat, 3)}
                  className="px-3 py-1.5 text-xs font-medium text-red-800 bg-red-50 border border-red-200 rounded-md hover:bg-red-100 transition-colors whitespace-nowrap cursor-pointer"
                >
                  +3 {TRAFFIC_PROFILES[cat].name}
                </button>
              ))}
            </div>
          </div>

          <div>
            <div className="text-xs font-medium text-slate-600 mb-2">
              Нові типи загроз (невідомі на старті)
            </div>
            <div className="flex flex-wrap gap-2">
              {newThreatTypes.length === 0 ? (
                <span className="text-xs text-slate-500">
                  Усі типи загроз уже засвоєно в імунну пам’ять
                </span>
              ) : (
                newThreatTypes.map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => onInjectTraffic(cat, 3)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-amber-900 bg-amber-50 border border-amber-200 rounded-md hover:bg-amber-100 transition-colors whitespace-nowrap cursor-pointer"
                  >
                    <Zap className="w-3 h-3" />
                    +3 {TRAFFIC_PROFILES[cat].name}
                  </button>
                ))
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Журнал подій моніторингу */}
      <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between">
          <h3 className="text-sm font-semibold text-slate-900">
            Журнал мережевих подій та імунних реакцій
          </h3>
          <span className="text-xs text-slate-500">
            Показано останні {Math.min(events.length, 60)} записів
          </span>
        </div>

        {events.length === 0 ? (
          <div className="p-10 text-center">
            <p className="text-sm text-slate-600">
              Журнал подій порожній. Запустіть моніторинг потоку або надішліть тестові пакети вище.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-semibold text-slate-600">
                  <th className="py-2.5 px-4">Час</th>
                  <th className="py-2.5 px-4">Джерело / Протокол</th>
                  <th className="py-2.5 px-4 text-right">Пакети/с</th>
                  <th className="py-2.5 px-4 text-right">Обсяг КБ/с</th>
                  <th className="py-2.5 px-4">Фактичний клас</th>
                  <th className="py-2.5 px-4">Механізм імунної реакції</th>
                  <th className="py-2.5 px-4 text-right">Афінність</th>
                  <th className="py-2.5 px-4 text-right">Відстань (σ)</th>
                  <th className="py-2.5 px-4 text-right">Дія</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {events.slice(0, 60).map((ev) => {
                  const { sample, result } = ev;
                  const mechanismLabel =
                    result.mechanism === 'secondary_memory'
                      ? `Вторинна відповідь (${TRAFFIC_PROFILES[result.matchedMemoryThreat!]?.name ?? result.matchedMemoryCellId})`
                      : result.mechanism === 'primary_negative_selection'
                        ? 'Первинна відповідь · Нова аномалія'
                        : 'Толерантність («Свій»)';

                  const mechanismColor =
                    result.mechanism === 'secondary_memory'
                      ? 'text-red-700 font-medium'
                      : result.mechanism === 'primary_negative_selection'
                        ? 'text-amber-700 font-medium'
                        : 'text-green-700';

                  return (
                    <tr key={sample.id} className="hover:bg-slate-50/80 transition-colors">
                      <td className="py-2.5 px-4 font-mono text-slate-600 whitespace-nowrap">
                        {formatTime(sample.timestamp)}
                      </td>
                      <td className="py-2.5 px-4 font-mono text-slate-800 whitespace-nowrap">
                        {sample.sourceIp} · {sample.protocol}:{sample.destinationPort}
                      </td>
                      <td className="py-2.5 px-4 text-right font-mono tabular-nums text-slate-700">
                        {sample.features.packetRate.toFixed(0)}
                      </td>
                      <td className="py-2.5 px-4 text-right font-mono tabular-nums text-slate-700">
                        {sample.features.byteVolume.toFixed(0)}
                      </td>
                      <td className="py-2.5 px-4 text-slate-700 whitespace-nowrap">
                        {TRAFFIC_PROFILES[sample.trueCategory].name}
                      </td>
                      <td className={`py-2.5 px-4 whitespace-nowrap ${mechanismColor}`}>
                        {mechanismLabel}
                      </td>
                      <td className="py-2.5 px-4 text-right font-mono tabular-nums text-slate-800">
                        {result.maxMemoryAffinity.toFixed(3)}
                      </td>
                      <td className="py-2.5 px-4 text-right font-mono tabular-nums text-slate-700">
                        {result.minSelfDistance.toFixed(2)}
                      </td>
                      <td className="py-2.5 px-4 text-right whitespace-nowrap">
                        {result.mechanism === 'primary_negative_selection' && !ev.consolidatedIntoMemory ? (
                          <button
                            type="button"
                            onClick={() => onConsolidateEvent(sample.id)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-medium text-blue-700 bg-blue-50 border border-blue-200 rounded hover:bg-blue-100 transition-colors cursor-pointer"
                          >
                            <ShieldPlus className="w-3 h-3" />
                            Запам’ятати
                          </button>
                        ) : ev.consolidatedIntoMemory ? (
                          <span className="text-[11px] text-blue-700">Додано в пам’ять</span>
                        ) : (
                          <span className="text-[11px] text-slate-400">—</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};
