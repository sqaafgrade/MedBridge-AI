'use client';
import { useEffect, useRef } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import type { Network } from '@/lib/domain';
import type { Forecast } from '@/lib/compute/stockout';
import type { Candidate } from '@/lib/compute/redistribution';
export default function FacilityMap({
  network,
  risks,
  candidates,
}: {
  network: Network;
  risks: Forecast[];
  candidates: Candidate[];
}) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!ref.current) return;
    const map = L.map(ref.current, { scrollWheelZoom: false }).setView([19.08, 72.91], 10);
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution:
        '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
      maxZoom: 16,
    }).addTo(map);
    for (const f of network.facilities) {
      const critical = risks.some((r) => r.facilityId === f.id && r.risk === 'critical');
      const marker = L.marker([f.lat, f.lng], {
        title: `Facility ${f.code}: ${f.name}`,
        alt: `Facility ${f.code}: ${critical ? 'critical supply risk' : 'network facility'}`,
        icon: L.divIcon({
          className: `map-facility-marker ${critical ? 'map-facility-critical' : ''}`,
          html: '<span class="map-facility-mark" aria-hidden="true">+</span>',
          iconSize: [44, 44],
          iconAnchor: [22, 22],
          popupAnchor: [0, -20],
        }),
      }).addTo(map);
      const label = document.createElement('div');
      label.textContent = `Facility ${f.code}: ${f.name} — fictional location`;
      marker.bindPopup(label);
    }
    for (const c of candidates) {
      const a = network.facilities.find((f) => f.id === c.donor),
        b = network.facilities.find((f) => f.id === c.receiver);
      if (a && b)
        L.polyline(
          [
            [a.lat, a.lng],
            [b.lat, b.lng],
          ],
          { color: 'var(--ink)', weight: 2, dashArray: '6 8' },
        ).addTo(map);
    }
    return () => {
      map.remove();
    };
  }, [network, risks, candidates]);
  return (
    <>
      <div ref={ref} className="leaflet-map" aria-label="Map of fictional healthcare facilities" />
      <p className="caption">
        Fictional facility coordinates · straight-line simulated routes, not road directions. Use
        the route table for authoritative configured estimates.
      </p>
    </>
  );
}
