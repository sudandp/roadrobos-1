import React, { useState, useMemo } from 'react';
import { type Bike, type SearchParams, type PickupLocation } from '../types';
import { pickupLocations as defaultPickupLocations } from '../constants';
import BikeCard from './BikeCard';
import { ChevronLeftIcon, ChevronRightIcon, ShieldCheckIcon, SupportIcon, CogIcon } from './icons/Icons';
import Card from './Card';
import { useBikeAvailability, slotForGroup } from '../src/hooks/useBikeAvailability';
import { calculateFare, getDeposit, getWeekendRate, WEEKEND_SURGE_RATE } from '../src/utils/pricing';

interface BikeDetailPageProps {
    bike: Bike;
    allBikes: Bike[];
    searchParams: SearchParams | null;
    pickupLocations?: PickupLocation[];
    onBack: () => void;
    onBookNow: (bike: Bike, searchParams: SearchParams, addons: { helmet: boolean; insurance: boolean; }, totalFare: number) => void;
    onSelectBike: (bike: Bike) => void;
}

const ImageCarousel: React.FC<{ images: string[], bikeName: string }> = ({ images, bikeName }) => {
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

    const slots = useBikeAvailability(currentSearchParams, bike);
    const slot = slots?.[bike.id];
    const isBooked = slot ? slot.available <= 0 : bike.availability === 'Booked';
    const isUnavailable = ['Unavailable', 'Maintenance', 'Service', 'In Service', 'Critical Fix', 'Archived'].includes(bike.availability);
    const isBookable = !isBooked && !isUnavailable && bike.availability !== 'Coming Soon' && bike.type === 'Electric';
    const availabilityLabel = isBooked
        ? (slot && slot.units === 0 ? 'Not at this hub' : 'Booked for this time')
        : isUnavailable ? 'Not Available'
        : isBookable && slot ? `${slot.available} available` : bike.availability;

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
                    <span>{isBooked ? (slot && slot.units === 0 ? 'Not available at this hub' : 'Booked for this time') : isUnavailable ? 'Not Available' : !isBookable ? 'Coming Soon' : 'Proceed to Booking'}</span>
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
    const similarSlots = useBikeAvailability(searchParams, allBikes);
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
                        <ImageCarousel images={bike.images} bikeName={bike.name} />

                        <div>
                            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-primary/10 text-primary text-xs font-bold mb-3 border border-primary/20">
                                <span>{bike.type} Mobility</span>
                            </div>
                            <h1 className="text-2xl sm:text-4xl font-black text-[#2A3547]">{bike.name}</h1>
                            <p className="text-sm text-[#7C8FAC] mt-1 font-medium">
                                {bike.type === 'Gear' ? "A timeless performance machine built for the open highway." : "A high-efficiency smart companion for effortless urban commuting."}
                            </p>
                        </div>

                        {/* Specs & Pricing Cards */}
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                            <Card className="p-6">
                                <div className="flex items-center gap-2.5 mb-4 pb-3 border-b border-[#EAEFF4]">
                                    <div className="w-8 h-8 rounded-lg bg-primary/10 text-primary flex items-center justify-center">
                                        <CogIcon className="w-5 h-5" />
                                    </div>
                                    <h3 className="text-sm font-extrabold text-[#2A3547]">Vehicle Specifications</h3>
                                </div>
                                <ul className="space-y-3 text-xs">
                                    <li className="flex justify-between py-1 border-b border-[#EAEFF4]/50"><span className="text-[#7C8FAC]">Displacement / Motor:</span><span className="font-bold text-[#2A3547]">{bike.specs.cc}</span></li>
                                    <li className="flex justify-between py-1 border-b border-[#EAEFF4]/50"><span className="text-[#7C8FAC]">Transmission:</span><span className="font-bold text-[#2A3547]">{bike.specs.transmission}</span></li>
                                    <li className="flex justify-between py-1 border-b border-[#EAEFF4]/50"><span className="text-[#7C8FAC]">Fuel / Power:</span><span className="font-bold text-[#2A3547]">{bike.type === 'Electric' ? '100% Electric Battery' : 'Petrol (4-Stroke)'}</span></li>
                                    <li className="flex justify-between py-1"><span className="text-[#7C8FAC]">Seating Capacity:</span><span className="font-bold text-[#2A3547]">2 Adults</span></li>
                                </ul>
                            </Card>

                            <Card className="p-6">
                                <div className="flex items-center gap-2.5 mb-4 pb-3 border-b border-[#EAEFF4]">
                                    <div className="w-8 h-8 rounded-lg bg-emerald-50 text-emerald-600 flex items-center justify-center font-bold text-sm">
                                        ₹
                                    </div>
                                    <h3 className="text-sm font-extrabold text-[#2A3547]">Flexible Tariff Rates</h3>
                                </div>
                                <ul className="space-y-3 text-xs">
                                    <li className="flex justify-between py-1 border-b border-[#EAEFF4]/50"><span className="text-[#7C8FAC]">Hourly Rate:</span><span className="font-bold text-emerald-600">₹{bike.price.hour}/hr</span></li>
                                    <li className="flex justify-between py-1 border-b border-[#EAEFF4]/50"><span className="text-[#7C8FAC]">Daily Rate:</span><span className="font-bold text-[#2A3547]">₹{bike.price.day}/day</span></li>
                                    <li className="flex justify-between py-1 border-b border-[#EAEFF4]/50"><span className="text-[#7C8FAC]">Weekend (Sat–Sun, +{Math.round(WEEKEND_SURGE_RATE * 100)}%):</span><span className="font-bold text-amber-600">₹{getWeekendRate(bike.price.hour)}/hr · ₹{getWeekendRate(bike.price.day)}/day</span></li>
                                    {bike.price.week > 0 && <li className="flex justify-between py-1 border-b border-[#EAEFF4]/50"><span className="text-[#7C8FAC]">Weekly Rental:</span><span className="font-bold text-[#2A3547]">₹{bike.price.week}/wk</span></li>}
                                    <li className="flex justify-between py-1 border-b border-[#EAEFF4]/50"><span className="text-[#7C8FAC]">Monthly Rental:</span><span className="font-bold text-[#2A3547]">₹{bike.price.month}/mo</span></li>
                                    {(bike.price.quarterly ?? 0) > 0 && <li className="flex justify-between py-1 border-b border-[#EAEFF4]/50"><span className="text-[#7C8FAC]">Quarterly Rental:</span><span className="font-bold text-[#2A3547]">₹{bike.price.quarterly}/qtr</span></li>}
                                    {(bike.price.yearly ?? 0) > 0 && <li className="flex justify-between py-1 border-b border-[#EAEFF4]/50"><span className="text-[#7C8FAC]">Yearly Rental:</span><span className="font-bold text-[#2A3547]">₹{bike.price.yearly}/yr</span></li>}
                                    <li className="flex justify-between py-1"><span className="text-[#7C8FAC]">Security Deposit:</span><span className="font-bold text-indigo-600">₹{getDeposit(bike)} (Refundable)</span></li>
                                </ul>
                            </Card>
                        </div>

                        {/* Trust Assurances */}
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-4">
                            <div className="p-4 rounded-2xl bg-white border border-[#EAEFF4] flex items-center gap-3.5">
                                <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0">
                                    <ShieldCheckIcon className="w-5 h-5" />
                                </div>
                                <div>
                                    <h4 className="text-xs font-bold text-[#2A3547]">100% Insured & Verified</h4>
                                    <p className="text-[11px] text-[#7C8FAC]">Thoroughly inspected before every trip.</p>
                                </div>
                            </div>

                            <div className="p-4 rounded-2xl bg-white border border-[#EAEFF4] flex items-center gap-3.5">
                                <div className="w-10 h-10 rounded-xl bg-cyan-50 text-cyan-600 flex items-center justify-center shrink-0">
                                    <SupportIcon className="w-5 h-5" />
                                </div>
                                <div>
                                    <h4 className="text-xs font-bold text-[#2A3547]">24/7 Road Assistance</h4>
                                    <p className="text-[11px] text-[#7C8FAC]">Dedicated roadside dispatch across the city.</p>
                                </div>
                            </div>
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
                                <BikeCard key={b.id} bike={b} onSelectBike={onSelectBike} slot={slotForGroup(b, allBikes, similarSlots)} />
                            ))}
                        </div>
                    </div>
                )}
            </div>
        </div>
    );
};

export default BikeDetailPage;