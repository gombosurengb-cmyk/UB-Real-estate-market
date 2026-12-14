import React, { useState } from 'react';
import { Calculator, Phone, ExternalLink, CheckCircle2, XCircle, Building2 } from 'lucide-react';
import { OfficeTower } from '../data/officeMarketData';

interface PaymentTermsViewProps {
  towers: OfficeTower[];
  onSelectTowerOnMap: (towerId: string) => void;
}

export const PaymentTermsView: React.FC<PaymentTermsViewProps> = ({
  towers,
  onSelectTowerOnMap,
}) => {
  const [termFilter, setTermFilter] = useState<'all' | 'bank' | 'installment' | 'barter'>('all');
  const [calcTowerId, setCalcTowerId] = useState<string>('minister-tower');
  const [calcAreaSqm, setCalcAreaSqm] = useState<number>(98);
  const [calcMode, setCalcMode] = useState<'cash' | 'bank' | 'installment'>('bank');
  const [downPaymentPct, setDownPaymentPct] = useState<number>(30);
  const [loanMonths, setLoanMonths] = useState<number>(120);
  const [monthlyInterestPct, setMonthlyInterestPct] = useState<number>(1.35);

  const calcTower = towers.find((t) => t.id === calcTowerId) || towers[0];

  const handleTowerChange = (id: string) => {
    setCalcTowerId(id);
    const t = towers.find((item) => item.id === id);
    if (t) {
      if (t.inventory.availableUnitSizesSqm.length > 0) {
        setCalcAreaSqm(t.inventory.availableUnitSizesSqm[0]);
      }
      setDownPaymentPct(t.paymentTerms.bankMinDownPaymentPct);
      if (t.id === 'minister-tower') {
        setMonthlyInterestPct(1.35);
      } else {
        setMonthlyInterestPct(1.45);
      }
    }
  };

  // Price calculation
  const effectivePriceMlnPerSqm =
    calcMode === 'cash'
      ? calcTower?.salePriceMinMlnMnt || 14.5
      : calcMode === 'installment'
      ? calcTower?.baseAskingPriceMlnMnt || 15.9
      : calcTower?.comparisonPriceMlnMnt || 15.2;

  const totalPriceMnt = calcAreaSqm * effectivePriceMlnPerSqm * 1_000_000;
  const baseTotalPriceMnt = calcAreaSqm * (calcTower?.baseAskingPriceMlnMnt || 15.9) * 1_000_000;
  const cashSavingsMnt = Math.max(0, baseTotalPriceMnt - totalPriceMnt);

  const downPaymentMnt = (totalPriceMnt * downPaymentPct) / 100;
  const principalLoanMnt = Math.max(0, totalPriceMnt - downPaymentMnt);

  const r = monthlyInterestPct / 100;
  const n = calcMode === 'installment' ? Math.min(loanMonths, 12) : loanMonths;

  const monthlyPaymentMnt =
    calcMode === 'cash'
      ? 0
      : calcMode === 'installment'
      ? n > 0
        ? principalLoanMnt / n
        : 0
      : r > 0 && n > 0
      ? (principalLoanMnt * r * Math.pow(1 + r, n)) / (Math.pow(1 + r, n) - 1)
      : 0;

  const filteredTowers = towers.filter((t) => {
    if (termFilter === 'bank') return t.paymentTerms.bankLoanAvailable;
    if (termFilter === 'installment') return t.paymentTerms.installmentAvailable;
    if (termFilter === 'barter') return t.paymentTerms.barterAllowed;
    return true;
  });

  return (
    <div className="space-y-6">
      {/* Highlight Callout for Minister Tower Special Payment Terms */}
      <div className="bg-white border border-slate-200 rounded-xl p-5">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-4 border-b border-slate-200">
          <div>
            <div className="text-xs font-medium text-amber-700">
              Онцлох төслийн төлбөрийн нөхцөл · СБД 1-р хороо
            </div>
            <h2 className="text-lg font-bold text-slate-900 mt-0.5">
              Minister Tower (Министер Тауэр) — Төлбөрийн нөхцөл ба Үнийн мэдээлэл
            </h2>
          </div>
          <div className="flex flex-wrap items-center gap-3 text-xs font-mono tabular-nums">
            <span className="text-slate-600">
              Үндсэн үнэ: <strong className="text-slate-900">15,900,000 ₮/м²-аас</strong>
            </span>
            <span aria-hidden="true" className="text-slate-300">·</span>
            <span className="text-blue-700">
              Харьцуулалтын үнэ: <strong>15.2 сая ₮/м²</strong>
            </span>
            <span aria-hidden="true" className="text-slate-300">·</span>
            <span className="text-emerald-700">
              Интервал: <strong>14.5 – 15.9 сая ₮/м²</strong>
            </span>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-4 gap-4 pt-4 text-xs">
          <div className="p-3.5 rounded-lg bg-slate-50 border border-slate-200/80 space-y-1">
            <div className="font-semibold text-slate-900">1. Талбайн төлөв</div>
            <p className="text-slate-600 leading-relaxed">
              Оффис талбай дууссан. Орон сууцаа оффисоор зарж байна (Office talbai duussan, Oron suutsaa office oor zarj bn).
            </p>
          </div>
          <div className="p-3.5 rounded-lg bg-slate-50 border border-slate-200/80 space-y-1">
            <div className="font-semibold text-slate-900">2. Бэлэн төлөлтийн нөхцөл</div>
            <p className="text-slate-600 leading-relaxed">
              Үндсэн үнэ 15,900,000₮-өөс эхэлнэ. Бэлэн төлөлтөд нэлээн ярина (14.5 – 15.2 сая ₮/м² хүртэл буух боломжтой).
            </p>
          </div>
          <div className="p-3.5 rounded-lg bg-slate-50 border border-slate-200/80 space-y-1">
            <div className="font-semibold text-slate-900">3. TDB Банкны зээл</div>
            <p className="text-slate-600 leading-relaxed">
              Худалдаа Хөгжлийн Банкаар (TDB) сарын <strong className="font-mono text-slate-900">1.3% – 1.4%</strong> хүүтэй зээлээр авч болно.
            </p>
          </div>
          <div className="p-3.5 rounded-lg bg-slate-50 border border-slate-200/80 space-y-1">
            <div className="font-semibold text-slate-900">4. Хуваан төлөлт</div>
            <p className="text-slate-600 leading-relaxed">
              Бэлэн болон банкны зээлээс гадна богино хугацааны хуваан төлөлт хийх нөхцөлтэй.
            </p>
          </div>
        </div>
      </div>

      {/* Interactive Financing & Payment Term Calculator */}
      <div className="bg-white border border-slate-200 rounded-xl p-5">
        <div className="flex items-center gap-2 pb-4 border-b border-slate-200">
          <Calculator className="w-4 h-4 text-blue-600" />
          <h3 className="text-base font-bold text-slate-900">
            Төлбөрийн Нөхцөл ба Зээлийн Тооцоолуур (М.кв & Төслөөр)
          </h3>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 pt-4">
          <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Оффисын төсөл сонгох
              </label>
              <select
                value={calcTowerId}
                onChange={(e) => handleTowerChange(e.target.value)}
                className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
              >
                {towers.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name} — Харьцуулах үнэ: {t.comparisonPriceMlnMnt.toFixed(1)} сая ₮/м²
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Талбайн хэмжээ (м.кв)
              </label>
              <div className="flex items-center gap-2">
                <input
                  type="number"
                  min={20}
                  max={2000}
                  value={calcAreaSqm}
                  onChange={(e) => setCalcAreaSqm(Math.max(1, Number(e.target.value)))}
                  className="w-full px-3 py-2 text-sm font-mono tabular-nums bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
                />
                {calcTower?.inventory.availableUnitSizesSqm.slice(0, 3).map((sz) => (
                  <button
                    key={sz}
                    type="button"
                    onClick={() => setCalcAreaSqm(sz)}
                    className={`px-2.5 py-2 text-xs font-mono tabular-nums rounded-lg border whitespace-nowrap shrink-0 ${
                      calcAreaSqm === sz
                        ? 'bg-blue-600 text-white border-blue-600'
                        : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                    }`}
                  >
                    {sz}м²
                  </button>
                ))}
              </div>
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Төлбөрийн хэлбэр сонгох
              </label>
              <div className="grid grid-cols-3 gap-2 p-1 bg-slate-100 rounded-lg">
                <button
                  type="button"
                  onClick={() => setCalcMode('cash')}
                  className={`py-2 px-3 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
                    calcMode === 'cash'
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  100% Бэлэн төлөлт (Доод интервал)
                </button>
                <button
                  type="button"
                  onClick={() => setCalcMode('bank')}
                  className={`py-2 px-3 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
                    calcMode === 'bank'
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Банкны зээл (TDB 1.3%–1.4%)
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setCalcMode('installment');
                    setLoanMonths(12);
                    setDownPaymentPct(40);
                  }}
                  className={`py-2 px-3 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
                    calcMode === 'installment'
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Богино хугацааны хуваан төлөлт
                </button>
              </div>
            </div>

            {calcMode !== 'cash' && (
              <>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Урьдчилгаа төлбөр ({downPaymentPct}%)
                  </label>
                  <input
                    type="range"
                    min={20}
                    max={70}
                    step={5}
                    value={downPaymentPct}
                    onChange={(e) => setDownPaymentPct(Number(e.target.value))}
                    className="w-full accent-blue-600"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    {calcMode === 'installment'
                      ? `Хуваан төлөх хугацаа (${ Math.min(loanMonths, 12) } сар)`
                      : `Сарын зээлийн хүү (${monthlyInterestPct.toFixed(2)}%)`}
                  </label>
                  {calcMode === 'installment' ? (
                    <input
                      type="range"
                      min={3}
                      max={12}
                      step={3}
                      value={Math.min(loanMonths, 12)}
                      onChange={(e) => setLoanMonths(Number(e.target.value))}
                      className="w-full accent-blue-600"
                    />
                  ) : (
                    <div className="flex items-center gap-2">
                      {[1.3, 1.35, 1.4, 1.5].map((rate) => (
                        <button
                          key={rate}
                          type="button"
                          onClick={() => setMonthlyInterestPct(rate)}
                          className={`px-2.5 py-1.5 text-xs font-mono tabular-nums rounded border ${
                            monthlyInterestPct === rate
                              ? 'bg-blue-600 text-white border-blue-600'
                              : 'bg-white text-slate-700 border-slate-200'
                          }`}
                        >
                          {rate}%
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              </>
            )}
          </div>

          {/* Calculation Results Box */}
          <div className="lg:col-span-5 bg-slate-900 text-white rounded-xl p-5 flex flex-col justify-between space-y-4">
            <div className="space-y-1">
              <div className="text-xs text-slate-400">
                {calcTower?.name} · {calcAreaSqm} м² талбайн тооцоолол
              </div>
              <div className="text-2xl font-bold font-mono tabular-nums text-white">
                {(totalPriceMnt / 1_000_000).toLocaleString('en-US', {
                  maximumFractionDigits: 1,
                })}{' '}
                сая ₮
              </div>
              <div className="text-xs text-slate-300 font-mono tabular-nums">
                Тооцсон 1 м² үнэ: {(effectivePriceMlnPerSqm * 1_000_000).toLocaleString()} ₮/м²
                {cashSavingsMnt > 0 && (
                  <span className="text-emerald-400 ml-2">
                    (Хэмнэлт: {(cashSavingsMnt / 1_000_000).toFixed(1)} сая ₮)
                  </span>
                )}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3 pt-3 border-t border-slate-800 text-xs">
              <div>
                <span className="text-slate-400 block">Урьдчилгаа ({calcMode === 'cash' ? '100%' : `${downPaymentPct}%`})</span>
                <span className="font-mono tabular-nums font-semibold text-sm text-white">
                  {calcMode === 'cash'
                    ? `${(totalPriceMnt / 1_000_000).toFixed(1)} сая ₮`
                    : `${(downPaymentMnt / 1_000_000).toFixed(1)} сая ₮`}
                </span>
              </div>
              <div>
                <span className="text-slate-400 block">Сар бүрийн төлөлт</span>
                <span className="font-mono tabular-nums font-semibold text-sm text-amber-400">
                  {calcMode === 'cash'
                    ? '0 ₮ (Бэлэн)'
                    : `${(monthlyPaymentMnt / 1_000_000).toFixed(2)} сая ₮/сар`}
                </span>
              </div>
            </div>

            <div className="text-xs text-slate-300 pt-2 border-t border-slate-800">
              {calcTower?.paymentTerms.cashDiscountNote}
            </div>
          </div>
        </div>
      </div>

      {/* Filter Bar for Payment Terms Table */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-4">
          <div>
            <h3 className="text-base font-bold text-slate-900">
              Төслүүдийн Төлбөрийн Нөхцөлийн Дэлгэрэнгүй Харьцуулалт
            </h3>
            <p className="text-xs text-slate-500">
              Бэлэн төлөлтийн ярилцах интервал, банкны зээл, хуваан төлөлт болон түрээсийн нөхцөлөөр
            </p>
          </div>

          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
            {[
              { id: 'all', label: 'Бүх төсөл' },
              { id: 'bank', label: 'Банкны зээлтэй' },
              { id: 'installment', label: 'Хуваан төлөлттэй' },
              { id: 'barter', label: 'Бартер сонсоно' },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setTermFilter(tab.id as any)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  termFilter === tab.id
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                <th className="py-3 px-4">Төслийн нэр & Бүс</th>
                <th className="py-3 px-4 text-right">Үндсэн / Харьцуулах үнэ</th>
                <th className="py-3 px-4 text-right">Худалдах интервал</th>
                <th className="py-3 px-4">Бэлэн төлөлт & Хөнгөлөлт</th>
                <th className="py-3 px-4">Банкны зээл (Сарын хүү)</th>
                <th className="py-3 px-4">Богино хугацааны хуваан төлөлт</th>
                <th className="py-3 px-4">Бартер</th>
                <th className="py-3 px-4">Түрээсийн нөхцөл & Утас</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 text-xs">
              {filteredTowers.map((tower) => {
                const isMinister = tower.id === 'minister-tower';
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
                      <button
                        type="button"
                        onClick={() => onSelectTowerOnMap(tower.id)}
                        className="mt-1 text-[11px] font-medium text-blue-600 hover:text-blue-800 underline"
                      >
                        Газрын зураг дээр харах
                      </button>
                    </td>

                    <td className="py-3.5 px-4 text-right font-mono tabular-nums align-top">
                      <div className="font-bold text-slate-900 text-sm">
                        {tower.comparisonPriceMlnMnt.toFixed(1)} сая ₮/м²
                      </div>
                      <div className="text-slate-500 text-[11px]">
                        Үндсэн: {tower.baseAskingPriceMlnMnt.toFixed(1)} сая ₮-өөс
                      </div>
                    </td>

                    <td className="py-3.5 px-4 text-right font-mono tabular-nums align-top">
                      <span className="font-semibold text-blue-700">
                        {tower.salePriceMinMlnMnt.toFixed(1)} – {tower.salePriceMaxMlnMnt.toFixed(1)} сая ₮
                      </span>
                    </td>

                    <td className="py-3.5 px-4 align-top max-w-xs">
                      <p className="text-slate-700 leading-relaxed">
                        {tower.paymentTerms.cashDiscountNote}
                      </p>
                    </td>

                    <td className="py-3.5 px-4 align-top">
                      {tower.paymentTerms.bankLoanAvailable ? (
                        <div className="space-y-0.5">
                          <div className="font-semibold text-emerald-700 flex items-center gap-1">
                            <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                            <span className="font-mono tabular-nums">
                              {tower.paymentTerms.bankInterestMonthly}
                            </span>
                          </div>
                          <div className="text-slate-600">
                            {tower.paymentTerms.bankPartnerDetails}
                          </div>
                          <div className="text-slate-500 font-mono tabular-nums text-[11px]">
                            Урьдчилгаа: {tower.paymentTerms.bankMinDownPaymentPct}% · Хугацаа:{' '}
                            {tower.paymentTerms.bankMaxTermMonths} сар
                          </div>
                        </div>
                      ) : (
                        <span className="text-slate-400">Зээлгүй</span>
                      )}
                    </td>

                    <td className="py-3.5 px-4 align-top max-w-[220px]">
                      {tower.paymentTerms.installmentAvailable ? (
                        <div className="space-y-0.5">
                          <span className="font-semibold text-slate-900 block">Боломжтой</span>
                          <span className="text-slate-600 leading-relaxed block">
                            {tower.paymentTerms.installmentDetails}
                          </span>
                        </div>
                      ) : (
                        <span className="text-slate-400 flex items-center gap-1">
                          <XCircle className="w-3.5 h-3.5" />
                          Зөвхөн бэлэн / банк
                        </span>
                      )}
                    </td>

                    <td className="py-3.5 px-4 align-top max-w-[180px]">
                      {tower.paymentTerms.barterAllowed ? (
                        <span className="text-slate-700 leading-relaxed block">
                          {tower.paymentTerms.barterDetails}
                        </span>
                      ) : (
                        <span className="text-slate-400">Бартергүй</span>
                      )}
                    </td>

                    <td className="py-3.5 px-4 align-top">
                      <div className="text-slate-700">{tower.paymentTerms.leaseTerms}</div>
                      <div className="text-slate-500 font-mono tabular-nums mt-0.5">
                        Менежмент: {tower.paymentTerms.managementFeeMntPerSqm.toLocaleString()} ₮/м²
                      </div>
                      <div className="mt-2 flex items-center gap-2">
                        {tower.contacts[0] && (
                          <a
                            href={`tel:${tower.contacts[0].formattedDial}`}
                            className="inline-flex items-center gap-1 text-slate-900 font-mono tabular-nums font-semibold hover:text-blue-600"
                          >
                            <Phone className="w-3 h-3 text-emerald-600" />
                            {tower.contacts[0].phone}
                          </a>
                        )}
                        <a
                          href={tower.uneguiSaleSearchUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-0.5 text-blue-600 hover:underline"
                        >
                          <span>Зар</span>
                          <ExternalLink className="w-3 h-3" />
                        </a>
                      </div>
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
