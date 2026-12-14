import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  ExternalLink,
  Globe,
  MapPin,
  Navigation,
  Phone,
  RefreshCw,
} from 'lucide-react';
import { OfficeTower } from '../data/officeMarketData';
import {
  ParkingListing,
  RealEstateListing,
  ResidentialListing,
  UB_DISTRICTS_AND_KHOROOS,
  VehicleListing,
} from '../data/multiSectorMarketData';
import { SectorGoogleMap, SectorMapPoint } from './SectorGoogleMap';
import {
  deduplicateByKeys,
  formatMongolianMonthLabel,
  matchesDistrictAndKhoroo,
  matchesMonthFilter,
  matchesPaymentFilter,
  PropertyTypeFilter,
  scoreExactSearchMatch,
  TransactionFilter,
} from '../utils/searchAndFilter';

interface UnifiedLocationItem {
  id: string;
  sector: 'Оффис талбай' | 'Орон сууц' | 'Дулаан зогсоол' | 'Үл хөдлөх хөрөнгө' | 'Автомашин';
  realEstateCategory?: string;
  district: string;
  khoroo: string;
  title: string;
  subtitle: string;
  transactionType: 'Худалдах' | 'Түрээслэх';
  priceDisplay: string;
  badgePrice: string;
  paymentSummary: string;
  paymentTags: string[];
  bankLoanAvailable?: boolean;
  installmentAvailable?: boolean;
  barterAllowed?: boolean;
  codesAndPhones: string[];
  metaTags: string[];
  coordinates: { lat: number; lng: number };
  contactPhone: string;
  phoneOperator: string;
  sourceUrl: string;
  postedDate?: string;
}

interface LocationExplorerViewProps {
  districtFilter: string;
  khorooFilter: string;
  monthFilter: string;
  paymentFilter: string;
  searchQuery: string;
  transactionFilter: TransactionFilter;
  propertyTypeFilter: PropertyTypeFilter;
  onChangePropertyTypeFilter: (pt: PropertyTypeFilter) => void;
  onChangeDistrict: (district: string) => void;
  onChangeKhoroo: (khoroo: string) => void;
  onFetchUneguiLive: () => void;
  isFetchingUnegui: boolean;
  officeTowers: OfficeTower[];
  residentialListings: ResidentialListing[];
  parkingListings: ParkingListing[];
  realEstateListings: RealEstateListing[];
  vehicleListings: VehicleListing[];
}

const OFFICE_FALLBACK_COORDS: Record<string, { lat: number; lng: number }> = {
  'minister-tower': { lat: 47.9154, lng: 106.9209 },
  'meru-tower': { lat: 47.9162, lng: 106.9182 },
  'icc-tower': { lat: 47.9157, lng: 106.9195 },
  'ayud-tower': { lat: 47.9144, lng: 106.9225 },
  'new-horizons-tower': { lat: 47.9136, lng: 106.9219 },
  'r-tower': { lat: 47.9178, lng: 106.9288 },
  'olympic-residence': { lat: 47.9131, lng: 106.9234 },
  'park-place': { lat: 47.9126, lng: 106.9168 },
  'mn-tower': { lat: 47.9218, lng: 106.9092 },
  'regis-place': { lat: 47.8982, lng: 106.9082 },
};

