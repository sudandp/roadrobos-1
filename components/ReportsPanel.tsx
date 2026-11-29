import React, { useState, useMemo, useEffect } from 'react';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, AreaChart, Area } from 'recharts';
import ExcelJS from 'exceljs';
import DateRangeFilter, { FilterParams } from './DateRangeFilter';
import api from '../src/api';
import {
    PageHeader, Panel, PanelHeader, StatCard, EmptyState, Spinner, Button, formatINR,
    RupeeGlyph, CalendarGlyph, ChartGlyph, DownloadGlyph,
} from './admin/ui';

interface ReportsPanelProps {
    transactions?: any[];
}

const tooltipStyle = { borderRadius: 12, border: '1px solid #E2E8F0', boxShadow: '0 8px 24px rgba(15,23,42,0.08)', fontSize: 12 };
const axisTick = { fill: '#64748B', fontSize: 12 };

const ReportsPanel: React.FC<ReportsPanelProps> = () => {
    const [loading, setLoading] = useState(false);
    const [reportData, setReportData] = useState<{ revenueItems: any[], bookingVolume: any[] }>({ revenueItems: [], bookingVolume: [] });

    const [filterParams, setFilterParams] = useState<FilterParams>(() => {
        const today = new Date();
        return { year: today.getFullYear(), month: today.getMonth() + 1 };
    });

    useEffect(() => {
        setLoading(true);
        api.admin.getReportsData(filterParams)
            .then(data => setReportData(data || { revenueItems: [], bookingVolume: [] }))
            .catch(err => {
                console.error('Error fetching reports data:', err);
                setReportData({ revenueItems: [], bookingVolume: [] });
            })
            .finally(() => setLoading(false));
    }, [filterParams]);

    const periodKey = (date: Date) => {
        if (filterParams.year && !filterParams.month && !filterParams.startDate) {
            return { key: String(date.getMonth()).padStart(2, '0'), label: date.toLocaleString('en-IN', { month: 'short' }) };
        }
        if (filterParams.year && filterParams.month && filterParams.day) {
            const h = String(date.getHours()).padStart(2, '0');
            return { key: h, label: `${h}:00` };
        }
        const key = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
        return { key, label: date.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' }) };
    };

    const chartData = useMemo(() => {
        if (!reportData.revenueItems.length && !reportData.bookingVolume.length) return [];
        const map = new Map<string, { name: string; revenue: number; bookings: number }>();

        reportData.revenueItems.forEach(item => {
            if (!item.date) return;
            const { key, label } = periodKey(new Date(item.date));
            const row = map.get(key) || { name: label, revenue: 0, bookings: 0 };
            row.revenue += Number(item.amount) || 0;
            map.set(key, row);
        });
        reportData.bookingVolume.forEach(item => {
            if (!item.created_at) return;
            const { key, label } = periodKey(new Date(item.created_at));
            const row = map.get(key) || { name: label, revenue: 0, bookings: 0 };
            row.bookings += 1;
            map.set(key, row);
        });

        return Array.from(map.entries()).sort((a, b) => a[0].localeCompare(b[0])).map(e => e[1]);
    }, [reportData, filterParams]);

    const totalRevenue = useMemo(() => reportData.revenueItems.reduce((acc, item) => acc + (Number(item.amount) || 0), 0), [reportData]);
    const totalBookings = reportData.bookingVolume.length;
    const avgTicket = totalBookings > 0 ? Math.round(totalRevenue / totalBookings) : 0;

    const exportToExcel = async () => {
        if (chartData.length === 0) return;
        const workbook = new ExcelJS.Workbook();
        const worksheet = workbook.addWorksheet('Report Data');
        worksheet.columns = [
            { header: 'Period / Date', key: 'date', width: 20 },
            { header: 'Revenue (INR)', key: 'revenue', width: 18 },
            { header: 'Booking Count', key: 'bookings', width: 16 },
        ];
        chartData.forEach(item => worksheet.addRow({ date: item.name, revenue: item.revenue, bookings: item.bookings }));
        const buffer = await workbook.xlsx.writeBuffer();
        const url = window.URL.createObjectURL(new Blob([buffer], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }));
        const link = document.createElement('a');
        link.href = url;
        link.download = 'RoadRobos_Performance_Report.xlsx';
        link.click();
        window.URL.revokeObjectURL(url);
    };

    const exportToPDF = async () => {
        if (chartData.length === 0) return;
        const { jsPDF } = await import('jspdf');
        await import('jspdf-autotable');

        const doc = new jsPDF();
        doc.setFontSize(18);
        doc.setTextColor(8, 76, 62);
        doc.text("RoAd RoBo's - Performance & Financial Report", 14, 22);
        doc.setFontSize(10);
        doc.setTextColor(100, 100, 100);
        doc.text(`Generated on: ${new Date().toLocaleString()}`, 14, 30);
        doc.text(`Total Revenue: Rs. ${totalRevenue.toLocaleString()} | Total Bookings: ${totalBookings}`, 14, 36);

        (doc as any).autoTable({
            head: [['Period', 'Revenue (INR)', 'Total Bookings']],
            body: chartData.map(item => [item.name, `Rs. ${item.revenue.toLocaleString()}`, item.bookings.toString()]),
            startY: 44,
            theme: 'striped',
            headStyles: { fillColor: [8, 76, 62] },
            styles: { fontSize: 9 }
        });
        doc.save('RoadRobos_Performance_Report.pdf');
    };

    const noData = chartData.length === 0;

    return (
        <div>
            <PageHeader
                title="Analytics & reports"
                description="Revenue and booking trends for any period, with Excel and PDF export."
                actions={<>
                    <DateRangeFilter onFilterChange={setFilterParams} initialFilterType="month" />
                    <Button variant="secondary" icon={<DownloadGlyph />} onClick={exportToExcel} disabled={noData || loading}>Excel</Button>
                    <Button icon={<DownloadGlyph />} onClick={exportToPDF} disabled={noData || loading}>PDF report</Button>
                </>}
            />

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-6">
                <StatCard label="Revenue" value={loading ? '—' : formatINR(totalRevenue)} hint="Paid in the selected period" icon={<RupeeGlyph />} tone="success" />
                <StatCard label="Bookings" value={loading ? '—' : totalBookings.toLocaleString('en-IN')} hint="Created in the selected period" icon={<CalendarGlyph />} tone="info" />
                <StatCard label="Average booking value" value={loading ? '—' : formatINR(avgTicket)} hint="Revenue ÷ bookings" icon={<ChartGlyph />} tone="brand" />
            </div>

            <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
                <Panel>
                    <PanelHeader title="Revenue" description="Paid amount per period" />
                    <div className="px-3 sm:px-4 pb-4 h-80">
                        {loading ? (
                            <div className="h-full flex items-center justify-center"><Spinner /></div>
                        ) : noData || totalRevenue === 0 ? (
                            <EmptyState icon={<RupeeGlyph />} title="No revenue in this period" description="Try a wider date range." />
                        ) : (
                            <ResponsiveContainer width="100%" height="100%">
                                <BarChart data={chartData} margin={{ top: 8, right: 12, left: 4, bottom: 0 }}>
                                    <CartesianGrid stroke="#EEF0F3" vertical={false} />
                                    <XAxis dataKey="name" tickLine={false} axisLine={false} tick={axisTick} />
                                    <YAxis tickLine={false} axisLine={false} width={64} tick={axisTick} tickFormatter={(v) => v >= 1000 ? `₹${Math.round(v / 1000)}k` : `₹${v}`} />
                                    <Tooltip cursor={{ fill: 'rgba(8,76,62,0.05)' }} contentStyle={tooltipStyle} formatter={(value: any) => [formatINR(Number(value)), 'Revenue']} />
                                    <Bar dataKey="revenue" fill="#084C3E" radius={[6, 6, 0, 0]} maxBarSize={36} />
                                </BarChart>
                            </ResponsiveContainer>
                        )}
                    </div>
                </Panel>

                <Panel>
                    <PanelHeader title="Bookings" description="New bookings per period" />
                    <div className="px-3 sm:px-4 pb-4 h-80">
                        {loading ? (
                            <div className="h-full flex items-center justify-center"><Spinner /></div>
                        ) : noData || totalBookings === 0 ? (
                            <EmptyState icon={<CalendarGlyph />} title="No bookings in this period" description="Try a wider date range." />
                        ) : (
                            <ResponsiveContainer width="100%" height="100%">
                                <AreaChart data={chartData} margin={{ top: 8, right: 12, left: -8, bottom: 0 }}>
                                    <defs>
                                        <linearGradient id="reportBookingsFill" x1="0" y1="0" x2="0" y2="1">
                                            <stop offset="0%" stopColor="#0EA5E9" stopOpacity={0.22} />
                                            <stop offset="100%" stopColor="#0EA5E9" stopOpacity={0} />
                                        </linearGradient>
                                    </defs>
                                    <CartesianGrid stroke="#EEF0F3" vertical={false} />
                                    <XAxis dataKey="name" tickLine={false} axisLine={false} tick={axisTick} />
                                    <YAxis tickLine={false} axisLine={false} allowDecimals={false} tick={axisTick} />
                                    <Tooltip contentStyle={tooltipStyle} formatter={(value: any) => [value, 'Bookings']} />
                                    <Area type="monotone" dataKey="bookings" stroke="#0EA5E9" strokeWidth={2.5} fill="url(#reportBookingsFill)" dot={{ r: 3, fill: '#0EA5E9', stroke: '#fff', strokeWidth: 2 }} activeDot={{ r: 5 }} />
                                </AreaChart>
                            </ResponsiveContainer>
                        )}
                    </div>
                </Panel>
            </div>
        </div>
    );
};

export default ReportsPanel;
