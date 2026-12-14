import React, { useEffect, useState } from 'react';
import {
  APIProvider,
  Map as GoogleMap,
  AdvancedMarker,
  InfoWindow,
  useMap,
  useMapsLibrary,
} from '@vis.gl/react-google-maps';
import { ExternalLink, Phone, Building2, Navigation, Layers } from 'lucide-react';
import { OfficeTower } from '../data/officeMarketData';

export interface ResolvedPlaceData {
  towerId: string;
  placeId: string;
  displayName: string;
  formattedAddress: string;
  location: { lat: number; lng: number };
  rating?: number | null;
  userRatingCount?: number | null;
  googleMapsURI?: string | null;
}

interface OfficeGoogleMapProps {
  towers: OfficeTower[];
  marketMode: 'sale' | 'lease';
  selectedTowerId: string | null;
  onSelectTower: (towerId: string) => void;
  resolvedPlaces: Record<string, ResolvedPlaceData>;
  onPlacesResolved: (places: Record<string, ResolvedPlaceData>) => void;
}

const PlacesResolverController: React.FC<{
  towers: OfficeTower[];
  selectedTowerId: string | null;
  resolvedPlaces: Record<string, ResolvedPlaceData>;
  onPlacesResolved: (places: Record<string, ResolvedPlaceData>) => void;
}> = ({ towers, selectedTowerId, resolvedPlaces, onPlacesResolved }) => {
  const map = useMap();
  const placesLib = useMapsLibrary('places');

  useEffect(() => {
    if (!placesLib || !map) return;

    let cancelled = false;

    const resolveTowerLocations = async () => {
      const updated: Record<string, ResolvedPlaceData> = { ...resolvedPlaces };
      let hasNew = false;

      for (const tower of towers) {
        if (updated[tower.id]) continue;

        try {
          const { places } = await placesLib.Place.searchByText({
            textQuery: tower.googleMapsSearchQuery,
            fields: [
              'id',
              'displayName',
              'formattedAddress',
              'location',
              'rating',
              'userRatingCount',
              'googleMapsURI',
            ],
            maxResultCount: 1,
          });

          const firstPlace = places?.[0];
          if (firstPlace && firstPlace.location && !cancelled) {
            const lat =
              typeof firstPlace.location.lat === 'function'
                ? firstPlace.location.lat()
                : (firstPlace.location as unknown as { lat: number; lng: number }).lat;
            const lng =
              typeof firstPlace.location.lng === 'function'
                ? firstPlace.location.lng()
                : (firstPlace.location as unknown as { lat: number; lng: number }).lng;

            updated[tower.id] = {
              towerId: tower.id,
              placeId: firstPlace.id || tower.id,
              displayName: firstPlace.displayName || tower.name,
              formattedAddress: firstPlace.formattedAddress || `${tower.district}, ${tower.khoroo}`,
              location: { lat, lng },
              rating: firstPlace.rating,
              userRatingCount: firstPlace.userRatingCount,
              googleMapsURI: firstPlace.googleMapsURI,
            };
            hasNew = true;
          }
        } catch (err: unknown) {
          const errMsg = String(err);
          if (
            errMsg.includes('OVER_QUERY_LIMIT') ||
            errMsg.includes('RESOURCE_EXHAUSTED') ||
            errMsg.includes('429') ||
            errMsg.includes('QuotaExceededError')
          ) {
            window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
          }
        }
      }

      if (hasNew && !cancelled) {
        onPlacesResolved(updated);
      }
    };

    void resolveTowerLocations();

    return () => {
      cancelled = true;
    };
  }, [placesLib, map, towers]);

  useEffect(() => {
    if (!map || !selectedTowerId) return;
    const placeData = resolvedPlaces[selectedTowerId];
    if (placeData?.location) {
      map.panTo(placeData.location);
      const currentZoom = map.getZoom() || 15;
      if (currentZoom < 15) {
        map.setZoom(16);
      }
    }
  }, [map, selectedTowerId, resolvedPlaces]);

  return null;
};

