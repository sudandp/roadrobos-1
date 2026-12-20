import React, { useState } from 'react';
import { type PickupLocation, type SiteContent } from '../types';
import { buildHubDirectionsUrl } from '../constants';

interface LocationsProps {
    pickupLocations: PickupLocation[];
    siteContent?: SiteContent;
}

const hubDetails: Record<string, { landmark: string; bikesReady: number; hasEvSwap: boolean; metroDistance: string }> = {
    'Babusapalya': { landmark: 'Near Outer Ring Road & Kalyan Nagar Junction', bikesReady: 12, hasEvSwap: true, metroDistance: '8 mins from Swami Vivekananda Metro' },
    'Shivajinagar': { landmark: 'Near Commercial Street & Russell Market', bikesReady: 8, hasEvSwap: true, metroDistance: '5 mins from MG Road Metro' },
    'Jayanagar': { landmark: '4th Block, near Cool Joint & 10th Main', bikesReady: 15, hasEvSwap: true, metroDistance: '3 mins from Jayanagar Metro (Green Line)' },
    'Koramangala': { landmark: '5th Block, near Sony World Signal', bikesReady: 18, hasEvSwap: true, metroDistance: '10 mins from Trinity Metro' },
    'Ejipura': { landmark: 'Inner Ring Road, near Embassy GolfLinks (EGL)', bikesReady: 10, hasEvSwap: true, metroDistance: '7 mins from Indiranagar Metro' },
    'Kanakapura Road': { landmark: 'Near Metro Cash & Carry & Judicial Layout', bikesReady: 6, hasEvSwap: false, metroDistance: '4 mins from Yelachenahalli Metro' },
};

