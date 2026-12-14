import React, { useState } from 'react';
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
} from 'lucide-react';
import { downloadDailySnapshotPdfReport } from '../utils/pdfReportGenerator';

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
  onUpdateSchedule,
  onTriggerImmediateSync,
  isRefreshing,
}) => {
  const [expandedHistory, setExpandedHistory] = useState<boolean>(false);

  const currentIdx = snapshots.findIndex((s) => s.date === selectedDate);
  const activeSnapshot =
    (currentIdx >= 0 ? snapshots[currentIdx] : snapshots[0]) || null;
  const previousSnapshot =
    currentIdx >= 0 && currentIdx + 1 < snapshots.length
      ? snapshots[currentIdx + 1]
      : null;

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

  return (
    <section className="bg-white border border-slate-200/90 rounded-2xl shadow-xs overflow-hidden">
      {/* Top Bar: Auto-Sync Scheduler Controls & Date Strip */}
      <div className="p-4 sm:px-6 bg-slate-50/80 border-b border-slate-200 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-3">
          <div className="w-9 h-9 rounded-xl bg-blue-600/10 border border-blue-600/20 flex items-center justify-center shrink-0">
            <Calendar className="w-4 h-4 text-blue-600" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-sm font-bold text-slate-900">
                Өдөр Өдрийн Автомат Шинэчлэлт & Түүх
              </h2>
              <span className="text-xs text-slate-400">·</span>
              <span className="text-xs font-medium text-emerald-700 flex items-center gap-1">
                <CheckCircle2 className="w-3.5 h-3.5" />
                {autoSyncEnabled
                  ? `Өдөр бүр ${scheduleTime} цагт автоматаар шинэчилнэ`
                  : 'Автомат хуваарь түр зогссон'}
              </span>
            </div>
            <p className="text-xs text-slate-500 mt-0.5">
              Өдөр бүр Unegui.mn болон борлуулалтын албаны өөрчлөлтийг автоматаар татаж, өдөр өдрөөр архивлан хадгална · Сүүлд татсан:{' '}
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
            <span className="text-slate-600">Хуваарь:</span>
            <select
              value={scheduleTime}
              onChange={(e) => onUpdateSchedule(autoSyncEnabled, e.target.value)}
              className="font-mono tabular-nums font-semibold text-slate-900 bg-transparent focus:outline-none cursor-pointer"
            >
              <option value="08:00">Өдөр бүр 08:00</option>
              <option value="09:00">Өдөр бүр 09:00</option>
              <option value="12:00">Өдөр бүр 12:00</option>
              <option value="18:00">Өдөр бүр 18:00</option>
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
            {autoSyncEnabled ? 'Автомат таталт: Асаалттай' : 'Автомат таталт: Унтраалттай'}
          </button>

          <button
            type="button"
            onClick={onTriggerImmediateSync}
            disabled={isRefreshing}
            className="px-3.5 py-1.5 rounded-lg text-xs font-semibold bg-blue-600 text-white hover:bg-blue-700 disabled:opacity-60 transition-colors flex items-center gap-1.5 whitespace-nowrap"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isRefreshing ? 'animate-spin' : ''}`} />
            <span>{isRefreshing ? 'Шинэчилж байна...' : 'Өнөөдрийн датаг шууд шинэчлэх'}</span>
          </button>
        </div>
      </div>

      {/* Date-by-Date Selector Strip (Өдөр өдрөөр сонгож харах) */}
      <div className="px-4 sm:px-6 py-3 bg-white flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2 overflow-x-auto pb-1 sm:pb-0">
          <span className="text-xs font-semibold text-slate-500 whitespace-nowrap shrink-0">
            Өдөр өдрөөр харах:
          </span>
          {snapshots.map((snap, idx) => {
            const isSelected = snap.date === selectedDate;
            const isToday = idx === 0;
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
                {isToday && (
                  <span
                    className={`font-sans text-[11px] ${
                      isSelected ? 'text-emerald-300' : 'text-emerald-700'
                    }`}
                  >
                    (Өнөөдөр)
                  </span>
                )}
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {activeSnapshot && (
            <>
              <button
                type="button"
                onClick={() => downloadDailySnapshotPdfReport(activeSnapshot)}
                className="px-3 py-1.5 text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 rounded-lg transition-colors flex items-center gap-1.5 whitespace-nowrap"
              >
                <FileText className="w-3.5 h-3.5 text-blue-400" />
                <span>{activeSnapshot.date} өдрийн PDF</span>
              </button>
              <button
                type="button"
                onClick={() => handleDownloadSnapshotCsv(activeSnapshot)}
                className="px-3 py-1.5 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors flex items-center gap-1.5 whitespace-nowrap"
              >
                <Download className="w-3.5 h-3.5" />
                <span>{activeSnapshot.date} өдрийн CSV</span>
              </button>
            </>
          )}
          <button
            type="button"
            onClick={() => setExpandedHistory(!expandedHistory)}
            className="px-3 py-1.5 text-xs font-semibold text-blue-700 bg-blue-50 hover:bg-blue-100 rounded-lg transition-colors whitespace-nowrap"
          >
            {expandedHistory
              ? 'Өдрийн дэлгэрэнгүйг хураах'
              : `Өдрийн өөрчлөлтийн дэлгэрэнгүй (${activeSnapshot?.date || ''})`}
          </button>
        </div>
      </div>

      {/* Selected Day Summary Strip */}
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
              <span className="font-sans text-slate-500">Үлдэгдэл талбайн өөрчлөлт:</span>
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

      {/* Expandable Date-by-Date Tower Snapshot Table */}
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
    </section>
  );
};
