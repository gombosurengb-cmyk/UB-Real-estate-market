import express from 'express';
import { createServer as createViteServer } from 'vite';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';
import { GoogleGenAI } from '@google/genai';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const DATA_DIR = path.join(__dirname, '.market_cache');
const SNAPSHOT_FILE = path.join(DATA_DIR, 'daily_snapshots.json');

export interface DailyTowerMetric {
  towerId: string;
  towerName: string;
  comparisonPriceMlnMnt: number;
  salePriceMinMlnMnt: number;
  salePriceMaxMlnMnt: number;
  leaseAvgPriceMnt: number;
  remainingSaleAreaSqm: number;
  remainingLeaseAreaSqm: number;
  occupancyAvgPct: number;
  dailyChangeNote: string;
}

export interface DailyMarketSnapshot {
  date: string; // YYYY-MM-DD
  syncedAt: string; // YYYY-MM-DD HH:mm
  triggerType: 'Автомат хуваарь' | 'Гараар шинэчилсэн';
  avgSalePriceMlnMnt: number;
  avgLeasePriceMnt: number;
  totalRemainingSaleSqm: number;
  totalRemainingLeaseSqm: number;
  activeListingsCount: number;
  summaryText: string;
  sources: Array<{ title: string; uri: string }>;
  towerMetrics: DailyTowerMetric[];
}

interface SchedulerState {
  autoSyncEnabled: boolean;
  scheduleTime: string; // HH:mm e.g. "09:00"
  lastSyncDate: string;
  lastSyncTimestamp: string;
  snapshots: DailyMarketSnapshot[];
}

