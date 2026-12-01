import {
  NetworkSample,
  SeededRandom,
  THREAT_CATEGORIES,
  TrafficCategory,
  generateDataset,
} from './networkTraffic';

export interface ImmuneSystemParams {
  nDetectors: number;             // Кількість детекторів негативного відбору
  selfRadius: number;             // Радіус толерантності до власного трафіку ("Свій")
  detectionThreshold: number;     // Поріг спрацювання детектора негативного відбору
  memoryAffinityThreshold: number;// Поріг афінності для активації імунної пам'яті
  suppressionThreshold: number;   // Поріг взаємного пригнічення клітин пам'яті (aiNet)
  mutationRate: number;           // Інтенсивність соматичної гіпермутації
  nClones: number;                // Кількість клонів при афінній селекції
  nGenerations: number;           // Кількість поколінь клонального дозрівання
  seed: number;
}

export const DEFAULT_IMMUNE_PARAMS: ImmuneSystemParams = {
  nDetectors: 160,
  selfRadius: 2.35,
  detectionThreshold: 2.85,
  memoryAffinityThreshold: 0.62,
  suppressionThreshold: 0.80,
  mutationRate: 0.22,
  nClones: 6,
  nGenerations: 16,
  seed: 42,
};

export interface MemoryCell {
  id: string;
  vector: number[];         // Стандартизований вектор ознак
  rawVector: number[];      // Оригінальний масштаб ознак
  threatType: TrafficCategory;
  affinityToCluster: number;
  generationCreated: number;
  hits: number;
  origin: 'initial' | 'consolidated';
}

export interface NegativeDetector {
  id: string;
  vector: number[];
  rawVector: number[];
  minSelfDistance: number;
  hits: number;
}

export type ImmuneMechanism =
  | 'secondary_memory'
  | 'primary_negative_selection'
  | 'self_tolerance';

export interface ClassificationResult {
  predictedAnomaly: boolean;
  predictedCategory: TrafficCategory | 'unknown_threat';
  mechanism: ImmuneMechanism;
  maxMemoryAffinity: number;
  matchedMemoryCellId: string | null;
  matchedMemoryThreat: TrafficCategory | null;
  minSelfDistance: number;
  minDetectorDistance: number;
  matchedDetectorId: string | null;
  responseTimeMs: number;
  isNewThreatDiscovery: boolean;
  standardizedVector: number[];
}

export interface MonitoredEvent {
  sample: NetworkSample;
  result: ClassificationResult;
  consolidatedIntoMemory: boolean;
}

export interface ConfusionMatrix {
  tp: number;
  fp: number;
  tn: number;
  fn: number;
}

export interface CategoryMetrics {
  category: TrafficCategory;
  isNewThreat: boolean;
  total: number;
  detected: number;
  secondaryHits: number;
  primaryHits: number;
  missed: number;
  detectionRate: number;
  meanAffinity: number;
  meanLatencyMs: number;
}

export interface StageEvaluation {
  stageName: string;
  accuracy: number;
  precision: number;
  recall: number;
  f1Score: number;
  knownThreatRecall: number;
  newThreatDetectionRate: number;
  falsePositiveRate: number;
  secondaryResponseShare: number;
  meanResponseTimeMs: number;
  memoryCellCount: number;
  confusionMatrix: ConfusionMatrix;
  perCategory: CategoryMetrics[];
}

export interface ExperimentComparison {
  knownCategories: TrafficCategory[];
  newCategories: TrafficCategory[];
  beforeAdaptation: StageEvaluation;
  afterAdaptation: StageEvaluation;
  adaptationDurationMs: number;
  consolidatedCellsAdded: number;
}

export class StandardScaler {
  means: number[] = [];
  stds: number[] = [];

  fit(vectors: number[][]): void {
    if (vectors.length === 0) return;
    const dims = vectors[0].length;
    const n = vectors.length;
    this.means = new Array(dims).fill(0);
    this.stds = new Array(dims).fill(1);

    for (const v of vectors) {
      for (let d = 0; d < dims; d++) {
        this.means[d] += v[d];
      }
    }
    for (let d = 0; d < dims; d++) {
      this.means[d] /= n;
    }

    const variances = new Array(dims).fill(0);
    for (const v of vectors) {
      for (let d = 0; d < dims; d++) {
        const diff = v[d] - this.means[d];
        variances[d] += diff * diff;
      }
    }
    for (let d = 0; d < dims; d++) {
      const s = Math.sqrt(variances[d] / Math.max(1, n));
      this.stds[d] = s > 1e-6 ? s : 1;
    }
  }

