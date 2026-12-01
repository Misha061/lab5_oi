export type TrafficCategory =
  | 'normal'
  | 'ddos'
  | 'port_scan'
  | 'brute_force'
  | 'zero_day_exfil'
  | 'slowloris'
  | 'botnet_c2';

export interface FeatureDefinition {
  key: keyof NetworkFeatures;
  label: string;
  shortLabel: string;
  unit: string;
  min: number;
  max: number;
  step: number;
}

export interface NetworkFeatures {
  packetRate: number;      // пакетів/с
  byteVolume: number;      // КБ/с
  failedAuth: number;      // кількість невдалих спроб
  uniquePorts: number;     // унікальні порти
  synRatio: number;        // частка SYN-пакетів (0..1)
  sessionDuration: number; // середня тривалість сесії (с)
}

export interface TrafficProfileMeta {
  id: TrafficCategory;
  name: string;
  description: string;
  isAnomaly: boolean;
  defaultIsNewThreat: boolean;
  means: [number, number, number, number, number, number];
  stds: [number, number, number, number, number, number];
}

export interface NetworkSample {
  id: string;
  timestamp: number;
  sourceIp: string;
  destinationPort: number;
  protocol: 'TCP' | 'UDP' | 'HTTPS' | 'SSH';
  features: NetworkFeatures;
  vector: number[];
  trueCategory: TrafficCategory;
  isAnomaly: boolean;
}

export const FEATURE_DEFINITIONS: FeatureDefinition[] = [
  {
    key: 'packetRate',
    label: 'Частота пакетів',
    shortLabel: 'Пакети/с',
    unit: 'пак/с',
    min: 1,
    max: 1500,
    step: 5,
  },
  {
    key: 'byteVolume',
    label: 'Обсяг трафіку',
    shortLabel: 'Обсяг',
    unit: 'КБ/с',
    min: 5,
    max: 3000,
    step: 10,
  },
  {
    key: 'failedAuth',
    label: 'Помилки авторизації',
    shortLabel: 'Відмови',
    unit: 'спроб',
    min: 0,
    max: 100,
    step: 1,
  },
  {
    key: 'uniquePorts',
    label: 'Унікальні порти',
    shortLabel: 'Порти',
    unit: 'шт',
    min: 1,
    max: 400,
    step: 1,
  },
  {
    key: 'synRatio',
    label: 'Частка SYN-флагів',
    shortLabel: 'SYN',
    unit: '0..1',
    min: 0,
    max: 1,
    step: 0.02,
  },
  {
    key: 'sessionDuration',
    label: 'Тривалість сесії',
    shortLabel: 'Сесія',
    unit: 'с',
    min: 0.1,
    max: 400,
    step: 0.5,
  },
];

export const TRAFFIC_PROFILES: Record<TrafficCategory, TrafficProfileMeta> = {
  normal: {
    id: 'normal',
    name: 'Нормальний трафік',
    description: 'Штатна мережева активність користувачів і сервісів (профіль «Свій»)',
    isAnomaly: false,
    defaultIsNewThreat: false,
    means: [85, 220, 1.2, 4, 0.14, 24],
    stds: [24, 65, 1.1, 1.8, 0.05, 8],
  },
  ddos: {
    id: 'ddos',
    name: 'DDoS / SYN-флуд',
    description: 'Лавиноподібний потік SYN-запитів із мінімальною тривалістю сесій',
    isAnomaly: true,
    defaultIsNewThreat: false,
    means: [960, 480, 2.5, 3, 0.88, 0.8],
    stds: [140, 95, 1.5, 1.2, 0.07, 0.4],
  },
  port_scan: {
    id: 'port_scan',
    name: 'Сканування портів',
    description: 'Масовий перебір портів призначення за короткий проміжок часу',
    isAnomaly: true,
    defaultIsNewThreat: false,
    means: [310, 65, 3.0, 215, 0.72, 1.4],
    stds: [55, 20, 1.4, 38, 0.09, 0.6],
  },
  brute_force: {
    id: 'brute_force',
    name: 'Перебір паролів (Brute-Force)',
    description: 'Серія багаторазових невдалих спроб автентифікації на сервісі',
    isAnomaly: true,
    defaultIsNewThreat: false,
    means: [165, 110, 48, 2, 0.34, 6.5],
    stds: [35, 30, 10, 0.8, 0.08, 2.2],
  },
  zero_day_exfil: {
    id: 'zero_day_exfil',
    name: 'Прихована ексфільтрація даних',
    description: 'Новий тип загрози: тривале вивантаження великого обсягу даних на зовнішній вузол',
    isAnomaly: true,
    defaultIsNewThreat: true,
    means: [115, 1850, 1.5, 2, 0.12, 185],
    stds: [22, 260, 1.0, 0.9, 0.04, 32],
  },
  slowloris: {
    id: 'slowloris',
    name: 'Slowloris (повільне виснаження)',
    description: 'Новий тип загрози: утримання відкритих напівзавершених HTTP-з’єднань',
    isAnomaly: true,
    defaultIsNewThreat: true,
    means: [38, 42, 4.0, 2, 0.56, 290],
    stds: [12, 14, 1.8, 0.8, 0.1, 45],
  },
  botnet_c2: {
    id: 'botnet_c2',
    name: 'Botnet C2-маяк',
    description: 'Новий тип загрози: періодичний командний обмін із нетиповим профілем портів і відмов',
    isAnomaly: true,
    defaultIsNewThreat: true,
    means: [240, 740, 21, 58, 0.48, 95],
    stds: [38, 130, 5, 12, 0.08, 18],
  },
};

