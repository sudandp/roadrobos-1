import React, { useState, useMemo, useEffect, useRef, useCallback } from 'react';
import { createPortal } from 'react-dom';
import { Info, X } from 'lucide-react';
import { type Bike, type SearchParams, type PickupLocation } from '../types';
import { pickupLocations as defaultPickupLocations } from '../constants';
import BikeCard from './BikeCard';
import { ChevronLeftIcon, ChevronRightIcon } from './icons/Icons';
import Card from './Card';
import BikeDetailsContent from './BikeDetailsContent';
import { calculateFare, getDeposit } from '../src/utils/pricing';

interface BikeDetailPageProps {
    bike: Bike;
    allBikes: Bike[];
    searchParams: SearchParams | null;
    pickupLocations?: PickupLocation[];
    onBack: () => void;
    onBookNow: (bike: Bike, searchParams: SearchParams, addons: { helmet: boolean; insurance: boolean; }, totalFare: number) => void;
    onSelectBike: (bike: Bike) => void;
}

const ImageCarousel: React.FC<{ images: string[], bikeName: string, onShowInfo: () => void }> = ({ images, bikeName, onShowInfo }) => {
    const [currentIndex, setCurrentIndex] = useState(0);

    const prevSlide = () => setCurrentIndex(i => (i === 0 ? images.length - 1 : i - 1));
    const nextSlide = () => setCurrentIndex(i => (i === images.length - 1 ? 0 : i + 1));

    return (
        <div className="relative w-full aspect-[16/10] overflow-hidden rounded-3xl bg-gradient-to-b from-[#F8FAFC] to-[#F1F5F9] border border-[#EAEFF4] shadow-sm flex items-center justify-center p-6 group">
            <img 
                src={images[currentIndex] || images[0]} 
                alt={`${bikeName} view ${currentIndex + 1}`} 
                className="w-full h-full object-contain transition-all duration-300 group-hover:scale-105" 
            />
            <button
                type="button"
                onClick={onShowInfo}
                aria-label={`View ${bikeName} specifications and rates`}
                title="View specifications and rates"
                className="absolute top-3 right-3 sm:top-5 sm:right-5 z-10 flex h-11 w-11 items-center justify-center rounded-full border border-[#EAEFF4] bg-white/95 text-primary shadow-md transition-colors hover:bg-primary hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2"
            >
                <Info className="h-5 w-5" aria-hidden="true" />
            </button>
            
            {images.length > 1 && (
                <>
                    <button 
                        onClick={prevSlide} 
                        aria-label="Previous image" 
                        className="absolute top-1/2 left-4 transform -translate-y-1/2 bg-white/90 hover:bg-white text-[#2A3547] rounded-full p-2.5 shadow-md focus:outline-none transition-all"
                    >
                        <ChevronLeftIcon className="h-5 w-5" />
                    </button>
                    <button 
                        onClick={nextSlide} 
                        aria-label="Next image" 
                        className="absolute top-1/2 right-4 transform -translate-y-1/2 bg-white/90 hover:bg-white text-[#2A3547] rounded-full p-2.5 shadow-md focus:outline-none transition-all"
                    >
                        <ChevronRightIcon className="h-5 w-5" />
                    </button>
                    <div className="absolute bottom-4 left-1/2 -translate-x-1/2 flex space-x-2">
                        {images.map((_, index) => (
                            <button 
                                key={index} 
                                onClick={() => setCurrentIndex(index)} 
                                aria-label={`Go to image ${index + 1}`} 
                                className={`h-2 rounded-full transition-all ${currentIndex === index ? 'w-6 bg-primary' : 'w-2 bg-slate-300'}`}
                            ></button>
                        ))}
                    </div>
                </>
            )}
        </div>
    );
};

