import React, { useEffect, useMemo, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  AirplaneTilt,
  Buildings,
  Check,
  Clock,
  Compass,
  Copy,
  ForkKnife,
  MapPinArea,
  Plus,
  PencilSimpleLine,
  SuitcaseRolling,
  Ticket,
  Train,
  Trash,
  X,
} from '@phosphor-icons/react';
import { ItineraryStop, PackingItem, Trip } from '../types';
import { fadeUpItem, staggerContainer } from '../lib/motion';
import { DurationInput } from './DurationInput';
import { formatDuration, normalizeDuration } from '../lib/duration';
import { getLocalDateIso } from '../lib/dates';

interface TravelViewProps {
  trips: Trip[];
  onAddTrip: (trip: Omit<Trip, 'id' | 'packing' | 'itinerary'>) => void;
  onUpdateTrip: (
    id: string,
    patch: Partial<Omit<Trip, 'id' | 'packing' | 'itinerary'>>
  ) => void;
  onDeleteTrip: (id: string) => void;
  onUpdateTripStatus: (id: string, status: Trip['status']) => void;
  onUpdateTripNotes: (id: string, notes: string) => void;
  onTogglePackItem: (tripId: string, packId: string) => void;
  onAddPackItem: (
    tripId: string,
    label: string,
    category: PackingItem['category']
  ) => void;
  onDeletePackItem: (tripId: string, packId: string) => void;
  onToggleStop: (tripId: string, stopId: string) => void;
  onAddStop: (tripId: string, stop: Omit<ItineraryStop, 'id' | 'done'>) => void;
  onUpdateStop: (tripId: string, stopId: string, patch: Partial<ItineraryStop>) => void;
  onDeleteStop: (tripId: string, stopId: string) => void;
}

