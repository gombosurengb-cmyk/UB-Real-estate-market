import React, { useMemo, useState } from 'react';
import {
  Building,
  Car,
  CheckCircle2,
  ExternalLink,
  Globe,
  Home,
  KeyRound,
  Landmark,
  MapPin,
  Phone,
  Plus,
  RefreshCw,
  SquareParking,
  X,
} from 'lucide-react';
import {
  ParkingCategory,
  ParkingListing,
  RealEstateCategory,
  RealEstateListing,
  ResidentialListing,
  UB_DISTRICTS_AND_KHOROOS,
  VehicleCategory,
  VehicleListing,
} from '../data/multiSectorMarketData';
import { SectorGoogleMap, SectorMapPoint } from './SectorGoogleMap';
import {
  deduplicateByKeys,
  formatMongolianMonthLabel,
  matchesDistrictAndKhoroo,
  matchesMonthFilter,
  matchesPaymentFilter,
  scoreExactSearchMatch,
  TransactionFilter,
} from '../utils/searchAndFilter';

interface MultiSectorMarketViewProps {
  sector: 'residential' | 'parking' | 'real-estate' | 'vehicles';
  districtFilter: string;
  khorooFilter: string;
  monthFilter: string;
  paymentFilter: string;
  searchQuery: string;
  transactionFilter: TransactionFilter;
  onChangeTransactionFilter: (tx: TransactionFilter) => void;
  reCategoryFilter: string;
  onChangeReCategoryFilter: (cat: string) => void;
  onFetchUneguiLive: () => void;
  isFetchingUnegui: boolean;
  residentialListings: ResidentialListing[];
  parkingListings: ParkingListing[];
  realEstateListings: RealEstateListing[];
  vehicleListings: VehicleListing[];
  onAddResidential: (item: ResidentialListing) => void;
  onAddParking: (item: ParkingListing) => void;
  onAddRealEstate: (item: RealEstateListing) => void;
  onAddVehicle: (item: VehicleListing) => void;
}