const Locations: React.FC<LocationsProps> = ({ pickupLocations, siteContent }) => {
    const [activeFilter, setActiveFilter] = useState<'All' | 'Live' | 'EV'>('All');
    const [selectedHub, setSelectedHub] = useState<string | null>(null);

    const filteredLocations = pickupLocations.filter(loc => {
        const isLive = loc.status === 'Live' || loc.status === 'active';
        if (activeFilter === 'Live') return isLive;
        if (activeFilter === 'EV') return hubDetails[loc.name]?.hasEvSwap;
        return true;
    });

    return (
        <section className="py-24 bg-[#F8FAFC] relative overflow-hidden font-sans border-t border-slate-200/60">
            {/* Background Ambient Orbs */}
            <div className="absolute top-10 left-1/4 w-96 h-96 bg-primary/5 rounded-full blur-3xl pointer-events-none"></div>
            <div className="absolute bottom-10 right-1/4 w-96 h-96 bg-cyan/5 rounded-full blur-3xl pointer-events-none"></div>

            <div className="container mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
                
                {/* Section Header */}
                <div className="text-center max-w-3xl mx-auto mb-12">
                    <span className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full text-xs font-bold bg-primary/10 text-primary border border-primary/20 mb-3 shadow-2xs">
                        <span className="w-2 h-2 rounded-full bg-emerald-500 animate-ping"></span>
                        <span>BANGALORE MOBILITY NETWORK</span>
                    </span>
                    <h2 className="text-2xl sm:text-3xl lg:text-4xl font-extrabold text-[#2A3547] tracking-tight font-heading">
                        Pickup & Drop-off Hubs
                    </h2>
                    <p className="mt-3 text-sm sm:text-base text-[#7C8FAC] font-medium max-w-2xl mx-auto">
                        Conveniently located stations across key tech corridors, metro interchanges, and city center hotspots for instant pickup and returns.
                    </p>

                    {/* Filter Tabs */}
                    <div className="flex items-center justify-center gap-2 mt-6 flex-wrap">
                        <button
                            onClick={() => setActiveFilter('All')}
                            className={`px-4 py-1.5 rounded-full text-xs font-bold transition-all ${
                                activeFilter === 'All'
                                    ? 'bg-primary text-white shadow-sm'
                                    : 'bg-white text-slate-600 hover:bg-slate-100 border border-slate-200'
                            }`}
                        >
                            All Hubs ({pickupLocations.length})
                        </button>
                        <button
                            onClick={() => setActiveFilter('Live')}
                            className={`px-4 py-1.5 rounded-full text-xs font-bold transition-all ${
                                activeFilter === 'Live'
                                    ? 'bg-emerald-700 text-white shadow-sm'
                                    : 'bg-white text-slate-600 hover:bg-slate-100 border border-slate-200'
                            }`}
                        >
                            ● Live Ready Now
                        </button>
                        <button
                            onClick={() => setActiveFilter('EV')}
                            className={`px-4 py-1.5 rounded-full text-xs font-bold transition-all ${
                                activeFilter === 'EV'
                                    ? 'bg-cyan-700 text-white shadow-sm'
                                    : 'bg-white text-slate-600 hover:bg-slate-100 border border-slate-200'
                            }`}
                        >
                            ⚡ Fast EV Swap Stations
                        </button>
                    </div>
                </div>

                {/* Interactive Station Hubs Grid */}
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 max-w-6xl mx-auto">
                    {filteredLocations.map(location => {
                        const meta = hubDetails[location.name] || {
                            landmark: 'Bangalore Prime Hub Station',
                            bikesReady: 10,
                            hasEvSwap: true,
                            metroDistance: '5 mins from nearest metro'
                        };
                        const isLive = location.status === 'Live' || location.status === 'active';
                        const displayStatus = location.status === 'active' ? 'Live' : location.status === 'busy' ? 'Upcoming' : location.status === 'unavailable' ? 'Under Construction' : location.status;

                        return (
                            <div
                                key={location.name}
                                onClick={() => setSelectedHub(location.name)}
                                className={`bg-white rounded-2xl p-6 border transition-all duration-300 transform hover:-translate-y-1.5 cursor-pointer flex flex-col justify-between ${
                                    selectedHub === location.name
                                        ? 'border-primary ring-2 ring-primary/20 shadow-lg'
                                        : 'border-[#EAEFF4] shadow-[0_4px_20px_rgb(0,0,0,0.04)] hover:shadow-xl hover:border-emerald-500/40'
                                }`}
                            >
                                <div>
                                    {/* Top status bar */}
                                    <div className="flex items-center justify-between mb-4">
                                        <div className="flex items-center gap-2">
                                            <div className="w-8 h-8 rounded-xl bg-emerald-50 text-primary flex items-center justify-center font-bold text-sm border border-emerald-200/60">
                                                📍
                                            </div>
                                            <h3 className="text-base font-extrabold text-[#2A3547] tracking-tight">
                                                {location.name}
                                            </h3>
                                        </div>

                                        <span className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-extrabold uppercase tracking-wider ${
                                            isLive
                                                ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                                                : 'bg-amber-50 text-amber-700 border border-amber-200'
                                        }`}>
                                            <span className={`w-1.5 h-1.5 rounded-full ${isLive ? 'bg-emerald-500 animate-pulse' : 'bg-amber-500'}`}></span>
                                            <span>{displayStatus}</span>
                                        </span>
                                    </div>

                                    {/* Landmark & Distance */}
                                    <p className="text-xs text-slate-500 font-medium leading-relaxed mb-3">
                                        {meta.landmark}
                                    </p>

                                    {/* Feature Pills */}
                                    <div className="space-y-1.5 mb-4 text-[11px] font-semibold text-slate-600">
                                        <div className="flex items-center gap-1.5 text-emerald-800 bg-emerald-50/80 px-2.5 py-1 rounded-lg">
                                            <span>🛵</span>
                                            <span><strong>{meta.bikesReady}+ Bikes</strong> ready for instant unlock</span>
                                        </div>
                                        <div className="flex items-center gap-1.5 text-slate-600 bg-slate-50 px-2.5 py-1 rounded-lg">
                                            <span>🚇</span>
                                            <span>{meta.metroDistance}</span>
                                        </div>
                                        {meta.hasEvSwap && (
                                             <div className="flex items-center gap-1.5 text-cyan-800 bg-cyan-50/80 px-2.5 py-1 rounded-lg">
                                                <span>⚡</span>
                                                <span>Smart EV Battery Swapping Available</span>
                                            </div>
                                        )}
                                    </div>
                                </div>

                                {/* Action Buttons */}
                                <div className="pt-3 border-t border-slate-100 flex items-center justify-between text-xs">
                                    <a
                                        href={buildHubDirectionsUrl(siteContent, location.name, typeof navigator !== 'undefined' && /iPad|iPhone|iPod/.test(navigator.userAgent || ''))}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        onClick={(e) => e.stopPropagation()}
                                        className="text-slate-500 hover:text-primary font-bold flex items-center gap-1 transition-colors"
                                    >
                                        <span>Directions</span>
                                        <span>↗</span>
                                    </a>

                                    <a
                                        href="/#fleet"
                                        className="text-primary font-extrabold hover:underline flex items-center gap-1"
                                    >
                                        <span>Select Hub</span>
                                        <span>→</span>
                                    </a>
                                </div>
                            </div>
                        );
                    })}
                </div>

                {/* Bottom Hub Summary Box */}
                <div className="mt-12 text-center">
                    <p className="text-xs text-slate-500 font-medium">
                        Need doorstep delivery to your exact hotel, PG, or apartment?{' '}
                        <a href="/#fleet" className="text-primary font-bold hover:underline">
                            Choose Doorstep Delivery during checkout →
                        </a>
                    </p>
                </div>

            </div>

        </section>
    );
};

export default React.memo(Locations);
