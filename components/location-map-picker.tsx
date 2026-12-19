'use client';

import React, { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';

interface SearchResult {
  place_id: number;
  display_name: string;
  lat: string;
  lon: string;
}

interface LocationMapPickerProps {
  latitude: number;
  longitude: number;
  onChange: (lat: number, lng: number) => void;
}

const pinIcon = L.divIcon({
  className: 'sigap-map-pin',
  html: `
    <div style="position:relative;width:28px;height:36px;display:flex;align-items:center;justify-content:center;">
      <svg width="28" height="36" viewBox="0 0 28 36" fill="none" xmlns="http://www.w3.org/2000/svg">
        <path d="M14 0C6.268 0 0 6.268 0 14C0 24.5 14 36 14 36C14 36 28 24.5 28 14C28 6.268 21.732 0 14 0Z" fill="#1E52A8"/>
        <circle cx="14" cy="13.5" r="5.5" fill="white"/>
      </svg>
    </div>
  `,
  iconSize: [28, 36],
  iconAnchor: [14, 36],
});

export default function LocationMapPicker({
  latitude,
  longitude,
  onChange,
}: LocationMapPickerProps) {
  const mapContainerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  const markerRef = useRef<L.Marker | null>(null);
  const onChangeRef = useRef(onChange);

  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<SearchResult[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  const [searchError, setSearchError] = useState('');

  useEffect(() => {
    onChangeRef.current = onChange;
  }, [onChange]);

  useEffect(() => {
    if (!mapContainerRef.current || mapRef.current) return;

    const map = L.map(mapContainerRef.current, {
      center: [latitude, longitude],
      zoom: 12,
      scrollWheelZoom: true,
    });

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors',
      maxZoom: 19,
    }).addTo(map);

    const marker = L.marker([latitude, longitude], {
      icon: pinIcon,
      draggable: true,
    }).addTo(map);

    marker.on('dragend', () => {
      const pos = marker.getLatLng();
      onChangeRef.current(Number(pos.lat.toFixed(6)), Number(pos.lng.toFixed(6)));
    });

    map.on('click', (event: L.LeafletMouseEvent) => {
      const { lat, lng } = event.latlng;
      marker.setLatLng([lat, lng]);
      onChangeRef.current(Number(lat.toFixed(6)), Number(lng.toFixed(6)));
    });

    mapRef.current = map;
    markerRef.current = marker;

    return () => {
      map.remove();
      mapRef.current = null;
      markerRef.current = null;
    };
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    const marker = markerRef.current;
    if (!map || !marker) return;

    const current = marker.getLatLng();
    if (
      Math.abs(current.lat - latitude) > 0.000001 ||
      Math.abs(current.lng - longitude) > 0.000001
    ) {
      marker.setLatLng([latitude, longitude]);
      map.setView([latitude, longitude], Math.max(map.getZoom(), 13), { animate: true });
    }
  }, [latitude, longitude]);

  const handleSearchAddress = async () => {
    const query = searchQuery.trim();
    if (!query) return;

    setIsSearching(true);
    setSearchError('');
    setSearchResults([]);

    try {
      const url = `https://nominatim.openstreetmap.org/search?format=json&limit=5&countrycodes=id&q=${encodeURIComponent(query)}`;
      const response = await fetch(url, {
        headers: {
          Accept: 'application/json',
        },
      });

      if (!response.ok) {
        throw new Error('Layanan pencarian alamat sedang tidak tersedia.');
      }

      const data: SearchResult[] = await response.json();
      if (data.length === 0) {
        setSearchError('Alamat tidak ditemukan. Coba kata kunci wilayah/kecamatan lain.');
      } else {
        setSearchResults(data);
      }
    } catch (err) {
      setSearchError(
        err instanceof Error ? err.message : 'Gagal mencari alamat. Periksa koneksi internet.'
      );
    } finally {
      setIsSearching(false);
    }
  };

  const handleSelectResult = (item: SearchResult) => {
    const lat = Number(Number(item.lat).toFixed(6));
    const lng = Number(Number(item.lon).toFixed(6));
    onChange(lat, lng);
    setSearchQuery(item.display_name);
    setSearchResults([]);
    setSearchError('');

    if (mapRef.current && markerRef.current) {
      markerRef.current.setLatLng([lat, lng]);
      mapRef.current.setView([lat, lng], 15, { animate: true });
    }
  };

  return (
    <div className="space-y-2.5">
      <label className="block text-xs font-medium text-gray-700">
        Titik Lokasi Penyaluran (Peta) *
      </label>

      {/* Pencarian Alamat */}
      <div className="relative">
        <div className="flex gap-2">
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => {
              setSearchQuery(e.target.value);
              if (searchError) setSearchError('');
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                handleSearchAddress();
              }
            }}
            placeholder="Cari alamat, kecamatan, atau kota (misal: Cileunyi Bandung)"
            className="flex-1 px-3 py-2 border border-gray-400 rounded-lg text-xs text-black focus:border-[#1E52A8] focus:outline-none focus:ring-2 focus:ring-[#1E52A8]/20"
          />
          <button
            type="button"
            onClick={handleSearchAddress}
            disabled={isSearching || !searchQuery.trim()}
            className="px-3.5 py-2 bg-[#1E52A8] hover:bg-[#174188] text-white rounded-lg text-xs font-medium disabled:opacity-60 transition-colors shrink-0"
          >
            {isSearching ? 'Mencari...' : 'Cari'}
          </button>
        </div>

        {searchResults.length > 0 && (
          <ul className="absolute left-0 right-0 top-full mt-1 z-[1000] max-h-44 overflow-y-auto rounded-lg border border-gray-200 bg-white shadow-lg divide-y divide-gray-100">
            {searchResults.map((item) => (
              <li key={item.place_id}>
                <button
                  type="button"
                  onClick={() => handleSelectResult(item)}
                  className="w-full px-3 py-2 text-left text-xs text-gray-700 hover:bg-blue-50 hover:text-[#1E52A8] transition-colors"
                >
                  {item.display_name}
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>

      {searchError && <p className="text-[11px] text-red-600">{searchError}</p>}

      {/* Peta Interaktif Leaflet + OpenStreetMap */}
      <div
        ref={mapContainerRef}
        className="h-64 w-full rounded-lg border border-gray-200 overflow-hidden z-0"
      />

      {/* Info Koordinat Terpilih */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-gray-50 border border-gray-200 px-3 py-2 text-[11px] text-gray-600">
        <span>Klik titik pada peta atau geser pin untuk menentukan lokasi.</span>
        <span className="font-mono font-semibold text-gray-800">
          Lat: {latitude.toFixed(6)}, Lng: {longitude.toFixed(6)}
        </span>
      </div>
    </div>
  );
}
