import React, { useState, useEffect } from 'react';

export type FilterType = 'day' | 'month' | 'year' | 'custom';

export interface FilterParams {
    year?: number;
    month?: number;
    day?: number;
    startDate?: string;
    endDate?: string;
}

interface DateRangeFilterProps {
    onFilterChange: (params: FilterParams) => void;
    initialFilterType?: FilterType;
}

const control = 'h-10 rounded-xl border border-slate-200 bg-white px-3 text-sm font-medium text-slate-700 shadow-[0_1px_2px_rgba(16,24,40,0.04)] focus:outline-none focus:border-[#084C3E] focus:ring-4 focus:ring-[#084C3E]/10 transition';

const DateRangeFilter: React.FC<DateRangeFilterProps> = ({ onFilterChange, initialFilterType = 'day' }) => {
    const [filterType, setFilterType] = useState<FilterType>(initialFilterType);
    const [selectedDay, setSelectedDay] = useState<string>(() => new Date().toISOString().split('T')[0]);
    const [selectedMonth, setSelectedMonth] = useState<string>(() => {
        const d = new Date();
        return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
    });
    const [selectedYear, setSelectedYear] = useState<number>(new Date().getFullYear());
    const [startDate, setStartDate] = useState<string>('');
    const [endDate, setEndDate] = useState<string>('');

    useEffect(() => {
        let params: FilterParams = {};
        switch (filterType) {
            case 'day': {
                const [y, m, d] = selectedDay.split('-').map(Number);
                params = { year: y, month: m, day: d };
                break;
            }
            case 'month': {
                const [y, m] = selectedMonth.split('-').map(Number);
                params = { year: y, month: m };
                break;
            }
            case 'year':
                params = { startDate: `${selectedYear}-01-01`, endDate: `${selectedYear}-12-31` };
                break;
            case 'custom':
                if (startDate && endDate) params = { startDate, endDate };
                break;
        }
        if (Object.keys(params).length > 0) onFilterChange(params);
    }, [filterType, selectedDay, selectedMonth, selectedYear, startDate, endDate]);

    return (
        <div className="flex flex-wrap items-center gap-2">
            <select value={filterType} onChange={(e) => setFilterType(e.target.value as FilterType)} aria-label="Period type" className={`${control} pr-8 cursor-pointer`}>
                <option value="day">Day</option>
                <option value="month">Month</option>
                <option value="year">Year</option>
                <option value="custom">Custom range</option>
            </select>

            {filterType === 'day' && (
                <input type="date" aria-label="Day" value={selectedDay} onChange={(e) => setSelectedDay(e.target.value)} max={new Date().toISOString().split('T')[0]} className={control} />
            )}

            {filterType === 'month' && (
                <input type="month" aria-label="Month" value={selectedMonth} onChange={(e) => setSelectedMonth(e.target.value)} className={control} />
            )}

            {filterType === 'year' && (
                <select aria-label="Year" value={selectedYear} onChange={(e) => setSelectedYear(Number(e.target.value))} className={`${control} pr-8`}>
                    {Array.from({ length: 5 }, (_, i) => new Date().getFullYear() - i).map(year => (
                        <option key={year} value={year}>{year}</option>
                    ))}
                </select>
            )}

            {filterType === 'custom' && (
                <div className="flex items-center gap-2">
                    <input type="date" aria-label="Start date" value={startDate} onChange={(e) => setStartDate(e.target.value)} className={control} />
                    <span className="text-sm text-slate-400">to</span>
                    <input type="date" aria-label="End date" value={endDate} min={startDate || undefined} onChange={(e) => setEndDate(e.target.value)} className={control} />
                </div>
            )}
        </div>
    );
};

export default DateRangeFilter;