  transform(vector: number[]): number[] {
    return vector.map((v, d) => (v - (this.means[d] ?? 0)) / (this.stds[d] ?? 1));
  }

  inverseTransform(scaled: number[]): number[] {
    return scaled.map((v, d) => v * (this.stds[d] ?? 1) + (this.means[d] ?? 0));
  }
}

export function euclideanDistance(a: number[], b: number[]): number {
  let sum = 0;
  for (let i = 0; i < a.length; i++) {
    const diff = a[i] - b[i];
    sum += diff * diff;
  }
  return Math.sqrt(sum);
}

/**
 * Нормована функція афінності в діапазоні (0, 1], інваріантна до розмірності простору ознак.
 */
export function computeAffinity(a: number[], b: number[]): number {
  const dist = euclideanDistance(a, b);
  const scale = Math.sqrt(a.length);
  return 1 / (1 + dist / scale);
}

export class ImmuneMemorySystem {
  public params: ImmuneSystemParams;
  public scaler: StandardScaler;
  public selfVectors: number[][] = [];
  public detectors: NegativeDetector[] = [];
  public memoryCells: MemoryCell[] = [];
  public knownThreatTypes: Set<TrafficCategory> = new Set();
  private rng: SeededRandom;
  private cellSequence = 0;

  constructor(params: Partial<ImmuneSystemParams> = {}) {
    this.params = { ...DEFAULT_IMMUNE_PARAMS, ...params };
    this.scaler = new StandardScaler();
    this.rng = new SeededRandom(this.params.seed);
  }

  /**
   * Початкове навчання:
   * 1) Стандартизація ознак на базі нормального трафіку ("Свій").
   * 2) Негативний відбір (NSA): генерація детекторів поза зоною самотолерантності.
   * 3) Клональна селекція (CLONALG) + супресія (aiNet): формування імунної пам'яті на відомих загрозах.
   */
  fit(samples: NetworkSample[], knownThreats: TrafficCategory[]): void {
    this.rng = new SeededRandom(this.params.seed);
    this.memoryCells = [];
    this.detectors = [];
    this.knownThreatTypes = new Set(knownThreats);
    this.cellSequence = 0;

    const normalSamples = samples.filter((s) => !s.isAnomaly);
    const normalRaw = normalSamples.map((s) => s.vector);

    this.scaler.fit(normalRaw);
    this.selfVectors = normalRaw.map((v) => this.scaler.transform(v));

    this.generateNegativeDetectors();

    for (const threatCat of knownThreats) {
      const threatVectors = samples
        .filter((s) => s.trueCategory === threatCat)
        .map((s) => this.scaler.transform(s.vector));

      if (threatVectors.length > 0) {
        this.trainMemoryForThreat(threatCat, threatVectors, 'initial');
      }
    }

    this.applyMutualSuppression();
  }

  private generateNegativeDetectors(): void {
    if (this.selfVectors.length === 0) return;
    const dims = this.selfVectors[0].length;
    const minVals = new Array(dims).fill(Infinity);
    const maxVals = new Array(dims).fill(-Infinity);

    for (const v of this.selfVectors) {
      for (let d = 0; d < dims; d++) {
        if (v[d] < minVals[d]) minVals[d] = v[d];
        if (v[d] > maxVals[d]) maxVals[d] = v[d];
      }
    }

    const detectors: NegativeDetector[] = [];
    let attempts = 0;
    const maxAttempts = this.params.nDetectors * 80;

    while (detectors.length < this.params.nDetectors && attempts < maxAttempts) {
      attempts++;
      const candidate = new Array(dims);

      // Частина детекторів формується в оболонці навколо профілю "Свій", частина — в широкому просторі загроз
      if (attempts % 2 === 0) {
        for (let d = 0; d < dims; d++) {
          candidate[d] = this.rng.range(minVals[d] - 5.0, maxVals[d] + 7.5);
        }
      } else {
        const anchor = this.selfVectors[this.rng.int(0, this.selfVectors.length - 1)];
        const dir = new Array(dims).fill(0).map(() => this.rng.normal(0, 1));
        const norm = Math.sqrt(dir.reduce((acc, x) => acc + x * x, 0)) || 1;
        const radius = this.rng.range(this.params.selfRadius + 0.3, this.params.selfRadius + 6.5);
        for (let d = 0; d < dims; d++) {
          candidate[d] = anchor[d] + (dir[d] / norm) * radius;
        }
      }

      let minDist = Infinity;
      for (const selfVec of this.selfVectors) {
        const dist = euclideanDistance(candidate, selfVec);
        if (dist < minDist) {
          minDist = dist;
          if (minDist < this.params.selfRadius) break;
        }
      }

      if (minDist >= this.params.selfRadius) {
        detectors.push({
          id: `det-${detectors.length + 1}`,
          vector: candidate,
          rawVector: this.scaler.inverseTransform(candidate),
          minSelfDistance: minDist,
          hits: 0,
        });
      }
    }

    this.detectors = detectors;
  }