export const OfficeGoogleMap: React.FC<OfficeGoogleMapProps> = ({
  towers,
  marketMode,
  selectedTowerId,
  onSelectTower,
  resolvedPlaces,
  onPlacesResolved,
}) => {
  const [mapTypeId, setMapTypeId] = useState<'roadmap' | 'hybrid'>('roadmap');
  const apiKey = import.meta.env.VITE_GOOGLE_MAPS_API_KEY || '';

  const selectedTower = towers.find((t) => t.id === selectedTowerId) || null;
  const selectedPlace = selectedTowerId ? resolvedPlaces[selectedTowerId] : null;

  const resolvedCount = towers.filter((t) => Boolean(resolvedPlaces[t.id])).length;

  return (
    <div className="bg-white border border-slate-200/90 rounded-2xl shadow-xs overflow-hidden flex flex-col h-full">
      {/* Map Header Controls */}
      <div className="px-5 py-3.5 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3 bg-slate-900 text-white">
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-lg bg-blue-600/20 border border-blue-400/30 flex items-center justify-center shrink-0">
            <Navigation className="w-4 h-4 text-blue-400" />
          </div>
          <div>
            <h2 className="text-sm font-semibold text-white">
              Google Maps · {marketMode === 'sale' ? 'Худалдах Үнийн Байршил' : 'Түрээслэх Үнийн Байршил'}
            </h2>
            <p className="text-xs text-slate-400">
              СБД 1-р хороо болон Төв бүсийн идэвхтэй оффисууд ·{' '}
              <span className="font-mono tabular-nums text-slate-300">
                {resolvedCount}/{towers.length}
              </span>{' '}
              байршил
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

      {/* Main Map Viewport (CF2: explicit height container) */}
      <div className="relative w-full h-[460px] lg:h-[510px] bg-slate-100">
        <APIProvider
          apiKey={apiKey}
          libraries={['places', 'marker']}
          language="mn"
          region="MN"
        >
          <GoogleMap
            mapId="DEMO_MAP_ID"
            defaultZoom={15}
            defaultCenter={{ lat: 47.9158, lng: 106.9212 }}
            mapTypeId={mapTypeId}
            gestureHandling="greedy"
            clickableIcons={false}
            internalUsageAttributionIds={['gmp_mcp_codeassist_v1_aistudio']}
            className="w-full h-full"
          >
            <PlacesResolverController
              towers={towers}
              selectedTowerId={selectedTowerId}
              resolvedPlaces={resolvedPlaces}
              onPlacesResolved={onPlacesResolved}
            />

            {towers.map((tower) => {
              const placeInfo = resolvedPlaces[tower.id];
              if (!placeInfo?.location) return null;

              const isSelected = tower.id === selectedTowerId;
              const isMinister = tower.id === 'minister-tower';

              const badgeMetric =
                marketMode === 'sale'
                  ? `${tower.comparisonPriceMlnMnt.toFixed(1)} сая`
                  : `${Math.round(tower.leaseAvgPriceMnt / 1000)}к ₮`;

              return (
                <AdvancedMarker
                  key={tower.id}
                  position={placeInfo.location}
                  onClick={() => onSelectTower(tower.id)}
                  zIndex={isSelected ? 50 : isMinister ? 40 : 20}
                  title={`${tower.name} — ${badgeMetric}/м²`}
                >
                  <div
                    className={`group cursor-pointer transition-transform duration-150 ${
                      isSelected ? 'scale-110' : 'hover:scale-105'
                    }`}
                  >
                    <div
                      className={`px-2.5 py-1.5 rounded-lg border shadow-md flex items-center gap-1.5 text-xs font-semibold whitespace-nowrap ${
                        isSelected
                          ? marketMode === 'sale'
                            ? 'bg-blue-700 text-white border-blue-950 ring-2 ring-blue-400/60'
                            : 'bg-emerald-700 text-white border-emerald-950 ring-2 ring-emerald-400/60'
                          : isMinister
                          ? 'bg-amber-600 text-white border-amber-800'
                          : 'bg-slate-900/95 text-white border-slate-700 hover:bg-slate-800'
                      }`}
                    >
                      <Building2 className="w-3.5 h-3.5 shrink-0" />
                      <span>{tower.name}</span>
                      <span className="font-mono tabular-nums px-1.5 py-0.5 rounded bg-black/25 text-[11px]">
                        {badgeMetric}
                      </span>
                    </div>
                  </div>
                </AdvancedMarker>
              );
            })}

            {selectedTower && selectedPlace?.location && (
              <InfoWindow
                position={selectedPlace.location}
                pixelOffset={[0, -34]}
                maxWidth={340}
                onCloseClick={() => onSelectTower('')}
              >
                <div className="p-1 text-slate-900 space-y-2.5 font-sans">
                  <div className="border-b border-slate-200 pb-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-medium text-blue-700">
                        {selectedTower.district} · {selectedTower.khoroo}
                      </span>
                      <span className="text-xs font-mono tabular-nums text-slate-600">
                        Дүүргэлт: {selectedTower.inventory.occupancyRateMinPct}%–
                        {selectedTower.inventory.occupancyRateMaxPct}%
                      </span>
                    </div>
                    <h3 className="text-sm font-bold text-slate-900 mt-0.5">
                      {selectedTower.name} ({selectedTower.nameMn})
                    </h3>
                    <p className="text-xs text-slate-600 mt-0.5">
                      {selectedPlace.formattedAddress}
                    </p>
                  </div>

                  {marketMode === 'sale' ? (
                    <div className="grid grid-cols-2 gap-2 bg-blue-50/60 p-2.5 rounded-lg border border-blue-200/70 text-xs">
                      <div>
                        <span className="text-slate-500 block">Харьцуулалтын үнэ</span>
                        <span className="font-mono tabular-nums font-bold text-slate-900 text-sm">
                          {selectedTower.comparisonPriceMlnMnt.toFixed(1)} сая ₮/м²
                        </span>
                      </div>
                      <div>
                        <span className="text-slate-500 block">Худалдах интервал</span>
                        <span className="font-mono tabular-nums font-semibold text-blue-700">
                          {selectedTower.salePriceMinMlnMnt.toFixed(1)}–
                          {selectedTower.salePriceMaxMlnMnt.toFixed(1)} сая ₮
                        </span>
                      </div>
                      <div>
                        <span className="text-slate-500 block">Үндсэн үнэ</span>
                        <span className="font-mono tabular-nums font-medium text-slate-800">
                          {selectedTower.baseAskingPriceMlnMnt.toFixed(1)} сая ₮-өөс
                        </span>
                      </div>
                      <div>
                        <span className="text-slate-500 block">Худалдах үлдэгдэл</span>
                        <span className="font-mono tabular-nums font-semibold text-emerald-700">
                          {selectedTower.inventory.remainingSaleAreaSqm.toLocaleString()} м²
                        </span>
                      </div>
                    </div>
                  ) : (
                    <div className="grid grid-cols-2 gap-2 bg-emerald-50/60 p-2.5 rounded-lg border border-emerald-200/70 text-xs">
                      <div>
                        <span className="text-slate-500 block">Дундаж түрээс</span>
                        <span className="font-mono tabular-nums font-bold text-slate-900 text-sm">
                          {selectedTower.leaseAvgPriceMnt.toLocaleString()} ₮/м²
                        </span>
                      </div>
                      <div>
                        <span className="text-slate-500 block">Түрээсийн интервал</span>
                        <span className="font-mono tabular-nums font-semibold text-emerald-700">
                          {selectedTower.leasePriceMinMnt.toLocaleString()}–
                          {selectedTower.leasePriceMaxMnt.toLocaleString()} ₮
                        </span>
                      </div>
                      <div>
                        <span className="text-slate-500 block">Нөхцөл</span>
                        <span className="font-medium text-slate-800">
                          {selectedTower.paymentTerms.leaseTerms.slice(0, 18)}
                        </span>
                      </div>
                      <div>
                        <span className="text-slate-500 block">Түрээслэх сул талбай</span>
                        <span className="font-mono tabular-nums font-semibold text-emerald-700">
                          {selectedTower.inventory.remainingLeaseAreaSqm.toLocaleString()} м²
                        </span>
                      </div>
                    </div>
                  )}

                  <p className="text-xs text-slate-700 leading-relaxed bg-amber-50/70 border border-amber-200/80 rounded p-2">
                    {selectedTower.detailedDescription}
                  </p>

                  <div className="flex items-center justify-between gap-2 pt-1">
                    {selectedTower.contacts[0] && (
                      <a
                        href={`tel:${selectedTower.contacts[0].formattedDial}`}
                        className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md bg-slate-900 text-white text-xs font-medium hover:bg-slate-800 transition-colors"
                      >
                        <Phone className="w-3.5 h-3.5 text-emerald-400" />
                        <span className="font-mono tabular-nums">
                          {selectedTower.contacts[0].phone}
                        </span>
                      </a>
                    )}
                    {selectedPlace.googleMapsURI && (
                      <a
                        href={selectedPlace.googleMapsURI}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-xs font-medium text-blue-700 hover:text-blue-900 underline"
                      >
                        <span>Google Maps-д нээх</span>
                        <ExternalLink className="w-3 h-3" />
                      </a>
                    )}
                  </div>
                </div>
              </InfoWindow>
            )}
          </GoogleMap>
        </APIProvider>
      </div>

      {/* Quick Tower Strip under Map */}
      <div className="px-4 py-3 bg-slate-50 border-t border-slate-200 flex items-center gap-2 overflow-x-auto">
        <span className="text-xs font-semibold text-slate-500 whitespace-nowrap shrink-0">
          Төсөл сонгох:
        </span>
        {towers.map((tower) => {
          const active = tower.id === selectedTowerId;
          return (
            <button
              key={tower.id}
              type="button"
              onClick={() => onSelectTower(tower.id)}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 flex items-center gap-1.5 border ${
                active
                  ? marketMode === 'sale'
                    ? 'bg-blue-600 text-white border-blue-700 shadow-xs'
                    : 'bg-emerald-600 text-white border-emerald-700 shadow-xs'
                  : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-100'
              }`}
            >
              <span>{tower.name}</span>
              <span
                className={`font-mono tabular-nums text-[11px] ${
                  active ? 'text-white/90' : 'text-slate-500'
                }`}
              >
                {marketMode === 'sale'
                  ? `${tower.comparisonPriceMlnMnt.toFixed(1)}сая`
                  : `${Math.round(tower.leaseAvgPriceMnt / 1000)}к`}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
};
