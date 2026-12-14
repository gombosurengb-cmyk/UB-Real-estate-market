export type PropertyTypeFilter =
  | 'all'
  | 'office'
  | 'residential'
  | 'parking'
  | 'real-estate:all'
  | 'real-estate:Үйлчилгээний талбай'
  | 'real-estate:Агуулах & Объект'
  | 'real-estate:Хаус & АОС'
  | 'real-estate:Газар'
  | 'vehicles';

export type TransactionFilter = 'all' | 'Худалдах' | 'Түрээслэх';

const DISTRICT_ALIASES: Record<string, string[]> = {
  'сбд': ['сүхбаатар дүүрэг', 'сүхбаатар', 'сбд'],
  'сүхбаатар': ['сүхбаатар дүүрэг', 'сбд'],
  'худ': ['хан-уул дүүрэг', 'хан-уул', 'худ'],
  'хан-уул': ['хан-уул дүүрэг', 'худ'],
  'чд': ['чингэлтэй дүүрэг', 'чингэлтэй', 'чд'],
  'чингэлтэй': ['чингэлтэй дүүрэг', 'чд'],
  'бзд': ['баянзүрх дүүрэг', 'баянзүрх', 'бзд'],
  'баянзүрх': ['баянзүрх дүүрэг', 'бзд'],
  'бгд': ['баянгол дүүрэг', 'баянгол', 'бгд'],
  'баянгол': ['баянгол дүүрэг', 'бгд'],
  'схд': ['сонгинохайрхан дүүрэг', 'сонгинохайрхан', 'схд'],
  'сонгинохайрхан': ['сонгинохайрхан дүүрэг', 'схд'],
  'нд': ['налайх дүүрэг', 'налайх', 'нд'],
  'налайх': ['налайх дүүрэг', 'нд'],
  'бнд': ['багануур дүүрэг', 'багануур', 'бнд'],
  'багануур': ['багануур дүүрэг', 'бнд'],
  'бхд': ['багахангай дүүрэг', 'багахангай', 'бхд'],
  'багахангай': ['багахангай дүүрэг', 'бхд'],
};