  private trainMemoryForThreat(
    threatType: TrafficCategory,
    antigens: number[][],
    origin: 'initial' | 'consolidated'
  ): MemoryCell[] {
    const dims = antigens[0].length;
    const popSize = 24;

    // Ініціалізація популяції антитіл із легким зміщенням навколо перших антигенів + випадковий пошук
    let population: number[][] = [];
    for (let i = 0; i < popSize; i++) {
      const seedAg = antigens[i % antigens.length];
      population.push(seedAg.map((val) => val + this.rng.normal(0, 0.45)));
    }

    const meanAffinity = (ab: number[]): number => {
      let sum = 0;
      for (const ag of antigens) {
        sum += computeAffinity(ab, ag);
      }
      return sum / antigens.length;
    };

    for (let gen = 0; gen < this.params.nGenerations; gen++) {
      const scored = population.map((ab) => ({
        ab,
        aff: meanAffinity(ab),
      }));
      scored.sort((a, b) => b.aff - a.aff);

      const eliteCount = Math.max(4, Math.floor(popSize / 3));
      const nextPop: number[][] = [];

      for (let i = 0; i < eliteCount; i++) {
        const parent = scored[i];
        nextPop.push([...parent.ab]);

        const clonesCount = Math.max(1, Math.round(this.params.nClones * parent.aff));
        const mutStrength = this.params.mutationRate * (1 - parent.aff + 0.05);

        for (let c = 0; c < clonesCount; c++) {
          const clone = parent.ab.map((v) => v + this.rng.normal(0, mutStrength));
          nextPop.push(clone);
        }
      }

      // Підтримання різноманіття популяції
      while (nextPop.length < popSize) {
        const ag = antigens[this.rng.int(0, antigens.length - 1)];
        nextPop.push(ag.map((v) => v + this.rng.normal(0, 0.8)));
      }

      // Відбір найкращих
      const rescored = nextPop.map((ab) => ({ ab, aff: meanAffinity(ab) }));
      rescored.sort((a, b) => b.aff - a.aff);
      population = rescored.slice(0, popSize).map((item) => item.ab);
    }

    // Виділяємо найкращі спеціалізовані клітини пам'яті (до 4 на клас до взаємного пригнічення)
    const finalScored = population.map((ab) => ({ ab, aff: meanAffinity(ab) }));
    finalScored.sort((a, b) => b.aff - a.aff);

    const addedCells: MemoryCell[] = [];
    for (const candidate of finalScored) {
      if (addedCells.length >= 4) break;

      // Локальне пригнічення дублікатів перед додаванням
      const redundant = addedCells.some(
        (existing) => computeAffinity(existing.vector, candidate.ab) >= this.params.suppressionThreshold
      );
      if (!redundant || addedCells.length === 0) {
        const cell: MemoryCell = {
          id: `mem-${++this.cellSequence}`,
          vector: candidate.ab,
          rawVector: this.scaler.inverseTransform(candidate.ab),
          threatType,
          affinityToCluster: candidate.aff,
          generationCreated: this.params.nGenerations,
          hits: 0,
          origin,
        };
        this.memoryCells.push(cell);
        addedCells.push(cell);
      }
    }

    this.knownThreatTypes.add(threatType);
    return addedCells;
  }