const BikeInfoDialog: React.FC<{ bike: Bike; onClose: () => void }> = ({ bike, onClose }) => {
    const closeButtonRef = useRef<HTMLButtonElement>(null);

    useEffect(() => {
        const previousFocus = document.activeElement as HTMLElement | null;
        const previousOverflow = document.body.style.overflow;
        document.body.style.overflow = 'hidden';
        closeButtonRef.current?.focus();

        const handleKeyDown = (event: KeyboardEvent) => {
            if (event.key === 'Escape') {
                event.preventDefault();
                onClose();
            } else if (event.key === 'Tab') {
                // The close button is the only control inside this dialog.
                event.preventDefault();
                closeButtonRef.current?.focus();
            }
        };
        document.addEventListener('keydown', handleKeyDown);
        return () => {
            document.removeEventListener('keydown', handleKeyDown);
            document.body.style.overflow = previousOverflow;
            previousFocus?.focus();
        };
    }, [onClose]);

    return createPortal(
        <div
            className="fixed inset-0 z-[1000] flex items-center justify-center bg-[#172536]/65 p-3 sm:p-6"
            onClick={(event) => { if (event.target === event.currentTarget) onClose(); }}
        >
            <div
                role="dialog"
                aria-modal="true"
                aria-labelledby="bike-info-title"
                className="w-full max-w-4xl max-h-[calc(100dvh-1.5rem)] sm:max-h-[calc(100dvh-3rem)] overflow-y-auto rounded-2xl sm:rounded-3xl bg-[#F4F7FB] shadow-2xl"
            >
                <div className="sticky top-0 z-10 flex items-start justify-between gap-4 border-b border-[#EAEFF4] bg-white px-5 py-4 sm:px-7 sm:py-5">
                    <div className="min-w-0">
                        <p className="text-xs font-bold uppercase tracking-wider text-primary">Bike details</p>
                        <h2 id="bike-info-title" className="text-lg sm:text-2xl font-extrabold text-[#2A3547]">{bike.name}</h2>
                        <p className="text-xs sm:text-sm text-[#7C8FAC]">Specifications, rates and included support</p>
                    </div>
                    <button
                        ref={closeButtonRef}
                        type="button"
                        onClick={onClose}
                        aria-label="Close bike details"
                        className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[#F4F7FB] text-[#2A3547] hover:bg-[#EAEFF4] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                    >
                        <X className="h-5 w-5" aria-hidden="true" />
                    </button>
                </div>
                <div className="p-4 sm:p-7">
                    <BikeDetailsContent bike={bike} />
                </div>
            </div>
        </div>,
        document.body
    );
};

const BookingWidget: React.FC<{ bike: Bike, searchParams: SearchParams | null, pickupLocations: PickupLocation[], onBookNow: BikeDetailPageProps['onBookNow'] }> = ({ bike, searchParams, pickupLocations, onBookNow }) => {

    const getDefaultSearchParams = (): SearchParams => {
        // Local date (toISOString is UTC and gives the wrong day before 05:30 IST)
        const toLocalDate = (d: Date) =>
            `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
        // Default pickup = next 15-minute slot from now
        const now = new Date();
        now.setSeconds(0, 0);
        now.setMinutes(Math.ceil((now.getMinutes() + 1) / 15) * 15);
        const pickupDate = toLocalDate(now);
        const pickupTime = now.toTimeString().substring(0, 5);
        now.setDate(now.getDate() + 1);
        const dropDate = toLocalDate(now);
        const dropTime = pickupTime;

        return {
            pickupLocation: searchParams?.pickupLocation
                || pickupLocations.find(l => l.status === 'Live' || l.status === 'active')?.name
                || 'Central Bangalore',
            pickupDate: searchParams?.pickupDate || pickupDate,
            pickupTime: searchParams?.pickupTime || pickupTime,
            dropDate: searchParams?.dropDate || dropDate,
            dropTime: searchParams?.dropTime || dropTime,
            city: searchParams?.city || 'Bangalore',
        };
    };

    const [currentSearchParams, setCurrentSearchParams] = useState<SearchParams>(getDefaultSearchParams());
    const [addons, setAddons] = useState({ helmet: false, insurance: false });
    const [isLocating, setIsLocating] = useState(false);
    const [locationError, setLocationError] = useState('');

    // Only hubs where service is currently available
    const locationOptions = useMemo(
        () => pickupLocations.filter(l => l.status === 'Live' || l.status === 'active').map(l => l.name),
        [pickupLocations]
    );

    const setPickupLocation = (pickupLocation: string) => {
        setLocationError('');
        setCurrentSearchParams(p => ({ ...p, pickupLocation }));
    };

    const useCurrentLocation = () => {
        if (!navigator.geolocation) {
            setLocationError('Location is not supported by this browser.');
            return;
        }
        setIsLocating(true);
        setLocationError('');
        navigator.geolocation.getCurrentPosition(
            async ({ coords }) => {
                const { latitude, longitude } = coords;
                let label = `Current Location (${latitude.toFixed(4)}, ${longitude.toFixed(4)})`;
                try {
                    const res = await fetch(`https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${latitude}&lon=${longitude}&zoom=16`);
                    if (res.ok) {
                        const data = await res.json();
                        const a = data.address || {};
                        const area = a.suburb || a.neighbourhood || a.city_district || a.road;
                        const city = a.city || a.town || a.village || a.state_district;
                        const place = [area, city].filter(Boolean).join(', ');
                        if (place) label = `Current Location – ${place}`;
                    }
                } catch {
                    // keep coordinate label if reverse geocoding fails
                }
                setPickupLocation(label);
                setIsLocating(false);
            },
            (err) => {
                setIsLocating(false);
                setLocationError(err.code === err.PERMISSION_DENIED
                    ? 'Location permission denied. Please choose a hub from the list.'
                    : 'Could not fetch your location. Please choose a hub from the list.');
            },
            { enableHighAccuracy: true, timeout: 10000, maximumAge: 60000 }
        );
    };

    const totalFare = useMemo(() => {
        const result = calculateFare({
            bike,
            pickupDate: currentSearchParams.pickupDate,
            pickupTime: currentSearchParams.pickupTime,
            dropDate: currentSearchParams.dropDate,
            dropTime: currentSearchParams.dropTime,
            addons,
            paymentMode: 'ONLINE'
        });
        return result.totalPayable || result.baseFare;
    }, [bike, currentSearchParams, addons]);

    const isBooked = bike.availability === 'Booked' || ((bike.totalStock ?? 1) > 0 && bike.availableCount !== undefined && bike.availableCount <= 0);
    const isUnavailable = ['Unavailable', 'Maintenance', 'Service', 'In Service', 'Critical Fix', 'Archived'].includes(bike.availability);
    const isBookable = !isBooked && !isUnavailable && bike.availability !== 'Coming Soon' && bike.type === 'Electric';
    const availabilityLabel = isBooked ? 'Booked' : isUnavailable ? 'Not Available' : bike.availability;

    return (
        <Card className="p-7 sticky top-28 border border-[#EAEFF4] shadow-[0_10px_35px_-5px_rgba(0,0,0,0.06)] rounded-3xl bg-white">
            <div className="flex items-center justify-between pb-4 border-b border-[#EAEFF4]">
                <div>
                    <span className="text-[11px] font-bold uppercase tracking-wider text-[#7C8FAC] block">Starting from</span>
                    <div className="flex items-baseline gap-1">
                        <span className="text-2xl font-black text-primary">₹{bike.price.hour}</span>
                        <span className="text-xs font-bold text-[#7C8FAC]">/ hour</span>
                    </div>
                </div>
                <span className={`px-3 py-1 text-xs font-bold rounded-full border ${
                    isBooked
                        ? 'bg-rose-50 text-rose-600 border-rose-200/60'
                        : isUnavailable
                        ? 'bg-slate-100 text-slate-600 border-slate-300/60'
                        : bike.availability === 'Available'
                        ? 'bg-emerald-50 text-emerald-600 border-emerald-200/60'
                        : 'bg-amber-50 text-amber-600 border-amber-200/60'
                }`}>
                    {availabilityLabel}
                </span>
            </div>

            <div className="space-y-4 my-6">
                <div>
                    <div className="flex items-center justify-between mb-1.5">
                        <label htmlFor="pickup-location" className="block text-xs font-bold uppercase tracking-wider text-[#7C8FAC]">Pickup Location</label>
                        <button
                            type="button"
                            onClick={useCurrentLocation}
                            disabled={isLocating}
                            className="text-[11px] font-bold text-primary hover:underline disabled:opacity-60"
                        >
                            {isLocating ? 'Locating…' : '◎ Use current location'}
                        </button>
                    </div>
                    <select
                        id="pickup-location"
                        value={currentSearchParams.pickupLocation}
                        onChange={(e) => setPickupLocation(e.target.value)}
                        className="w-full p-3 bg-[#F8FAFC] border border-[#EAEFF4] rounded-xl text-xs font-bold text-[#2A3547] focus:outline-none focus:ring-2 focus:ring-primary/30 cursor-pointer"
                    >
                        {!locationOptions.includes(currentSearchParams.pickupLocation) && (
                            <option value={currentSearchParams.pickupLocation}>📍 {currentSearchParams.pickupLocation}</option>
                        )}
                        {locationOptions.map(name => (
                            <option key={name} value={name}>📍 {name}</option>
                        ))}
                    </select>
                    {locationError && <p className="text-[11px] text-red-500 mt-1">{locationError}</p>}
                </div>

                <div className="grid grid-cols-2 gap-3">
                    <div>
                        <label className="block text-xs font-bold uppercase tracking-wider text-[#7C8FAC] mb-1.5">Pickup Date</label>
                        <div className="p-3 bg-[#F8FAFC] border border-[#EAEFF4] rounded-xl text-xs font-bold text-[#2A3547] truncate">
                            {currentSearchParams.pickupDate}
                        </div>
                    </div>
                    <div>
                        <label className="block text-xs font-bold uppercase tracking-wider text-[#7C8FAC] mb-1.5">Drop-off Date</label>
                        <div className="p-3 bg-[#F8FAFC] border border-[#EAEFF4] rounded-xl text-xs font-bold text-[#2A3547] truncate">
                            {currentSearchParams.dropDate}
                        </div>
                    </div>
                </div>

                {/* Addons */}
                <div className="pt-3 border-t border-[#EAEFF4] space-y-2">
                    <label className="block text-xs font-bold uppercase tracking-wider text-[#7C8FAC] mb-2">Optional Add-ons</label>
                    <label className="flex items-center justify-between p-3 rounded-xl border border-[#EAEFF4] hover:bg-[#F8FAFC] cursor-pointer transition-colors text-xs font-bold text-[#2A3547]">
                        <div className="flex items-center gap-2">
                            <input 
                                type="checkbox" 
                                checked={addons.helmet} 
                                onChange={(e) => setAddons(a => ({ ...a, helmet: e.target.checked }))}
                                className="w-4 h-4 rounded text-primary focus:ring-primary" 
                            />
                            <span>Extra Sanitized Helmet</span>
                        </div>
                        <span className="text-emerald-600">+₹50</span>
                    </label>

                    <label className="flex items-center justify-between p-3 rounded-xl border border-[#EAEFF4] hover:bg-[#F8FAFC] cursor-pointer transition-colors text-xs font-bold text-[#2A3547]">
                        <div className="flex items-center gap-2">
                            <input 
                                type="checkbox" 
                                checked={addons.insurance} 
                                onChange={(e) => setAddons(a => ({ ...a, insurance: e.target.checked }))}
                                className="w-4 h-4 rounded text-primary focus:ring-primary" 
                            />
                            <span>Damage Protection Plan</span>
                        </div>
                        <span className="text-emerald-600">+₹100</span>
                    </label>
                </div>
                <p className="text-[10px] text-gray-500 mt-2 italic px-1">
                    *Helmet and basic maintenance support included with all bookings.
                </p>
            </div>

            {/* Total Fare & CTA */}
            <div className="pt-4 border-t border-[#EAEFF4]">
                <div className="flex justify-between items-baseline mb-4">
                    <span className="text-xs font-bold text-[#7C8FAC] uppercase tracking-wider">Estimated Total</span>
                    <span className="text-2xl font-black text-[#2A3547]">₹{Math.round(totalFare)}</span>
                </div>

                <button
                    disabled={!isBookable}
                    onClick={() => onBookNow(bike, currentSearchParams, addons, totalFare)}
                    className="w-full bg-primary hover:bg-primary-dark text-white font-bold text-xs py-4 rounded-full shadow-md hover:shadow-lg transition-all flex items-center justify-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
                >
                    <span>{isBooked ? 'Currently Booked' : isUnavailable ? 'Not Available' : !isBookable ? 'Coming Soon' : 'Proceed to Booking'}</span>
                    {isBookable && <span>→</span>}
                </button>
                <p className="text-[11px] text-[#7C8FAC] text-center mt-3">
                    Refundable deposit of ₹{getDeposit(bike)} collected at pickup.
                </p>
            </div>
        </Card>
    );
};

const BikeDetailPage: React.FC<BikeDetailPageProps> = ({ bike, allBikes, searchParams, pickupLocations = defaultPickupLocations, onBack, onBookNow, onSelectBike }) => {
    const [isInfoOpen, setIsInfoOpen] = useState(false);
    const closeInfo = useCallback(() => setIsInfoOpen(false), []);
    const similarBikes = useMemo(() => {
        return allBikes.filter(b => b.type === bike.type && b.id !== bike.id).slice(0, 3);
    }, [allBikes, bike]);

    return (
        <div className="bg-[#F4F7FB] min-h-screen py-10 md:py-16">
            <div className="container mx-auto px-4 sm:px-6 lg:px-8">
                {searchParams && (
                    <button 
                        onClick={onBack} 
                        className="inline-flex items-center gap-2 text-xs font-bold text-primary bg-white px-4 py-2 rounded-full border border-[#EAEFF4] shadow-xs mb-8 hover:bg-primary hover:text-white transition-all"
                    >
                        <span>←</span> Back to Vehicle Fleet
                    </button>
                )}

                <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10">
                    {/* Left Column: Gallery & Specs */}
                    <div className="lg:col-span-8 space-y-8">
                        <ImageCarousel images={bike.images} bikeName={bike.name} onShowInfo={() => setIsInfoOpen(true)} />

                        <div>
                            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-primary/10 text-primary text-xs font-bold mb-3 border border-primary/20">
                                <span>{bike.type} Mobility</span>
                            </div>
                            <h1 className="text-2xl sm:text-4xl font-black text-[#2A3547]">{bike.name}</h1>
                            <p className="text-sm text-[#7C8FAC] mt-1 font-medium">
                                {bike.type === 'Gear' ? "A timeless performance machine built for the open highway." : "A high-efficiency smart companion for effortless urban commuting."}
                            </p>
                        </div>

                    </div>

                    {/* Right Column: Booking Card */}
                    <div className="lg:col-span-4">
                        <BookingWidget bike={bike} searchParams={searchParams} pickupLocations={pickupLocations} onBookNow={onBookNow} />
                    </div>
                </div>

                {/* Similar Vehicles Grid */}
                {similarBikes.length > 0 && (
                    <div className="mt-20 pt-12 border-t border-[#EAEFF4]">
                        <div className="text-center mb-10">
                            <span className="text-[11px] font-bold uppercase tracking-wider text-primary block mb-1">More Options</span>
                            <h2 className="text-2xl font-extrabold text-[#2A3547]">You Might Also Like</h2>
                        </div>
                        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                            {similarBikes.map(b => (
                                <BikeCard key={b.id} bike={b} onSelectBike={onSelectBike} />
                            ))}
                        </div>
                    </div>
                )}
            </div>
            {isInfoOpen && <BikeInfoDialog bike={bike} onClose={closeInfo} />}
        </div>
    );
};

export default BikeDetailPage;
