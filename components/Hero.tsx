import React, { useState, useRef, useEffect } from 'react';
import { CalendarIcon, XIcon, ChevronDownIcon, LocationMarkerIcon } from './icons/Icons';
import { type SearchParams, type PickupLocation, type Bike } from '../types';
import { useHubTotals } from '../src/hooks/useBikeAvailability';
import Card from './Card';
import DateTimePicker from './DateTimePicker';

// Shortest bookable rental (drop-off must be at least this long after pickup)
const MIN_RENTAL_MS = 60 * 60 * 1000;

interface HeroProps {
  onSearch: (params: Omit<SearchParams, 'city'>) => void;
  city: string;
  isSearchFormVisible: boolean;
  onCloseSearchForm: () => void;
  pickupLocations: PickupLocation[];
  /** Used to show how many bikes are free at each hub. */
  bikes?: Bike[];
  heroTitleTemplate: string;
  heroSubtitle: string;
}

const formatDateForDisplay = (date: Date | null): string => {
  if (!date) return '';
  return date.toLocaleString('en-US', {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  });
};

const formatDateForApi = (date: Date): { date: string; time: string } => {
  const dateStr = date.toISOString().split('T')[0];
  const timeStr = date.toTimeString().substring(0, 5);
  return { date: dateStr, time: timeStr };
};