  /**
   * aiNet: взаємне пригнічення надлишкових клітин імунної пам'яті для збереження компактності та різноманіття.
   */
  applyMutualSuppression(): number {
    const kept: MemoryCell[] = [];
    // Сортуємо за афінністю до свого кластера, щоб зберігати найякісніші клітини
    const sorted = [...this.memoryCells].sort((a, b) => b.affinityToCluster - a.affinityToCluster);

    for (const cell of sorted) {
      const suppressed = kept.some(
        (other) =>
          other.threatType === cell.threatType &&
          computeAffinity(other.vector, cell.vector) > this.params.suppressionThreshold
      );
      if (!suppressed) {
        kept.push(cell);
      }
    }

    const removed = this.memoryCells.length - kept.length;
    this.memoryCells = kept;
    return removed;
  }

  /**
   * Адаптивне навчання (консолідація нового типу загрози в імунну пам'ять).
   */
  learnNewThreat(rawVectors: number[][], threatType: TrafficCategory): MemoryCell[] {
    if (rawVectors.length === 0) return [];
    const scaled = rawVectors.map((v) => this.scaler.transform(v));
    const added = this.trainMemoryForThreat(threatType, scaled, 'consolidated');
    this.applyMutualSuppression();
    return added;
  }

  /**
   * Класифікація вхідного мережевого вектора:
   * 1) Перевірка імунної пам'яті (вторинна відповідь — швидке та точне розпізнавання).
   * 2) Якщо в пам'яті не знайдено — перевірка детекторами негативного відбору та межею самотолерантності (первинна відповідь на нову загрозу).
   * 3) Інакше — нормальний трафік (толерантність "Свій").
   */
  classify(rawVector: number[], updateHitCounters = true): ClassificationResult {
    const t0 = performance.now();
    const scaled = this.scaler.transform(rawVector);

    // 1. Пошук у пулі імунної пам'яті (Вторинна відповідь)
    let maxAffinity = 0;
    let bestCell: MemoryCell | null = null;

    for (const cell of this.memoryCells) {
      const aff = computeAffinity(cell.vector, scaled);
      if (aff > maxAffinity) {
        maxAffinity = aff;
        bestCell = cell;
      }
    }

    // Розрахунок відстані до профілю "Свій" та до детекторів негативного відбору
    let minSelfDist = Infinity;
    for (const selfVec of this.selfVectors) {
      const d = euclideanDistance(scaled, selfVec);
      if (d < minSelfDist) minSelfDist = d;
    }

    let minDetDist = Infinity;
    let bestDetector: NegativeDetector | null = null;
    for (const det of this.detectors) {
      const d = euclideanDistance(scaled, det.vector);
      if (d < minDetDist) {
        minDetDist = d;
        bestDetector = det;
      }
    }

    if (bestCell && maxAffinity >= this.params.memoryAffinityThreshold) {
      if (updateHitCounters) {
        bestCell.hits += 1;
      }
      const elapsed = Math.max(0.01, performance.now() - t0);
      return {
        predictedAnomaly: true,
        predictedCategory: bestCell.threatType,
        mechanism: 'secondary_memory',
        maxMemoryAffinity: maxAffinity,
        matchedMemoryCellId: bestCell.id,
        matchedMemoryThreat: bestCell.threatType,
        minSelfDistance: minSelfDist,
        minDetectorDistance: minDetDist,
        matchedDetectorId: null,
        responseTimeMs: elapsed,
        isNewThreatDiscovery: false,
        standardizedVector: scaled,
      };
    }

    // 2. Первинна імунна відповідь (Негативний відбір / Вихід за межі самотолерантності)
    const outsideSelf = minSelfDist > this.params.selfRadius;
    const triggeredByDetector = minDetDist <= this.params.detectionThreshold;

    if (triggeredByDetector && outsideSelf) {
      if (updateHitCounters && bestDetector) {
        bestDetector.hits += 1;
      }
      const elapsed = Math.max(0.01, performance.now() - t0);
      return {
        predictedAnomaly: true,
        predictedCategory: 'unknown_threat',
        mechanism: 'primary_negative_selection',
        maxMemoryAffinity: maxAffinity,
        matchedMemoryCellId: null,
        matchedMemoryThreat: null,
        minSelfDistance: minSelfDist,
        minDetectorDistance: minDetDist,
        matchedDetectorId: bestDetector?.id ?? null,
        responseTimeMs: elapsed,
        isNewThreatDiscovery: true,
        standardizedVector: scaled,
      };
    }

    // Додаткова перевірка значного виходу за межі зони "Свій" (далекий Zero-Day)
    if (minSelfDist > this.params.selfRadius * 1.45) {
      const elapsed = Math.max(0.01, performance.now() - t0);
      return {
        predictedAnomaly: true,
        predictedCategory: 'unknown_threat',
        mechanism: 'primary_negative_selection',
        maxMemoryAffinity: maxAffinity,
        matchedMemoryCellId: null,
        matchedMemoryThreat: null,
        minSelfDistance: minSelfDist,
        minDetectorDistance: minDetDist,
        matchedDetectorId: bestDetector?.id ?? null,
        responseTimeMs: elapsed,
        isNewThreatDiscovery: true,
        standardizedVector: scaled,
      };
    }

    // 3. Нормальний трафік
    const elapsed = Math.max(0.01, performance.now() - t0);
    return {
      predictedAnomaly: false,
      predictedCategory: 'normal',
      mechanism: 'self_tolerance',
      maxMemoryAffinity: maxAffinity,
      matchedMemoryCellId: null,
      matchedMemoryThreat: null,
      minSelfDistance: minSelfDist,
      minDetectorDistance: minDetDist,
      matchedDetectorId: null,
      responseTimeMs: elapsed,
      isNewThreatDiscovery: false,
      standardizedVector: scaled,
    };
  }
}

