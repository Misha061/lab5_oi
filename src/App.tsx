import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Activity,
  BrainCircuit,
  FlaskConical,
  RefreshCw,
  Shield,
  SlidersHorizontal,
} from 'lucide-react';
import {
  DEFAULT_IMMUNE_PARAMS,
  ImmuneMemorySystem,
  ImmuneSystemParams,
  MonitoredEvent,
} from './engine/immuneMemorySystem';
import {
  SeededRandom,
  TrafficCategory,
  generateDataset,
  generateSample,
} from './engine/networkTraffic';
import { MonitoringView } from './components/MonitoringView';
import { MemoryAndDetectorsView } from './components/MemoryAndDetectorsView';
import { ExperimentView } from './components/ExperimentView';
import { ParametersAndTestView } from './components/ParametersAndTestView';

type NavTab = 'monitor' | 'memory' | 'experiment' | 'parameters';

const INITIAL_KNOWN_THREATS: TrafficCategory[] = ['ddos', 'port_scan', 'brute_force'];

function createTrainedSystem(params: ImmuneSystemParams): ImmuneMemorySystem {
  const trainSamples = generateDataset({
    normalCount: 280,
    threatsPerCategory: {
      ddos: 35,
      port_scan: 35,
      brute_force: 35,
    },
    seed: params.seed,
    idPrefix: 'init',
  });
  const sys = new ImmuneMemorySystem(params);
  sys.fit(trainSamples, INITIAL_KNOWN_THREATS);
  return sys;
}

