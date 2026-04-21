"use client";

import { useEffect, useRef, useState } from "react";
import { MapContainer, TileLayer, Marker, Popup } from "react-leaflet";
import "leaflet/dist/leaflet.css";
import L from "leaflet";

// Suppress default icon URL warning
// eslint-disable-next-line @typescript-eslint/no-explicit-any
delete (L.Icon.Default.prototype as any)._getIconUrl;

/* ── Types ───────────────────────────────────────────────────────────────── */

type VehicleType = "ambulance" | "fire" | "police" | "general";

interface Unit {
  name: string;
  lat: number;
  lng: number;
}

interface Props {
  incidentLocation: { lat: number; lng: number };
  units: Unit[];
}

/* ── Vehicle type detection ──────────────────────────────────────────────── */

function getVehicleType(name: string): VehicleType {
  const n = name.toLowerCase();
  if (n.includes("ambulance") || n.includes("ems") || n.includes("medic") || n.includes("paramedic")) return "ambulance";
  if (n.includes("fire") || n.includes("engine") || n.includes("ladder") || n.includes("truck"))     return "fire";
  if (n.includes("police") || n.includes("officer") || n.includes("sheriff") || n.includes("patrol")) return "police";
  return "general";
}

/* ── SVG vehicle icons (top-down view) ───────────────────────────────────── */

function vehicleSVG(type: VehicleType): string {
  switch (type) {
    case "ambulance":
      return `<svg xmlns="http://www.w3.org/2000/svg" width="32" height="44" viewBox="0 0 32 44">
        <!-- Body -->
        <rect x="3" y="6" width="26" height="34" rx="5" fill="#1e3a8a" stroke="#93c5fd" stroke-width="1.5"/>
        <!-- Windshield front -->
        <rect x="7" y="8" width="18" height="8" rx="3" fill="#bfdbfe" opacity="0.8"/>
        <!-- Rear window -->
        <rect x="7" y="30" width="18" height="6" rx="2" fill="#93c5fd" opacity="0.5"/>
        <!-- Red cross -->
        <rect x="13" y="16" width="6" height="12" rx="1" fill="#ef4444"/>
        <rect x="10" y="19" width="12" height="6" rx="1" fill="#ef4444"/>
        <!-- Front lights -->
        <rect x="4" y="6" width="5" height="3" rx="1" fill="#fbbf24"/>
        <rect x="23" y="6" width="5" height="3" rx="1" fill="#fbbf24"/>
        <!-- Siren bar -->
        <rect x="10" y="4" width="12" height="3" rx="1.5" fill="#ef4444"/>
        <rect x="10" y="4" width="6" height="3" rx="1.5" fill="#3b82f6"/>
      </svg>`;

    case "fire":
      return `<svg xmlns="http://www.w3.org/2000/svg" width="36" height="48" viewBox="0 0 36 48">
        <!-- Body (wider — fire truck is big) -->
        <rect x="2" y="6" width="32" height="38" rx="4" fill="#991b1b" stroke="#fca5a5" stroke-width="1.5"/>
        <!-- Cab windshield -->
        <rect x="6" y="8" width="24" height="10" rx="3" fill="#fef9c3" opacity="0.8"/>
        <!-- Ladder on roof -->
        <rect x="5" y="22" width="26" height="4" rx="1" fill="#ca8a04" opacity="0.9"/>
        <line x1="8" y1="22" x2="8" y2="26" stroke="#fbbf24" stroke-width="1"/>
        <line x1="13" y1="22" x2="13" y2="26" stroke="#fbbf24" stroke-width="1"/>
        <line x1="18" y1="22" x2="18" y2="26" stroke="#fbbf24" stroke-width="1"/>
        <line x1="23" y1="22" x2="23" y2="26" stroke="#fbbf24" stroke-width="1"/>
        <line x1="28" y1="22" x2="28" y2="26" stroke="#fbbf24" stroke-width="1"/>
        <!-- Equipment compartments -->
        <rect x="4" y="28" width="12" height="10" rx="2" fill="#7f1d1d" stroke="#fca5a5" stroke-width="1"/>
        <rect x="20" y="28" width="12" height="10" rx="2" fill="#7f1d1d" stroke="#fca5a5" stroke-width="1"/>
        <!-- Front lights -->
        <rect x="3" y="6" width="6" height="4" rx="1" fill="#fbbf24"/>
        <rect x="27" y="6" width="6" height="4" rx="1" fill="#fbbf24"/>
        <!-- Siren -->
        <rect x="12" y="3" width="12" height="4" rx="2" fill="#ef4444"/>
        <rect x="12" y="3" width="6" height="4" rx="2" fill="#facc15"/>
      </svg>`;

    case "police":
      return `<svg xmlns="http://www.w3.org/2000/svg" width="30" height="42" viewBox="0 0 30 42">
        <!-- Body (black/white police scheme) -->
        <rect x="3" y="6" width="24" height="32" rx="5" fill="#1e293b" stroke="#a78bfa" stroke-width="1.5"/>
        <!-- White door panels -->
        <rect x="3" y="18" width="24" height="10" fill="white" opacity="0.15"/>
        <!-- Windshield front -->
        <rect x="7" y="8" width="16" height="7" rx="3" fill="#c4b5fd" opacity="0.8"/>
        <!-- Rear window -->
        <rect x="7" y="29" width="16" height="5" rx="2" fill="#a78bfa" opacity="0.5"/>
        <!-- Police star badge -->
        <text x="15" y="25" text-anchor="middle" font-size="10" fill="#e2e8f0">★</text>
        <!-- Front lights -->
        <rect x="4" y="6" width="5" height="3" rx="1" fill="#fbbf24"/>
        <rect x="21" y="6" width="5" height="3" rx="1" fill="#fbbf24"/>
        <!-- Light bar (blue/red) -->
        <rect x="8" y="3" width="14" height="4" rx="2" fill="#2563eb"/>
        <rect x="8" y="3" width="7" height="4" rx="2" fill="#ef4444"/>
      </svg>`;

    default: // general
      return `<svg xmlns="http://www.w3.org/2000/svg" width="30" height="42" viewBox="0 0 30 42">
        <!-- Body -->
        <rect x="3" y="6" width="24" height="32" rx="5" fill="#0f172a" stroke="#94a3b8" stroke-width="1.5"/>
        <!-- Windshield -->
        <rect x="7" y="8" width="16" height="7" rx="3" fill="#cbd5e1" opacity="0.7"/>
        <!-- Rear window -->
        <rect x="7" y="29" width="16" height="5" rx="2" fill="#94a3b8" opacity="0.5"/>
        <!-- Alert symbol -->
        <text x="15" y="24" text-anchor="middle" font-size="12" fill="#f97316">!</text>
        <!-- Front lights -->
        <rect x="4" y="6" width="5" height="3" rx="1" fill="#fbbf24"/>
        <rect x="21" y="6" width="5" height="3" rx="1" fill="#fbbf24"/>
        <!-- Siren -->
        <rect x="8" y="3" width="14" height="4" rx="2" fill="#f97316"/>
      </svg>`;
  }
}