export const THREAT_CATEGORIES: TrafficCategory[] = [
  'ddos',
  'port_scan',
  'brute_force',
  'zero_day_exfil',
  'slowloris',
  'botnet_c2',
];

export class SeededRandom {
  private state: number;

  constructor(seed: number) {
    this.state = seed >>> 0;
  }

  next(): number {
    let t = (this.state += 0x6d2b79f5);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }

  normal(mean: number, std: number): number {
    const u1 = Math.max(1e-7, this.next());
    const u2 = this.next();
    const z = Math.sqrt(-2.0 * Math.log(u1)) * Math.cos(2.0 * Math.PI * u2);
    return mean + z * std;
  }

  range(min: number, max: number): number {
    return min + this.next() * (max - min);
  }

  int(min: number, max: number): number {
    return Math.floor(this.range(min, max + 1));
  }
}

export function featuresToVector(features: NetworkFeatures): number[] {
  return [
    features.packetRate,
    features.byteVolume,
    features.failedAuth,
    features.uniquePorts,
    features.synRatio,
    features.sessionDuration,
  ];
}

export function vectorToFeatures(vector: number[]): NetworkFeatures {
  return {
    packetRate: vector[0],
    byteVolume: vector[1],
    failedAuth: vector[2],
    uniquePorts: vector[3],
    synRatio: vector[4],
    sessionDuration: vector[5],
  };
}

function clampFeature(index: number, value: number): number {
  const def = FEATURE_DEFINITIONS[index];
  return Math.min(def.max, Math.max(def.min, value));
}

function generateIpForCategory(category: TrafficCategory, rng: SeededRandom): string {
  if (category === 'normal') {
    return `10.14.${rng.int(1, 12)}.${rng.int(10, 240)}`;
  }
  if (category === 'ddos' || category === 'slowloris') {
    return `${rng.int(172, 218)}.${rng.int(16, 240)}.${rng.int(1, 254)}.${rng.int(2, 250)}`;
  }
  if (category === 'zero_day_exfil' || category === 'botnet_c2') {
    return `185.${rng.int(40, 220)}.${rng.int(10, 250)}.${rng.int(5, 250)}`;
  }
  return `192.168.${rng.int(1, 40)}.${rng.int(10, 250)}`;
}

function pickProtocol(category: TrafficCategory, rng: SeededRandom): 'TCP' | 'UDP' | 'HTTPS' | 'SSH' {
  if (category === 'brute_force') return rng.next() > 0.3 ? 'SSH' : 'HTTPS';
  if (category === 'zero_day_exfil') return 'HTTPS';
  if (category === 'ddos') return rng.next() > 0.25 ? 'TCP' : 'UDP';
  if (category === 'slowloris') return 'TCP';
  return rng.next() > 0.45 ? 'HTTPS' : 'TCP';
}

function pickPort(category: TrafficCategory, rng: SeededRandom): number {
  if (category === 'brute_force') return rng.next() > 0.25 ? 22 : 3389;
  if (category === 'slowloris' || category === 'zero_day_exfil') return 443;
  if (category === 'ddos') return rng.next() > 0.5 ? 80 : 443;
  if (category === 'port_scan') return rng.int(20, 9000);
  if (category === 'botnet_c2') return rng.next() > 0.5 ? 8443 : 4444;
  const commonPorts = [80, 443, 53, 8080, 5432];
  return commonPorts[rng.int(0, commonPorts.length - 1)];
}

export function generateSample(
  category: TrafficCategory,
  rng: SeededRandom,
  idPrefix = 'pkt',
  index = 0,
  timestamp = Date.now()
): NetworkSample {
  const profile = TRAFFIC_PROFILES[category];
  const rawVector = profile.means.map((mean, idx) => {
    const val = rng.normal(mean, profile.stds[idx]);
    const clamped = clampFeature(idx, val);
    return idx === 4 ? Number(clamped.toFixed(3)) : Number(clamped.toFixed(1));
  });

  return {
    id: `${idPrefix}-${index}-${Math.floor(rng.next() * 1e6)}`,
    timestamp,
    sourceIp: generateIpForCategory(category, rng),
    destinationPort: pickPort(category, rng),
    protocol: pickProtocol(category, rng),
    features: vectorToFeatures(rawVector),
    vector: rawVector,
    trueCategory: category,
    isAnomaly: profile.isAnomaly,
  };
}

export function generateDataset(params: {
  normalCount: number;
  threatsPerCategory: Partial<Record<TrafficCategory, number>>;
  seed: number;
  idPrefix?: string;
}): NetworkSample[] {
  const rng = new SeededRandom(params.seed);
  const samples: NetworkSample[] = [];
  const baseTime = Date.now() - 1000 * 60;
  let counter = 0;

  for (let i = 0; i < params.normalCount; i++) {
    samples.push(generateSample('normal', rng, params.idPrefix ?? 'ds', counter++, baseTime + counter * 120));
  }

  for (const cat of THREAT_CATEGORIES) {
    const count = params.threatsPerCategory[cat] ?? 0;
    for (let i = 0; i < count; i++) {
      samples.push(generateSample(cat, rng, params.idPrefix ?? 'ds', counter++, baseTime + counter * 120));
    }
  }

  // Shuffle deterministically
  for (let i = samples.length - 1; i > 0; i--) {
    const j = Math.floor(rng.next() * (i + 1));
    [samples[i], samples[j]] = [samples[j], samples[i]];
  }

  return samples;
}
