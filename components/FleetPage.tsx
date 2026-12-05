import React, { useState, useEffect, useMemo } from 'react';
import { type Bike } from '../types';
import BikeCard from './BikeCard';
import { useBikeAvailability, slotForGroup } from '../src/hooks/useBikeAvailability';
import { groupBikesByName } from '../src/utils/bikeUtils';

interface FleetPageProps {
    bikes: Bike[];
    onSelectBike: (bike: Bike) => void;
}

const FleetPage: React.FC<FleetPageProps> = ({ bikes, onSelectBike }) => {
    const slots = useBikeAvailability(null, bikes); // free right now, all hubs

    const bikesByCategory = useMemo(() => {
        const groupedBikes = groupBikesByName(bikes);
        const categories: (Bike['type'])[] = ['Electric', 'Scooter', 'Gear', 'Superbike'];
        const grouped: { [key in Bike['type']]?: Bike[] } = {};

        for (const bike of groupedBikes) {
            if (!grouped[bike.type]) {
                grouped[bike.type] = [];
            }
            grouped[bike.type]!.push(bike);
        }

        return categories.map(category => ({
            name: category,
            bikes: grouped[category] || [],
        })).filter(group => group.bikes.length > 0);

    }, [bikes]);

    const [showHeroText, setShowHeroText] = useState(true);
    const [userInteracted, setUserInteracted] = useState(false);

    useEffect(() => {
        const timer = setTimeout(() => {
            if (!userInteracted) {
                setShowHeroText(false);
            }
        }, 4500);
        return () => clearTimeout(timer);
    }, [userInteracted]);

    return (
        <div className="bg-accent">
            {/* Hero with Riding Illusion Animation & Disappearing Text */}
            <section
                onMouseEnter={() => setShowHeroText(true)}
                onMouseMove={() => setShowHeroText(true)}
                className="relative min-h-[480px] md:min-h-[520px] flex items-center justify-center text-white py-20 overflow-hidden group"
            >
                {/* Animated Moving Background with Riding Illusion */}
                <div
                    className="absolute inset-0 bg-cover bg-center animate-riding-motion"
                    style={{
                        backgroundImage: "url('https://images.unsplash.com/photo-1568772585407-9361f9bf3a87?q=80&w=1920&auto=format&fit=crop')"
                    }}
                ></div>

                {/* Dark Vignette Overlay for Readability */}
                <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/40 to-black/60 pointer-events-none"></div>

                {/* Airflow / Speed Wind Streaks */}
                <div className="absolute inset-0 overflow-hidden pointer-events-none opacity-40">
                    <div className="absolute top-1/4 -left-full w-full h-[2px] bg-gradient-to-r from-transparent via-white/80 to-transparent animate-wind-flow"></div>
                    <div className="absolute top-2/3 -left-full w-3/4 h-[1px] bg-gradient-to-r from-transparent via-emerald-400/80 to-transparent animate-wind-flow" style={{ animationDelay: '2s' }}></div>
                </div>

                {/* Disappearing Floating Text Container */}
                <div
                    className={`container mx-auto px-4 sm:px-6 lg:px-8 text-center relative z-10 transition-all duration-1000 ease-in-out ${
                        showHeroText
                            ? 'opacity-100 translate-y-0 filter blur-0'
                            : 'opacity-0 -translate-y-8 filter blur-sm pointer-events-none'
                    }`}
                >
                    <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-black/40 backdrop-blur-md border border-white/20 text-emerald-400 text-xs font-bold uppercase tracking-widest mb-4 shadow-lg">
                        <span className="w-2 h-2 rounded-full bg-emerald-400 animate-ping"></span>
                        <span>Premium Fleet Selection</span>
                    </div>

                    <h1 className="text-3xl sm:text-4xl md:text-5xl lg:text-6xl font-black uppercase tracking-tight text-white drop-shadow-[0_4px_12px_rgba(0,0,0,0.8)]">
                        Explore Our Two-Wheeler Fleet
                    </h1>

                    <p className="mt-4 text-base sm:text-lg md:text-xl text-slate-200 font-medium max-w-2xl mx-auto leading-relaxed drop-shadow-[0_2px_8px_rgba(0,0,0,0.8)]">
                        From ultra-efficient smart electric scooters to touring superbikes, pick your perfect machine for the Bangalore journey.
                    </p>

                    <div className="mt-8 flex items-center justify-center gap-3">
                        <span className="text-xs text-white/60 font-medium bg-black/30 backdrop-blur-sm px-3 py-1.5 rounded-full border border-white/10">
                            💡 Hover anywhere to reveal fleet highlights
                        </span>
                    </div>
                </div>
            </section>

            <main className="py-16 md:py-20">
                <div className="container mx-auto px-4 sm:px-6 lg:px-8 space-y-16">
                    {bikesByCategory.map(category => (
                        <section key={category.name} id={category.name.toLowerCase()}>
                            <div className="text-left mb-8">
                                <h2 className="text-2xl md:text-3xl font-heading font-extrabold uppercase tracking-widest text-primary">{category.name} Bikes</h2>
                                <p className="mt-2 text-gray-600">
                                    {
                                        category.name === 'Electric' ? 'Eco-friendly and efficient rides for the modern green city.' :
                                            category.name === 'Scooter' ? 'Easy-to-handle scooters perfect for daily commutes.' :
                                                category.name === 'Gear' ? 'Versatile and powerful bikes for city and highway riding.' :
                                                    'High-performance machines for the ultimate thrill.'
                                    }
                                </p>
                            </div>
                            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
                                {category.bikes.map(bike => (
                                    <BikeCard key={bike.id} bike={bike} onSelectBike={onSelectBike} slot={slotForGroup(bike, bikes, slots)} />
                                ))}
                            </div>
                        </section>
                    ))}
                </div>
            </main>
        </div>
    );
};

export default FleetPage;