export const LocationExplorerView: React.FC<LocationExplorerViewProps> = ({
  districtFilter,
  khorooFilter,
  monthFilter,
  paymentFilter,
  searchQuery,
  transactionFilter,
  propertyTypeFilter,
  onChangePropertyTypeFilter,
  onChangeDistrict,
  onChangeKhoroo,
  onFetchUneguiLive,
  isFetchingUnegui,
  officeTowers,
  residentialListings,
  parkingListings,
  realEstateListings,
  vehicleListings,
}) => {
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const sectorFilter =
    propertyTypeFilter === 'office'
      ? 'Оффис талбай'
      : propertyTypeFilter === 'residential'
      ? 'Орон сууц'
      : propertyTypeFilter === 'parking'
      ? 'Дулаан зогсоол'
      : propertyTypeFilter.startsWith('real-estate:')
      ? 'Үл хөдлөх хөрөнгө'
      : propertyTypeFilter === 'vehicles'
      ? 'Автомашин'
      : 'Бүх салбар';

  const reSubCategory = propertyTypeFilter.startsWith('real-estate:')
    ? propertyTypeFilter.replace('real-estate:', '')
    : 'all';

  const allItems: UnifiedLocationItem[] = useMemo(() => {
    const offices: UnifiedLocationItem[] = officeTowers.map((t) => ({
      id: `loc-off-${t.id}`,
      sector: 'Оффис талбай',
      district: t.district,
      khoroo: t.khoroo,
      title: `${t.name} (${t.nameMn})`,
      subtitle: t.name,
      transactionType: 'Худалдах',
      priceDisplay: `${t.comparisonPriceMlnMnt.toFixed(1)} сая ₮/м² (${t.salePriceMinMlnMnt.toFixed(
        1
      )}–${t.salePriceMaxMlnMnt.toFixed(1)} сая)`,
      badgePrice: `${t.comparisonPriceMlnMnt.toFixed(1)}сая`,
      paymentSummary: t.paymentTerms.cashDiscountNote || t.detailedDescription,
      paymentTags: [
        t.paymentTerms.bankLoanAvailable ? 'Банкны зээл' : '',
        t.paymentTerms.installmentAvailable ? 'Хуваан төлөлт' : '',
        t.paymentTerms.barterAllowed ? 'Бартер' : '',
      ].filter(Boolean),
      bankLoanAvailable: t.paymentTerms.bankLoanAvailable,
      installmentAvailable: t.paymentTerms.installmentAvailable,
      barterAllowed: t.paymentTerms.barterAllowed,
      codesAndPhones: [
        t.exactSaleAdCode || '',
        t.exactLeaseAdCode || '',
        ...t.contacts.map((c) => c.phone),
      ].filter(Boolean),
      metaTags: [t.grade, t.zone, 'Оффис'],
      coordinates: OFFICE_FALLBACK_COORDS[t.id] || { lat: 47.9158, lng: 106.9212 },
      contactPhone: t.contacts[0]?.phone || '7712-1188',
      phoneOperator: t.contacts[0]?.operator || 'Юнител',
      sourceUrl: t.uneguiSaleSearchUrl,
    }));

    const res: UnifiedLocationItem[] = residentialListings.map((r) => ({
      id: `loc-${r.id}`,
      sector: 'Орон сууц',
      district: r.district,
      khoroo: r.khoroo,
      title: r.title,
      subtitle: `${r.projectName} (${r.rooms} өрөө)`,
      transactionType: r.transactionType,
      priceDisplay:
        r.transactionType === 'Худалдах'
          ? `${(r.pricePerSqmMnt / 1_000_000).toFixed(2)} сая ₮/м² · Нийт ${(
              r.totalPriceMnt / 1_000_000
            ).toFixed(1)} сая ₮`
          : `${(r.totalPriceMnt / 1_000_000).toFixed(2)} сая ₮/сар`,
      badgePrice:
        r.transactionType === 'Худалдах'
          ? `${(r.pricePerSqmMnt / 1_000_000).toFixed(1)}сая`
          : `${(r.totalPriceMnt / 1_000_000).toFixed(1)}с/сар`,
      paymentSummary: r.paymentConditionSummary,
      paymentTags: r.paymentTags,
      codesAndPhones: [r.adCode, r.contactPhone],
      metaTags: ['Орон сууц', `${r.rooms} өрөө`, r.transactionType, ...r.paymentTags],
      coordinates: r.coordinates,
      contactPhone: r.contactPhone,
      phoneOperator: r.phoneOperator,
      sourceUrl: r.sourceUrl,
      postedDate: r.postedDate,
    }));

    const parkings: UnifiedLocationItem[] = parkingListings.map((p) => ({
      id: `loc-${p.id}`,
      sector: 'Дулаан зогсоол',
      district: p.district,
      khoroo: p.khoroo,
      title: p.title,
      subtitle: `${p.projectName} (${p.category} · ${p.level})`,
      transactionType: p.transactionType,
      priceDisplay:
        p.transactionType === 'Худалдах'
          ? `${(p.priceMnt / 1_000_000).toFixed(1)} сая ₮ (${p.areaSqm} м²)`
          : `${p.priceMnt.toLocaleString()} ₮/сар (${p.areaSqm} м²)`,
      badgePrice:
        p.transactionType === 'Худалдах'
          ? `${(p.priceMnt / 1_000_000).toFixed(0)}сая`
          : `${Math.round(p.priceMnt / 1000)}к/сар`,
      paymentSummary: p.paymentConditionSummary,
      paymentTags: p.paymentTags,
      codesAndPhones: [p.adCode, p.contactPhone],
      metaTags: ['Дулаан зогсоол', 'Гараж', p.category, p.level, p.transactionType, ...p.paymentTags],
      coordinates: p.coordinates,
      contactPhone: p.contactPhone,
      phoneOperator: p.phoneOperator,
      sourceUrl: p.sourceUrl,
      postedDate: p.postedDate,
    }));

    const realEstates: UnifiedLocationItem[] = realEstateListings.map((re) => ({
      id: `loc-${re.id}`,
      sector: 'Үл хөдлөх хөрөнгө',
      realEstateCategory: re.category,
      district: re.district,
      khoroo: re.khoroo,
      title: re.title,
      subtitle: `${re.projectName} (${re.category})`,
      transactionType: re.transactionType,
      priceDisplay:
        re.transactionType === 'Худалдах'
          ? `${(re.totalPriceMnt / 1_000_000).toFixed(0)} сая ₮ (${re.areaSqm.toLocaleString()} м²)`
          : `${(re.totalPriceMnt / 1_000_000).toFixed(1)} сая ₮/сар`,
      badgePrice:
        re.transactionType === 'Худалдах'
          ? `${(re.totalPriceMnt / 1_000_000_000).toFixed(2)}тэр`
          : `${(re.totalPriceMnt / 1_000_000).toFixed(1)}с/сар`,
      paymentSummary: re.paymentConditionSummary,
      paymentTags: re.paymentTags,
      codesAndPhones: [re.adCode, re.contactPhone],
      metaTags: ['Үл хөдлөх хөрөнгө', re.category, re.transactionType, ...re.paymentTags],
      coordinates: re.coordinates,
      contactPhone: re.contactPhone,
      phoneOperator: re.phoneOperator,
      sourceUrl: re.sourceUrl,
      postedDate: re.postedDate,
    }));

    const vehicles: UnifiedLocationItem[] = vehicleListings.map((v) => ({
      id: `loc-${v.id}`,
      sector: 'Автомашин',
      district: v.district,
      khoroo: v.khoroo,
      title: v.title,
      subtitle: `${v.make} ${v.model} (${v.year})`,
      transactionType: v.transactionType,
      priceDisplay:
        v.transactionType === 'Худалдах'
          ? `${(v.priceMnt / 1_000_000).toFixed(1)} сая ₮`
          : `${v.priceMnt.toLocaleString()} ₮/${v.leaseUnit || 'өдөр'}`,
      badgePrice:
        v.transactionType === 'Худалдах'
          ? `${(v.priceMnt / 1_000_000).toFixed(1)}сая`
          : `${Math.round(v.priceMnt / 1000)}к`,
      paymentSummary: v.paymentConditionSummary,
      paymentTags: v.paymentTags,
      codesAndPhones: [v.adCode, v.contactPhone],
      metaTags: ['Автомашин', v.category, v.engineType, v.transactionType, ...v.paymentTags],
      coordinates: v.coordinates,
      contactPhone: v.contactPhone,
      phoneOperator: v.phoneOperator,
      sourceUrl: v.sourceUrl,
      postedDate: v.postedDate,
    }));

    return deduplicateByKeys([...offices, ...res, ...parkings, ...realEstates, ...vehicles], (item) => [
      `id:${item.id}`,
      `sig:${item.sector}|${item.district}|${item.khoroo}|${item.title}|${item.contactPhone}`,
    ]);
  }, [officeTowers, residentialListings, parkingListings, realEstateListings, vehicleListings]);

  // Base items matching global searchQuery, paymentFilter, monthFilter, and propertyTypeFilter (used for District/Khoroo counts)
  const searchAndPaymentMatchedItems = useMemo(() => {
    const scored = allItems
      .map((item) => {
        if (item.postedDate && !matchesMonthFilter(item.postedDate, monthFilter)) return null;
        if (sectorFilter !== 'Бүх салбар' && item.sector !== sectorFilter) return null;
        if (
          sectorFilter === 'Үл хөдлөх хөрөнгө' &&
          reSubCategory !== 'all' &&
          item.realEstateCategory !== reSubCategory
        ) {
          return null;
        }
        if (transactionFilter !== 'all' && item.transactionType !== transactionFilter) {
          return null;
        }
        if (
          !matchesPaymentFilter(item.paymentTags, paymentFilter, {
            bankLoanAvailable: item.bankLoanAvailable,
            installmentAvailable: item.installmentAvailable,
            barterAllowed: item.barterAllowed,
            summaryText: item.paymentSummary,
          })
        ) {
          return null;
        }
        const score = scoreExactSearchMatch(searchQuery, {
          primaryTitles: [item.subtitle, item.title],
          locations: [item.district, item.khoroo],
          codesAndPhones: item.codesAndPhones,
          metaTags: [item.sector, ...item.metaTags],
        });
        if (score <= 0) return null;
        return { item, score };
      })
      .filter((e): e is { item: UnifiedLocationItem; score: number } => e !== null);

    if (searchQuery.trim()) {
      scored.sort((a, b) => b.score - a.score);
    }
    return scored.map((e) => e.item);
  }, [allItems, monthFilter, sectorFilter, reSubCategory, transactionFilter, paymentFilter, searchQuery]);

  const filteredItems = useMemo(() => {
    return searchAndPaymentMatchedItems.filter((item) =>
      matchesDistrictAndKhoroo(item.district, item.khoroo, districtFilter, khorooFilter)
    );
  }, [searchAndPaymentMatchedItems, districtFilter, khorooFilter]);

  const mapPoints: SectorMapPoint[] = useMemo(() => {
    return filteredItems.map((it) => ({
      id: it.id,
      sectorLabel: it.sector,
      title: it.title,
      subtitle: it.subtitle,
      district: it.district,
      khoroo: it.khoroo,
      transactionType: it.transactionType,
      badgePrice: it.badgePrice,
      fullPriceLabel: it.priceDisplay,
      paymentSummary: it.paymentSummary,
      coordinates: it.coordinates,
      contactPhone: it.contactPhone,
      phoneOperator: it.phoneOperator,
      sourceUrl: it.sourceUrl,
    }));
  }, [filteredItems]);

  const activeDistrictInfo = UB_DISTRICTS_AND_KHOROOS.find(
    (d) => d.district === districtFilter
  );

  const selectedPoint =
    mapPoints.find((p) => p.id === selectedId) || mapPoints[0] || null;

  return (
    <div className="space-y-6">
      {/* 9 Districts & Khoroo Explorer Banner */}
      <section className="bg-slate-900 text-white rounded-xl p-5 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <div className="text-xs font-semibold text-amber-400">
              Улаанбаатар хотын бүх 9 дүүрэг · 204 хорооны нэгдсэн ангилал
            </div>
            <h1 className="text-xl sm:text-2xl font-bold text-white tracking-tight font-display flex items-center gap-2 mt-1">
              <Navigation className="w-5 h-5 text-blue-400" />
              <span>Байршил · Дүүрэг ба Хороогоор Ангилсан Судалгаа</span>
            </h1>
          </div>

          <div className="text-xs font-mono tabular-nums bg-slate-800 px-3.5 py-2 rounded-lg border border-slate-700 shrink-0">
            Идэвхтэй:{' '}
            <strong className="text-amber-400">
              {districtFilter} · {khorooFilter} · {formatMongolianMonthLabel(monthFilter)}
            </strong>{' '}
            ({filteredItems.length} зар)
          </div>
        </div>

        {/* All 9 UB Districts Compact Selector Grid */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-9 gap-2 pt-3 border-t border-slate-800">
          {UB_DISTRICTS_AND_KHOROOS.map((d) => {
            const distCount = searchAndPaymentMatchedItems.filter(
              (i) => i.district === d.district
            ).length;
            const isSelected = districtFilter === d.district;
            return (
              <button
                key={d.district}
                type="button"
                onClick={() => {
                  onChangeDistrict(isSelected ? 'Бүх дүүрэг' : d.district);
                  onChangeKhoroo('Бүх хороо');
                }}
                className={`text-left p-2.5 rounded-lg border transition-colors ${
                  isSelected
                    ? 'bg-blue-600 border-blue-400 text-white'
                    : 'bg-slate-800/60 border-slate-700/80 text-slate-200 hover:bg-slate-800'
                }`}
              >
                <div className="flex items-center justify-between gap-1">
                  <span className="font-mono text-xs font-bold opacity-85">
                    {d.shortName}
                  </span>
                  <span className="font-mono tabular-nums text-[11px] font-semibold">
                    {distCount}
                  </span>
                </div>
                <div className="font-semibold text-xs mt-1 truncate">
                  {d.district.replace(' дүүрэг', '')}
                </div>
                <div className="text-[11px] opacity-70 font-mono tabular-nums">
                  {d.khoroos.length} хороо
                </div>
              </button>
            );
          })}
        </div>

        {/* Tidy Khoroo Selector: Full Khoroo Dropdown (1..43) + Quick Active Khoroo Chips */}
        {activeDistrictInfo && (
          <div className="pt-3 border-t border-slate-800 flex flex-wrap items-center justify-between gap-3 text-xs">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-slate-300 font-semibold mr-1">
                {activeDistrictInfo.shortName} ({activeDistrictInfo.khoroos.length} хороо):
              </span>
              <button
                type="button"
                onClick={() => onChangeKhoroo('Бүх хороо')}
                className={`px-2.5 py-1 rounded-md font-semibold transition-colors ${
                  khorooFilter === 'Бүх хороо'
                    ? 'bg-white text-slate-900'
                    : 'bg-slate-800 text-slate-300 hover:text-white'
                }`}
              >
                Бүгд
              </button>
              {activeDistrictInfo.khoroos
                .map((k) => ({
                  k,
                  count: searchAndPaymentMatchedItems.filter((i) =>
                    matchesDistrictAndKhoroo(i.district, i.khoroo, activeDistrictInfo.district, k)
                  ).length,
                }))
                .filter((entry) => entry.count > 0 || khorooFilter === entry.k)
                .map((entry) => (
                  <button
                    key={entry.k}
                    type="button"
                    onClick={() => onChangeKhoroo(entry.k)}
                    className={`px-2.5 py-1 rounded-md font-semibold transition-colors ${
                      khorooFilter === entry.k
                        ? 'bg-amber-500 text-slate-950'
                        : 'bg-slate-800 text-slate-200 hover:bg-slate-700'
                    }`}
                  >
                    {entry.k} (<span className="font-mono tabular-nums">{entry.count}</span>)
                  </button>
                ))}
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <select
                value={khorooFilter}
                onChange={(e) => onChangeKhoroo(e.target.value)}
                aria-label="Бүх хорооноос сонгох"
                className="px-3 py-1.5 rounded-lg bg-slate-800 border border-slate-700 text-white text-xs font-medium focus:outline-none focus:ring-2 focus:ring-blue-500"
              >
                <option value="Бүх хороо">Бүх {activeDistrictInfo.khoroos.length} хороо...</option>
                {activeDistrictInfo.khoroos.map((k) => {
                  const cnt = searchAndPaymentMatchedItems.filter((i) =>
                    matchesDistrictAndKhoroo(i.district, i.khoroo, activeDistrictInfo.district, k)
                  ).length;
                  return (
                    <option key={k} value={k}>
                      {k} {cnt > 0 ? `(${cnt} зар)` : ''}
                    </option>
                  );
                })}
              </select>
            </div>
          </div>
        )}
      </section>

      {/* Sector & Property-Type Cross-Filter Bar */}
      <div className="bg-white border border-slate-200/90 rounded-2xl p-4 shadow-xs space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className="font-semibold text-slate-600 mr-1">Салбараар ангилах:</span>
            {[
              { label: 'Бүх салбар', value: 'all' as PropertyTypeFilter },
              { label: 'Оффис талбай', value: 'office' as PropertyTypeFilter },
              { label: 'Орон сууц', value: 'residential' as PropertyTypeFilter },
              { label: 'Дулаан зогсоол', value: 'parking' as PropertyTypeFilter },
              { label: 'Үл хөдлөх хөрөнгө', value: 'real-estate:all' as PropertyTypeFilter },
              { label: 'Автомашин', value: 'vehicles' as PropertyTypeFilter },
            ].map((sec) => {
              const isActive =
                sec.value === 'real-estate:all'
                  ? propertyTypeFilter.startsWith('real-estate:')
                  : propertyTypeFilter === sec.value;
              return (
                <button
                  key={sec.label}
                  type="button"
                  onClick={() => onChangePropertyTypeFilter(sec.value)}
                  className={`px-3 py-1.5 rounded-lg font-semibold transition-colors ${
                    isActive
                      ? 'bg-slate-900 text-white'
                      : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                  }`}
                >
                  {sec.label}
                </button>
              );
            })}
          </div>

          <span className="text-xs font-mono tabular-nums text-slate-500">
            Нийт: {filteredItems.length} байршил
          </span>
        </div>

        {(sectorFilter === 'Үл хөдлөх хөрөнгө' || sectorFilter === 'Бүх салбар') && (
          <div className="flex flex-wrap items-center gap-2 text-xs pt-2 border-t border-slate-100">
            <span className="font-semibold text-slate-600 mr-1">Үл хөдлөх хөрөнгийн төрөл:</span>
            {[
              { label: 'Бүгд', value: 'real-estate:all' as PropertyTypeFilter },
              {
                label: 'Үйлчилгээний талбай',
                value: 'real-estate:Үйлчилгээний талбай' as PropertyTypeFilter,
              },
              {
                label: 'Агуулах & Объект',
                value: 'real-estate:Агуулах & Объект' as PropertyTypeFilter,
              },
              { label: 'Хаус & АОС', value: 'real-estate:Хаус & АОС' as PropertyTypeFilter },
              { label: 'Газар', value: 'real-estate:Газар' as PropertyTypeFilter },
            ].map((sub) => (
              <button
                key={sub.value}
                type="button"
                onClick={() => onChangePropertyTypeFilter(sub.value)}
                className={`px-2.5 py-1 rounded-md font-semibold transition-colors ${
                  propertyTypeFilter === sub.value
                    ? 'bg-amber-600 text-white'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                }`}
              >
                {sub.label}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Google Map + Selected Location Card */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        <div className="lg:col-span-7">
          <SectorGoogleMap
            title={`Google Maps · ${districtFilter} (${khorooFilter})`}
            subtitle={sectorFilter}
            points={mapPoints}
            selectedId={selectedPoint?.id || null}
            onSelectPoint={(id) => setSelectedId(id || null)}
            defaultCenter={
              activeDistrictInfo?.center || { lat: 47.912, lng: 106.912 }
            }
            defaultZoom={activeDistrictInfo ? 13 : 12}
          />
        </div>

        <div className="lg:col-span-5 bg-white border border-slate-200/90 rounded-2xl p-5 shadow-xs flex flex-col justify-between space-y-4">
          {selectedPoint ? (
            <>
              <div className="space-y-3">
                <div className="border-b border-slate-200 pb-3">
                  <div className="text-xs font-semibold text-blue-700 flex items-center gap-1.5">
                    <MapPin className="w-3.5 h-3.5" />
                    <span>
                      {selectedPoint.sectorLabel} · {selectedPoint.district} ·{' '}
                      {selectedPoint.khoroo}
                    </span>
                  </div>
                  <h2 className="text-lg font-bold text-slate-900 mt-1 font-display">
                    {selectedPoint.subtitle}
                  </h2>
                </div>

                <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200">
                  <div className="text-xs text-slate-500">
                    {selectedPoint.transactionType} үнэ
                  </div>
                  <div className="text-lg font-bold font-mono tabular-nums text-slate-900 mt-0.5">
                    {selectedPoint.fullPriceLabel}
                  </div>
                </div>

                <div className="p-3.5 rounded-xl bg-amber-50/70 border border-amber-200/80 text-xs text-slate-800 space-y-1.5">
                  <div className="font-bold text-slate-900">Байршил & Төлбөрийн мэдээлэл:</div>
                  <p className="leading-relaxed">{selectedPoint.title}</p>
                  <p className="text-slate-700 pt-1 border-t border-amber-200/60">
                    {selectedPoint.paymentSummary}
                  </p>
                </div>
              </div>

              <div className="pt-3 border-t border-slate-200 flex flex-wrap items-center justify-between gap-2">
                <a
                  href={`tel:+976${selectedPoint.contactPhone.replace(/[^0-9]/g, '')}`}
                  className="px-3.5 py-2 rounded-lg bg-slate-900 text-white text-xs font-mono tabular-nums font-semibold hover:bg-blue-700 inline-flex items-center gap-1.5"
                >
                  <Phone className="w-3.5 h-3.5 text-emerald-400" />
                  <span>{selectedPoint.contactPhone}</span>
                </a>
                <a
                  href={selectedPoint.sourceUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-3.5 py-2 rounded-lg bg-blue-50 border border-blue-200 text-blue-800 text-xs font-semibold hover:bg-blue-100 inline-flex items-center gap-1.5"
                >
                  <span>Зар үзэх</span>
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
              </div>
            </>
          ) : (
            <div className="py-12 px-4 text-center space-y-3">
              <div className="text-xs text-slate-500">
                Сонгосон дүүрэг ({districtFilter}), хорооны ({khorooFilter}) бүртгэлд одоогоор зар алга.
              </div>
              <button
                type="button"
                onClick={onFetchUneguiLive}
                disabled={isFetchingUnegui}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold bg-blue-600 text-white hover:bg-blue-700 disabled:opacity-60"
              >
                {isFetchingUnegui ? (
                  <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Globe className="w-3.5 h-3.5" />
                )}
                <span>Unegui.mn-ээс энэ хорооны зар татах</span>
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Unified Cross-Sector Table Filtered by District & Khoroo */}
      <section className="bg-white border border-slate-200/90 rounded-2xl shadow-xs overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
          <h3 className="text-sm font-bold text-slate-900">
            Байршлаар Ангилсан Нэгдсэн Жагсаалт ({districtFilter} · {khorooFilter} ·{' '}
            {formatMongolianMonthLabel(monthFilter)})
          </h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                <th className="py-3 px-4">Дүүрэг & Хороо</th>
                <th className="py-3 px-4">Салбар</th>
                <th className="py-3 px-4">Ангилал</th>
                <th className="py-3 px-4">Нэр & Дэлгэрэнгүй</th>
                <th className="py-3 px-4 text-right">Үнэ / Үнэлгээ</th>
                <th className="py-3 px-4">Төлбөрийн нөхцөл</th>
                <th className="py-3 px-4">Эх сурвалж</th>
                <th className="py-3 px-4">Баталгаажсан утас & Оператор</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 text-xs">
              {filteredItems.map((item) => (
                <tr
                  key={item.id}
                  onClick={() => setSelectedId(item.id)}
                  className={`cursor-pointer transition-colors ${
                    selectedPoint?.id === item.id ? 'bg-blue-50/70' : 'hover:bg-slate-50'
                  }`}
                >
                  <td className="py-3.5 px-4 align-top">
                    <div className="font-bold text-slate-900">{item.district}</div>
                    <div className="text-blue-700 font-semibold">{item.khoroo}</div>
                  </td>
                  <td className="py-3.5 px-4 align-top font-semibold text-slate-800">
                    {item.sector}
                  </td>
                  <td className="py-3.5 px-4 align-top">
                    <span
                      className={`font-bold ${
                        item.transactionType === 'Худалдах'
                          ? 'text-blue-700'
                          : 'text-emerald-700'
                      }`}
                    >
                      {item.transactionType}
                    </span>
                  </td>
                  <td className="py-3.5 px-4 align-top max-w-xs">
                    <div className="font-bold text-slate-900">{item.subtitle}</div>
                    <div className="text-slate-600 line-clamp-2">{item.title}</div>
                  </td>
                  <td className="py-3.5 px-4 text-right font-mono tabular-nums font-bold text-slate-900 align-top">
                    {item.priceDisplay}
                  </td>
                  <td className="py-3.5 px-4 align-top max-w-xs text-slate-700">
                    <p className="line-clamp-2">{item.paymentSummary}</p>
                  </td>
                  <td className="py-3.5 px-4 align-top" onClick={(e) => e.stopPropagation()}>
                    <a
                      href={item.sourceUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-blue-50 border border-blue-200 text-blue-800 font-semibold whitespace-nowrap hover:bg-blue-100"
                    >
                      <span>Зар нээх</span>
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  </td>
                  <td className="py-3.5 px-4 align-top" onClick={(e) => e.stopPropagation()}>
                    <a
                      href={`tel:+976${item.contactPhone.replace(/[^0-9]/g, '')}`}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded bg-slate-900 text-white font-mono tabular-nums font-semibold hover:bg-blue-700"
                    >
                      <Phone className="w-3 h-3 text-emerald-400" />
                      <span>{item.contactPhone}</span>
                    </a>
                    <div className="text-[11px] text-emerald-700 flex items-center gap-1 mt-1">
                      <CheckCircle2 className="w-3 h-3 shrink-0" />
                      <span>{item.phoneOperator}</span>
                    </div>
                  </td>
                </tr>
              ))}
              {filteredItems.length === 0 && (
                <tr>
                  <td colSpan={8} className="py-10 px-4 text-center text-xs text-slate-500">
                    Сонгосон дүүрэг, хороо болон хайлтын шүүлтүүрт тохирох зар олдсонгүй.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
};
