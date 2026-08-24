import React, { useState, useEffect, useMemo } from 'react';
import { type Bike } from '../types';
import BikeCard from './BikeCard';

interface FleetPageProps {
    bikes: Bike[];
    onSelectBike: (bike: Bike) => void;
}

const FleetPage: React.FC<FleetPageProps> = ({ bikes, onSelectBike }) => {

    const bikesByCategory = useMemo(() => {
        const categories: (Bike['type'])[] = ['Electric', 'Scooter', 'Gear', 'Superbike'];
        const grouped: { [key in Bike['type']]?: Bike[] } = {};

        for (const bike of bikes) {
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
                />

                {/* Speed Wind Flow Layer */}
                <div className="absolute inset-0 bg-gradient-to-r from-transparent via-white/5 to-transparent animate-wind-flow pointer-events-none"></div>

                {/* Dynamic Contrast Overlay: Fades down when text disappears to reveal full bike artwork */}
                <div
                    className={`absolute inset-0 bg-gradient-to-t from-black/90 via-black/75 to-black/60 transition-opacity duration-1000 ${
                        showHeroText ? 'opacity-100' : 'opacity-20'
                    }`}
                />

                {/* Hero Text Content with smooth Fade-out & Float */}
                <div
                    className={`container mx-auto px-4 sm:px-6 lg:px-8 text-center relative z-10 transition-all duration-700 transform ${
                        showHeroText ? 'opacity-100 translate-y-0 scale-100 pointer-events-auto' : 'opacity-0 -translate-y-4 scale-95 pointer-events-none'
                    }`}
                >
                    <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-black/60 backdrop-blur-md text-emerald-400 border border-emerald-400/40 text-xs font-black uppercase tracking-widest mb-4 shadow-lg">
                        <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse shadow-[0_0_8px_#34d399]"></span>
                        <span className="text-white font-extrabold tracking-wider">100% VERIFIED & SANITIZED FLEET</span>
                    </div>

                    <h1 className="text-3xl sm:text-4xl md:text-5xl lg:text-6xl font-heading font-black uppercase tracking-widest text-white drop-shadow-[0_4px_12px_rgba(0,0,0,0.8)] leading-tight">
                        Our Two-Wheeler Fleet
                    </h1>

                    <p className="mt-4 text-base sm:text-lg md:text-xl text-white font-medium max-w-3xl mx-auto leading-relaxed drop-shadow-[0_2px_8px_rgba(0,0,0,0.8)]">
                        A wide range of bikes to suit every rider's journey. From nimble electric scooters and daily commuter bikes to premium superbikes, find your perfect ride with RoAd RoBo's Bangalore.
                    </p>

                    <div className="mt-8 flex flex-col sm:flex-row justify-center items-center gap-4">
                        <a
                            href="/pricing"
                            className="bg-accent-warm hover:bg-[#ff5722] text-white font-bold py-3.5 px-8 rounded-xl text-base shadow-lg hover:shadow-orange-500/25 transition-all transform hover:-translate-y-0.5 active:translate-y-0"
                        >
                            View Tariffs & Pricing
                        </a>
                        <a
                            href="/deals"
                            className="border-2 border-white/80 hover:border-white text-white font-semibold py-3.5 px-8 rounded-xl text-base bg-white/10 hover:bg-white/20 backdrop-blur-md transition-all flex items-center gap-2 transform hover:-translate-y-0.5"
                        >
                            <span>Explore Deals & Offers</span>
                            <span>→</span>
                        </a>
                    </div>
                </div>

                {/* Corner Toggle Pill */}
                <div className="absolute bottom-4 right-4 z-20">
                    <button
                        onClick={() => {
                            setUserInteracted(true);
                            setShowHeroText(prev => !prev);
                        }}
                        className="px-3.5 py-1.5 rounded-full bg-black/60 hover:bg-black/80 backdrop-blur-md border border-white/20 text-[11px] font-bold text-white shadow-lg transition-all flex items-center gap-1.5 hover:scale-105"
                    >
                        <span>{showHeroText ? '🏍️ View Full Bike' : '📄 Show Info'}</span>
                    </button>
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
                                    <BikeCard key={bike.id} bike={bike} onSelectBike={onSelectBike} />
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
