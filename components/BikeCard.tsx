import React, { useState } from 'react';
import { type Bike, type BikeSlot } from '../types';
import { getDeposit } from '../src/utils/pricing';

interface BikeCardProps {
    bike: Bike;
    onSelectBike: (bike: Bike) => void;
    /** Free units for the customer's hub and time window (from the server). */
    slot?: BikeSlot;
}

const BikeCard: React.FC<BikeCardProps> = ({ bike, onSelectBike, slot }) => {
    const [isImageLoaded, setIsImageLoaded] = useState(false);
    const [selectedImageIndex, setSelectedImageIndex] = useState(0);

    const displayImage = bike.images[selectedImageIndex] || bike.images[0];

    const isElectric = bike.type === 'Electric';
    const isSuperbike = bike.type === 'Superbike';
    const isBooked = slot ? slot.available <= 0 : bike.availability === 'Booked';
    const isUnavailable = ['Unavailable', 'Maintenance', 'Service', 'In Service', 'Critical Fix', 'Archived'].includes(bike.availability);
    const isComingSoon = bike.availability === 'Coming Soon' || !isElectric;
    const canBook = !isBooked && !isUnavailable && !isComingSoon;

    const statusBadgeText = isComingSoon && !isUnavailable
        ? 'Coming Soon'
        : isBooked
        ? (slot && slot.units === 0 ? 'Not Available' : 'Booked')
        : isUnavailable
        ? 'Not Available'
        : canBook && slot
        ? `${slot.available} available`
        : bike.availability;

    const statusBadgeClass = isBooked
        ? 'bg-rose-50/95 text-rose-700 border-rose-300'
        : isUnavailable
        ? 'bg-slate-100/95 text-slate-600 border-slate-300'
        : bike.availability === 'Available'
        ? 'bg-white/90 text-emerald-700 border-emerald-300'
        : bike.availability === 'Limited'
        ? 'bg-white/90 text-amber-700 border-amber-300'
        : 'bg-white/90 text-slate-500 border-slate-300';

    const statusDotClass = isBooked
        ? 'bg-rose-500'
        : isUnavailable
        ? 'bg-slate-400'
        : bike.availability === 'Available'
        ? 'bg-emerald-500 animate-pulse'
        : 'bg-amber-500';

    return (
        <div className="bg-white rounded-3xl border border-[#EAEFF4] shadow-[0_8px_30px_rgb(0,0,0,0.05)] hover:shadow-[0_20px_45px_rgba(8,76,62,0.12)] hover:border-emerald-500/30 transition-all duration-300 transform hover:-translate-y-2 flex flex-col justify-between overflow-hidden group">
            
            {/* Top Image Stage */}
            <div>
                <div className="h-56 relative flex items-center justify-center p-6 bg-gradient-to-b from-[#F8FAFC] via-[#F4F7FB] to-[#EEF2F6] overflow-hidden">
                    
                    {/* Background Radial Spotlight */}
                    <div className="absolute inset-0 bg-[radial-gradient(circle_at_50%_70%,rgba(16,185,129,0.12)_0%,transparent_70%)] pointer-events-none"></div>

                    {/* Top Left: Category Badge */}
                    <div className="absolute top-3.5 left-3.5 z-10">
                        <span className={`inline-flex items-center gap-1 px-3 py-1 text-[10px] font-extrabold uppercase tracking-wider rounded-full shadow-2xs ${
                            isElectric
                                ? 'bg-emerald-600 text-white'
                                : isSuperbike
                                ? 'bg-indigo-600 text-white'
                                : 'bg-slate-800 text-white'
                        }`}>
                            {isElectric ? '⚡ Electric' : isSuperbike ? '🏍️ Superbike' : '🛵 ' + bike.type}
                        </span>
                    </div>

                    {/* Top Right: Availability Badge */}
                    <div className="absolute top-3.5 right-3.5 z-10">
                        <span className={`inline-flex items-center gap-1.5 px-3 py-1 text-[10px] font-extrabold rounded-full border backdrop-blur-xs shadow-2xs ${statusBadgeClass}`}>
                            <span className={`w-1.5 h-1.5 rounded-full ${statusDotClass}`}></span>
                            <span>{statusBadgeText}</span>
                        </span>
                    </div>

                    {/* Bike Image */}
                    <img
                        src={displayImage}
                        alt={`${bike.name} rental`}
                        className={`max-h-[175px] w-auto object-contain transition-all duration-500 group-hover:scale-110 drop-shadow-[0_12px_20px_rgba(0,0,0,0.15)] ${isImageLoaded ? 'opacity-100 scale-100' : 'opacity-0 scale-95'}`}
                        onLoad={() => setIsImageLoaded(true)}
                    />
                </div>

                {/* Color Variants Swatches */}
                {bike.colorVariants && bike.colorVariants.length > 0 && (
                    <div className="px-6 pt-3 pb-0 flex items-center justify-between border-b border-slate-100/80">
                        <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                            Colors ({bike.colorVariants.length})
                        </span>
                        <div className="flex gap-1.5 py-1.5">
                            {bike.colorVariants.map((variant) => (
                                <button
                                    key={variant.imageIndex}
                                    onClick={() => setSelectedImageIndex(variant.imageIndex)}
                                    className={`w-4 h-4 rounded-full border-2 transition-all hover:scale-125 ${
                                        selectedImageIndex === variant.imageIndex
                                            ? 'border-primary ring-2 ring-primary/40 ring-offset-1 scale-110'
                                            : 'border-slate-300 hover:border-slate-400'
                                    }`}
                                    style={{
                                        background: `linear-gradient(135deg, hsl(${variant.imageIndex * 35}, 75%, 55%), hsl(${variant.imageIndex * 35 + 40}, 75%, 45%))`
                                    }}
                                    title={variant.colorName}
                                    aria-label={`Select ${variant.colorName}`}
                                />
                            ))}
                        </div>
                    </div>
                )}

                {/* Content & Specs */}
                <div className="p-6 pb-0">
                    <div className="flex items-start justify-between gap-2">
                        <div>
                            <h3 className="text-lg font-extrabold text-[#2A3547] group-hover:text-primary transition-colors tracking-tight">
                                {bike.name}
                            </h3>
                            <div className="flex items-center gap-1.5 mt-1.5 flex-wrap">
                                <span className="text-[11px] font-semibold text-slate-600 bg-slate-100 px-2.5 py-0.5 rounded-md">
                                    {bike.specs.cc}
                                </span>
                                <span className="text-[11px] font-semibold text-slate-600 bg-slate-100 px-2.5 py-0.5 rounded-md">
                                    {bike.specs.transmission}
                                </span>
                            </div>
                        </div>
                    </div>

                    {/* Pricing Grid */}
                    <div className="mt-4 pt-3.5 border-t border-slate-100 flex items-end justify-between">
                        <div>
                            <div className="flex items-baseline gap-1">
                                <span className="text-primary font-black text-2xl tracking-tight leading-none">
                                    ₹{bike.price.hour}
                                </span>
                                <span className="text-xs font-bold text-slate-400">/hr</span>
                            </div>
                            <span className="text-[11px] font-semibold text-slate-500 block mt-0.5">
                                ₹{bike.price.day} per full day
                            </span>
                        </div>

                        <div className="text-right">
                            <span className="text-[10px] font-bold text-slate-400 block uppercase tracking-wider">
                                Refundable Deposit
                            </span>
                            <span className="text-xs font-bold text-slate-800 bg-slate-100 px-2 py-0.5 rounded-md inline-block mt-0.5">
                                ₹{getDeposit(bike)}
                            </span>
                        </div>
                    </div>
                </div>
            </div>

            {/* Action CTA Button */}
            <div className="p-6 pt-5">
                <button
                    onClick={() => { if (canBook) onSelectBike(bike); }}
                    disabled={!canBook}
                    aria-label={`View details for ${bike.name}`}
                    className={`w-full font-bold text-xs py-3.5 px-4 rounded-xl transition-all flex items-center justify-center gap-2 group/btn active:scale-[0.99] ${
                        canBook
                            ? 'bg-[#084C3E] hover:bg-[#05362B] text-white shadow-md shadow-primary/20 hover:shadow-lg hover:shadow-primary/30'
                            : isBooked
                            ? 'bg-rose-50 text-rose-600 border border-rose-200 cursor-not-allowed'
                            : 'bg-slate-200 text-slate-500 cursor-not-allowed'
                    }`}
                >
                    <span>{isBooked ? 'Booked' : isUnavailable ? 'Not Available' : isComingSoon ? 'Coming Soon' : 'View Details & Book'}</span>
                    {canBook && <span className="group-hover/btn:translate-x-1 transition-transform">→</span>}
                </button>
            </div>

        </div>
    );
};

export default React.memo(BikeCard);