function escapeRegExp(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function extractKhorooNumbers(khorooText: string): string[] {
  const matches = khorooText.match(/\d+/g);
  return matches ? matches : [];
}

/**
 * Exact District & Khoroo matching.
 * Prevents "1-р хороо" from accidentally matching "11-р хороо", "15-р хороо", or "21-р хороо".
 */
export function matchesDistrictAndKhoroo(
  itemDistrict: string,
  itemKhoroo: string,
  districtFilter: string,
  khorooFilter: string
): boolean {
  if (districtFilter !== 'Бүх дүүрэг' && itemDistrict.trim() !== districtFilter.trim()) {
    return false;
  }

  if (khorooFilter !== 'Бүх хороо') {
    const targetNums = extractKhorooNumbers(khorooFilter);
    const itemNums = extractKhorooNumbers(itemKhoroo);
    if (targetNums.length > 0 && itemNums.length > 0) {
      return targetNums.every((n) => itemNums.includes(n));
    }
    return itemKhoroo.trim().toLowerCase() === khorooFilter.trim().toLowerCase();
  }

  return true;
}

/**
 * Payment filter matching across Office Towers and Multi-Sector listings.
 */
export function matchesPaymentFilter(
  paymentTags: string[],
  paymentFilter: string,
  options?: {
    bankLoanAvailable?: boolean;
    installmentAvailable?: boolean;
    barterAllowed?: boolean;
    summaryText?: string;
  }
): boolean {
  if (paymentFilter === 'Бүх нөхцөл') return true;

  const tagsLower = paymentTags.map((t) => t.toLowerCase());
  const summaryLower = (options?.summaryText || '').toLowerCase();

  if (paymentFilter === 'Банкны зээл') {
    return (
      Boolean(options?.bankLoanAvailable) ||
      tagsLower.some((t) => t.includes('банк') || t.includes('ипотек') || t.includes('зээл')) ||
      summaryLower.includes('банкны зээл') ||
      summaryLower.includes('ипотек')
    );
  }

  if (paymentFilter === 'ББСБ лизинг') {
    return (
      tagsLower.some((t) => t.includes('ббсб') || t.includes('лизинг')) ||
      summaryLower.includes('ббсб') ||
      summaryLower.includes('лизинг')
    );
  }

  if (paymentFilter === 'Хуваан төлөлт') {
    return (
      Boolean(options?.installmentAvailable) ||
      tagsLower.some((t) => t.includes('хуваан төлөлт') || t.includes('хувь лизинг')) ||
      summaryLower.includes('хуваан төлөлт') ||
      summaryLower.includes('хувь лизинг')
    );
  }

  if (paymentFilter === 'Бартер') {
    return (
      Boolean(options?.barterAllowed) ||
      tagsLower.some((t) => t.includes('бартер')) ||
      summaryLower.includes('бартер')
    );
  }

  return tagsLower.some((t) => t.includes(paymentFilter.toLowerCase()));
}

export interface SearchableFields {
  primaryTitles: string[];
  locations?: string[];
  codesAndPhones?: string[];
  metaTags?: string[];
}

function matchSingleTokenInText(token: string, text: string): number {
  if (!text) return 0;
  const lowerText = text.toLowerCase();
  const isPureNumber = /^\d+$/.test(token);

  if (isPureNumber) {
    // Exact whole number match (e.g. "1" matches "1-р хороо", NOT "11" or "15")
    const numRegex = new RegExp(`(^|\\D)${escapeRegExp(token)}(?=\\D|$)`);
    if (numRegex.test(lowerText)) return 10;
    return 0;
  }

  if (token.length <= 2) {
    // Short words like "r", "mn" must match at token boundary, not inside unrelated words
    const shortRegex = new RegExp(`(^|[\\s,./()\\-·#:])${escapeRegExp(token)}(?=$|[\\s,./()\\-·,:р-])`);
    if (shortRegex.test(lowerText)) return 10;
    const prefixRegex = new RegExp(`(^|[\\s,./()\\-·#:])${escapeRegExp(token)}`);
    if (prefixRegex.test(lowerText)) return 6;
    return 0;
  }

  // Exact word or prefix match gets higher score than middle substring
  const exactWordRegex = new RegExp(`(^|[\\s,./()\\-·#:])${escapeRegExp(token)}(?=$|[\\s,./()\\-·,:])`);
  if (exactWordRegex.test(lowerText)) return 12;

  const prefixRegex = new RegExp(`(^|[\\s,./()\\-·#:])${escapeRegExp(token)}`);
  if (prefixRegex.test(lowerText)) return 8;

  if (lowerText.includes(token)) return 4;
  return 0;
}

/**
 * Exact, multi-token semantic search scorer.
 * Returns 0 when not matched, or a positive relevance score (> 0) when ALL query tokens match meaningfully.
 */
export function scoreExactSearchMatch(
  rawQuery: string,
  fields: SearchableFields
): number {
  const normalized = rawQuery.trim().toLowerCase();
  if (!normalized) return 1;

  const primaryStr = fields.primaryTitles.filter(Boolean).join(' · ');
  const locationStr = (fields.locations || []).filter(Boolean).join(' · ');
  const codesStr = (fields.codesAndPhones || []).filter(Boolean).join(' · ');
  const metaStr = (fields.metaTags || []).filter(Boolean).join(' · ');

  const strippedCodesDigits = codesStr.replace(/\D/g, '');
  const tokens = normalized.split(/[\s,]+/).filter(Boolean);

  if (tokens.length === 0) return 1;

  let totalScore = 0;

  // Boost exact full phrase match in primary titles or codes
  if (primaryStr.toLowerCase() === normalized || codesStr.toLowerCase() === normalized) {
    totalScore += 100;
  } else if (primaryStr.toLowerCase().includes(normalized)) {
    totalScore += 40;
  }

  for (const rawToken of tokens) {
    const cleanToken = rawToken.replace(/^#/, '');
    const digitsOnly = cleanToken.replace(/\D/g, '');

    // Check district alias expansions (e.g. "сбд" -> "сүхбаатар дүүрэг")
    const candidates = [cleanToken, ...(DISTRICT_ALIASES[cleanToken] || [])];

    let bestTokenScore = 0;

    // 1. Exact phone / adCode digit matching (when user types 4+ digits like 77121188 or 10448585)
    if (/^\d{4,}$/.test(digitsOnly) && strippedCodesDigits.includes(digitsOnly)) {
      bestTokenScore = Math.max(bestTokenScore, 25);
    }

    // 2. Match against primary titles (highest weight), codes, locations, metaTags
    for (const candidate of candidates) {
      const sPrimary = matchSingleTokenInText(candidate, primaryStr);
      if (sPrimary > 0) bestTokenScore = Math.max(bestTokenScore, sPrimary * 3);

      const sCodes = matchSingleTokenInText(candidate, codesStr);
      if (sCodes > 0) bestTokenScore = Math.max(bestTokenScore, sCodes * 2.5);

      const sLoc = matchSingleTokenInText(candidate, locationStr);
      if (sLoc > 0) bestTokenScore = Math.max(bestTokenScore, sLoc * 2);

      const sMeta = matchSingleTokenInText(candidate, metaStr);
      if (sMeta > 0) bestTokenScore = Math.max(bestTokenScore, sMeta);
    }

    // Every token must match meaningfully (strict AND)
    if (bestTokenScore === 0) {
      return 0;
    }

    totalScore += bestTokenScore;
  }

  return totalScore;
}

/**
 * Strictly deduplicates items using one or more canonical keys.
 * Prevents duplicate rows in tables, maps, and search results.
 */
export function deduplicateByKeys<T>(
  items: T[],
  getKeys: (item: T) => string[]
): T[] {
  const seen = new Set<string>();
  const result: T[] = [];

  for (const item of items) {
    const keys = getKeys(item).map((k) => k.trim().toLowerCase()).filter(Boolean);
    if (keys.some((k) => seen.has(k))) {
      continue;
    }
    keys.forEach((k) => seen.add(k));
    result.push(item);
  }

  return result;
}

export interface DailyMetricInput {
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

export interface DailySnapshotInput {
  date: string;
  syncedAt: string;
  triggerType: 'Автомат хуваарь' | 'Гараар шинэчилсэн';
  avgSalePriceMlnMnt: number;
  avgLeasePriceMnt: number;
  totalRemainingSaleSqm: number;
  totalRemainingLeaseSqm: number;
  activeListingsCount: number;
  summaryText: string;
  sources: Array<{ title: string; uri: string }>;
  towerMetrics: DailyMetricInput[];
}

export interface MonthlyTowerAggregation {
  towerId: string;
  towerName: string;
  daysCount: number;
  avgComparisonPriceMlnMnt: number;
  minSalePriceMlnMnt: number;
  maxSalePriceMlnMnt: number;
  avgLeasePriceMnt: number;
  latestRemainingSaleAreaSqm: number;
  latestRemainingLeaseAreaSqm: number;
  avgOccupancyPct: number;
  latestNote: string;
}

export interface MonthlyAggregatedSnapshot<T extends DailySnapshotInput = DailySnapshotInput> {
  monthKey: string; // YYYY-MM
  monthLabel: string;
  daysCount: number;
  dateRange: string;
  latestDate: string;
  avgSalePriceMlnMnt: number;
  minDailyAvgSaleMlnMnt: number;
  maxDailyAvgSaleMlnMnt: number;
  avgLeasePriceMnt: number;
  latestRemainingSaleSqm: number;
  latestRemainingLeaseSqm: number;
  avgActiveListingsCount: number;
  dailySnapshots: T[];
  towerMetrics: MonthlyTowerAggregation[];
}

/**
 * Extracts YYYY-MM key from any YYYY-MM-DD or YYYY-MM-DD HH:mm string.
 */
export function extractMonthKey(dateStr?: string): string {
  if (!dateStr) return '';
  const match = dateStr.trim().match(/^(\d{4}-\d{2})/);
  return match ? match[1] : '';
}

/**
 * Formats YYYY-MM as Mongolian month label (e.g. "2026-12" -> "2026 оны 12-р сар").
 */
export function formatMongolianMonthLabel(monthKey: string): string {
  if (monthKey === 'all' || !monthKey) return 'Бүх сар (Нийт)';
  const match = monthKey.match(/^(\d{4})-(\d{2})$/);
  if (!match) return monthKey;
  const year = match[1];
  const monthNum = Number(match[2]);
  return `${year} оны ${monthNum}-р сар`;
}

/**
 * Exact month filter matching on YYYY-MM-DD strings.
 */
export function matchesMonthFilter(dateStr: string | undefined, monthFilter: string): boolean {
  if (!monthFilter || monthFilter === 'all') return true;
  const key = extractMonthKey(dateStr);
  if (!key) return false;
  return key === monthFilter;
}

/**
 * Extracts unique YYYY-MM keys sorted descending (newest month first).
 */
export function extractAvailableMonths(dates: Array<string | undefined>): string[] {
  const set = new Set<string>();
  dates.forEach((d) => {
    const key = extractMonthKey(d);
    if (key) set.add(key);
  });
  return Array.from(set).sort((a, b) => b.localeCompare(a));
}

/**
 * Aggregates daily market snapshots into monthly summaries ("Сар сараар нь нийлүүлэх").
 */
export function aggregateMonthlySnapshots<T extends DailySnapshotInput>(
  snapshots: T[]
): MonthlyAggregatedSnapshot<T>[] {
  const byMonth = new Map<string, T[]>();

  snapshots.forEach((snap) => {
    const key = extractMonthKey(snap.date);
    if (!key) return;
    const list = byMonth.get(key) || [];
    list.push(snap);
    byMonth.set(key, list);
  });

  const sortedMonths = Array.from(byMonth.keys()).sort((a, b) => b.localeCompare(a));

  return sortedMonths.map((monthKey) => {
    const monthSnaps = [...(byMonth.get(monthKey) || [])].sort((a, b) =>
      b.date.localeCompare(a.date)
    );
    const count = monthSnaps.length || 1;
    const latest = monthSnaps[0];
    const earliest = monthSnaps[monthSnaps.length - 1];

    const avgSalePriceMlnMnt = Number(
      (monthSnaps.reduce((s, d) => s + d.avgSalePriceMlnMnt, 0) / count).toFixed(2)
    );
    const minDailyAvgSaleMlnMnt = Number(
      Math.min(...monthSnaps.map((d) => d.avgSalePriceMlnMnt)).toFixed(2)
    );
    const maxDailyAvgSaleMlnMnt = Number(
      Math.max(...monthSnaps.map((d) => d.avgSalePriceMlnMnt)).toFixed(2)
    );
    const avgLeasePriceMnt = Math.round(
      monthSnaps.reduce((s, d) => s + d.avgLeasePriceMnt, 0) / count
    );
    const avgActiveListingsCount = Math.round(
      monthSnaps.reduce((s, d) => s + d.activeListingsCount, 0) / count
    );

    // Aggregate per-tower metrics across all days in this month
    const towerAcc = new Map<
      string,
      {
        towerName: string;
        compSum: number;
        leaseSum: number;
        occSum: number;
        minSale: number;
        maxSale: number;
        latestRemSale: number;
        latestRemLease: number;
        latestNote: string;
        count: number;
      }
    >();

    // monthSnaps is sorted descending by date so the first encountered entry for each tower is the latest day
    monthSnaps.forEach((snap) => {
      snap.towerMetrics.forEach((tm) => {
        const existing = towerAcc.get(tm.towerId);
        if (!existing) {
          towerAcc.set(tm.towerId, {
            towerName: tm.towerName,
            compSum: tm.comparisonPriceMlnMnt,
            leaseSum: tm.leaseAvgPriceMnt,
            occSum: tm.occupancyAvgPct,
            minSale: tm.salePriceMinMlnMnt,
            maxSale: tm.salePriceMaxMlnMnt,
            latestRemSale: tm.remainingSaleAreaSqm,
            latestRemLease: tm.remainingLeaseAreaSqm,
            latestNote: tm.dailyChangeNote,
            count: 1,
          });
        } else {
          existing.compSum += tm.comparisonPriceMlnMnt;
          existing.leaseSum += tm.leaseAvgPriceMnt;
          existing.occSum += tm.occupancyAvgPct;
          existing.minSale = Math.min(existing.minSale, tm.salePriceMinMlnMnt);
          existing.maxSale = Math.max(existing.maxSale, tm.salePriceMaxMlnMnt);
          existing.count += 1;
        }
      });
    });

    const towerMetrics: MonthlyTowerAggregation[] = Array.from(towerAcc.entries()).map(
      ([towerId, acc]) => ({
        towerId,
        towerName: acc.towerName,
        daysCount: acc.count,
        avgComparisonPriceMlnMnt: Number((acc.compSum / acc.count).toFixed(2)),
        minSalePriceMlnMnt: Number(acc.minSale.toFixed(1)),
        maxSalePriceMlnMnt: Number(acc.maxSale.toFixed(1)),
        avgLeasePriceMnt: Math.round(acc.leaseSum / acc.count),
        latestRemainingSaleAreaSqm: acc.latestRemSale,
        latestRemainingLeaseAreaSqm: acc.latestRemLease,
        avgOccupancyPct: Math.round(acc.occSum / acc.count),
        latestNote: acc.latestNote,
      })
    );

    return {
      monthKey,
      monthLabel: formatMongolianMonthLabel(monthKey),
      daysCount: monthSnaps.length,
      dateRange:
        earliest.date === latest.date ? latest.date : `${earliest.date} – ${latest.date}`,
      latestDate: latest.date,
      avgSalePriceMlnMnt,
      minDailyAvgSaleMlnMnt,
      maxDailyAvgSaleMlnMnt,
      avgLeasePriceMnt,
      latestRemainingSaleSqm: latest.totalRemainingSaleSqm,
      latestRemainingLeaseSqm: latest.totalRemainingLeaseSqm,
      avgActiveListingsCount,
      dailySnapshots: monthSnaps,
      towerMetrics,
    };
  });
}