/* ── Icon factory with rotation ──────────────────────────────────────────── */

function createVehicleIcon(type: VehicleType, rotationDeg: number): L.DivIcon {
  const pulseColor: Record<VehicleType, string> = {
    ambulance: "#60a5fa",
    fire:      "#f87171",
    police:    "#c084fc",
    general:   "#fb923c",
  };

  const html = `
    <div style="position:relative;width:44px;height:44px;display:flex;align-items:center;justify-content:center;">
      <!-- Pulse ring -->
      <div style="
        position:absolute;inset:0;border-radius:50%;
        border:2px solid ${pulseColor[type]};
        animation:sentinel-pulse 1.5s ease-out infinite;
        opacity:0.6;
      "></div>
      <!-- Rotating vehicle -->
      <div style="transform:rotate(${rotationDeg}deg);display:flex;align-items:center;justify-content:center;filter:drop-shadow(0 2px 6px rgba(0,0,0,0.6));">
        ${vehicleSVG(type)}
      </div>
    </div>
    <style>
      @keyframes sentinel-pulse {
        0%   { transform:scale(0.8); opacity:0.8; }
        100% { transform:scale(1.8); opacity:0; }
      }
    </style>
  `;

  return L.divIcon({
    html,
    className: "",
    iconSize:   [44, 44],
    iconAnchor: [22, 22],
    popupAnchor:[0, -28],
  });
}

/* ── Incident pin (pulsing red) ──────────────────────────────────────────── */

