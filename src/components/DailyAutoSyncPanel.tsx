import React, { useMemo, useState } from 'react';
import {
  Calendar,
  Clock,
  RefreshCw,
  Download,
  FileText,
  CheckCircle2,
  TrendingUp,
  TrendingDown,
  Building2,
  ExternalLink,
  Layers,
} from 'lucide-react';
import { downloadDailySnapshotPdfReport } from '../utils/pdfReportGenerator';
import {
  aggregateMonthlySnapshots,
  matchesMonthFilter,
  MonthlyAggregatedSnapshot,
} from '../utils/searchAndFilter';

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
  towerMetrics: DailyTowerMetric[];
}

interface DailyAutoSyncPanelProps {
  autoSyncEnabled: boolean;
  scheduleTime: string;
  lastSyncTimestamp: string;
  snapshots: DailyMarketSnapshot[];
  selectedDate: string;
  onSelectDate: (date: string) => void;
  selectedMonth: string;
  onSelectMonth: (monthKey: string) => void;
  onUpdateSchedule: (enabled: boolean, time: string) => void;
  onTriggerImmediateSync: () => void;
  isRefreshing: boolean;
}

export const DailyAutoSyncPanel: React.FC<DailyAutoSyncPanelProps> = ({
  autoSyncEnabled,
  scheduleTime,
  lastSyncTimestamp,
  snapshots,
  selectedDate,
  onSelectDate,
  selectedMonth,
  onSelectMonth,
  onUpdateSchedule,
  onTriggerImmediateSync,
  isRefreshing,
}) => {
  const [viewMode, setViewMode] = useState<'monthly' | 'daily'>('monthly');
  const [expandedHistory, setExpandedHistory] = useState<boolean>(false);

  const monthlyAggregations = useMemo(
    () => aggregateMonthlySnapshots(snapshots),
    [snapshots]
  );

  const visibleSnapshots = useMemo(() => {
    if (selectedMonth === 'all') return snapshots;
    return snapshots.filter((s) => matchesMonthFilter(s.date, selectedMonth));
  }, [snapshots, selectedMonth]);

  const activeMonthlyAgg: MonthlyAggregatedSnapshot<DailyMarketSnapshot> | null = useMemo(() => {
    if (selectedMonth !== 'all') {
      return (
        monthlyAggregations.find((m) => m.monthKey === selectedMonth) ||
        monthlyAggregations[0] ||
        null
      );
    }
    return monthlyAggregations[0] || null;
  }, [monthlyAggregations, selectedMonth]);

  const currentIdx = visibleSnapshots.findIndex((s) => s.date === selectedDate);
  const activeSnapshot =
    (currentIdx >= 0 ? visibleSnapshots[currentIdx] : visibleSnapshots[0]) ||
    snapshots[0] ||
    null;

  const fullIdx = activeSnapshot
    ? snapshots.findIndex((s) => s.date === activeSnapshot.date)
    : -1;
  const previousSnapshot =
    fullIdx >= 0 && fullIdx + 1 < snapshots.length ? snapshots[fullIdx + 1] : null;

  const saleDiff =
    activeSnapshot && previousSnapshot
      ? activeSnapshot.avgSalePriceMlnMnt - previousSnapshot.avgSalePriceMlnMnt
      : 0;
  const remSaleDiff =
    activeSnapshot && previousSnapshot
      ? activeSnapshot.totalRemainingSaleSqm - previousSnapshot.totalRemainingSaleSqm
      : 0;

  const handleDownloadSnapshotCsv = (snap: DailyMarketSnapshot) => {
    const headers = [
      'Огноо',
      'Төслийн нэр',
      'Харьцуулалтын үнэ (сая ₮/м2)',
      'Худалдах интервал (сая ₮/м2)',
      'Дундаж түрээс (₮/м2)',
      'Худалдах үлдэгдэл (м2)',
      'Түрээслэх сул талбай (м2)',
      'Дүүргэлт (%)',
      'Өдрийн өөрчлөлтийн тэмдэглэл',
    ];

    const rows = snap.towerMetrics.map((m) => [
      snap.date,
      `"${m.towerName}"`,
      m.comparisonPriceMlnMnt.toFixed(1),
      `"${m.salePriceMinMlnMnt.toFixed(1)} - ${m.salePriceMaxMlnMnt.toFixed(1)}"`,
      m.leaseAvgPriceMnt,
      m.remainingSaleAreaSqm,
      m.remainingLeaseAreaSqm,
      `${m.occupancyAvgPct}%`,
      `"${m.dailyChangeNote.replace(/"/g, '""')}"`,
    ]);

    const csvContent =
      '\uFEFF' + [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', `UB_Office_Daily_Report_${snap.date}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const handleDownloadMonthlyCsv = (monthly: MonthlyAggregatedSnapshot<DailyMarketSnapshot>) => {
    const headers = [
      'Сар',
      'Нийлүүлсэн хоног',
      'Огнооны муж',
      'Төслийн нэр',
      'Сарын дундаж үнэ (сая ₮/м2)',
      'Сарын интервал (сая ₮/м2)',
      'Сарын дундаж түрээс (₮/м2)',
      'Сүүлийн үлдэгдэл (м2)',
      'Сул түрээс (м2)',
      'Дундаж дүүргэлт (%)',
      'Сүүлийн тэмдэглэл',
    ];

    const rows = monthly.towerMetrics.map((m) => [
      `"${monthly.monthLabel}"`,
      m.daysCount,
      `"${monthly.dateRange}"`,
      `"${m.towerName}"`,
      m.avgComparisonPriceMlnMnt.toFixed(2),
      `"${m.minSalePriceMlnMnt.toFixed(1)} - ${m.maxSalePriceMlnMnt.toFixed(1)}"`,
      m.avgLeasePriceMnt,
      m.latestRemainingSaleAreaSqm,
      m.latestRemainingLeaseAreaSqm,
      `${m.avgOccupancyPct}%`,
      `"${m.latestNote.replace(/"/g, '""')}"`,
    ]);

    const csvContent =
      '\uFEFF' + [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', `UB_Office_Monthly_Report_${monthly.monthKey}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  return (
    <section className="bg-white border border-slate-200/90 rounded-2xl shadow-xs overflow-hidden">
      {/* Top Bar: Daily Auto-Sync Scheduler Controls */}
      <div className="p-4 sm:px-6 bg-slate-50/80 border-b border-slate-200 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-3">
          <div className="w-9 h-9 rounded-xl bg-blue-600/10 border border-blue-600/20 flex items-center justify-center shrink-0">
            <Calendar className="w-4 h-4 text-blue-600" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-sm font-bold text-slate-900">
                Өдөр Бүрээр Татах & Сар Сараар Нийлүүлэх
              </h2>
              <span className="text-xs text-slate-400">·</span>
              <span className="text-xs font-medium text-emerald-700 flex items-center gap-1">
                <CheckCircle2 className="w-3.5 h-3.5" />
                {autoSyncEnabled
                  ? `Өдөр бүр ${scheduleTime} цагт автоматаар татна`
                  : 'Автомат хуваарь түр зогссон'}
              </span>
            </div>
            <p className="text-xs text-slate-500 mt-0.5">
              Өдөр бүр Unegui.mn-ээс шинэчлэн татаж, шүүлтүүр дээр сар сараар нь нэгтгэн тооцоолно · Сүүлд татсан:{' '}
              <span className="font-mono tabular-nums font-medium text-slate-700">
                {lastSyncTimestamp}
              </span>
            </p>
          </div>
        </div>

        {/* Auto-Update Schedule Controls */}
        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <div className="flex items-center gap-1.5 bg-white px-2.5 py-1.5 rounded-lg border border-slate-200 text-xs">
            <Clock className="w-3.5 h-3.5 text-slate-500" />
            <span className="text-slate-600">Өдөр бүр:</span>
            <select
              value={scheduleTime}
              onChange={(e) => onUpdateSchedule(autoSyncEnabled, e.target.value)}
              className="font-mono tabular-nums font-semibold text-slate-900 bg-transparent focus:outline-none cursor-pointer"
            >
              <option value="08:00">08:00</option>
              <option value="09:00">09:00</option>
              <option value="12:00">12:00</option>
              <option value="18:00">18:00</option>
            </select>
          </div>

          <button
            type="button"
            onClick={() => onUpdateSchedule(!autoSyncEnabled, scheduleTime)}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors whitespace-nowrap ${
              autoSyncEnabled
                ? 'bg-emerald-50 text-emerald-800 border-emerald-200 hover:bg-emerald-100'
                : 'bg-slate-100 text-slate-600 border-slate-200 hover:bg-slate-200'
            }`}
          >
            {autoSyncEnabled ? 'Өдрийн таталт: Асаалттай' : 'Өдрийн таталт: Унтраалттай'}
          </button>

          <button
            type="button"
            onClick={onTriggerImmediateSync}
            disabled={isRefreshing}
            className="px-3.5 py-1.5 rounded-lg text-xs font-semibold bg-blue-600 text-white hover:bg-blue-700 disabled:opacity-60 transition-colors flex items-center gap-1.5 whitespace-nowrap"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isRefreshing ? 'animate-spin' : ''}`} />
            <span>{isRefreshing ? 'Татаж байна...' : 'Өнөөдрийн датаг татах'}</span>
          </button>
        </div>
      </div>

      {/* Mode Switch + Monthly Selector Strip (Сар сараар нийлүүлэх vs Өдөр өдрөөр харах) */}
      <div className="px-4 sm:px-6 py-3 bg-white border-b border-slate-100 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg text-xs">
            <button
              type="button"
              onClick={() => setViewMode('monthly')}
              className={`px-3 py-1 rounded-md font-semibold transition-colors inline-flex items-center gap-1.5 whitespace-nowrap ${
                viewMode === 'monthly'
                  ? 'bg-slate-900 text-white shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Layers className="w-3.5 h-3.5" />
              <span>Сар сараар нийлүүлэх</span>
            </button>
            <button
              type="button"
              onClick={() => setViewMode('daily')}
              className={`px-3 py-1 rounded-md font-semibold transition-colors inline-flex items-center gap-1.5 whitespace-nowrap ${
                viewMode === 'daily'
                  ? 'bg-slate-900 text-white shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Calendar className="w-3.5 h-3.5" />
              <span>Өдөр өдрөөр ({visibleSnapshots.length})</span>
            </button>
          </div>

          {/* Month Filter Pills synced with Global Month Filter */}
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1 sm:pb-0 text-xs">
            <button
              type="button"
              onClick={() => onSelectMonth('all')}
              className={`px-3 py-1.5 rounded-lg font-semibold transition-colors whitespace-nowrap border ${
                selectedMonth === 'all'
                  ? 'bg-blue-600 text-white border-blue-600'
                  : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
              }`}
            >
              Бүх сар (<span className="font-mono tabular-nums">{snapshots.length}</span> өдөр)
            </button>
            {monthlyAggregations.map((m) => {
              const isSelected = selectedMonth === m.monthKey;
              return (
                <button
                  key={m.monthKey}
                  type="button"
                  onClick={() => {
                    onSelectMonth(m.monthKey);
                    if (m.latestDate) onSelectDate(m.latestDate);
                  }}
                  className={`px-3 py-1.5 rounded-lg font-medium transition-colors whitespace-nowrap border ${
                    isSelected
                      ? 'bg-blue-600 text-white border-blue-600 font-semibold'
                      : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                  }`}
                >
                  <span>{m.monthLabel}</span>{' '}
                  <span className="font-mono tabular-nums opacity-85">({m.daysCount} өдөр)</span>
                </button>
              );
            })}
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {viewMode === 'monthly' && activeMonthlyAgg && (
            <button
              type="button"
              onClick={() => handleDownloadMonthlyCsv(activeMonthlyAgg)}
              className="px-3 py-1.5 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors flex items-center gap-1.5 whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5" />
              <span>{activeMonthlyAgg.monthKey} сарын CSV</span>
            </button>
          )}
          {viewMode === 'daily' && activeSnapshot && (
            <>
              <button
                type="button"
                onClick={() => downloadDailySnapshotPdfReport(activeSnapshot)}
                className="px-3 py-1.5 text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 rounded-lg transition-colors flex items-center gap-1.5 whitespace-nowrap"
              >
                <FileText className="w-3.5 h-3.5 text-blue-400" />
                <span>{activeSnapshot.date} PDF</span>
              </button>
              <button
                type="button"
                onClick={() => handleDownloadSnapshotCsv(activeSnapshot)}
                className="px-3 py-1.5 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors flex items-center gap-1.5 whitespace-nowrap"
              >
                <Download className="w-3.5 h-3.5" />
                <span>{activeSnapshot.date} CSV</span>
              </button>
            </>
          )}
          <button
            type="button"
            onClick={() => setExpandedHistory(!expandedHistory)}
            className="px-3 py-1.5 text-xs font-semibold text-blue-700 bg-blue-50 hover:bg-blue-100 rounded-lg transition-colors whitespace-nowrap"
          >
            {expandedHistory
              ? 'Дэлгэрэнгүйг хураах'
              : viewMode === 'monthly'
              ? `Сарын нэгтгэл (${activeMonthlyAgg?.monthKey || ''})`
              : `Өдрийн дэлгэрэнгүй (${activeSnapshot?.date || ''})`}
          </button>
        </div>
      </div>

      {/* MONTHLY AGGREGATED VIEW */}
      {viewMode === 'monthly' && (
        <>
          {selectedMonth === 'all' ? (
            <div className="px-4 sm:px-6 py-3 bg-slate-50/50 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
              {monthlyAggregations.map((m) => (
                <button
                  key={m.monthKey}
                  type="button"
                  onClick={() => {
                    onSelectMonth(m.monthKey);
                    onSelectDate(m.latestDate);
                  }}
                  className="text-left p-3.5 rounded-xl bg-white border border-slate-200 hover:border-blue-400 transition-colors space-y-2"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-bold text-slate-900">{m.monthLabel}</span>
                    <span className="text-xs font-mono tabular-nums text-blue-700 font-semibold">
                      {m.daysCount} өдрийн нэгтгэл
                    </span>
                  </div>
                  <div className="grid grid-cols-3 gap-2 text-xs pt-1 border-t border-slate-100">
                    <div>
                      <span className="text-slate-500 block">Дундаж үнэ</span>
                      <span className="font-mono tabular-nums font-bold text-slate-900">
                        {m.avgSalePriceMlnMnt.toFixed(2)} сая
                      </span>
                    </div>
                    <div>
                      <span className="text-slate-500 block">Дундаж түрээс</span>
                      <span className="font-mono tabular-nums font-bold text-emerald-700">
                        {m.avgLeasePriceMnt.toLocaleString()} ₮
                      </span>
                    </div>
                    <div>
                      <span className="text-slate-500 block">Үлдэгдэл</span>
                      <span className="font-mono tabular-nums font-semibold text-slate-800">
                        {m.latestRemainingSaleSqm.toLocaleString()} м²
                      </span>
                    </div>
                  </div>
                  <div className="text-[11px] font-mono tabular-nums text-slate-500">
                    Өдрийн таталтууд: {m.dateRange}
                  </div>
                </button>
              ))}
            </div>
          ) : activeMonthlyAgg ? (
            <div className="px-4 sm:px-6 py-3 bg-slate-50/60 flex flex-col lg:flex-row lg:items-center justify-between gap-3 text-xs">
              <div className="space-y-1">
                <div className="font-bold text-slate-900">
                  {activeMonthlyAgg.monthLabel} — {activeMonthlyAgg.daysCount} өдрийн мэдээллийг нэгтгэсэн дүн{' '}
                  <span className="font-mono tabular-nums font-normal text-slate-500">
                    ({activeMonthlyAgg.dateRange})
                  </span>
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="text-slate-500">Тус сард татсан өдрүүд:</span>
                  {activeMonthlyAgg.dailySnapshots.map((ds) => (
                    <button
                      key={ds.date}
                      type="button"
                      onClick={() => {
                        onSelectDate(ds.date);
                        setViewMode('daily');
                      }}
                      className="px-2 py-0.5 rounded bg-white border border-slate-200 hover:border-blue-400 font-mono tabular-nums text-slate-700"
                    >
                      {ds.date}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-5 font-mono tabular-nums shrink-0">
                <div>
                  <span className="font-sans text-slate-500 block text-[11px]">Сарын дундаж үнэ</span>
                  <span className="font-bold text-slate-900 text-sm">
                    {activeMonthlyAgg.avgSalePriceMlnMnt.toFixed(2)} сая ₮/м²
                  </span>
                </div>
                <div>
                  <span className="font-sans text-slate-500 block text-[11px]">Сарын дундаж түрээс</span>
                  <span className="font-bold text-emerald-700 text-sm">
                    {activeMonthlyAgg.avgLeasePriceMnt.toLocaleString()} ₮/м²
                  </span>
                </div>
                <div>
                  <span className="font-sans text-slate-500 block text-[11px]">Үлдэгдэл талбай</span>
                  <span className="font-bold text-blue-700 text-sm">
                    {activeMonthlyAgg.latestRemainingSaleSqm.toLocaleString()} м²
                  </span>
                </div>
              </div>
            </div>
          ) : null}

          {/* Expandable Monthly Aggregated Tower Breakdown */}
          {expandedHistory && activeMonthlyAgg && (
            <div className="border-t border-slate-200 overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-slate-100/80 border-b border-slate-200 text-xs font-semibold text-slate-600">
                    <th className="py-2.5 px-4">Сар & Хоног</th>
                    <th className="py-2.5 px-4">Төслийн нэр</th>
                    <th className="py-2.5 px-4 text-right">Сарын дундаж үнэ</th>
                    <th className="py-2.5 px-4 text-right">Сарын интервал</th>
                    <th className="py-2.5 px-4 text-right">Сарын дундаж түрээс</th>
                    <th className="py-2.5 px-4 text-right">Сүүлийн үлдэгдэл</th>
                    <th className="py-2.5 px-4 text-right">Түрээслэх сул</th>
                    <th className="py-2.5 px-4 text-right">Дундаж дүүргэлт</th>
                    <th className="py-2.5 px-4">Сарын сүүлийн өөрчлөлтийн тэмдэглэл</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 text-xs">
                  {activeMonthlyAgg.towerMetrics.map((m) => (
                    <tr key={m.towerId} className="hover:bg-slate-50">
                      <td className="py-2.5 px-4 font-mono tabular-nums text-slate-500 whitespace-nowrap">
                        {activeMonthlyAgg.monthKey} ({m.daysCount} өдөр)
                      </td>
                      <td className="py-2.5 px-4 font-bold text-slate-900 flex items-center gap-1.5 whitespace-nowrap">
                        <Building2 className="w-3.5 h-3.5 text-blue-600 shrink-0" />
                        <span>{m.towerName}</span>
                      </td>
                      <td className="py-2.5 px-4 text-right font-mono tabular-nums font-bold text-slate-900 whitespace-nowrap">
                        {m.avgComparisonPriceMlnMnt.toFixed(2)} сая ₮
                      </td>
                      <td className="py-2.5 px-4 text-right font-mono tabular-nums text-blue-700 font-semibold whitespace-nowrap">
                        {m.minSalePriceMlnMnt.toFixed(1)} – {m.maxSalePriceMlnMnt.toFixed(1)} сая ₮
                      </td>
                      <td className="py-2.5 px-4 text-right font-mono tabular-nums text-emerald-700 font-semibold whitespace-nowrap">
                        {m.avgLeasePriceMnt.toLocaleString()} ₮/м²
                      </td>
                      <td className="py-2.5 px-4 text-right font-mono tabular-nums text-slate-900 whitespace-nowrap">
                        {m.latestRemainingSaleAreaSqm.toLocaleString()} м²
                      </td>
                      <td className="py-2.5 px-4 text-right font-mono tabular-nums text-slate-700 whitespace-nowrap">
                        {m.latestRemainingLeaseAreaSqm.toLocaleString()} м²
                      </td>
                      <td className="py-2.5 px-4 text-right font-mono tabular-nums text-slate-800 whitespace-nowrap">
                        {m.avgOccupancyPct}%
                      </td>
                      <td className="py-2.5 px-4 text-slate-700">{m.latestNote}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}

      {/* DAILY SNAPSHOT VIEW */}
      {viewMode === 'daily' && (
        <>
          <div className="px-4 sm:px-6 py-3 bg-white flex items-center gap-2 overflow-x-auto">
            <span className="text-xs font-semibold text-slate-500 whitespace-nowrap shrink-0">
              Өдөр өдрөөр сонгох:
            </span>
            {visibleSnapshots.map((snap, idx) => {
              const isSelected = activeSnapshot?.date === snap.date;
              const isLatest = idx === 0 && selectedMonth === 'all';
              return (
                <button
                  key={snap.date}
                  type="button"
                  onClick={() => onSelectDate(snap.date)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-mono tabular-nums font-medium transition-all whitespace-nowrap shrink-0 flex items-center gap-1.5 border ${
                    isSelected
                      ? 'bg-slate-900 text-white border-slate-900 shadow-xs'
                      : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                  }`}
                >
                  <span>{snap.date}</span>
                  {isLatest && (
                    <span
                      className={`font-sans text-[11px] ${
                        isSelected ? 'text-emerald-300' : 'text-emerald-700'
                      }`}
                    >
                      (Сүүлийнх)
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          {activeSnapshot && (
            <div className="px-4 sm:px-6 py-3 bg-slate-50/60 border-t border-slate-200/80 flex flex-col lg:flex-row lg:items-center justify-between gap-3 text-xs">
              <div className="text-slate-700 leading-relaxed flex-1">
                <strong className="text-slate-900 font-mono">{activeSnapshot.date}</strong> өдрийн тойм ({activeSnapshot.triggerType}):{' '}
                {activeSnapshot.summaryText}
              </div>

              <div className="flex flex-wrap items-center gap-4 font-mono tabular-nums shrink-0">
                <div className="flex items-center gap-1">
                  <span className="font-sans text-slate-500">Үнийн өөрчлөлт:</span>
                  <span
                    className={`font-semibold flex items-center gap-0.5 ${
                      saleDiff > 0
                        ? 'text-blue-700'
                        : saleDiff < 0
                        ? 'text-emerald-700'
                        : 'text-slate-700'
                    }`}
                  >
                    {saleDiff > 0 ? (
                      <TrendingUp className="w-3.5 h-3.5" />
                    ) : saleDiff < 0 ? (
                      <TrendingDown className="w-3.5 h-3.5" />
                    ) : null}
                    {saleDiff >= 0 ? `+${saleDiff.toFixed(2)}` : saleDiff.toFixed(2)} сая ₮
                  </span>
                </div>

                <div className="flex items-center gap-1">
                  <span className="font-sans text-slate-500">Үлдэгдлийн өөрчлөлт:</span>
                  <span
                    className={`font-semibold ${
                      remSaleDiff < 0 ? 'text-amber-700' : 'text-slate-700'
                    }`}
                  >
                    {remSaleDiff > 0 ? `+${remSaleDiff}` : remSaleDiff} м²
                  </span>
                </div>
              </div>
            </div>
          )}

          {expandedHistory && activeSnapshot && (
            <div className="border-t border-slate-200">
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-slate-100/80 border-b border-slate-200 text-xs font-semibold text-slate-600">
                      <th className="py-2.5 px-4">Огноо</th>
                      <th className="py-2.5 px-4">Төслийн нэр</th>
                      <th className="py-2.5 px-4 text-right">Харьцуулах үнэ</th>
                      <th className="py-2.5 px-4 text-right">Худалдах интервал</th>
                      <th className="py-2.5 px-4 text-right">Дундаж түрээс</th>
                      <th className="py-2.5 px-4 text-right">Худалдах үлдэгдэл</th>
                      <th className="py-2.5 px-4 text-right">Түрээслэх сул</th>
                      <th className="py-2.5 px-4 text-right">Дүүргэлт</th>
                      <th className="py-2.5 px-4">Тухайн өдрийн өөрчлөлтийн тэмдэглэл</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 text-xs">
                    {activeSnapshot.towerMetrics.map((m) => (
                      <tr key={m.towerId} className="hover:bg-slate-50">
                        <td className="py-2.5 px-4 font-mono tabular-nums text-slate-500">
                          {activeSnapshot.date}
                        </td>
                        <td className="py-2.5 px-4 font-bold text-slate-900 flex items-center gap-1.5">
                          <Building2 className="w-3.5 h-3.5 text-blue-600 shrink-0" />
                          <span>{m.towerName}</span>
                        </td>
                        <td className="py-2.5 px-4 text-right font-mono tabular-nums font-bold text-slate-900">
                          {m.comparisonPriceMlnMnt.toFixed(1)} сая ₮
                        </td>
                        <td className="py-2.5 px-4 text-right font-mono tabular-nums text-blue-700 font-semibold">
                          {m.salePriceMinMlnMnt.toFixed(1)} – {m.salePriceMaxMlnMnt.toFixed(1)} сая ₮
                        </td>
                        <td className="py-2.5 px-4 text-right font-mono tabular-nums text-emerald-700 font-semibold">
                          {m.leaseAvgPriceMnt.toLocaleString()} ₮/м²
                        </td>
                        <td className="py-2.5 px-4 text-right font-mono tabular-nums text-slate-900">
                          {m.remainingSaleAreaSqm.toLocaleString()} м²
                        </td>
                        <td className="py-2.5 px-4 text-right font-mono tabular-nums text-slate-700">
                          {m.remainingLeaseAreaSqm.toLocaleString()} м²
                        </td>
                        <td className="py-2.5 px-4 text-right font-mono tabular-nums text-slate-800">
                          {m.occupancyAvgPct}%
                        </td>
                        <td className="py-2.5 px-4 text-slate-700">{m.dailyChangeNote}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {activeSnapshot.sources && activeSnapshot.sources.length > 0 && (
                <div className="px-4 py-2.5 bg-slate-50 border-t border-slate-200 flex flex-wrap items-center gap-3 text-xs">
                  <span className="text-slate-500">Татагдсан эх сурвалжууд:</span>
                  {activeSnapshot.sources.map((src, i) => (
                    <a
                      key={i}
                      href={src.uri}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-blue-700 hover:underline inline-flex items-center gap-1"
                    >
                      <span>{src.title}</span>
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  ))}
                </div>
              )}
            </div>
          )}
        </>
      )}
    </section>
  );
};