export function evaluateOnDataset(
  system: ImmuneMemorySystem,
  testSamples: NetworkSample[],
  newCategories: TrafficCategory[],
  stageName: string
): StageEvaluation {
  const newSet = new Set(newCategories);
  let tp = 0;
  let fp = 0;
  let tn = 0;
  let fn = 0;
  let secondaryCount = 0;
  let totalLatency = 0;

  const perCatMap = new Map<
    TrafficCategory,
    {
      total: number;
      detected: number;
      secondaryHits: number;
      primaryHits: number;
      missed: number;
      affSum: number;
      latencySum: number;
    }
  >();

  for (const cat of ['normal', ...THREAT_CATEGORIES] as TrafficCategory[]) {
    perCatMap.set(cat, {
      total: 0,
      detected: 0,
      secondaryHits: 0,
      primaryHits: 0,
      missed: 0,
      affSum: 0,
      latencySum: 0,
    });
  }

  for (const sample of testSamples) {
    const res = system.classify(sample.vector, false);
    totalLatency += res.responseTimeMs;

    if (res.predictedAnomaly && sample.isAnomaly) tp++;
    else if (res.predictedAnomaly && !sample.isAnomaly) fp++;
    else if (!res.predictedAnomaly && !sample.isAnomaly) tn++;
    else fn++;

    if (res.predictedAnomaly && res.mechanism === 'secondary_memory') {
      secondaryCount++;
    }

    const bucket = perCatMap.get(sample.trueCategory)!;
    bucket.total += 1;
    bucket.affSum += res.maxMemoryAffinity;
    bucket.latencySum += res.responseTimeMs;

    if (sample.isAnomaly) {
      if (res.predictedAnomaly) {
        bucket.detected += 1;
        if (res.mechanism === 'secondary_memory') bucket.secondaryHits += 1;
        else bucket.primaryHits += 1;
      } else {
        bucket.missed += 1;
      }
    } else {
      if (!res.predictedAnomaly) {
        bucket.detected += 1;
      } else {
        bucket.missed += 1;
      }
    }
  }

  const total = testSamples.length || 1;
  const accuracy = (tp + tn) / total;
  const precision = tp + fp > 0 ? tp / (tp + fp) : 0;
  const recall = tp + fn > 0 ? tp / (tp + fn) : 0;
  const f1Score = precision + recall > 0 ? (2 * precision * recall) / (precision + recall) : 0;
  const falsePositiveRate = fp + tn > 0 ? fp / (fp + tn) : 0;

  let knownTotal = 0;
  let knownDetected = 0;
  let newTotal = 0;
  let newDetected = 0;

  const perCategory: CategoryMetrics[] = [];
  for (const cat of THREAT_CATEGORIES) {
    const b = perCatMap.get(cat)!;
    if (b.total === 0) continue;
    const isNew = newSet.has(cat);
    if (isNew) {
      newTotal += b.total;
      newDetected += b.detected;
    } else {
      knownTotal += b.total;
      knownDetected += b.detected;
    }
    perCategory.push({
      category: cat,
      isNewThreat: isNew,
      total: b.total,
      detected: b.detected,
      secondaryHits: b.secondaryHits,
      primaryHits: b.primaryHits,
      missed: b.missed,
      detectionRate: b.total > 0 ? b.detected / b.total : 0,
      meanAffinity: b.total > 0 ? b.affSum / b.total : 0,
      meanLatencyMs: b.total > 0 ? b.latencySum / b.total : 0,
    });
  }

  return {
    stageName,
    accuracy,
    precision,
    recall,
    f1Score,
    knownThreatRecall: knownTotal > 0 ? knownDetected / knownTotal : 0,
    newThreatDetectionRate: newTotal > 0 ? newDetected / newTotal : 0,
    falsePositiveRate,
    secondaryResponseShare: tp > 0 ? secondaryCount / tp : 0,
    meanResponseTimeMs: totalLatency / total,
    memoryCellCount: system.memoryCells.length,
    confusionMatrix: { tp, fp, tn, fn },
    perCategory,
  };
}

