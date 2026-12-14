import React, { useEffect, useState } from 'react';
import {
  APIProvider,
  Map as GoogleMap,
  AdvancedMarker,
  InfoWindow,
  useMap,
} from '@vis.gl/react-google-maps';
import { MapPin, Navigation, Layers, Phone, ExternalLink } from 'lucide-react';

export interface SectorMapPoint {
  id: string;
  sectorLabel: string;
  title: string;
  subtitle: string;
  district: string;
  khoroo: string;
  transactionType: 'Худалдах' | 'Түрээслэх';
  badgePrice: string;
  fullPriceLabel: string;
  paymentSummary: string;
  coordinates: { lat: number; lng: number };
  contactPhone: string;
  phoneOperator: string;
  sourceUrl: string;
}

interface SectorGoogleMapProps {
  title: string;
  subtitle: string;
  points: SectorMapPoint[];
  selectedId: string | null;
  onSelectPoint: (id: string) => void;
  defaultCenter?: { lat: number; lng: number };
  defaultZoom?: number;
}

const MapViewportController: React.FC<{
  points: SectorMapPoint[];
  selectedId: string | null;
}> = ({ points, selectedId }) => {
  const map = useMap();

  useEffect(() => {
    if (!map) return;
    const selected = points.find((p) => p.id === selectedId);
    if (selected) {
      map.panTo(selected.coordinates);
      return;
    }
    if (points.length === 1) {
      map.panTo(points[0].coordinates);
      map.setZoom(14);
    } else if (points.length > 1) {
      const avgLat =
        points.reduce((acc, p) => acc + p.coordinates.lat, 0) / points.length;
      const avgLng =
        points.reduce((acc, p) => acc + p.coordinates.lng, 0) / points.length;
      map.panTo({ lat: avgLat, lng: avgLng });
    }
  }, [map, selectedId, points]);

  return null;
};

