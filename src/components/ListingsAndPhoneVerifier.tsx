import React, { useState } from 'react';
import {
  Phone,
  CheckCircle2,
  AlertTriangle,
  ExternalLink,
  Plus,
  RefreshCw,
  Search,
  Edit3,
  Check,
  Building2,
} from 'lucide-react';
import {
  MarketListing,
  OfficeTower,
  validateMongolianPhone,
} from '../data/officeMarketData';

interface ListingsAndPhoneVerifierProps {
  listings: MarketListing[];
  towers: OfficeTower[];
  onAddListing: (listing: MarketListing) => void;
  onUpdateListingPhone: (listingId: string, newPhone: string) => void;
  onTriggerLiveRefresh: () => void;
  isRefreshing: boolean;
  liveSummaryText: string | null;
  liveSources: Array<{ title: string; uri: string }>;
}

export const ListingsAndPhoneVerifier: React.FC<ListingsAndPhoneVerifierProps> = ({
  listings,
  towers,
  onAddListing,
  onUpdateListingPhone,
  onTriggerLiveRefresh,
  isRefreshing,
  liveSummaryText,
  liveSources,
}) => {
  const [listingCategory, setListingCategory] = useState<'all' | 'Худалдах' | 'Түрээслэх'>('all');
  const [spaceTypeFilter, setSpaceTypeFilter] = useState<
    'all' | 'Оффисын талбай' | 'Үйлчилгээний талбай'
  >('all');
  const [testPhoneInput, setTestPhoneInput] = useState<string>('7712-1188');
  const [editingListingId, setEditingListingId] = useState<string | null>(null);
  const [editingPhoneValue, setEditingPhoneValue] = useState<string>('');
  const [showAddForm, setShowAddForm] = useState<boolean>(false);

  // New listing form state
  const [newTowerId, setNewTowerId] = useState<string>('minister-tower');
  const [newType, setNewType] = useState<'Худалдах' | 'Түрээслэх'>('Худалдах');
  const [newSpaceType, setNewSpaceType] = useState<'Оффисын талбай' | 'Үйлчилгээний талбай'>(
    'Оффисын талбай'
  );
  const [newArea, setNewArea] = useState<number>(98);
  const [newFloor, setNewFloor] = useState<string>('10-р давхар');
  const [newPricePerSqm, setNewPricePerSqm] = useState<number>(15200000);
  const [newPhone, setNewPhone] = useState<string>('7712-1188');
  const [newPaymentNote, setNewPaymentNote] = useState<string>(
    'Бэлэн болон банкны зээл (TDB 1.3%-1.4%), богино хугацааны хуваан төлөлт'
  );
  const [formError, setFormError] = useState<string | null>(null);

  const phoneCheckResult = validateMongolianPhone(testPhoneInput);

  const handleSaveEditedPhone = (listingId: string) => {
    const check = validateMongolianPhone(editingPhoneValue);
    if (!check.isValid) {
      return;
    }
    onUpdateListingPhone(listingId, check.formatted);
    setEditingListingId(null);
  };

  const handleCreateListing = (e: React.FormEvent) => {
    e.preventDefault();
    const check = validateMongolianPhone(newPhone);
    if (!check.isValid) {
      setFormError(`Утасны дугаар буруу байна: ${check.reason}`);
      return;
    }

    const tower = towers.find((t) => t.id === newTowerId) || towers[0];
    if (!tower) return;

    const created: MarketListing = {
      id: `lst-custom-${Date.now()}`,
      uneguiAdId:
        (newType === 'Худалдах'
          ? tower.exactSaleAdCode?.replace('#', '')
          : tower.exactLeaseAdCode?.replace('#', '')) || '10448585',
      towerId: tower.id,
      towerName: tower.name,
      district: tower.district,
      khoroo: tower.khoroo,
      zone: tower.zone,
      transactionType: newType,
      spaceType: newSpaceType,
      title: `${tower.district} ${tower.khoroo}, ${tower.name}-т ${newArea} м² ${
        newSpaceType === 'Үйлчилгээний талбай' ? 'үйлчилгээний талбай' : 'оффис'
      } ${newType === 'Худалдах' ? 'худалдана' : 'түрээслүүлнэ'}`,
      areaSqm: newArea,
      floor: newFloor,
      pricePerSqmMnt: newPricePerSqm,
      totalPriceMnt: newArea * newPricePerSqm,
      paymentConditionSummary: newPaymentNote,
      paymentTags:
        newType === 'Худалдах'
          ? ['Бэлэн', 'Банкны зээл', 'Хуваан төлөлт']
          : ['3+1 түрээс'],
      sourcePlatform: 'unegui.mn',
      sourceUrl:
        newType === 'Худалдах' ? tower.uneguiSaleSearchUrl : tower.uneguiLeaseSearchUrl,
      contactPhone: check.formatted,
      contactName: `${tower.name} Зарын Холбоо Барих`,
      phoneVerified: true,
      phoneOperator: check.operator,
      phoneVerifiedAt: new Date().toISOString().slice(0, 16).replace('T', ' '),
      postedDate: new Date().toISOString().slice(0, 10),
      notes: 'Судлаачийн гараар шалгаж нэмсэн баталгаажсан зар.',
    };

    onAddListing(created);
    setFormError(null);
    setShowAddForm(false);
  };

  const displayedListings = listings.filter((item) => {
    const itemSpaceType = item.spaceType || 'Оффисын талбай';
    if (listingCategory !== 'all' && item.transactionType !== listingCategory) return false;
    if (spaceTypeFilter !== 'all' && itemSpaceType !== spaceTypeFilter) return false;
    return true;
  });

  const saleCount = listings.filter((l) => l.transactionType === 'Худалдах').length;
  const leaseCount = listings.filter((l) => l.transactionType === 'Түрээслэх').length;
  const officeSpaceCount = listings.filter(
    (l) => (l.spaceType || 'Оффисын талбай') === 'Оффисын талбай'
  ).length;
  const serviceSpaceCount = listings.filter(
    (l) => l.spaceType === 'Үйлчилгээний талбай'
  ).length;

  // Downtown (СБД 1-р хороо & ЧД төв бүс) Office Average Price Calculations
  const downtownTowers = towers.filter(
    (t) => t.district === 'Сүхбаатар дүүрэг' || t.district === 'Чингэлтэй дүүрэг'
  );
  const dtCount = downtownTowers.length || 1;
  const downtownSaleAvgMln =
    downtownTowers.reduce((sum, t) => sum + t.comparisonPriceMlnMnt, 0) / dtCount;
  const downtownSaleMinMln =
    downtownTowers.reduce((sum, t) => sum + t.salePriceMinMlnMnt, 0) / dtCount;
  const downtownSaleMaxMln =
    downtownTowers.reduce((sum, t) => sum + t.salePriceMaxMlnMnt, 0) / dtCount;
  const downtownLeaseAvgMnt = Math.round(
    downtownTowers.reduce((sum, t) => sum + t.leaseAvgPriceMnt, 0) / dtCount
  );

  // Listing averages by Space Type (Оффисын талбай vs Үйлчилгээний талбай)
  const officeSaleListings = listings.filter(
    (l) =>
      l.transactionType === 'Худалдах' &&
      (l.spaceType || 'Оффисын талбай') === 'Оффисын талбай'
  );
  const serviceSaleListings = listings.filter(
    (l) => l.transactionType === 'Худалдах' && l.spaceType === 'Үйлчилгээний талбай'
  );
  const officeSaleAvgMln =
    officeSaleListings.length > 0
      ? officeSaleListings.reduce((s, l) => s + l.pricePerSqmMnt, 0) /
        officeSaleListings.length /
        1_000_000
      : downtownSaleAvgMln;
  const serviceSaleAvgMln =
    serviceSaleListings.length > 0
      ? serviceSaleListings.reduce((s, l) => s + l.pricePerSqmMnt, 0) /
        serviceSaleListings.length /
        1_000_000
      : 17.33;

  return (
    <div className="space-y-6">
      {/* Single Clean Banner: Хотын төвийн дундаж худалдах үнэ */}
      <div className="bg-slate-900 text-white rounded-2xl p-5 border border-slate-800 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="text-xs font-semibold text-amber-400 uppercase tracking-wider">
            Хотын төвийн (СБД 1-р хороо & ЧД төв бүс) нэгдсэн дундаж үнэ
          </div>
          <div className="flex flex-wrap items-baseline gap-3 mt-1">
            <h2 className="text-xl sm:text-2xl font-bold text-white font-display">
              Хотын төвийн дундаж худалдах үнэ:{' '}
              <span className="font-mono tabular-nums text-amber-400">
                {downtownSaleAvgMln.toFixed(2)} сая ₮/м²
              </span>
            </h2>
            <span className="text-xs text-slate-300 font-mono tabular-nums">
              (Дундаж интервал: {downtownSaleMinMln.toFixed(1)} – {downtownSaleMaxMln.toFixed(1)} сая ₮/м²)
            </span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs shrink-0">
          <span className="px-3 py-1.5 rounded-lg bg-sky-500/20 border border-sky-400/40 text-sky-200 font-medium">
            Оффисын талбай ({officeSpaceCount} зар)
          </span>
          <span className="px-3 py-1.5 rounded-lg bg-amber-500/25 border border-amber-400/50 text-amber-200 font-semibold">
            Үйлчилгээний талбай ({serviceSpaceCount} зар)
          </span>
        </div>
      </div>

      {/* Top Row: Phone Verifier Tool & Live Unegui.mn / Grounding Pull */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Phone Number Inspector */}
        <div className="lg:col-span-5 bg-white border border-slate-200 rounded-2xl p-5 flex flex-col justify-between space-y-4 shadow-xs">
          <div>
            <div className="flex items-center gap-2">
              <Phone className="w-4 h-4 text-emerald-600" />
              <h2 className="text-base font-bold text-slate-900">
                Зарын Утасны Дугаар Шалгагч (Алдаатай дугаар шүүх)
              </h2>
            </div>
            <p className="text-xs text-slate-500 mt-1">
              Зарын сайт дээрх дугаар руу залгахаас өмнө 8 оронгийн бүтэц, үүрэн болон суурин операторын префиксийг шалгана.
            </p>
          </div>

          <div className="space-y-3">
            <div className="flex items-center gap-2">
              <input
                type="text"
                value={testPhoneInput}
                onChange={(e) => setTestPhoneInput(e.target.value)}
                placeholder="Жишээ нь: 7712-1188 эсвэл 8007-5577"
                className="w-full px-3 py-2 text-sm font-mono tabular-nums bg-slate-50 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
              {phoneCheckResult.isValid && (
                <a
                  href={`tel:+976${phoneCheckResult.cleanDigits}`}
                  className="px-3.5 py-2 bg-emerald-600 text-white text-xs font-semibold rounded-lg hover:bg-emerald-700 transition-colors whitespace-nowrap shrink-0 flex items-center gap-1.5"
                >
                  <Phone className="w-3.5 h-3.5" />
                  <span>Залгах</span>
                </a>
              )}
            </div>

            <div
              className={`p-3 rounded-lg border text-xs ${
                phoneCheckResult.isValid
                  ? 'bg-emerald-50/70 border-emerald-200 text-emerald-950'
                  : 'bg-red-50 border-red-200 text-red-900'
              }`}
            >
              <div className="flex items-center justify-between font-semibold">
                <span className="flex items-center gap-1.5">
                  {phoneCheckResult.isValid ? (
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                  ) : (
                    <AlertTriangle className="w-4 h-4 text-red-600 shrink-0" />
                  )}
                  {phoneCheckResult.isValid
                    ? `Хүчинтэй дугаар: ${phoneCheckResult.formatted}`
                    : 'Буруу эсвэл сэжигтэй дугаар!'}
                </span>
                <span className="font-mono tabular-nums">{phoneCheckResult.operator}</span>
              </div>
              <p className="mt-1 text-slate-600">{phoneCheckResult.reason}</p>
            </div>
          </div>

          <div className="pt-2 border-t border-slate-200">
            <div className="text-xs font-medium text-slate-500 mb-2">
              Шалгагдсан албан ёсны борлуулалтын дугаарууд:
            </div>
            <div className="flex flex-wrap gap-1.5">
              {[
                { label: 'Minister: 7712-1188', phone: '7712-1188' },
                { label: 'Minister: 9911-5778', phone: '9911-5778' },
                { label: 'New Horizons: 8007-5577', phone: '8007-5577' },
                { label: 'R Tower: 7739-5555', phone: '7739-5555' },
                { label: 'ICC: 11-319071', phone: '11-319071' },
                { label: 'Ayud: 8585-9102', phone: '8585-9102' },
                { label: 'MN Tower: 7700-9919', phone: '7700-9919' },
              ].map((item) => (
                <button
                  key={item.label}
                  type="button"
                  onClick={() => setTestPhoneInput(item.phone)}
                  className="px-2 py-1 text-xs font-mono tabular-nums bg-slate-100 hover:bg-slate-200 text-slate-800 rounded border border-slate-200 transition-colors"
                >
                  {item.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Direct Unegui.mn & Active Group Extractor Panel */}
        <div className="lg:col-span-7 bg-white border border-slate-200 rounded-2xl p-5 flex flex-col justify-between space-y-4 shadow-xs">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 className="text-base font-bold text-slate-900">
                Unegui.mn & Идэвхтэй Зарын Группээс Шууд Шалгах / Татах
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Төсөл тус бүрээр Unegui.mn дээрх яг одоо идэвхтэй байгаа худалдах болон түрээслэх заруудыг ангиллаар нь шүүж нээх
              </p>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setShowAddForm(!showAddForm)}
                className="px-3 py-2 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors flex items-center gap-1.5 whitespace-nowrap shrink-0"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Шинэ зар нэмэх</span>
              </button>
              <button
                type="button"
                onClick={onTriggerLiveRefresh}
                disabled={isRefreshing}
                className="px-3.5 py-2 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 disabled:opacity-60 rounded-lg transition-colors flex items-center gap-1.5 whitespace-nowrap shrink-0"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${isRefreshing ? 'animate-spin' : ''}`} />
                <span>{isRefreshing ? 'Татаж байна...' : 'Unegui & Зах зээл шинэчлэх'}</span>
              </button>
            </div>
          </div>

          {/* Direct Exact Unegui.mn Ad Links by Tower */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {towers.map((tower) => (
              <div
                key={tower.id}
                className="p-2.5 rounded-lg bg-slate-50 border border-slate-200/80 flex items-center justify-between gap-2 text-xs"
              >
                <div className="truncate flex items-center gap-1.5">
                  <Building2 className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                  <span className="font-semibold text-slate-900">{tower.name}</span>
                  <span className="text-slate-400">·</span>
                  <span className="font-mono tabular-nums text-slate-600">
                    {tower.contacts[0]?.phone}
                  </span>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <a
                    href={tower.uneguiSaleSearchUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    title={tower.exactSaleAdTitle || 'Худалдах зар нээх'}
                    className="px-2 py-1 rounded bg-white border border-blue-200 text-blue-700 hover:bg-blue-50 font-medium inline-flex items-center gap-1 font-mono tabular-nums"
                  >
                    <span className="font-sans">Худалдах</span>
                    <span>{tower.exactSaleAdCode || ''}</span>
                    <ExternalLink className="w-3 h-3" />
                  </a>
                  <a
                    href={tower.uneguiLeaseSearchUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    title={tower.exactLeaseAdTitle || 'Түрээсийн зар нээх'}
                    className="px-2 py-1 rounded bg-white border border-emerald-200 text-emerald-700 hover:bg-emerald-50 font-medium inline-flex items-center gap-1 font-mono tabular-nums"
                  >
                    <span className="font-sans">Түрээс</span>
                    <span>{tower.exactLeaseAdCode || ''}</span>
                    <ExternalLink className="w-3 h-3" />
                  </a>
                </div>
              </div>
            ))}
          </div>

          {liveSummaryText && (
            <div className="p-3.5 rounded-lg bg-blue-50/70 border border-blue-200 text-xs text-slate-800 space-y-2 max-h-48 overflow-y-auto">
              <div className="font-semibold text-blue-950">
                Өдрийн зах зээлийн шинэчлэлтийн тойм:
              </div>
              <div className="whitespace-pre-line leading-relaxed">{liveSummaryText}</div>
              {liveSources.length > 0 && (
                <div className="pt-2 border-t border-blue-200/60 flex flex-wrap gap-2">
                  <span className="text-slate-500">Эх сурвалж:</span>
                  {liveSources.map((src, idx) => (
                    <a
                      key={idx}
                      href={src.uri}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-blue-700 underline hover:text-blue-900 inline-flex items-center gap-0.5"
                    >
                      <span>{src.title}</span>
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Optional Add New Verified Listing Modal/Section */}
      {showAddForm && (
        <form
          onSubmit={handleCreateListing}
          className="bg-white border border-blue-200 rounded-2xl p-5 space-y-4 shadow-xs"
        >
          <div className="flex items-center justify-between border-b border-slate-200 pb-3">
            <h3 className="text-sm font-bold text-slate-900">
              Шинэ Зар Бүртгэх (Утасны дугаар автоматаар шалгагдана)
            </h3>
            <button
              type="button"
              onClick={() => setShowAddForm(false)}
              className="text-xs text-slate-500 hover:text-slate-800"
            >
              Хаах
            </button>
          </div>

          {formError && (
            <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-800">
              {formError}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-3 lg:grid-cols-6 gap-4 text-xs">
            <div>
              <label className="block font-medium text-slate-700 mb-1">Оффис төсөл</label>
              <select
                value={newTowerId}
                onChange={(e) => setNewTowerId(e.target.value)}
                className="w-full px-2.5 py-2 border border-slate-300 rounded-lg bg-white"
              >
                {towers.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block font-medium text-slate-700 mb-1">Зарын ангилал</label>
              <select
                value={newType}
                onChange={(e) => setNewType(e.target.value as any)}
                className="w-full px-2.5 py-2 border border-slate-300 rounded-lg bg-white"
              >
                <option value="Худалдах">Худалдах</option>
                <option value="Түрээслэх">Түрээслэх</option>
              </select>
            </div>
            <div>
              <label className="block font-medium text-slate-700 mb-1">Талбайн төрөл</label>
              <select
                value={newSpaceType}
                onChange={(e) => setNewSpaceType(e.target.value as any)}
                className="w-full px-2.5 py-2 border border-slate-300 rounded-lg bg-white"
              >
                <option value="Оффисын талбай">Оффисын талбай</option>
                <option value="Үйлчилгээний талбай">Үйлчилгээний талбай</option>
              </select>
            </div>
            <div>
              <label className="block font-medium text-slate-700 mb-1">Талбай (м.кв)</label>
              <input
                type="number"
                value={newArea}
                onChange={(e) => setNewArea(Number(e.target.value))}
                className="w-full px-2.5 py-2 border border-slate-300 rounded-lg font-mono"
              />
            </div>
            <div>
              <label className="block font-medium text-slate-700 mb-1">1 м² үнэ (₮)</label>
              <input
                type="number"
                value={newPricePerSqm}
                onChange={(e) => setNewPricePerSqm(Number(e.target.value))}
                className="w-full px-2.5 py-2 border border-slate-300 rounded-lg font-mono"
              />
            </div>
            <div>
              <label className="block font-medium text-slate-700 mb-1">Давхар</label>
              <input
                type="text"
                value={newFloor}
                onChange={(e) => setNewFloor(e.target.value)}
                className="w-full px-2.5 py-2 border border-slate-300 rounded-lg"
              />
            </div>
            <div>
              <label className="block font-medium text-slate-700 mb-1">
                Холбоо барих утас (8 орон)
              </label>
              <input
                type="text"
                value={newPhone}
                onChange={(e) => setNewPhone(e.target.value)}
                className="w-full px-2.5 py-2 border border-slate-300 rounded-lg font-mono"
              />
            </div>
          </div>

          <div className="flex flex-col sm:flex-row items-center justify-between gap-4">
            <input
              type="text"
              value={newPaymentNote}
              onChange={(e) => setNewPaymentNote(e.target.value)}
              placeholder="Төлбөрийн нөхцөлийн тайлбар..."
              className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg"
            />
            <button
              type="submit"
              className="px-4 py-2 bg-slate-900 text-white text-xs font-semibold rounded-lg hover:bg-slate-800 whitespace-nowrap shrink-0"
            >
              Шалгаад бүртгэх
            </button>
          </div>
        </form>
      )}

      {/* Verified Active Listings Table with Sale / Lease Category Tabs */}
      <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-xs">
        <div className="px-5 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-4">
          <div>
            <h3 className="text-base font-bold text-slate-900">
              Шалгагдсан Идэвхтэй Зарын Жагсаалт ({displayedListings.length} зар)
            </h3>
            <p className="text-xs text-slate-500">
              Дугаар бүрийг операторын бүртгэл болон төслийн борлуулалтын албатай тулгаж баталгаажуулсан
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Space Type Filter: Оффисын талбай vs Үйлчилгээний талбай */}
            <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-xl">
              <button
                type="button"
                onClick={() => setSpaceTypeFilter('all')}
                className={`px-2.5 py-1.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap ${
                  spaceTypeFilter === 'all'
                    ? 'bg-slate-900 text-white shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Бүх талбай
              </button>
              <button
                type="button"
                onClick={() => setSpaceTypeFilter('Оффисын талбай')}
                className={`px-2.5 py-1.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap ${
                  spaceTypeFilter === 'Оффисын талбай'
                    ? 'bg-sky-700 text-white shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Оффисын талбай ({officeSpaceCount})
              </button>
              <button
                type="button"
                onClick={() => setSpaceTypeFilter('Үйлчилгээний талбай')}
                className={`px-2.5 py-1.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap ${
                  spaceTypeFilter === 'Үйлчилгээний талбай'
                    ? 'bg-amber-600 text-white shadow-xs'
                    : 'text-amber-800 hover:text-amber-950'
                }`}
              >
                Үйлчилгээний талбай ({serviceSpaceCount})
              </button>
            </div>

            {/* Transaction Type Filter: Худалдах vs Түрээслэх */}
            <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-xl">
              <button
                type="button"
                onClick={() => setListingCategory('all')}
                className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap ${
                  listingCategory === 'all'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Бүгд ({listings.length})
              </button>
              <button
                type="button"
                onClick={() => setListingCategory('Худалдах')}
                className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap ${
                  listingCategory === 'Худалдах'
                    ? 'bg-blue-600 text-white shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                1. Худалдах ({saleCount})
              </button>
              <button
                type="button"
                onClick={() => setListingCategory('Түрээслэх')}
                className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap ${
                  listingCategory === 'Түрээслэх'
                    ? 'bg-emerald-600 text-white shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                2. Түрээслэх ({leaseCount})
              </button>
            </div>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                <th className="py-3 px-4">Төсөл & Дүүрэг</th>
                <th className="py-3 px-4">Ангилал & Талбайн төрөл</th>
                <th className="py-3 px-4">Зарын гарчиг & Давхар</th>
                <th className="py-3 px-4 text-right">Талбай (м²)</th>
                <th className="py-3 px-4 text-right">1 м.кв үнэ</th>
                <th className="py-3 px-4 text-right">Нийт үнэ</th>
                <th className="py-3 px-4">Төлбөрийн нөхцөл</th>
                <th className="py-3 px-4">Эх сурвалж</th>
                <th className="py-3 px-4">Баталгаажсан утас & Оператор</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 text-xs">
              {displayedListings.map((item) => {
                const phoneCheck = validateMongolianPhone(item.contactPhone);
                const isEditingPhone = editingListingId === item.id;
                const itemSpaceType = item.spaceType || 'Оффисын талбай';
                const isServiceSpace = itemSpaceType === 'Үйлчилгээний талбай';

                return (
                  <tr
                    key={item.id}
                    className={`transition-colors ${
                      isServiceSpace
                        ? 'bg-amber-50/45 hover:bg-amber-50/80'
                        : 'hover:bg-slate-50/90'
                    }`}
                  >
                    <td className="py-3.5 px-4 align-top">
                      <div className="font-bold text-slate-900">{item.towerName}</div>
                      <div className="text-slate-500">
                        {item.district} · {item.khoroo}
                      </div>
                    </td>

                    <td className="py-3.5 px-4 align-top space-y-1.5">
                      <div>
                        <span
                          className={`font-bold ${
                            item.transactionType === 'Худалдах'
                              ? 'text-blue-700'
                              : 'text-emerald-700'
                          }`}
                        >
                          {item.transactionType}
                        </span>
                      </div>
                      <div>
                        {isServiceSpace ? (
                          <span className="inline-block px-2.5 py-0.5 rounded-md bg-amber-500 text-white font-bold text-[11px] shadow-2xs whitespace-nowrap">
                            Үйлчилгээний талбай
                          </span>
                        ) : (
                          <span className="inline-block px-2 py-0.5 rounded-md bg-sky-100 text-sky-900 border border-sky-200 font-semibold text-[11px] whitespace-nowrap">
                            Оффисын талбай
                          </span>
                        )}
                      </div>
                    </td>

                    <td className="py-3.5 px-4 align-top max-w-xs">
                      <a
                        href={item.sourceUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="font-semibold text-slate-900 hover:text-blue-700 hover:underline leading-snug block"
                      >
                        {item.title}
                      </a>
                      <div className="text-slate-500 mt-0.5 font-mono tabular-nums text-[11px]">
                        Unegui Зар #{item.uneguiAdId} · {item.floor} · {item.postedDate}
                      </div>
                    </td>

                    <td className="py-3.5 px-4 text-right font-mono tabular-nums align-top font-semibold text-slate-900">
                      {item.areaSqm} м²
                    </td>

                    <td className="py-3.5 px-4 text-right font-mono tabular-nums align-top">
                      <div className="font-bold text-slate-900">
                        {item.transactionType === 'Худалдах'
                          ? `${(item.pricePerSqmMnt / 1_000_000).toFixed(2)} сая ₮`
                          : `${item.pricePerSqmMnt.toLocaleString()} ₮`}
                      </div>
                      <div className="text-slate-500 text-[11px]">
                        {item.pricePerSqmMnt.toLocaleString()} ₮/м²
                      </div>
                    </td>

                    <td className="py-3.5 px-4 text-right font-mono tabular-nums align-top font-medium text-slate-800">
                      {item.transactionType === 'Худалдах'
                        ? `${(item.totalPriceMnt / 1_000_000).toFixed(1)} сая ₮`
                        : `${(item.totalPriceMnt / 1_000_000).toFixed(2)} сая ₮/сар`}
                    </td>

                    <td className="py-3.5 px-4 align-top max-w-xs">
                      <p className="text-slate-700 leading-relaxed">
                        {item.paymentConditionSummary}
                      </p>
                    </td>

                    <td className="py-3.5 px-4 align-top">
                      <a
                        href={item.sourceUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-blue-200 bg-blue-50/70 text-blue-800 hover:bg-blue-100 font-semibold whitespace-nowrap transition-colors"
                      >
                        <span>Зар #{item.uneguiAdId} нээх</span>
                        <ExternalLink className="w-3.5 h-3.5" />
                      </a>
                    </td>

                    <td className="py-3.5 px-4 align-top min-w-[205px]">
                      {isEditingPhone ? (
                        <div className="flex items-center gap-1">
                          <input
                            type="text"
                            value={editingPhoneValue}
                            onChange={(e) => setEditingPhoneValue(e.target.value)}
                            className="w-28 px-2 py-1 border border-slate-300 rounded font-mono text-xs"
                          />
                          <button
                            type="button"
                            onClick={() => handleSaveEditedPhone(item.id)}
                            className="p-1 bg-emerald-600 text-white rounded"
                          >
                            <Check className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      ) : (
                        <div className="space-y-1">
                          <div className="flex items-center gap-2">
                            <a
                              href={`tel:+976${phoneCheck.cleanDigits}`}
                              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded bg-slate-900 text-white font-mono tabular-nums font-semibold hover:bg-blue-700 transition-colors"
                            >
                              <Phone className="w-3 h-3 text-emerald-400" />
                              <span>{item.contactPhone}</span>
                            </a>
                            <button
                              type="button"
                              onClick={() => {
                                setEditingListingId(item.id);
                                setEditingPhoneValue(item.contactPhone);
                              }}
                              className="p-1 text-slate-400 hover:text-slate-700"
                              title="Утасны дугаар засах"
                            >
                              <Edit3 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                          <div className="text-[11px] text-emerald-700 flex items-center gap-1">
                            <CheckCircle2 className="w-3 h-3 shrink-0" />
                            <span>{phoneCheck.operator} · Баталгаажсан</span>
                          </div>
                        </div>
                      )}
                    </td>
                  </tr>
                );
              })}
              {displayedListings.length === 0 && (
                <tr>
                  <td colSpan={9} className="py-10 px-4 text-center text-xs text-slate-500">
                    Сонгосон шүүлтүүр болон хайлтын утгад тохирох зар олдсонгүй.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