/**
 * Контрольований експеримент для перевірки здатності системи виявляти нові типи загроз
 * та формувати вторинну імунну пам'ять після первинного виявлення.
 */
export function runNewThreatVerificationExperiment(config: {
  params: ImmuneSystemParams;
  knownCategories: TrafficCategory[];
  newCategories: TrafficCategory[];
  normalTestCount: number;
  threatsPerCategoryTest: number;
  seed: number;
}): ExperimentComparison {
  const trainThreats: Partial<Record<TrafficCategory, number>> = {};
  for (const cat of config.knownCategories) {
    trainThreats[cat] = 35;
  }

  const trainData = generateDataset({
    normalCount: 280,
    threatsPerCategory: trainThreats,
    seed: config.seed,
    idPrefix: 'exp-train',
  });

  const testThreats: Partial<Record<TrafficCategory, number>> = {};
  for (const cat of [...config.knownCategories, ...config.newCategories]) {
    testThreats[cat] = config.threatsPerCategoryTest;
  }

  const testData = generateDataset({
    normalCount: config.normalTestCount,
    threatsPerCategory: testThreats,
    seed: config.seed + 777,
    idPrefix: 'exp-test',
  });

  // Етап 1: Система навчена лише на нормальному трафіку та відомих загрозах.
  // Нові загрози (newCategories) ніколи не подавалися системі.
  const system = new ImmuneMemorySystem({ ...config.params, seed: config.seed });
  system.fit(trainData, config.knownCategories);

  const beforeAdaptation = evaluateOnDataset(
    system,
    testData,
    config.newCategories,
    'Етап 1: До адаптації пам’яті (нові загрози невідомі)'
  );

  // Етап 2: Консолідація нових виявлених загроз у імунну пам'ять (формування вторинної відповіді)
  const cellsBefore = system.memoryCells.length;
  const tAdapt0 = performance.now();

  // Симулюємо первинне виявлення невеликої вибірки (6 зразків кожного нового типу) та їх запам'ятовування
  const adaptationStream = generateDataset({
    normalCount: 0,
    threatsPerCategory: Object.fromEntries(config.newCategories.map((c) => [c, 8])),
    seed: config.seed + 333,
    idPrefix: 'exp-adapt',
  });

  for (const newCat of config.newCategories) {
    const detectedNewVectors = adaptationStream
      .filter((s) => s.trueCategory === newCat)
      .filter((s) => system.classify(s.vector, false).predictedAnomaly)
      .map((s) => s.vector);

    if (detectedNewVectors.length > 0) {
      system.learnNewThreat(detectedNewVectors, newCat);
    }
  }

  const adaptationDurationMs = Math.max(0.1, performance.now() - tAdapt0);
  const consolidatedCellsAdded = Math.max(0, system.memoryCells.length - cellsBefore);

  const afterAdaptation = evaluateOnDataset(
    system,
    testData,
    config.newCategories,
    'Етап 2: Після консолідації нових загроз в імунну пам’ять'
  );

  return {
    knownCategories: config.knownCategories,
    newCategories: config.newCategories,
    beforeAdaptation,
    afterAdaptation,
    adaptationDurationMs,
    consolidatedCellsAdded,
  };
}