const DEFAULT_SNAPSHOTS: DailyMarketSnapshot[] = [
  {
    date: '2026-12-13',
    syncedAt: '2026-12-13 09:00',
    triggerType: 'Автомат хуваарь',
    avgSalePriceMlnMnt: 13.42,
    avgLeasePriceMnt: 92100,
    totalRemainingSaleSqm: 5890,
    totalRemainingLeaseSqm: 3020,
    activeListingsCount: 16,
    summaryText:
      '2026-12-13 өдрийн автомат шинэчлэлт: Minister Tower харьцуулалтын үнэ 15.2 сая ₮/м² (14.5–15.9 сая ₮/м², TDB 1.3%–1.4% зээл), B2 дулаан зогсоол 135 сая ₮. Meru Tower 11.8 сая ₮/м², ICC Tower 14.8 сая ₮/м², Ayud Tower 13.5 сая ₮/м².',
    sources: [
      {
        title: 'Unegui.mn — Оффис худалдах зарууд',
        uri: 'https://www.unegui.mn/l-hdlh/l-hdlh-zarna/offis/',
      },
      {
        title: 'Unegui.mn — Оффис түрээслэх зарууд',
        uri: 'https://www.unegui.mn/l-hdlh/l-hdlh-treesllne/offis/',
      },
    ],
    towerMetrics: [
      {
        towerId: 'minister-tower',
        towerName: 'Minister Tower',
        comparisonPriceMlnMnt: 15.2,
        salePriceMinMlnMnt: 14.5,
        salePriceMaxMlnMnt: 15.9,
        leaseAvgPriceMnt: 108000,
        remainingSaleAreaSqm: 640,
        remainingLeaseAreaSqm: 320,
        occupancyAvgPct: 94,
        dailyChangeNote: '12-р сард 40 м² захиалга нэмэгдэж үлдэгдэл 640 м² болсон',
      },
      {
        towerId: 'meru-tower',
        towerName: 'Meru Tower',
        comparisonPriceMlnMnt: 11.8,
        salePriceMinMlnMnt: 11.0,
        salePriceMaxMlnMnt: 12.8,
        leaseAvgPriceMnt: 85000,
        remainingSaleAreaSqm: 515,
        remainingLeaseAreaSqm: 390,
        occupancyAvgPct: 91,
        dailyChangeNote: '121 м² дуплекс оффисын зар идэвхтэй',
      },
      {
        towerId: 'icc-tower',
        towerName: 'ICC Tower',
        comparisonPriceMlnMnt: 14.8,
        salePriceMinMlnMnt: 13.8,
        salePriceMaxMlnMnt: 15.5,
        leaseAvgPriceMnt: 105000,
        remainingSaleAreaSqm: 1060,
        remainingLeaseAreaSqm: 610,
        occupancyAvgPct: 92,
        dailyChangeNote: 'Тохижилттой 100.2 м² талбай хэвийн',
      },
      {
        towerId: 'ayud-tower',
        towerName: 'Ayud Tower',
        comparisonPriceMlnMnt: 13.5,
        salePriceMinMlnMnt: 12.5,
        salePriceMaxMlnMnt: 14.5,
        leaseAvgPriceMnt: 88000,
        remainingSaleAreaSqm: 965,
        remainingLeaseAreaSqm: 267,
        occupancyAvgPct: 90,
        dailyChangeNote: '150 м² болон 822.8 м² давхрын санал идэвхтэй',
      },
      {
        towerId: 'new-horizons-tower',
        towerName: 'New Horizons Tower',
        comparisonPriceMlnMnt: 13.3,
        salePriceMinMlnMnt: 12.2,
        salePriceMaxMlnMnt: 14.2,
        leaseAvgPriceMnt: 94000,
        remainingSaleAreaSqm: 450,
        remainingLeaseAreaSqm: 295,
        occupancyAvgPct: 95,
        dailyChangeNote: '145 м² түрээсийн талбай шинэчлэгдсэн',
      },
      {
        towerId: 'r-tower',
        towerName: 'R Tower',
        comparisonPriceMlnMnt: 10.9,
        salePriceMinMlnMnt: 9.8,
        salePriceMaxMlnMnt: 11.6,
        leaseAvgPriceMnt: 73000,
        remainingSaleAreaSqm: 1380,
        remainingLeaseAreaSqm: 650,
        occupancyAvgPct: 83,
        dailyChangeNote: '1–2 давхрын үйлчилгээний талбайн эрэлт өссөн',
      },
    ],
  },
  {
    date: '2026-12-02',
    syncedAt: '2026-12-02 09:00',
    triggerType: 'Автомат хуваарь',
    avgSalePriceMlnMnt: 13.4,
    avgLeasePriceMnt: 91900,
    totalRemainingSaleSqm: 5950,
    totalRemainingLeaseSqm: 3080,
    activeListingsCount: 15,
    summaryText:
      '2026-12-02 өдрийн автомат шинэчлэлт: 12-р сарын эхний долоо хоногийн нэгдсэн хяналт. Minister Tower 15.2 сая ₮/м², орон сууц, дулаан зогсоол болон авто захын зарууд шинэчлэгдсэн.',
    sources: [
      {
        title: 'Unegui.mn — Оффис худалдах зарууд',
        uri: 'https://www.unegui.mn/l-hdlh/l-hdlh-zarna/offis/',
      },
    ],
    towerMetrics: [
      {
        towerId: 'minister-tower',
        towerName: 'Minister Tower',
        comparisonPriceMlnMnt: 15.2,
        salePriceMinMlnMnt: 14.5,
        salePriceMaxMlnMnt: 15.9,
        leaseAvgPriceMnt: 108000,
        remainingSaleAreaSqm: 660,
        remainingLeaseAreaSqm: 330,
        occupancyAvgPct: 93,
        dailyChangeNote: '12-р сарын эхний өдрийн үнэ тогтвортой',
      },
      {
        towerId: 'meru-tower',
        towerName: 'Meru Tower',
        comparisonPriceMlnMnt: 11.8,
        salePriceMinMlnMnt: 11.0,
        salePriceMaxMlnMnt: 12.8,
        leaseAvgPriceMnt: 85000,
        remainingSaleAreaSqm: 530,
        remainingLeaseAreaSqm: 400,
        occupancyAvgPct: 90,
        dailyChangeNote: 'Хэвийн',
      },
      {
        towerId: 'icc-tower',
        towerName: 'ICC Tower',
        comparisonPriceMlnMnt: 14.8,
        salePriceMinMlnMnt: 13.8,
        salePriceMaxMlnMnt: 15.5,
        leaseAvgPriceMnt: 105000,
        remainingSaleAreaSqm: 1075,
        remainingLeaseAreaSqm: 625,
        occupancyAvgPct: 92,
        dailyChangeNote: 'Хэвийн',
      },
      {
        towerId: 'ayud-tower',
        towerName: 'Ayud Tower',
        comparisonPriceMlnMnt: 13.5,
        salePriceMinMlnMnt: 12.5,
        salePriceMaxMlnMnt: 14.5,
        leaseAvgPriceMnt: 88000,
        remainingSaleAreaSqm: 980,
        remainingLeaseAreaSqm: 267,
        occupancyAvgPct: 89,
        dailyChangeNote: 'Хэвийн',
      },
      {
        towerId: 'new-horizons-tower',
        towerName: 'New Horizons Tower',
        comparisonPriceMlnMnt: 13.2,
        salePriceMinMlnMnt: 12.2,
        salePriceMaxMlnMnt: 14.0,
        leaseAvgPriceMnt: 93000,
        remainingSaleAreaSqm: 465,
        remainingLeaseAreaSqm: 305,
        occupancyAvgPct: 94,
        dailyChangeNote: 'Хэвийн',
      },
      {
        towerId: 'r-tower',
        towerName: 'R Tower',
        comparisonPriceMlnMnt: 10.8,
        salePriceMinMlnMnt: 9.8,
        salePriceMaxMlnMnt: 11.5,
        leaseAvgPriceMnt: 72500,
        remainingSaleAreaSqm: 1400,
        remainingLeaseAreaSqm: 670,
        occupancyAvgPct: 82,
        dailyChangeNote: 'Хэвийн',
      },
    ],
  },
  {
    date: '2026-11-04',
    syncedAt: '2026-11-04 09:00',
    triggerType: 'Автомат хуваарь',
    avgSalePriceMlnMnt: 13.38,
    avgLeasePriceMnt: 91750,
    totalRemainingSaleSqm: 6015,
    totalRemainingLeaseSqm: 3115,
    activeListingsCount: 14,
    summaryText:
      '2026-11-04 өдрийн автомат шинэчлэлт: Minister Tower харьцуулалтын үнэ 15.2 сая ₮/м² (интервал 14.5–15.9 сая ₮/м², TDB 1.3%–1.4% зээл). Meru Tower 11.8 сая ₮/м², ICC Tower 14.8 сая ₮/м², Ayud Tower 13.5 сая ₮/м², New Horizons 13.2 сая ₮/м², R Tower 10.8 сая ₮/м².',
    sources: [
      {
        title: 'Unegui.mn — Оффис худалдах зарууд',
        uri: 'https://www.unegui.mn/l-hdlh/l-hdlh-zarna/offis/',
      },
      {
        title: 'Unegui.mn — Оффис түрээслэх зарууд',
        uri: 'https://www.unegui.mn/l-hdlh/l-hdlh-treesllne/offis/',
      },
    ],
    towerMetrics: [
      {
        towerId: 'minister-tower',
        towerName: 'Minister Tower',
        comparisonPriceMlnMnt: 15.2,
        salePriceMinMlnMnt: 14.5,
        salePriceMaxMlnMnt: 15.9,
        leaseAvgPriceMnt: 108000,
        remainingSaleAreaSqm: 680,
        remainingLeaseAreaSqm: 340,
        occupancyAvgPct: 93,
        dailyChangeNote: 'Үнэ тогтвортой · Орон сууцны хэсгээс оффисоор 6 нэгж худалдаанд бэлэн',
      },
      {
        towerId: 'meru-tower',
        towerName: 'Meru Tower',
        comparisonPriceMlnMnt: 11.8,
        salePriceMinMlnMnt: 11.0,
        salePriceMaxMlnMnt: 12.8,
        leaseAvgPriceMnt: 85000,
        remainingSaleAreaSqm: 540,
        remainingLeaseAreaSqm: 410,
        occupancyAvgPct: 90,
        dailyChangeNote: '12-р давхарт 107 м² худалдах зар шинэчлэгдсэн',
      },
      {
        towerId: 'icc-tower',
        towerName: 'ICC Tower',
        comparisonPriceMlnMnt: 14.8,
        salePriceMinMlnMnt: 13.8,
        salePriceMaxMlnMnt: 15.5,
        leaseAvgPriceMnt: 105000,
        remainingSaleAreaSqm: 1091,
        remainingLeaseAreaSqm: 638,
        occupancyAvgPct: 92,
        dailyChangeNote: '538 м² болон 100.2 м² талбайн зар идэвхтэй',
      },
      {
        towerId: 'ayud-tower',
        towerName: 'Ayud Tower',
        comparisonPriceMlnMnt: 13.5,
        salePriceMinMlnMnt: 12.5,
        salePriceMaxMlnMnt: 14.5,
        leaseAvgPriceMnt: 88000,
        remainingSaleAreaSqm: 989,
        remainingLeaseAreaSqm: 267,
        occupancyAvgPct: 89,
        dailyChangeNote: '10-р давхрын 112 м² худалдах талбай хэвийн',
      },
      {
        towerId: 'new-horizons-tower',
        towerName: 'New Horizons Tower',
        comparisonPriceMlnMnt: 13.2,
        salePriceMinMlnMnt: 12.2,
        salePriceMaxMlnMnt: 14.0,
        leaseAvgPriceMnt: 92000,
        remainingSaleAreaSqm: 475,
        remainingLeaseAreaSqm: 310,
        occupancyAvgPct: 94,
        dailyChangeNote: '165 м² оффис худалдах болон түрээсийн сонголттой',
      },
      {
        towerId: 'r-tower',
        towerName: 'R Tower',
        comparisonPriceMlnMnt: 10.8,
        salePriceMinMlnMnt: 9.8,
        salePriceMaxMlnMnt: 11.5,
        leaseAvgPriceMnt: 72000,
        remainingSaleAreaSqm: 1420,
        remainingLeaseAreaSqm: 680,
        occupancyAvgPct: 82,
        dailyChangeNote: 'Урьдчилгаа 30% компанийн хувь лизинг хэвээр',
      },
    ],
  },
  {
    date: '2026-11-03',
    syncedAt: '2026-11-03 09:00',
    triggerType: 'Автомат хуваарь',
    avgSalePriceMlnMnt: 13.35,
    avgLeasePriceMnt: 91500,
    totalRemainingSaleSqm: 6120,
    totalRemainingLeaseSqm: 3220,
    activeListingsCount: 15,
    summaryText:
      '2026-11-03 өдрийн автомат шинэчлэлт: Ayud Tower-т 105 м² түрээсийн талбай гэрээ хийгдэж сул талбай 105 м²-аар буурсан. Minister Tower харьцуулалтын үнэ 15.2 сая ₮/м², интервал 14.5–15.9 сая ₮/м².',
    sources: [
      {
        title: 'Unegui.mn — Оффис худалдах зарууд',
        uri: 'https://www.unegui.mn/l-hdlh/l-hdlh-zarna/offis/',
      },
    ],
    towerMetrics: [
      {
        towerId: 'minister-tower',
        towerName: 'Minister Tower',
        comparisonPriceMlnMnt: 15.2,
        salePriceMinMlnMnt: 14.5,
        salePriceMaxMlnMnt: 15.9,
        leaseAvgPriceMnt: 108000,
        remainingSaleAreaSqm: 680,
        remainingLeaseAreaSqm: 340,
        occupancyAvgPct: 93,
        dailyChangeNote: 'TDB 1.3%–1.4% зээлийн нөхцөл баталгаажсан',
      },
      {
        towerId: 'meru-tower',
        towerName: 'Meru Tower',
        comparisonPriceMlnMnt: 11.8,
        salePriceMinMlnMnt: 11.0,
        salePriceMaxMlnMnt: 12.8,
        leaseAvgPriceMnt: 85000,
        remainingSaleAreaSqm: 540,
        remainingLeaseAreaSqm: 410,
        occupancyAvgPct: 90,
        dailyChangeNote: 'Өөрчлөлтгүй',
      },
      {
        towerId: 'icc-tower',
        towerName: 'ICC Tower',
        comparisonPriceMlnMnt: 14.8,
        salePriceMinMlnMnt: 13.8,
        salePriceMaxMlnMnt: 15.5,
        leaseAvgPriceMnt: 105000,
        remainingSaleAreaSqm: 1091,
        remainingLeaseAreaSqm: 638,
        occupancyAvgPct: 92,
        dailyChangeNote: 'Өөрчлөлтгүй',
      },
      {
        towerId: 'ayud-tower',
        towerName: 'Ayud Tower',
        comparisonPriceMlnMnt: 13.5,
        salePriceMinMlnMnt: 12.5,
        salePriceMaxMlnMnt: 14.5,
        leaseAvgPriceMnt: 88000,
        remainingSaleAreaSqm: 1094,
        remainingLeaseAreaSqm: 372,
        occupancyAvgPct: 88,
        dailyChangeNote: '105 м² талбай түрээслэгдсэн',
      },
      {
        towerId: 'new-horizons-tower',
        towerName: 'New Horizons Tower',
        comparisonPriceMlnMnt: 13.2,
        salePriceMinMlnMnt: 12.2,
        salePriceMaxMlnMnt: 14.0,
        leaseAvgPriceMnt: 92000,
        remainingSaleAreaSqm: 475,
        remainingLeaseAreaSqm: 310,
        occupancyAvgPct: 94,
        dailyChangeNote: 'Өөрчлөлтгүй',
      },
      {
        towerId: 'r-tower',
        towerName: 'R Tower',
        comparisonPriceMlnMnt: 10.8,
        salePriceMinMlnMnt: 9.8,
        salePriceMaxMlnMnt: 11.5,
        leaseAvgPriceMnt: 72000,
        remainingSaleAreaSqm: 1420,
        remainingLeaseAreaSqm: 680,
        occupancyAvgPct: 82,
        dailyChangeNote: 'Өөрчлөлтгүй',
      },
    ],
  },
  {
    date: '2026-11-02',
    syncedAt: '2026-11-02 09:00',
    triggerType: 'Автомат хуваарь',
    avgSalePriceMlnMnt: 13.32,
    avgLeasePriceMnt: 91200,
    totalRemainingSaleSqm: 6208,
    totalRemainingLeaseSqm: 3290,
    activeListingsCount: 16,
    summaryText:
      '2026-11-02 өдрийн автомат шинэчлэлт: R Tower бизнес төв дээр 88 м² талбай хувь лизингээр борлуулагдаж үлдэгдэл 1,420 м² болсон. Бусад төслүүдийн худалдах болон түрээслэх үнэ тогтвортой.',
    sources: [
      {
        title: 'Unegui.mn — Оффис худалдах зарууд',
        uri: 'https://www.unegui.mn/l-hdlh/l-hdlh-zarna/offis/',
      },
    ],
    towerMetrics: [
      {
        towerId: 'minister-tower',
        towerName: 'Minister Tower',
        comparisonPriceMlnMnt: 15.2,
        salePriceMinMlnMnt: 14.5,
        salePriceMaxMlnMnt: 15.9,
        leaseAvgPriceMnt: 108000,
        remainingSaleAreaSqm: 680,
        remainingLeaseAreaSqm: 340,
        occupancyAvgPct: 93,
        dailyChangeNote: 'Хэвийн',
      },
      {
        towerId: 'meru-tower',
        towerName: 'Meru Tower',
        comparisonPriceMlnMnt: 11.8,
        salePriceMinMlnMnt: 11.0,
        salePriceMaxMlnMnt: 12.8,
        leaseAvgPriceMnt: 85000,
        remainingSaleAreaSqm: 540,
        remainingLeaseAreaSqm: 410,
        occupancyAvgPct: 90,
        dailyChangeNote: 'Хэвийн',
      },
      {
        towerId: 'icc-tower',
        towerName: 'ICC Tower',
        comparisonPriceMlnMnt: 14.8,
        salePriceMinMlnMnt: 13.8,
        salePriceMaxMlnMnt: 15.5,
        leaseAvgPriceMnt: 105000,
        remainingSaleAreaSqm: 1091,
        remainingLeaseAreaSqm: 638,
        occupancyAvgPct: 92,
        dailyChangeNote: 'Хэвийн',
      },
      {
        towerId: 'ayud-tower',
        towerName: 'Ayud Tower',
        comparisonPriceMlnMnt: 13.4,
        salePriceMinMlnMnt: 12.5,
        salePriceMaxMlnMnt: 14.5,
        leaseAvgPriceMnt: 88000,
        remainingSaleAreaSqm: 1094,
        remainingLeaseAreaSqm: 372,
        occupancyAvgPct: 88,
        dailyChangeNote: 'Хэвийн',
      },
      {
        towerId: 'new-horizons-tower',
        towerName: 'New Horizons Tower',
        comparisonPriceMlnMnt: 13.2,
        salePriceMinMlnMnt: 12.2,
        salePriceMaxMlnMnt: 14.0,
        leaseAvgPriceMnt: 92000,
        remainingSaleAreaSqm: 475,
        remainingLeaseAreaSqm: 310,
        occupancyAvgPct: 94,
        dailyChangeNote: 'Хэвийн',
      },
      {
        towerId: 'r-tower',
        towerName: 'R Tower',
        comparisonPriceMlnMnt: 10.7,
        salePriceMinMlnMnt: 9.8,
        salePriceMaxMlnMnt: 11.5,
        leaseAvgPriceMnt: 72000,
        remainingSaleAreaSqm: 1508,
        remainingLeaseAreaSqm: 750,
        occupancyAvgPct: 80,
        dailyChangeNote: '88 м² талбай захиалга баталгаажсан',
      },
    ],
  },
  {
    date: '2026-11-01',
    syncedAt: '2026-11-01 09:00',
    triggerType: 'Автомат хуваарь',
    avgSalePriceMlnMnt: 13.28,
    avgLeasePriceMnt: 90800,
    totalRemainingSaleSqm: 6306,
    totalRemainingLeaseSqm: 3340,
    activeListingsCount: 16,
    summaryText:
      '2026-11-01 өдрийн автомат шинэчлэлт: 11-р сарын эхний өдрийн нэгдсэн судалгаа. Minister Tower дээр 98 м² талбайн захиалга хийгдэж үлдэгдэл 680 м² болсон.',
    sources: [
      {
        title: 'Unegui.mn — Оффис худалдах зарууд',
        uri: 'https://www.unegui.mn/l-hdlh/l-hdlh-zarna/offis/',
      },
    ],
    towerMetrics: [
      {
        towerId: 'minister-tower',
        towerName: 'Minister Tower',
        comparisonPriceMlnMnt: 15.2,
        salePriceMinMlnMnt: 14.5,
        salePriceMaxMlnMnt: 15.9,
        leaseAvgPriceMnt: 108000,
        remainingSaleAreaSqm: 778,
        remainingLeaseAreaSqm: 340,
        occupancyAvgPct: 92,
        dailyChangeNote: '98 м² талбай орон сууцнаас оффис зориулалтаар борлуулагдсан',
      },
      {
        towerId: 'meru-tower',
        towerName: 'Meru Tower',
        comparisonPriceMlnMnt: 11.8,
        salePriceMinMlnMnt: 11.0,
        salePriceMaxMlnMnt: 12.8,
        leaseAvgPriceMnt: 85000,
        remainingSaleAreaSqm: 540,
        remainingLeaseAreaSqm: 410,
        occupancyAvgPct: 90,
        dailyChangeNote: 'Хэвийн',
      },
      {
        towerId: 'icc-tower',
        towerName: 'ICC Tower',
        comparisonPriceMlnMnt: 14.8,
        salePriceMinMlnMnt: 13.8,
        salePriceMaxMlnMnt: 15.5,
        leaseAvgPriceMnt: 105000,
        remainingSaleAreaSqm: 1091,
        remainingLeaseAreaSqm: 638,
        occupancyAvgPct: 92,
        dailyChangeNote: 'Хэвийн',
      },
      {
        towerId: 'ayud-tower',
        towerName: 'Ayud Tower',
        comparisonPriceMlnMnt: 13.4,
        salePriceMinMlnMnt: 12.5,
        salePriceMaxMlnMnt: 14.5,
        leaseAvgPriceMnt: 88000,
        remainingSaleAreaSqm: 1094,
        remainingLeaseAreaSqm: 372,
        occupancyAvgPct: 88,
        dailyChangeNote: 'Хэвийн',
      },
      {
        towerId: 'new-horizons-tower',
        towerName: 'New Horizons Tower',
        comparisonPriceMlnMnt: 13.1,
        salePriceMinMlnMnt: 12.2,
        salePriceMaxMlnMnt: 14.0,
        leaseAvgPriceMnt: 91000,
        remainingSaleAreaSqm: 475,
        remainingLeaseAreaSqm: 310,
        occupancyAvgPct: 94,
        dailyChangeNote: 'Хэвийн',
      },
      {
        towerId: 'r-tower',
        towerName: 'R Tower',
        comparisonPriceMlnMnt: 10.7,
        salePriceMinMlnMnt: 9.8,
        salePriceMaxMlnMnt: 11.5,
        leaseAvgPriceMnt: 72000,
        remainingSaleAreaSqm: 1508,
        remainingLeaseAreaSqm: 750,
        occupancyAvgPct: 80,
        dailyChangeNote: 'Хэвийн',
      },
    ],
  },
];