export const SectorGoogleMap: React.FC<SectorGoogleMapProps> = ({
  title,
  subtitle,
  points,
  selectedId,
  onSelectPoint,
  defaultCenter = { lat: 47.912, lng: 106.912 },
  defaultZoom = 12,
}) => {
  const [mapTypeId, setMapTypeId] = useState<'roadmap' | 'hybrid'>('roadmap');
  const apiKey = import.meta.env.VITE_GOOGLE_MAPS_API_KEY || '';
  const selectedPoint = points.find((p) => p.id === selectedId) || null;

  return (
    <div className="bg-white border border-slate-200/90 rounded-2xl shadow-xs overflow-hidden flex flex-col h-full">
      <div className="px-5 py-3.5 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3 bg-slate-900 text-white">
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-lg bg-blue-600/20 border border-blue-400/30 flex items-center justify-center shrink-0">
            <Navigation className="w-4 h-4 text-blue-400" />
          </div>
          <div>
            <h2 className="text-sm font-semibold text-white">{title}</h2>
            <p className="text-xs text-slate-400">
              {subtitle} ·{' '}
              <span className="font-mono tabular-nums text-slate-300">
                {points.length} байршил
              </span>
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1 bg-slate-800 p-1 rounded-lg border border-slate-700">
          <button
            type="button"
            onClick={() => setMapTypeId('roadmap')}
            className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
              mapTypeId === 'roadmap'
                ? 'bg-blue-600 text-white'
                : 'text-slate-300 hover:text-white'
            }`}
          >
            Гудамжны зураг
          </button>
          <button
            type="button"
            onClick={() => setMapTypeId('hybrid')}
            className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 flex items-center gap-1 ${
              mapTypeId === 'hybrid'
                ? 'bg-blue-600 text-white'
                : 'text-slate-300 hover:text-white'
            }`}
          >
            <Layers className="w-3.5 h-3.5" />
            Сансрын зураг
          </button>
        </div>
      </div>

      <div className="relative w-full h-[430px] lg:h-[480px] bg-slate-100">
        <APIProvider
          apiKey={apiKey}
          libraries={['places', 'marker']}
          language="mn"
          region="MN"
        >
          <GoogleMap
            mapId="DEMO_MAP_ID"
            defaultZoom={defaultZoom}
            defaultCenter={defaultCenter}
            mapTypeId={mapTypeId}
            gestureHandling="greedy"
            clickableIcons={false}
            internalUsageAttributionIds={['gmp_mcp_codeassist_v1_aistudio']}
            className="w-full h-full"
          >
            <MapViewportController points={points} selectedId={selectedId} />

            {points.map((pt) => {
              const isSelected = pt.id === selectedId;
              const isSale = pt.transactionType === 'Худалдах';
              return (
                <AdvancedMarker
                  key={pt.id}
                  position={pt.coordinates}
                  onClick={() => onSelectPoint(pt.id)}
                  zIndex={isSelected ? 50 : 20}
                  title={`${pt.title} — ${pt.fullPriceLabel}`}
                >
                  <div
                    className={`cursor-pointer transition-transform duration-150 ${
                      isSelected ? 'scale-110' : 'hover:scale-105'
                    }`}
                  >
                    <div
                      className={`px-2.5 py-1.5 rounded-lg border shadow-md flex items-center gap-1.5 text-xs font-semibold whitespace-nowrap ${
                        isSelected
                          ? isSale
                            ? 'bg-blue-700 text-white border-blue-950 ring-2 ring-blue-400/60'
                            : 'bg-emerald-700 text-white border-emerald-950 ring-2 ring-emerald-400/60'
                          : isSale
                          ? 'bg-slate-900/95 text-white border-slate-700 hover:bg-slate-800'
                          : 'bg-emerald-900/95 text-white border-emerald-700 hover:bg-emerald-800'
                      }`}
                    >
                      <MapPin className="w-3 h-3 shrink-0 text-amber-400" />
                      <span className="max-w-[115px] truncate">{pt.subtitle}</span>
                      <span className="font-mono tabular-nums px-1.5 py-0.5 rounded bg-black/25 text-[11px]">
                        {pt.badgePrice}
                      </span>
                    </div>
                  </div>
                </AdvancedMarker>
              );
            })}

            {selectedPoint && (
              <InfoWindow
                position={selectedPoint.coordinates}
                pixelOffset={[0, -32]}
                maxWidth={330}
                onCloseClick={() => onSelectPoint('')}
              >
                <div className="p-1 text-slate-900 space-y-2 font-sans">
                  <div className="border-b border-slate-200 pb-1.5">
                    <div className="text-xs font-medium text-blue-700">
                      {selectedPoint.sectorLabel} · {selectedPoint.district} · {selectedPoint.khoroo}
                    </div>
                    <h3 className="text-sm font-bold text-slate-900 mt-0.5">
                      {selectedPoint.title}
                    </h3>
                  </div>

                  <div className="flex items-center justify-between bg-slate-50 p-2 rounded-lg border border-slate-200 text-xs">
                    <span className="text-slate-500">{selectedPoint.transactionType} үнэ:</span>
                    <span className="font-mono tabular-nums font-bold text-slate-900">
                      {selectedPoint.fullPriceLabel}
                    </span>
                  </div>

                  <p className="text-xs text-slate-700 leading-relaxed">
                    {selectedPoint.paymentSummary}
                  </p>

                  <div className="flex items-center justify-between gap-2 pt-1">
                    <a
                      href={`tel:+976${selectedPoint.contactPhone.replace(/[^0-9]/g, '')}`}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-slate-900 text-white text-xs font-medium hover:bg-slate-800"
                    >
                      <Phone className="w-3 h-3 text-emerald-400" />
                      <span className="font-mono tabular-nums">{selectedPoint.contactPhone}</span>
                    </a>
                    <a
                      href={selectedPoint.sourceUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-xs font-medium text-blue-700 hover:underline"
                    >
                      <span>Зар үзэх</span>
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  </div>
                </div>
              </InfoWindow>
            )}
          </GoogleMap>
        </APIProvider>
      </div>

      <div className="px-4 py-3 bg-slate-50 border-t border-slate-200 flex items-center gap-2 overflow-x-auto">
        <span className="text-xs font-semibold text-slate-500 whitespace-nowrap shrink-0">
          Байршил сонгох:
        </span>
        {points.map((pt) => {
          const active = pt.id === selectedId;
          return (
            <button
              key={pt.id}
              type="button"
              onClick={() => onSelectPoint(pt.id)}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 flex items-center gap-1.5 border ${
                active
                  ? pt.transactionType === 'Худалдах'
                    ? 'bg-blue-600 text-white border-blue-700 shadow-xs'
                    : 'bg-emerald-600 text-white border-emerald-700 shadow-xs'
                  : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-100'
              }`}
            >
              <span>{pt.subtitle}</span>
              <span
                className={`font-mono tabular-nums text-[11px] ${
                  active ? 'text-white/90' : 'text-slate-500'
                }`}
              >
                {pt.badgePrice}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
};
