import { Bike } from '../../types';

// Customers are shown/charged 50% of the deposit stored on the bike.
export const DEPOSIT_RATE = 0.5;
export const getDeposit = (bike: Pick<Bike, 'deposit'>): number =>
    Math.round((Number(bike.deposit) || 0) * DEPOSIT_RATE);

// Weekend surge: +35% on every rate (hourly → yearly) for rental time falling on Saturday or Sunday.
export const WEEKEND_SURGE_RATE = 0.35;
// Sat–Sun rate for hourly/daily tariffs.
export const getWeekendRate = (rate: number): number => Math.round((Number(rate) || 0) * (1 + WEEKEND_SURGE_RATE));
// Plans spanning whole weeks always contain 2 weekend days out of 7.
export const WEEKEND_SHARE_OF_WEEK = 2 / 7;
// Effective price of a weekly/monthly/quarterly/yearly plan including its weekend days' surge.
export const getPlanRateWithSurge = (rate: number): number =>
    Math.round((Number(rate) || 0) * (1 + WEEKEND_SURGE_RATE * WEEKEND_SHARE_OF_WEEK));
export const isWeekend = (date: Date): boolean => date.getDay() === 0 || date.getDay() === 6;

// Fraction (0–1) of the time between start and end that falls on Sat/Sun (local time).
const weekendFraction = (start: Date, end: Date): number => {
    const total = end.getTime() - start.getTime();
    if (total <= 0) return 0;
    let weekendMs = 0;
    let cursor = new Date(start);
    while (cursor < end) {
        const nextMidnight = new Date(cursor.getFullYear(), cursor.getMonth(), cursor.getDate() + 1);
        const segmentEnd = nextMidnight < end ? nextMidnight : end;
        if (isWeekend(cursor)) weekendMs += segmentEnd.getTime() - cursor.getTime();
        cursor = segmentEnd;
    }
    return weekendMs / total;
};

interface PricingParams {
    bike: Bike;
    pickupDate: string;
    pickupTime: string;
    dropDate: string;
    dropTime: string;
    addons: {
        helmet: boolean;
        insurance: boolean;
    };
    paymentMode: 'CASH' | 'ONLINE';
}

interface FareBreakdown {
    baseFare: number;
    addonsCost: number;
    platformFee: number;  // 2% for all bookings
    totalPayable: number;
    durationText: string;
    weekendSurcharge?: number;  // included in baseFare
}

export const calculateFare = ({
    bike,
    pickupDate,
    pickupTime,
    dropDate,
    dropTime,
    addons,
    paymentMode
}: PricingParams): FareBreakdown => {
    if (!pickupDate || !pickupTime || !dropDate || !dropTime) {
        return {
            baseFare: 0,
            addonsCost: 0,
            platformFee: 0,
            totalPayable: 0,
            durationText: '0 days'
        };
    }

    const start = new Date(`${pickupDate}T${pickupTime}`);
    const end = new Date(`${dropDate}T${dropTime}`);

    if (end <= start) {
        return {
            baseFare: 0,
            addonsCost: 0,
            platformFee: 0,
            totalPayable: 0,
            durationText: '0 days'
        };
    }

    const totalHours = (end.getTime() - start.getTime()) / (1000 * 60 * 60);
    let remainingHours = totalHours;
    let baseFare = 0;

    // Yearly
    if (bike.price.yearly) {
        const years = Math.floor(remainingHours / (365 * 24));
        baseFare += years * bike.price.yearly;
        remainingHours %= (365 * 24);
    }

    // Quarterly
    if (bike.price.quarterly) {
        const quarters = Math.floor(remainingHours / (90 * 24));
        baseFare += quarters * bike.price.quarterly;
        remainingHours %= (90 * 24);
    }

    // Monthly
    const months = Math.floor(remainingHours / (30 * 24));
    baseFare += months * bike.price.month;
    remainingHours %= (30 * 24);

    // Weekly
    const weeks = Math.floor(remainingHours / (7 * 24));
    baseFare += weeks * bike.price.week;
    remainingHours %= (7 * 24);

    // Daily
    const days = Math.floor(remainingHours / 24);
    baseFare += days * bike.price.day;
    remainingHours %= 24;

    // Hourly
    baseFare += Math.ceil(remainingHours) * bike.price.hour;

    // Weekend surge: +35% on the share of the rental that falls on Saturday/Sunday
    const weekendSurcharge = Math.round(baseFare * WEEKEND_SURGE_RATE * weekendFraction(start, end));
    baseFare += weekendSurcharge;

    // Addons
    let addonsCost = 0;
    // Addons are now included for free
    if (addons.helmet) addonsCost += 0;
    if (addons.insurance) addonsCost += 0;

    // Platform Fee: Always 2% for all bookings
    const platformFee = Number(((baseFare + addonsCost) * 0.02).toFixed(2));

    const totalPayable = baseFare + addonsCost + platformFee;
    const totalDays = (totalHours / 24).toFixed(1);

    return {
        baseFare: Number(baseFare.toFixed(2)),
        addonsCost: Number(addonsCost.toFixed(2)),
        platformFee,
        totalPayable: Number(totalPayable.toFixed(2)),
        durationText: `${totalDays} days`,
        weekendSurcharge
    };
};