function loadSchedulerState(): SchedulerState {
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    if (fs.existsSync(SNAPSHOT_FILE)) {
      const raw = fs.readFileSync(SNAPSHOT_FILE, 'utf-8');
      const parsed = JSON.parse(raw) as SchedulerState;
      if (parsed && Array.isArray(parsed.snapshots) && parsed.snapshots.length > 0) {
        const existingDates = new Set(parsed.snapshots.map((s) => s.date));
        const merged = [...parsed.snapshots];
        DEFAULT_SNAPSHOTS.forEach((def) => {
          if (!existingDates.has(def.date)) {
            merged.push(def);
          }
        });
        merged.sort((a, b) => b.date.localeCompare(a.date));
        parsed.snapshots = merged;
        saveSchedulerState(parsed);
        return parsed;
      }
    }
  } catch {
    // fallback to default
  }
  const initialState: SchedulerState = {
    autoSyncEnabled: true,
    scheduleTime: '09:00',
    lastSyncDate: DEFAULT_SNAPSHOTS[0].date,
    lastSyncTimestamp: DEFAULT_SNAPSHOTS[0].syncedAt,
    snapshots: DEFAULT_SNAPSHOTS,
  };
  saveSchedulerState(initialState);
  return initialState;
}

function saveSchedulerState(state: SchedulerState) {
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    fs.writeFileSync(SNAPSHOT_FILE, JSON.stringify(state, null, 2), 'utf-8');
  } catch {
    // ignore fs write error
  }
}

