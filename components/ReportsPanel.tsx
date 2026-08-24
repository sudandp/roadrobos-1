import React, { useState, useMemo, useEffect } from 'react';
import {
    BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
    AreaChart, Area
} from 'recharts';
import ExcelJS from 'exceljs';
import Card from './Card';
import { DocumentDownloadIcon } from './icons/Icons';
import DateRangeFilter, { FilterParams } from './DateRangeFilter';
import api from '../src/api';

interface ReportsPanelProps {
    transactions?: any[];
}

const ReportsPanel: React.FC<ReportsPanelProps> = () => {

    const [loading, setLoading] = useState(false);
    const [progress, setProgress] = useState(0);
    const [reportData, setReportData] = useState<{ revenueItems: any[], bookingVolume: any[] }>({ revenueItems: [], bookingVolume: [] });

    // Initial Filter State (Current Month)
    const [filterParams, setFilterParams] = useState<FilterParams>(() => {
        const today = new Date();
        return {
            year: today.getFullYear(),
            month: today.getMonth() + 1
        };
    });

    // Simulate progress
    useEffect(() => {
        let interval: any;
        if (loading) {
            setProgress(0);
            interval = setInterval(() => {
                setProgress(prev => (prev >= 95 ? 95 : prev + Math.floor(Math.random() * 15) + 5));
            }, 250);
        } else {
            setProgress(100);
        }
        return () => clearInterval(interval);
    }, [loading]);

    useEffect(() => {
        setLoading(true);
        api.admin.getReportsData(filterParams)
            .then(data => {
                setReportData(data || { revenueItems: [], bookingVolume: [] });
            })
            .catch(err => {
                console.error('Error fetching reports data:', err);
                setReportData({ revenueItems: [], bookingVolume: [] });
            })
            .finally(() => {
                setTimeout(() => {
                    setLoading(false);
                }, 400);
            });
    }, [filterParams]);

    // 1. Process Live Data for Chart
    const chartData = useMemo(() => {
        if (!reportData.revenueItems.length && !reportData.bookingVolume.length) {
            return [];
        }

        const dataMap = new Map<string, { name: string; revenue: number; bookings: number }>();

        // Process Revenue Items
        reportData.revenueItems.forEach(item => {
            if (!item.date) return;
            const date = new Date(item.date);
            let key = '';
            let label = '';

            if (filterParams.year && !filterParams.month && !filterParams.startDate) {
                key = `${date.getMonth()}`;
                label = date.toLocaleString('default', { month: 'short' });
            } else if (filterParams.year && filterParams.month && filterParams.day) {
                key = `${date.getHours()}:00`;
                label = `${date.getHours()}:00`;
            } else {
                key = date.toISOString().split('T')[0];
                label = `Day ${date.getDate()}`;
                if (filterParams.startDate) label = date.toLocaleDateString();
            }

            const existing = dataMap.get(key) || { name: label, revenue: 0, bookings: 0 };
            existing.revenue += Number(item.amount) || 0;
            dataMap.set(key, existing);
        });

        // Process Booking Volume
        reportData.bookingVolume.forEach(item => {
            if (!item.created_at) return;
            const date = new Date(item.created_at);
            let key = '';
            let label = '';

            if (filterParams.year && !filterParams.month && !filterParams.startDate) {
                key = `${date.getMonth()}`;
                label = date.toLocaleString('default', { month: 'short' });
            } else if (filterParams.year && filterParams.month && filterParams.day) {
                key = `${date.getHours()}:00`;
                label = `${date.getHours()}:00`;
            } else {
                key = date.toISOString().split('T')[0];
                label = `Day ${date.getDate()}`;
                if (filterParams.startDate) label = date.toLocaleDateString();
            }

            const existing = dataMap.get(key) || { name: label, revenue: 0, bookings: 0 };
            existing.bookings += 1;
            dataMap.set(key, existing);
        });

        return Array.from(dataMap.entries())
            .sort((a, b) => a[0].localeCompare(b[0]))
            .map(entry => entry[1]);
    }, [reportData, filterParams]);

    const totalCalculatedRevenue = useMemo(() => {
        return reportData.revenueItems.reduce((acc, item) => acc + (Number(item.amount) || 0), 0);
    }, [reportData]);

    const totalCalculatedBookings = useMemo(() => {
        return reportData.bookingVolume.length;
    }, [reportData]);

    const avgTicketValue = useMemo(() => {
        return totalCalculatedBookings > 0 ? Math.round(totalCalculatedRevenue / totalCalculatedBookings) : 0;
    }, [totalCalculatedRevenue, totalCalculatedBookings]);

    // 2. Export to Excel
    const exportToExcel = async () => {
        if (chartData.length === 0) {
            alert('No report data available to export for the selected period.');
            return;
        }

        const workbook = new ExcelJS.Workbook();
        const worksheet = workbook.addWorksheet('Report Data');

        worksheet.columns = [
            { header: 'Period / Date', key: 'date', width: 20 },
            { header: 'Revenue (INR)', key: 'revenue', width: 18 },
            { header: 'Booking Count', key: 'bookings', width: 16 },
        ];

        chartData.forEach(item => {
            worksheet.addRow({
                date: item.name,
                revenue: item.revenue,
                bookings: item.bookings
            });
        });

        const buffer = await workbook.xlsx.writeBuffer();
        const blob = new Blob([buffer], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
        const url = window.URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = 'RoadRobos_Performance_Report.xlsx';
        link.click();
    };

    // 3. Export to PDF
    const exportToPDF = async () => {
        if (chartData.length === 0) {
            alert('No report data available to export for the selected period.');
            return;
        }

        const { jsPDF } = await import('jspdf');
        await import('jspdf-autotable');

        const doc = new jsPDF();
        doc.setFontSize(18);
        doc.setTextColor(8, 76, 62);
        doc.text("RoAd RoBo's - Performance & Financial Report", 14, 22);

        doc.setFontSize(10);
        doc.setTextColor(100, 100, 100);
        doc.text(`Generated on: ${new Date().toLocaleString()}`, 14, 30);
        doc.text(`Total Revenue: Rs. ${totalCalculatedRevenue.toLocaleString()} | Total Bookings: ${totalCalculatedBookings}`, 14, 36);

        const tableColumn = ["Period", "Revenue (INR)", "Total Bookings"];
        const tableRows = chartData.map(item => [
            item.name,
            `Rs. ${item.revenue.toLocaleString()}`,
            item.bookings.toString()
        ]);

        (doc as any).autoTable({
            head: [tableColumn],
            body: tableRows,
            startY: 44,
            theme: 'striped',
            headStyles: { fillColor: [8, 76, 62] },
            styles: { fontSize: 9 }
        });

        doc.save('RoadRobos_Performance_Report.pdf');
    };

    return (
        <div className="space-y-6">
            {/* Header & Filter Controls */}
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div>
                    <h2 className="text-2xl font-extrabold text-[#2A3547]">Reports & Performance</h2>
                    <p className="text-xs text-[#7C8FAC] mt-0.5">Visualize revenue trends, rental throughput, and export financial audit reports</p>
                </div>

                <div className="flex items-center gap-3">
                    <DateRangeFilter onFilterChange={setFilterParams} />
                </div>
            </div>

            {/* Quick KPI Summary Bar */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <Card className="p-5">
                    <div className="flex items-center justify-between">
                        <div>
                            <span className="text-xs font-bold uppercase tracking-wider text-[#7C8FAC]">Filtered Revenue</span>
                            <h3 className="text-2xl font-extrabold text-emerald-600 mt-1">₹{totalCalculatedRevenue.toLocaleString()}</h3>
                        </div>
                        <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center font-bold">
                            ₹
                        </div>
                    </div>
                </Card>

                <Card className="p-5">
                    <div className="flex items-center justify-between">
                        <div>
                            <span className="text-xs font-bold uppercase tracking-wider text-[#7C8FAC]">Booking Volume</span>
                            <h3 className="text-2xl font-extrabold text-cyan-600 mt-1">{totalCalculatedBookings} Rides</h3>
                        </div>
                        <div className="w-10 h-10 rounded-xl bg-cyan-50 text-cyan-600 flex items-center justify-center font-bold">
                            🏍️
                        </div>
                    </div>
                </Card>

                <Card className="p-5">
                    <div className="flex items-center justify-between">
                        <div>
                            <span className="text-xs font-bold uppercase tracking-wider text-[#7C8FAC]">Avg. Ticket Value</span>
                            <h3 className="text-2xl font-extrabold text-indigo-600 mt-1">
                                ₹{avgTicketValue.toLocaleString()}
                            </h3>
                        </div>
                        <div className="w-10 h-10 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center font-bold">
                            📈
                        </div>
                    </div>
                </Card>
            </div>

            {/* Main Charts Row */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                {/* Revenue Bar Chart */}
                <Card className="p-6">
                    <div className="flex justify-between items-center mb-6">
                        <div>
                            <h3 className="text-lg font-bold text-[#2A3547]">Total Revenue Breakdown</h3>
                            <p className="text-xs text-[#7C8FAC]">Income generated across rental transactions</p>
                        </div>
                        <span className="text-xs font-bold text-emerald-700 bg-emerald-50 px-3 py-1 rounded-full border border-emerald-200/60">
                            In Rupees (₹)
                        </span>
                    </div>
                    
                    <div className="h-72 w-full min-h-[280px]">
                        {chartData.length === 0 ? (
                            <div className="h-full w-full flex flex-col items-center justify-center text-center p-6 bg-[#F8FAFC] rounded-2xl border border-dashed border-[#EAEFF4]">
                                <div className="w-12 h-12 rounded-full bg-slate-100 flex items-center justify-center text-2xl mb-2">
                                    📊
                                </div>
                                <h4 className="text-sm font-bold text-[#2A3547]">No Revenue Records Found</h4>
                                <p className="text-xs text-[#7C8FAC] mt-1">No completed transactions found for the selected period.</p>
                            </div>
                        ) : (
                            <ResponsiveContainer width="100%" height={280}>
                                <BarChart data={chartData} margin={{ top: 10, right: 10, left: -10, bottom: 0 }}>
                                    <defs>
                                        <linearGradient id="barRevGrad" x1="0" y1="0" x2="0" y2="1">
                                            <stop offset="0%" stopColor="#084C3E" stopOpacity={1} />
                                            <stop offset="100%" stopColor="#13DEB9" stopOpacity={0.8} />
                                        </linearGradient>
                                    </defs>
                                    <CartesianGrid strokeDasharray="3 3" stroke="#EAEFF4" vertical={false} />
                                    <XAxis dataKey="name" stroke="#7C8FAC" fontSize={11} tickLine={false} axisLine={{ stroke: '#EAEFF4' }} />
                                    <YAxis stroke="#7C8FAC" fontSize={11} tickLine={false} axisLine={false} tickFormatter={(val) => `₹${val}`} />
                                    <Tooltip
                                        contentStyle={{
                                            backgroundColor: '#FFFFFF',
                                            borderRadius: '12px',
                                            border: '1px solid #EAEFF4',
                                            boxShadow: '0 8px 24px rgba(0,0,0,0.08)',
                                            fontSize: '12px',
                                            fontWeight: 'bold',
                                        }}
                                        formatter={(value: any) => [`₹${Number(value || 0).toLocaleString()}`, 'Revenue']}
                                    />
                                    <Bar dataKey="revenue" fill="url(#barRevGrad)" radius={[6, 6, 0, 0]} maxBarSize={28} />
                                </BarChart>
                            </ResponsiveContainer>
                        )}
                    </div>
                </Card>

                {/* Booking Volume Area & Line Chart */}
                <Card className="p-6">
                    <div className="flex justify-between items-center mb-6">
                        <div>
                            <h3 className="text-lg font-bold text-[#2A3547]">Booking Volume Trend</h3>
                            <p className="text-xs text-[#7C8FAC]">Completed and active reservation volume</p>
                        </div>
                        <span className="text-xs font-bold text-cyan-700 bg-cyan-50 px-3 py-1 rounded-full border border-cyan-200/60">
                            Bookings Count
                        </span>
                    </div>
                    
                    <div className="h-72 w-full min-h-[280px]">
                        {chartData.length === 0 ? (
                            <div className="h-full w-full flex flex-col items-center justify-center text-center p-6 bg-[#F8FAFC] rounded-2xl border border-dashed border-[#EAEFF4]">
                                <div className="w-12 h-12 rounded-full bg-slate-100 flex items-center justify-center text-2xl mb-2">
                                    🏍️
                                </div>
                                <h4 className="text-sm font-bold text-[#2A3547]">No Bookings Recorded</h4>
                                <p className="text-xs text-[#7C8FAC] mt-1">No ride reservations found for the selected period.</p>
                            </div>
                        ) : (
                            <ResponsiveContainer width="100%" height={280}>
                                <AreaChart data={chartData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                                    <defs>
                                        <linearGradient id="areaBookGrad" x1="0" y1="0" x2="0" y2="1">
                                            <stop offset="0%" stopColor="#03C9D7" stopOpacity={0.35} />
                                            <stop offset="100%" stopColor="#03C9D7" stopOpacity={0.0} />
                                        </linearGradient>
                                    </defs>
                                    <CartesianGrid strokeDasharray="3 3" stroke="#EAEFF4" vertical={false} />
                                    <XAxis dataKey="name" stroke="#7C8FAC" fontSize={11} tickLine={false} axisLine={{ stroke: '#EAEFF4' }} />
                                    <YAxis stroke="#7C8FAC" fontSize={11} tickLine={false} axisLine={false} />
                                    <Tooltip
                                        contentStyle={{
                                            backgroundColor: '#FFFFFF',
                                            borderRadius: '12px',
                                            border: '1px solid #EAEFF4',
                                            boxShadow: '0 8px 24px rgba(0,0,0,0.08)',
                                            fontSize: '12px',
                                            fontWeight: 'bold',
                                        }}
                                        formatter={(value: any) => [`${value} Bookings`, 'Volume']}
                                    />
                                    <Area
                                        type="monotone"
                                        dataKey="bookings"
                                        stroke="#03C9D7"
                                        strokeWidth={3}
                                        fill="url(#areaBookGrad)"
                                        dot={{ fill: '#03C9D7', r: 3, strokeWidth: 2, stroke: '#FFFFFF' }}
                                        activeDot={{ r: 6 }}
                                        name="Bookings"
                                    />
                                </AreaChart>
                            </ResponsiveContainer>
                        )}
                    </div>
                </Card>
            </div>

            {/* Export Card */}
            <Card className="p-6 bg-gradient-to-r from-white to-[#F8FAFC]">
                <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
                    <div>
                        <h3 className="text-lg font-bold text-[#2A3547]">Export Financial Audit Reports</h3>
                        <p className="text-xs text-[#7C8FAC] mt-0.5">Download formatted spreadsheets or PDF summary for business reporting</p>
                    </div>
                    <div className="flex gap-3">
                        <button
                            onClick={exportToExcel}
                            className="px-5 py-2.5 rounded-full text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-700 shadow-sm hover:shadow-md transition-all flex items-center gap-2"
                        >
                            <DocumentDownloadIcon className="w-4 h-4" />
                            <span>Export Excel (.xlsx)</span>
                        </button>
                        <button
                            onClick={exportToPDF}
                            className="px-5 py-2.5 rounded-full text-xs font-bold text-white bg-[#084C3E] hover:bg-[#052D24] shadow-sm hover:shadow-md transition-all flex items-center gap-2"
                        >
                            <DocumentDownloadIcon className="w-4 h-4" />
                            <span>Export PDF Audit</span>
                        </button>
                    </div>
                </div>
            </Card>
        </div>
    );
};

export default ReportsPanel;