const Hero: React.FC<HeroProps> = ({ 
  onSearch, 
  city, 
  isSearchFormVisible, 
  onCloseSearchForm, 
  pickupLocations, 
  bikes = [],
  heroTitleTemplate, 
  heroSubtitle 
}) => {
  const [pickupLocation, setPickupLocation] = useState('');
  const [pickupDateTime, setPickupDateTime] = useState<Date | null>(null);
  const [dropoffDateTime, setDropoffDateTime] = useState<Date | null>(null);
  const [error, setError] = useState('');
  const [activePicker, setActivePicker] = useState<'pickup' | 'dropoff' | null>(null);

  const [isDropdownOpen, setIsDropdownOpen] = useState(false);
  const liveHubNames = pickupLocations.filter(p => p.status === 'Live' || p.status === 'active').map(p => p.name);
  const hubTotals = useHubTotals(liveHubNames, bikes, isDropdownOpen);
  const dropdownRef = useRef<HTMLDivElement>(null);

  const heroTitle = heroTitleTemplate.replace(/\[city\]/g, city);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setIsDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, []);

  const handleSearchClick = (e: React.MouseEvent<HTMLButtonElement>) => {
    e.preventDefault();
    if (!pickupLocation) {
      setError('Please select a pickup hub location.');
      return;
    }
    if (!pickupDateTime || !dropoffDateTime) {
      setError('Please select both pickup and drop-off dates and times.');
      return;
    }
    if (pickupDateTime.getTime() < Date.now() - 60 * 1000) {
      setError('Pickup time has already passed. Please choose a later time.');
      return;
    }
    if (dropoffDateTime.getTime() < pickupDateTime.getTime() + MIN_RENTAL_MS) {
      setError('Drop-off must be at least 1 hour after pickup.');
      return;
    }
    setError('');

    const pickup = formatDateForApi(pickupDateTime);
    const drop = formatDateForApi(dropoffDateTime);

    onSearch({
      pickupLocation,
      pickupDate: pickup.date,
      pickupTime: pickup.time,
      dropDate: drop.date,
      dropTime: drop.time
    });
  };

  const handleDateTimeChange = (date: Date) => {
    if (activePicker === 'pickup') {
      setPickupDateTime(date);
      // Clear a drop-off that is no longer at least 1 hour after the new pickup
      if (dropoffDateTime && dropoffDateTime.getTime() < date.getTime() + MIN_RENTAL_MS) {
        setDropoffDateTime(null);
      }
    } else {
      setDropoffDateTime(date);
    }
    setError('');
    setActivePicker(null);
  };

  return (
    <>
      <section id="hero" className="relative bg-cover bg-center overflow-hidden" style={{ backgroundImage: "url('https://wallpapers.com/images/high/five-1920x1080-motorcycle-ducati-rkwevohcnfthpurc.webp')" }}>
        {/* Neutral Dark Overlay to preserve original wallpaper colors without green tint */}
        <div className="absolute inset-0 bg-gradient-to-r from-black/80 via-black/50 to-black/30"></div>

        <div className="relative container mx-auto px-4 sm:px-6 lg:px-8 pt-32 pb-16 md:pt-44 md:pb-28 lg:pt-52 lg:pb-36 z-10">
          <div className={`grid ${isSearchFormVisible ? 'lg:grid-cols-12' : 'grid-cols-1'} gap-10 lg:gap-12 items-center`}>

            {/* Left Column: Text & Value Badges */}
            <div className={`text-white ${isSearchFormVisible ? 'lg:col-span-7 text-center lg:text-left' : 'text-center max-w-3xl mx-auto'}`}>
              <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-white/15 backdrop-blur-md border border-white/20 text-white text-xs font-bold mb-6 shadow-sm">
                <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse"></span>
                <span>Electric & Petrol Mobility in {city}</span>
              </div>

              <h1 className="text-3xl sm:text-4xl lg:text-5xl xl:text-6xl font-extrabold tracking-tight !leading-tight text-white">
                {heroTitle}
              </h1>
              
              <p className="mt-4 text-base sm:text-lg text-white/90 max-w-xl font-normal leading-relaxed">
                {heroSubtitle}
              </p>

              {/* Feature Chips */}
              <div className="mt-8 flex flex-wrap gap-2.5 justify-center lg:justify-start">
                <div className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-black/25 backdrop-blur-sm border border-white/15 text-white text-xs font-semibold">
                  <span className="text-emerald-400">✓</span> Instant Zero Deposit Plans
                </div>
                <div className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-black/25 backdrop-blur-sm border border-white/15 text-white text-xs font-semibold">
                  <span className="text-emerald-400">✓</span> 100% Sanitized & Serviced
                </div>
                <div className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-black/25 backdrop-blur-sm border border-white/15 text-white text-xs font-semibold">
                  <span className="text-emerald-400">✓</span> Free Helmets Included
                </div>
              </div>
            </div>

            {/* Right Column: Elevated Search Form */}
            {isSearchFormVisible && (
              <div id="hero-search-form" className="w-full max-w-md mx-auto lg:col-span-5">
                <Card className="p-7 relative border border-white/20 shadow-[0_20px_50px_rgba(0,0,0,0.3)] rounded-3xl bg-white">
                  <button 
                    onClick={onCloseSearchForm} 
                    aria-label="Close search form" 
                    className="absolute top-4 right-4 text-[#7C8FAC] hover:text-[#2A3547] z-10 p-1.5 rounded-full hover:bg-slate-100 transition-colors"
                  >
                    <XIcon className="h-4 w-4" />
                  </button>

                  <div className="mb-5">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-primary block">Instant Booking</span>
                    <h2 className="text-xl font-extrabold text-[#2A3547]">Find Your Ride</h2>
                  </div>

                  <form className="space-y-4">
                    {/* Pickup Hub Dropdown */}
                    <div>
                      <label htmlFor="pickup-location-btn" className="block text-xs font-bold uppercase tracking-wider text-[#7C8FAC] mb-1.5">
                        Pickup Hub
                      </label>
                      <div className="relative" ref={dropdownRef}>
                        <button
                          type="button"
                          id="pickup-location-btn"
                          onClick={() => setIsDropdownOpen(!isDropdownOpen)}
                          className="w-full text-left flex items-center justify-between bg-[#F8FAFC] border border-[#EAEFF4] rounded-xl text-xs font-bold text-[#2A3547] hover:border-slate-300 focus:bg-white focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary px-3.5 py-3 transition-all shadow-xs"
                          aria-haspopup="listbox"
                          aria-expanded={isDropdownOpen}
                        >
                          <div className="flex items-center gap-2">
                            <LocationMarkerIcon className="h-4 w-4 text-primary shrink-0" />
                            <span className={pickupLocation ? 'text-[#2A3547]' : 'text-[#94A3B8] font-normal'}>
                              {pickupLocation || 'Select a station / pickup hub'}
                            </span>
                          </div>
                          <ChevronDownIcon className={`h-4 w-4 text-[#7C8FAC] transition-transform ${isDropdownOpen ? 'rotate-180' : ''}`} />
                        </button>

                        {isDropdownOpen && (
                          <ul
                            className="absolute z-30 mt-1.5 w-full bg-white border border-[#EAEFF4] rounded-2xl shadow-xl max-h-60 overflow-auto p-1.5 space-y-1"
                            role="listbox"
                          >
                            {pickupLocations.filter(p => p.status === 'Live' || p.status === 'active').map(point => (
                              <li
                                key={point.name}
                                onClick={() => {
                                  setPickupLocation(point.name);
                                  setIsDropdownOpen(false);
                                }}
                                className={`px-3.5 py-2.5 rounded-xl hover:bg-[#F4F7FB] cursor-pointer flex items-center justify-between text-xs font-bold transition-colors ${
                                  pickupLocation === point.name ? 'bg-primary/10 text-primary' : 'text-[#2A3547]'
                                }`}
                                role="option"
                                aria-selected={pickupLocation === point.name}
                              >
                                <span>{point.name}</span>
                                {(point.status === 'Live' || point.status === 'active') && (
                                  hubTotals[point.name] === 0 ? (
                                    <span className="inline-flex items-center gap-1 px-2 py-0.5 bg-rose-50 text-rose-600 text-[10px] font-bold rounded-full border border-rose-200/60">
                                      Fully booked
                                    </span>
                                  ) : (
                                    <span className="inline-flex items-center gap-1 px-2 py-0.5 bg-emerald-50 text-emerald-600 text-[10px] font-bold rounded-full border border-emerald-200/60">
                                      <span className="w-1.5 h-1.5 bg-emerald-500 rounded-full animate-pulse"></span>
                                      {hubTotals[point.name] === undefined ? 'Live' : `${hubTotals[point.name]} available`}
                                    </span>
                                  )
                                )}
                                {(point.status === 'Upcoming' || point.status === 'busy') && (
                                  <span className="inline-flex items-center gap-1 px-2 py-0.5 bg-amber-50 text-amber-600 text-[10px] font-bold rounded-full border border-amber-200/60">
                                    Upcoming
                                  </span>
                                )}
                              </li>
                            ))}
                          </ul>
                        )}
                      </div>
                    </div>

                    {/* Schedule Date-Time Pickers */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs font-bold uppercase tracking-wider text-[#7C8FAC] mb-1.5">Pickup Time</label>
                        <button 
                          type="button" 
                          onClick={() => setActivePicker('pickup')} 
                          className="w-full text-left flex items-center bg-[#F8FAFC] border border-[#EAEFF4] rounded-xl hover:border-slate-300 focus:bg-white text-xs font-bold text-[#2A3547] px-3.5 py-3 transition-all shadow-xs"
                        >
                          <CalendarIcon className="h-4 w-4 text-primary mr-2 shrink-0" />
                          <span className={pickupDateTime ? 'text-[#2A3547]' : 'text-[#94A3B8] font-normal truncate'}>
                            {pickupDateTime ? formatDateForDisplay(pickupDateTime) : 'Select Pickup'}
                          </span>
                        </button>
                      </div>

                      <div>
                        <label className="block text-xs font-bold uppercase tracking-wider text-[#7C8FAC] mb-1.5">Drop-off Time</label>
                        <button 
                          type="button" 
                          onClick={() => setActivePicker('dropoff')} 
                          disabled={!pickupDateTime} 
                          className="w-full text-left flex items-center bg-[#F8FAFC] border border-[#EAEFF4] rounded-xl hover:border-slate-300 focus:bg-white text-xs font-bold text-[#2A3547] px-3.5 py-3 transition-all shadow-xs disabled:opacity-50 disabled:cursor-not-allowed"
                        >
                          <CalendarIcon className="h-4 w-4 text-coral mr-2 shrink-0" />
                          <span className={dropoffDateTime ? 'text-[#2A3547]' : 'text-[#94A3B8] font-normal truncate'}>
                            {dropoffDateTime ? formatDateForDisplay(dropoffDateTime) : 'Select Drop'}
                          </span>
                        </button>
                      </div>
                    </div>

                    {error && (
                      <p className="text-rose-600 bg-rose-50 border border-rose-200 rounded-xl p-2.5 text-xs font-semibold">{error}</p>
                    )}

                    <div className="pt-2">
                      <button
                        onClick={handleSearchClick}
                        aria-label="Search for bikes"
                        className="w-full bg-primary hover:bg-primary-dark text-white font-bold text-xs py-3.5 rounded-full shadow-md hover:shadow-lg transition-all flex items-center justify-center gap-2 active:scale-98"
                      >
                        <span>Search Available Vehicles</span>
                        <span>→</span>
                      </button>
                    </div>
                  </form>
                </Card>
              </div>
            )}

          </div>
        </div>
      </section>

      {activePicker && (
        <DateTimePicker
          isOpen={!!activePicker}
          onClose={() => setActivePicker(null)}
          onChange={handleDateTimeChange}
          value={activePicker === 'pickup' ? pickupDateTime : dropoffDateTime}
          minDate={activePicker === 'dropoff' && pickupDateTime
            ? new Date(pickupDateTime.getTime() + MIN_RENTAL_MS)
            : new Date()}
          title={`Select ${activePicker === 'pickup' ? 'Pickup' : 'Drop-off'} Date & Time`}
        />
      )}
    </>
  );
};

export default React.memo(Hero);