export default function App() {
  const [activeTab, setActiveTab] = useState<NavTab>('monitor');
  const [params, setParams] = useState<ImmuneSystemParams>(DEFAULT_IMMUNE_PARAMS);
  const [system, setSystem] = useState<ImmuneMemorySystem>(() =>
    createTrainedSystem(DEFAULT_IMMUNE_PARAMS)
  );
  const [, setRenderTick] = useState(0);

  const [events, setEvents] = useState<MonitoredEvent[]>(() => {
    const sys = createTrainedSystem(DEFAULT_IMMUNE_PARAMS);
    const warmup = generateDataset({
      normalCount: 12,
      threatsPerCategory: {
        ddos: 2,
        port_scan: 1,
        zero_day_exfil: 2,
      },
      seed: 901,
      idPrefix: 'warm',
    });
    return warmup.map((sample) => ({
      sample,
      result: sys.classify(sample.vector, true),
      consolidatedIntoMemory: false,
    }));
  });

  const [isStreaming, setIsStreaming] = useState<boolean>(false);
  const [autoConsolidate, setAutoConsolidate] = useState<boolean>(false);
  const [lastSuppressionRemoved, setLastSuppressionRemoved] = useState<number | null>(null);

  const streamRngRef = useRef(new SeededRandom(2026));
  const streamCounterRef = useRef(1);
  const consolidationBufferRef = useRef<Map<TrafficCategory, number[][]>>(new Map());

  const processIncomingSample = useCallback(
    (category: TrafficCategory) => {
      const sample = generateSample(
        category,
        streamRngRef.current,
        'live',
        streamCounterRef.current++,
        Date.now()
      );
      const res = system.classify(sample.vector, true);
      let consolidated = false;

      if (
        autoConsolidate &&
        res.mechanism === 'primary_negative_selection' &&
        sample.trueCategory !== 'normal'
      ) {
        const list = consolidationBufferRef.current.get(sample.trueCategory) ?? [];
        list.push(sample.vector);
        consolidationBufferRef.current.set(sample.trueCategory, list);

        // Консолідація нового патерну в імунну пам'ять після накопичення 2 підтверджених первинних реакцій
        if (list.length >= 2) {
          system.learnNewThreat(list, sample.trueCategory);
          consolidationBufferRef.current.set(sample.trueCategory, []);
          consolidated = true;
        }
      }

      setEvents((prev) => [{ sample, result: res, consolidatedIntoMemory: consolidated }, ...prev].slice(0, 200));
      setRenderTick((t) => t + 1);
    },
    [system, autoConsolidate]
  );

  useEffect(() => {
    if (!isStreaming) return;

    const timer = window.setInterval(() => {
      const roll = streamRngRef.current.next();
      let cat: TrafficCategory = 'normal';
      if (roll > 0.91) cat = 'zero_day_exfil';
      else if (roll > 0.85) cat = 'slowloris';
      else if (roll > 0.79) cat = 'botnet_c2';
      else if (roll > 0.72) cat = 'ddos';
      else if (roll > 0.66) cat = 'port_scan';
      else if (roll > 0.61) cat = 'brute_force';

      processIncomingSample(cat);
    }, 950);

    return () => window.clearInterval(timer);
  }, [isStreaming, processIncomingSample]);

  const handleInjectTraffic = (category: TrafficCategory, count = 1) => {
    for (let i = 0; i < count; i++) {
      processIncomingSample(category);
    }
  };

  const handleConsolidateEvent = (eventId: string) => {
    const target = events.find((e) => e.sample.id === eventId);
    if (!target) return;

    // Додаємо виявлений вектор та кілька близьких первинних зразків цього ж типу для стійкого клонування
    const threatCat =
      target.sample.trueCategory !== 'normal' ? target.sample.trueCategory : 'zero_day_exfil';
    const relatedVectors = events
      .filter(
        (e) =>
          e.sample.trueCategory === threatCat &&
          e.result.mechanism === 'primary_negative_selection'
      )
      .slice(0, 4)
      .map((e) => e.sample.vector);

    const vectorsToLearn = relatedVectors.length > 0 ? relatedVectors : [target.sample.vector];
    system.learnNewThreat(vectorsToLearn, threatCat);

    setEvents((prev) =>
      prev.map((ev) =>
        ev.sample.id === eventId ||
        (ev.sample.trueCategory === threatCat &&
          ev.result.mechanism === 'primary_negative_selection')
          ? { ...ev, consolidatedIntoMemory: true }
          : ev
      )
    );
    setRenderTick((t) => t + 1);
  };

  const handleResetSystem = (nextParams: ImmuneSystemParams = params) => {
    setIsStreaming(false);
    consolidationBufferRef.current.clear();
    const freshSystem = createTrainedSystem(nextParams);
    setParams(nextParams);
    setSystem(freshSystem);
    setLastSuppressionRemoved(null);

    const warmup = generateDataset({
      normalCount: 12,
      threatsPerCategory: {
        ddos: 2,
        port_scan: 1,
        zero_day_exfil: 2,
      },
      seed: nextParams.seed + 50,
      idPrefix: 'reset',
    });
    setEvents(
      warmup.map((sample) => ({
        sample,
        result: freshSystem.classify(sample.vector, true),
        consolidatedIntoMemory: false,
      }))
    );
  };

  const handleApplySuppression = () => {
    const removed = system.applyMutualSuppression();
    setLastSuppressionRemoved(removed);
    setRenderTick((t) => t + 1);
  };

  const navItems: { id: NavTab; label: string; icon: typeof Activity }[] = [
    { id: 'monitor', label: 'Моніторинг мережі', icon: Activity },
    { id: 'memory', label: 'Імунна пам’ять', icon: BrainCircuit },
    { id: 'experiment', label: 'Перевірка нових загроз', icon: FlaskConical },
    { id: 'parameters', label: 'Параметри та тест', icon: SlidersHorizontal },
  ];

  const currentNavLabel = navItems.find((n) => n.id === activeTab)?.label ?? '';

  return (
    <div className="min-h-screen flex flex-col lg:flex-row bg-slate-50 text-slate-900">
      {/* Бічна панель навігації */}
      <aside className="w-full lg:w-64 shrink-0 bg-white border-b lg:border-b-0 lg:border-r border-slate-200 flex flex-col">
        <div className="px-5 py-4 border-b border-slate-200 flex items-center gap-2.5">
          <Shield className="w-5 h-5 text-blue-600 shrink-0" />
          <span className="text-sm font-bold tracking-tight text-slate-900 whitespace-nowrap">
            Імунний Монітор Мережі
          </span>
        </div>

        <nav className="p-3 flex lg:flex-col gap-1 overflow-x-auto">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`flex items-center gap-2.5 px-3 py-2 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  active
                    ? 'bg-slate-900 text-white'
                    : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="hidden lg:block mt-auto p-4 border-t border-slate-200 text-xs text-slate-600 space-y-2">
          <div className="flex items-center justify-between">
            <span>Клітин пам’яті</span>
            <span className="font-mono tabular-nums font-semibold text-slate-900">
              {system.memoryCells.length}
            </span>
          </div>
          <div className="flex items-center justify-between">
            <span>Детекторів (NSA)</span>
            <span className="font-mono tabular-nums font-semibold text-slate-900">
              {system.detectors.length}
            </span>
          </div>
          <div className="flex items-center justify-between">
            <span>Відомих класів</span>
            <span className="font-mono tabular-nums font-semibold text-slate-900">
              {system.knownThreatTypes.size}
            </span>
          </div>
        </div>
      </aside>

      {/* Основна робоча область */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="bg-white border-b border-slate-200 px-6 py-3.5 flex items-center justify-between gap-8">
          <div className="flex items-center gap-2 text-xs text-slate-500 min-w-0">
            <span className="whitespace-nowrap">Штучні імунні мережі</span>
            <span aria-hidden="true">/</span>
            <span className="font-semibold text-slate-900 truncate">{currentNavLabel}</span>
          </div>

          <button
            type="button"
            onClick={() => handleResetSystem(params)}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-slate-800 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            Скинути до базової пам’яті
          </button>
        </header>

        <main className="flex-1 p-6 max-w-[1360px] w-full mx-auto">
          {activeTab === 'monitor' && (
            <MonitoringView
              events={events}
              isStreaming={isStreaming}
              onToggleStream={() => setIsStreaming((s) => !s)}
              autoConsolidate={autoConsolidate}
              onToggleAutoConsolidate={() => setAutoConsolidate((a) => !a)}
              onInjectTraffic={handleInjectTraffic}
              onConsolidateEvent={handleConsolidateEvent}
              onClearEvents={() => setEvents([])}
              memoryCount={system.memoryCells.length}
              detectorCount={system.detectors.length}
              knownCategories={Array.from(system.knownThreatTypes)}
            />
          )}

          {activeTab === 'memory' && (
            <MemoryAndDetectorsView
              selfVectors={system.selfVectors}
              memoryCells={system.memoryCells}
              detectors={system.detectors}
              events={events}
              selfRadius={params.selfRadius}
              onApplySuppression={handleApplySuppression}
              onResetSystem={() => handleResetSystem(params)}
              lastSuppressionRemoved={lastSuppressionRemoved}
            />
          )}

          {activeTab === 'experiment' && <ExperimentView params={params} />}

          {activeTab === 'parameters' && (
            <ParametersAndTestView
              params={params}
              system={system}
              onApplyParams={(newParams) => handleResetSystem(newParams)}
            />
          )}
        </main>
      </div>
    </div>
  );
}