export const MultiSectorMarketView: React.FC<MultiSectorMarketViewProps> = ({
  sector,
  districtFilter,
  khorooFilter,
  monthFilter,
  paymentFilter,
  searchQuery,
  transactionFilter,
  onChangeTransactionFilter,
  reCategoryFilter,
  onChangeReCategoryFilter,
  onFetchUneguiLive,
  isFetchingUnegui,
  residentialListings,
  parkingListings,
  realEstateListings,
  vehicleListings,
  onAddResidential,
  onAddParking,
  onAddRealEstate,
  onAddVehicle,
}) => {
  const [roomFilter, setRoomFilter] = useState<string>('all');
  const [parkingCategoryFilter, setParkingCategoryFilter] = useState<string>('all');
  const [vehCategoryFilter, setVehCategoryFilter] = useState<string>('all');
  const [vehEngineFilter, setVehEngineFilter] = useState<string>('all');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [showAddForm, setShowAddForm] = useState<boolean>(false);

  // Form states for adding new listing
  const [newTitle, setNewTitle] = useState('');
  const [newDistrict, setNewDistrict] = useState('Сүхбаатар дүүрэг');
  const [newKhoroo, setNewKhoroo] = useState('1-р хороо');
  const [newTxType, setNewTxType] = useState<'Худалдах' | 'Түрээслэх'>('Худалдах');
  const [newAreaOrYear, setNewAreaOrYear] = useState('75');
  const [newPrice, setNewPrice] = useState('5500000');
  const [newRoomsOrSubtype, setNewRoomsOrSubtype] = useState('3');
  const [newPhone, setNewPhone] = useState('9911-0000');
  const [newPaymentNote, setNewPaymentNote] = useState('Бэлэн болон банкны зээл');

  const filteredResidential = useMemo(() => {
    const deduped = deduplicateByKeys(residentialListings, (item) => [
      `id:${item.id}`,
      `sig:${item.adCode}|${item.transactionType}|${item.areaSqm}|${item.contactPhone}|${item.title}`,
    ]);

    const scored = deduped
      .map((item) => {
        if (!matchesMonthFilter(item.postedDate, monthFilter)) return null;
        if (!matchesDistrictAndKhoroo(item.district, item.khoroo, districtFilter, khorooFilter)) {
          return null;
        }
        if (transactionFilter !== 'all' && item.transactionType !== transactionFilter) return null;
        if (roomFilter !== 'all') {
          if (roomFilter === '4+' && item.rooms < 4) return null;
          if (roomFilter !== '4+' && item.rooms !== Number(roomFilter)) return null;
        }
        if (
          !matchesPaymentFilter(item.paymentTags, paymentFilter, {
            summaryText: item.paymentConditionSummary,
          })
        ) {
          return null;
        }

        const score = scoreExactSearchMatch(searchQuery, {
          primaryTitles: [item.projectName, item.title, `${item.rooms} өрөө`],
          locations: [item.district, item.khoroo, item.locationNote],
          codesAndPhones: [item.adCode, item.contactPhone],
          metaTags: ['Орон сууц', item.transactionType, item.floor, ...item.paymentTags],
        });
        if (score <= 0) return null;
        return { item, score };
      })
      .filter((entry): entry is { item: ResidentialListing; score: number } => entry !== null);

    if (searchQuery.trim()) {
      scored.sort((a, b) => b.score - a.score);
    }
    return scored.map((entry) => entry.item);
  }, [
    residentialListings,
    monthFilter,
    districtFilter,
    khorooFilter,
    transactionFilter,
    paymentFilter,
    searchQuery,
    roomFilter,
  ]);

  const filteredParking = useMemo(() => {
    const deduped = deduplicateByKeys(parkingListings, (item) => [
      `id:${item.id}`,
      `sig:${item.adCode}|${item.transactionType}|${item.areaSqm}|${item.contactPhone}|${item.title}`,
    ]);

    const scored = deduped
      .map((item) => {
        if (!matchesMonthFilter(item.postedDate, monthFilter)) return null;
        if (!matchesDistrictAndKhoroo(item.district, item.khoroo, districtFilter, khorooFilter)) {
          return null;
        }
        if (transactionFilter !== 'all' && item.transactionType !== transactionFilter) return null;
        if (parkingCategoryFilter !== 'all' && item.category !== parkingCategoryFilter) return null;
        if (
          !matchesPaymentFilter(item.paymentTags, paymentFilter, {
            summaryText: item.paymentConditionSummary,
          })
        ) {
          return null;
        }

        const score = scoreExactSearchMatch(searchQuery, {
          primaryTitles: [item.projectName, item.title, item.category],
          locations: [item.district, item.khoroo, item.locationNote],
          codesAndPhones: [item.adCode, item.contactPhone],
          metaTags: ['Дулаан зогсоол', 'Гараж', item.level, item.transactionType, ...item.paymentTags],
        });
        if (score <= 0) return null;
        return { item, score };
      })
      .filter((entry): entry is { item: ParkingListing; score: number } => entry !== null);

    if (searchQuery.trim()) {
      scored.sort((a, b) => b.score - a.score);
    }
    return scored.map((entry) => entry.item);
  }, [
    parkingListings,
    monthFilter,
    districtFilter,
    khorooFilter,
    transactionFilter,
    paymentFilter,
    searchQuery,
    parkingCategoryFilter,
  ]);

  const filteredRealEstate = useMemo(() => {
    const deduped = deduplicateByKeys(realEstateListings, (item) => [
      `id:${item.id}`,
      `sig:${item.adCode}|${item.transactionType}|${item.areaSqm}|${item.contactPhone}|${item.title}`,
    ]);

    const scored = deduped
      .map((item) => {
        if (!matchesMonthFilter(item.postedDate, monthFilter)) return null;
        if (!matchesDistrictAndKhoroo(item.district, item.khoroo, districtFilter, khorooFilter)) {
          return null;
        }
        if (transactionFilter !== 'all' && item.transactionType !== transactionFilter) return null;
        if (reCategoryFilter !== 'all' && item.category !== reCategoryFilter) return null;
        if (
          !matchesPaymentFilter(item.paymentTags, paymentFilter, {
            summaryText: item.paymentConditionSummary,
          })
        ) {
          return null;
        }

        const score = scoreExactSearchMatch(searchQuery, {
          primaryTitles: [item.projectName, item.title, item.category],
          locations: [item.district, item.khoroo, item.locationNote],
          codesAndPhones: [item.adCode, item.contactPhone],
          metaTags: ['Үл хөдлөх хөрөнгө', item.transactionType, ...item.paymentTags],
        });
        if (score <= 0) return null;
        return { item, score };
      })
      .filter((entry): entry is { item: RealEstateListing; score: number } => entry !== null);

    if (searchQuery.trim()) {
      scored.sort((a, b) => b.score - a.score);
    }
    return scored.map((entry) => entry.item);
  }, [
    realEstateListings,
    monthFilter,
    districtFilter,
    khorooFilter,
    transactionFilter,
    paymentFilter,
    searchQuery,
    reCategoryFilter,
  ]);

  const filteredVehicles = useMemo(() => {
    const deduped = deduplicateByKeys(vehicleListings, (item) => [
      `id:${item.id}`,
      `sig:${item.adCode}|${item.transactionType}|${item.make}|${item.model}|${item.year}|${item.contactPhone}`,
    ]);

    const scored = deduped
      .map((item) => {
        if (!matchesMonthFilter(item.postedDate, monthFilter)) return null;
        if (!matchesDistrictAndKhoroo(item.district, item.khoroo, districtFilter, khorooFilter)) {
          return null;
        }
        if (transactionFilter !== 'all' && item.transactionType !== transactionFilter) return null;
        if (vehCategoryFilter !== 'all' && item.category !== vehCategoryFilter) return null;
        if (vehEngineFilter !== 'all' && item.engineType !== vehEngineFilter) return null;
        if (
          !matchesPaymentFilter(item.paymentTags, paymentFilter, {
            summaryText: item.paymentConditionSummary,
          })
        ) {
          return null;
        }

        const score = scoreExactSearchMatch(searchQuery, {
          primaryTitles: [`${item.make} ${item.model}`, item.title, String(item.year)],
          locations: [item.district, item.khoroo, item.locationNote],
          codesAndPhones: [item.adCode, item.contactPhone],
          metaTags: ['Автомашин', item.category, item.engineType, item.transmission, item.transactionType, ...item.paymentTags],
        });
        if (score <= 0) return null;
        return { item, score };
      })
      .filter((entry): entry is { item: VehicleListing; score: number } => entry !== null);

    if (searchQuery.trim()) {
      scored.sort((a, b) => b.score - a.score);
    }
    return scored.map((entry) => entry.item);
  }, [
    vehicleListings,
    monthFilter,
    districtFilter,
    khorooFilter,
    transactionFilter,
    paymentFilter,
    searchQuery,
    vehCategoryFilter,
    vehEngineFilter,
  ]);

  // Build uniform map points for SectorGoogleMap
  const mapPoints: SectorMapPoint[] = useMemo(() => {
    if (sector === 'residential') {
      return filteredResidential.map((r) => ({
        id: r.id,
        sectorLabel: 'Орон сууц',
        title: r.title,
        subtitle: `${r.projectName} (${r.rooms} өрөө)`,
        district: r.district,
        khoroo: r.khoroo,
        transactionType: r.transactionType,
        badgePrice:
          r.transactionType === 'Худалдах'
            ? `${(r.pricePerSqmMnt / 1_000_000).toFixed(1)}сая`
            : `${(r.totalPriceMnt / 1_000_000).toFixed(1)}с/сар`,
        fullPriceLabel:
          r.transactionType === 'Худалдах'
            ? `${(r.pricePerSqmMnt / 1_000_000).toFixed(2)} сая ₮/м² (${(
                r.totalPriceMnt / 1_000_000
              ).toFixed(1)} сая ₮)`
            : `${(r.totalPriceMnt / 1_000_000).toFixed(2)} сая ₮/сар (${r.areaSqm} м²)`,
        paymentSummary: r.paymentConditionSummary,
        coordinates: r.coordinates,
        contactPhone: r.contactPhone,
        phoneOperator: r.phoneOperator,
        sourceUrl: r.sourceUrl,
      }));
    }
    if (sector === 'parking') {
      return filteredParking.map((p) => ({
        id: p.id,
        sectorLabel: p.category,
        title: p.title,
        subtitle: `${p.projectName} (${p.level})`,
        district: p.district,
        khoroo: p.khoroo,
        transactionType: p.transactionType,
        badgePrice:
          p.transactionType === 'Худалдах'
            ? `${(p.priceMnt / 1_000_000).toFixed(0)}сая`
            : `${Math.round(p.priceMnt / 1000)}к/сар`,
        fullPriceLabel:
          p.transactionType === 'Худалдах'
            ? `${(p.priceMnt / 1_000_000).toFixed(1)} сая ₮ (${p.areaSqm} м²)`
            : `${p.priceMnt.toLocaleString()} ₮/сар (${p.areaSqm} м²)`,
        paymentSummary: p.paymentConditionSummary,
        coordinates: p.coordinates,
        contactPhone: p.contactPhone,
        phoneOperator: p.phoneOperator,
        sourceUrl: p.sourceUrl,
      }));
    }
    if (sector === 'real-estate') {
      return filteredRealEstate.map((re) => ({
        id: re.id,
        sectorLabel: re.category,
        title: re.title,
        subtitle: re.projectName,
        district: re.district,
        khoroo: re.khoroo,
        transactionType: re.transactionType,
        badgePrice:
          re.transactionType === 'Худалдах'
            ? `${(re.totalPriceMnt / 1_000_000_000).toFixed(2)}тэр`
            : `${(re.totalPriceMnt / 1_000_000).toFixed(1)}с/сар`,
        fullPriceLabel:
          re.transactionType === 'Худалдах'
            ? `${(re.totalPriceMnt / 1_000_000).toFixed(0)} сая ₮ (${re.areaSqm.toLocaleString()} м²)`
            : `${(re.totalPriceMnt / 1_000_000).toFixed(1)} сая ₮/сар (${re.pricePerSqmMnt.toLocaleString()} ₮/м²)`,
        paymentSummary: re.paymentConditionSummary,
        coordinates: re.coordinates,
        contactPhone: re.contactPhone,
        phoneOperator: re.phoneOperator,
        sourceUrl: re.sourceUrl,
      }));
    }
    return filteredVehicles.map((v) => ({
      id: v.id,
      sectorLabel: `${v.category} · ${v.engineType}`,
      title: v.title,
      subtitle: `${v.make} ${v.model} (${v.year})`,
      district: v.district,
      khoroo: v.khoroo,
      transactionType: v.transactionType,
      badgePrice:
        v.transactionType === 'Худалдах'
          ? `${(v.priceMnt / 1_000_000).toFixed(1)}сая`
          : v.leaseUnit === 'өдөр'
          ? `${Math.round(v.priceMnt / 1000)}к/өдөр`
          : `${(v.priceMnt / 1_000_000).toFixed(1)}с/сар`,
      fullPriceLabel:
        v.transactionType === 'Худалдах'
          ? `${(v.priceMnt / 1_000_000).toFixed(1)} сая ₮`
          : `${v.priceMnt.toLocaleString()} ₮/${v.leaseUnit || 'өдөр'}`,
      paymentSummary: v.paymentConditionSummary,
      coordinates: v.coordinates,
      contactPhone: v.contactPhone,
      phoneOperator: v.phoneOperator,
      sourceUrl: v.sourceUrl,
    }));
  }, [sector, filteredResidential, filteredParking, filteredRealEstate, filteredVehicles]);

  const activePoint =
    mapPoints.find((p) => p.id === selectedId) || mapPoints[0] || null;

  // Compute summary stats per sector
  const summaryStats = useMemo(() => {
    if (sector === 'residential') {
      const sales = filteredResidential.filter((r) => r.transactionType === 'Худалдах');
      const leases = filteredResidential.filter((r) => r.transactionType === 'Түрээслэх');
      const avgSaleSqm =
        sales.length > 0
          ? sales.reduce((s, r) => s + r.pricePerSqmMnt, 0) / sales.length / 1_000_000
          : 0;
      const avgLeaseMonth =
        leases.length > 0
          ? leases.reduce((s, r) => s + r.totalPriceMnt, 0) / leases.length / 1_000_000
          : 0;
      return {
        totalCount: filteredResidential.length,
        saleCount: sales.length,
        leaseCount: leases.length,
        primaryMetricLabel: 'Дундаж худалдах үнэ (1 м²)',
        primaryMetricValue: `${avgSaleSqm.toFixed(2)} сая ₮/м²`,
        secondaryMetricLabel: 'Дундаж сарын түрээс',
        secondaryMetricValue: `${avgLeaseMonth.toFixed(2)} сая ₮/сар`,
      };
    }
    if (sector === 'parking') {
      const sales = filteredParking.filter((p) => p.transactionType === 'Худалдах');
      const leases = filteredParking.filter((p) => p.transactionType === 'Түрээслэх');
      const avgSaleMln =
        sales.length > 0
          ? sales.reduce((s, p) => s + p.priceMnt, 0) / sales.length / 1_000_000
          : 0;
      const avgLeaseMnt =
        leases.length > 0
          ? Math.round(leases.reduce((s, p) => s + p.priceMnt, 0) / leases.length)
          : 0;
      return {
        totalCount: filteredParking.length,
        saleCount: sales.length,
        leaseCount: leases.length,
        primaryMetricLabel: 'Дулаан зогсоолын дундаж худалдах үнэ',
        primaryMetricValue: `${avgSaleMln.toFixed(1)} сая ₮`,
        secondaryMetricLabel: 'Сарын түрээсийн дундаж үнэ',
        secondaryMetricValue: `${avgLeaseMnt.toLocaleString()} ₮/сар`,
      };
    }
    if (sector === 'real-estate') {
      const sales = filteredRealEstate.filter((r) => r.transactionType === 'Худалдах');
      const leases = filteredRealEstate.filter((r) => r.transactionType === 'Түрээслэх');
      const avgTotalSaleBln =
        sales.length > 0
          ? sales.reduce((s, r) => s + r.totalPriceMnt, 0) / sales.length / 1_000_000_000
          : 0;
      const avgLeaseSqm =
        leases.length > 0
          ? Math.round(leases.reduce((s, r) => s + r.pricePerSqmMnt, 0) / leases.length)
          : 0;
      return {
        totalCount: filteredRealEstate.length,
        saleCount: sales.length,
        leaseCount: leases.length,
        primaryMetricLabel: 'Худалдах хөрөнгийн дундаж дүн',
        primaryMetricValue: `${avgTotalSaleBln.toFixed(2)} тэрбум ₮`,
        secondaryMetricLabel: 'Түрээсийн дундаж үнэ (1 м²)',
        secondaryMetricValue: `${avgLeaseSqm.toLocaleString()} ₮/м²`,
      };
    }
    const sales = filteredVehicles.filter((v) => v.transactionType === 'Худалдах');
    const leases = filteredVehicles.filter((v) => v.transactionType === 'Түрээслэх');
    const avgCarPriceMln =
      sales.length > 0
        ? sales.reduce((s, v) => s + v.priceMnt, 0) / sales.length / 1_000_000
        : 0;
    const minCarMln =
      sales.length > 0 ? Math.min(...sales.map((v) => v.priceMnt)) / 1_000_000 : 0;
    const maxCarMln =
      sales.length > 0 ? Math.max(...sales.map((v) => v.priceMnt)) / 1_000_000 : 0;
    return {
      totalCount: filteredVehicles.length,
      saleCount: sales.length,
      leaseCount: leases.length,
      primaryMetricLabel: 'Автомашины дундаж худалдах үнэ',
      primaryMetricValue: `${avgCarPriceMln.toFixed(1)} сая ₮`,
      secondaryMetricLabel: 'Худалдах үнийн интервал',
      secondaryMetricValue: `${minCarMln.toFixed(1)} – ${maxCarMln.toFixed(1)} сая ₮`,
    };
  }, [sector, filteredResidential, filteredParking, filteredRealEstate, filteredVehicles]);

  const handleSaveNewItem = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim()) return;
    const distInfo =
      UB_DISTRICTS_AND_KHOROOS.find((d) => d.district === newDistrict) ||
      UB_DISTRICTS_AND_KHOROOS[0];
    const jitterLat = distInfo.center.lat + (Math.random() - 0.5) * 0.008;
    const jitterLng = distInfo.center.lng + (Math.random() - 0.5) * 0.012;
    const id = `${sector}-${Date.now()}`;
    const adCode = `#${Math.floor(10878000 + Math.random() * 9000)}`;
    const today = new Date().toISOString().slice(0, 10);

    if (sector === 'residential') {
      const area = Number(newAreaOrYear) || 65;
      const pSqm = Number(newPrice) || 4500000;
      const total = newTxType === 'Худалдах' ? area * pSqm : pSqm;
      onAddResidential({
        id,
        adCode,
        projectName: newTitle.split(',')[0].slice(0, 26),
        title: newTitle.trim(),
        district: newDistrict,
        khoroo: newKhoroo,
        locationNote: `${newDistrict}, ${newKhoroo}`,
        transactionType: newTxType,
        rooms: Number(newRoomsOrSubtype) || 2,
        areaSqm: area,
        floor: '5/16 давхар',
        pricePerSqmMnt: newTxType === 'Худалдах' ? pSqm : Math.round(pSqm / area),
        totalPriceMnt: total,
        paymentConditionSummary: newPaymentNote,
        paymentTags: ['Бэлэн', 'Банкны зээл'],
        coordinates: { lat: jitterLat, lng: jitterLng },
        contactPhone: newPhone,
        phoneOperator: 'Мобиком / Юнител',
        contactName: 'Шинээр нэмсэн зар',
        sourceUrl: 'https://www.unegui.mn/l-hdlh/l-hdlh-zarna/oron-suuts-zarna/',
        postedDate: today,
      });
    } else if (sector === 'parking') {
      const area = Number(newAreaOrYear) || 18;
      const price = Number(newPrice) || (newTxType === 'Худалдах' ? 48000000 : 450000);
      const validCats: ParkingCategory[] = [
        'B1/B2 Дулаан зогсоол',
        'Давхар зогсоол',
        'Бие даасан гараж',
        'Гадна зогсоол',
      ];
      const parkCat = validCats.includes(newRoomsOrSubtype as ParkingCategory)
        ? (newRoomsOrSubtype as ParkingCategory)
        : 'B1/B2 Дулаан зогсоол';
      onAddParking({
        id,
        adCode,
        category: parkCat,
        projectName: newTitle.split(',')[0].slice(0, 28),
        title: newTitle.trim(),
        district: newDistrict,
        khoroo: newKhoroo,
        locationNote: `${newDistrict}, ${newKhoroo}`,
        transactionType: newTxType,
        areaSqm: area,
        level: 'B1 давхар',
        priceMnt: price,
        paymentConditionSummary: newPaymentNote,
        paymentTags: ['Бэлэн'],
        coordinates: { lat: jitterLat, lng: jitterLng },
        contactPhone: newPhone,
        phoneOperator: 'Мобиком / Юнител',
        contactName: 'Шинээр нэмсэн зар',
        sourceUrl: 'https://www.unegui.mn/l-hdlh/l-hdlh-zarna/garaj/',
        postedDate: today,
      });
    } else if (sector === 'real-estate') {
      const area = Number(newAreaOrYear) || 150;
      const pSqm = Number(newPrice) || 6000000;
      onAddRealEstate({
        id,
        adCode,
        category: (newRoomsOrSubtype as RealEstateCategory) || 'Үйлчилгээний талбай',
        projectName: newTitle.split(',')[0].slice(0, 26),
        title: newTitle.trim(),
        district: newDistrict,
        khoroo: newKhoroo,
        locationNote: `${newDistrict}, ${newKhoroo}`,
        transactionType: newTxType,
        areaSqm: area,
        pricePerSqmMnt: pSqm,
        totalPriceMnt: area * pSqm,
        paymentConditionSummary: newPaymentNote,
        paymentTags: ['Бэлэн', 'Банкны зээл'],
        coordinates: { lat: jitterLat, lng: jitterLng },
        contactPhone: newPhone,
        phoneOperator: 'Мобиком / Юнител',
        contactName: 'Шинээр нэмсэн зар',
        sourceUrl: 'https://www.unegui.mn/l-hdlh/l-hdlh-zarna/',
        postedDate: today,
      });
    } else {
      const year = Number(newAreaOrYear) || 2021;
      const price = Number(newPrice) || 45000000;
      onAddVehicle({
        id,
        adCode,
        category: (newRoomsOrSubtype as VehicleCategory) || 'Суудлын машин',
        make: newTitle.split(' ')[0] || 'Toyota',
        model: newTitle.split(' ').slice(1, 3).join(' ') || 'Model',
        year,
        importYear: 2026,
        engineType: 'Гибрид',
        engineCc: '2,000cc',
        transmission: 'Автомат',
        mileageKm: 50000,
        title: newTitle.trim(),
        district: newDistrict,
        khoroo: newKhoroo,
        locationNote: `${newDistrict}, ${newKhoroo}`,
        transactionType: newTxType,
        priceMnt: price,
        leaseUnit: newTxType === 'Түрээслэх' ? 'өдөр' : undefined,
        paymentConditionSummary: newPaymentNote,
        paymentTags: ['Бэлэн', 'ББСБ лизинг'],
        coordinates: { lat: jitterLat, lng: jitterLng },
        contactPhone: newPhone,
        phoneOperator: 'Мобиком / Юнител',
        contactName: 'Шинээр нэмсэн авто зар',
        sourceUrl: 'https://www.unegui.mn/avto-mashin/-avtomashin-zarna/',
        postedDate: today,
      });
    }
    setNewTitle('');
    setShowAddForm(false);
  };

  const sectorHeading =
    sector === 'residential'
      ? {
          kicker: 'Орон сууцны зах зээлийн судалгаа · Дүүрэг & Хорооны ангилал',
          title: 'Орон Сууц Худалдах болон Түрээслэх Үнийн Судалгаа',
          icon: <Home className="w-5 h-5 text-blue-400" />,
        }
      : sector === 'parking'
      ? {
          kicker: 'B1/B2 дулаан зогсоол, давхар зогсоол & гаражийн судалгаа',
          title: 'Дулаан Зогсоол & Гараж Худалдах, Түрээслэх Судалгаа',
          icon: <SquareParking className="w-5 h-5 text-cyan-400" />,
        }
      : sector === 'real-estate'
      ? {
          kicker: 'Арилжааны ба бусад үл хөдлөх хөрөнгийн судалгаа',
          title: 'Үл Хөдлөх Хөрөнгө (Үйлчилгээ, Объект, Хаус, Газар)',
          icon: <Building className="w-5 h-5 text-amber-400" />,
        }
      : {
          kicker: 'Улаанбаатар хотын авто зах, шоурум болон лизингийн судалгаа',
          title: 'Автомашин Худалдах болон Түрээслэх Үнийн Судалгаа',
          icon: <Car className="w-5 h-5 text-emerald-400" />,
        };

  return (
    <div className="space-y-6">
      {/* Clean Executive Sector Header */}
      <section className="bg-slate-900 text-white rounded-xl p-5 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-400">
              <span>{sectorHeading.kicker}</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono tabular-nums text-amber-400">
                {districtFilter} / {khorooFilter} · {formatMongolianMonthLabel(monthFilter)}
              </span>
            </div>
            <h1 className="text-xl sm:text-2xl font-bold text-white tracking-tight font-display flex items-center gap-2.5">
              {sectorHeading.icon}
              <span>{sectorHeading.title}</span>
            </h1>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <div className="flex items-center gap-1 bg-slate-800 p-1 rounded-lg border border-slate-700">
              <button
                type="button"
                onClick={() => onChangeTransactionFilter('all')}
                className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
                  transactionFilter === 'all'
                    ? 'bg-white text-slate-900'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                Бүгд ({summaryStats.totalCount})
              </button>
              <button
                type="button"
                onClick={() => onChangeTransactionFilter('Худалдах')}
                className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap flex items-center gap-1 ${
                  transactionFilter === 'Худалдах'
                    ? 'bg-blue-600 text-white'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                <Landmark className="w-3.5 h-3.5" />
                <span>Худалдах ({summaryStats.saleCount})</span>
              </button>
              <button
                type="button"
                onClick={() => onChangeTransactionFilter('Түрээслэх')}
                className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap flex items-center gap-1 ${
                  transactionFilter === 'Түрээслэх'
                    ? 'bg-emerald-600 text-white'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                <KeyRound className="w-3.5 h-3.5" />
                <span>Түрээслэх ({summaryStats.leaseCount})</span>
              </button>
            </div>

            <button
              type="button"
              onClick={() => setShowAddForm(!showAddForm)}
              className="px-3.5 py-2 text-xs font-semibold bg-slate-800 hover:bg-slate-700 border border-slate-700 text-white rounded-lg transition-colors inline-flex items-center gap-1.5 whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Шинэ зар нэмэх</span>
            </button>
          </div>
        </div>

        {/* Concise Tabular Summary Row */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-3 border-t border-slate-800">
          <div className="flex items-baseline justify-between gap-4 bg-slate-800/50 border border-slate-700/60 rounded-lg px-4 py-3">
            <div>
              <div className="text-xs text-slate-400">{summaryStats.primaryMetricLabel}</div>
              <div className="text-xl font-bold font-mono tabular-nums text-amber-400 mt-0.5">
                {summaryStats.primaryMetricValue}
              </div>
            </div>
            <div className="text-xs text-slate-400 font-mono tabular-nums text-right">
              {districtFilter} · {khorooFilter}
            </div>
          </div>

          <div className="flex items-baseline justify-between gap-4 bg-slate-800/50 border border-slate-700/60 rounded-lg px-4 py-3">
            <div>
              <div className="text-xs text-slate-400">{summaryStats.secondaryMetricLabel}</div>
              <div className="text-xl font-bold font-mono tabular-nums text-white mt-0.5">
                {summaryStats.secondaryMetricValue}
              </div>
            </div>
            <div className="text-xs text-emerald-300 font-mono tabular-nums text-right">
              Идэвхтэй: {summaryStats.totalCount} зар
            </div>
          </div>
        </div>
      </section>

      {/* Inline Add Form */}
      {showAddForm && (
        <form
          onSubmit={handleSaveNewItem}
          className="bg-white border border-slate-200 rounded-2xl p-5 shadow-xs space-y-4"
        >
          <div className="flex items-center justify-between border-b border-slate-200 pb-3">
            <h3 className="text-sm font-bold text-slate-900">
              Сонгосон ангилалд баталгаажсан шинэ зар нэмэх
            </h3>
            <button
              type="button"
              onClick={() => setShowAddForm(false)}
              className="p-1 text-slate-500 hover:text-slate-800"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
            <div className="sm:col-span-2">
              <label className="block font-semibold text-slate-700 mb-1">Зарын гарчиг</label>
              <input
                type="text"
                required
                value={newTitle}
                onChange={(e) => setNewTitle(e.target.value)}
                placeholder={
                  sector === 'vehicles'
                    ? 'Ж: Lexus RX 450h (2020/2026) зарна'
                    : sector === 'parking'
                    ? 'Ж: СБД 1-р хороо, Minister Tower B1 дулаан зогсоол зарна'
                    : 'Ж: СБД 1-р хороо, 85 м² 3 өрөө байр худалдана'
                }
                className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg"
              />
            </div>

            <div>
              <label className="block font-semibold text-slate-700 mb-1">Дүүрэг</label>
              <select
                value={newDistrict}
                onChange={(e) => {
                  const dist = e.target.value;
                  setNewDistrict(dist);
                  const found = UB_DISTRICTS_AND_KHOROOS.find((d) => d.district === dist);
                  if (found && found.khoroos[0]) setNewKhoroo(found.khoroos[0]);
                }}
                className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg"
              >
                {UB_DISTRICTS_AND_KHOROOS.map((d) => (
                  <option key={d.district} value={d.district}>
                    {d.district}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block font-semibold text-slate-700 mb-1">Хороо</label>
              <select
                value={newKhoroo}
                onChange={(e) => setNewKhoroo(e.target.value)}
                className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg"
              >
                {(
                  UB_DISTRICTS_AND_KHOROOS.find((d) => d.district === newDistrict)?.khoroos ||
                  []
                ).map((k) => (
                  <option key={k} value={k}>
                    {k}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block font-semibold text-slate-700 mb-1">Ангилал</label>
              <select
                value={newTxType}
                onChange={(e) => setNewTxType(e.target.value as 'Худалдах' | 'Түрээслэх')}
                className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg"
              >
                <option value="Худалдах">Худалдах</option>
                <option value="Түрээслэх">Түрээслэх</option>
              </select>
            </div>

            <div>
              <label className="block font-semibold text-slate-700 mb-1">
                {sector === 'vehicles' ? 'Үйлдвэрлэсэн он' : 'Талбай (м²)'}
              </label>
              <input
                type="number"
                value={newAreaOrYear}
                onChange={(e) => setNewAreaOrYear(e.target.value)}
                className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg font-mono"
              />
            </div>

            <div>
              <label className="block font-semibold text-slate-700 mb-1">
                {sector === 'vehicles' || sector === 'parking'
                  ? newTxType === 'Худалдах'
                    ? 'Нийт үнэ (₮)'
                    : 'Сарын / Өдрийн түрээс (₮)'
                  : newTxType === 'Худалдах'
                  ? '1 м² үнэ (₮)'
                  : 'Сарын түрээс (₮)'}
              </label>
              <input
                type="number"
                value={newPrice}
                onChange={(e) => setNewPrice(e.target.value)}
                className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg font-mono"
              />
            </div>

            <div>
              <label className="block font-semibold text-slate-700 mb-1">
                {sector === 'residential'
                  ? 'Өрөөний тоо'
                  : sector === 'parking'
                  ? 'Зогсоолын төрөл'
                  : sector === 'real-estate'
                  ? 'Төрөл'
                  : 'Ангилал'}
              </label>
              {sector === 'residential' ? (
                <select
                  value={newRoomsOrSubtype}
                  onChange={(e) => setNewRoomsOrSubtype(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg"
                >
                  <option value="1">1 өрөө</option>
                  <option value="2">2 өрөө</option>
                  <option value="3">3 өрөө</option>
                  <option value="4">4+ өрөө</option>
                </select>
              ) : sector === 'parking' ? (
                <select
                  value={newRoomsOrSubtype}
                  onChange={(e) => setNewRoomsOrSubtype(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg"
                >
                  <option value="B1/B2 Дулаан зогсоол">B1/B2 Дулаан зогсоол</option>
                  <option value="Давхар зогсоол">Давхар зогсоол</option>
                  <option value="Бие даасан гараж">Бие даасан гараж</option>
                  <option value="Гадна зогсоол">Гадна зогсоол</option>
                </select>
              ) : sector === 'real-estate' ? (
                <select
                  value={newRoomsOrSubtype}
                  onChange={(e) => setNewRoomsOrSubtype(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg"
                >
                  <option value="Үйлчилгээний талбай">Үйлчилгээний талбай</option>
                  <option value="Агуулах & Объект">Агуулах & Объект</option>
                  <option value="Хаус & АОС">Хаус & АОС</option>
                  <option value="Газар">Газар</option>
                </select>
              ) : (
                <select
                  value={newRoomsOrSubtype}
                  onChange={(e) => setNewRoomsOrSubtype(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg"
                >
                  <option value="Жийп / SUV">Жийп / SUV</option>
                  <option value="Суудлын машин">Суудлын машин</option>
                  <option value="Гибрид / Цахилгаан">Гибрид / Цахилгаан</option>
                  <option value="Ачааны & Бизнес">Ачааны & Бизнес</option>
                </select>
              )}
            </div>

            <div>
              <label className="block font-semibold text-slate-700 mb-1">Утасны дугаар</label>
              <input
                type="text"
                value={newPhone}
                onChange={(e) => setNewPhone(e.target.value)}
                className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg font-mono"
              />
            </div>

            <div className="sm:col-span-2 lg:col-span-3">
              <label className="block font-semibold text-slate-700 mb-1">Төлбөрийн нөхцөл</label>
              <input
                type="text"
                value={newPaymentNote}
                onChange={(e) => setNewPaymentNote(e.target.value)}
                className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg"
              />
            </div>
          </div>

          <div className="flex justify-end gap-2">
            <button
              type="submit"
              className="px-4 py-2 text-xs font-semibold bg-slate-900 text-white rounded-lg hover:bg-slate-800"
            >
              Хадгалах & Зураг дээр нэмэх
            </button>
          </div>
        </form>
      )}

      {/* Sector-Specific Quick Sub-Filter Strip */}
      <div className="bg-white border border-slate-200/90 rounded-2xl p-4 shadow-xs flex flex-wrap items-center justify-between gap-3">
        {sector === 'residential' && (
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className="font-semibold text-slate-600 mr-1">Өрөөний тоогоор:</span>
            {['all', '1', '2', '3', '4+'].map((rm) => (
              <button
                key={rm}
                type="button"
                onClick={() => setRoomFilter(rm)}
                className={`px-3 py-1.5 rounded-lg font-semibold transition-colors ${
                  roomFilter === rm
                    ? 'bg-slate-900 text-white'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                }`}
              >
                {rm === 'all' ? 'Бүх өрөө' : `${rm} өрөө`}
              </button>
            ))}
          </div>
        )}

        {sector === 'parking' && (
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className="font-semibold text-slate-600 mr-1">Зогсоолын төрөл:</span>
            {[
              'all',
              'B1/B2 Дулаан зогсоол',
              'Давхар зогсоол',
              'Бие даасан гараж',
              'Гадна зогсоол',
            ].map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setParkingCategoryFilter(cat)}
                className={`px-3 py-1.5 rounded-lg font-semibold transition-colors ${
                  parkingCategoryFilter === cat
                    ? 'bg-slate-900 text-white'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                }`}
              >
                {cat === 'all' ? 'Бүх төрөл' : cat}
              </button>
            ))}
          </div>
        )}

        {sector === 'real-estate' && (
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className="font-semibold text-slate-600 mr-1">Хөрөнгийн төрөл:</span>
            {['all', 'Үйлчилгээний талбай', 'Агуулах & Объект', 'Хаус & АОС', 'Газар'].map(
              (cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => onChangeReCategoryFilter(cat)}
                  className={`px-3 py-1.5 rounded-lg font-semibold transition-colors ${
                    reCategoryFilter === cat
                      ? 'bg-slate-900 text-white'
                      : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                  }`}
                >
                  {cat === 'all' ? 'Бүх төрөл' : cat}
                </button>
              )
            )}
          </div>
        )}

        {sector === 'vehicles' && (
          <div className="flex flex-wrap items-center gap-4 text-xs">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="font-semibold text-slate-600 mr-1">Авто ангилал:</span>
              {['all', 'Жийп / SUV', 'Суудлын машин', 'Гибрид / Цахилгаан', 'Ачааны & Бизнес'].map(
                (cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setVehCategoryFilter(cat)}
                    className={`px-3 py-1.5 rounded-lg font-semibold transition-colors ${
                      vehCategoryFilter === cat
                        ? 'bg-slate-900 text-white'
                        : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                    }`}
                  >
                    {cat === 'all' ? 'Бүгд' : cat}
                  </button>
                )
              )}
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              <span className="font-semibold text-slate-600 mr-1">Хөдөлгүүр:</span>
              {['all', 'Гибрид', 'Бензин', 'Цахилгаан', 'Дизель'].map((eng) => (
                <button
                  key={eng}
                  type="button"
                  onClick={() => setVehEngineFilter(eng)}
                  className={`px-2.5 py-1.5 rounded-lg font-semibold transition-colors ${
                    vehEngineFilter === eng
                      ? 'bg-emerald-700 text-white'
                      : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                  }`}
                >
                  {eng === 'all' ? 'Бүгд' : eng}
                </button>
              ))}
            </div>
          </div>
        )}

        <div className="text-xs text-slate-500 font-mono tabular-nums">
          Илэрц: {mapPoints.length} зар
        </div>
      </div>

      {/* Split Map + Inspector Detail Card */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        <div className="lg:col-span-7">
          <SectorGoogleMap
            title={`Google Maps · ${
              sector === 'residential'
                ? 'Орон Сууцны Байршил'
                : sector === 'parking'
                ? 'Дулаан Зогсоолын Байршил'
                : sector === 'real-estate'
                ? 'Үл Хөдлөх Хөрөнгийн Байршил'
                : 'Авто Худалдаа & Түрээсийн Байршил'
            }`}
            subtitle={`${districtFilter} · ${khorooFilter}`}
            points={mapPoints}
            selectedId={activePoint?.id || null}
            onSelectPoint={(id) => setSelectedId(id || null)}
          />
        </div>

        <div className="lg:col-span-5 bg-white border border-slate-200/90 rounded-2xl p-5 shadow-xs flex flex-col justify-between space-y-4">
          {activePoint ? (
            <>
              <div className="space-y-3.5">
                <div className="border-b border-slate-200 pb-3 flex items-start justify-between gap-2">
                  <div>
                    <div className="text-xs font-semibold text-blue-700 flex items-center gap-1.5">
                      <MapPin className="w-3.5 h-3.5" />
                      <span>
                        {activePoint.district} · {activePoint.khoroo} · {activePoint.sectorLabel}
                      </span>
                    </div>
                    <h2 className="text-lg font-bold text-slate-900 mt-1 font-display">
                      {activePoint.subtitle}
                    </h2>
                  </div>
                  <span
                    className={`px-2.5 py-1 rounded-md text-xs font-bold shrink-0 ${
                      activePoint.transactionType === 'Худалдах'
                        ? 'bg-blue-50 text-blue-800 border border-blue-200'
                        : 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                    }`}
                  >
                    {activePoint.transactionType}
                  </span>
                </div>

                <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-1">
                  <div className="text-xs text-slate-500">Зарын үнэ & Үнэлгээ</div>
                  <div className="text-xl font-bold font-mono tabular-nums text-slate-900">
                    {activePoint.fullPriceLabel}
                  </div>
                </div>

                <div className="p-3.5 rounded-xl bg-amber-50/70 border border-amber-200/80 space-y-1.5 text-xs">
                  <div className="font-bold text-slate-900">Дэлгэрэнгүй & Төлбөрийн нөхцөл:</div>
                  <p className="text-slate-800 leading-relaxed">{activePoint.title}</p>
                  <p className="text-slate-700 leading-relaxed pt-1 border-t border-amber-200/60">
                    {activePoint.paymentSummary}
                  </p>
                </div>
              </div>

              <div className="pt-3 border-t border-slate-200 flex flex-wrap items-center justify-between gap-2">
                <a
                  href={`tel:+976${activePoint.contactPhone.replace(/[^0-9]/g, '')}`}
                  className="px-3.5 py-2 rounded-lg bg-slate-900 text-white text-xs font-mono tabular-nums font-semibold hover:bg-blue-700 transition-colors inline-flex items-center gap-2"
                >
                  <Phone className="w-3.5 h-3.5 text-emerald-400" />
                  <span>{activePoint.contactPhone}</span>
                  <span className="font-sans font-normal text-slate-300 text-[11px]">
                    ({activePoint.phoneOperator})
                  </span>
                </a>

                <a
                  href={activePoint.sourceUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-3.5 py-2 rounded-lg bg-blue-50 border border-blue-200 text-blue-800 hover:bg-blue-100 text-xs font-semibold inline-flex items-center gap-1.5"
                >
                  <span>Unegui.mn зар үзэх</span>
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
              </div>
            </>
          ) : (
            <div className="py-12 px-4 text-center space-y-3">
              <div className="text-xs text-slate-500">
                Сонгосон дүүрэг ({districtFilter}), хорооны ({khorooFilter}) шүүлтүүрт тохирох зар одоогоор алга.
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
                <span>Unegui.mn-ээс энэ шүүлтүүрээр татах</span>
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Sector Data Table with Verified Phone & Operator in the LAST Column */}
      <section className="bg-white border border-slate-200/90 rounded-2xl shadow-xs overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm font-bold text-slate-900">
            {sector === 'residential'
              ? 'Орон Сууцны Худалдах & Түрээслэх Зарын Жагсаалт'
              : sector === 'parking'
              ? 'Дулаан Зогсоол & Гаражийн Худалдах, Түрээслэх Зарын Жагсаалт'
              : sector === 'real-estate'
              ? 'Үл Хөдлөх Хөрөнгийн Зарын Жагсаалт'
              : 'Автомашины Худалдах & Түрээслэх Зарын Жагсаалт'}
          </h3>
          <span className="text-xs text-slate-500">
            Дүүрэг: <strong className="text-slate-800">{districtFilter}</strong> · Хороо:{' '}
            <strong className="text-slate-800">{khorooFilter}</strong> · Хугацаа:{' '}
            <strong className="text-slate-800">{formatMongolianMonthLabel(monthFilter)}</strong>
          </span>
        </div>

        <div className="overflow-x-auto">
          {sector === 'parking' && (
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                  <th className="py-3 px-4">Байршил (Дүүрэг, Хороо)</th>
                  <th className="py-3 px-4">Ангилал & Төрөл</th>
                  <th className="py-3 px-4">Хотхон / Барилга & Гарчиг</th>
                  <th className="py-3 px-4 text-right">Талбай</th>
                  <th className="py-3 px-4">Давхар / Түвшин</th>
                  <th className="py-3 px-4 text-right">Үнэ / Сарын түрээс</th>
                  <th className="py-3 px-4">Төлбөрийн нөхцөл</th>
                  <th className="py-3 px-4">Эх сурвалж</th>
                  <th className="py-3 px-4">Баталгаажсан утас & Оператор</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 text-xs">
                {filteredParking.map((item) => (
                  <tr
                    key={item.id}
                    onClick={() => setSelectedId(item.id)}
                    className={`cursor-pointer transition-colors ${
                      selectedId === item.id ? 'bg-blue-50/70' : 'hover:bg-slate-50'
                    }`}
                  >
                    <td className="py-3.5 px-4 align-top">
                      <div className="font-bold text-slate-900">{item.district}</div>
                      <div className="text-blue-700 font-semibold">{item.khoroo}</div>
                    </td>
                    <td className="py-3.5 px-4 align-top">
                      <div
                        className={`font-bold ${
                          item.transactionType === 'Худалдах'
                            ? 'text-blue-700'
                            : 'text-emerald-700'
                        }`}
                      >
                        {item.transactionType}
                      </div>
                      <div className="text-slate-700 font-medium">{item.category}</div>
                    </td>
                    <td className="py-3.5 px-4 align-top max-w-xs">
                      <div className="font-bold text-slate-900">{item.projectName}</div>
                      <div className="text-slate-600 leading-snug">{item.title}</div>
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono tabular-nums font-semibold align-top">
                      {item.areaSqm} м²
                    </td>
                    <td className="py-3.5 px-4 align-top text-slate-700 font-medium">
                      {item.level}
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono tabular-nums font-bold align-top text-slate-900">
                      {item.transactionType === 'Худалдах'
                        ? `${(item.priceMnt / 1_000_000).toFixed(1)} сая ₮`
                        : `${item.priceMnt.toLocaleString()} ₮/сар`}
                    </td>
                    <td className="py-3.5 px-4 align-top max-w-xs text-slate-700">
                      {item.paymentConditionSummary}
                    </td>
                    <td className="py-3.5 px-4 align-top" onClick={(e) => e.stopPropagation()}>
                      <a
                        href={item.sourceUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-blue-50 border border-blue-200 text-blue-800 font-semibold whitespace-nowrap hover:bg-blue-100"
                      >
                        <span>Зар {item.adCode}</span>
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
                {filteredParking.length === 0 && (
                  <tr>
                    <td colSpan={9} className="py-10 px-4 text-center text-xs text-slate-500">
                      Сонгосон шүүлтүүр болон хайлтын утгад тохирох дулаан зогсоолын зар олдсонгүй.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          )}
          {sector === 'residential' && (
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                  <th className="py-3 px-4">Байршил (Дүүрэг, Хороо)</th>
                  <th className="py-3 px-4">Ангилал & Өрөө</th>
                  <th className="py-3 px-4">Хотхон & Зарын гарчиг</th>
                  <th className="py-3 px-4 text-right">Талбай</th>
                  <th className="py-3 px-4 text-right">1 м² / Сарын үнэ</th>
                  <th className="py-3 px-4 text-right">Нийт үнэ</th>
                  <th className="py-3 px-4">Төлбөрийн нөхцөл</th>
                  <th className="py-3 px-4">Эх сурвалж</th>
                  <th className="py-3 px-4">Баталгаажсан утас & Оператор</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 text-xs">
                {filteredResidential.map((item) => (
                  <tr
                    key={item.id}
                    onClick={() => setSelectedId(item.id)}
                    className={`cursor-pointer transition-colors ${
                      selectedId === item.id ? 'bg-blue-50/70' : 'hover:bg-slate-50'
                    }`}
                  >
                    <td className="py-3.5 px-4 align-top">
                      <div className="font-bold text-slate-900">{item.district}</div>
                      <div className="text-blue-700 font-semibold">{item.khoroo}</div>
                    </td>
                    <td className="py-3.5 px-4 align-top">
                      <div
                        className={`font-bold ${
                          item.transactionType === 'Худалдах'
                            ? 'text-blue-700'
                            : 'text-emerald-700'
                        }`}
                      >
                        {item.transactionType}
                      </div>
                      <div className="text-slate-600 font-medium">{item.rooms} өрөө · {item.floor}</div>
                    </td>
                    <td className="py-3.5 px-4 align-top max-w-xs">
                      <div className="font-bold text-slate-900">{item.projectName}</div>
                      <div className="text-slate-600 leading-snug">{item.title}</div>
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono tabular-nums font-semibold align-top">
                      {item.areaSqm} м²
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono tabular-nums font-bold align-top text-slate-900">
                      {item.transactionType === 'Худалдах'
                        ? `${(item.pricePerSqmMnt / 1_000_000).toFixed(2)} сая ₮`
                        : `${item.pricePerSqmMnt.toLocaleString()} ₮`}
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono tabular-nums font-semibold align-top text-slate-800">
                      {item.transactionType === 'Худалдах'
                        ? `${(item.totalPriceMnt / 1_000_000).toFixed(1)} сая ₮`
                        : `${(item.totalPriceMnt / 1_000_000).toFixed(2)} сая ₮/сар`}
                    </td>
                    <td className="py-3.5 px-4 align-top max-w-xs text-slate-700">
                      {item.paymentConditionSummary}
                    </td>
                    <td className="py-3.5 px-4 align-top" onClick={(e) => e.stopPropagation()}>
                      <a
                        href={item.sourceUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-blue-50 border border-blue-200 text-blue-800 font-semibold whitespace-nowrap hover:bg-blue-100"
                      >
                        <span>Зар {item.adCode}</span>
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
                {filteredResidential.length === 0 && (
                  <tr>
                    <td colSpan={9} className="py-10 px-4 text-center text-xs text-slate-500">
                      Сонгосон шүүлтүүр болон хайлтын утгад тохирох орон сууцны зар олдсонгүй.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          )}

          {sector === 'real-estate' && (
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                  <th className="py-3 px-4">Байршил (Дүүрэг, Хороо)</th>
                  <th className="py-3 px-4">Төрөл & Ангилал</th>
                  <th className="py-3 px-4">Объект & Зарын гарчиг</th>
                  <th className="py-3 px-4 text-right">Хэмжээ</th>
                  <th className="py-3 px-4 text-right">1 м² үнэ</th>
                  <th className="py-3 px-4 text-right">Нийт үнэ</th>
                  <th className="py-3 px-4">Төлбөрийн нөхцөл</th>
                  <th className="py-3 px-4">Эх сурвалж</th>
                  <th className="py-3 px-4">Баталгаажсан утас & Оператор</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 text-xs">
                {filteredRealEstate.map((item) => (
                  <tr
                    key={item.id}
                    onClick={() => setSelectedId(item.id)}
                    className={`cursor-pointer transition-colors ${
                      selectedId === item.id ? 'bg-blue-50/70' : 'hover:bg-slate-50'
                    }`}
                  >
                    <td className="py-3.5 px-4 align-top">
                      <div className="font-bold text-slate-900">{item.district}</div>
                      <div className="text-blue-700 font-semibold">{item.khoroo}</div>
                    </td>
                    <td className="py-3.5 px-4 align-top">
                      <span
                        className={`font-bold block ${
                          item.transactionType === 'Худалдах'
                            ? 'text-blue-700'
                            : 'text-emerald-700'
                        }`}
                      >
                        {item.transactionType}
                      </span>
                      <span className="text-amber-800 font-semibold">{item.category}</span>
                    </td>
                    <td className="py-3.5 px-4 align-top max-w-xs">
                      <div className="font-bold text-slate-900">{item.projectName}</div>
                      <div className="text-slate-600 leading-snug">{item.title}</div>
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono tabular-nums font-semibold align-top">
                      {item.areaSqm.toLocaleString()} м²
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono tabular-nums font-bold align-top text-slate-900">
                      {item.transactionType === 'Худалдах'
                        ? item.pricePerSqmMnt >= 1_000_000
                          ? `${(item.pricePerSqmMnt / 1_000_000).toFixed(2)} сая ₮`
                          : `${item.pricePerSqmMnt.toLocaleString()} ₮`
                        : `${item.pricePerSqmMnt.toLocaleString()} ₮`}
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono tabular-nums font-semibold align-top text-slate-800">
                      {item.transactionType === 'Худалдах'
                        ? `${(item.totalPriceMnt / 1_000_000).toFixed(0)} сая ₮`
                        : `${(item.totalPriceMnt / 1_000_000).toFixed(1)} сая ₮/сар`}
                    </td>
                    <td className="py-3.5 px-4 align-top max-w-xs text-slate-700">
                      {item.paymentConditionSummary}
                    </td>
                    <td className="py-3.5 px-4 align-top" onClick={(e) => e.stopPropagation()}>
                      <a
                        href={item.sourceUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-blue-50 border border-blue-200 text-blue-800 font-semibold whitespace-nowrap hover:bg-blue-100"
                      >
                        <span>Зар {item.adCode}</span>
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
                {filteredRealEstate.length === 0 && (
                  <tr>
                    <td colSpan={9} className="py-10 px-4 text-center text-xs text-slate-500">
                      Сонгосон шүүлтүүр болон хайлтын утгад тохирох үл хөдлөх хөрөнгийн зар олдсонгүй.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          )}

          {sector === 'vehicles' && (
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                  <th className="py-3 px-4">Байршил (Дүүрэг, Хороо)</th>
                  <th className="py-3 px-4">Ангилал & Төрөл</th>
                  <th className="py-3 px-4">Үйлдвэрлэгч, Загвар & Зарын гарчиг</th>
                  <th className="py-3 px-4 text-right">Он / Гүйлт</th>
                  <th className="py-3 px-4">Хөдөлгүүр & Хурд</th>
                  <th className="py-3 px-4 text-right">Үнэ / Түрээс</th>
                  <th className="py-3 px-4">Лизинг & Төлбөрийн нөхцөл</th>
                  <th className="py-3 px-4">Эх сурвалж</th>
                  <th className="py-3 px-4">Баталгаажсан утас & Оператор</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 text-xs">
                {filteredVehicles.map((item) => (
                  <tr
                    key={item.id}
                    onClick={() => setSelectedId(item.id)}
                    className={`cursor-pointer transition-colors ${
                      selectedId === item.id ? 'bg-blue-50/70' : 'hover:bg-slate-50'
                    }`}
                  >
                    <td className="py-3.5 px-4 align-top">
                      <div className="font-bold text-slate-900">{item.district}</div>
                      <div className="text-blue-700 font-semibold">{item.khoroo}</div>
                      <div className="text-[11px] text-slate-500">{item.locationNote}</div>
                    </td>
                    <td className="py-3.5 px-4 align-top">
                      <div
                        className={`font-bold ${
                          item.transactionType === 'Худалдах'
                            ? 'text-blue-700'
                            : 'text-emerald-700'
                        }`}
                      >
                        {item.transactionType}
                      </div>
                      <div className="text-slate-700 font-medium">{item.category}</div>
                    </td>
                    <td className="py-3.5 px-4 align-top max-w-xs">
                      <div className="font-bold text-slate-900">
                        {item.make} {item.model}
                      </div>
                      <div className="text-slate-600 leading-snug">{item.title}</div>
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono tabular-nums align-top">
                      <div className="font-bold text-slate-900">
                        {item.year}
                        {item.importYear ? `/${item.importYear}` : ''}
                      </div>
                      <div className="text-slate-500 text-[11px]">
                        {item.mileageKm.toLocaleString()} км
                      </div>
                    </td>
                    <td className="py-3.5 px-4 align-top">
                      <div className="font-semibold text-slate-900">{item.engineType}</div>
                      <div className="text-slate-500 text-[11px]">
                        {item.engineCc} · {item.transmission}
                      </div>
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono tabular-nums font-bold align-top text-slate-900">
                      {item.transactionType === 'Худалдах'
                        ? `${(item.priceMnt / 1_000_000).toFixed(1)} сая ₮`
                        : `${item.priceMnt.toLocaleString()} ₮/${item.leaseUnit || 'өдөр'}`}
                    </td>
                    <td className="py-3.5 px-4 align-top max-w-xs text-slate-700">
                      {item.paymentConditionSummary}
                    </td>
                    <td className="py-3.5 px-4 align-top" onClick={(e) => e.stopPropagation()}>
                      <a
                        href={item.sourceUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-blue-50 border border-blue-200 text-blue-800 font-semibold whitespace-nowrap hover:bg-blue-100"
                      >
                        <span>Зар {item.adCode}</span>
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
                {filteredVehicles.length === 0 && (
                  <tr>
                    <td colSpan={9} className="py-10 px-4 text-center text-xs text-slate-500">
                      Сонгосон шүүлтүүр болон хайлтын утгад тохирох автомашины зар олдсонгүй.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          )}
        </div>
      </section>
    </div>
  );
};
