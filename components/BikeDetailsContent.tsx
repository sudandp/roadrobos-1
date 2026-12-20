import React from 'react';
import { type Bike } from '../types';
import { ShieldCheckIcon, SupportIcon, CogIcon } from './icons/Icons';
import Card from './Card';
import { getDeposit, getWeekendRate, WEEKEND_SURGE_RATE } from '../src/utils/pricing';

const DetailRow: React.FC<{ label: string; children: React.ReactNode; valueClassName?: string; last?: boolean }> = ({ label, children, valueClassName = 'text-[#2A3547]', last = false }) => (
    <li className={`flex flex-wrap items-start justify-between gap-x-4 gap-y-1 py-2 ${last ? '' : 'border-b border-[#EAEFF4]/70'}`}>
        <span className="min-w-[8rem] flex-1 text-[#7C8FAC]">{label}</span>
        <span className={`max-w-full break-words text-right font-bold ${valueClassName}`}>{children}</span>
    </li>
);

const BikeDetailsContent: React.FC<{ bike: Bike }> = ({ bike }) => (
    <div className="space-y-8">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-6">
            <Card className="p-5 sm:p-6">
                <div className="flex items-center gap-2.5 mb-4 pb-3 border-b border-[#EAEFF4]">
                    <div className="w-8 h-8 rounded-lg bg-primary/10 text-primary flex items-center justify-center shrink-0">
                        <CogIcon className="w-5 h-5" />
                    </div>
                    <h3 className="text-sm font-extrabold text-[#2A3547]">Vehicle Specifications</h3>
                </div>
                <ul className="text-sm">
                    <DetailRow label="Displacement / Motor:">{bike.specs.cc}</DetailRow>
                    <DetailRow label="Transmission:">{bike.specs.transmission}</DetailRow>
                    <DetailRow label="Fuel / Power:">{bike.type === 'Electric' ? '100% Electric Battery' : 'Petrol (4-Stroke)'}</DetailRow>
                    <DetailRow label="Seating Capacity:" last>2 Adults</DetailRow>
                </ul>
            </Card>

            <Card className="p-5 sm:p-6">
                <div className="flex items-center gap-2.5 mb-4 pb-3 border-b border-[#EAEFF4]">
                    <div className="w-8 h-8 rounded-lg bg-emerald-50 text-emerald-600 flex items-center justify-center font-bold text-sm shrink-0">
                        ₹
                    </div>
                    <h3 className="text-sm font-extrabold text-[#2A3547]">Flexible Tariff Rates</h3>
                </div>
                <ul className="text-sm">
                    <DetailRow label="Hourly Rate:" valueClassName="text-emerald-600">₹{bike.price.hour}/hr</DetailRow>
                    <DetailRow label="Daily Rate:">₹{bike.price.day}/day</DetailRow>
                    <DetailRow label={`Weekend (Sat–Sun, +${Math.round(WEEKEND_SURGE_RATE * 100)}%):`} valueClassName="text-amber-600">
                        ₹{getWeekendRate(bike.price.hour)}/hr · ₹{getWeekendRate(bike.price.day)}/day
                    </DetailRow>
                    {bike.price.week > 0 && <DetailRow label="Weekly Rental:">₹{bike.price.week}/wk</DetailRow>}
                    <DetailRow label="Monthly Rental:">₹{bike.price.month}/mo</DetailRow>
                    {(bike.price.quarterly ?? 0) > 0 && <DetailRow label="Quarterly Rental:">₹{bike.price.quarterly}/qtr</DetailRow>}
                    {(bike.price.yearly ?? 0) > 0 && <DetailRow label="Yearly Rental:">₹{bike.price.yearly}/yr</DetailRow>}
                    <DetailRow label="Security Deposit:" valueClassName="text-indigo-600" last>₹{getDeposit(bike)} (Refundable)</DetailRow>
                </ul>
            </Card>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-4">
            <div className="p-4 rounded-2xl bg-white border border-[#EAEFF4] flex items-center gap-3.5">
                <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0">
                    <ShieldCheckIcon className="w-5 h-5" />
                </div>
                <div>
                    <h4 className="text-sm font-bold text-[#2A3547]">100% Insured &amp; Verified</h4>
                    <p className="text-xs text-[#7C8FAC]">Thoroughly inspected before every trip.</p>
                </div>
            </div>

            <div className="p-4 rounded-2xl bg-white border border-[#EAEFF4] flex items-center gap-3.5">
                <div className="w-10 h-10 rounded-xl bg-cyan-50 text-cyan-600 flex items-center justify-center shrink-0">
                    <SupportIcon className="w-5 h-5" />
                </div>
                <div>
                    <h4 className="text-sm font-bold text-[#2A3547]">24/7 Road Assistance</h4>
                    <p className="text-xs text-[#7C8FAC]">Dedicated roadside dispatch across the city.</p>
                </div>
            </div>
        </div>
    </div>
);

export default BikeDetailsContent;
