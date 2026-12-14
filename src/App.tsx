import React, { useEffect, useMemo, useState } from 'react';
import {
  Download,
  FileText,
  RefreshCw,
  Search,
  Phone,
  ExternalLink,
  Building2,
  SlidersHorizontal,
  Edit3,
  Check,
  X,
  ArrowUpRight,
  KeyRound,
  Landmark,
  Globe,
} from 'lucide-react';
import {
  INITIAL_OFFICE_TOWERS,
  INITIAL_VERIFIED_LISTINGS,
  OfficeTower,
  MarketListing,
} from './data/officeMarketData';
import {
  getKhoroosForDistrict,
  INITIAL_PARKING_LISTINGS,
  INITIAL_REAL_ESTATE_LISTINGS,
  INITIAL_RESIDENTIAL_LISTINGS,
  INITIAL_VEHICLE_LISTINGS,
  MarketSector,
  ParkingListing,
  RealEstateListing,
  ResidentialListing,
  UB_DISTRICTS_AND_KHOROOS,
  VehicleListing,
} from './data/multiSectorMarketData';
import { OfficeGoogleMap, ResolvedPlaceData } from './components/OfficeGoogleMap';
import { PaymentTermsView } from './components/PaymentTermsView';
import { InventoryOccupancyView } from './components/InventoryOccupancyView';
import { ListingsAndPhoneVerifier } from './components/ListingsAndPhoneVerifier';
import { DailyAutoSyncPanel, DailyMarketSnapshot } from './components/DailyAutoSyncPanel';
import { MultiSectorMarketView } from './components/MultiSectorMarketView';
import { LocationExplorerView } from './components/LocationExplorerView';
import {
  downloadGenericSectorPdfReport,
  downloadOfficeMarketPdfReport,
} from './utils/pdfReportGenerator';
import {
  aggregateMonthlySnapshots,
  deduplicateByKeys,
  extractAvailableMonths,
  formatMongolianMonthLabel,
  matchesDistrictAndKhoroo,
  matchesMonthFilter,
  matchesPaymentFilter,
  PropertyTypeFilter,
  scoreExactSearchMatch,
  TransactionFilter,
} from './utils/searchAndFilter';

type ActiveTab = 'comparison' | 'payment-terms' | 'inventory' | 'listings';
type MarketCategoryMode = 'sale' | 'lease' | 'both';

