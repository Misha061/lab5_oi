import React, { useMemo, useState } from 'react';
import { FlaskConical } from 'lucide-react';
import {
  ConfusionMatrix,
  ExperimentComparison,
  ImmuneSystemParams,
  runNewThreatVerificationExperiment,
} from '../engine/immuneMemorySystem';
import { THREAT_CATEGORIES, TRAFFIC_PROFILES, TrafficCategory } from '../engine/networkTraffic';

interface ExperimentViewProps {
  params: ImmuneSystemParams;
}

const ConfusionMatrixCard: React.FC<{ title: string; cm: ConfusionMatrix }> = ({ title, cm }) => {
  return (
    <div className="bg-white border border-slate-200 rounded-lg p-4">
      <div className="text-xs font-semibold text-slate-900 mb-3">{title}</div>
      <div className="grid grid-cols-3 gap-1.5 text-center text-xs">
        <div />
        <div className="py-1 text-[11px] font-medium text-slate-500">Прогноз: Норма</div>
        <div className="py-1 text-[11px] font-medium text-slate-500">Прогноз: Загроза</div>

        <div className="flex items-center justify-end pr-2 text-[11px] font-medium text-slate-500">
          Факт: Норма
        </div>
        <div className="bg-green-50 border border-green-200 rounded py-3">
          <div className="text-base font-semibold font-mono tabular-nums text-green-800">{cm.tn}</div>
          <div className="text-[10px] text-green-700">TN (Вірно норма)</div>
        </div>
        <div className="bg-amber-50 border border-amber-200 rounded py-3">
          <div className="text-base font-semibold font-mono tabular-nums text-amber-800">{cm.fp}</div>
          <div className="text-[10px] text-amber-700">FP (Хибна тривога)</div>
        </div>

        <div className="flex items-center justify-end pr-2 text-[11px] font-medium text-slate-500">
          Факт: Загроза
        </div>
        <div className="bg-red-50 border border-red-200 rounded py-3">
          <div className="text-base font-semibold font-mono tabular-nums text-red-800">{cm.fn}</div>
          <div className="text-[10px] text-red-700">FN (Пропуск)</div>
        </div>
        <div className="bg-blue-50 border border-blue-200 rounded py-3">
          <div className="text-base font-semibold font-mono tabular-nums text-blue-800">{cm.tp}</div>
          <div className="text-[10px] text-blue-700">TP (Виявлено)</div>
        </div>
      </div>
    </div>
  );
};

