import React, { useState, useEffect } from 'react';
import { CalendarIcon } from './icons/Icons';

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

const DateRangeFilter: React.FC<DateRangeFilterProps> = ({ onFilterChange, initialFilterType = 'day' }) => {
    const [filterType, setFilterType] = useState<FilterType>(initialFilterType);

    // Day Filter State
    const [selectedDay, setSelectedDay] = useState<string>(() => new Date().toISOString().split('T')[0]);

    // Month Filter State
    const [selectedMonth, setSelectedMonth] = useState<string>(() => {
        const d = new Date();
        return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
    });

    // Year Filter State
    const [selectedYear, setSelectedYear] = useState<number>(new Date().getFullYear());

    // Custom Range State
    const [startDate, setStartDate] = useState<string>('');
    const [endDate, setEndDate] = useState<string>('');

    // Update parent when any state changes
    useEffect(() => {
        handleFilterChange();
    }, [filterType, selectedDay, selectedMonth, selectedYear, startDate, endDate]);

    const handleFilterChange = () => {
        let params: FilterParams = {};

        switch (filterType) {
            case 'day':
                const [y, m, d] = selectedDay.split('-').map(Number);
                params = { year: y, month: m, day: d };
                break;
            case 'month':
                const [my, mm] = selectedMonth.split('-').map(Number);
                params = { year: my, month: mm };
                break;
            case 'year':
                // For year, we treat it as a range from Jan 1 to Dec 31
                params = {
                    startDate: `${selectedYear}-01-01`,
                    endDate: `${selectedYear}-12-31`
                };
                break;
            case 'custom':
                if (startDate && endDate) {
                    params = { startDate, endDate };
                }
                break;
        }

        // Only trigger if we have valid params
        if (Object.keys(params).length > 0) {
            onFilterChange(params);
        }
    };

    return (
        <div className="flex flex-col sm:flex-row gap-3 items-end sm:items-center">
            {/* Filter Type Selector */}
            <div className="relative">
                <select
                    value={filterType}
                    onChange={(e) => setFilterType(e.target.value as FilterType)}
                    className="appearance-none bg-white border border-gray-300 text-gray-700 py-2.5 px-4 pr-8 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary/50 focus:border-primary font-medium text-sm cursor-pointer"
                >
                    <option value="day">Specific Day</option>
                    <option value="month">Specific Month</option>
                    <option value="year">Specific Year</option>
                    <option value="custom">Custom Range</option>
                </select>
                <div className="pointer-events-none absolute inset-y-0 right-0 flex items-center px-2 text-gray-500">
                    <svg className="fill-current h-4 w-4" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20"><path d="M9.293 12.95l.707.707L15.657 8l-1.414-1.414L10 10.828 5.757 6.586 4.343 8z" /></svg>
                </div>
            </div>

            {/* Dynamic Inputs based on Type */}
            <div className="relative flex items-center gap-2">
                <CalendarIcon className="absolute left-3 top-1/2 transform -translate-y-1/2 w-4 h-4 text-gray-400 z-10" />

                {filterType === 'day' && (
                    <input
                        type="date"
                        value={selectedDay}
                        onChange={(e) => setSelectedDay(e.target.value)}
                        className="pl-9 pr-4 py-2.5 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary/50 focus:border-primary font-medium text-sm"
                        max={new Date().toISOString().split('T')[0]}
                    />
                )}

                {filterType === 'month' && (
                    <input
                        type="month"
                        value={selectedMonth}
                        onChange={(e) => setSelectedMonth(e.target.value)}
                        className="pl-9 pr-4 py-2.5 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary/50 focus:border-primary font-medium text-sm"
                    />
                )}

                {filterType === 'year' && (
                    <select
                        value={selectedYear}
                        onChange={(e) => setSelectedYear(Number(e.target.value))}
                        className="pl-9 pr-4 py-2.5 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary/50 focus:border-primary font-medium text-sm w-32"
                    >
                        {Array.from({ length: 5 }, (_, i) => new Date().getFullYear() - i).map(year => (
                            <option key={year} value={year}>{year}</option>
                        ))}
                    </select>
                )}

                {filterType === 'custom' && (
                    <div className="flex items-center gap-2">
                        <input
                            type="date"
                            value={startDate}
                            onChange={(e) => setStartDate(e.target.value)}
                            placeholder="Start Date"
                            className="pl-9 pr-4 py-2.5 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary/50 focus:border-primary font-medium text-sm w-40"
                        />
                        <span className="text-gray-500 font-medium">to</span>
                        <div className="relative">
                            <CalendarIcon className="absolute left-3 top-1/2 transform -translate-y-1/2 w-4 h-4 text-gray-400 z-10" />
                            <input
                                type="date"
                                value={endDate}
                                onChange={(e) => setEndDate(e.target.value)}
                                placeholder="End Date"
                                className="pl-9 pr-4 py-2.5 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary/50 focus:border-primary font-medium text-sm w-40"
                            />
                        </div>
                    </div>
                )}
            </div>
        </div>
    );
};

export default DateRangeFilter;
