import React, { useMemo, useState } from 'react';
import { type Bike } from '../types';

interface RentalCalculatorsProps {
  bikes: Bike[];
  showDeliveryEstimator?: boolean;
}

const RentalCalculators: React.FC<RentalCalculatorsProps> = ({ bikes, showDeliveryEstimator = true }) => {
  const [dailyKm, setDailyKm] = useState(60);
  const [petrolPrice, setPetrolPrice] = useState(102);
  const [mileageKmPerL, setMileageKmPerL] = useState(45);
  const [grossDailyEarnings, setGrossDailyEarnings] = useState(950);
  const [workingDaysPerWeek, setWorkingDaysPerWeek] = useState(6);

  const rates = useMemo(() => {
    const evBikes = bikes.filter(b => b.type === 'Electric');
    const petrolBikes = bikes.filter(b => b.type !== 'Electric');
    const cheapestEv = evBikes.sort((a, b) => a.price.month - b.price.month)[0];
    const cheapestPetrol = petrolBikes.sort((a, b) => a.price.month - b.price.month)[0];
    return {
      evName: cheapestEv?.name || 'EV Scooter',
      evMonth: cheapestEv?.price.month || 0,
      evWeek: cheapestEv?.price.week || 0,
      petrolName: cheapestPetrol?.name || 'Petrol Scooter',
      petrolMonth: cheapestPetrol?.price.month || 0,
      petrolWeek: cheapestPetrol?.price.week || 0,
    };
  }, [bikes]);

  // 26 active riding days/month for transparent user-adjustable comparison
  const activeDaysMonth = Math.round((workingDaysPerWeek / 7) * 30);
  const monthlyPetrolFuel = Math.round(((dailyKm * activeDaysMonth) / Math.max(mileageKmPerL, 1)) * petrolPrice);
  const monthlyEvCharge = Math.round(dailyKm * activeDaysMonth * 0.25); // ~₹0.25/km home charging estimate

  const evTotalMonthly = rates.evMonth + monthlyEvCharge;
  const petrolTotalMonthly = rates.petrolMonth + monthlyPetrolFuel;
  const estimatedMonthlySavings = petrolTotalMonthly - evTotalMonthly;

  const weeklyGross = grossDailyEarnings * workingDaysPerWeek;
  const weeklyEvNet = weeklyGross - rates.evWeek - Math.round(dailyKm * workingDaysPerWeek * 0.25);

  return (
    <section className="grid grid-cols-1 lg:grid-cols-2 gap-6">
      {/* EV vs Petrol Calculator */}
      <div className="bg-white rounded-2xl border border-[#EAEFF4] p-6 shadow-sm space-y-4">
        <div>
          <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-700 bg-emerald-50 px-2.5 py-1 rounded-full">
            Live Tariff Comparison
          </span>
          <h3 className="text-lg font-extrabold text-[#2A3547] mt-2">EV vs Petrol Monthly Cost Calculator</h3>
          <p className="text-xs text-[#7C8FAC]">
            Uses your live fleet monthly rates ({rates.evName}: ₹{rates.evMonth.toLocaleString('en-IN')}/mo vs {rates.petrolName}: ₹{rates.petrolMonth.toLocaleString('en-IN')}/mo) + your daily distance.
          </p>
        </div>

        <div className="grid grid-cols-3 gap-3">
          <label className="block text-xs">
            <span className="font-semibold text-slate-600 block mb-1">Daily km</span>
            <input type="number" min={5} max={250} value={dailyKm} onChange={e => setDailyKm(Math.max(5, Number(e.target.value) || 0))} className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 text-xs font-bold" />
          </label>
          <label className="block text-xs">
            <span className="font-semibold text-slate-600 block mb-1">Petrol ₹/L</span>
            <input type="number" min={50} max={150} value={petrolPrice} onChange={e => setPetrolPrice(Math.max(50, Number(e.target.value) || 0))} className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 text-xs font-bold" />
          </label>
          <label className="block text-xs">
            <span className="font-semibold text-slate-600 block mb-1">Mileage km/L</span>
            <input type="number" min={15} max={80} value={mileageKmPerL} onChange={e => setMileageKmPerL(Math.max(15, Number(e.target.value) || 0))} className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 text-xs font-bold" />
          </label>
        </div>

        <div className="grid grid-cols-2 gap-3 pt-1">
          <div className="rounded-xl bg-emerald-50 border border-emerald-200 p-3.5">
            <p className="text-[11px] font-bold text-emerald-800 uppercase">{rates.evName} (EV)</p>
            <p className="text-lg font-extrabold text-emerald-900 mt-1">₹{evTotalMonthly.toLocaleString('en-IN')}<span className="text-xs font-medium">/mo</span></p>
            <p className="text-[11px] text-emerald-700 mt-0.5">Rent ₹{rates.evMonth.toLocaleString('en-IN')} + ~₹{monthlyEvCharge.toLocaleString('en-IN')} charge</p>
          </div>
          <div className="rounded-xl bg-slate-50 border border-slate-200 p-3.5">
            <p className="text-[11px] font-bold text-slate-600 uppercase">{rates.petrolName} (Petrol)</p>
            <p className="text-lg font-extrabold text-slate-900 mt-1">₹{petrolTotalMonthly.toLocaleString('en-IN')}<span className="text-xs font-medium">/mo</span></p>
            <p className="text-[11px] text-slate-600 mt-0.5">Rent ₹{rates.petrolMonth.toLocaleString('en-IN')} + ~₹{monthlyPetrolFuel.toLocaleString('en-IN')} fuel</p>
          </div>
        </div>

        <p className="text-xs font-bold text-emerald-700">
          {estimatedMonthlySavings > 0
            ? `Estimated monthly savings with EV: ₹${estimatedMonthlySavings.toLocaleString('en-IN')}/month`
            : `Based on your inputs, petrol and EV total monthly costs are within ₹${Math.abs(estimatedMonthlySavings).toLocaleString('en-IN')}/month.`}
        </p>
      </div>

      {/* Delivery Rider Earnings Estimator */}
      {showDeliveryEstimator && (
        <div className="bg-white rounded-2xl border border-[#EAEFF4] p-6 shadow-sm space-y-4">
          <div>
            <span className="text-[10px] font-bold uppercase tracking-wider text-amber-700 bg-amber-50 px-2.5 py-1 rounded-full">
              Interactive Estimator
            </span>
            <h3 className="text-lg font-extrabold text-[#2A3547] mt-2">Delivery Rider Net Take-Home Estimator</h3>
            <p className="text-xs text-[#7C8FAC]">
              Enter your own expected daily payouts to estimate weekly net take-home after {rates.evName} weekly rent (₹{rates.evWeek.toLocaleString('en-IN')}/wk).
            </p>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <label className="block text-xs">
              <span className="font-semibold text-slate-600 block mb-1">Your Est. Daily Earnings (₹)</span>
              <input type="number" min={200} max={5000} step={50} value={grossDailyEarnings} onChange={e => setGrossDailyEarnings(Math.max(0, Number(e.target.value) || 0))} className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 text-xs font-bold" />
            </label>
            <label className="block text-xs">
              <span className="font-semibold text-slate-600 block mb-1">Days / Week</span>
              <input type="number" min={1} max={7} value={workingDaysPerWeek} onChange={e => setWorkingDaysPerWeek(Math.min(7, Math.max(1, Number(e.target.value) || 1)))} className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 text-xs font-bold" />
            </label>
          </div>

          <div className="rounded-xl bg-[#04241C] text-white p-4 flex items-center justify-between gap-4">
            <div>
              <p className="text-[11px] uppercase tracking-wider text-emerald-300 font-bold">Est. Weekly Net (After EV Rent)</p>
              <p className="text-2xl font-extrabold mt-1">₹{weeklyEvNet.toLocaleString('en-IN')}</p>
              <p className="text-[11px] text-slate-300 mt-0.5">Gross ₹{weeklyGross.toLocaleString('en-IN')} − Rent ₹{rates.evWeek.toLocaleString('en-IN')}</p>
            </div>
            <div className="text-right text-[11px] text-emerald-200/80 max-w-[140px]">
              * Based on your entered earnings; actual payouts vary by platform &amp; shift hours.
            </div>
          </div>
        </div>
      )}
    </section>
  );
};

export default RentalCalculators;