const INCIDENT_ICON = L.divIcon({
  html: `
    <div style="position:relative;width:40px;height:40px;display:flex;align-items:center;justify-content:center;">
      <div style="position:absolute;inset:0;border-radius:50%;background:rgba(239,68,68,0.3);animation:inc-pulse 1s ease-out infinite;"></div>
      <div style="position:absolute;inset:4px;border-radius:50%;background:rgba(239,68,68,0.5);animation:inc-pulse 1s ease-out 0.3s infinite;"></div>
      <div style="width:16px;height:16px;border-radius:50%;background:#ef4444;border:2px solid #fca5a5;box-shadow:0 0 10px rgba(239,68,68,0.8);z-index:1;"></div>
    </div>
    <style>
      @keyframes inc-pulse {
        0%   { transform:scale(0.8); opacity:1; }
        100% { transform:scale(2);   opacity:0; }
      }
    </style>
  `,
  className: "",
  iconSize:   [40, 40],
  iconAnchor: [20, 20],
  popupAnchor:[0, -24],
});

/* ── Angle calculation ───────────────────────────────────────────────────── */

function angleTo(from: { lat: number; lng: number }, to: { lat: number; lng: number }): number {
  const dLat = to.lat - from.lat;
  const dLng = to.lng - from.lng;
  // 0° = pointing up (north). atan2 with lat/lng flipped gives compass bearing.
  return (Math.atan2(dLng, dLat) * 180) / Math.PI;
}

/* ── Component ───────────────────────────────────────────────────────────── */

export default function ResponderMap({ incidentLocation, units }: Props) {
  const [movingUnits, setMovingUnits] = useState<Unit[]>(units);
  const prevUnitCountRef = useRef(0);
  const angleRef = useRef<Record<string, number>>({});

  // Reset when unit list changes
  useEffect(() => {
    if (units.length !== prevUnitCountRef.current) {
      setMovingUnits(units);
      prevUnitCountRef.current = units.length;
    }
  }, [units]);

  // Smooth animation at 100ms — move 0.15% of remaining distance per tick
  useEffect(() => {
    const interval = setInterval(() => {
      setMovingUnits((prev) =>
        prev.map((unit) => {
          const dLat = incidentLocation.lat - unit.lat;
          const dLng = incidentLocation.lng - unit.lng;
          const dist = Math.sqrt(dLat * dLat + dLng * dLng);
          if (dist < 0.0001) return unit;

          angleRef.current[unit.name] = angleTo(unit, incidentLocation);

          return {
            ...unit,
            lat: unit.lat + dLat * 0.0015,
            lng: unit.lng + dLng * 0.0015,
          };
        })
      );
    }, 100);

    return () => clearInterval(interval);
  }, [incidentLocation.lat, incidentLocation.lng]);

  return (
    <MapContainer
      center={[incidentLocation.lat, incidentLocation.lng]}
      zoom={14}
      style={{ height: "100%", width: "100%" }}
      zoomControl={false}
    >
      <TileLayer
        attribution="&copy; OpenStreetMap contributors"
        url="https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png"
      />

      {/* Incident pin */}
      <Marker position={[incidentLocation.lat, incidentLocation.lng]} icon={INCIDENT_ICON}>
        <Popup>
          <div style={{ fontFamily: "monospace", fontSize: "12px", color: "#1e293b" }}>
            <strong style={{ color: "#ef4444" }}>📍 Incident Location</strong><br />
            {incidentLocation.lat.toFixed(4)}, {incidentLocation.lng.toFixed(4)}
          </div>
        </Popup>
      </Marker>

      {/* Responder markers */}
      {movingUnits.map((unit, i) => {
        const type = getVehicleType(unit.name);
        const rotation = angleRef.current[unit.name] ?? 0;
        const icon = createVehicleIcon(type, rotation);

        const typeLabel: Record<VehicleType, string> = {
          ambulance: "🚑 Ambulance",
          fire:      "🚒 Fire Unit",
          police:    "🚓 Police Unit",
          general:   "🚨 Emergency Unit",
        };

        const distLat = incidentLocation.lat - unit.lat;
        const distLng = incidentLocation.lng - unit.lng;
        const distM = Math.round(Math.sqrt(distLat * distLat + distLng * distLng) * 111000);
        const arrived = distM < 12;

        return (
          <Marker key={`${unit.name}-${i}`} position={[unit.lat, unit.lng]} icon={icon}>
            <Popup>
              <div style={{ fontFamily: "monospace", fontSize: "12px", color: "#1e293b", minWidth: "140px" }}>
                <strong>{typeLabel[type]}</strong><br />
                <span style={{ color: "#6b7280" }}>{unit.name}</span><br />
                <span style={{ color: arrived ? "#16a34a" : "#2563eb", fontWeight: "bold" }}>
                  {arrived ? "✅ On Scene" : `~${distM}m away`}
                </span>
              </div>
            </Popup>
          </Marker>
        );
      })}
    </MapContainer>
  );
}