export const ExperimentView: React.FC<ExperimentViewProps> = ({ params }) => {
  const [newThreatSelection, setNewThreatSelection] = useState<TrafficCategory[]>([
    'zero_day_exfil',
    'slowloris',
    'botnet_c2',
  ]);
  const [normalTestCount, setNormalTestCount] = useState<number>(240);
  const [threatsPerCatTest, setThreatsPerCatTest] = useState<number>(30);
  const [seed, setSeed] = useState<number>(108);
  const [result, setResult] = useState<ExperimentComparison>(() =>
    runNewThreatVerificationExperiment({
      params,
      knownCategories: ['ddos', 'port_scan', 'brute_force'],
      newCategories: ['zero_day_exfil', 'slowloris', 'botnet_c2'],
      normalTestCount: 240,
      threatsPerCategoryTest: 30,
      seed: 108,
    })
  );

  const knownSelection = useMemo(
    () => THREAT_CATEGORIES.filter((c) => !newThreatSelection.includes(c)),
    [newThreatSelection]
  );

  const toggleNewThreat = (cat: TrafficCategory) => {
    setNewThreatSelection((prev) => {
      if (prev.includes(cat)) {
        if (prev.length === 1) return prev; // Має залишатися хоча б 1 новий тип загрози
        return prev.filter((c) => c !== cat);
      }
      if (prev.length >= THREAT_CATEGORIES.length - 1) return prev; // Має залишатися хоча б 1 відомий тип
      return [...prev, cat];
    });
  };

  const handleRun = () => {
    const exp = runNewThreatVerificationExperiment({
      params,
      knownCategories: knownSelection,
      newCategories: newThreatSelection,
      normalTestCount,
      threatsPerCategoryTest: threatsPerCatTest,
      seed,
    });
    setResult(exp);
  };

  const metricRows = [
    {
      label: 'Загальна точність (Accuracy)',
      before: result.beforeAdaptation.accuracy,
      after: result.afterAdaptation.accuracy,
    },
    {
      label: 'Точність спрацювань (Precision)',
      before: result.beforeAdaptation.precision,
      after: result.afterAdaptation.precision,
    },
    {
      label: 'Повнота виявлення (Recall)',
      before: result.beforeAdaptation.recall,
      after: result.afterAdaptation.recall,
    },
    {
      label: 'Збалансована міра (F1-score)',
      before: result.beforeAdaptation.f1Score,
      after: result.afterAdaptation.f1Score,
    },
    {
      label: 'Виявлення відомих загроз',
      before: result.beforeAdaptation.knownThreatRecall,
      after: result.afterAdaptation.knownThreatRecall,
    },
    {
      label: 'Виявлення НОВИХ загроз',
      before: result.beforeAdaptation.newThreatDetectionRate,
      after: result.afterAdaptation.newThreatDetectionRate,
    },
    {
      label: 'Частка вторинної відповіді пам’яті',
      before: result.beforeAdaptation.secondaryResponseShare,
      after: result.afterAdaptation.secondaryResponseShare,
    },
  ];

  return (
    <div className="space-y-6">
      {/* Конфігурація експерименту */}
      <div className="bg-white border border-slate-200 rounded-lg p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-slate-100">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Експериментальна перевірка виявлення нових типів загроз
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Порівняння роботи системи до та після консолідації нових (раніше невідомих) атак у клітини імунної пам’яті
            </p>
          </div>
          <button
            type="button"
            onClick={handleRun}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <FlaskConical className="w-3.5 h-3.5" />
            Виконати експеримент
          </button>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
          <div className="lg:col-span-2">
            <div className="text-xs font-medium text-slate-700 mb-2">
              Позначте типи загроз, які будуть приховані під час навчання («Нові загрози» на тестовому етапі):
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2">
              {THREAT_CATEGORIES.map((cat) => {
                const isNew = newThreatSelection.includes(cat);
                return (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => toggleNewThreat(cat)}
                    className={`text-left px-3 py-2 rounded-md border text-xs transition-colors cursor-pointer ${
                      isNew
                        ? 'bg-amber-50 border-amber-300 text-amber-900'
                        : 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100'
                    }`}
                  >
                    <div className="font-medium">{TRAFFIC_PROFILES[cat].name}</div>
                    <div className="text-[11px] opacity-80 mt-0.5">
                      {isNew ? 'Нова (прихована при навчанні)' : 'Відома (в базовій пам’яті)'}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-3 lg:grid-cols-1 gap-3">
            <label className="block text-xs">
              <span className="text-slate-600 font-medium">Нормальних у тесті</span>
              <input
                type="number"
                min={50}
                max={1000}
                step={20}
                value={normalTestCount}
                onChange={(e) => setNormalTestCount(Number(e.target.value) || 200)}
                className="mt-1 w-full border border-slate-200 rounded-md px-2.5 py-1.5 font-mono text-xs text-slate-900"
              />
            </label>
            <label className="block text-xs">
              <span className="text-slate-600 font-medium">Зразків на загрозу</span>
              <input
                type="number"
                min={10}
                max={200}
                step={5}
                value={threatsPerCatTest}
                onChange={(e) => setThreatsPerCatTest(Number(e.target.value) || 30)}
                className="mt-1 w-full border border-slate-200 rounded-md px-2.5 py-1.5 font-mono text-xs text-slate-900"
              />
            </label>
            <label className="block text-xs">
              <span className="text-slate-600 font-medium">Random Seed</span>
              <input
                type="number"
                min={1}
                max={99999}
                value={seed}
                onChange={(e) => setSeed(Number(e.target.value) || 1)}
                className="mt-1 w-full border border-slate-200 rounded-md px-2.5 py-1.5 font-mono text-xs text-slate-900"
              />
            </label>
          </div>
        </div>
      </div>

      {/* Порівняльна таблиця та діаграма метрик */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white border border-slate-200 rounded-lg p-5">
          <h3 className="text-sm font-semibold text-slate-900 mb-1">
            Порівняння метрик до та після формування пам’яті
          </h3>
          <p className="text-xs text-slate-500 mb-4">
            Консолідовано клітин: {result.consolidatedCellsAdded} · Час адаптації: {result.adaptationDurationMs.toFixed(2)} мс
          </p>

          <div className="space-y-3.5">
            {metricRows.map((m) => (
              <div key={m.label} className="space-y-1">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-slate-700 font-medium">{m.label}</span>
                  <span className="font-mono tabular-nums text-slate-800">
                    {(m.before * 100).toFixed(1)}% →{' '}
                    <span className="text-blue-700 font-semibold">{(m.after * 100).toFixed(1)}%</span>
                  </span>
                </div>
                <div className="space-y-1">
                  <div className="h-2 w-full bg-slate-100 rounded overflow-hidden">
                    <div
                      className="h-full bg-amber-500 rounded"
                      style={{ width: `${Math.min(100, Math.max(0, m.before * 100))}%` }}
                    />
                  </div>
                  <div className="h-2 w-full bg-slate-100 rounded overflow-hidden">
                    <div
                      className="h-full bg-blue-600 rounded"
                      style={{ width: `${Math.min(100, Math.max(0, m.after * 100))}%` }}
                    />
                  </div>
                </div>
              </div>
            ))}
          </div>

          <div className="mt-4 pt-3 border-t border-slate-100 flex items-center gap-5 text-xs text-slate-600">
            <span className="inline-flex items-center gap-1.5">
              <span className="inline-block w-3 h-2 bg-amber-500 rounded-sm" />
              Етап 1 (до адаптації пам’яті)
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="inline-block w-3 h-2 bg-blue-600 rounded-sm" />
              Етап 2 (після консолідації нових загроз)
            </span>
          </div>
        </div>

        <div className="space-y-4">
          <ConfusionMatrixCard
            title="Матриця помилок · Етап 1 (лише негативний відбір на нових загрозах)"
            cm={result.beforeAdaptation.confusionMatrix}
          />
          <ConfusionMatrixCard
            title="Матриця помилок · Етап 2 (вторинна імунна пам’ять після навчання)"
            cm={result.afterAdaptation.confusionMatrix}
          />
        </div>
      </div>

      {/* Деталізація за кожним типом загроз */}
      <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between">
          <h3 className="text-sm font-semibold text-slate-900">
            Детальний аналіз виявлення за типами мережевих загроз
          </h3>
          <span className="text-xs text-slate-500 font-mono tabular-nums">
            Хибних спрацювань (FPR): {(result.afterAdaptation.falsePositiveRate * 100).toFixed(2)}%
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-semibold text-slate-600">
                <th className="py-2.5 px-4">Тип загрози</th>
                <th className="py-2.5 px-4">Статус у вибірці</th>
                <th className="py-2.5 px-4 text-right">Тестів</th>
                <th className="py-2.5 px-4 text-right">Етап 1 · Виявлено</th>
                <th className="py-2.5 px-4 text-right">Етап 1 · Первинна (NSA)</th>
                <th className="py-2.5 px-4 text-right">Етап 2 · Виявлено</th>
                <th className="py-2.5 px-4 text-right">Етап 2 · Пам’ять</th>
                <th className="py-2.5 px-4 text-right">Сер. афінність (1 → 2)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {result.beforeAdaptation.perCategory.map((rowBefore) => {
                const rowAfter = result.afterAdaptation.perCategory.find(
                  (r) => r.category === rowBefore.category
                )!;
                return (
                  <tr key={rowBefore.category} className="hover:bg-slate-50/70">
                    <td className="py-2.5 px-4 font-medium text-slate-900">
                      {TRAFFIC_PROFILES[rowBefore.category].name}
                    </td>
                    <td className="py-2.5 px-4">
                      {rowBefore.isNewThreat ? (
                        <span className="text-amber-700 font-medium">Нова загроза</span>
                      ) : (
                        <span className="text-slate-600">Відома загроза</span>
                      )}
                    </td>
                    <td className="py-2.5 px-4 text-right font-mono tabular-nums text-slate-700">
                      {rowBefore.total}
                    </td>
                    <td className="py-2.5 px-4 text-right font-mono tabular-nums text-slate-900">
                      {rowBefore.detected}/{rowBefore.total} ({(rowBefore.detectionRate * 100).toFixed(0)}%)
                    </td>
                    <td className="py-2.5 px-4 text-right font-mono tabular-nums text-amber-700">
                      {rowBefore.primaryHits}
                    </td>
                    <td className="py-2.5 px-4 text-right font-mono tabular-nums font-semibold text-blue-700">
                      {rowAfter.detected}/{rowAfter.total} ({(rowAfter.detectionRate * 100).toFixed(0)}%)
                    </td>
                    <td className="py-2.5 px-4 text-right font-mono tabular-nums text-blue-700">
                      {rowAfter.secondaryHits}
                    </td>
                    <td className="py-2.5 px-4 text-right font-mono tabular-nums text-slate-700">
                      {rowBefore.meanAffinity.toFixed(3)} → {rowAfter.meanAffinity.toFixed(3)}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
