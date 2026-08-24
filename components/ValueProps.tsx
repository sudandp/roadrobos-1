import React from 'react';
import { CurrencyRupeeIcon, LocationMarkerIcon, ShieldCheckIcon, SupportIcon } from './icons/Icons';

const valueProps = [
  {
    icon: <CurrencyRupeeIcon className="h-7 w-7 text-emerald-600" />,
    title: 'Affordable Rates',
    tag: 'Starting ₹25/hr',
    description: 'Transparent hourly, daily, and monthly pricing with zero hidden charges and flexible extensions.',
    accent: 'from-emerald-500/10 to-teal-500/5',
    borderHover: 'hover:border-emerald-500/40',
    iconBg: 'bg-emerald-50 text-emerald-600 border border-emerald-200/60',
  },
  {
    icon: <LocationMarkerIcon className="h-7 w-7 text-emerald-600" />,
    title: 'Doorstep Delivery',
    tag: 'Anywhere in Bangalore',
    description: 'Get your sanitized bike delivered right to your home, office, or airport terminal in minutes.',
    accent: 'from-cyan-500/10 to-blue-500/5',
    borderHover: 'hover:border-cyan-500/40',
    iconBg: 'bg-cyan-50 text-cyan-600 border border-cyan-200/60',
  },
  {
    icon: <ShieldCheckIcon className="h-7 w-7 text-emerald-600" />,
    title: 'Verified & Insured',
    tag: '100% Inspected',
    description: 'Every two-wheeler undergoes a 25-point safety inspection with comprehensive insurance included.',
    accent: 'from-indigo-500/10 to-purple-500/5',
    borderHover: 'hover:border-indigo-500/40',
    iconBg: 'bg-indigo-50 text-indigo-600 border border-indigo-200/60',
  },
  {
    icon: <SupportIcon className="h-7 w-7 text-emerald-600" />,
    title: '24/7 Road Support',
    tag: 'Round-the-Clock RSA',
    description: 'Ride with total confidence. Instant roadside assistance, free helmet, and live support whenever you need.',
    accent: 'from-amber-500/10 to-orange-500/5',
    borderHover: 'hover:border-amber-500/40',
    iconBg: 'bg-amber-50 text-amber-600 border border-amber-200/60',
  },
];

const ValueProps: React.FC = () => {
  return (
    <section className="py-20 bg-gradient-to-b from-[#FAF7F2] to-white relative overflow-hidden font-sans">
      {/* Soft Ambient Background Elements */}
      <div className="absolute top-1/2 left-0 w-72 h-72 bg-emerald-500/5 rounded-full blur-3xl pointer-events-none -translate-y-1/2"></div>
      <div className="absolute top-1/2 right-0 w-72 h-72 bg-cyan-500/5 rounded-full blur-3xl pointer-events-none -translate-y-1/2"></div>

      <div className="container mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
        
        {/* Section Header */}
        <div className="text-center max-w-3xl mx-auto mb-14">
          <span className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full text-xs font-bold bg-primary/10 text-primary border border-primary/20 mb-3 shadow-2xs">
            <span className="w-2 h-2 rounded-full bg-primary animate-pulse"></span>
            <span>WHY RIDE WITH ROAD ROBO'S</span>
          </span>
          <h2 className="text-2xl sm:text-3xl lg:text-4xl font-extrabold text-[#2A3547] tracking-tight font-heading">
            Tier-1 Two-Wheeler Mobility Experience
          </h2>
          <p className="mt-3 text-sm sm:text-base text-[#7C8FAC] font-medium max-w-2xl mx-auto">
            Engineered for urban commuters, students, and weekend road trippers with instant digital bookings.
          </p>
        </div>

        {/* 4 Value Prop Cards Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 lg:gap-8">
          {valueProps.map((prop, index) => (
            <div
              key={index}
              className={`bg-white rounded-2xl p-7 border border-[#EAEFF4] shadow-[0_8px_30px_rgb(0,0,0,0.04)] hover:shadow-[0_20px_40px_rgba(8,76,62,0.1)] ${prop.borderHover} transition-all duration-300 transform hover:-translate-y-2 flex flex-col justify-between group relative overflow-hidden`}
            >
              {/* Subtle top accent bar */}
              <div className={`absolute top-0 left-0 right-0 h-1 bg-gradient-to-r ${prop.accent} opacity-0 group-hover:opacity-100 transition-opacity duration-300`}></div>

              <div>
                <div className="flex items-center justify-between mb-5">
                  <div className={`w-14 h-14 rounded-2xl flex items-center justify-center shadow-xs group-hover:scale-110 transition-transform duration-300 ${prop.iconBg}`}>
                    {prop.icon}
                  </div>
                  <span className="text-[10px] font-extrabold tracking-wider uppercase text-emerald-700 bg-emerald-50 px-2.5 py-1 rounded-full border border-emerald-200/50">
                    {prop.tag}
                  </span>
                </div>

                <h3 className="text-lg font-extrabold text-[#2A3547] tracking-tight group-hover:text-primary transition-colors">
                  {prop.title}
                </h3>
                <p className="text-xs sm:text-[13px] text-[#7C8FAC] leading-relaxed mt-2 font-medium">
                  {prop.description}
                </p>
              </div>

              {/* Bottom Feature Pill */}
              <div className="mt-6 pt-4 border-t border-slate-100 flex items-center text-xs font-bold text-primary group-hover:translate-x-1 transition-transform">
                <span>Learn more</span>
                <span className="ml-1.5 text-xs">→</span>
              </div>
            </div>
          ))}
        </div>

      </div>
    </section>
  );
};

export default React.memo(ValueProps);