import React, { useState } from 'react';
import { Building2, Edit3, Check, X, Phone } from 'lucide-react';
import { OfficeTower } from '../data/officeMarketData';

interface InventoryOccupancyViewProps {
  towers: OfficeTower[];
  onUpdateTowerInventory: (
    towerId: string,
    updates: {
      remainingSaleAreaSqm: number;
      remainingLeaseAreaSqm: number;
      occupancyRateMinPct: number;
      occupancyRateMaxPct: number;
      remainingUnitsCount: number;
    }
  ) => void;
}

export const InventoryOccupancyView: React.FC<InventoryOccupancyViewProps> = ({
  towers,
  onUpdateTowerInventory,
}) => {
  const [editingTowerId, setEditingTowerId] = useState<string | null>(null);
  const [editSaleSqm, setEditSaleSqm] = useState<number>(0);
  const [editLeaseSqm, setEditLeaseSqm] = useState<number>(0);
  const [editOccMin, setEditOccMin] = useState<number>(0);
  const [editOccMax, setEditOccMax] = useState<number>(0);
  const [editUnits, setEditUnits] = useState<number>(0);

  const startEdit = (tower: OfficeTower) => {
    setEditingTowerId(tower.id);
    setEditSaleSqm(tower.inventory.remainingSaleAreaSqm);
    setEditLeaseSqm(tower.inventory.remainingLeaseAreaSqm);
    setEditOccMin(tower.inventory.occupancyRateMinPct);
    setEditOccMax(tower.inventory.occupancyRateMaxPct);
    setEditUnits(tower.inventory.remainingUnitsCount);
  };

  const saveEdit = (towerId: string) => {
    onUpdateTowerInventory(towerId, {
      remainingSaleAreaSqm: editSaleSqm,
      remainingLeaseAreaSqm: editLeaseSqm,
      occupancyRateMinPct: Math.min(editOccMin, editOccMax),
      occupancyRateMaxPct: Math.max(editOccMin, editOccMax),
      remainingUnitsCount: editUnits,
    });
    setEditingTowerId(null);
  };

  const totalArea = towers.reduce((acc, t) => acc + t.inventory.totalOfficeAreaSqm, 0);
  const totalRemSale = towers.reduce((acc, t) => acc + t.inventory.remainingSaleAreaSqm, 0);
  const totalRemLease = towers.reduce((acc, t) => acc + t.inventory.remainingLeaseAreaSqm, 0);
  const totalRemUnits = towers.reduce((acc, t) => acc + t.inventory.remainingUnitsCount, 0);

  const avgOccMin =
    towers.length > 0
      ? Math.round(
          towers.reduce((acc, t) => acc + t.inventory.occupancyRateMinPct, 0) / towers.length
        )
      : 0;
  const avgOccMax =
    towers.length > 0
      ? Math.round(
          towers.reduce((acc, t) => acc + t.inventory.occupancyRateMaxPct, 0) / towers.length
        )
      : 0;

  return (
    <div className="space-y-6">
      {/* Summary KPI Row */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="text-xs text-slate-500">Дундаж дүүргэлтийн хувь (Хэдээс хэд)</div>
          <div className="text-2xl font-bold font-mono tabular-nums text-slate-900 mt-1">
            {avgOccMin}% – {avgOccMax}%
          </div>
          <div className="text-xs text-slate-500 mt-1">
            Сонгогдсон {towers.length} оффисын дундаж интервал
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="text-xs text-slate-500">Худалдах үлдэгдэл талбай (Нийт)</div>
          <div className="text-2xl font-bold font-mono tabular-nums text-blue-700 mt-1">
            {totalRemSale.toLocaleString()} м²
          </div>
          <div className="text-xs text-slate-500 mt-1 font-mono tabular-nums">
            Нийт {totalRemUnits} нэгж талбай худалдаанд бэлэн
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="text-xs text-slate-500">Түрээслэх сул талбай (Нийт)</div>
          <div className="text-2xl font-bold font-mono tabular-nums text-emerald-700 mt-1">
            {totalRemLease.toLocaleString()} м²
          </div>
          <div className="text-xs text-slate-500 mt-1">
            Шууд нүүж орох боломжтой түрээсийн талбай
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="text-xs text-slate-500">Судалгаанд хамрагдсан нийт талбай</div>
          <div className="text-2xl font-bold font-mono tabular-nums text-slate-900 mt-1">
            {totalArea.toLocaleString()} м²
          </div>
          <div className="text-xs text-slate-500 mt-1">
            А болон А+ зэрэглэлийн оффисын нийт талбай
          </div>
        </div>
      </div>

      {/* Detailed Occupancy & Remaining Area Table */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-slate-900">
              Оффисуудын Дүүргэлтийн Хувь ба Үлдэгдэл Талбайн Тоон Мэдээлэл
            </h2>
            <p className="text-xs text-slate-500">
              Төсөл тус бүрийн дүүргэлтийн интервал (% хэдээс хэд), худалдах болон түрээслэх үлдэгдэл м.кв, сул давхрууд
            </p>
          </div>
          <div className="text-xs text-slate-500">
            Мөр бүрийн «Засах» товчоор өдрийн судалгааны үлдэгдлийг шинэчлэх боломжтой
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                <th className="py-3 px-4">Төслийн нэр & Дүүрэг</th>
                <th className="py-3 px-4">Дүүргэлтийн хувь (Хэдээс хэд)</th>
                <th className="py-3 px-4 text-right">Нийт талбай</th>
                <th className="py-3 px-4 text-right">Худалдах үлдэгдэл (м²)</th>
                <th className="py-3 px-4 text-right">Түрээслэх сул (м²)</th>
                <th className="py-3 px-4 text-right">Үлдэгдэл нэгж</th>
                <th className="py-3 px-4">Боломжит м.кв сонголтууд & Давхар</th>
                <th className="py-3 px-4">Төлөвийн тайлбар</th>
                <th className="py-3 px-4 text-right">Үйлдэл</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 text-xs">
              {towers.map((tower) => {
                const isEditing = editingTowerId === tower.id;
                const isMinister = tower.id === 'minister-tower';
                const vacancyPctMin = 100 - tower.inventory.occupancyRateMaxPct;
                const vacancyPctMax = 100 - tower.inventory.occupancyRateMinPct;

                return (
                  <tr
                    key={tower.id}
                    className={`hover:bg-slate-50/90 transition-colors ${
                      isMinister ? 'bg-amber-50/40' : ''
                    }`}
                  >
                    <td className="py-3.5 px-4 align-top">
                      <div className="font-bold text-slate-900 flex items-center gap-1.5">
                        <Building2 className="w-3.5 h-3.5 text-blue-600 shrink-0" />
                        <span>{tower.name}</span>
                      </div>
                      <div className="text-slate-500 mt-0.5">
                        {tower.district} · {tower.khoroo}
                      </div>
                      {tower.contacts[0] && (
                        <a
                          href={`tel:${tower.contacts[0].formattedDial}`}
                          className="inline-flex items-center gap-1 text-slate-700 font-mono tabular-nums mt-1 hover:text-blue-600"
                        >
                          <Phone className="w-3 h-3 text-emerald-600" />
                          {tower.contacts[0].phone}
                        </a>
                      )}
                    </td>

                    <td className="py-3.5 px-4 align-top min-w-[180px]">
                      {isEditing ? (
                        <div className="flex items-center gap-1 font-mono">
                          <input
                            type="number"
                            min={0}
                            max={100}
                            value={editOccMin}
                            onChange={(e) => setEditOccMin(Number(e.target.value))}
                            className="w-14 px-1.5 py-1 border border-slate-300 rounded text-right"
                          />
                          <span>% –</span>
                          <input
                            type="number"
                            min={0}
                            max={100}
                            value={editOccMax}
                            onChange={(e) => setEditOccMax(Number(e.target.value))}
                            className="w-14 px-1.5 py-1 border border-slate-300 rounded text-right"
                          />
                          <span>%</span>
                        </div>
                      ) : (
                        <div>
                          <div className="flex items-center justify-between font-mono tabular-nums">
                            <span className="font-bold text-slate-900 text-sm">
                              {tower.inventory.occupancyRateMinPct}% –{' '}
                              {tower.inventory.occupancyRateMaxPct}%
                            </span>
                            <span className="text-slate-500 text-[11px]">
                              Сул: {vacancyPctMin}%–{vacancyPctMax}%
                            </span>
                          </div>
                          <div className="w-full h-2 bg-slate-200 rounded-full overflow-hidden mt-1.5">
                            <div
                              className="h-full bg-blue-600 rounded-full"
                              style={{ width: `${tower.inventory.occupancyRateAvgPct}%` }}
                            />
                          </div>
                        </div>
                      )}
                    </td>

                    <td className="py-3.5 px-4 text-right font-mono tabular-nums align-top text-slate-700">
                      {tower.inventory.totalOfficeAreaSqm.toLocaleString()} м²
                    </td>

                    <td className="py-3.5 px-4 text-right font-mono tabular-nums align-top">
                      {isEditing ? (
                        <input
                          type="number"
                          min={0}
                          value={editSaleSqm}
                          onChange={(e) => setEditSaleSqm(Number(e.target.value))}
                          className="w-20 px-2 py-1 border border-slate-300 rounded text-right"
                        />
                      ) : (
                        <span className="font-bold text-blue-700 text-sm">
                          {tower.inventory.remainingSaleAreaSqm.toLocaleString()} м²
                        </span>
                      )}
                    </td>

                    <td className="py-3.5 px-4 text-right font-mono tabular-nums align-top">
                      {isEditing ? (
                        <input
                          type="number"
                          min={0}
                          value={editLeaseSqm}
                          onChange={(e) => setEditLeaseSqm(Number(e.target.value))}
                          className="w-20 px-2 py-1 border border-slate-300 rounded text-right"
                        />
                      ) : (
                        <span className="font-semibold text-emerald-700">
                          {tower.inventory.remainingLeaseAreaSqm.toLocaleString()} м²
                        </span>
                      )}
                    </td>

                    <td className="py-3.5 px-4 text-right font-mono tabular-nums align-top">
                      {isEditing ? (
                        <input
                          type="number"
                          min={0}
                          value={editUnits}
                          onChange={(e) => setEditUnits(Number(e.target.value))}
                          className="w-16 px-2 py-1 border border-slate-300 rounded text-right"
                        />
                      ) : (
                        <span className="font-semibold text-slate-900">
                          {tower.inventory.remainingUnitsCount} талбай
                        </span>
                      )}
                    </td>

                    <td className="py-3.5 px-4 align-top">
                      <div className="font-mono tabular-nums text-slate-900 font-medium">
                        {tower.inventory.availableUnitSizesSqm.map((s) => `${s} м²`).join(' · ')}
                      </div>
                      <div className="text-slate-500 mt-0.5">
                        {tower.inventory.availableFloors}
                      </div>
                    </td>

                    <td className="py-3.5 px-4 align-top max-w-xs">
                      <p className="text-slate-700 leading-relaxed">
                        {tower.inventory.inventoryStatusNote}
                      </p>
                    </td>

                    <td className="py-3.5 px-4 text-right align-top">
                      {isEditing ? (
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => saveEdit(tower.id)}
                            className="p-1.5 rounded bg-emerald-600 text-white hover:bg-emerald-700"
                            title="Хадгалах"
                          >
                            <Check className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setEditingTowerId(null)}
                            className="p-1.5 rounded bg-slate-200 text-slate-700 hover:bg-slate-300"
                            title="Болих"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => startEdit(tower)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-slate-200 text-slate-700 hover:bg-slate-100 whitespace-nowrap"
                        >
                          <Edit3 className="w-3 h-3" />
                          <span>Засах</span>
                        </button>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