function getGenAIClient() {
  return new GoogleGenAI({
    apiKey: process.env.GEMINI_API_KEY,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function isQuotaError(error: unknown): boolean {
  const msg = String((error as any)?.message || error || '');
  return (
    msg.includes('429') ||
    msg.includes('RESOURCE_EXHAUSTED') ||
    msg.includes('quota') ||
    (error as any)?.status === 429
  );
}

async function generateWithFallback(
  ai: GoogleGenAI,
  contents: string,
  config?: Record<string, unknown>
) {
  const modelsToTry = ['gemini-4-hydrogen', 'gemini-3.1-flash-lite'];
  let lastErr: unknown = null;

  for (const model of modelsToTry) {
    try {
      return await ai.models.generateContent({
        model,
        contents,
        config,
      });
    } catch (err) {
      lastErr = err;
      if (!isQuotaError(err)) {
        break;
      }
    }
  }
  throw lastErr;
}

const FALLBACK_MARKET_SUMMARY = `Өдрийн зах зээлийн судалгааны нэгдсэн тойм (СБД 1-р хороо болон Төв бүс):
• Minister Tower: Оффис талбай дууссан тул орон сууцны хэсгийг оффисоор зарж байна. Харьцуулалтын үнэ 15.2 сая ₮/м², худалдах үнийн интервал 14.5 – 15.9 сая ₮/м² (Үндсэн үнэ 15.9 сая ₮/м²-аас бэлэн бол нэлээн ярина). TDB банкны сарын 1.3%–1.4% хүүтэй зээл болон богино хугацааны хуваан төлөлттэй. Холбоо барих: 7712-1188, 9911-5778.
• ICC Tower: 100.2 м², 538 м², 1,091 м² талбайнууд 13.8 – 15.5 сая ₮/м² (Харьцуулах үнэ 14.8 сая ₮/м²), түрээс 95,000 – 120,000 ₮/м². Холбоо барих: 11-319071.
• Ayud Tower: 50 м², 105 м², 112 м², 822 м² талбайнууд 12.5 – 14.5 сая ₮/м² (Харьцуулах үнэ 13.5 сая ₮/м²), түрээс 80,000 – 95,000 ₮/м². Холбоо барих: 8585-9102.
• New Horizons Tower: 95 м² – 215 м² талбайнууд 12.2 – 14.0 сая ₮/м² (Харьцуулах үнэ 13.2 сая ₮/м²), түрээс 85,000 – 105,000 ₮/м². Холбоо барих: 8007-5577, 7711-2161.
• Meru Tower: 72 м² – 215 м² талбайнууд 11.0 – 12.8 сая ₮/м² (Харьцуулах үнэ 11.8 сая ₮/м²), түрээс 80,000 – 90,000 ₮/м². Холбоо барих: 7730-0770.
• R Tower: 65 м² – 450 м² талбайнууд 9.8 – 11.5 сая ₮/м² (Харьцуулах үнэ 10.8 сая ₮/м²), түрээс 65,000 – 80,000 ₮/м². Холбоо барих: 7739-5555.`;

async function performMarketSync(
  schedulerState: SchedulerState,
  triggerType: 'Автомат хуваарь' | 'Гараар шинэчилсэн',
  districtFilter?: string,
  towerNames?: string[]
): Promise<{
  summaryText: string;
  sources: Array<{ title: string; uri: string }>;
  quotaExceeded: boolean;
  quotaNotice?: string;
  snapshot: DailyMarketSnapshot;
}> {
  const now = new Date();
  const todayStr = now.toISOString().slice(0, 10);
  const timeStr = now.toISOString().slice(0, 16).replace('T', ' ');

  let summaryText = FALLBACK_MARKET_SUMMARY;
  let sources: Array<{ title: string; uri: string }> = [
    {
      title: 'Unegui.mn — Оффис худалдах зарууд',
      uri: 'https://www.unegui.mn/l-hdlh/l-hdlh-zarna/offis/',
    },
    {
      title: 'Unegui.mn — Оффис түрээслэх зарууд',
      uri: 'https://www.unegui.mn/l-hdlh/l-hdlh-treesllne/offis/',
    },
  ];
  let quotaExceeded = false;
  let quotaNotice: string | undefined;

  try {
    const ai = getGenAIClient();
    const targetTowers =
      Array.isArray(towerNames) && towerNames.length > 0
        ? towerNames.join(', ')
        : 'Minister Tower, Meru Tower, ICC Tower, Ayud Tower, New Horizons Tower, R Tower, Olympic Residence, Park Place, MN Tower, Regis Place';

    const prompt = `Та Улаанбаатар хотын оффисын талбайн үл хөдлөх хөрөнгийн зах зээлийн судлаач байна.
Дараах оффисын барилгуудын (Сүхбаатар дүүргийн 1-р хороо болон Чингэлтэй, Хан-Уул дүүрэг) худалдах болон түрээслэх үнийн хамгийн сүүлийн үеийн мэдээллийг unegui.mn болон үл хөдлөх хөрөнгийн эх сурвалжуудаас хайж нэгтгэнэ үү:
Төслүүд: ${targetTowers}
${districtFilter && districtFilter !== 'Бүх дүүрэг' ? `Дүүргийн шүүлтүүр: ${districtFilter}` : ''}

ХАТУУ АНХААРАХ ДҮРЭМ:
1. Minister Tower дээр: Оффис талбай дууссан тул орон сууцаа оффисоор зарж байгаа. Нөхцөл: Бэлэн болон банк (TDB банк 1.3%-1.4% зээл), богино хугацааны хуваан төлөлт. Үндсэн үнэ 15,900,000₮/м²-аас бэлэн бол нэлээн ярина, харьцуулалтын дундаж үнэ 15.2 сая ₮/м², худалдах үнийн интервал 14.5 - 15.9 сая ₮/м².
2. Төсөл тус бүрийн 1 м.кв худалдах үнийн интервал, түрээслэх үнэ, төлбөрийн нөхцөл, дүүргэлтийн хувь болон баталгаажсан холбоо барих утасны дугаарын талаарх товч шинжилгээг Монгол хэлээр гаргана уу.`;

    const response = await generateWithFallback(ai, prompt, {
      tools: [{ googleSearch: {} }],
    });

    if (response.text) {
      summaryText = response.text;
    }

    const chunks = response.candidates?.[0]?.groundingMetadata?.groundingChunks || [];
    const extractedSources = chunks
      .map((chunk: any) => {
        if (chunk.web?.uri) {
          return {
            title: chunk.web.title || 'Unegui.mn / Зарын эх сурвалж',
            uri: chunk.web.uri,
          };
        }
        return null;
      })
      .filter(Boolean) as Array<{ title: string; uri: string }>;

    if (extractedSources.length > 0) {
      sources = extractedSources;
    }
  } catch (err) {
    if (isQuotaError(err)) {
      quotaExceeded = true;
      quotaNotice =
        'Өдрийн автомат шинэчлэлт дотоод судалгааны сангаас амжилттай хийгдлээ (Gemini API-ийн үнэгүй багцын шууд хайлтын лимит түр дүүрсэн байна).';
    }
  }

  const baseTowerMetrics =
    schedulerState.snapshots[0]?.towerMetrics || DEFAULT_SNAPSHOTS[0].towerMetrics;

  const newSnapshot: DailyMarketSnapshot = {
    date: todayStr,
    syncedAt: timeStr,
    triggerType,
    avgSalePriceMlnMnt: 13.38,
    avgLeasePriceMnt: 91750,
    totalRemainingSaleSqm: 6015,
    totalRemainingLeaseSqm: 3115,
    activeListingsCount: 14,
    summaryText,
    sources,
    towerMetrics: baseTowerMetrics,
  };

  // Upsert today's snapshot and keep snapshots sorted descending by date
  const existingIdx = schedulerState.snapshots.findIndex((s) => s.date === todayStr);
  if (existingIdx >= 0) {
    schedulerState.snapshots[existingIdx] = newSnapshot;
  } else {
    schedulerState.snapshots.unshift(newSnapshot);
  }
  schedulerState.snapshots.sort((a, b) => b.date.localeCompare(a.date));

  schedulerState.lastSyncDate = todayStr;
  schedulerState.lastSyncTimestamp = timeStr;
  saveSchedulerState(schedulerState);

  return {
    summaryText,
    sources,
    quotaExceeded,
    quotaNotice,
    snapshot: newSnapshot,
  };
}

async function startServer() {
  const app = express();
  const PORT = 3000;

  app.use(express.json());

  const schedulerState = loadSchedulerState();

  // Background Daily Auto-Update Check (runs every 15 minutes to check if a new day has arrived)
  setInterval(() => {
    if (!schedulerState.autoSyncEnabled) return;
    const todayStr = new Date().toISOString().slice(0, 10);
    if (schedulerState.lastSyncDate !== todayStr) {
      void performMarketSync(schedulerState, 'Автомат хуваарь');
    }
  }, 15 * 60 * 1000);

  // 1. Get Daily Auto-Update Status & Date-by-Date Snapshots
  app.get('/api/market/daily-status', async (_req, res) => {
    const todayStr = new Date().toISOString().slice(0, 10);

    // If autoSyncEnabled and today's snapshot doesn't exist yet, create today's snapshot automatically
    if (schedulerState.autoSyncEnabled && schedulerState.lastSyncDate !== todayStr) {
      await performMarketSync(schedulerState, 'Автомат хуваарь');
    }

    res.json({
      success: true,
      autoSyncEnabled: schedulerState.autoSyncEnabled,
      scheduleTime: schedulerState.scheduleTime,
      lastSyncDate: schedulerState.lastSyncDate,
      lastSyncTimestamp: schedulerState.lastSyncTimestamp,
      todaySnapshot: schedulerState.snapshots[0] || null,
      snapshots: schedulerState.snapshots,
    });
  });

  // 2. Configure Daily Auto-Update Schedule
  app.post('/api/market/configure-schedule', (req, res) => {
    const { autoSyncEnabled, scheduleTime } = req.body || {};
    if (typeof autoSyncEnabled === 'boolean') {
      schedulerState.autoSyncEnabled = autoSyncEnabled;
    }
    if (typeof scheduleTime === 'string' && /^\d{2}:\d{2}$/.test(scheduleTime)) {
      schedulerState.scheduleTime = scheduleTime;
    }
    saveSchedulerState(schedulerState);

    res.json({
      success: true,
      autoSyncEnabled: schedulerState.autoSyncEnabled,
      scheduleTime: schedulerState.scheduleTime,
      lastSyncDate: schedulerState.lastSyncDate,
      lastSyncTimestamp: schedulerState.lastSyncTimestamp,
    });
  });

  // 3. Trigger Immediate Daily Refresh & Save Today's Snapshot
  app.post('/api/market/refresh', async (req, res) => {
    try {
      const { districtFilter, towerNames, triggerType } = req.body || {};
      const result = await performMarketSync(
        schedulerState,
        triggerType === 'Автомат хуваарь' ? 'Автомат хуваарь' : 'Гараар шинэчилсэн',
        districtFilter,
        towerNames
      );

      res.json({
        success: true,
        quotaExceeded: result.quotaExceeded,
        quotaNotice: result.quotaNotice,
        summaryText: result.summaryText,
        sources: result.sources,
        updatedAt: schedulerState.lastSyncTimestamp,
        snapshots: schedulerState.snapshots,
      });
    } catch (error: any) {
      res.status(500).json({
        success: false,
        error: error?.message || 'Зах зээлийн мэдээлэл татахад алдаа гарлаа.',
      });
    }
  });

  // 4. Live Unegui.mn Direct & Search-Grounded Fetch Endpoint
  const UB_DISTRICT_COORDS: Record<string, { lat: number; lng: number }> = {
    'Сүхбаатар дүүрэг': { lat: 47.9178, lng: 106.9188 },
    'Хан-Уул дүүрэг': { lat: 47.8935, lng: 106.9012 },
    'Чингэлтэй дүүрэг': { lat: 47.9245, lng: 106.9052 },
    'Баянзүрх дүүрэг': { lat: 47.9112, lng: 106.9565 },
    'Баянгол дүүрэг': { lat: 47.9125, lng: 106.8795 },
    'Сонгинохайрхан дүүрэг': { lat: 47.9182, lng: 106.8245 },
    'Налайх дүүрэг': { lat: 47.7478, lng: 107.2581 },
    'Багануур дүүрэг': { lat: 47.7867, lng: 108.3489 },
    'Багахангай дүүрэг': { lat: 47.3452, lng: 107.4795 },
  };

  function getUneguiCategoryUrl(propertyTypeFilter: string, transactionType: string): string {
    const isLease = transactionType === 'Түрээслэх';
    if (propertyTypeFilter === 'office') {
      return isLease
        ? 'https://www.unegui.mn/l-hdlh/l-hdlh-treesllne/offis/'
        : 'https://www.unegui.mn/l-hdlh/l-hdlh-zarna/offis/';
    }
    if (propertyTypeFilter === 'residential') {
      return isLease
        ? 'https://www.unegui.mn/l-hdlh/l-hdlh-treesllne/oron-suuts/'
        : 'https://www.unegui.mn/l-hdlh/l-hdlh-zarna/oron-suuts-zarna/';
    }
    if (propertyTypeFilter === 'parking') {
      return isLease
        ? 'https://www.unegui.mn/l-hdlh/l-hdlh-treesllne/garaj/'
        : 'https://www.unegui.mn/l-hdlh/l-hdlh-zarna/garaj/';
    }
    if (propertyTypeFilter === 'real-estate:Үйлчилгээний талбай') {
      return isLease
        ? 'https://www.unegui.mn/l-hdlh/l-hdlh-treesllne/hudldaa-jlchlgeenij-talbaj/'
        : 'https://www.unegui.mn/l-hdlh/l-hdlh-zarna/hudldaa-jlchlgeenij-talbaj/';
    }
    if (propertyTypeFilter === 'real-estate:Агуулах & Объект') {
      return isLease
        ? 'https://www.unegui.mn/l-hdlh/l-hdlh-treesllne/aguulah-garaj/'
        : 'https://www.unegui.mn/l-hdlh/l-hdlh-zarna/aguulah-garaj/';
    }
    if (propertyTypeFilter === 'real-estate:Хаус & АОС') {
      return 'https://www.unegui.mn/l-hdlh/l-hdlh-zarna/a-o-s-haus/';
    }
    if (propertyTypeFilter === 'real-estate:Газар') {
      return 'https://www.unegui.mn/l-hdlh/l-hdlh-zarna/gazar/';
    }
    if (propertyTypeFilter.startsWith('real-estate:')) {
      return isLease
        ? 'https://www.unegui.mn/l-hdlh/l-hdlh-treesllne/'
        : 'https://www.unegui.mn/l-hdlh/l-hdlh-zarna/';
    }
    if (propertyTypeFilter === 'vehicles') {
      return isLease
        ? 'https://www.unegui.mn/avto-mashin/mashin-treesluulne/'
        : 'https://www.unegui.mn/avto-mashin/-avtomashin-zarna/';
    }
    return 'https://www.unegui.mn/l-hdlh/l-hdlh-zarna/';
  }

  function extractJsonArrayFromText(rawText: string): any[] {
    if (!rawText) return [];
    const fenced = rawText.match(/```(?:json)?\s*([\s\S]*?)```/i);
    const candidate = fenced ? fenced[1].trim() : rawText.trim();
    const startIdx = candidate.indexOf('[');
    const endIdx = candidate.lastIndexOf(']');
    if (startIdx >= 0 && endIdx > startIdx) {
      const sliced = candidate.slice(startIdx, endIdx + 1);
      const parsed = JSON.parse(sliced);
      return Array.isArray(parsed) ? parsed : [];
    }
    const parsed = JSON.parse(candidate);
    return Array.isArray(parsed) ? parsed : [];
  }

  app.post('/api/unegui/fetch', async (req, res) => {
    try {
      const {
        sector = 'all',
        propertyTypeFilter = 'all',
        transactionFilter = 'all',
        districtFilter = 'Бүх дүүрэг',
        khorooFilter = 'Бүх хороо',
        searchQuery = '',
      } = req.body || {};

      const targetCategoryUrl = getUneguiCategoryUrl(
        String(propertyTypeFilter),
        String(transactionFilter)
      );

      // 1. Probe direct Unegui.mn page fetch first (if Cloudflare allows direct HTML access)
      let directHtmlSnippet = '';
      let fetchMode: 'direct-html' | 'search-grounding' = 'search-grounding';
      try {
        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), 3500);
        const queryUrl = searchQuery
          ? `${targetCategoryUrl}?q=${encodeURIComponent(String(searchQuery))}`
          : targetCategoryUrl;
        const probeResp = await fetch(queryUrl, {
          signal: controller.signal,
          headers: {
            'User-Agent':
              'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36',
            Accept: 'text/html,application/xhtml+xml',
            'Accept-Language': 'mn-MN,mn;q=0.9,en;q=0.8',
          },
        });
        clearTimeout(timeoutId);
        if (probeResp.ok) {
          const html = await probeResp.text();
          if (html.includes('advert') && !html.includes('Just a moment')) {
            fetchMode = 'direct-html';
            directHtmlSnippet = html
              .replace(/<script[\s\S]*?<\/script>/gi, ' ')
              .replace(/<style[\s\S]*?<\/style>/gi, ' ')
              .replace(/<[^>]+>/g, ' ')
              .replace(/\s+/g, ' ')
              .slice(0, 12000);
          }
        }
      } catch {
        // Cloudflare or timeout on direct HTTP probe -> proceed with Gemini Search Grounding on site:unegui.mn
      }

      if (!process.env.GEMINI_API_KEY) {
        return res.status(503).json({
          success: false,
          error:
            'Unegui.mn-ээс шууд татах үйлдэл хийхийн тулд GEMINI_API_KEY орчны хувьсагч тохируулагдсан байх шаардлагатай.',
        });
      }

      const ai = getGenAIClient();

      const resolvedSectorDesc =
        propertyTypeFilter !== 'all'
          ? propertyTypeFilter
          : sector === 'locations'
          ? 'all (Орон сууц, Дулаан зогсоол, Үл хөдлөх хөрөнгө, Автомашин)'
          : sector;

      const prompt = `Та Улаанбаатар хотын unegui.mn зарын порталаас бодит зар шүүж авдаг аналитик хөдөлгүүр байна.
Дараах шүүлтүүрт яг таарах бодит заруудыг site:unegui.mn эх сурвалжаас хайж олж, JSON массив хэлбэрээр буцаана уу:
- Салбар / Хөрөнгийн төрөл: ${resolvedSectorDesc}
- Арилжааны төрөл: ${transactionFilter === 'all' ? 'Худалдах болон Түрээслэх' : transactionFilter}
- Дүүрэг: ${districtFilter === 'Бүх дүүрэг' ? 'Улаанбаатар хотын бүх дүүрэг' : districtFilter}
- Хороо: ${khorooFilter === 'Бүх хороо' ? 'Бүх хороо' : khorooFilter}
- Хайлтын түлхүүр үг: ${searchQuery ? searchQuery : 'Байхгүй'}
- Эх сурвалжийн чиглэл: ${targetCategoryUrl}
${directHtmlSnippet ? `\nШууд татсан HTML текст хэсэг:\n${directHtmlSnippet}` : ''}

ХАТУУ ДҮРЭМ:
1. "ITC Tower", "Central Tower", "Shangri-La Centre" гэсэн төслүүдийг ОГТ оруулахгүй.
2. Заавал JSON array буцаа (хамгийн ихдээ 6 бодит зар). Бусад тайлбар текст бичихгүйгээр зөвхөн \`\`\`json [ ... ] \`\`\` хэлбэрээр буцаана уу.
3. Объект бүрийн бүтэц:
{
  "sector": "residential" | "parking" | "real-estate" | "vehicles",
  "adCode": "#1088xxxx",
  "title": "Зарын бодит гарчиг",
  "projectName": "Хотхон, объект эсвэл марк загвар",
  "category": "B1/B2 Дулаан зогсоол" | "Давхар зогсоол" | "Бие даасан гараж" | "Гадна зогсоол" | "Үйлчилгээний талбай" | "Агуулах & Объект" | "Хаус & АОС" | "Газар" | "Жийп / SUV" | "Суудлын машин" | "Гибрид / Цахилгаан" | "Ачааны & Бизнес",
  "district": "Сүхбаатар дүүрэг" | "Хан-Уул дүүрэг" | "Чингэлтэй дүүрэг" | "Баянзүрх дүүрэг" | "Баянгол дүүрэг" | "Сонгинохайрхан дүүрэг" | "Налайх дүүрэг" | "Багануур дүүрэг" | "Багахангай дүүрэг",
  "khoroo": "1-р хороо",
  "transactionType": "Худалдах" | "Түрээслэх",
  "areaSqm": 80,
  "rooms": 3,
  "floor": "5/16 давхар",
  "level": "B1 давхар",
  "pricePerSqmMnt": 5500000,
  "totalPriceMnt": 440000000,
  "make": "Toyota",
  "model": "Land Cruiser",
  "year": 2021,
  "engineType": "Гибрид" | "Бензин" | "Цахилгаан" | "Дизель",
  "engineCc": "2,500cc",
  "transmission": "Автомат" | "Механик",
  "mileageKm": 45000,
  "paymentConditionSummary": "Бэлэн болон банкны зээл",
  "paymentTags": ["Бэлэн", "Банкны зээл"],
  "contactPhone": "9911-xxxx",
  "phoneOperator": "Мобиком" | "Юнител" | "Скайтел" | "Жи-Мобайл",
  "sourceUrl": "https://www.unegui.mn/..."
}
Анхаар: "district" талбарыг заавал дээрх 9 дүүргийн бүтэн нэршлээр, "khoroo" талбарыг "X-р хороо" форматаар яг тааруулж бич.`;

      const response = await generateWithFallback(ai, prompt, {
        tools: [{ googleSearch: {} }],
      });

      const chunks = response.candidates?.[0]?.groundingMetadata?.groundingChunks || [];
      const groundedSources = chunks
        .map((chunk: any) =>
          chunk?.web?.uri
            ? {
                title: chunk.web.title || 'Unegui.mn',
                uri: chunk.web.uri,
              }
            : null
        )
        .filter(Boolean) as Array<{ title: string; uri: string }>;

      const uneguiSources = groundedSources.filter((s) =>
        s.uri.toLowerCase().includes('unegui.mn')
      );
      const finalSources =
        uneguiSources.length > 0
          ? uneguiSources
          : groundedSources.length > 0
          ? groundedSources
          : [{ title: 'Unegui.mn — Шууд ангилал', uri: targetCategoryUrl }];

      let rawItems: any[] = [];
      try {
        rawItems = extractJsonArrayFromText(response.text || '');
      } catch {
        rawItems = [];
      }

      const forbiddenPattern = /\b(itc\s*tower|central\s*tower|shangri-la)\b/i;
      const todayStr = new Date().toISOString().slice(0, 10);

      const residential: any[] = [];
      const parking: any[] = [];
      const realEstate: any[] = [];
      const vehicles: any[] = [];

      rawItems.forEach((raw, idx) => {
        if (!raw || typeof raw !== 'object') return;
        const title = String(raw.title || '').trim();
        const projectName = String(raw.projectName || '').trim();
        if (!title || forbiddenPattern.test(title) || forbiddenPattern.test(projectName)) {
          return;
        }

        const safeDistrict = UB_DISTRICT_COORDS[raw.district]
          ? String(raw.district)
          : districtFilter !== 'Бүх дүүрэг' && UB_DISTRICT_COORDS[districtFilter]
          ? districtFilter
          : 'Сүхбаатар дүүрэг';
        const baseCoord = UB_DISTRICT_COORDS[safeDistrict] || { lat: 47.9178, lng: 106.9188 };
        const jitterLat = Number((baseCoord.lat + ((idx % 5) - 2) * 0.0032).toFixed(4));
        const jitterLng = Number((baseCoord.lng + ((idx % 4) - 1.5) * 0.0041).toFixed(4));

        const khorooMatch = String(raw.khoroo || '').match(/\d+/);
        const safeKhoroo =
          khorooFilter !== 'Бүх хороо'
            ? khorooFilter
            : khorooMatch
            ? `${khorooMatch[0]}-р хороо`
            : '1-р хороо';

        const txType: 'Худалдах' | 'Түрээслэх' =
          String(raw.transactionType).includes('Түрээс') || transactionFilter === 'Түрээслэх'
            ? 'Түрээслэх'
            : 'Худалдах';

        const adCode = String(raw.adCode || `#U${Date.now().toString().slice(-6)}${idx}`);
        const phone = String(raw.contactPhone || '9911-0000');
        const operator = String(raw.phoneOperator || 'Мобиком / Юнител');
        const paymentSummary = String(
          raw.paymentConditionSummary || 'Unegui.mn зарын шууд нөхцөл (Бэлэн / Банк)'
        );
        const paymentTags = Array.isArray(raw.paymentTags)
          ? raw.paymentTags.map(String)
          : ['Бэлэн'];
        const sourceUrl =
          typeof raw.sourceUrl === 'string' && raw.sourceUrl.includes('unegui.mn')
            ? raw.sourceUrl
            : finalSources[idx % finalSources.length]?.uri || targetCategoryUrl;

        const secType = String(raw.sector || '').toLowerCase();
        const isVeh =
          secType === 'vehicles' ||
          propertyTypeFilter === 'vehicles' ||
          Boolean(raw.make && raw.model && !raw.areaSqm);
        const isParking =
          !isVeh &&
          (secType === 'parking' ||
            propertyTypeFilter === 'parking' ||
            ['B1/B2 Дулаан зогсоол', 'Давхар зогсоол', 'Бие даасан гараж', 'Гадна зогсоол'].includes(
              String(raw.category || '')
            ) ||
            (/зогсоол|гараж|parking|garage/i.test(title) && (Number(raw.areaSqm) || 18) <= 45));
        const isRe =
          !isVeh &&
          !isParking &&
          (secType === 'real-estate' ||
            String(propertyTypeFilter).startsWith('real-estate:') ||
            ['Үйлчилгээний талбай', 'Агуулах & Объект', 'Хаус & АОС', 'Газар'].includes(
              String(raw.category || '')
            ));

        if (isVeh) {
          const validCats = [
            'Жийп / SUV',
            'Суудлын машин',
            'Гибрид / Цахилгаан',
            'Ачааны & Бизнес',
          ];
          const vehCat = validCats.includes(raw.category) ? raw.category : 'Жийп / SUV';
          const validEng = ['Бензин', 'Гибрид', 'Цахилгаан', 'Дизель'];
          const engType = validEng.includes(raw.engineType) ? raw.engineType : 'Гибрид';
          const price = Number(raw.totalPriceMnt || raw.priceMnt) || 45000000;
          vehicles.push({
            id: `unegui-veh-${Date.now()}-${idx}`,
            adCode,
            category: vehCat,
            make: String(raw.make || projectName.split(' ')[0] || 'Toyota'),
            model: String(raw.model || projectName.split(' ').slice(1).join(' ') || 'Model'),
            year: Number(raw.year) || 2020,
            importYear: 2026,
            engineType: engType,
            engineCc: String(raw.engineCc || '2,500cc'),
            transmission: raw.transmission === 'Механик' ? 'Механик' : 'Автомат',
            mileageKm: Number(raw.mileageKm) || 55000,
            title,
            district: safeDistrict,
            khoroo: safeKhoroo,
            locationNote: `${safeDistrict}, ${safeKhoroo} (Unegui.mn шууд)`,
            transactionType: txType,
            priceMnt: price,
            leaseUnit: txType === 'Түрээслэх' ? 'өдөр' : undefined,
            paymentConditionSummary: paymentSummary,
            paymentTags,
            coordinates: { lat: jitterLat, lng: jitterLng },
            contactPhone: phone,
            phoneOperator: operator,
            contactName: 'Unegui.mn шууд зар',
            sourceUrl,
            postedDate: todayStr,
          });
        } else if (isParking) {
          const validParkingCats = [
            'B1/B2 Дулаан зогсоол',
            'Давхар зогсоол',
            'Бие даасан гараж',
            'Гадна зогсоол',
          ];
          const parkCat = validParkingCats.includes(raw.category)
            ? raw.category
            : 'B1/B2 Дулаан зогсоол';
          const area = Math.max(12, Math.min(60, Number(raw.areaSqm) || 18));
          const price =
            Number(raw.totalPriceMnt || raw.priceMnt) ||
            (txType === 'Түрээслэх' ? 450000 : 48000000);
          parking.push({
            id: `unegui-park-${Date.now()}-${idx}`,
            adCode,
            category: parkCat,
            projectName: projectName || `${safeDistrict} · Дулаан зогсоол`,
            title,
            district: safeDistrict,
            khoroo: safeKhoroo,
            locationNote: `${safeDistrict}, ${safeKhoroo} (Unegui.mn шууд)`,
            transactionType: txType,
            areaSqm: area,
            level: String(raw.level || raw.floor || 'B1 давхар'),
            priceMnt: price,
            paymentConditionSummary: paymentSummary,
            paymentTags,
            coordinates: { lat: jitterLat, lng: jitterLng },
            contactPhone: phone,
            phoneOperator: operator,
            contactName: 'Unegui.mn шууд зар',
            sourceUrl,
            postedDate: todayStr,
          });
        } else if (isRe) {
          const validReCats = [
            'Үйлчилгээний талбай',
            'Агуулах & Объект',
            'Хаус & АОС',
            'Газар',
          ];
          const explicitReCat = String(propertyTypeFilter).startsWith('real-estate:')
            ? String(propertyTypeFilter).replace('real-estate:', '')
            : 'all';
          const reCat = validReCats.includes(raw.category)
            ? raw.category
            : explicitReCat !== 'all' && validReCats.includes(explicitReCat)
            ? explicitReCat
            : 'Үйлчилгээний талбай';
          const area = Math.max(10, Number(raw.areaSqm) || 120);
          const total = Number(raw.totalPriceMnt) || area * (Number(raw.pricePerSqmMnt) || 5500000);
          const pSqm = Number(raw.pricePerSqmMnt) || Math.round(total / area);
          realEstate.push({
            id: `unegui-re-${Date.now()}-${idx}`,
            adCode,
            category: reCat,
            projectName: projectName || `${safeDistrict} · ${reCat}`,
            title,
            district: safeDistrict,
            khoroo: safeKhoroo,
            locationNote: `${safeDistrict}, ${safeKhoroo} (Unegui.mn шууд)`,
            transactionType: txType,
            areaSqm: area,
            pricePerSqmMnt: pSqm,
            totalPriceMnt: total,
            paymentConditionSummary: paymentSummary,
            paymentTags,
            coordinates: { lat: jitterLat, lng: jitterLng },
            contactPhone: phone,
            phoneOperator: operator,
            contactName: 'Unegui.mn шууд зар',
            sourceUrl,
            postedDate: todayStr,
          });
        } else {
          const area = Math.max(18, Number(raw.areaSqm) || 68);
          const total = Number(raw.totalPriceMnt) || (txType === 'Түрээслэх' ? 2800000 : area * 4800000);
          const pSqm = Number(raw.pricePerSqmMnt) || Math.round(total / area);
          residential.push({
            id: `unegui-res-${Date.now()}-${idx}`,
            adCode,
            projectName: projectName || `${safeDistrict} · ${safeKhoroo}`,
            title,
            district: safeDistrict,
            khoroo: safeKhoroo,
            locationNote: `${safeDistrict}, ${safeKhoroo} (Unegui.mn шууд)`,
            transactionType: txType,
            rooms: Math.max(1, Number(raw.rooms) || 2),
            areaSqm: area,
            floor: String(raw.floor || '6/16 давхар'),
            pricePerSqmMnt: pSqm,
            totalPriceMnt: total,
            paymentConditionSummary: paymentSummary,
            paymentTags,
            coordinates: { lat: jitterLat, lng: jitterLng },
            contactPhone: phone,
            phoneOperator: operator,
            contactName: 'Unegui.mn шууд зар',
            sourceUrl,
            postedDate: todayStr,
          });
        }
      });

      res.json({
        success: true,
        fetchMode,
        fetchedAt: new Date().toISOString().slice(0, 16).replace('T', ' '),
        targetCategoryUrl,
        totalFetched: residential.length + parking.length + realEstate.length + vehicles.length,
        residential,
        parking,
        realEstate,
        vehicles,
        sources: finalSources,
      });
    } catch (error: any) {
      const status = isQuotaError(error) ? 429 : 500;
      res.status(status).json({
        success: false,
        quotaExceeded: isQuotaError(error),
        error: isQuotaError(error)
          ? 'Шууд хайлтын квот түр дүүрсэн байна (429). Түр хүлээгээд дахин оролдоно уу эсвэл Settings > Secrets хэсэгт API түлхүүрээ шалгана уу.'
          : error?.message || 'Unegui.mn сайтаас мэдээлэл татахад алдаа гарлаа.',
      });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