export default function App() {
  const [gmpQuotaExceeded, setGmpQuotaExceeded] = useState(false);
  const [activeSector, setActiveSector] = useState<MarketSector>('office');
  const [activeTab, setActiveTab] = useState<ActiveTab>('comparison');
  const [categoryMode, setCategoryMode] = useState<MarketCategoryMode>('both');
  const [isGeneratingPdf, setIsGeneratingPdf] = useState(false);

  // Persisted towers & listings state (v5 without ICC service sale & Ayud lease)
  const [towers, setTowers] = useState<OfficeTower[]>(() => {
    try {
      const saved = localStorage.getItem('ub_office_towers_v5');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch {
      // ignore storage errors
    }
    return INITIAL_OFFICE_TOWERS;
  });

  const [listings, setListings] = useState<MarketListing[]>(() => {
    try {
      const saved = localStorage.getItem('ub_office_listings_v5');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) {
          const seedMap = new Map(INITIAL_VERIFIED_LISTINGS.map((item) => [item.id, item]));
          return parsed.map((item: MarketListing) => {
            const seed = seedMap.get(item.id);
            return seed
              ? { ...item, postedDate: seed.postedDate, phoneVerifiedAt: seed.phoneVerifiedAt }
              : item;
          });
        }
      }
    } catch {
      // ignore storage errors
    }
    return INITIAL_VERIFIED_LISTINGS;
  });

  const [residentialListings, setResidentialListings] = useState<ResidentialListing[]>(() => {
    try {
      const saved = localStorage.getItem('ub_residential_listings_v1');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) {
          const seedMap = new Map(INITIAL_RESIDENTIAL_LISTINGS.map((item) => [item.id, item]));
          return parsed.map((item: ResidentialListing) => {
            const seed = seedMap.get(item.id);
            return seed ? { ...item, postedDate: seed.postedDate } : item;
          });
        }
      }
    } catch {
      // ignore
    }
    return INITIAL_RESIDENTIAL_LISTINGS;
  });

  const [parkingListings, setParkingListings] = useState<ParkingListing[]>(() => {
    try {
      const saved = localStorage.getItem('ub_parking_listings_v1');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) {
          const seedMap = new Map(INITIAL_PARKING_LISTINGS.map((item) => [item.id, item]));
          return parsed.map((item: ParkingListing) => {
            const seed = seedMap.get(item.id);
            return seed ? { ...item, postedDate: seed.postedDate } : item;
          });
        }
      }
    } catch {
      // ignore
    }
    return INITIAL_PARKING_LISTINGS;
  });

  const [realEstateListings, setRealEstateListings] = useState<RealEstateListing[]>(() => {
    try {
      const saved = localStorage.getItem('ub_real_estate_listings_v1');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) {
          const seedMap = new Map(INITIAL_REAL_ESTATE_LISTINGS.map((item) => [item.id, item]));
          return parsed.map((item: RealEstateListing) => {
            const seed = seedMap.get(item.id);
            return seed ? { ...item, postedDate: seed.postedDate } : item;
          });
        }
      }
    } catch {
      // ignore
    }
    return INITIAL_REAL_ESTATE_LISTINGS;
  });

  const [vehicleListings, setVehicleListings] = useState<VehicleListing[]>(() => {
    try {
      const saved = localStorage.getItem('ub_vehicle_listings_v1');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) {
          const seedMap = new Map(INITIAL_VEHICLE_LISTINGS.map((item) => [item.id, item]));
          return parsed.map((item: VehicleListing) => {
            const seed = seedMap.get(item.id);
            return seed ? { ...item, postedDate: seed.postedDate } : item;
          });
        }
      }
    } catch {
      // ignore
    }
    return INITIAL_VEHICLE_LISTINGS;
  });

  useEffect(() => {
    try {
      localStorage.setItem('ub_office_towers_v5', JSON.stringify(towers));
    } catch {
      // ignore
    }
  }, [towers]);

  useEffect(() => {
    try {
      localStorage.setItem('ub_office_listings_v5', JSON.stringify(listings));
    } catch {
      // ignore
    }
  }, [listings]);

  useEffect(() => {
    try {
      localStorage.setItem('ub_residential_listings_v1', JSON.stringify(residentialListings));
    } catch {
      // ignore
    }
  }, [residentialListings]);

  useEffect(() => {
    try {
      localStorage.setItem('ub_parking_listings_v1', JSON.stringify(parkingListings));
    } catch {
      // ignore
    }
  }, [parkingListings]);

  useEffect(() => {
    try {
      localStorage.setItem('ub_real_estate_listings_v1', JSON.stringify(realEstateListings));
    } catch {
      // ignore
    }
  }, [realEstateListings]);

  useEffect(() => {
    try {
      localStorage.setItem('ub_vehicle_listings_v1', JSON.stringify(vehicleListings));
    } catch {
      // ignore
    }
  }, [vehicleListings]);

  // Listen for Google Maps Platform Demo Key Quota Event
  useEffect(() => {
    const handleQuotaExceeded = () => setGmpQuotaExceeded(true);
    window.addEventListener('gmp-quota-exceeded', handleQuotaExceeded);
    return () => window.removeEventListener('gmp-quota-exceeded', handleQuotaExceeded);
  }, []);

  // Cascading Location & Market Filters (Дүүрэг -> Хороо -> Хугацаа (Сар) -> Хөрөнгө -> Арилжаа -> Төлбөр -> Хайлт)
  const [districtFilter, setDistrictFilter] = useState<string>('Бүх дүүрэг');
  const [khorooFilter, setKhorooFilter] = useState<string>('Бүх хороо');
  const [monthFilter, setMonthFilter] = useState<string>('all');
  const [propertyTypeFilter, setPropertyTypeFilter] = useState<PropertyTypeFilter>('all');
  const [reCategoryFilter, setReCategoryFilter] = useState<string>('all');
  const [transactionFilter, setTransactionFilter] = useState<TransactionFilter>('all');
  const [zoneFilter, setZoneFilter] = useState<string>('Бүх бүсчлэл');
  const [paymentFilter, setPaymentFilter] = useState<string>('Бүх нөхцөл');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [crossSearchTypeFilter, setCrossSearchTypeFilter] = useState<
    'all' | 'office' | 'residential' | 'parking' | 'real-estate' | 'vehicles'
  >('all');
  const [selectedTowerId, setSelectedTowerId] = useState<string | null>('minister-tower');

  // Direct Unegui.mn Live Fetch State
  const [isFetchingUnegui, setIsFetchingUnegui] = useState<boolean>(false);
  const [uneguiFetchNotice, setUneguiFetchNotice] = useState<{
    type: 'success' | 'error';
    text: string;
    sources?: Array<{ title: string; uri: string }>;
  } | null>(null);

  const availableKhoroos = useMemo(
    () => getKhoroosForDistrict(districtFilter),
    [districtFilter]
  );

  // Resolved Google Maps Places cache
  const [resolvedPlaces, setResolvedPlaces] = useState<Record<string, ResolvedPlaceData>>({});

  // Inline price editing state on comparison matrix
  const [editingPriceTowerId, setEditingPriceTowerId] = useState<string | null>(null);
  const [editCompPrice, setEditCompPrice] = useState<number>(15.2);
  const [editMinPrice, setEditMinPrice] = useState<number>(14.5);
  const [editMaxPrice, setEditMaxPrice] = useState<number>(15.9);

  // Live daily refresh & automatic daily schedule state
  const [isRefreshing, setIsRefreshing] = useState<boolean>(false);
  const [lastSyncTime, setLastSyncTime] = useState<string>('2026-11-04 09:00');
  const [liveSummaryText, setLiveSummaryText] = useState<string | null>(null);
  const [geminiQuotaNotice, setGeminiQuotaNotice] = useState<string | null>(null);
  const [liveSources, setLiveSources] = useState<Array<{ title: string; uri: string }>>([]);
  const [autoSyncEnabled, setAutoSyncEnabled] = useState<boolean>(true);
  const [scheduleTime, setScheduleTime] = useState<string>('09:00');
  const [dailySnapshots, setDailySnapshots] = useState<DailyMarketSnapshot[]>([]);
  const [selectedSnapshotDate, setSelectedSnapshotDate] = useState<string>(
    new Date().toISOString().slice(0, 10)
  );

  // Automatically check and load daily snapshots on mount (and every 5 minutes in browser)
  useEffect(() => {
    let isMounted = true;
    const fetchDailyStatus = async () => {
      try {
        const res = await fetch('/api/market/daily-status');
        const data = await res.json();
        if (!isMounted || !data?.success) return;
        setAutoSyncEnabled(Boolean(data.autoSyncEnabled));
        if (data.scheduleTime) setScheduleTime(data.scheduleTime);
        if (data.lastSyncTimestamp || data.lastAutoSyncAt) {
          setLastSyncTime(data.lastSyncTimestamp || data.lastAutoSyncAt);
        }
        if (Array.isArray(data.snapshots) && data.snapshots.length > 0) {
          setDailySnapshots(data.snapshots);
          setSelectedSnapshotDate((prev) =>
            data.snapshots.some((s: DailyMarketSnapshot) => s.date === prev)
              ? prev
              : data.snapshots[0].date
          );
        }
        const activeSnap = data.todaySnapshot || data.snapshots?.[0];
        if (activeSnap?.summaryText) {
          setLiveSummaryText(activeSnap.summaryText);
        }
        if (Array.isArray(activeSnap?.sources) && activeSnap.sources.length > 0) {
          setLiveSources(activeSnap.sources);
        }
      } catch {
        // ignore transient network errors
      }
    };

    fetchDailyStatus();
    const pollId = window.setInterval(fetchDailyStatus, 5 * 60 * 1000);
    return () => {
      isMounted = false;
      window.clearInterval(pollId);
    };
  }, []);

  // Monthly Aggregations (Өдөр бүрийн таталтыг сар сараар нийлүүлэх)
  const monthlyAggregations = useMemo(
    () => aggregateMonthlySnapshots(dailySnapshots),
    [dailySnapshots]
  );

  const availableMonths = useMemo(
    () =>
      extractAvailableMonths([
        ...dailySnapshots.map((s) => s.date),
        ...listings.map((l) => l.postedDate),
        ...residentialListings.map((r) => r.postedDate),
        ...parkingListings.map((p) => p.postedDate),
        ...realEstateListings.map((re) => re.postedDate),
        ...vehicleListings.map((v) => v.postedDate),
      ]),
    [
      dailySnapshots,
      listings,
      residentialListings,
      parkingListings,
      realEstateListings,
      vehicleListings,
    ]
  );

  // Month-adjusted Office Towers (Applies monthly aggregated averages & latest remaining inventory when monthFilter is set)
  const monthAdjustedTowers = useMemo(() => {
    if (monthFilter === 'all') return towers;
    const monthAgg = monthlyAggregations.find((m) => m.monthKey === monthFilter);
    if (!monthAgg) return towers;
    const metricMap = new Map(monthAgg.towerMetrics.map((tm) => [tm.towerId, tm]));

    return towers.map((tower) => {
      const tm = metricMap.get(tower.id);
      if (!tm) return tower;
      return {
        ...tower,
        comparisonPriceMlnMnt: tm.avgComparisonPriceMlnMnt,
        salePriceMinMlnMnt: tm.minSalePriceMlnMnt,
        salePriceMaxMlnMnt: tm.maxSalePriceMlnMnt,
        leaseAvgPriceMnt: tm.avgLeasePriceMnt,
        inventory: {
          ...tower.inventory,
          remainingSaleAreaSqm: tm.latestRemainingSaleAreaSqm,
          remainingLeaseAreaSqm: tm.latestRemainingLeaseAreaSqm,
          occupancyRateAvgPct: tm.avgOccupancyPct,
        },
      };
    });
  }, [towers, monthFilter, monthlyAggregations]);

  // Filtered Towers (exact District & Khoroo, monthly benchmarks, full payment terms, exact multi-token search, zero duplicates)
  const filteredTowers = useMemo(() => {
    const deduped = deduplicateByKeys(monthAdjustedTowers, (t) => [
      `id:${t.id}`,
      `name:${t.name}`,
    ]);

    const scored = deduped
      .map((tower) => {
        if (!matchesDistrictAndKhoroo(tower.district, tower.khoroo, districtFilter, khorooFilter)) {
          return null;
        }
        if (zoneFilter !== 'Бүх бүсчлэл' && tower.zone !== zoneFilter) {
          return null;
        }
        if (
          !matchesPaymentFilter([], paymentFilter, {
            bankLoanAvailable: tower.paymentTerms.bankLoanAvailable,
            installmentAvailable: tower.paymentTerms.installmentAvailable,
            barterAllowed: tower.paymentTerms.barterAllowed,
            summaryText: `${tower.paymentTerms.installmentDetails} ${tower.detailedDescription}`,
          })
        ) {
          return null;
        }

        const score = scoreExactSearchMatch(searchQuery, {
          primaryTitles: [tower.name, tower.nameMn],
          locations: [tower.district, tower.khoroo, tower.zone, tower.proximityToSbd1Khoroo],
          codesAndPhones: [
            tower.exactSaleAdCode || '',
            tower.exactLeaseAdCode || '',
            ...tower.contacts.map((c) => c.phone),
          ],
          metaTags: [tower.grade, 'Оффис'],
        });
        if (score <= 0) return null;
        return { tower, score };
      })
      .filter((entry): entry is { tower: OfficeTower; score: number } => entry !== null);

    if (searchQuery.trim()) {
      scored.sort((a, b) => b.score - a.score);
    }
    return scored.map((entry) => entry.tower);
  }, [monthAdjustedTowers, districtFilter, khorooFilter, zoneFilter, paymentFilter, searchQuery]);

  // Filtered Listings (exact District & Khoroo, month filter, full payment terms, exact multi-token search, zero duplicates)
  const filteredListings = useMemo(() => {
    const deduped = deduplicateByKeys(listings, (lst) => [
      `id:${lst.id}`,
      `sig:${lst.uneguiAdId}|${lst.transactionType}|${lst.spaceType}|${lst.areaSqm}|${lst.contactPhone}`,
    ]);

    const scored = deduped
      .map((lst) => {
        if (!matchesDistrictAndKhoroo(lst.district, lst.khoroo, districtFilter, khorooFilter)) {
          return null;
        }
        if (!matchesMonthFilter(lst.postedDate, monthFilter)) {
          return null;
        }
        if (zoneFilter !== 'Бүх бүсчлэл' && lst.zone !== zoneFilter) {
          return null;
        }
        if (
          !matchesPaymentFilter(lst.paymentTags, paymentFilter, {
            summaryText: lst.paymentConditionSummary,
          })
        ) {
          return null;
        }

        const score = scoreExactSearchMatch(searchQuery, {
          primaryTitles: [lst.towerName, lst.title, lst.spaceType],
          locations: [lst.district, lst.khoroo, lst.zone],
          codesAndPhones: [lst.uneguiAdId, lst.contactPhone],
          metaTags: [lst.transactionType, lst.floor, ...lst.paymentTags],
        });
        if (score <= 0) return null;
        return { lst, score };
      })
      .filter((entry): entry is { lst: MarketListing; score: number } => entry !== null);

    if (searchQuery.trim()) {
      scored.sort((a, b) => b.score - a.score);
    }
    return scored.map((entry) => entry.lst);
  }, [listings, districtFilter, khorooFilter, monthFilter, zoneFilter, paymentFilter, searchQuery]);

  // Deduplicated & exact-filtered multi-sector datasets (used for cross-menu counts & accurate exports)
  const filteredResidentialGlobal = useMemo(() => {
    const deduped = deduplicateByKeys(residentialListings, (item) => [
      `id:${item.id}`,
      `sig:${item.adCode}|${item.transactionType}|${item.areaSqm}|${item.contactPhone}|${item.title}`,
    ]);
    return deduped.filter((item) => {
      if (!matchesDistrictAndKhoroo(item.district, item.khoroo, districtFilter, khorooFilter)) {
        return false;
      }
      if (!matchesMonthFilter(item.postedDate, monthFilter)) {
        return false;
      }
      if (transactionFilter !== 'all' && item.transactionType !== transactionFilter) {
        return false;
      }
      if (
        !matchesPaymentFilter(item.paymentTags, paymentFilter, {
          summaryText: item.paymentConditionSummary,
        })
      ) {
        return false;
      }
      return (
        scoreExactSearchMatch(searchQuery, {
          primaryTitles: [item.projectName, item.title, `${item.rooms} өрөө`],
          locations: [item.district, item.khoroo, item.locationNote],
          codesAndPhones: [item.adCode, item.contactPhone],
          metaTags: ['Орон сууц', item.transactionType, item.floor, ...item.paymentTags],
        }) > 0
      );
    });
  }, [residentialListings, districtFilter, khorooFilter, monthFilter, transactionFilter, paymentFilter, searchQuery]);

  const filteredParkingGlobal = useMemo(() => {
    const deduped = deduplicateByKeys(parkingListings, (item) => [
      `id:${item.id}`,
      `sig:${item.adCode}|${item.transactionType}|${item.areaSqm}|${item.contactPhone}|${item.title}`,
    ]);
    return deduped.filter((item) => {
      if (!matchesDistrictAndKhoroo(item.district, item.khoroo, districtFilter, khorooFilter)) {
        return false;
      }
      if (!matchesMonthFilter(item.postedDate, monthFilter)) {
        return false;
      }
      if (transactionFilter !== 'all' && item.transactionType !== transactionFilter) {
        return false;
      }
      if (
        !matchesPaymentFilter(item.paymentTags, paymentFilter, {
          summaryText: item.paymentConditionSummary,
        })
      ) {
        return false;
      }
      return (
        scoreExactSearchMatch(searchQuery, {
          primaryTitles: [item.projectName, item.title, item.category],
          locations: [item.district, item.khoroo, item.locationNote],
          codesAndPhones: [item.adCode, item.contactPhone],
          metaTags: ['Дулаан зогсоол', 'Гараж', item.level, item.transactionType, ...item.paymentTags],
        }) > 0
      );
    });
  }, [parkingListings, districtFilter, khorooFilter, monthFilter, transactionFilter, paymentFilter, searchQuery]);

  const filteredRealEstateGlobal = useMemo(() => {
    const deduped = deduplicateByKeys(realEstateListings, (item) => [
      `id:${item.id}`,
      `sig:${item.adCode}|${item.transactionType}|${item.areaSqm}|${item.contactPhone}|${item.title}`,
    ]);
    return deduped.filter((item) => {
      if (!matchesDistrictAndKhoroo(item.district, item.khoroo, districtFilter, khorooFilter)) {
        return false;
      }
      if (!matchesMonthFilter(item.postedDate, monthFilter)) {
        return false;
      }
      if (reCategoryFilter !== 'all' && item.category !== reCategoryFilter) {
        return false;
      }
      if (transactionFilter !== 'all' && item.transactionType !== transactionFilter) {
        return false;
      }
      if (
        !matchesPaymentFilter(item.paymentTags, paymentFilter, {
          summaryText: item.paymentConditionSummary,
        })
      ) {
        return false;
      }
      return (
        scoreExactSearchMatch(searchQuery, {
          primaryTitles: [item.projectName, item.title, item.category],
          locations: [item.district, item.khoroo, item.locationNote],
          codesAndPhones: [item.adCode, item.contactPhone],
          metaTags: ['Үл хөдлөх хөрөнгө', item.transactionType, ...item.paymentTags],
        }) > 0
      );
    });
  }, [realEstateListings, districtFilter, khorooFilter, monthFilter, reCategoryFilter, transactionFilter, paymentFilter, searchQuery]);

  const filteredVehiclesGlobal = useMemo(() => {
    const deduped = deduplicateByKeys(vehicleListings, (item) => [
      `id:${item.id}`,
      `sig:${item.adCode}|${item.transactionType}|${item.make}|${item.model}|${item.year}|${item.contactPhone}`,
    ]);
    return deduped.filter((item) => {
      if (!matchesDistrictAndKhoroo(item.district, item.khoroo, districtFilter, khorooFilter)) {
        return false;
      }
      if (!matchesMonthFilter(item.postedDate, monthFilter)) {
        return false;
      }
      if (transactionFilter !== 'all' && item.transactionType !== transactionFilter) {
        return false;
      }
      if (
        !matchesPaymentFilter(item.paymentTags, paymentFilter, {
          summaryText: item.paymentConditionSummary,
        })
      ) {
        return false;
      }
      return (
        scoreExactSearchMatch(searchQuery, {
          primaryTitles: [`${item.make} ${item.model}`, item.title, String(item.year)],
          locations: [item.district, item.khoroo, item.locationNote],
          codesAndPhones: [item.adCode, item.contactPhone],
          metaTags: ['Автомашин', item.category, item.engineType, item.transmission, item.transactionType, ...item.paymentTags],
        }) > 0
      );
    });
  }, [vehicleListings, districtFilter, khorooFilter, monthFilter, transactionFilter, paymentFilter, searchQuery]);

  // Unified Cross-Type Name Search Results (searches across ALL 5 sectors simultaneously when searchQuery is active)
  interface CrossTypeSearchHit {
    id: string;
    sectorKey: 'office' | 'residential' | 'parking' | 'real-estate' | 'vehicles';
    sectorLabel: string;
    targetId?: string;
    title: string;
    subtitle: string;
    district: string;
    khoroo: string;
    transactionType: 'Худалдах' | 'Түрээслэх';
    priceLabel: string;
    paymentSummary: string;
    contactPhone: string;
    phoneOperator: string;
    sourceUrl: string;
    score: number;
  }

  const unifiedSearchResults = useMemo(() => {
    const q = searchQuery.trim();
    if (!q) return [] as CrossTypeSearchHit[];

    const hits: CrossTypeSearchHit[] = [];

    deduplicateByKeys(monthAdjustedTowers, (t) => [`id:${t.id}`, `name:${t.name}`]).forEach((t) => {
      if (!matchesDistrictAndKhoroo(t.district, t.khoroo, districtFilter, khorooFilter)) return;
      if (
        !matchesPaymentFilter([], paymentFilter, {
          bankLoanAvailable: t.paymentTerms.bankLoanAvailable,
          installmentAvailable: t.paymentTerms.installmentAvailable,
          barterAllowed: t.paymentTerms.barterAllowed,
          summaryText: `${t.paymentTerms.installmentDetails} ${t.detailedDescription}`,
        })
      ) {
        return;
      }
      const score = scoreExactSearchMatch(q, {
        primaryTitles: [t.name, t.nameMn],
        locations: [t.district, t.khoroo, t.zone, t.proximityToSbd1Khoroo],
        codesAndPhones: [
          t.exactSaleAdCode || '',
          t.exactLeaseAdCode || '',
          ...t.contacts.map((c) => c.phone),
        ],
        metaTags: [t.grade, 'Оффис'],
      });
      if (score > 0) {
        hits.push({
          id: `search-off-${t.id}`,
          sectorKey: 'office',
          sectorLabel: 'Оффис талбай',
          targetId: t.id,
          title: `${t.name} (${t.nameMn})`,
          subtitle: `${t.grade} · ${t.inventory.remainingSaleAreaSqm.toLocaleString()} м² үлдэгдэл`,
          district: t.district,
          khoroo: t.khoroo,
          transactionType: transactionFilter === 'Түрээслэх' ? 'Түрээслэх' : 'Худалдах',
          priceLabel:
            transactionFilter === 'Түрээслэх'
              ? `${t.leaseAvgPriceMnt.toLocaleString()} ₮/м² (түрээс)`
              : `${t.comparisonPriceMlnMnt.toFixed(1)} сая ₮/м²`,
          paymentSummary: t.paymentTerms.cashDiscountNote || t.detailedDescription,
          contactPhone: t.contacts[0]?.phone || '7712-1188',
          phoneOperator: t.contacts[0]?.operator || 'Юнител',
          sourceUrl: t.uneguiSaleSearchUrl,
          score,
        });
      }
    });

    deduplicateByKeys(residentialListings, (r) => [
      `id:${r.id}`,
      `sig:${r.adCode}|${r.transactionType}|${r.areaSqm}|${r.contactPhone}|${r.title}`,
    ]).forEach((r) => {
      if (!matchesDistrictAndKhoroo(r.district, r.khoroo, districtFilter, khorooFilter)) return;
      if (!matchesMonthFilter(r.postedDate, monthFilter)) return;
      if (transactionFilter !== 'all' && r.transactionType !== transactionFilter) return;
      if (
        !matchesPaymentFilter(r.paymentTags, paymentFilter, {
          summaryText: r.paymentConditionSummary,
        })
      ) {
        return;
      }
      const score = scoreExactSearchMatch(q, {
        primaryTitles: [r.projectName, r.title, `${r.rooms} өрөө`],
        locations: [r.district, r.khoroo, r.locationNote],
        codesAndPhones: [r.adCode, r.contactPhone],
        metaTags: ['Орон сууц', r.transactionType, r.floor, ...r.paymentTags],
      });
      if (score > 0) {
        hits.push({
          id: `search-res-${r.id}`,
          sectorKey: 'residential',
          sectorLabel: 'Орон сууц',
          title: `${r.projectName} · ${r.rooms} өрөө (${r.areaSqm} м²)`,
          subtitle: r.title,
          district: r.district,
          khoroo: r.khoroo,
          transactionType: r.transactionType,
          priceLabel:
            r.transactionType === 'Худалдах'
              ? `${(r.pricePerSqmMnt / 1_000_000).toFixed(2)} сая ₮/м² (${(
                  r.totalPriceMnt / 1_000_000
                ).toFixed(1)} сая ₮)`
              : `${(r.totalPriceMnt / 1_000_000).toFixed(2)} сая ₮/сар`,
          paymentSummary: r.paymentConditionSummary,
          contactPhone: r.contactPhone,
          phoneOperator: r.phoneOperator,
          sourceUrl: r.sourceUrl,
          score,
        });
      }
    });

    deduplicateByKeys(parkingListings, (p) => [
      `id:${p.id}`,
      `sig:${p.adCode}|${p.transactionType}|${p.areaSqm}|${p.contactPhone}|${p.title}`,
    ]).forEach((p) => {
      if (!matchesDistrictAndKhoroo(p.district, p.khoroo, districtFilter, khorooFilter)) return;
      if (!matchesMonthFilter(p.postedDate, monthFilter)) return;
      if (transactionFilter !== 'all' && p.transactionType !== transactionFilter) return;
      if (
        !matchesPaymentFilter(p.paymentTags, paymentFilter, {
          summaryText: p.paymentConditionSummary,
        })
      ) {
        return;
      }
      const score = scoreExactSearchMatch(q, {
        primaryTitles: [p.projectName, p.title, p.category],
        locations: [p.district, p.khoroo, p.locationNote],
        codesAndPhones: [p.adCode, p.contactPhone],
        metaTags: ['Дулаан зогсоол', 'Гараж', p.level, p.transactionType, ...p.paymentTags],
      });
      if (score > 0) {
        hits.push({
          id: `search-park-${p.id}`,
          sectorKey: 'parking',
          sectorLabel: 'Дулаан зогсоол',
          title: `${p.projectName} · ${p.category} (${p.level})`,
          subtitle: p.title,
          district: p.district,
          khoroo: p.khoroo,
          transactionType: p.transactionType,
          priceLabel:
            p.transactionType === 'Худалдах'
              ? `${(p.priceMnt / 1_000_000).toFixed(1)} сая ₮ (${p.areaSqm} м²)`
              : `${p.priceMnt.toLocaleString()} ₮/сар (${p.areaSqm} м²)`,
          paymentSummary: p.paymentConditionSummary,
          contactPhone: p.contactPhone,
          phoneOperator: p.phoneOperator,
          sourceUrl: p.sourceUrl,
          score,
        });
      }
    });

    deduplicateByKeys(realEstateListings, (re) => [
      `id:${re.id}`,
      `sig:${re.adCode}|${re.transactionType}|${re.areaSqm}|${re.contactPhone}|${re.title}`,
    ]).forEach((re) => {
      if (!matchesDistrictAndKhoroo(re.district, re.khoroo, districtFilter, khorooFilter)) return;
      if (!matchesMonthFilter(re.postedDate, monthFilter)) return;
      if (transactionFilter !== 'all' && re.transactionType !== transactionFilter) return;
      if (
        !matchesPaymentFilter(re.paymentTags, paymentFilter, {
          summaryText: re.paymentConditionSummary,
        })
      ) {
        return;
      }
      const score = scoreExactSearchMatch(q, {
        primaryTitles: [re.projectName, re.title, re.category],
        locations: [re.district, re.khoroo, re.locationNote],
        codesAndPhones: [re.adCode, re.contactPhone],
        metaTags: ['Үл хөдлөх хөрөнгө', re.transactionType, ...re.paymentTags],
      });
      if (score > 0) {
        hits.push({
          id: `search-re-${re.id}`,
          sectorKey: 'real-estate',
          sectorLabel: `Үл хөдлөх · ${re.category}`,
          title: `${re.projectName} (${re.areaSqm.toLocaleString()} м²)`,
          subtitle: re.title,
          district: re.district,
          khoroo: re.khoroo,
          transactionType: re.transactionType,
          priceLabel:
            re.transactionType === 'Худалдах'
              ? `${(re.totalPriceMnt / 1_000_000).toFixed(0)} сая ₮`
              : `${(re.totalPriceMnt / 1_000_000).toFixed(1)} сая ₮/сар`,
          paymentSummary: re.paymentConditionSummary,
          contactPhone: re.contactPhone,
          phoneOperator: re.phoneOperator,
          sourceUrl: re.sourceUrl,
          score,
        });
      }
    });

    deduplicateByKeys(vehicleListings, (v) => [
      `id:${v.id}`,
      `sig:${v.adCode}|${v.transactionType}|${v.make}|${v.model}|${v.year}|${v.contactPhone}`,
    ]).forEach((v) => {
      if (!matchesDistrictAndKhoroo(v.district, v.khoroo, districtFilter, khorooFilter)) return;
      if (!matchesMonthFilter(v.postedDate, monthFilter)) return;
      if (transactionFilter !== 'all' && v.transactionType !== transactionFilter) return;
      if (
        !matchesPaymentFilter(v.paymentTags, paymentFilter, {
          summaryText: v.paymentConditionSummary,
        })
      ) {
        return;
      }
      const score = scoreExactSearchMatch(q, {
        primaryTitles: [`${v.make} ${v.model}`, v.title, String(v.year)],
        locations: [v.district, v.khoroo, v.locationNote],
        codesAndPhones: [v.adCode, v.contactPhone],
        metaTags: ['Автомашин', v.category, v.engineType, v.transmission, v.transactionType, ...v.paymentTags],
      });
      if (score > 0) {
        hits.push({
          id: `search-veh-${v.id}`,
          sectorKey: 'vehicles',
          sectorLabel: 'Автомашин',
          title: `${v.make} ${v.model} (${v.year})`,
          subtitle: v.title,
          district: v.district,
          khoroo: v.khoroo,
          transactionType: v.transactionType,
          priceLabel:
            v.transactionType === 'Худалдах'
              ? `${(v.priceMnt / 1_000_000).toFixed(1)} сая ₮`
              : `${v.priceMnt.toLocaleString()} ₮/${v.leaseUnit || 'өдөр'}`,
          paymentSummary: v.paymentConditionSummary,
          contactPhone: v.contactPhone,
          phoneOperator: v.phoneOperator,
          sourceUrl: v.sourceUrl,
          score,
        });
      }
    });

    hits.sort((a, b) => b.score - a.score);
    return hits;
  }, [
    searchQuery,
    monthAdjustedTowers,
    residentialListings,
    parkingListings,
    realEstateListings,
    vehicleListings,
    districtFilter,
    khorooFilter,
    monthFilter,
    transactionFilter,
    paymentFilter,
  ]);

  const hasActiveFilterOrSearch =
    districtFilter !== 'Бүх дүүрэг' ||
    khorooFilter !== 'Бүх хороо' ||
    monthFilter !== 'all' ||
    propertyTypeFilter !== 'all' ||
    reCategoryFilter !== 'all' ||
    transactionFilter !== 'all' ||
    zoneFilter !== 'Бүх бүсчлэл' ||
    paymentFilter !== 'Бүх нөхцөл' ||
    searchQuery.trim().length > 0;

  // Evaluate exact cross-sector matches for linked auto-routing on filter/search changes
  const evaluateSectorCounts = (
    nextDistrict: string,
    nextKhoroo: string,
    nextPayment: string,
    nextQuery: string,
    nextReCat: string,
    nextTx: TransactionFilter = transactionFilter,
    nextMonth: string = monthFilter
  ) => {
    const officeMatches = deduplicateByKeys(monthAdjustedTowers, (t) => [
      `id:${t.id}`,
      `name:${t.name}`,
    ]).filter((tower) => {
      if (!matchesDistrictAndKhoroo(tower.district, tower.khoroo, nextDistrict, nextKhoroo)) {
        return false;
      }
      if (
        !matchesPaymentFilter([], nextPayment, {
          bankLoanAvailable: tower.paymentTerms.bankLoanAvailable,
          installmentAvailable: tower.paymentTerms.installmentAvailable,
          barterAllowed: tower.paymentTerms.barterAllowed,
          summaryText: `${tower.paymentTerms.installmentDetails} ${tower.detailedDescription}`,
        })
      ) {
        return false;
      }
      return (
        scoreExactSearchMatch(nextQuery, {
          primaryTitles: [tower.name, tower.nameMn],
          locations: [tower.district, tower.khoroo, tower.zone, tower.proximityToSbd1Khoroo],
          codesAndPhones: [
            tower.exactSaleAdCode || '',
            tower.exactLeaseAdCode || '',
            ...tower.contacts.map((c) => c.phone),
          ],
          metaTags: [tower.grade, 'Оффис'],
        }) > 0
      );
    });

    const resMatches = deduplicateByKeys(residentialListings, (r) => [`id:${r.id}`]).filter(
      (item) =>
        matchesDistrictAndKhoroo(item.district, item.khoroo, nextDistrict, nextKhoroo) &&
        matchesMonthFilter(item.postedDate, nextMonth) &&
        (nextTx === 'all' || item.transactionType === nextTx) &&
        matchesPaymentFilter(item.paymentTags, nextPayment, {
          summaryText: item.paymentConditionSummary,
        }) &&
        scoreExactSearchMatch(nextQuery, {
          primaryTitles: [item.projectName, item.title, `${item.rooms} өрөө`],
          locations: [item.district, item.khoroo, item.locationNote],
          codesAndPhones: [item.adCode, item.contactPhone],
          metaTags: ['Орон сууц', item.transactionType, item.floor, ...item.paymentTags],
        }) > 0
    );

    const parkMatches = deduplicateByKeys(parkingListings, (p) => [`id:${p.id}`]).filter(
      (item) =>
        matchesDistrictAndKhoroo(item.district, item.khoroo, nextDistrict, nextKhoroo) &&
        matchesMonthFilter(item.postedDate, nextMonth) &&
        (nextTx === 'all' || item.transactionType === nextTx) &&
        matchesPaymentFilter(item.paymentTags, nextPayment, {
          summaryText: item.paymentConditionSummary,
        }) &&
        scoreExactSearchMatch(nextQuery, {
          primaryTitles: [item.projectName, item.title, item.category],
          locations: [item.district, item.khoroo, item.locationNote],
          codesAndPhones: [item.adCode, item.contactPhone],
          metaTags: ['Дулаан зогсоол', 'Гараж', item.level, item.transactionType, ...item.paymentTags],
        }) > 0
    );

    const reMatches = deduplicateByKeys(realEstateListings, (r) => [`id:${r.id}`]).filter(
      (item) =>
        matchesDistrictAndKhoroo(item.district, item.khoroo, nextDistrict, nextKhoroo) &&
        matchesMonthFilter(item.postedDate, nextMonth) &&
        (nextReCat === 'all' || item.category === nextReCat) &&
        (nextTx === 'all' || item.transactionType === nextTx) &&
        matchesPaymentFilter(item.paymentTags, nextPayment, {
          summaryText: item.paymentConditionSummary,
        }) &&
        scoreExactSearchMatch(nextQuery, {
          primaryTitles: [item.projectName, item.title, item.category],
          locations: [item.district, item.khoroo, item.locationNote],
          codesAndPhones: [item.adCode, item.contactPhone],
          metaTags: ['Үл хөдлөх хөрөнгө', item.transactionType, ...item.paymentTags],
        }) > 0
    );

    const vehMatches = deduplicateByKeys(vehicleListings, (v) => [`id:${v.id}`]).filter(
      (item) =>
        matchesDistrictAndKhoroo(item.district, item.khoroo, nextDistrict, nextKhoroo) &&
        matchesMonthFilter(item.postedDate, nextMonth) &&
        (nextTx === 'all' || item.transactionType === nextTx) &&
        matchesPaymentFilter(item.paymentTags, nextPayment, {
          summaryText: item.paymentConditionSummary,
        }) &&
        scoreExactSearchMatch(nextQuery, {
          primaryTitles: [`${item.make} ${item.model}`, item.title, String(item.year)],
          locations: [item.district, item.khoroo, item.locationNote],
          codesAndPhones: [item.adCode, item.contactPhone],
          metaTags: ['Автомашин', item.category, item.engineType, item.transmission, item.transactionType, ...item.paymentTags],
        }) > 0
    );

    return { officeMatches, resMatches, parkMatches, reMatches, vehMatches };
  };

  const syncSectorIfEmpty = (
    nextDistrict: string,
    nextKhoroo: string,
    nextPayment: string,
    nextQuery: string,
    preferLocationsOnMulti = false,
    nextTx: TransactionFilter = transactionFilter,
    nextMonth: string = monthFilter
  ) => {
    if (activeSector === 'locations') return;
    const { officeMatches, resMatches, parkMatches, reMatches, vehMatches } = evaluateSectorCounts(
      nextDistrict,
      nextKhoroo,
      nextPayment,
      nextQuery,
      'all',
      nextTx,
      nextMonth
    );

    const countMap: Record<'office' | 'residential' | 'parking' | 'real-estate' | 'vehicles', number> = {
      office: officeMatches.length,
      residential: resMatches.length,
      parking: parkMatches.length,
      'real-estate': reMatches.length,
      vehicles: vehMatches.length,
    };

    const currentCount =
      activeSector === 'real-estate' && reCategoryFilter !== 'all'
        ? reMatches.filter((r) => r.category === reCategoryFilter).length
        : countMap[activeSector];
    if (currentCount > 0) return;

    const nonEmptySectors = (Object.entries(countMap) as Array<[MarketSector, number]>).filter(
      ([, count]) => count > 0
    );
    if (nonEmptySectors.length === 0) return;

    if (preferLocationsOnMulti && nonEmptySectors.length > 1) {
      setActiveSector('locations');
      setPropertyTypeFilter('all');
      setReCategoryFilter('all');
      setZoneFilter('Бүх бүсчлэл');
      return;
    }

    nonEmptySectors.sort((a, b) => b[1] - a[1]);
    const bestSector = nonEmptySectors[0][0];
    setActiveSector(bestSector);
    setZoneFilter('Бүх бүсчлэл');

    if (bestSector === 'real-estate') {
      const distinctCategories = Array.from(new Set(reMatches.map((r) => r.category)));
      if (distinctCategories.length === 1) {
        const cat = distinctCategories[0];
        setReCategoryFilter(cat);
        setPropertyTypeFilter(`real-estate:${cat}` as PropertyTypeFilter);
      } else {
        setReCategoryFilter('all');
        setPropertyTypeFilter('real-estate:all');
      }
    } else {
      setReCategoryFilter('all');
      setPropertyTypeFilter(bestSector as PropertyTypeFilter);
    }
  };

  const handleChangeSector = (sector: MarketSector) => {
    setActiveSector(sector);
    if (sector !== 'office') {
      setZoneFilter('Бүх бүсчлэл');
    }
    if (sector === 'office') {
      setPropertyTypeFilter('office');
      setReCategoryFilter('all');
    } else if (sector === 'residential') {
      setPropertyTypeFilter('residential');
      setReCategoryFilter('all');
    } else if (sector === 'parking') {
      setPropertyTypeFilter('parking');
      setReCategoryFilter('all');
    } else if (sector === 'vehicles') {
      setPropertyTypeFilter('vehicles');
      setReCategoryFilter('all');
    } else if (sector === 'real-estate') {
      setPropertyTypeFilter(
        reCategoryFilter === 'all'
          ? 'real-estate:all'
          : (`real-estate:${reCategoryFilter}` as PropertyTypeFilter)
      );
    } else {
      setPropertyTypeFilter('all');
      setReCategoryFilter('all');
    }
  };

  const handlePropertyTypeChange = (nextType: PropertyTypeFilter) => {
    setPropertyTypeFilter(nextType);
    if (nextType.startsWith('real-estate:')) {
      const cat = nextType.replace('real-estate:', '');
      setReCategoryFilter(cat);
      if (activeSector !== 'locations') {
        setActiveSector('real-estate');
        setZoneFilter('Бүх бүсчлэл');
      }
    } else {
      setReCategoryFilter('all');
      if (nextType !== 'all' && activeSector !== 'locations') {
        setActiveSector(nextType as MarketSector);
        if (nextType !== 'office') {
          setZoneFilter('Бүх бүсчлэл');
        }
      }
    }
  };

  const handleReCategoryChange = (cat: string) => {
    setReCategoryFilter(cat);
    setPropertyTypeFilter(
      cat === 'all'
        ? 'real-estate:all'
        : (`real-estate:${cat}` as PropertyTypeFilter)
    );
  };

  const handleTransactionChange = (nextTx: TransactionFilter) => {
    setTransactionFilter(nextTx);
    if (nextTx === 'Худалдах') setCategoryMode('sale');
    else if (nextTx === 'Түрээслэх') setCategoryMode('lease');
    else setCategoryMode('both');
    syncSectorIfEmpty(districtFilter, khorooFilter, paymentFilter, searchQuery, false, nextTx);
  };

  const handleDistrictChange = (nextDistrict: string) => {
    setDistrictFilter(nextDistrict);
    setKhorooFilter('Бүх хороо');
    setZoneFilter('Бүх бүсчлэл');
    syncSectorIfEmpty(nextDistrict, 'Бүх хороо', paymentFilter, searchQuery, true);
  };

  const handleKhorooChange = (nextKhoroo: string) => {
    setKhorooFilter(nextKhoroo);
    syncSectorIfEmpty(districtFilter, nextKhoroo, paymentFilter, searchQuery, true);
  };

  const handlePaymentChange = (nextPayment: string) => {
    setPaymentFilter(nextPayment);
    syncSectorIfEmpty(districtFilter, khorooFilter, nextPayment, searchQuery, false);
  };

  const handleSearchChange = (nextQuery: string) => {
    setSearchQuery(nextQuery);
    setCrossSearchTypeFilter('all');
    if (nextQuery.trim()) {
      syncSectorIfEmpty(districtFilter, khorooFilter, paymentFilter, nextQuery, false);
    }
  };

  const handleMonthChange = (nextMonth: string) => {
    setMonthFilter(nextMonth);
    if (nextMonth !== 'all') {
      const matchingSnap = dailySnapshots.find((s) => s.date.startsWith(nextMonth));
      if (matchingSnap) {
        setSelectedSnapshotDate(matchingSnap.date);
      }
    }
    syncSectorIfEmpty(
      districtFilter,
      khorooFilter,
      paymentFilter,
      searchQuery,
      false,
      transactionFilter,
      nextMonth
    );
  };

  const handleResetFilters = () => {
    setDistrictFilter('Бүх дүүрэг');
    setKhorooFilter('Бүх хороо');
    setMonthFilter('all');
    setPropertyTypeFilter('all');
    setReCategoryFilter('all');
    setTransactionFilter('all');
    setZoneFilter('Бүх бүсчлэл');
    setPaymentFilter('Бүх нөхцөл');
    setSearchQuery('');
    setCrossSearchTypeFilter('all');
  };

  // Summary metrics including dedicated Downtown (Хотын төв: СБД 1-р хороо & ЧД) Office Average Price
  const summaryStats = useMemo(() => {
    const count = filteredTowers.length || 1;
    const avgSaleComp =
      filteredTowers.reduce((acc, t) => acc + t.comparisonPriceMlnMnt, 0) / count;
    const avgLease =
      filteredTowers.reduce((acc, t) => acc + t.leaseAvgPriceMnt, 0) / count;
    const totalRemSale = filteredTowers.reduce(
      (acc, t) => acc + t.inventory.remainingSaleAreaSqm,
      0
    );
    const totalRemLease = filteredTowers.reduce(
      (acc, t) => acc + t.inventory.remainingLeaseAreaSqm,
      0
    );
    const avgOccMin = Math.round(
      filteredTowers.reduce((acc, t) => acc + t.inventory.occupancyRateMinPct, 0) / count
    );
    const avgOccMax = Math.round(
      filteredTowers.reduce((acc, t) => acc + t.inventory.occupancyRateMaxPct, 0) / count
    );

    // Dedicated Downtown (СБД 1-р хороо & Чингэлтэй дүүрэг) Office Average Price
    const downtownTowers = monthAdjustedTowers.filter(
      (t) => t.district === 'Сүхбаатар дүүрэг' || t.district === 'Чингэлтэй дүүрэг'
    );
    const dtCount = downtownTowers.length || 1;
    const downtownAvgSaleMln =
      downtownTowers.reduce((acc, t) => acc + t.comparisonPriceMlnMnt, 0) / dtCount;
    const downtownSaleMinMln =
      downtownTowers.reduce((acc, t) => acc + t.salePriceMinMlnMnt, 0) / dtCount;
    const downtownSaleMaxMln =
      downtownTowers.reduce((acc, t) => acc + t.salePriceMaxMlnMnt, 0) / dtCount;
    const downtownAvgLeaseMnt = Math.round(
      downtownTowers.reduce((acc, t) => acc + t.leaseAvgPriceMnt, 0) / dtCount
    );

    const pureOfficeSaleListings = filteredListings.filter(
      (l) =>
        l.transactionType === 'Худалдах' &&
        (l.spaceType || 'Оффисын талбай') === 'Оффисын талбай'
    );
    const serviceSaleListings = filteredListings.filter(
      (l) => l.transactionType === 'Худалдах' && l.spaceType === 'Үйлчилгээний талбай'
    );
    const pureOfficeSaleAvgMln =
      pureOfficeSaleListings.length > 0
        ? pureOfficeSaleListings.reduce((s, l) => s + l.pricePerSqmMnt, 0) /
          pureOfficeSaleListings.length /
          1_000_000
        : downtownAvgSaleMln;
    const serviceSaleAvgMln =
      serviceSaleListings.length > 0
        ? serviceSaleListings.reduce((s, l) => s + l.pricePerSqmMnt, 0) /
          serviceSaleListings.length /
          1_000_000
        : 17.33;

    return {
      avgSaleComp,
      avgLease,
      totalRemSale,
      totalRemLease,
      avgOccMin,
      avgOccMax,
      downtownCount: downtownTowers.length,
      downtownAvgSaleMln,
      downtownSaleMinMln,
      downtownSaleMaxMln,
      downtownAvgLeaseMnt,
      pureOfficeSaleAvgMln,
      serviceSaleAvgMln,
    };
  }, [filteredTowers, monthAdjustedTowers, filteredListings]);

  const handleTriggerLiveRefresh = async () => {
    setIsRefreshing(true);
    setGeminiQuotaNotice(null);
    try {
      const response = await fetch('/api/market/refresh', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          districtFilter,
          towerNames: filteredTowers.map((t) => t.name),
        }),
      });
      const data = await response.json();
      if (data?.success) {
        setLiveSummaryText(data.summaryText);
        setLiveSources(data.sources || []);
        if (data.quotaExceeded && data.quotaNotice) {
          setGeminiQuotaNotice(data.quotaNotice);
        }
        if (Array.isArray(data.snapshots) && data.snapshots.length > 0) {
          setDailySnapshots(data.snapshots);
          setSelectedSnapshotDate(data.snapshots[0].date);
        }
        const nowStr =
          data.snapshot?.syncedAt || new Date().toISOString().slice(0, 16).replace('T', ' ');
        setLastSyncTime(nowStr);
      }
    } catch {
      // ignore transient network errors
    } finally {
      setIsRefreshing(false);
    }
  };

  const handleFetchUneguiLive = async () => {
    if (isFetchingUnegui) return;
    setIsFetchingUnegui(true);
    setUneguiFetchNotice(null);
    try {
      const response = await fetch('/api/unegui/fetch', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          sector: activeSector,
          propertyTypeFilter,
          transactionFilter,
          districtFilter,
          khorooFilter,
          searchQuery,
        }),
      });
      const data = await response.json();
      if (!response.ok || !data?.success) {
        setUneguiFetchNotice({
          type: 'error',
          text:
            data?.error ||
            'Unegui.mn сайтаас шууд мэдээлэл татахад алдаа гарлаа.',
        });
        return;
      }

      const fetchedRes = Array.isArray(data.residential) ? (data.residential as ResidentialListing[]) : [];
      const fetchedPark = Array.isArray(data.parking) ? (data.parking as ParkingListing[]) : [];
      const fetchedRe = Array.isArray(data.realEstate) ? (data.realEstate as RealEstateListing[]) : [];
      const fetchedVeh = Array.isArray(data.vehicles) ? (data.vehicles as VehicleListing[]) : [];

      if (fetchedRes.length > 0) {
        setResidentialListings((prev) =>
          deduplicateByKeys([...fetchedRes, ...prev], (item) => [
            `id:${item.id}`,
            `sig:${item.adCode}|${item.transactionType}|${item.areaSqm}|${item.contactPhone}|${item.title}`,
          ])
        );
      }
      if (fetchedPark.length > 0) {
        setParkingListings((prev) =>
          deduplicateByKeys([...fetchedPark, ...prev], (item) => [
            `id:${item.id}`,
            `sig:${item.adCode}|${item.transactionType}|${item.areaSqm}|${item.contactPhone}|${item.title}`,
          ])
        );
      }
      if (fetchedRe.length > 0) {
        setRealEstateListings((prev) =>
          deduplicateByKeys([...fetchedRe, ...prev], (item) => [
            `id:${item.id}`,
            `sig:${item.adCode}|${item.transactionType}|${item.areaSqm}|${item.contactPhone}|${item.title}`,
          ])
        );
      }
      if (fetchedVeh.length > 0) {
        setVehicleListings((prev) =>
          deduplicateByKeys([...fetchedVeh, ...prev], (item) => [
            `id:${item.id}`,
            `sig:${item.adCode}|${item.transactionType}|${item.make}|${item.model}|${item.year}|${item.contactPhone}`,
          ])
        );
      }

      if (data.fetchedAt) {
        setLastSyncTime(data.fetchedAt);
      }

      // Auto-route to the matching sector if current sector received 0 of the fetched records
      if (activeSector !== 'locations') {
        if (fetchedVeh.length > 0 && fetchedRes.length === 0 && fetchedPark.length === 0 && fetchedRe.length === 0) {
          setActiveSector('vehicles');
        } else if (fetchedPark.length > 0 && fetchedRes.length === 0 && fetchedRe.length === 0 && fetchedVeh.length === 0) {
          setActiveSector('parking');
        } else if (fetchedRe.length > 0 && fetchedRes.length === 0 && fetchedPark.length === 0 && fetchedVeh.length === 0) {
          setActiveSector('real-estate');
        } else if (fetchedRes.length > 0 && fetchedPark.length === 0 && fetchedRe.length === 0 && fetchedVeh.length === 0) {
          setActiveSector('residential');
        }
      }

      setUneguiFetchNotice({
        type: 'success',
        text:
          data.totalFetched > 0
            ? `Unegui.mn-ээс ${data.totalFetched} шинэ зар шууд татаж жагсаалтад нэмлээ (${districtFilter} · ${khorooFilter}).`
            : `Unegui.mn эх сурвалжтай холбогдсон боловч яг энэ нарийвчилсан шүүлтүүрээр шинэ зар нэмэгдсэнгүй.`,
        sources: Array.isArray(data.sources) ? data.sources : [],
      });
    } catch {
      setUneguiFetchNotice({
        type: 'error',
        text: 'Сервертэй холбогдож Unegui.mn-ээс мэдээлэл татахад алдаа гарлаа.',
      });
    } finally {
      setIsFetchingUnegui(false);
    }
  };

  const handleUpdateSchedule = async (enabled: boolean, time: string) => {
    setAutoSyncEnabled(enabled);
    setScheduleTime(time);
    try {
      const res = await fetch('/api/market/configure-schedule', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          autoSyncEnabled: enabled,
          scheduleTime: time,
        }),
      });
      const data = await res.json();
      if (data?.success) {
        setAutoSyncEnabled(Boolean(data.autoSyncEnabled));
        setScheduleTime(data.scheduleTime);
      }
    } catch {
      // ignore
    }
  };

  const handleSaveTowerPrices = (towerId: string) => {
    setTowers((prev) =>
      prev.map((t) =>
        t.id === towerId
          ? {
              ...t,
              comparisonPriceMlnMnt: editCompPrice,
              salePriceMinMlnMnt: Math.min(editMinPrice, editMaxPrice),
              salePriceMaxMlnMnt: Math.max(editMinPrice, editMaxPrice),
              lastUpdated: new Date().toISOString().slice(0, 16).replace('T', ' '),
            }
          : t
      )
    );
    setEditingPriceTowerId(null);
  };

  const handleUpdateTowerInventory = (
    towerId: string,
    updates: {
      remainingSaleAreaSqm: number;
      remainingLeaseAreaSqm: number;
      occupancyRateMinPct: number;
      occupancyRateMaxPct: number;
      remainingUnitsCount: number;
    }
  ) => {
    setTowers((prev) =>
      prev.map((t) =>
        t.id === towerId
          ? {
              ...t,
              inventory: {
                ...t.inventory,
                ...updates,
                occupancyRateAvgPct: Math.round(
                  (updates.occupancyRateMinPct + updates.occupancyRateMaxPct) / 2
                ),
              },
              lastUpdated: new Date().toISOString().slice(0, 16).replace('T', ' '),
            }
          : t
      )
    );
  };

  const handleAddListing = (newListing: MarketListing) => {
    setListings((prev) =>
      deduplicateByKeys([newListing, ...prev], (lst) => [
        `id:${lst.id}`,
        `sig:${lst.uneguiAdId}|${lst.transactionType}|${lst.spaceType}|${lst.areaSqm}|${lst.contactPhone}`,
      ])
    );
  };

  const handleUpdateListingPhone = (listingId: string, newPhone: string) => {
    setListings((prev) =>
      prev.map((l) =>
        l.id === listingId
          ? {
              ...l,
              contactPhone: newPhone,
              phoneVerified: true,
              phoneVerifiedAt: new Date().toISOString().slice(0, 16).replace('T', ' '),
            }
          : l
      )
    );
  };

  // CSV Export Handler (Supports Active Sector + District/Khoroo + Month Filters)
  const handleDownloadCsvReport = () => {
    const today = new Date().toISOString().slice(0, 10);
    const monthSuffix = monthFilter === 'all' ? 'AllMonths' : monthFilter;
    let headers: string[] = [];
    let rows: Array<Array<string | number>> = [];
    let filename = `UB_Market_Survey_${activeSector}_${monthSuffix}_${today}.csv`;

    if (activeSector === 'office') {
      headers = [
        'Төслийн нэр',
        'Дүүрэг',
        'Хороо',
        'Харьцуулалтын үнэ (сая ₮/м2)',
        'Худалдах үнийн интервал (сая ₮/м2)',
        'Үндсэн үнэ (сая ₮/м2)',
        'Түрээсийн үнэ (₮/м2)',
        'Дүүргэлтийн хувь (%)',
        'Худалдах үлдэгдэл талбай (м2)',
        'Түрээслэх сул талбай (м2)',
        'Төлбөрийн нөхцөл',
        'Баталгаажсан утас',
        'Дэлгэрэнгүй тайлбар',
      ];
      rows = filteredTowers.map((t) => [
        `"${t.name} (${t.nameMn})"`,
        `"${t.district}"`,
        `"${t.khoroo}"`,
        t.comparisonPriceMlnMnt.toFixed(1),
        `"${t.salePriceMinMlnMnt.toFixed(1)} - ${t.salePriceMaxMlnMnt.toFixed(1)}"`,
        t.baseAskingPriceMlnMnt.toFixed(1),
        `"${t.leasePriceMinMnt} - ${t.leasePriceMaxMnt}"`,
        `"${t.inventory.occupancyRateMinPct}% - ${t.inventory.occupancyRateMaxPct}%"`,
        t.inventory.remainingSaleAreaSqm,
        t.inventory.remainingLeaseAreaSqm,
        `"${t.paymentTerms.cashDiscountNote} | Зээл: ${t.paymentTerms.bankInterestMonthly}"`,
        `"${t.contacts.map((c) => c.phone).join(', ')}"`,
        `"${t.detailedDescription.replace(/"/g, '""')}"`,
      ]);
      filename = `UB_Office_Market_Survey_${monthSuffix}_${today}.csv`;
    } else if (activeSector === 'residential') {
      headers = ['Дүүрэг', 'Хороо', 'Ангилал', 'Өрөө', 'Хотхон ба Гарчиг', 'Талбай (м2)', 'Үнэ', 'Төлбөрийн нөхцөл', 'Баталгаажсан утас'];
      rows = filteredResidentialGlobal.map((r) => [
        `"${r.district}"`,
        `"${r.khoroo}"`,
        `"${r.transactionType}"`,
        `${r.rooms} өрөө`,
        `"${r.title.replace(/"/g, '""')}"`,
        r.areaSqm,
        `"${r.transactionType === 'Худалдах' ? `${(r.pricePerSqmMnt / 1_000_000).toFixed(2)} сая ₮/м2` : `${(r.totalPriceMnt / 1_000_000).toFixed(2)} сая ₮/сар`}"`,
        `"${r.paymentConditionSummary.replace(/"/g, '""')}"`,
        `"${r.contactPhone} (${r.phoneOperator})"`,
      ]);
    } else if (activeSector === 'parking') {
      headers = ['Дүүрэг', 'Хороо', 'Ангилал', 'Төрөл', 'Хотхон ба Гарчиг', 'Талбай (м2)', 'Давхар', 'Үнэ', 'Төлбөрийн нөхцөл', 'Баталгаажсан утас'];
      rows = filteredParkingGlobal.map((p) => [
        `"${p.district}"`,
        `"${p.khoroo}"`,
        `"${p.transactionType}"`,
        `"${p.category}"`,
        `"${p.projectName} — ${p.title.replace(/"/g, '""')}"`,
        p.areaSqm,
        `"${p.level}"`,
        `"${p.transactionType === 'Худалдах' ? `${(p.priceMnt / 1_000_000).toFixed(1)} сая ₮` : `${p.priceMnt.toLocaleString()} ₮/сар`}"`,
        `"${p.paymentConditionSummary.replace(/"/g, '""')}"`,
        `"${p.contactPhone} (${p.phoneOperator})"`,
      ]);
    } else if (activeSector === 'real-estate') {
      headers = ['Дүүрэг', 'Хороо', 'Төрөл', 'Ангилал', 'Гарчиг', 'Хэмжээ (м2)', 'Нийт үнэ', 'Төлбөрийн нөхцөл', 'Баталгаажсан утас'];
      rows = filteredRealEstateGlobal.map((r) => [
        `"${r.district}"`,
        `"${r.khoroo}"`,
        `"${r.category}"`,
        `"${r.transactionType}"`,
        `"${r.title.replace(/"/g, '""')}"`,
        r.areaSqm,
        `"${r.totalPriceMnt.toLocaleString()} ₮"`,
        `"${r.paymentConditionSummary.replace(/"/g, '""')}"`,
        `"${r.contactPhone} (${r.phoneOperator})"`,
      ]);
    } else if (activeSector === 'vehicles') {
      headers = ['Дүүрэг', 'Хороо', 'Ангилал', 'Загвар', 'Он', 'Хөдөлгүүр', 'Үнэ', 'Лизинг / Нөхцөл', 'Баталгаажсан утас'];
      rows = filteredVehiclesGlobal.map((v) => [
        `"${v.district}"`,
        `"${v.khoroo}"`,
        `"${v.transactionType}"`,
        `"${v.make} ${v.model}"`,
        v.year,
        `"${v.engineType} ${v.engineCc}"`,
        `"${v.priceMnt.toLocaleString()} ₮"`,
        `"${v.paymentConditionSummary.replace(/"/g, '""')}"`,
        `"${v.contactPhone} (${v.phoneOperator})"`,
      ]);
    } else {
      headers = ['Салбар', 'Дүүрэг', 'Хороо', 'Ангилал', 'Нэр / Гарчиг', 'Үнэ', 'Төлбөрийн нөхцөл', 'Баталгаажсан утас'];
      rows = [
        ...filteredTowers.map((t) => [
          '"Оффис талбай"',
          `"${t.district}"`,
          `"${t.khoroo}"`,
          '"Худалдах"',
          `"${t.name}"`,
          `"${t.comparisonPriceMlnMnt.toFixed(1)} сая ₮/м2"`,
          `"${t.paymentTerms.cashDiscountNote.replace(/"/g, '""')}"`,
          `"${t.contacts[0]?.phone || '7712-1188'}"`,
        ]),
        ...filteredResidentialGlobal.map((r) => [
          '"Орон сууц"',
          `"${r.district}"`,
          `"${r.khoroo}"`,
          `"${r.transactionType}"`,
          `"${r.projectName} (${r.rooms} өрөө)"`,
          `"${(r.totalPriceMnt / 1_000_000).toFixed(1)} сая ₮"`,
          `"${r.paymentConditionSummary.replace(/"/g, '""')}"`,
          `"${r.contactPhone} (${r.phoneOperator})"`,
        ]),
        ...filteredParkingGlobal.map((p) => [
          '"Дулаан зогсоол"',
          `"${p.district}"`,
          `"${p.khoroo}"`,
          `"${p.transactionType}"`,
          `"${p.projectName} (${p.category})"`,
          `"${p.transactionType === 'Худалдах' ? `${(p.priceMnt / 1_000_000).toFixed(1)} сая ₮` : `${p.priceMnt.toLocaleString()} ₮/сар`}"`,
          `"${p.paymentConditionSummary.replace(/"/g, '""')}"`,
          `"${p.contactPhone} (${p.phoneOperator})"`,
        ]),
        ...filteredRealEstateGlobal.map((re) => [
          '"Үл хөдлөх хөрөнгө"',
          `"${re.district}"`,
          `"${re.khoroo}"`,
          `"${re.transactionType}"`,
          `"${re.projectName} (${re.category})"`,
          `"${(re.totalPriceMnt / 1_000_000).toFixed(0)} сая ₮"`,
          `"${re.paymentConditionSummary.replace(/"/g, '""')}"`,
          `"${re.contactPhone} (${re.phoneOperator})"`,
        ]),
        ...filteredVehiclesGlobal.map((v) => [
          '"Автомашин"',
          `"${v.district}"`,
          `"${v.khoroo}"`,
          `"${v.transactionType}"`,
          `"${v.make} ${v.model} (${v.year})"`,
          `"${v.priceMnt.toLocaleString()} ₮"`,
          `"${v.paymentConditionSummary.replace(/"/g, '""')}"`,
          `"${v.contactPhone} (${v.phoneOperator})"`,
        ]),
      ];
    }

    const csvContent =
      '\uFEFF' + [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', filename);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  // PDF Export Handler (Supports Active Sector + All Active Filters & Monthly Aggregation)
  const handleDownloadPdfReport = async () => {
    if (isGeneratingPdf) return;
    setIsGeneratingPdf(true);
    const monthLabel = formatMongolianMonthLabel(monthFilter);
    try {
      if (activeSector === 'office') {
        await downloadOfficeMarketPdfReport({
          towers: filteredTowers,
          listings: filteredListings,
          lastSyncTime,
          districtFilter: `${districtFilter} · ${khorooFilter} · ${monthLabel}`,
        });
      } else if (activeSector === 'residential') {
        const rows = filteredResidentialGlobal.map((r) => ({
          location: `${r.district} · ${r.khoroo}`,
          category: `${r.transactionType} · ${r.rooms} өрөө`,
          title: `${r.projectName} — ${r.title}`,
          price:
            r.transactionType === 'Худалдах'
              ? `${(r.pricePerSqmMnt / 1_000_000).toFixed(2)} сая ₮/м²`
              : `${(r.totalPriceMnt / 1_000_000).toFixed(2)} сая ₮/сар`,
          payment: r.paymentConditionSummary,
          phone: `${r.contactPhone}`,
        }));
        downloadGenericSectorPdfReport({
          reportTitle: 'Орон Сууцны Худалдах & Түрээслэх Зах Зээлийн Судалгаа (PDF)',
          subtitle: `Шүүлтүүр: ${districtFilter} · ${khorooFilter} · Хугацаа: ${monthLabel} · Шинэчлэгдсэн: ${lastSyncTime}`,
          filePrefix: 'UB_Residential_Survey',
          rows,
        });
      } else if (activeSector === 'parking') {
        const rows = filteredParkingGlobal.map((p) => ({
          location: `${p.district} · ${p.khoroo}`,
          category: `${p.transactionType} · ${p.category}`,
          title: `${p.projectName} (${p.level}) — ${p.title}`,
          price:
            p.transactionType === 'Худалдах'
              ? `${(p.priceMnt / 1_000_000).toFixed(1)} сая ₮`
              : `${p.priceMnt.toLocaleString()} ₮/сар`,
          payment: p.paymentConditionSummary,
          phone: `${p.contactPhone}`,
        }));
        downloadGenericSectorPdfReport({
          reportTitle: 'Дулаан Зогсоол & Гаражийн Зах Зээлийн Судалгаа (PDF)',
          subtitle: `Шүүлтүүр: ${districtFilter} · ${khorooFilter} · Хугацаа: ${monthLabel} · Шинэчлэгдсэн: ${lastSyncTime}`,
          filePrefix: 'UB_Parking_Market_Survey',
          rows,
        });
      } else if (activeSector === 'real-estate') {
        const rows = filteredRealEstateGlobal.map((r) => ({
          location: `${r.district} · ${r.khoroo}`,
          category: `${r.transactionType} · ${r.category}`,
          title: `${r.projectName} — ${r.title}`,
          price:
            r.transactionType === 'Худалдах'
              ? `${(r.totalPriceMnt / 1_000_000).toFixed(0)} сая ₮`
              : `${(r.totalPriceMnt / 1_000_000).toFixed(1)} сая ₮/сар`,
          payment: r.paymentConditionSummary,
          phone: `${r.contactPhone}`,
        }));
        downloadGenericSectorPdfReport({
          reportTitle: 'Үл Хөдлөх Хөрөнгийн Зах Зээлийн Судалгаа (PDF)',
          subtitle: `Шүүлтүүр: ${districtFilter} · ${khorooFilter} · Хугацаа: ${monthLabel} · Шинэчлэгдсэн: ${lastSyncTime}`,
          filePrefix: 'UB_RealEstate_Survey',
          rows,
        });
      } else if (activeSector === 'vehicles') {
        const rows = filteredVehiclesGlobal.map((v) => ({
          location: `${v.district} · ${v.khoroo}`,
          category: `${v.transactionType} · ${v.category}`,
          title: `${v.make} ${v.model} (${v.year}) — ${v.engineType}`,
          price:
            v.transactionType === 'Худалдах'
              ? `${(v.priceMnt / 1_000_000).toFixed(1)} сая ₮`
              : `${v.priceMnt.toLocaleString()} ₮/${v.leaseUnit || 'өдөр'}`,
          payment: v.paymentConditionSummary,
          phone: `${v.contactPhone}`,
        }));
        downloadGenericSectorPdfReport({
          reportTitle: 'Автомашины Зах Зээл & Лизингийн Судалгаа (PDF)',
          subtitle: `Шүүлтүүр: ${districtFilter} · ${khorooFilter} · Хугацаа: ${monthLabel} · Шинэчлэгдсэн: ${lastSyncTime}`,
          filePrefix: 'UB_Vehicle_Market_Survey',
          rows,
        });
      } else {
        const rows = [
          ...filteredTowers.map((t) => ({
            location: `${t.district} · ${t.khoroo}`,
            category: 'Оффис талбай',
            title: t.name,
            price: `${t.comparisonPriceMlnMnt.toFixed(1)} сая ₮/м²`,
            payment: t.paymentTerms.cashDiscountNote,
            phone: t.contacts[0]?.phone || '7712-1188',
          })),
          ...filteredResidentialGlobal.map((r) => ({
            location: `${r.district} · ${r.khoroo}`,
            category: `Орон сууц (${r.transactionType})`,
            title: `${r.projectName} (${r.rooms} өрөө)`,
            price: `${(r.totalPriceMnt / 1_000_000).toFixed(1)} сая ₮`,
            payment: r.paymentConditionSummary,
            phone: r.contactPhone,
          })),
          ...filteredParkingGlobal.map((p) => ({
            location: `${p.district} · ${p.khoroo}`,
            category: `Дулаан зогсоол (${p.transactionType})`,
            title: `${p.projectName} (${p.level})`,
            price:
              p.transactionType === 'Худалдах'
                ? `${(p.priceMnt / 1_000_000).toFixed(1)} сая ₮`
                : `${p.priceMnt.toLocaleString()} ₮/сар`,
            payment: p.paymentConditionSummary,
            phone: p.contactPhone,
          })),
          ...filteredRealEstateGlobal.map((re) => ({
            location: `${re.district} · ${re.khoroo}`,
            category: `Үл хөдлөх (${re.category})`,
            title: re.projectName,
            price: `${(re.totalPriceMnt / 1_000_000).toFixed(0)} сая ₮`,
            payment: re.paymentConditionSummary,
            phone: re.contactPhone,
          })),
          ...filteredVehiclesGlobal.map((v) => ({
            location: `${v.district} · ${v.khoroo}`,
            category: `Автомашин (${v.transactionType})`,
            title: `${v.make} ${v.model} (${v.year})`,
            price: `${v.priceMnt.toLocaleString()} ₮`,
            payment: v.paymentConditionSummary,
            phone: v.contactPhone,
          })),
        ];
        downloadGenericSectorPdfReport({
          reportTitle: `Байршлаар Ангилсан Нэгдсэн Судалгаа (${districtFilter} · ${khorooFilter})`,
          subtitle: `Улаанбаатар хотын дүүрэг, хорооны нэгдсэн тайлан · Хугацаа: ${monthLabel} · ${lastSyncTime}`,
          filePrefix: 'UB_Location_Market_Survey',
          rows,
        });
      }
    } finally {
      setIsGeneratingPdf(false);
    }
  };

  const selectedTower =
    filteredTowers.find((t) => t.id === selectedTowerId) || filteredTowers[0] || null;

  const mapMode: 'sale' | 'lease' = categoryMode === 'lease' ? 'lease' : 'sale';

  return (
    <div className="min-h-screen flex flex-col bg-[#F8FAFC] text-slate-900">
      {/* Mandatory Demo Key Quota Notice Banner */}
      {gmpQuotaExceeded && (
        <div className="bg-amber-50 border-b border-amber-200 text-amber-900 px-4 py-2.5 text-xs md:text-sm text-center sticky top-0 z-50 shadow-sm">
          <span>
            Google Maps Platform quota reached. If you are the app owner, visit{' '}
            <a
              href="https://developers.google.com/maps/ai/ai-studio?utm_campaign=gmp_mcp_codeassist_v1_aistudio#quota_exceeded_errors"
              target="_blank"
              rel="noopener noreferrer"
              className="underline font-semibold text-amber-950 hover:text-amber-800"
            >
              maps developer site
            </a>{' '}
            for instructions to update your account.
          </span>
        </div>
      )}

      {/* Strict 3-Zone Top Bar Contract */}
      <header className="flex items-center justify-between gap-6 px-6 py-4 bg-white border-b border-slate-200 sticky top-0 z-40">
        {/* Zone 1: Single text element wordmark */}
        <a
          href="#top"
          onClick={(e) => {
            e.preventDefault();
            setActiveSector('office');
            setActiveTab('comparison');
          }}
          className="text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0 font-display"
        >
          UB Market Intel
        </a>

        {/* Zone 2: Clean single-line primary domain navigation links (including Орон сууц & Дулаан зогсоол) */}
        <nav className="hidden lg:flex items-center gap-5 text-sm font-medium text-slate-600">
          {[
            { id: 'office', label: 'Оффис талбай' },
            { id: 'residential', label: 'Орон сууц' },
            { id: 'parking', label: 'Дулаан зогсоол' },
            { id: 'real-estate', label: 'Үл хөдлөх хөрөнгө' },
            { id: 'vehicles', label: 'Автомашин' },
            { id: 'locations', label: 'Байршил (Дүүрэг, Хороо)' },
          ].map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => handleChangeSector(item.id as MarketSector)}
              className={`transition-colors whitespace-nowrap shrink-0 pb-0.5 ${
                activeSector === item.id
                  ? 'text-slate-900 font-semibold border-b-2 border-blue-600'
                  : 'hover:text-slate-900'
              }`}
            >
              {item.label}
            </button>
          ))}
        </nav>

        {/* Zone 3: Survey Export Action Group (PDF + CSV) */}
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={handleDownloadPdfReport}
            disabled={isGeneratingPdf}
            className="px-4 py-2 text-xs font-semibold text-white bg-slate-900 rounded-lg hover:bg-slate-800 disabled:opacity-60 transition-colors whitespace-nowrap shrink-0 flex items-center gap-1.5 shadow-xs"
          >
            <FileText className="w-3.5 h-3.5 text-blue-400" />
            <span>{isGeneratingPdf ? 'PDF бэлтгэж байна...' : 'Судалгаа татах (PDF)'}</span>
          </button>
          <button
            type="button"
            onClick={handleDownloadCsvReport}
            className="px-3.5 py-2 text-xs font-semibold text-slate-700 bg-slate-100 border border-slate-200 rounded-lg hover:bg-slate-200 transition-colors whitespace-nowrap shrink-0 flex items-center gap-1.5"
          >
            <Download className="w-3.5 h-3.5" />
            <span>CSV татах</span>
          </button>
        </div>
      </header>

      {/* Mobile & Tablet Domain Menu Switcher */}
      <div className="lg:hidden flex items-center gap-1 px-4 py-2 bg-white border-b border-slate-200 overflow-x-auto">
        {[
          { id: 'office', label: 'Оффис талбай' },
          { id: 'residential', label: 'Орон сууц' },
          { id: 'parking', label: 'Дулаан зогсоол' },
          { id: 'real-estate', label: 'Үл хөдлөх хөрөнгө' },
          { id: 'vehicles', label: 'Автомашин' },
          { id: 'locations', label: 'Байршил (Дүүрэг, Хороо)' },
        ].map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => handleChangeSector(t.id as MarketSector)}
            className={`px-3 py-1.5 text-xs font-medium rounded-md whitespace-nowrap shrink-0 ${
              activeSector === t.id
                ? 'bg-slate-900 text-white'
                : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* Main Content Container (1440px max-w) */}
      <main className="flex-1 max-w-[1440px] w-full mx-auto px-4 sm:px-6 py-6 space-y-6">
        {/* Streamlined Unified Filter Panel (УБ 9 дүүрэг · 204 хороо · Хугацаа (Сар) · Хөрөнгө · Арилжаа · Шууд Unegui.mn таталт) */}
        <section className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 xl:grid-cols-7 gap-3 items-end">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Дүүрэг (УБ 9 дүүрэг)
              </label>
              <select
                value={districtFilter}
                onChange={(e) => handleDistrictChange(e.target.value)}
                className="w-full px-3 py-2 text-xs font-medium bg-slate-50 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
              >
                <option value="Бүх дүүрэг">Бүх дүүрэг (9 дүүрэг)</option>
                {UB_DISTRICTS_AND_KHOROOS.map((d) => (
                  <option key={d.district} value={d.district}>
                    {d.district} ({d.shortName} · {d.khoroos.length} хороо)
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Хороо ({availableKhoroos.length} хороо)
              </label>
              <select
                value={khorooFilter}
                onChange={(e) => handleKhorooChange(e.target.value)}
                className="w-full px-3 py-2 text-xs font-medium bg-slate-50 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
              >
                <option value="Бүх хороо">Бүх хороо</option>
                {availableKhoroos.map((k) => (
                  <option key={k} value={k}>
                    {k}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Хугацаа (Сараар нийлүүлэх)
              </label>
              <select
                value={monthFilter}
                onChange={(e) => handleMonthChange(e.target.value)}
                className="w-full px-3 py-2 text-xs font-medium bg-slate-50 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
              >
                <option value="all">
                  Бүх сар (Нийт · {dailySnapshots.length} өдөр)
                </option>
                {availableMonths.map((mKey) => {
                  const agg = monthlyAggregations.find((m) => m.monthKey === mKey);
                  return (
                    <option key={mKey} value={mKey}>
                      {formatMongolianMonthLabel(mKey)}
                      {agg ? ` (${agg.daysCount} өдөр)` : ''}
                    </option>
                  );
                })}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Хөрөнгө / Зарын төрөл
              </label>
              <select
                value={propertyTypeFilter}
                onChange={(e) => handlePropertyTypeChange(e.target.value as PropertyTypeFilter)}
                className="w-full px-3 py-2 text-xs font-medium bg-slate-50 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
              >
                <option value="all">Бүх хөрөнгийн төрөл</option>
                <optgroup label="Оффис, Орон сууц & Зогсоол">
                  <option value="office">Оффис талбай</option>
                  <option value="residential">Орон сууц</option>
                  <option value="parking">Дулаан зогсоол / Гараж</option>
                </optgroup>
                <optgroup label="Үл хөдлөх хөрөнгө">
                  <option value="real-estate:all">Үл хөдлөх хөрөнгө (Бүгд)</option>
                  <option value="real-estate:Үйлчилгээний талбай">Үйлчилгээний талбай</option>
                  <option value="real-estate:Агуулах & Объект">Агуулах & Объект</option>
                  <option value="real-estate:Хаус & АОС">Хаус & АОС</option>
                  <option value="real-estate:Газар">Газар</option>
                </optgroup>
                <optgroup label="Авто тээвэр">
                  <option value="vehicles">Автомашин</option>
                </optgroup>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Арилжааны төрөл
              </label>
              <select
                value={transactionFilter}
                onChange={(e) => handleTransactionChange(e.target.value as TransactionFilter)}
                className="w-full px-3 py-2 text-xs font-medium bg-slate-50 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
              >
                <option value="all">Бүгд (Худалдах & Түрээс)</option>
                <option value="Худалдах">01. Худалдах</option>
                <option value="Түрээслэх">02. Түрээслэх</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Төлбөрийн нөхцөл
              </label>
              <select
                value={paymentFilter}
                onChange={(e) => handlePaymentChange(e.target.value)}
                className="w-full px-3 py-2 text-xs font-medium bg-slate-50 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
              >
                <option value="Бүх нөхцөл">Бүх нөхцөл</option>
                <option value="Банкны зээл">Банкны зээл / Ипотек</option>
                <option value="ББСБ лизинг">ББСБ лизинг</option>
                <option value="Хуваан төлөлт">Хуваан төлөлт</option>
                <option value="Бартер">Бартер сонсоно</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Нэр / Түлхүүр үг / Утас
              </label>
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => handleSearchChange(e.target.value)}
                  placeholder="Minister, Хүннү, Lexus..."
                  className="w-full pl-8 pr-7 py-2 text-xs bg-slate-50 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => handleSearchChange('')}
                    aria-label="Хайлт цэвэрлэх"
                    className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </div>
          </div>

          {/* Clean Second Utility Strip: Cross-Sector Counts + Direct Unegui.mn Live Fetch */}
          <div className="mt-3 pt-3 border-t border-slate-200 flex flex-wrap items-center justify-between gap-3 text-xs">
            <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-lg">
              {[
                { id: 'office', label: 'Оффис', count: filteredTowers.length },
                { id: 'residential', label: 'Орон сууц', count: filteredResidentialGlobal.length },
                { id: 'parking', label: 'Дулаан зогсоол', count: filteredParkingGlobal.length },
                { id: 'real-estate', label: 'Үл хөдлөх', count: filteredRealEstateGlobal.length },
                { id: 'vehicles', label: 'Автомашин', count: filteredVehiclesGlobal.length },
                {
                  id: 'locations',
                  label: 'Нийт байршил',
                  count:
                    filteredTowers.length +
                    filteredResidentialGlobal.length +
                    filteredParkingGlobal.length +
                    filteredRealEstateGlobal.length +
                    filteredVehiclesGlobal.length,
                },
              ].map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => handleChangeSector(m.id as MarketSector)}
                  className={`px-2.5 py-1 rounded-md font-medium transition-colors whitespace-nowrap shrink-0 ${
                    activeSector === m.id
                      ? 'bg-white text-slate-900 shadow-xs font-semibold'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {m.label} · <span className="font-mono tabular-nums">{m.count}</span>
                </button>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              {hasActiveFilterOrSearch && (
                <button
                  type="button"
                  onClick={handleResetFilters}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-medium text-slate-600 hover:text-slate-900 bg-slate-100 hover:bg-slate-200 transition-colors whitespace-nowrap shrink-0"
                >
                  <X className="w-3.5 h-3.5" />
                  <span>Шүүлтүүр цэвэрлэх</span>
                </button>
              )}

              <button
                type="button"
                onClick={handleFetchUneguiLive}
                disabled={isFetchingUnegui}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 disabled:opacity-60 transition-colors whitespace-nowrap shrink-0"
              >
                {isFetchingUnegui ? (
                  <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Globe className="w-3.5 h-3.5" />
                )}
                <span>
                  {isFetchingUnegui
                    ? 'Unegui.mn-ээс татаж байна...'
                    : 'Unegui.mn-ээс шууд татах'}
                </span>
              </button>
            </div>
          </div>

          {uneguiFetchNotice && (
            <div
              className={`mt-3 p-3 rounded-lg border text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-2 ${
                uneguiFetchNotice.type === 'success'
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                  : 'bg-amber-50 border-amber-200 text-amber-900'
              }`}
            >
              <div className="flex items-start gap-2">
                <span className="font-semibold">
                  {uneguiFetchNotice.type === 'success' ? 'Unegui.mn шууд таталт:' : 'Анхаар:'}
                </span>
                <span>{uneguiFetchNotice.text}</span>
              </div>
              {uneguiFetchNotice.sources && uneguiFetchNotice.sources.length > 0 && (
                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  {uneguiFetchNotice.sources.slice(0, 3).map((src, idx) => (
                    <a
                      key={`${src.uri}-${idx}`}
                      href={src.uri}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-[11px] font-semibold text-blue-700 hover:underline whitespace-nowrap"
                    >
                      <span>Эх сурвалж {idx + 1}</span>
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  ))}
                </div>
              )}
            </div>
          )}
        </section>

        {/* UNIFIED CROSS-TYPE NAME SEARCH RESULTS (Shows matches across ALL sectors simultaneously when typing in search) */}
        {searchQuery.trim().length > 0 && (
          <section className="bg-white border border-blue-200 rounded-2xl shadow-xs overflow-hidden">
            <div className="px-5 py-3.5 bg-slate-900 text-white flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2 text-xs sm:text-sm">
                <Search className="w-4 h-4 text-amber-400 shrink-0" />
                <span className="font-bold">
                  &ldquo;{searchQuery.trim()}&rdquo; нэрийн нэгдсэн хайлт — Бүх төрлөөр (
                  <span className="font-mono tabular-nums text-amber-300">
                    {unifiedSearchResults.length}
                  </span>{' '}
                  илэрц)
                </span>
              </div>

              <button
                type="button"
                onClick={() => handleSearchChange('')}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-medium"
              >
                <X className="w-3.5 h-3.5" />
                <span>Хайлт хаах</span>
              </button>
            </div>

            <div className="px-5 py-2.5 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center gap-1.5 text-xs">
              {[
                { key: 'all', label: 'Бүх төрөл', count: unifiedSearchResults.length },
                {
                  key: 'office',
                  label: 'Оффис талбай',
                  count: unifiedSearchResults.filter((h) => h.sectorKey === 'office').length,
                },
                {
                  key: 'residential',
                  label: 'Орон сууц',
                  count: unifiedSearchResults.filter((h) => h.sectorKey === 'residential').length,
                },
                {
                  key: 'parking',
                  label: 'Дулаан зогсоол',
                  count: unifiedSearchResults.filter((h) => h.sectorKey === 'parking').length,
                },
                {
                  key: 'real-estate',
                  label: 'Үл хөдлөх хөрөнгө',
                  count: unifiedSearchResults.filter((h) => h.sectorKey === 'real-estate').length,
                },
                {
                  key: 'vehicles',
                  label: 'Автомашин',
                  count: unifiedSearchResults.filter((h) => h.sectorKey === 'vehicles').length,
                },
              ].map((tab) => (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() =>
                    setCrossSearchTypeFilter(
                      tab.key as 'all' | 'office' | 'residential' | 'parking' | 'real-estate' | 'vehicles'
                    )
                  }
                  className={`px-3 py-1 rounded-md font-semibold transition-colors whitespace-nowrap ${
                    crossSearchTypeFilter === tab.key
                      ? 'bg-slate-900 text-white'
                      : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  {tab.label} (<span className="font-mono tabular-nums">{tab.count}</span>)
                </button>
              ))}
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                    <th className="py-2.5 px-4">Төрөл & Салбар</th>
                    <th className="py-2.5 px-4">Нэр / Төсөл & Зарын гарчиг</th>
                    <th className="py-2.5 px-4">Дүүрэг & Хороо</th>
                    <th className="py-2.5 px-4">Ангилал</th>
                    <th className="py-2.5 px-4 text-right">Үнэ / Үнэлгээ</th>
                    <th className="py-2.5 px-4">Төлбөрийн нөхцөл</th>
                    <th className="py-2.5 px-4">Баталгаажсан утас & Оператор</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 text-xs">
                  {unifiedSearchResults
                    .filter(
                      (h) => crossSearchTypeFilter === 'all' || h.sectorKey === crossSearchTypeFilter
                    )
                    .map((hit) => (
                      <tr
                        key={hit.id}
                        onClick={() => {
                          handleChangeSector(hit.sectorKey);
                          if (hit.sectorKey === 'office' && hit.targetId) {
                            setSelectedTowerId(hit.targetId);
                            setActiveTab('comparison');
                          }
                        }}
                        className="cursor-pointer hover:bg-blue-50/60 transition-colors"
                      >
                        <td className="py-3 px-4 align-top font-semibold text-slate-800 whitespace-nowrap">
                          {hit.sectorLabel}
                        </td>
                        <td className="py-3 px-4 align-top max-w-md">
                          <div className="font-bold text-slate-900">{hit.title}</div>
                          <div className="text-slate-600 line-clamp-1">{hit.subtitle}</div>
                        </td>
                        <td className="py-3 px-4 align-top whitespace-nowrap">
                          <div className="font-semibold text-slate-900">{hit.district}</div>
                          <div className="text-blue-700 font-medium">{hit.khoroo}</div>
                        </td>
                        <td className="py-3 px-4 align-top whitespace-nowrap">
                          <span
                            className={`font-bold ${
                              hit.transactionType === 'Худалдах'
                                ? 'text-blue-700'
                                : 'text-emerald-700'
                            }`}
                          >
                            {hit.transactionType}
                          </span>
                        </td>
                        <td className="py-3 px-4 text-right font-mono tabular-nums font-bold text-slate-900 align-top whitespace-nowrap">
                          {hit.priceLabel}
                        </td>
                        <td className="py-3 px-4 align-top max-w-xs text-slate-700">
                          <p className="line-clamp-2">{hit.paymentSummary}</p>
                        </td>
                        <td className="py-3 px-4 align-top whitespace-nowrap" onClick={(e) => e.stopPropagation()}>
                          <a
                            href={`tel:+976${hit.contactPhone.replace(/[^0-9]/g, '')}`}
                            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded bg-slate-900 text-white font-mono tabular-nums font-semibold hover:bg-blue-700"
                          >
                            <Phone className="w-3 h-3 text-emerald-400" />
                            <span>{hit.contactPhone}</span>
                          </a>
                          <div className="text-[11px] text-emerald-700 mt-0.5">
                            {hit.phoneOperator}
                          </div>
                        </td>
                      </tr>
                    ))}
                  {unifiedSearchResults.filter(
                    (h) => crossSearchTypeFilter === 'all' || h.sectorKey === crossSearchTypeFilter
                  ).length === 0 && (
                    <tr>
                      <td colSpan={7} className="py-8 px-4 text-center text-xs text-slate-500">
                        Энэ нэрээр сонгосон төрөлд илэрц олдсонгүй. Өөр төрөл эсвэл Unegui.mn шууд таталтыг ашиглана уу.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </section>
        )}

        {/* SECTOR 1: ОФФИСЫН ТАЛБАЙ (EXISTING COMPLETE SYSTEM + SUB-TABS) */}
        {activeSector === 'office' && (
          <>
            {/* Office Sub-navigation Strip + Zone Filter */}
            <div className="flex flex-wrap items-center justify-between gap-3 bg-white border border-slate-200/90 rounded-2xl px-4 py-2.5 shadow-xs">
              <div className="flex flex-wrap items-center gap-1.5">
                {[
                  { id: 'comparison', label: '01. Харьцуулалт & Зураг' },
                  { id: 'payment-terms', label: '02. Төлбөрийн нөхцөл & Зээл' },
                  { id: 'inventory', label: '03. Үлдэгдэл & Дүүргэлт' },
                  { id: 'listings', label: '04. Зарын сан & Утас' },
                ].map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setActiveTab(t.id as ActiveTab)}
                    className={`px-3.5 py-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap ${
                      activeTab === t.id
                        ? 'bg-slate-900 text-white shadow-xs'
                        : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                    }`}
                  >
                    {t.label}
                  </button>
                ))}
              </div>

              <div className="flex flex-wrap items-center gap-2 text-xs">
                <select
                  value={zoneFilter}
                  onChange={(e) => setZoneFilter(e.target.value)}
                  className="px-2.5 py-1.5 text-xs font-medium bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
                >
                  <option value="Бүх бүсчлэл">Бүх бүсчлэл</option>
                  <option value="СБД 1-р хороо · Олимпийн гудамж (ААА бүс)">
                    СБД 1-р хороо · Олимпийн гудамж
                  </option>
                  <option value="СБД 1-р хороо · Жамъян Гүний гудамж">
                    СБД 1-р хороо · Жамъян Гүний гудамж
                  </option>
                  <option value="СБД 1-р хороо · УНТЭ / Натурын зам орчим">
                    СБД 1-р хороо · Натурын зам
                  </option>
                  <option value="ЧД 1, 5-р хороо · Төв санхүүгийн бүс">
                    ЧД 1, 5-р хороо · Санхүүгийн бүс
                  </option>
                  <option value="ХУД 15-р хороо · Чингисийн өргөн чөлөө">
                    ХУД 15-р хороо · Чингисийн өргөн чөлөө
                  </option>
                </select>
                <span className="text-slate-500 font-mono tabular-nums">
                  {districtFilter} · {khorooFilter}
                </span>
              </div>
            </div>

            {/* Executive Hero & 2-Category Selector (Худалдах vs Түрээс) */}
        <section className="bg-slate-900 text-white rounded-2xl p-6 shadow-sm space-y-6">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-5">
            <div className="space-y-1.5">
              <div className="flex flex-wrap items-center gap-2 text-xs text-slate-400">
                <span>Сүхбаатар дүүрэг 1-р хороо болон Төв бүсийн оффисын судалгаа</span>
                <span aria-hidden="true">·</span>
                <span className="font-mono tabular-nums text-emerald-400">
                  Шинэчлэгдсэн: {lastSyncTime}
                </span>
                <span aria-hidden="true">·</span>
                <span>Unegui.mn болон Борлуулалтын албаны шууд мэдээлэл</span>
              </div>
              <h1 className="text-2xl sm:text-3xl font-bold text-white tracking-tight font-display">
                Оффисын Талбайн Худалдах болон Түрээслэх Үнийн Судалгаа
              </h1>
            </div>

            {/* Prominent 2-Category Switcher: Худалдах vs Түрээс */}
            <div className="flex flex-wrap items-center gap-2 bg-slate-800/90 p-1.5 rounded-xl border border-slate-700/80 shrink-0">
              <button
                type="button"
                onClick={() => setCategoryMode('sale')}
                className={`px-4 py-2 text-xs font-semibold rounded-lg transition-all whitespace-nowrap shrink-0 flex items-center gap-1.5 ${
                  categoryMode === 'sale'
                    ? 'bg-blue-600 text-white shadow-sm'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                <Landmark className="w-3.5 h-3.5" />
                <span>01. Худалдах ангилал</span>
              </button>
              <button
                type="button"
                onClick={() => setCategoryMode('lease')}
                className={`px-4 py-2 text-xs font-semibold rounded-lg transition-all whitespace-nowrap shrink-0 flex items-center gap-1.5 ${
                  categoryMode === 'lease'
                    ? 'bg-emerald-600 text-white shadow-sm'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                <KeyRound className="w-3.5 h-3.5" />
                <span>02. Түрээслэх ангилал</span>
              </button>
              <button
                type="button"
                onClick={() => setCategoryMode('both')}
                className={`px-3.5 py-2 text-xs font-semibold rounded-lg transition-all whitespace-nowrap shrink-0 ${
                  categoryMode === 'both'
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                Хосолсон (Худалдах + Түрээс)
              </button>
            </div>
          </div>

          {/* Single Clean Callout: Хотын төвийн дундаж худалдах үнэ */}
          <div className="p-4 rounded-xl bg-gradient-to-r from-blue-950/90 via-slate-800/90 to-slate-800/90 border border-blue-500/30 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="space-y-0.5">
              <div className="text-xs font-semibold text-blue-300 uppercase tracking-wider">
                СБД 1-р хороо & Чингэлтэй дүүрэг ({summaryStats.downtownCount} оффис цамхаг)
              </div>
              <div className="text-lg sm:text-xl font-bold text-white font-display">
                Хотын төвийн дундаж худалдах үнэ:{' '}
                <span className="font-mono tabular-nums text-amber-400">
                  {summaryStats.downtownAvgSaleMln.toFixed(2)} сая ₮/м²
                </span>
              </div>
            </div>

            <div className="text-xs font-mono tabular-nums text-slate-300 bg-slate-900/80 px-3.5 py-2 rounded-lg border border-slate-700 shrink-0">
              Дундаж интервал: {summaryStats.downtownSaleMinMln.toFixed(1)} –{' '}
              {summaryStats.downtownSaleMaxMln.toFixed(1)} сая ₮/м²
            </div>
          </div>

          {/* 2 Executive Summary KPI Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-slate-800">
            <div className="bg-slate-800/60 border border-slate-700/70 rounded-xl p-4">
              <div className="text-xs text-slate-400">
                Худалдах ангиллын дундаж & Үлдэгдэл
              </div>
              <div className="text-2xl font-bold font-mono tabular-nums text-white mt-1">
                {summaryStats.avgSaleComp.toFixed(2)} сая ₮/м²
              </div>
              <div className="text-xs text-blue-300 mt-1 font-mono tabular-nums">
                Нийт худалдах үлдэгдэл: {summaryStats.totalRemSale.toLocaleString()} м²
              </div>
            </div>

            <div className="bg-slate-800/60 border border-slate-700/70 rounded-xl p-4 flex flex-col justify-between">
              <div>
                <div className="text-xs text-slate-400">
                  Оффисуудын дундаж дүүргэлтийн хувь
                </div>
                <div className="text-2xl font-bold font-mono tabular-nums text-white mt-1">
                  {summaryStats.avgOccMin}% – {summaryStats.avgOccMax}%
                </div>
              </div>
              <button
                type="button"
                onClick={handleTriggerLiveRefresh}
                disabled={isRefreshing}
                className="mt-2 w-full py-1.5 px-3 text-xs font-semibold bg-blue-600 hover:bg-blue-500 text-white rounded-lg transition-colors flex items-center justify-center gap-1.5 whitespace-nowrap"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${isRefreshing ? 'animate-spin' : ''}`} />
                <span>
                  {isRefreshing
                    ? 'Unegui.mn-ээс татаж байна...'
                    : 'Өдрийн шинэчлэлт татах'}
                </span>
              </button>
            </div>
          </div>

          {geminiQuotaNotice && (
            <div className="p-3 rounded-lg bg-amber-500/15 border border-amber-400/30 text-xs text-amber-200">
              {geminiQuotaNotice}
            </div>
          )}
        </section>

        {/* Automatic Day-by-Day (Өдөр өдрөөр) Sync & Monthly Aggregation Panel */}
        <DailyAutoSyncPanel
          autoSyncEnabled={autoSyncEnabled}
          scheduleTime={scheduleTime}
          lastSyncTimestamp={lastSyncTime}
          snapshots={dailySnapshots}
          selectedDate={selectedSnapshotDate}
          onSelectDate={setSelectedSnapshotDate}
          selectedMonth={monthFilter}
          onSelectMonth={handleMonthChange}
          onUpdateSchedule={handleUpdateSchedule}
          onTriggerImmediateSync={handleTriggerLiveRefresh}
          isRefreshing={isRefreshing}
        />

        {/* TAB 1: COMPARISON MATRIX & INTERACTIVE GOOGLE MAPS */}
        {activeTab === 'comparison' && (
          <div className="space-y-6">
            {/* Split Map + Selected Tower Detailed Card */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
              <div className="lg:col-span-7">
                <OfficeGoogleMap
                  towers={filteredTowers}
                  marketMode={mapMode}
                  selectedTowerId={selectedTowerId}
                  onSelectTower={(id) => setSelectedTowerId(id)}
                  resolvedPlaces={resolvedPlaces}
                  onPlacesResolved={setResolvedPlaces}
                />
              </div>

              {/* Selected Tower Inspector Panel */}
              <div className="lg:col-span-5 bg-white border border-slate-200/90 rounded-2xl p-5 shadow-xs flex flex-col justify-between space-y-4">
                {selectedTower ? (
                  <>
                    <div className="space-y-3.5">
                      <div className="flex items-start justify-between gap-2 border-b border-slate-200 pb-3">
                        <div>
                          <div className="text-xs text-blue-700 font-semibold">
                            {selectedTower.district} · {selectedTower.khoroo} · Зэрэглэл{' '}
                            {selectedTower.grade}
                          </div>
                          <h2 className="text-lg font-bold text-slate-900 mt-0.5 font-display">
                            {selectedTower.name} ({selectedTower.nameMn})
                          </h2>
                          <p className="text-xs text-slate-500 mt-0.5">
                            {selectedTower.proximityToSbd1Khoroo}
                          </p>
                        </div>
                        <div className="text-right font-mono tabular-nums shrink-0">
                          <div className="text-xs text-slate-500">Харьцуулалтын үнэ</div>
                          <div className="text-xl font-bold text-slate-900">
                            {selectedTower.comparisonPriceMlnMnt.toFixed(1)} сая ₮/м²
                          </div>
                        </div>
                      </div>

                      {/* Dual Category Breakdown inside Inspector: 1. Худалдах & 2. Түрээс */}
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                        {/* Category 1: Sale */}
                        <div className="p-3.5 rounded-xl bg-blue-50/60 border border-blue-200/80 space-y-2">
                          <div className="font-bold text-blue-950 flex items-center justify-between">
                            <span>01. Худалдах ангилал</span>
                            <Landmark className="w-3.5 h-3.5 text-blue-600" />
                          </div>
                          <div>
                            <span className="text-slate-500 block">Худалдах үнийн интервал</span>
                            <span className="font-mono tabular-nums font-bold text-blue-700 text-sm">
                              {selectedTower.salePriceMinMlnMnt.toFixed(1)} –{' '}
                              {selectedTower.salePriceMaxMlnMnt.toFixed(1)} сая ₮/м²
                            </span>
                          </div>
                          <div className="flex items-center justify-between pt-1 border-t border-blue-200/60">
                            <span className="text-slate-600">Үндсэн үнэ:</span>
                            <span className="font-mono tabular-nums font-semibold text-slate-900">
                              {selectedTower.baseAskingPriceMlnMnt.toFixed(1)} сая ₮-өөс
                            </span>
                          </div>
                          <div className="flex items-center justify-between">
                            <span className="text-slate-600">Үлдэгдэл:</span>
                            <span className="font-mono tabular-nums font-semibold text-blue-800">
                              {selectedTower.inventory.remainingSaleAreaSqm.toLocaleString()} м² (
                              {selectedTower.inventory.remainingUnitsCount} нэгж)
                            </span>
                          </div>
                        </div>

                        {/* Category 2: Lease */}
                        <div className="p-3.5 rounded-xl bg-emerald-50/60 border border-emerald-200/80 space-y-2">
                          <div className="font-bold text-emerald-950 flex items-center justify-between">
                            <span>02. Түрээслэх ангилал</span>
                            <KeyRound className="w-3.5 h-3.5 text-emerald-600" />
                          </div>
                          <div>
                            <span className="text-slate-500 block">Түрээсийн интервал (1 м²)</span>
                            <span className="font-mono tabular-nums font-bold text-emerald-700 text-sm">
                              {selectedTower.leasePriceMinMnt.toLocaleString()} –{' '}
                              {selectedTower.leasePriceMaxMnt.toLocaleString()} ₮
                            </span>
                          </div>
                          <div className="flex items-center justify-between pt-1 border-t border-emerald-200/60">
                            <span className="text-slate-600">Дундаж түрээс:</span>
                            <span className="font-mono tabular-nums font-semibold text-slate-900">
                              {selectedTower.leaseAvgPriceMnt.toLocaleString()} ₮/м²
                            </span>
                          </div>
                          <div className="flex items-center justify-between">
                            <span className="text-slate-600">Түрээслэх сул:</span>
                            <span className="font-mono tabular-nums font-semibold text-emerald-800">
                              {selectedTower.inventory.remainingLeaseAreaSqm.toLocaleString()} м²
                            </span>
                          </div>
                        </div>
                      </div>

                      {/* Detailed Status & User Note */}
                      <div className="p-3.5 rounded-xl bg-amber-50/70 border border-amber-200/90 space-y-1.5 text-xs">
                        <div className="flex items-center justify-between">
                          <span className="font-bold text-slate-900">
                            Талбай болон төлбөрийн нөхцөлийн тайлбар:
                          </span>
                          <span className="font-mono tabular-nums font-semibold text-slate-700">
                            Дүүргэлт: {selectedTower.inventory.occupancyRateMinPct}%–
                            {selectedTower.inventory.occupancyRateMaxPct}%
                          </span>
                        </div>
                        <p className="text-slate-800 leading-relaxed">
                          {selectedTower.detailedDescription}
                        </p>
                        {selectedTower.latinTranscripNote && (
                          <p className="text-[11px] font-mono text-amber-900 pt-1 border-t border-amber-200/70">
                            {selectedTower.latinTranscripNote}
                          </p>
                        )}
                      </div>

                      {/* Payment Terms Summary */}
                      <div className="space-y-1 text-xs">
                        <div className="text-slate-700">
                          <span className="font-semibold text-slate-900">Банкны зээл: </span>
                          {selectedTower.paymentTerms.bankPartnerDetails} — сарын{' '}
                          <strong className="font-mono">
                            {selectedTower.paymentTerms.bankInterestMonthly}
                          </strong>
                        </div>
                        <div className="text-slate-700">
                          <span className="font-semibold text-slate-900">Хуваан төлөлт: </span>
                          {selectedTower.paymentTerms.installmentDetails}
                        </div>
                      </div>
                    </div>

                    {/* Verified Phone Numbers & Unegui.mn Links */}
                    <div className="pt-3 border-t border-slate-200 space-y-2.5">
                      <div className="flex flex-wrap items-center gap-2">
                        {selectedTower.contacts.map((c) => (
                          <a
                            key={c.phone}
                            href={`tel:${c.formattedDial}`}
                            className="px-3 py-1.5 rounded-lg bg-slate-900 text-white text-xs font-mono tabular-nums font-semibold hover:bg-blue-700 transition-colors flex items-center gap-1.5"
                          >
                            <Phone className="w-3.5 h-3.5 text-emerald-400" />
                            <span>{c.phone}</span>
                            <span className="font-sans font-normal text-slate-300 text-[11px]">
                              ({c.role})
                            </span>
                          </a>
                        ))}
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-xs">
                        <a
                          href={selectedTower.uneguiSaleSearchUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          title={selectedTower.exactSaleAdTitle}
                          className="px-2.5 py-1.5 rounded-lg bg-blue-50 border border-blue-200 text-blue-800 hover:bg-blue-100 font-semibold inline-flex items-center gap-1"
                        >
                          <span>
                            Unegui.mn · Худалдах зар ({selectedTower.exactSaleAdCode || 'Шууд'})
                          </span>
                          <ArrowUpRight className="w-3.5 h-3.5" />
                        </a>
                        <a
                          href={selectedTower.uneguiLeaseSearchUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          title={selectedTower.exactLeaseAdTitle}
                          className="px-2.5 py-1.5 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800 hover:bg-emerald-100 font-semibold inline-flex items-center gap-1"
                        >
                          <span>
                            Unegui.mn · Түрээсийн зар ({selectedTower.exactLeaseAdCode || 'Шууд'})
                          </span>
                          <ArrowUpRight className="w-3.5 h-3.5" />
                        </a>
                      </div>
                    </div>
                  </>
                ) : (
                  <div className="text-xs text-slate-500 py-12 text-center">
                    Төсөл сонгоно уу.
                  </div>
                )}
              </div>
            </div>

            {/* CATEGORY 1: ХУДАЛДАХ ОФФИСЫН ХАРЬЦУУЛАЛТ (FOR SALE) */}
            {(categoryMode === 'sale' || categoryMode === 'both') && (
              <section className="bg-white border border-slate-200/90 rounded-2xl overflow-hidden shadow-xs">
                <div className="px-6 py-4 bg-gradient-to-r from-slate-900 to-slate-800 text-white flex flex-wrap items-center justify-between gap-4">
                  <div className="flex items-center gap-3">
                    <div className="w-9 h-9 rounded-xl bg-blue-500/20 border border-blue-400/30 flex items-center justify-center shrink-0">
                      <Landmark className="w-4 h-4 text-blue-400" />
                    </div>
                    <div>
                      <div className="text-xs font-medium text-blue-300">
                        01-р Ангилал · Оффисын талбай өмчлөх / худалдан авах
                      </div>
                      <h2 className="text-base sm:text-lg font-bold text-white font-display">
                        Худалдах Оффисын Үнийн Интервал, Төлбөрийн Нөхцөл & Үлдэгдэл Талбай
                      </h2>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => setActiveTab('payment-terms')}
                    className="px-3.5 py-2 text-xs font-semibold text-slate-900 bg-white hover:bg-slate-100 rounded-lg transition-colors flex items-center gap-1.5 whitespace-nowrap shrink-0"
                  >
                    <SlidersHorizontal className="w-3.5 h-3.5 text-blue-600" />
                    <span>Зээлийн тооцоолуур нээх</span>
                  </button>
                </div>

                {/* Visual Sale Price Interval Comparison Bars */}
                <div className="px-6 py-4 bg-slate-50/80 border-b border-slate-200">
                  <div className="text-xs font-semibold text-slate-600 mb-3 flex items-center justify-between">
                    <span>Төслүүдийн 1 м.кв худалдах үнийн интервал ба харьцуулалтын цэг (сая ₮/м²)</span>
                    <span className="font-mono tabular-nums text-slate-500">Хэмжээс: 9.0 – 17.0 сая ₮</span>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-x-8 gap-y-2.5">
                    {filteredTowers.map((tower) => {
                      const minScale = 9.0;
                      const maxScale = 17.0;
                      const leftPct = Math.max(
                        0,
                        Math.min(100, ((tower.salePriceMinMlnMnt - minScale) / (maxScale - minScale)) * 100)
                      );
                      const rightPct = Math.max(
                        0,
                        Math.min(100, ((tower.salePriceMaxMlnMnt - minScale) / (maxScale - minScale)) * 100)
                      );
                      const widthPct = Math.max(4, rightPct - leftPct);
                      const compPct = Math.max(
                        0,
                        Math.min(100, ((tower.comparisonPriceMlnMnt - minScale) / (maxScale - minScale)) * 100)
                      );
                      const isMinister = tower.id === 'minister-tower';

                      return (
                        <div
                          key={tower.id}
                          onClick={() => setSelectedTowerId(tower.id)}
                          className="cursor-pointer group flex items-center gap-3 text-xs"
                        >
                          <div className="w-36 truncate font-semibold text-slate-800 group-hover:text-blue-600">
                            {tower.name}
                          </div>
                          <div className="flex-1 h-2.5 bg-slate-200 rounded-full relative overflow-hidden">
                            <div
                              className={`h-full rounded-full ${
                                isMinister ? 'bg-amber-500' : 'bg-blue-600'
                              }`}
                              style={{
                                marginLeft: `${leftPct}%`,
                                width: `${widthPct}%`,
                              }}
                            />
                            <div
                              className="w-2 h-2.5 bg-slate-950 top-0 absolute rounded-xs"
                              style={{ left: `calc(${compPct}% - 4px)` }}
                              title={`Харьцуулалтын үнэ: ${tower.comparisonPriceMlnMnt} сая ₮`}
                            />
                          </div>
                          <div className="w-36 text-right font-mono tabular-nums text-[11px] text-slate-700 shrink-0">
                            <span className="font-bold text-slate-900">
                              {tower.comparisonPriceMlnMnt.toFixed(1)}
                            </span>{' '}
                            ({tower.salePriceMinMlnMnt.toFixed(1)}–{tower.salePriceMaxMlnMnt.toFixed(1)} сая)
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Sale Comparison Table */}
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                        <th className="py-3.5 px-4">Төслийн нэр & Байршил</th>
                        <th className="py-3.5 px-4 text-right">Харьцуулалтын үнэ</th>
                        <th className="py-3.5 px-4 text-right">Худалдах үнийн интервал</th>
                        <th className="py-3.5 px-4 text-right">Үндсэн үнэ</th>
                        <th className="py-3.5 px-4 text-right">Худалдах үлдэгдэл</th>
                        <th className="py-3.5 px-4 text-right">Дүүргэлт (%)</th>
                        <th className="py-3.5 px-4">Худалдах төлбөрийн нөхцөл & Тайлбар</th>
                        <th className="py-3.5 px-4 text-right">Засах</th>
                        <th className="py-3.5 px-4">Баталгаажсан утас & Оператор</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200 text-xs">
                      {filteredTowers.map((tower) => {
                        const isMinister = tower.id === 'minister-tower';
                        const isSelected = tower.id === selectedTowerId;
                        const isEditingPrice = editingPriceTowerId === tower.id;

                        return (
                          <tr
                            key={tower.id}
                            onClick={() => setSelectedTowerId(tower.id)}
                            className={`cursor-pointer transition-colors ${
                              isSelected
                                ? 'bg-blue-50/70'
                                : isMinister
                                ? 'bg-amber-50/40 hover:bg-amber-50/70'
                                : 'hover:bg-slate-50'
                            }`}
                          >
                            <td className="py-3.5 px-4 align-top">
                              <div className="font-bold text-slate-900 flex items-center gap-1.5">
                                <Building2
                                  className={`w-3.5 h-3.5 shrink-0 ${
                                    isMinister ? 'text-amber-600' : 'text-blue-600'
                                  }`}
                                />
                                <span>{tower.name}</span>
                              </div>
                              <div className="text-slate-500 mt-0.5">
                                {tower.district} · {tower.khoroo}
                              </div>
                            </td>

                            <td className="py-3.5 px-4 text-right font-mono tabular-nums align-top">
                              {isEditingPrice ? (
                                <input
                                  type="number"
                                  step="0.1"
                                  value={editCompPrice}
                                  onClick={(e) => e.stopPropagation()}
                                  onChange={(e) => setEditCompPrice(Number(e.target.value))}
                                  className="w-16 px-1.5 py-1 border border-slate-300 rounded text-right bg-white"
                                />
                              ) : (
                                <span className="text-sm font-bold text-slate-900">
                                  {tower.comparisonPriceMlnMnt.toFixed(1)} сая ₮/м²
                                </span>
                              )}
                            </td>

                            <td className="py-3.5 px-4 text-right font-mono tabular-nums align-top">
                              {isEditingPrice ? (
                                <div
                                  className="flex items-center justify-end gap-1"
                                  onClick={(e) => e.stopPropagation()}
                                >
                                  <input
                                    type="number"
                                    step="0.1"
                                    value={editMinPrice}
                                    onChange={(e) => setEditMinPrice(Number(e.target.value))}
                                    className="w-14 px-1 py-1 border border-slate-300 rounded text-right bg-white"
                                  />
                                  <span>–</span>
                                  <input
                                    type="number"
                                    step="0.1"
                                    value={editMaxPrice}
                                    onChange={(e) => setEditMaxPrice(Number(e.target.value))}
                                    className="w-14 px-1 py-1 border border-slate-300 rounded text-right bg-white"
                                  />
                                </div>
                              ) : (
                                <span className="font-bold text-blue-700 text-sm">
                                  {tower.salePriceMinMlnMnt.toFixed(1)} –{' '}
                                  {tower.salePriceMaxMlnMnt.toFixed(1)} сая ₮
                                </span>
                              )}
                            </td>

                            <td className="py-3.5 px-4 text-right font-mono tabular-nums align-top text-slate-700">
                              {tower.baseAskingPriceMlnMnt.toFixed(1)} сая ₮-өөс
                            </td>

                            <td className="py-3.5 px-4 text-right font-mono tabular-nums align-top">
                              <div className="font-bold text-slate-900">
                                {tower.inventory.remainingSaleAreaSqm.toLocaleString()} м²
                              </div>
                              <div className="text-[11px] text-slate-500">
                                {tower.inventory.remainingUnitsCount} нэгж талбай
                              </div>
                            </td>

                            <td className="py-3.5 px-4 text-right font-mono tabular-nums align-top">
                              <span className="font-semibold text-slate-900">
                                {tower.inventory.occupancyRateMinPct}% –{' '}
                                {tower.inventory.occupancyRateMaxPct}%
                              </span>
                            </td>

                            <td className="py-3.5 px-4 align-top max-w-md">
                              <p className="text-slate-800 leading-relaxed font-medium">
                                {tower.detailedDescription}
                              </p>
                            </td>

                            <td
                              className="py-3.5 px-4 text-right align-top"
                              onClick={(e) => e.stopPropagation()}
                            >
                              {isEditingPrice ? (
                                <div className="inline-flex items-center gap-1">
                                  <button
                                    type="button"
                                    onClick={() => handleSaveTowerPrices(tower.id)}
                                    className="p-1.5 rounded bg-emerald-600 text-white hover:bg-emerald-700"
                                  >
                                    <Check className="w-3.5 h-3.5" />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setEditingPriceTowerId(null)}
                                    className="p-1.5 rounded bg-slate-200 text-slate-700 hover:bg-slate-300"
                                  >
                                    <X className="w-3.5 h-3.5" />
                                  </button>
                                </div>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => {
                                    setEditingPriceTowerId(tower.id);
                                    setEditCompPrice(tower.comparisonPriceMlnMnt);
                                    setEditMinPrice(tower.salePriceMinMlnMnt);
                                    setEditMaxPrice(tower.salePriceMaxMlnMnt);
                                  }}
                                  className="inline-flex items-center gap-1 px-2 py-1 rounded border border-slate-200 text-slate-600 hover:bg-slate-100 whitespace-nowrap"
                                >
                                  <Edit3 className="w-3 h-3" />
                                  <span>Засах</span>
                                </button>
                              )}
                            </td>

                            <td
                              className="py-3.5 px-4 align-top"
                              onClick={(e) => e.stopPropagation()}
                            >
                              <div className="space-y-1">
                                {tower.contacts.map((c) => (
                                  <div key={c.phone}>
                                    <a
                                      href={`tel:${c.formattedDial}`}
                                      className="flex items-center gap-1 font-mono tabular-nums font-semibold text-slate-900 hover:text-blue-600 whitespace-nowrap"
                                    >
                                      <Phone className="w-3 h-3 text-emerald-600 shrink-0" />
                                      <span>{c.phone}</span>
                                    </a>
                                    <div className="text-[11px] text-slate-500">
                                      {c.operator}
                                    </div>
                                  </div>
                                ))}
                                <a
                                  href={tower.uneguiSaleSearchUrl}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  title={tower.exactSaleAdTitle}
                                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-blue-50 border border-blue-200 text-[11px] font-semibold text-blue-700 hover:bg-blue-100 whitespace-nowrap"
                                >
                                  <span>Зар {tower.exactSaleAdCode || ''} нээх</span>
                                  <ExternalLink className="w-2.5 h-2.5" />
                                </a>
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                      {filteredTowers.length === 0 && (
                        <tr>
                          <td colSpan={9} className="py-10 px-4 text-center text-xs text-slate-500">
                            Сонгосон шүүлтүүр болон хайлтын утгад тохирох оффисын мэдээлэл олдсонгүй.
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </section>
            )}

            {/* CATEGORY 2: ТҮРЭЭСЛЭХ ОФФИСЫН ХАРЬЦУУЛАЛТ (FOR LEASE) */}
            {(categoryMode === 'lease' || categoryMode === 'both') && (
              <section className="bg-white border border-slate-200/90 rounded-2xl overflow-hidden shadow-xs">
                <div className="px-6 py-4 bg-gradient-to-r from-emerald-950 to-slate-900 text-white flex flex-wrap items-center justify-between gap-4">
                  <div className="flex items-center gap-3">
                    <div className="w-9 h-9 rounded-xl bg-emerald-500/20 border border-emerald-400/30 flex items-center justify-center shrink-0">
                      <KeyRound className="w-4 h-4 text-emerald-400" />
                    </div>
                    <div>
                      <div className="text-xs font-medium text-emerald-300">
                        02-р Ангилал · Оффисын талбай түрээслэх
                      </div>
                      <h2 className="text-base sm:text-lg font-bold text-white font-display">
                        Түрээслэх Оффисын Үнийн Интервал, Түрээсийн Нөхцөл & Сул Талбай
                      </h2>
                    </div>
                  </div>

                  <div className="text-xs text-emerald-200 font-mono tabular-nums">
                    Дундаж түрээс: {Math.round(summaryStats.avgLease).toLocaleString()} ₮/м² · Нийт сул:{' '}
                    {summaryStats.totalRemLease.toLocaleString()} м²
                  </div>
                </div>

                {/* Lease Comparison Table */}
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                        <th className="py-3.5 px-4">Төслийн нэр & Бүс</th>
                        <th className="py-3.5 px-4 text-right">Дундаж түрээс (1 м²)</th>
                        <th className="py-3.5 px-4 text-right">Түрээсийн үнийн интервал</th>
                        <th className="py-3.5 px-4 text-right">Түрээслэх сул талбай</th>
                        <th className="py-3.5 px-4 text-right">Менежментийн зардал</th>
                        <th className="py-3.5 px-4">Боломжит талбайн хэмжээ & Давхар</th>
                        <th className="py-3.5 px-4">Түрээсийн төлбөрийн нөхцөл</th>
                        <th className="py-3.5 px-4">Холбоо барих & Түрээсийн зар</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200 text-xs">
                      {filteredTowers.map((tower) => {
                        const isSelected = tower.id === selectedTowerId;
                        return (
                          <tr
                            key={tower.id}
                            onClick={() => setSelectedTowerId(tower.id)}
                            className={`cursor-pointer transition-colors ${
                              isSelected ? 'bg-emerald-50/70' : 'hover:bg-slate-50'
                            }`}
                          >
                            <td className="py-3.5 px-4 align-top">
                              <div className="font-bold text-slate-900 flex items-center gap-1.5">
                                <Building2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                                <span>{tower.name}</span>
                              </div>
                              <div className="text-slate-500 mt-0.5">
                                {tower.district} · {tower.khoroo}
                              </div>
                            </td>

                            <td className="py-3.5 px-4 text-right font-mono tabular-nums align-top">
                              <span className="text-sm font-bold text-slate-900">
                                {tower.leaseAvgPriceMnt.toLocaleString()} ₮/м²
                              </span>
                            </td>

                            <td className="py-3.5 px-4 text-right font-mono tabular-nums align-top">
                              <span className="font-bold text-emerald-700 text-sm">
                                {tower.leasePriceMinMnt.toLocaleString()} –{' '}
                                {tower.leasePriceMaxMnt.toLocaleString()} ₮
                              </span>
                            </td>

                            <td className="py-3.5 px-4 text-right font-mono tabular-nums align-top">
                              <div className="font-bold text-emerald-700">
                                {tower.inventory.remainingLeaseAreaSqm.toLocaleString()} м²
                              </div>
                              <div className="text-[11px] text-slate-500">
                                Дүүргэлт: {tower.inventory.occupancyRateMinPct}%–
                                {tower.inventory.occupancyRateMaxPct}%
                              </div>
                            </td>

                            <td className="py-3.5 px-4 text-right font-mono tabular-nums align-top text-slate-700">
                              {tower.paymentTerms.managementFeeMntPerSqm.toLocaleString()} ₮/м²
                            </td>

                            <td className="py-3.5 px-4 align-top">
                              <div className="font-mono tabular-nums font-medium text-slate-900">
                                {tower.inventory.availableUnitSizesSqm
                                  .map((s) => `${s} м²`)
                                  .join(' · ')}
                              </div>
                              <div className="text-slate-500 mt-0.5">
                                {tower.inventory.availableFloors}
                              </div>
                            </td>

                            <td className="py-3.5 px-4 align-top max-w-xs">
                              <p className="text-slate-800 leading-relaxed">
                                {tower.paymentTerms.leaseTerms}
                              </p>
                            </td>

                            <td
                              className="py-3.5 px-4 align-top"
                              onClick={(e) => e.stopPropagation()}
                            >
                              <div className="space-y-1">
                                {tower.contacts[0] && (
                                  <a
                                    href={`tel:${tower.contacts[0].formattedDial}`}
                                    className="flex items-center gap-1 font-mono tabular-nums font-semibold text-slate-900 hover:text-emerald-700 whitespace-nowrap"
                                  >
                                    <Phone className="w-3 h-3 text-emerald-600 shrink-0" />
                                    <span>{tower.contacts[0].phone}</span>
                                  </a>
                                )}
                                <a
                                  href={tower.uneguiLeaseSearchUrl}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  title={tower.exactLeaseAdTitle}
                                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-emerald-50 border border-emerald-200 text-[11px] text-emerald-800 hover:bg-emerald-100 font-semibold whitespace-nowrap"
                                >
                                  <span>Зар {tower.exactLeaseAdCode || ''} нээх</span>
                                  <ExternalLink className="w-2.5 h-2.5" />
                                </a>
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                      {filteredTowers.length === 0 && (
                        <tr>
                          <td colSpan={8} className="py-10 px-4 text-center text-xs text-slate-500">
                            Сонгосон шүүлтүүр болон хайлтын утгад тохирох түрээсийн оффис олдсонгүй.
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </section>
            )}
          </div>
        )}

        {/* TAB 2: DEDICATED PAYMENT TERMS & FINANCING MENU */}
        {activeTab === 'payment-terms' && (
          <PaymentTermsView
            towers={filteredTowers}
            onSelectTowerOnMap={(towerId) => {
              setSelectedTowerId(towerId);
              setActiveTab('comparison');
            }}
          />
        )}

        {/* TAB 3: INVENTORY & OCCUPANCY ANALYTICS */}
        {activeTab === 'inventory' && (
          <InventoryOccupancyView
            towers={filteredTowers}
            onUpdateTowerInventory={handleUpdateTowerInventory}
          />
        )}

        {/* TAB 4: VERIFIED LISTINGS & PHONE NUMBER CHECKER */}
        {activeTab === 'listings' && (
          <ListingsAndPhoneVerifier
            listings={filteredListings}
            towers={filteredTowers}
            onAddListing={handleAddListing}
            onUpdateListingPhone={handleUpdateListingPhone}
            onTriggerLiveRefresh={handleTriggerLiveRefresh}
            isRefreshing={isRefreshing}
            liveSummaryText={liveSummaryText}
            liveSources={liveSources}
          />
        )}
          </>
        )}

        {/* SECTOR 2, 3, 4, 5: ОРОН СУУЦ, ДУЛААН ЗОГСООЛ, ҮЛ ХӨДЛӨХ ХӨРӨНГӨ, АВТОМАШИН */}
        {(activeSector === 'residential' ||
          activeSector === 'parking' ||
          activeSector === 'real-estate' ||
          activeSector === 'vehicles') && (
          <MultiSectorMarketView
            sector={activeSector}
            districtFilter={districtFilter}
            khorooFilter={khorooFilter}
            monthFilter={monthFilter}
            paymentFilter={paymentFilter}
            searchQuery={searchQuery}
            transactionFilter={transactionFilter}
            onChangeTransactionFilter={handleTransactionChange}
            reCategoryFilter={reCategoryFilter}
            onChangeReCategoryFilter={handleReCategoryChange}
            onFetchUneguiLive={handleFetchUneguiLive}
            isFetchingUnegui={isFetchingUnegui}
            residentialListings={residentialListings}
            parkingListings={parkingListings}
            realEstateListings={realEstateListings}
            vehicleListings={vehicleListings}
            onAddResidential={(item) =>
              setResidentialListings((prev) =>
                deduplicateByKeys([item, ...prev], (r) => [
                  `id:${r.id}`,
                  `sig:${r.adCode}|${r.transactionType}|${r.areaSqm}|${r.contactPhone}|${r.title}`,
                ])
              )
            }
            onAddParking={(item) =>
              setParkingListings((prev) =>
                deduplicateByKeys([item, ...prev], (p) => [
                  `id:${p.id}`,
                  `sig:${p.adCode}|${p.transactionType}|${p.areaSqm}|${p.contactPhone}|${p.title}`,
                ])
              )
            }
            onAddRealEstate={(item) =>
              setRealEstateListings((prev) =>
                deduplicateByKeys([item, ...prev], (re) => [
                  `id:${re.id}`,
                  `sig:${re.adCode}|${re.transactionType}|${re.areaSqm}|${re.contactPhone}|${re.title}`,
                ])
              )
            }
            onAddVehicle={(item) =>
              setVehicleListings((prev) =>
                deduplicateByKeys([item, ...prev], (v) => [
                  `id:${v.id}`,
                  `sig:${v.adCode}|${v.transactionType}|${v.make}|${v.model}|${v.year}|${v.contactPhone}`,
                ])
              )
            }
          />
        )}

        {/* SECTOR 6: БАЙРШИЛ (ДҮҮРЭГ & ХОРООГООР НЭГДСЭН ШҮҮЛТҮҮР) */}
        {activeSector === 'locations' && (
          <LocationExplorerView
            districtFilter={districtFilter}
            khorooFilter={khorooFilter}
            monthFilter={monthFilter}
            paymentFilter={paymentFilter}
            searchQuery={searchQuery}
            transactionFilter={transactionFilter}
            propertyTypeFilter={propertyTypeFilter}
            onChangePropertyTypeFilter={(pt) => {
              setPropertyTypeFilter(pt);
              setReCategoryFilter(
                pt.startsWith('real-estate:') ? pt.replace('real-estate:', '') : 'all'
              );
            }}
            onChangeDistrict={handleDistrictChange}
            onChangeKhoroo={handleKhorooChange}
            onFetchUneguiLive={handleFetchUneguiLive}
            isFetchingUnegui={isFetchingUnegui}
            officeTowers={monthAdjustedTowers}
            residentialListings={residentialListings}
            parkingListings={parkingListings}
            realEstateListings={realEstateListings}
            vehicleListings={vehicleListings}
          />
        )}
      </main>

      {/* Quiet Footer */}
      <footer className="bg-white border-t border-slate-200 px-6 py-4 mt-8">
        <div className="max-w-[1440px] mx-auto flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-slate-500">
          <div>
            UB Market Intel · Оффис, Орон сууц, Дулаан зогсоол, Үл хөдлөх хөрөнгө & Автомашины нэгдсэн судалгаа
          </div>
          <div>
            Дүүрэг болон Хороогоор ангилсан худалдах, түрээслэх үнийн систем
          </div>
        </div>
      </footer>
    </div>
  );
}
