import React, { useMemo, useState } from 'react';
import { RotateCcw, SlidersHorizontal } from 'lucide-react';
import {
  DEFAULT_IMMUNE_PARAMS,
  ImmuneMemorySystem,
  ImmuneSystemParams,
} from '../engine/immuneMemorySystem';
import {
  FEATURE_DEFINITIONS,
  NetworkFeatures,
  TRAFFIC_PROFILES,
  TrafficCategory,
  featuresToVector,
} from '../engine/networkTraffic';

interface ParametersAndTestViewProps {
  params: ImmuneSystemParams;
  system: ImmuneMemorySystem;
  onApplyParams: (newParams: ImmuneSystemParams) => void;
}

export const ParametersAndTestView: React.FC<ParametersAndTestViewProps> = ({
  params,
  system,
  onApplyParams,
}) => {
  const [draft, setDraft] = useState<ImmuneSystemParams>(params);
  const [manualFeatures, setManualFeatures] = useState<NetworkFeatures>({
    packetRate: 120,
    byteVolume: 1800,
    failedAuth: 2,
    uniquePorts: 2,
    synRatio: 0.14,
    sessionDuration: 180,
  });

  const manualEvaluation = useMemo(() => {
    return system.classify(featuresToVector(manualFeatures), false);
  }, [system, manualFeatures]);

  const loadPreset = (cat: TrafficCategory) => {
    const p = TRAFFIC_PROFILES[cat].means;
    setManualFeatures({
      packetRate: p[0],
      byteVolume: p[1],
      failedAuth: p[2],
      uniquePorts: p[3],
      synRatio: p[4],
      sessionDuration: p[5],
    });
  };

  const paramControls: {
    key: keyof ImmuneSystemParams;
    label: string;
    hint: string;
    min: number;
    max: number;
    step: number;
  }[] = [
    {
      key: 'selfRadius',
      label: 'Радіус самотолерантності («Свій», σ)',
      hint: 'Межа навколо нормальних пакетів. Зменшення підвищує чутливість до аномалій.',
      min: 1.2,
      max: 4.0,
      step: 0.05,
    },
    {
      key: 'nDetectors',
      label: 'Кількість детекторів негативного відбору',
      hint: 'Кількість зрілих Т-детекторів для пошуку невідомих загроз.',
      min: 40,
      max: 400,
      step: 10,
    },
    {
      key: 'detectionThreshold',
      label: 'Поріг спрацювання детектора (σ)',
      hint: 'Максимальна відстань до найближчого детектора для фіксації невідомої загрози.',
      min: 1.5,
      max: 5.0,
      step: 0.05,
    },
    {
      key: 'memoryAffinityThreshold',
      label: 'Поріг активації імунної пам’яті',
      hint: 'Мінімальна афінність для миттєвої вторинної відповіді клітиною пам’яті.',
      min: 0.40,
      max: 0.85,
      step: 0.01,
    },
    {
      key: 'suppressionThreshold',
      label: 'Поріг взаємного пригнічення (aiNet)',
      hint: 'Афінність вище порогу усуває надлишкові дублюючі клітини пам’яті.',
      min: 0.60,
      max: 0.95,
      step: 0.01,
    },
    {
      key: 'mutationRate',
      label: 'Інтенсивність соматичної гіпермутації',
      hint: 'Амплітуда мутацій клонів під час дозрівання антитіл.',
      min: 0.05,
      max: 0.50,
      step: 0.01,
    },
    {
      key: 'nClones',
      label: 'Кількість клонів на елітне антитіло',
      hint: 'Масштаб клональної експансії при формуванні пам’яті.',
      min: 2,
      max: 14,
      step: 1,
    },
    {
      key: 'nGenerations',
      label: 'Поколінь клонального дозрівання',
      hint: 'Кількість еволюційних ітерацій адаптації клітин пам’яті.',
      min: 5,
      max: 35,
      step: 1,
    },
  ];

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
      {/* Налаштування параметрів імунної системи */}
      <div className="bg-white border border-slate-200 rounded-lg p-5 space-y-5">
        <div className="flex items-center justify-between gap-3 pb-4 border-b border-slate-100">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Параметри імунної моделі
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Налаштування механізмів негативного відбору, клональної селекції та взаємного пригнічення
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              setDraft(DEFAULT_IMMUNE_PARAMS);
              onApplyParams(DEFAULT_IMMUNE_PARAMS);
            }}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Скинути
          </button>
        </div>

        <div className="space-y-4">
          {paramControls.map((ctrl) => (
            <div key={ctrl.key} className="space-y-1">
              <div className="flex items-center justify-between text-xs">
                <label htmlFor={`param-${ctrl.key}`} className="font-medium text-slate-800">
                  {ctrl.label}
                </label>
                <span className="font-mono tabular-nums font-semibold text-slate-900">
                  {draft[ctrl.key]}
                </span>
              </div>
              <input
                id={`param-${ctrl.key}`}
                type="range"
                min={ctrl.min}
                max={ctrl.max}
                step={ctrl.step}
                value={draft[ctrl.key]}
                onChange={(e) =>
                  setDraft((prev) => ({
                    ...prev,
                    [ctrl.key]: Number(e.target.value),
                  }))
                }
                className="w-full accent-blue-600 cursor-pointer"
              />
              <p className="text-[11px] text-slate-500">{ctrl.hint}</p>
            </div>
          ))}
        </div>

        <div className="pt-2 flex justify-end">
          <button
            type="button"
            onClick={() => onApplyParams(draft)}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-lg transition-colors cursor-pointer"
          >
            <SlidersHorizontal className="w-3.5 h-3.5" />
            Застосувати та перенавчити систему
          </button>
        </div>
      </div>

      {/* Ручна перевірка довільного вектора мережевого стану */}
      <div className="bg-white border border-slate-200 rounded-lg p-5 space-y-5">
        <div className="pb-4 border-b border-slate-100">
          <h2 className="text-base font-semibold text-slate-900">
            Інтерактивна перевірка вектора стану мережі
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Задайте довільні характеристики мережевого з’єднання для миттєвої діагностики імунною системою
          </p>
        </div>

        <div>
          <div className="text-xs font-medium text-slate-600 mb-2">Швидке заповнення профілю:</div>
          <div className="flex flex-wrap gap-1.5">
            {(['normal', 'ddos', 'port_scan', 'brute_force', 'zero_day_exfil', 'slowloris', 'botnet_c2'] as TrafficCategory[]).map(
              (cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => loadPreset(cat)}
                  className="px-2.5 py-1 text-[11px] font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded transition-colors cursor-pointer"
                >
                  {TRAFFIC_PROFILES[cat].name}
                </button>
              )
            )}
          </div>
        </div>

        <div className="space-y-3.5">
          {FEATURE_DEFINITIONS.map((def) => (
            <div key={def.key} className="space-y-1">
              <div className="flex items-center justify-between text-xs">
                <label htmlFor={`feat-${def.key}`} className="font-medium text-slate-800">
                  {def.label} ({def.unit})
                </label>
                <input
                  id={`feat-${def.key}`}
                  type="number"
                  min={def.min}
                  max={def.max}
                  step={def.step}
                  value={manualFeatures[def.key]}
                  onChange={(e) =>
                    setManualFeatures((prev) => ({
                      ...prev,
                      [def.key]: Number(e.target.value),
                    }))
                  }
                  className="w-24 text-right border border-slate-200 rounded px-2 py-0.5 font-mono text-xs tabular-nums text-slate-900"
                />
              </div>
              <input
                type="range"
                min={def.min}
                max={def.max}
                step={def.step}
                value={manualFeatures[def.key]}
                onChange={(e) =>
                  setManualFeatures((prev) => ({
                    ...prev,
                    [def.key]: Number(e.target.value),
                  }))
                }
                className="w-full accent-slate-800 cursor-pointer"
              />
            </div>
          ))}
        </div>

        {/* Результат класифікації */}
        <div className="bg-slate-50 border border-slate-200 rounded-lg p-4 space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-600">Вердикт імунної системи</span>
            <span
              className={`text-sm font-semibold ${
                manualEvaluation.mechanism === 'secondary_memory'
                  ? 'text-red-700'
                  : manualEvaluation.mechanism === 'primary_negative_selection'
                    ? 'text-amber-700'
                    : 'text-green-700'
              }`}
            >
              {manualEvaluation.mechanism === 'secondary_memory'
                ? `Загроза · ${TRAFFIC_PROFILES[manualEvaluation.matchedMemoryThreat!]?.name ?? 'Розпізнано пам’яттю'}`
                : manualEvaluation.mechanism === 'primary_negative_selection'
                  ? 'Нова аномалія · Виявлено негативним відбором'
                  : 'Нормальний стан мережі (Толерантність)'}
            </span>
          </div>

          <div className="grid grid-cols-3 gap-3 pt-2 border-t border-slate-200 text-xs">
            <div>
              <div className="text-slate-500 text-[11px]">Макс. афінність пам’яті</div>
              <div className="font-mono tabular-nums font-semibold text-slate-900 mt-0.5">
                {manualEvaluation.maxMemoryAffinity.toFixed(4)}
              </div>
            </div>
            <div>
              <div className="text-slate-500 text-[11px]">Відстань до «Свій»</div>
              <div className="font-mono tabular-nums font-semibold text-slate-900 mt-0.5">
                {manualEvaluation.minSelfDistance.toFixed(2)} σ
              </div>
            </div>
            <div>
              <div className="text-slate-500 text-[11px]">До найбл. детектора</div>
              <div className="font-mono tabular-nums font-semibold text-slate-900 mt-0.5">
                {manualEvaluation.minDetectorDistance.toFixed(2)} σ
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