export function getDaysUntil(dateStr: string): number {
  const target = new Date(dateStr + 'T00:00:00');
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  return Math.ceil((target.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
}

function StopIcon({ type }: { type: ItineraryStop['type'] }) {
  switch (type) {
    case 'flight':
      return <AirplaneTilt size={14} weight="duotone" />;
    case 'stay':
      return <Buildings size={14} weight="duotone" />;
    case 'dining':
      return <ForkKnife size={14} weight="duotone" />;
    case 'transit':
      return <Train size={14} weight="duotone" />;
    default:
      return <Compass size={14} weight="duotone" />;
  }
}

export const TravelView: React.FC<TravelViewProps> = ({
  trips,
  onAddTrip,
  onUpdateTrip,
  onDeleteTrip,
  onUpdateTripStatus,
  onUpdateTripNotes,
  onTogglePackItem,
  onAddPackItem,
  onDeletePackItem,
  onToggleStop,
  onAddStop,
  onUpdateStop,
  onDeleteStop,
}) => {
  const [selectedId, setSelectedId] = useState<string>(trips[0]?.id || '');
  const [subTab, setSubTab] = useState<'itinerary' | 'packing'>('itinerary');
  const [copiedCode, setCopiedCode] = useState(false);

  // Guided Modals
  const [showTripModal, setShowTripModal] = useState(false);
  const [showStopModal, setShowStopModal] = useState(false);
  const [showPackModal, setShowPackModal] = useState(false);

  const anyModalOpen = showTripModal || showStopModal || showPackModal;

  useEffect(() => {
    if (!anyModalOpen) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prev;
    };
  }, [anyModalOpen]);

  // Add packing item modal state
  const [packLabel, setPackLabel] = useState('');
  const [packCat, setPackCat] = useState<PackingItem['category']>('essentials');

  // Add itinerary stop modal state
  const [stopTitle, setStopTitle] = useState('');
  const [stopLocation, setStopLocation] = useState('');
  const [stopTime, setStopTime] = useState('10:00');
  const [stopDurationMinutes, setStopDurationMinutes] = useState(60);
  const [stopDay, setStopDay] = useState(1);
  const [stopType, setStopType] = useState<ItineraryStop['type']>('activity');
  const [editingStopId, setEditingStopId] = useState<string | null>(null);

  // New Trip modal form state
  const [origin, setOrigin] = useState('');
  const [destination, setDestination] = useState('');
  const [country, setCountry] = useState('');
  const [originCode, setOriginCode] = useState('');
  const [destCode, setDestCode] = useState('');
  const [startDate, setStartDate] = useState(getLocalDateIso);
  const [endDate, setEndDate] = useState(getLocalDateIso);
  const [transportLabel, setTransportLabel] = useState('');
  const [stayLabel, setStayLabel] = useState('');
  const [confirmationCode, setConfirmationCode] = useState('');
  const [editingTripId, setEditingTripId] = useState<string | null>(null);

  const selectedTrip = useMemo(
    () => trips.find((t) => t.id === selectedId) || trips[0] || null,
    [trips, selectedId]
  );

  const handleCopyCode = (code: string) => {
    navigator.clipboard?.writeText(code).catch(() => {});
    setCopiedCode(true);
    setTimeout(() => setCopiedCode(false), 1800);
  };

  const resetTripForm = () => {
    setEditingTripId(null);
    setOrigin('');
    setDestination('');
    setCountry('');
    setOriginCode('');
    setDestCode('');
    setStartDate(getLocalDateIso());
    setEndDate(getLocalDateIso());
    setTransportLabel('');
    setStayLabel('');
    setConfirmationCode('');
  };

  const closeTripModal = () => {
    setShowTripModal(false);
    resetTripForm();
  };

  const openCreateTrip = () => {
    resetTripForm();
    setShowTripModal(true);
  };

  const openEditTrip = (trip: Trip) => {
    setSelectedId(trip.id);
    setEditingTripId(trip.id);
    setOrigin(trip.origin || '');
    setDestination(trip.destination);
    setCountry(trip.country === 'International' ? '' : trip.country);
    setOriginCode(trip.originCode === 'HOM' ? '' : trip.originCode);
    setDestCode(trip.destCode);
    setStartDate(trip.startDate);
    setEndDate(trip.endDate);
    setTransportLabel(
      trip.transportLabel === 'Flight / Transfer TBD' ? '' : trip.transportLabel
    );
    setStayLabel(trip.stayLabel === 'Hotel / Stay TBD' ? '' : trip.stayLabel);
    setConfirmationCode(trip.confirmationCode);
    setShowTripModal(true);
  };

  const handleSaveTrip = (e: React.FormEvent) => {
    e.preventDefault();
    if (!origin.trim() || !destination.trim()) return;
    const details = {
      origin: origin.trim(),
      destination: destination.trim(),
      country: country.trim() || 'International',
      originCode: (originCode.trim() || 'HOM').toUpperCase().slice(0, 3),
      destCode: (destCode.trim() || destination.trim().slice(0, 3)).toUpperCase().slice(0, 3),
      startDate,
      endDate,
      transportLabel: transportLabel.trim() || 'Flight / Transfer TBD',
      stayLabel: stayLabel.trim() || 'Hotel / Stay TBD',
    };
    if (editingTripId) {
      onUpdateTrip(editingTripId, {
        ...details,
        confirmationCode:
          confirmationCode.trim() || `ALG-${Math.floor(100 + Math.random() * 900)}X`,
      });
    } else {
      onAddTrip({
        ...details,
        status: 'upcoming',
        confirmationCode: `ALG-${Math.floor(100 + Math.random() * 900)}X`,
        notes: '',
      });
    }
    closeTripModal();
  };

  const handleAddPack = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedTrip || !packLabel.trim()) return;
    onAddPackItem(selectedTrip.id, packLabel.trim(), packCat);
    setPackLabel('');
    setShowPackModal(false);
  };

  const clearStopForm = () => {
    setEditingStopId(null);
    setStopTitle('');
    setStopLocation('');
    setStopTime('10:00');
    setStopDurationMinutes(60);
    setStopDay(1);
    setStopType('activity');
  };

  const openAddStop = () => {
    clearStopForm();
    setShowStopModal(true);
  };

  const openEditStop = (stop: ItineraryStop) => {
    setEditingStopId(stop.id);
    setStopTitle(stop.title);
    setStopLocation(stop.location);
    setStopTime(stop.time);
    setStopDurationMinutes(stop.durationMin ?? 60);
    setStopDay(stop.dayNumber);
    setStopType(stop.type);
    setShowStopModal(true);
  };

  const closeStopModal = () => {
    setShowStopModal(false);
    clearStopForm();
  };

  const handleAddStop = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedTrip || !stopTitle.trim()) return;
    const stop = {
      dayNumber: stopDay,
      time: stopTime,
      durationMin: normalizeDuration(stopDurationMinutes, 60),
      title: stopTitle.trim(),
      location: stopLocation.trim() || selectedTrip.destination,
      type: stopType,
    };
    if (editingStopId) {
      onUpdateStop(selectedTrip.id, editingStopId, stop);
    } else {
      onAddStop(selectedTrip.id, stop);
    }
    clearStopForm();
    setShowStopModal(false);
  };

  return (
    <motion.div
      variants={staggerContainer}
      initial="hidden"
      animate="show"
      style={{ maxWidth: 1080, margin: '0 auto' }}
    >
      {/* Clean Metallic Hero Stage (matching Today page design) */}
      <motion.section
        variants={fadeUpItem}
        className="hero-tech-stage"
        style={{ paddingBottom: 24 }}
      >
        <div className="hero-tech-grid" aria-hidden="true" />
        <span className="hero-hud-corner tl" aria-hidden="true" />
        <span className="hero-hud-corner tr" aria-hidden="true" />

        {/* Animated Flight Path Sky Track */}
        <div className="travel-hero-flight-track" aria-hidden="true">
          <svg
            className="travel-flight-svg"
            viewBox="0 0 600 64"
            preserveAspectRatio="none"
            fill="none"
          >
            <defs>
              <linearGradient id="travelArcGrad" x1="0%" y1="0%" x2="100%" y2="0%">
                <stop offset="0%" stopColor="var(--accent-text)" stopOpacity="0.15" />
                <stop offset="50%" stopColor="var(--accent-text)" stopOpacity="0.75" />
                <stop offset="100%" stopColor="var(--accent-text)" stopOpacity="0.15" />
              </linearGradient>
            </defs>
            {/* Glowing base arc */}
            <path
              d="M 24 52 Q 300 4 576 52"
              stroke="url(#travelArcGrad)"
              strokeWidth="1.5"
              opacity="0.35"
            />
            {/* Animated flowing dashed flight route */}
            <path
              className="travel-flight-dash"
              d="M 24 52 Q 300 4 576 52"
              stroke="var(--accent-text)"
              strokeWidth="2"
              strokeDasharray="6 8"
              strokeLinecap="round"
              opacity="0.85"
            />
            {/* Departure & arrival radar beacons */}
            <circle className="travel-beacon" cx="24" cy="52" r="4" fill="var(--accent-text)" />
            <circle className="travel-beacon travel-beacon--end" cx="576" cy="52" r="4" fill="var(--accent-text)" />
          </svg>

          {/* Gliding Airplane Motion Graphic */}
          <div className="travel-hero-plane-flyer">
            <span className="travel-plane-contrail" />
            <AirplaneTilt size={22} weight="duotone" />
          </div>
        </div>

        <div
          style={{
            position: 'relative',
            zIndex: 1,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 16,
            flexWrap: 'wrap',
          }}
        >
          <div>
            <span className="section-kicker">
              <AirplaneTilt className="travel-hero-plane" size={14} weight="duotone" /> Trips
              &amp; Travel
            </span>
            <h1 className="hero-heading" style={{ marginTop: 6 }}>
              Your <span style={{ color: 'var(--accent-text)' }}>trips</span>, all in one place.
            </h1>
            <p style={{ color: 'var(--ink-secondary)', marginTop: 6, fontSize: '0.9rem' }}>
              Keep flights, hotels, daily schedules, and packing lists organized.
            </p>
          </div>

          <button
            type="button"
            className="btn-lemon"
            style={{ padding: '11px 18px' }}
            onClick={openCreateTrip}
          >
            <Plus size={16} weight="bold" /> Add Trip
          </button>
        </div>
      </motion.section>

      {/* Main Split Layout */}
      <motion.div variants={fadeUpItem} className="travel-layout">
        {/* Left: Boarding Pass Stack (Snap Carousel on Mobile) */}
        <div
          className="travel-pass-stack"
          style={{ display: 'flex', flexDirection: 'column', gap: 14 }}
        >
          {trips.map((trip) => {
            const isSelected = selectedTrip?.id === trip.id;
            const packed = trip.packing.filter((p) => p.packed).length;
            const totalPack = trip.packing.length;
            const packPct = totalPack ? Math.round((packed / totalPack) * 100) : 0;
            const daysUntil = getDaysUntil(trip.startDate);
            const isUpcoming = trip.status === 'upcoming' && daysUntil >= 0;

            return (
              <motion.div
                key={trip.id}
                layout
                whileHover={{ y: -2 }}
                whileTap={{ scale: 0.98 }}
                onClick={() => setSelectedId(trip.id)}
                className={`boarding-pass ${isSelected ? 'selected' : ''} ${
                  isUpcoming ? 'boarding-pass--upcoming' : ''
                }`}
              >
                <div className="ticket-top">
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      marginBottom: 14,
                    }}
                  >
                    <span
                      style={{
                        fontFamily: 'var(--font-mono)',
                        fontSize: '0.68rem',
                        textTransform: 'uppercase',
                        letterSpacing: '0.08em',
                        color: isSelected ? 'var(--ink-on-lemon)' : 'var(--lemon)',
                        background: isSelected ? 'var(--lemon)' : 'var(--lemon-tint)',
                        padding: '3px 9px',
                        borderRadius: 999,
                        fontWeight: 700,
                      }}
                    >
                      {trip.status}
                    </span>
                    <span
                      style={{
                        fontFamily: 'var(--font-mono)',
                        fontSize: '0.74rem',
                        color: 'var(--ink-secondary)',
                      }}
                    >
                      {daysUntil > 0
                        ? `IN ${daysUntil}D`
                        : daysUntil === 0
                        ? 'TODAY'
                        : 'ACTIVE'}
                    </span>
                  </div>

                  {/* Airport Codes */}
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: 10,
                    }}
                  >
                    <div>
                      <div className="airport-code">{trip.originCode}</div>
                      <div style={{ fontSize: '0.72rem', color: 'var(--ink-muted)', marginTop: 3 }}>
                        {trip.origin || 'Origin'}
                      </div>
                    </div>

                    <div
                      className={`boarding-route ${
                        trip.status !== 'completed' ? 'boarding-route--animated' : ''
                      }`}
                      aria-hidden="true"
                    >
                      <span className="boarding-route-line" />
                      <AirplaneTilt
                        className="boarding-route-plane"
                        size={17}
                        weight="duotone"
                      />
                    </div>

                    <div style={{ textAlign: 'right' }}>
                      <div className="airport-code" style={{ color: 'var(--accent-text)' }}>
                        {trip.destCode}
                      </div>
                      <div style={{ fontSize: '0.72rem', color: 'var(--ink-muted)', marginTop: 3 }}>
                        {trip.destination}
                      </div>
                    </div>
                  </div>
                </div>

                <div className="ticket-divider" />

                <div className="ticket-bottom" style={{ alignItems: 'flex-start' }}>
                  <div>
                    <div
                      style={{
                        fontFamily: 'var(--font-mono)',
                        fontSize: '0.74rem',
                        color: 'var(--ink-primary)',
                        fontWeight: 600,
                      }}
                    >
                      {trip.startDate} → {trip.endDate}
                    </div>
                    <div style={{ fontSize: '0.74rem', color: 'var(--ink-muted)', marginTop: 2 }}>
                      {trip.transportLabel}
                    </div>
                    <div style={{ display: 'flex', gap: 6, marginTop: 10 }}>
                      <button
                        type="button"
                        className="btn-ghost"
                        style={{ padding: '6px 10px', fontSize: '0.75rem' }}
                        aria-label={`Edit ${trip.destination}`}
                        onClick={(event) => {
                          event.stopPropagation();
                          openEditTrip(trip);
                        }}
                      >
                        <PencilSimpleLine size={13} weight="duotone" /> Edit
                      </button>
                      <button
                        type="button"
                        className="btn-ghost"
                        style={{ padding: '6px 10px', fontSize: '0.75rem' }}
                        aria-label={`Delete ${trip.destination}`}
                        onClick={(event) => {
                          event.stopPropagation();
                          onDeleteTrip(trip.id);
                        }}
                      >
                        <Trash size={13} weight="duotone" /> Delete
                      </button>
                    </div>
                  </div>
                  <div style={{ textAlign: 'right' }}>
                    <div
                      style={{
                        fontFamily: 'var(--font-mono)',
                        fontSize: '0.75rem',
                        color: 'var(--accent-text)',
                        fontWeight: 700,
                      }}
                    >
                      {totalPack > 0 ? `${packPct}% Packed` : 'No items'}
                    </div>
                    <div style={{ fontSize: '0.7rem', color: 'var(--ink-muted)' }}>
                      {trip.itinerary.length} stops
                    </div>
                  </div>
                </div>
              </motion.div>
            );
          })}

          {trips.length === 0 && (
            <div className="surface-card" style={{ textAlign: 'center', padding: 32 }}>
              <Ticket size={32} weight="duotone" style={{ color: 'var(--accent-text)', marginBottom: 10 }} />
              <div style={{ fontWeight: 700, fontSize: '1rem' }}>No trips yet</div>
              <p style={{ color: 'var(--ink-secondary)', fontSize: '0.86rem', marginTop: 4 }}>
                Tap Add Trip to plan your next journey.
              </p>
              <button
                type="button"
                className="btn-lemon"
                style={{ marginTop: 14 }}
                onClick={openCreateTrip}
              >
                <Plus size={15} weight="bold" /> Add First Trip
              </button>
            </div>
          )}
        </div>

        {/* Right: Selected Trip Cockpit */}
        {selectedTrip && (
          <motion.div
            key={selectedTrip.id}
            initial={{ opacity: 0, x: 10 }}
            animate={{ opacity: 1, x: 0 }}
            className="surface-card"
          >
            {/* Cockpit Header */}
            <div
              style={{
                display: 'flex',
                alignItems: 'flex-start',
                justifyContent: 'space-between',
                gap: 14,
                flexWrap: 'wrap',
                paddingBottom: 18,
                borderBottom: '1px solid var(--border-subtle)',
              }}
            >
              <div>
                <span className="section-kicker">
                  {selectedTrip.origin || selectedTrip.originCode} → {selectedTrip.destination} •{' '}
                  {selectedTrip.country}
                </span>
                <h2
                  style={{
                    fontFamily: 'var(--font-display)',
                    fontSize: '1.65rem',
                    fontWeight: 800,
                    marginTop: 4,
                  }}
                >
                  {selectedTrip.destination}
                </h2>
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 14,
                    marginTop: 8,
                    fontSize: '0.82rem',
                    color: 'var(--ink-secondary)',
                    flexWrap: 'wrap',
                  }}
                >
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                    <AirplaneTilt size={14} weight="duotone" style={{ color: 'var(--accent-text)' }} />
                    {selectedTrip.transportLabel}
                  </span>
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                    <Buildings size={14} weight="duotone" style={{ color: 'var(--accent-text)' }} />
                    {selectedTrip.stayLabel}
                  </span>
                </div>
              </div>

              <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                <button
                  type="button"
                  className="btn-ghost"
                  onClick={() => handleCopyCode(selectedTrip.confirmationCode)}
                  title="Copy confirmation code"
                >
                  <Copy size={14} weight="duotone" />
                  <span style={{ fontFamily: 'var(--font-mono)' }}>
                    {copiedCode ? 'Copied!' : selectedTrip.confirmationCode}
                  </span>
                </button>
                <select
                  className="compact-select"
                  value={selectedTrip.status}
                  onChange={(e) =>
                    onUpdateTripStatus(selectedTrip.id, e.target.value as Trip['status'])
                  }
                  aria-label="Trip status"
                >
                  <option value="upcoming">Upcoming</option>
                  <option value="packing">Packing</option>
                  <option value="active">Active</option>
                  <option value="completed">Completed</option>
                </select>
                <button
                  type="button"
                  className="btn-ghost"
                  aria-label="Edit trip"
                  onClick={() => openEditTrip(selectedTrip)}
                >
                  <PencilSimpleLine size={15} weight="duotone" /> Edit
                </button>
                <button
                  type="button"
                  className="btn-ghost"
                  aria-label="Delete trip"
                  onClick={() => onDeleteTrip(selectedTrip.id)}
                >
                  <Trash size={15} weight="duotone" /> Delete
                </button>
              </div>
            </div>

            {/* Sub-tabs: Schedule vs Packing List */}
            <div style={{ display: 'flex', gap: 8, marginTop: 18, flexWrap: 'wrap' }}>
              <button
                type="button"
                onClick={() => setSubTab('itinerary')}
                className={subTab === 'itinerary' ? 'btn-lemon' : 'btn-ghost'}
                style={{ padding: '8px 16px' }}
              >
                <Compass size={15} weight="duotone" /> Schedule ({selectedTrip.itinerary.length})
              </button>
              <button
                type="button"
                onClick={() => setSubTab('packing')}
                className={subTab === 'packing' ? 'btn-lemon' : 'btn-ghost'}
                style={{ padding: '8px 16px' }}
              >
                <SuitcaseRolling size={15} weight="duotone" /> Packing List (
                {selectedTrip.packing.filter((p) => p.packed).length}/
                {selectedTrip.packing.length})
              </button>
            </div>

            {/* Schedule Tab (Guided + Add Stop Button) */}
            {subTab === 'itinerary' && (
              <div style={{ marginTop: 18 }}>
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 10,
                    marginBottom: 14,
                    flexWrap: 'wrap',
                  }}
                >
                  <div>
                    <h3 style={{ fontFamily: 'var(--font-display)', fontSize: '1.05rem', fontWeight: 700 }}>
                      Trip Schedule
                    </h3>
                    <p style={{ fontSize: '0.78rem', color: 'var(--ink-muted)', marginTop: 2 }}>
                      Add flights, hotel check-ins, meetings, or dining stops.
                    </p>
                  </div>
                  <button
                    type="button"
                    className="btn-lemon"
                    style={{ padding: '8px 15px', fontSize: '0.82rem' }}
                    onClick={openAddStop}
                  >
                    <Plus size={15} weight="bold" /> Add Stop
                  </button>
                </div>

                <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                  <AnimatePresence initial={false}>
                    {selectedTrip.itinerary.length === 0 ? (
                      <div
                        style={{
                          textAlign: 'center',
                          padding: '24px 12px',
                          color: 'var(--ink-muted)',
                          fontSize: '0.86rem',
                          border: '1px dashed var(--border-subtle)',
                          borderRadius: 14,
                        }}
                      >
                        No stops added yet. Tap Add Stop to plan your itinerary.
                      </div>
                    ) : (
                      [...selectedTrip.itinerary]
                        .sort((a, b) => a.dayNumber - b.dayNumber || a.time.localeCompare(b.time))
                        .map((stop) => (
                          <motion.div
                            key={stop.id}
                            layout
                            initial={{ opacity: 0, y: 10, scale: 0.98 }}
                            animate={{ opacity: 1, y: 0, scale: 1 }}
                            exit={{ opacity: 0, x: -20, scale: 0.96 }}
                            transition={{ type: 'spring', stiffness: 420, damping: 30 }}
                            className={`movement-card ${stop.done ? 'completed' : ''}`}
                          >
                            <button
                              type="button"
                              className={`check-circle ${stop.done ? 'checked' : ''}`}
                              onClick={() => onToggleStop(selectedTrip.id, stop.id)}
                            >
                              {stop.done && <Check size={13} weight="bold" />}
                            </button>

                            <div style={{ flex: 1, minWidth: 0 }}>
                              <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                                <span
                                  style={{
                                    fontFamily: 'var(--font-mono)',
                                    fontSize: '0.7rem',
                                    fontWeight: 700,
                                    color: 'var(--ink-on-lemon)',
                                    background: 'var(--lemon)',
                                    padding: '2px 7px',
                                    borderRadius: 6,
                                  }}
                                >
                                  DAY {stop.dayNumber}
                                </span>
                                <span className="time-badge">{stop.time}</span>
                                {typeof stop.durationMin === 'number' && (
                                  <span
                                    className="cat-tag"
                                    style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}
                                  >
                                    <Clock size={12} /> {formatDuration(stop.durationMin)}
                                  </span>
                                )}
                                <span
                                  className="cat-tag"
                                  style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}
                                >
                                  <StopIcon type={stop.type} /> {stop.type}
                                </span>
                              </div>
                              <div
                                style={{
                                  fontWeight: 600,
                                  fontSize: '0.94rem',
                                  marginTop: 6,
                                  textDecoration: stop.done ? 'line-through' : 'none',
                                }}
                              >
                                {stop.title}
                              </div>
                              <div
                                style={{
                                  display: 'inline-flex',
                                  alignItems: 'center',
                                  gap: 4,
                                  fontSize: '0.78rem',
                                  color: 'var(--ink-secondary)',
                                  marginTop: 4,
                                }}
                              >
                                <MapPinArea size={13} weight="duotone" style={{ color: 'var(--accent-text)' }} />
                                {stop.location}
                              </div>
                            </div>

                            <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                              <button
                                type="button"
                                className="btn-icon"
                                title="Edit stop"
                                aria-label={`Edit ${stop.title}`}
                                onClick={() => openEditStop(stop)}
                              >
                                <PencilSimpleLine size={14} weight="duotone" />
                              </button>
                              <button
                                type="button"
                                className="btn-icon"
                                title="Delete stop"
                                aria-label={`Delete ${stop.title}`}
                                onClick={() => onDeleteStop(selectedTrip.id, stop.id)}
                              >
                                <Trash size={14} weight="duotone" />
                              </button>
                            </div>
                          </motion.div>
                        ))
                    )}
                  </AnimatePresence>
                </div>
              </div>
            )}

            {/* Packing Checklist Tab (Guided + Add Item Button) */}
            {subTab === 'packing' && (
              <div style={{ marginTop: 18 }}>
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 10,
                    marginBottom: 14,
                    flexWrap: 'wrap',
                  }}
                >
                  <div>
                    <h3 style={{ fontFamily: 'var(--font-display)', fontSize: '1.05rem', fontWeight: 700 }}>
                      Packing List
                    </h3>
                    <p style={{ fontSize: '0.78rem', color: 'var(--ink-muted)', marginTop: 2 }}>
                      Track everything you need before departure.
                    </p>
                  </div>
                  <button
                    type="button"
                    className="btn-lemon"
                    style={{ padding: '8px 15px', fontSize: '0.82rem' }}
                    onClick={() => setShowPackModal(true)}
                  >
                    <Plus size={15} weight="bold" /> Add Item
                  </button>
                </div>

                {/* Progress bar */}
                {selectedTrip.packing.length > 0 && (() => {
                  const packed = selectedTrip.packing.filter((p) => p.packed).length;
                  const total = selectedTrip.packing.length;
                  const pct = total ? Math.round((packed / total) * 100) : 0;
                  return (
                    <div style={{ marginBottom: 14 }}>
                      <div
                        style={{
                          display: 'flex',
                          justifyContent: 'space-between',
                          fontSize: '0.8rem',
                          marginBottom: 6,
                        }}
                      >
                        <span style={{ color: 'var(--ink-secondary)' }}>Packed</span>
                        <span
                          style={{
                            fontFamily: 'var(--font-mono)',
                            color: 'var(--accent-text)',
                            fontWeight: 700,
                          }}
                        >
                          {pct}% ({packed}/{total})
                        </span>
                      </div>
                      <div className="load-bar-track" style={{ height: 7 }}>
                        <motion.div
                          className="load-bar-fill"
                          initial={{ width: 0 }}
                          animate={{ width: `${pct}%` }}
                          transition={{ duration: 0.45, ease: 'easeOut' }}
                        />
                      </div>
                    </div>
                  );
                })()}

                <div
                  style={{
                    display: 'grid',
                    gridTemplateColumns: 'repeat(auto-fill, minmax(min(220px, 100%), 1fr))',
                    gap: 10,
                  }}
                >
                  {selectedTrip.packing.length === 0 ? (
                    <div
                      style={{
                        gridColumn: '1 / -1',
                        textAlign: 'center',
                        padding: '24px 12px',
                        color: 'var(--ink-muted)',
                        fontSize: '0.86rem',
                        border: '1px dashed var(--border-subtle)',
                        borderRadius: 14,
                      }}
                    >
                      No packing items yet. Tap Add Item to start your list.
                    </div>
                  ) : (
                    selectedTrip.packing.map((item) => (
                      <motion.div
                        key={item.id}
                        layout
                        className={`movement-card ${item.packed ? 'completed' : ''}`}
                        style={{ padding: '11px 13px' }}
                      >
                        <button
                          type="button"
                          className={`check-circle ${item.packed ? 'checked' : ''}`}
                          onClick={() => onTogglePackItem(selectedTrip.id, item.id)}
                          aria-label={`Mark ${item.label} as ${item.packed ? 'unpacked' : 'packed'}`}
                        >
                          {item.packed && <Check size={13} weight="bold" />}
                        </button>
                        <div style={{ flex: 1, minWidth: 0 }}>
                          <div
                            style={{
                              fontSize: '0.86rem',
                              fontWeight: 600,
                              textDecoration: item.packed ? 'line-through' : 'none',
                            }}
                          >
                            {item.label}
                          </div>
                          <span
                            style={{
                              fontFamily: 'var(--font-mono)',
                              fontSize: '0.66rem',
                              textTransform: 'uppercase',
                              color: 'var(--ink-muted)',
                            }}
                          >
                            {item.category}
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={() => onDeletePackItem(selectedTrip.id, item.id)}
                          style={{ color: 'var(--ink-muted)', padding: 4 }}
                        >
                          <Trash size={14} weight="duotone" />
                        </button>
                      </motion.div>
                    ))
                  )}
                </div>
              </div>
            )}

            {/* Trip Notes */}
            <div style={{ marginTop: 20 }}>
              <label className="field-label">Trip Notes</label>
              <textarea
                className="field-input"
                rows={2}
                placeholder="Add local notes, check-in details, or contacts..."
                value={selectedTrip.notes}
                onChange={(e) => onUpdateTripNotes(selectedTrip.id, e.target.value)}
                style={{ resize: 'vertical' }}
              />
            </div>
          </motion.div>
        )}
      </motion.div>

      {/* 1. Guided Add Trip Modal */}
      <AnimatePresence>
        {showTripModal && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="modal-backdrop"
            onClick={closeTripModal}
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.94, y: 12 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.94, y: 12 }}
              className="modal-card"
              onClick={(e) => e.stopPropagation()}
            >
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  marginBottom: 16,
                }}
              >
                <div>
                  <span className="section-kicker">{editingTripId ? 'Edit Trip' : 'New Trip'}</span>
                  <h3
                    style={{
                      fontFamily: 'var(--font-display)',
                      fontSize: '1.3rem',
                      fontWeight: 800,
                      marginTop: 2,
                    }}
                  >
                    {editingTripId ? 'Update this trip' : 'Plan a Trip'}
                  </h3>
                </div>
                <button
                  type="button"
                  className="btn-icon"
                  aria-label="Close trip form"
                  onClick={closeTripModal}
                >
                  <X size={16} />
                </button>
              </div>

              <form onSubmit={handleSaveTrip} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                <div className="form-grid-2">
                  <div>
                    <label className="field-label">From City / Airport *</label>
                    <input
                      className="field-input"
                      placeholder="e.g. London"
                      value={origin}
                      onChange={(e) => setOrigin(e.target.value)}
                      required
                    />
                  </div>
                  <div>
                    <label className="field-label">To City *</label>
                    <input
                      className="field-input"
                      placeholder="e.g. Barcelona"
                      value={destination}
                      onChange={(e) => setDestination(e.target.value)}
                      required
                    />
                  </div>
                </div>

                <div>
                  <label className="field-label">Country</label>
                  <input
                    className="field-input"
                    placeholder="e.g. Spain"
                    value={country}
                    onChange={(e) => setCountry(e.target.value)}
                  />
                </div>

                <div className="form-grid-2">
                  <div>
                    <label className="field-label">Origin Code</label>
                    <input
                      className="field-input"
                      maxLength={3}
                      placeholder="e.g. LHR"
                      value={originCode}
                      onChange={(e) => setOriginCode(e.target.value.toUpperCase())}
                    />
                  </div>
                  <div>
                    <label className="field-label">Destination Code</label>
                    <input
                      className="field-input"
                      maxLength={3}
                      placeholder="e.g. BCN"
                      value={destCode}
                      onChange={(e) => setDestCode(e.target.value.toUpperCase())}
                    />
                  </div>
                </div>

                <div className="form-grid-2">
                  <div>
                    <label className="field-label">Start Date</label>
                    <input
                      type="date"
                      className="field-input"
                      value={startDate}
                      onChange={(e) => {
                        setStartDate(e.target.value);
                        if (endDate < e.target.value) setEndDate(e.target.value);
                      }}
                      required
                    />
                  </div>
                  <div>
                    <label className="field-label">End Date</label>
                    <input
                      type="date"
                      className="field-input"
                      value={endDate}
                      onChange={(e) => setEndDate(e.target.value)}
                      min={startDate}
                      required
                    />
                  </div>
                </div>

                <div>
                  <label className="field-label">Flight / Train Details</label>
                  <input
                    className="field-input"
                    placeholder="e.g. BA 478 • Seat 1A"
                    value={transportLabel}
                    onChange={(e) => setTransportLabel(e.target.value)}
                  />
                </div>

                <div>
                  <label className="field-label">Stay / Hotel</label>
                  <input
                    className="field-input"
                    placeholder="e.g. Hotel Arts"
                    value={stayLabel}
                    onChange={(e) => setStayLabel(e.target.value)}
                  />
                </div>

                {editingTripId && (
                  <div>
                    <label className="field-label">Confirmation Code</label>
                    <input
                      className="field-input"
                      placeholder="e.g. ALG-482X"
                      value={confirmationCode}
                      onChange={(e) => setConfirmationCode(e.target.value.toUpperCase())}
                    />
                  </div>
                )}

                <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10, marginTop: 6 }}>
                  <button type="button" className="btn-ghost" onClick={closeTripModal}>
                    Cancel
                  </button>
                  <button type="submit" className="btn-lemon">
                    <AirplaneTilt size={16} weight="duotone" />{' '}
                    {editingTripId ? 'Save Changes' : 'Save Trip'}
                  </button>
                </div>
              </form>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* 2. Guided Add Stop Modal */}
      <AnimatePresence>
        {showStopModal && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="modal-backdrop"
            onClick={() => setShowStopModal(false)}
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.94, y: 12 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.94, y: 12 }}
              className="modal-card"
              onClick={(e) => e.stopPropagation()}
            >
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  marginBottom: 16,
                }}
              >
                <div>
                  <span className="section-kicker">Trip Schedule</span>
                  <h3
                    style={{
                      fontFamily: 'var(--font-display)',
                      fontSize: '1.25rem',
                      fontWeight: 800,
                      marginTop: 2,
                    }}
                  >
                    {editingStopId ? 'Edit Stop' : 'Add a Stop'}
                  </h3>
                </div>
                <button
                  type="button"
                  className="btn-icon"
                  onClick={closeStopModal}
                >
                  <X size={16} />
                </button>
              </div>

              <form onSubmit={handleAddStop} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                <div>
                  <label className="field-label">What&apos;s the stop? *</label>
                  <input
                    className="field-input"
                    placeholder="e.g. Hotel Check-in, Dinner, Meeting..."
                    value={stopTitle}
                    onChange={(e) => setStopTitle(e.target.value)}
                    required
                  />
                </div>

                <div className="form-grid-2">
                  <div>
                    <label className="field-label">Day</label>
                    <select
                      className="field-input"
                      value={stopDay}
                      onChange={(e) => setStopDay(Number(e.target.value))}
                    >
                      {[1, 2, 3, 4, 5, 6, 7].map((d) => (
                        <option key={d} value={d}>
                          Day {d}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="field-label">Time</label>
                    <input
                      type="time"
                      className="field-input"
                      value={stopTime}
                      onChange={(e) => setStopTime(e.target.value)}
                    />
                  </div>
                </div>

                <DurationInput
                  key={editingStopId || 'new-stop'}
                  value={stopDurationMinutes}
                  onChange={setStopDurationMinutes}
                />

                <div className="form-grid-2">
                  <div>
                    <label className="field-label">Location</label>
                    <input
                      className="field-input"
                      placeholder="e.g. Terminal 2, City Center..."
                      value={stopLocation}
                      onChange={(e) => setStopLocation(e.target.value)}
                    />
                  </div>
                  <div>
                    <label className="field-label">Type</label>
                    <select
                      className="field-input"
                      value={stopType}
                      onChange={(e) => setStopType(e.target.value as ItineraryStop['type'])}
                    >
                      <option value="activity">Activity</option>
                      <option value="flight">Flight</option>
                      <option value="stay">Hotel / Stay</option>
                      <option value="dining">Dining</option>
                      <option value="transit">Transfer</option>
                    </select>
                  </div>
                </div>

                <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10, marginTop: 6 }}>
                  <button
                    type="button"
                    className="btn-ghost"
                    onClick={closeStopModal}
                  >
                    Cancel
                  </button>
                  <button type="submit" className="btn-lemon">
                    {editingStopId ? (
                      <Check size={15} weight="bold" />
                    ) : (
                      <Plus size={15} weight="bold" />
                    )}{' '}
                    {editingStopId ? 'Update Stop' : 'Save Stop'}
                  </button>
                </div>
              </form>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* 3. Guided Add Packing Item Modal */}
      <AnimatePresence>
        {showPackModal && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="modal-backdrop"
            onClick={() => setShowPackModal(false)}
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.94, y: 12 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.94, y: 12 }}
              className="modal-card"
              onClick={(e) => e.stopPropagation()}
            >
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  marginBottom: 16,
                }}
              >
                <div>
                  <span className="section-kicker">Packing List</span>
                  <h3
                    style={{
                      fontFamily: 'var(--font-display)',
                      fontSize: '1.25rem',
                      fontWeight: 800,
                      marginTop: 2,
                    }}
                  >
                    Add Packing Item
                  </h3>
                </div>
                <button
                  type="button"
                  className="btn-icon"
                  onClick={() => setShowPackModal(false)}
                >
                  <X size={16} />
                </button>
              </div>

              <form onSubmit={handleAddPack} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                <div>
                  <label className="field-label">Item Name *</label>
                  <input
                    className="field-input"
                    placeholder="e.g. Passport, Charger, Suit..."
                    value={packLabel}
                    onChange={(e) => setPackLabel(e.target.value)}
                    required
                  />
                </div>

                <div>
                  <label className="field-label">Category</label>
                  <select
                    className="field-input"
                    value={packCat}
                    onChange={(e) => setPackCat(e.target.value as PackingItem['category'])}
                  >
                    <option value="essentials">Essentials</option>
                    <option value="docs">Documents</option>
                    <option value="tech">Tech</option>
                    <option value="wear">Clothing</option>
                  </select>
                </div>

                <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10, marginTop: 6 }}>
                  <button
                    type="button"
                    className="btn-ghost"
                    onClick={() => setShowPackModal(false)}
                  >
                    Cancel
                  </button>
                  <button type="submit" className="btn-lemon">
                    <Plus size={15} weight="bold" /> Save Item
                  </button>
                </div>
              </form>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
};
