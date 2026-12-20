import React, { useState, useEffect, useMemo } from 'react';
import { type AdminUser, type Bike, type BikeUnit, type Offer, type Enquiry, type Review, type Transaction, type Employee, type SiteContent, type SiteNavLinkConfig, type Application, type PickupLocation, type LocationStatus, type PickupLocationStatus } from '../types';
import { initialSiteContent, mergeSiteContent } from '../constants';
import { LogoutIcon, PencilAltIcon, XIcon, MenuAlt2Icon, TrashIcon, EyeIcon, CheckCircleIcon, BanIcon, DocumentDownloadIcon } from './icons/Icons';
import api from '../src/api';
import { supabase } from '../src/supabaseClient';
import ReportsPanel from './ReportsPanel';
import TransactionManagementPanel from './TransactionManagementPanel';
import BookingManagementPanel from './BookingManagementPanel';
import SettlementPanel from './SettlementPanel';
import PricingPanel from './admin/PricingPanel';
import SeoManagementPanel from './admin/SeoManagementPanel';
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip, CartesianGrid } from 'recharts';
import {
    PageHeader, Panel, PanelHeader, StatCard, Badge, Avatar, EmptyState, Spinner, Stars, Button, IconButton, Segmented, Field, Modal,
    table, inputCls, textareaCls, formatINR, formatDate, type Tone,
    RupeeGlyph, CalendarGlyph, BoltGlyph, BikeGlyph, ClockGlyph, ChartGlyph, PinGlyph, UsersGlyph, ChatGlyph, StarGlyph, BriefcaseGlyph,
    TagGlyph, RefreshGlyph, PlusGlyph, ArrowRightGlyph, CheckGlyph, BellGlyph,
} from './admin/ui';
import { useNewBookingAlerts } from './admin/useNewBookingAlerts';
import { useHubFleet, HubStockModal, HubAvailabilityPanel } from './admin/HubFleet';
import FleetHistoryPanel from './admin/FleetHistory';
import { useBikeAvailability } from '../src/hooks/useBikeAvailability';
import { isPaidStatus, normaliseBooking, bookingWindow, type AdminBooking } from './admin/bookingUtils';

interface AdminDashboardProps {
    user: AdminUser;
    onLogout: () => void;
    bikes: Bike[];
    setBikes: React.Dispatch<React.SetStateAction<Bike[]>>;
    locations: PickupLocation[];
    setLocations: React.Dispatch<React.SetStateAction<PickupLocation[]>>;
    offers: Offer[];
    setOffers: React.Dispatch<React.SetStateAction<Offer[]>>;
    enquiries: Enquiry[];
    setEnquiries: React.Dispatch<React.SetStateAction<Enquiry[]>>;
    reviews: Review[];
    setReviews: React.Dispatch<React.SetStateAction<Review[]>>;
    transactions: Transaction[];
    setTransactions: React.Dispatch<React.SetStateAction<Transaction[]>>;
    employees: Employee[];
    setEmployees: React.Dispatch<React.SetStateAction<Employee[]>>;
    siteContent: SiteContent;
    setSiteContent: React.Dispatch<React.SetStateAction<SiteContent>>;
    adminUsers: AdminUser[];
    setAdminUsers: React.Dispatch<React.SetStateAction<AdminUser[]>>;
    applications: Application[];
    setApplications: React.Dispatch<React.SetStateAction<Application[]>>;
    bikeUnits: BikeUnit[];
    setBikeUnits: React.Dispatch<React.SetStateAction<BikeUnit[]>>;
}

type AdminPanel = 'dashboard' | 'bookings' | 'fleet' | 'locations' | 'offers' | 'enquiries' | 'reviews' | 'transactions' | 'content' | 'pricing' | 'seo' | 'users' | 'settings' | 'employees' | 'applications' | 'reports' | 'settlements' | 'history';

/* ---------------------------------------------------------------- Nav glyphs */

const navGlyph = (d: string) => (
    <svg className="w-[18px] h-[18px]" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.8} d={d} /></svg>
);
const NAV_ICONS: Record<AdminPanel, React.ReactNode> = {
    dashboard: navGlyph('M4 5a1 1 0 011-1h4a1 1 0 011 1v5a1 1 0 01-1 1H5a1 1 0 01-1-1V5zm10 0a1 1 0 011-1h4a1 1 0 011 1v2a1 1 0 01-1 1h-4a1 1 0 01-1-1V5zM4 15a1 1 0 011-1h4a1 1 0 011 1v4a1 1 0 01-1 1H5a1 1 0 01-1-1v-4zm10-3a1 1 0 011-1h4a1 1 0 011 1v7a1 1 0 01-1 1h-4a1 1 0 01-1-1v-7z'),
    reports: navGlyph('M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z'),
    bookings: navGlyph('M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z'),
    history: navGlyph('M12 8v4l3 3M3.05 11a9 9 0 11.5 4m-.5 5v-5h5'),
    fleet: navGlyph('M5.5 20a3.5 3.5 0 100-7 3.5 3.5 0 000 7zm13 0a3.5 3.5 0 100-7 3.5 3.5 0 000 7zM15 6h-3l-2.5 5.5H5.5M12 16.5V11l4-5h3.5'),
    locations: navGlyph('M17.657 16.657L13.414 20.9a2 2 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0zM15 11a3 3 0 11-6 0 3 3 0 016 0z'),
    transactions: navGlyph('M3 10h18M7 15h1m4 0h1m-7 4h12a3 3 0 003-3V8a3 3 0 00-3-3H6a3 3 0 00-3 3v8a3 3 0 003 3z'),
    settlements: navGlyph('M3 21h18M3 10h18M5 6l7-3 7 3M4 10v11m16-11v11M8 14v3m4-3v3m4-3v3'),
    offers: navGlyph('M7 7h.01M7 3h5c.512 0 1.024.195 1.414.586l7 7a2 2 0 010 2.828l-7 7a2 2 0 01-2.828 0l-7-7A1.994 1.994 0 013 12V7a4 4 0 014-4z'),
    enquiries: navGlyph('M8 10h.01M12 10h.01M16 10h.01M9 16H5a2 2 0 01-2-2V6a2 2 0 012-2h14a2 2 0 012 2v8a2 2 0 01-2 2h-5l-5 5v-5z'),
    applications: navGlyph('M21 13.255A23.931 23.931 0 0112 15c-3.183 0-6.22-.62-9-1.745M16 6V4a2 2 0 00-2-2h-4a2 2 0 00-2 2v2m4 6h.01M5 20h14a2 2 0 002-2V8a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z'),
    reviews: navGlyph('M11.049 2.927c.3-.921 1.603-.921 1.902 0l1.519 4.674a1 1 0 00.95.69h4.915c.969 0 1.371 1.24.588 1.81l-3.976 2.888a1 1 0 00-.363 1.118l1.518 4.674c.3.922-.755 1.688-1.538 1.118l-3.976-2.888a1 1 0 00-1.176 0l-3.976 2.888c-.783.57-1.838-.197-1.538-1.118l1.518-4.674a1 1 0 00-.363-1.118l-3.976-2.888c-.784-.57-.38-1.81.588-1.81h4.914a1 1 0 00.951-.69l1.519-4.674z'),
    users: navGlyph('M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z'),
    employees: navGlyph('M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0z'),
    content: navGlyph('M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z'),
    pricing: navGlyph('M9 8h6m-5 0a3 3 0 110 6H9l3 3m-3-6h6m6 1a9 9 0 11-18 0 9 9 0 0118 0z'),
    seo: navGlyph('M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z'),
    settings: navGlyph('M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065zM15 12a3 3 0 11-6 0 3 3 0 016 0z'),
};

const NAV_GROUPS: { title: string; items: { id: AdminPanel; label: string }[] }[] = [
    { title: 'Overview', items: [{ id: 'dashboard', label: 'Dashboard' }, { id: 'reports', label: 'Analytics & Reports' }] },
    { title: 'Fleet & Rentals', items: [{ id: 'bookings', label: 'Bookings' }, { id: 'fleet', label: 'Bike Fleet' }, { id: 'history', label: 'Fleet History' }, { id: 'locations', label: 'Pickup Hubs' }] },
    { title: 'Finance', items: [{ id: 'transactions', label: 'Transactions' }, { id: 'settlements', label: 'Settlements' }] },
    { title: 'Customers', items: [{ id: 'enquiries', label: 'Enquiries' }, { id: 'reviews', label: 'Reviews' }, { id: 'offers', label: 'Promotions' }, { id: 'applications', label: 'Partner Applications' }] },
    { title: 'Administration', items: [{ id: 'users', label: 'Admin Users' }, { id: 'employees', label: 'Employees' }, { id: 'pricing', label: 'Pricing & Tariffs' }, { id: 'content', label: 'Website Content' }, { id: 'seo', label: 'SEO & Discovery' }, { id: 'settings', label: 'Site Settings' }] },
];

const PANEL_LABEL: Record<AdminPanel, string> = NAV_GROUPS.flatMap(g => g.items).reduce((acc, i) => ({ ...acc, [i.id]: i.label }), {} as Record<AdminPanel, string>);
const PANEL_GROUP: Record<AdminPanel, string> = NAV_GROUPS.reduce((acc, g) => { g.items.forEach(i => { acc[i.id] = g.title; }); return acc; }, {} as Record<AdminPanel, string>);

/* ================================================================ Shell */

const AdminDashboard: React.FC<AdminDashboardProps> = (props) => {
    const { user, onLogout, reviews, setReviews, bikes, setBikes, locations, setLocations, offers, setOffers, enquiries, setEnquiries, transactions, setTransactions, employees, setEmployees, siteContent, setSiteContent, adminUsers, setAdminUsers, applications, setApplications, bikeUnits, setBikeUnits } = props;

    const [activePanel, setActivePanel] = useState<AdminPanel>(() => {
        const saved = localStorage.getItem('adminActivePanel') as AdminPanel | null;
        return saved && saved in PANEL_LABEL ? saved : 'dashboard';
    });
    const [isSidebarOpen, setIsSidebarOpen] = useState(false);
    const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(false);
    const [isRefreshing, setIsRefreshing] = useState(false);
    const [lastSynced, setLastSynced] = useState<Date | null>(null);
    const [isUserMenuOpen, setIsUserMenuOpen] = useState(false);
    const [isBellOpen, setIsBellOpen] = useState(false);
    const bookingAlerts = useNewBookingAlerts(() => { bookingAlerts.acknowledge(); setActivePanel('bookings'); setIsSidebarOpen(false); });
    const { markSeen: markBookingsSeen } = bookingAlerts;

    useEffect(() => {
        localStorage.setItem('adminActivePanel', activePanel);
    }, [activePanel]);

    // Looking at the Bookings page counts as having seen the new bookings.
    useEffect(() => {
        if (activePanel === 'bookings' && bookingAlerts.unseen.length > 0) markBookingsSeen();
    }, [activePanel, bookingAlerts.unseen.length, markBookingsSeen]);

    const refreshData = async () => {
        setIsRefreshing(true);
        try {
            const [bikesData, offersData, enquiriesData, reviewsData, employeesData, applicationsData, transactionsData, unitsData, locationsData] = await Promise.all([
                api.admin.getBikes(),
                api.admin.getOffers(),
                api.admin.getEnquiries(),
                api.admin.getReviews(),
                api.admin.getEmployees(),
                api.admin.getApplications(),
                api.admin.getTransactions(),
                api.admin.getBikeUnits(),
                api.admin.getLocations()
            ]);

            setBikes(bikesData);
            setOffers(offersData);
            setEnquiries(enquiriesData);
            setReviews(reviewsData);
            setEmployees(employeesData);
            setApplications(applicationsData);
            setTransactions(transactionsData);
            setBikeUnits(unitsData);
            setLocations(locationsData);
            setLastSynced(new Date());
        } catch (error) {
            console.error('Error refreshing data:', error);
        } finally {
            setIsRefreshing(false);
        }
    };

    // Realtime Supabase subscriptions
    useEffect(() => {
        const channel = supabase
            .channel('admin-realtime-channel')
            .on('postgres_changes', { event: '*', schema: 'public', table: 'bookings' }, () => refreshData())
            .on('postgres_changes', { event: '*', schema: 'public', table: 'transactions' }, () => refreshData())
            .on('postgres_changes', { event: '*', schema: 'public', table: 'bikes' }, () => refreshData())
            .on('postgres_changes', { event: '*', schema: 'public', table: 'enquiries' }, () => refreshData())
            .on('postgres_changes', { event: '*', schema: 'public', table: 'reviews' }, () => refreshData())
            .on('postgres_changes', { event: '*', schema: 'public', table: 'partner_applications' }, () => refreshData())
            .on('postgres_changes', { event: '*', schema: 'public', table: 'pickup_locations' }, () => refreshData())
            .subscribe();

        return () => {
            supabase.removeChannel(channel);
        };
    }, []);

    // Auto-refresh every 20 seconds
    useEffect(() => {
        const interval = setInterval(refreshData, 20000);
        return () => clearInterval(interval);
    }, []);

    // Initial load
    useEffect(() => {
        refreshData();
    }, []);

    const badgeCounts: Partial<Record<AdminPanel, number>> = {
        bookings: bookingAlerts.unseen.length,
        enquiries: enquiries.filter(e => e.status === 'New').length,
        reviews: reviews.filter(r => r.status === 'Pending').length,
        applications: applications.filter(a => a.status === 'New').length,
    };

    const handleNavClick = (panel: AdminPanel) => {
        setActivePanel(panel);
        setIsSidebarOpen(false);
    };

    const renderPanel = () => {
        switch (activePanel) {
            case 'bookings': return <BookingManagementPanel />;
            case 'fleet': return <BikeManagementPanel fleet={bikes} setFleet={setBikes} bikeUnits={bikeUnits} locations={locations} />;
            case 'locations': return <LocationManagementPanel locations={locations} setLocations={setLocations} bikeUnits={bikeUnits} />;
            case 'offers': return <OfferManagementPanel offers={offers} setOffers={setOffers} />;
            case 'enquiries': return <EnquiryManagementPanel enquiries={enquiries} setEnquiries={setEnquiries} />;
            case 'reviews': return <ReviewManagementPanel reviews={reviews} setReviews={setReviews} />;
            case 'transactions': return <TransactionManagementPanel transactions={transactions} setTransactions={setTransactions} />;
            case 'settlements': return <SettlementPanel />;
            case 'history': return <FleetHistoryPanel bikes={bikes} locations={locations} />;
            case 'content': return <ContentManagementPanel siteContent={siteContent} setSiteContent={setSiteContent} locations={locations} />;
            case 'pricing': return <PricingPanel bikes={bikes} setBikes={setBikes} />;
            case 'seo': return <SeoManagementPanel siteContent={siteContent} setSiteContent={setSiteContent} />;
            case 'users': return <UserManagementPanel adminUsers={adminUsers} setAdminUsers={setAdminUsers} />;
            case 'settings': return <SiteSettingsPanel siteContent={siteContent} setSiteContent={setSiteContent} />;
            case 'employees': return <EmployeesPanel employees={employees} setEmployees={setEmployees} />;
            case 'applications': return <ApplicationsPanel applications={applications} setApplications={setApplications} />;
            case 'reports': return <ReportsPanel transactions={transactions} />;
            case 'dashboard':
            default:
                return (
                    <DashboardHomePanel
                        user={user}
                        setActivePanel={setActivePanel}
                        bikes={bikes}
                        bikeUnits={bikeUnits}
                        locations={locations}
                        enquiries={enquiries}
                        reviews={reviews}
                        applications={applications}
                    />
                );
        }
    };

    const roleName = user.role?.name || 'Administrator';

    const SidebarContent = ({ collapsed }: { collapsed: boolean }) => (
        <div className="flex flex-col h-full bg-white border-r border-slate-200/80 select-none">
            {/* Brand */}
            <div className={`h-16 flex items-center border-b border-slate-100 ${collapsed ? 'justify-center px-3' : 'justify-between px-5'}`}>
                <div className="flex items-center gap-3 min-w-0">
                    <div className="w-9 h-9 rounded-xl bg-white flex items-center justify-center ring-1 ring-slate-200 p-1 shrink-0">
                        <img src="/logo-mark.png" alt="RoAd RoBo's" width={32} height={32} className="w-full h-full object-contain" />
                    </div>
                    {!collapsed && (
                        <div className="min-w-0">
                            <p className="font-heading text-[15px] font-bold tracking-tight text-slate-900 leading-tight truncate">
                                RoAd <span className="text-brand">RoBo's</span>
                            </p>
                            <p className="text-[11px] font-medium text-slate-500 leading-tight">Admin Console</p>
                        </div>
                    )}
                </div>
                {!collapsed && (
                    <IconButton label="Collapse sidebar" onClick={() => setIsSidebarCollapsed(true)} className="hidden lg:inline-flex">
                        <svg fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 19l-7-7 7-7m8 14l-7-7 7-7" /></svg>
                    </IconButton>
                )}
            </div>

            {/* Navigation */}
            <nav className="flex-1 overflow-y-auto custom-scrollbar px-3 py-4 space-y-5" aria-label="Admin navigation">
                {NAV_GROUPS.map(group => (
                    <div key={group.title}>
                        {collapsed
                            ? <div className="h-px bg-slate-100 mx-2 mb-2" />
                            : <p className="px-3 mb-1.5 text-[11px] font-semibold text-slate-400">{group.title}</p>}
                        <div className="space-y-0.5">
                            {group.items.map(item => {
                                const isActive = activePanel === item.id;
                                const count = badgeCounts[item.id] || 0;
                                return (
                                    <button
                                        key={item.id}
                                        onClick={() => handleNavClick(item.id)}
                                        title={collapsed ? item.label : undefined}
                                        aria-current={isActive ? 'page' : undefined}
                                        className={`group relative w-full flex items-center rounded-xl transition-colors ${collapsed ? 'justify-center h-10' : 'gap-3 px-3 h-10'} ${isActive
                                            ? 'bg-brand/[0.07] text-brand'
                                            : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'}`}
                                    >
                                        {isActive && <span className="absolute left-0 top-2 bottom-2 w-[3px] rounded-r-full bg-brand" />}
                                        <span className={`shrink-0 ${isActive ? 'text-brand' : 'text-slate-400 group-hover:text-slate-600'}`}>{NAV_ICONS[item.id]}</span>
                                        {!collapsed && <span className={`flex-1 text-left text-[13.5px] truncate ${isActive ? 'font-semibold' : 'font-medium'}`}>{item.label}</span>}
                                        {count > 0 && (collapsed
                                            ? <span className="absolute top-1.5 right-2 w-2 h-2 rounded-full bg-amber-500 ring-2 ring-white" />
                                            : <span className="min-w-[20px] h-5 px-1.5 rounded-full bg-amber-100 text-amber-800 text-[11px] font-semibold flex items-center justify-center tabular-nums">{count}</span>)}
                                    </button>
                                );
                            })}
                        </div>
                    </div>
                ))}
            </nav>

            {/* Account */}
            <div className={`border-t border-slate-100 ${collapsed ? 'p-3 flex flex-col items-center gap-2' : 'p-4'}`}>
                {collapsed ? (
                    <>
                        <span title={`${user.name} · ${roleName}`}><Avatar name={user.name} size="sm" /></span>
                        <IconButton label="Sign out" tone="danger" onClick={onLogout}><LogoutIcon /></IconButton>
                    </>
                ) : (
                    <div className="flex items-center gap-3">
                        <Avatar name={user.name} size="sm" />
                        <div className="flex-1 min-w-0">
                            <p className="text-[13px] font-semibold text-slate-900 truncate">{user.name}</p>
                            <p className="text-xs text-slate-500 truncate">{roleName}</p>
                        </div>
                        <IconButton label="Sign out" tone="danger" onClick={onLogout}><LogoutIcon /></IconButton>
                    </div>
                )}
            </div>
        </div>
    );

    const newEnquiries = badgeCounts.enquiries || 0;

    return (
        <div className="flex min-h-screen bg-[#F6F7F5] text-slate-800 admin-zoom-container">
            {/* Desktop sidebar */}
            <aside className={`hidden lg:flex flex-col fixed inset-y-0 left-0 z-30 transition-all duration-300 ${isSidebarCollapsed ? 'w-20' : 'w-64'}`}>
                <SidebarContent collapsed={isSidebarCollapsed} />
            </aside>

            {/* Mobile drawer */}
            <div className={`fixed inset-0 z-50 lg:hidden ${isSidebarOpen ? 'block' : 'hidden'}`}>
                <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-[2px]" onClick={() => setIsSidebarOpen(false)} />
                <aside className="fixed top-0 left-0 h-full w-72 shadow-2xl">
                    <SidebarContent collapsed={false} />
                </aside>
            </div>

            <div className={`flex-1 flex flex-col min-w-0 transition-all duration-300 ${isSidebarCollapsed ? 'lg:pl-20' : 'lg:pl-64'}`}>
                {/* Top bar */}
                <header className="sticky top-0 z-20 h-16 bg-white/90 backdrop-blur-md border-b border-slate-200/80 px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-4">
                    <div className="flex items-center gap-3 min-w-0">
                        <IconButton
                            label={isSidebarCollapsed ? 'Expand sidebar' : 'Toggle navigation'}
                            onClick={() => {
                                if (window.innerWidth >= 1024) setIsSidebarCollapsed(!isSidebarCollapsed);
                                else setIsSidebarOpen(true);
                            }}
                        >
                            <MenuAlt2Icon />
                        </IconButton>
                        <div className="min-w-0">
                            <p className="text-[11px] font-medium text-slate-400 leading-tight">{PANEL_GROUP[activePanel]}</p>
                            <p className="text-[15px] font-semibold text-slate-900 leading-tight truncate">{PANEL_LABEL[activePanel]}</p>
                        </div>
                    </div>

                    <div className="flex items-center gap-1.5 sm:gap-3">
                        <span className="hidden md:inline-flex items-center gap-2 text-xs text-slate-500">
                            <span className="relative flex w-2 h-2">
                                <span className="absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-60 animate-ping" />
                                <span className="relative inline-flex w-2 h-2 rounded-full bg-emerald-500" />
                            </span>
                            {lastSynced ? `Live · updated ${lastSynced.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })}` : 'Connecting…'}
                        </span>
                        <IconButton label="Refresh data" onClick={refreshData} disabled={isRefreshing}>
                            <span className={isRefreshing ? 'animate-spin' : ''}><RefreshGlyph /></span>
                        </IconButton>
                        <div className="relative">
                            <button
                                onClick={() => setIsBellOpen(o => !o)}
                                title={bookingAlerts.unseen.length ? `${bookingAlerts.unseen.length} new bookings` : 'Booking alerts'}
                                aria-label="Booking alerts"
                                aria-haspopup="dialog"
                                aria-expanded={isBellOpen}
                                className="relative inline-flex items-center justify-center w-8 h-8 rounded-lg text-slate-500 hover:text-brand hover:bg-brand/[0.07] transition-colors"
                            >
                                <BellGlyph />
                                {bookingAlerts.unseen.length > 0 && <span className="absolute -top-0.5 -right-0.5 min-w-[16px] h-4 px-1 rounded-full bg-rose-500 text-white text-[10px] font-bold flex items-center justify-center">{bookingAlerts.unseen.length}</span>}
                            </button>
                            {isBellOpen && (
                                <>
                                    <div className="fixed inset-0 z-10" onClick={() => setIsBellOpen(false)} />
                                    <div role="dialog" aria-label="New bookings" className="absolute right-0 mt-2 w-80 z-20 bg-white rounded-xl border border-slate-200 shadow-lg">
                                        <div className="flex items-center justify-between px-4 py-3 border-b border-slate-100">
                                            <p className="text-[13px] font-semibold text-slate-900">New bookings</p>
                                            {bookingAlerts.unseen.length > 0 && <button onClick={markBookingsSeen} className="text-xs font-medium text-brand hover:underline">Mark all seen</button>}
                                        </div>
                                        <div className="max-h-80 overflow-y-auto">
                                            {bookingAlerts.unseen.length === 0
                                                ? <p className="px-4 py-6 text-center text-xs text-slate-500">No new bookings since you last checked.</p>
                                                : bookingAlerts.unseen.map(b => (
                                                    <button key={b.bookingId} onClick={() => { setIsBellOpen(false); setActivePanel('bookings'); }} className="w-full text-left px-4 py-2.5 hover:bg-slate-50 border-b border-slate-50 last:border-0">
                                                        <p className="text-[13px] font-semibold text-slate-900 truncate">{b.bike} · {formatINR(b.amount)}</p>
                                                        <p className="text-xs text-slate-500 truncate">{b.customer} · pickup {b.pickup} · {b.paymentMode === 'ONLINE' ? 'Paid' : 'Cash'}</p>
                                                    </button>
                                                ))}
                                        </div>
                                        <div className="px-4 py-2.5 border-t border-slate-100 flex items-center justify-between gap-2">
                                            {bookingAlerts.permission === 'default' && <button onClick={bookingAlerts.enableDesktopAlerts} className="text-xs font-medium text-brand hover:underline">Enable desktop alerts</button>}
                                            {bookingAlerts.permission === 'granted' && <span className="text-xs text-emerald-600">Desktop alerts on</span>}
                                            {bookingAlerts.permission === 'denied' && <span className="text-xs text-slate-500">Desktop alerts blocked in browser settings</span>}
                                            {bookingAlerts.permission === 'unsupported' && <span className="text-xs text-slate-500">Sound and pop-up alerts on</span>}
                                            <button onClick={bookingAlerts.testSound} className="text-xs font-medium text-slate-500 hover:text-slate-800">Test sound</button>
                                        </div>
                                    </div>
                                </>
                            )}
                        </div>
                        <button
                            onClick={() => setActivePanel('enquiries')}
                            title={newEnquiries ? `${newEnquiries} new enquiries` : 'Enquiries'}
                            aria-label="Enquiries"
                            className="relative inline-flex items-center justify-center w-8 h-8 rounded-lg text-slate-500 hover:text-brand hover:bg-brand/[0.07] transition-colors"
                        >
                            <ChatGlyph />
                            {newEnquiries > 0 && <span className="absolute -top-0.5 -right-0.5 min-w-[16px] h-4 px-1 rounded-full bg-amber-500 text-white text-[10px] font-bold flex items-center justify-center">{newEnquiries}</span>}
                        </button>

                        <div className="relative pl-2 sm:pl-3 border-l border-slate-200">
                            <button
                                onClick={() => setIsUserMenuOpen(o => !o)}
                                className="flex items-center gap-2.5 rounded-xl p-1 pr-2 hover:bg-slate-50 transition-colors"
                                aria-haspopup="menu"
                                aria-expanded={isUserMenuOpen}
                            >
                                <Avatar name={user.name} size="sm" />
                                <span className="hidden sm:block text-left">
                                    <span className="block text-[13px] font-semibold text-slate-900 leading-tight">{user.name}</span>
                                    <span className="block text-[11px] text-slate-500 leading-tight">{roleName}</span>
                                </span>
                                <svg className="hidden sm:block w-4 h-4 text-slate-400" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" /></svg>
                            </button>
                            {isUserMenuOpen && (
                                <>
                                    <div className="fixed inset-0 z-10" onClick={() => setIsUserMenuOpen(false)} />
                                    <div role="menu" className="absolute right-0 mt-2 w-56 z-20 bg-white rounded-xl border border-slate-200 shadow-lg py-1.5">
                                        <div className="px-3.5 py-2 border-b border-slate-100 mb-1">
                                            <p className="text-[13px] font-semibold text-slate-900 truncate">{user.name}</p>
                                            <p className="text-xs text-slate-500 truncate">{user.email}</p>
                                        </div>
                                        <button role="menuitem" onClick={() => { setIsUserMenuOpen(false); setActivePanel('settings'); }} className="w-full text-left px-3.5 py-2 text-[13px] text-slate-700 hover:bg-slate-50">Site settings</button>
                                        <button role="menuitem" onClick={onLogout} className="w-full text-left px-3.5 py-2 text-[13px] text-rose-600 hover:bg-rose-50 flex items-center gap-2"><LogoutIcon className="w-4 h-4" /> Sign out</button>
                                    </div>
                                </>
                            )}
                        </div>
                    </div>
                </header>

                <main className="flex-1 px-4 sm:px-6 lg:px-8 py-6 lg:py-8 w-full max-w-[1600px] mx-auto">
                    {renderPanel()}
                </main>

                {/* Live "booking received" alarm: rings until acknowledged */}
                {bookingAlerts.pending.length > 0 && (
                    <div className="fixed bottom-4 right-4 z-[70] w-[calc(100%-2rem)] max-w-sm" role="alertdialog" aria-live="assertive" aria-label="New booking alert">
                        <div className="bg-white rounded-2xl border-2 border-emerald-500 shadow-2xl overflow-hidden">
                            <div className="flex items-center gap-3 px-4 py-3 bg-emerald-600 text-white">
                                <span className="relative flex w-9 h-9 shrink-0 items-center justify-center rounded-full bg-white/15">
                                    <span className="absolute inline-flex h-full w-full rounded-full bg-white/40 animate-ping" />
                                    <span className="relative"><BellGlyph /></span>
                                </span>
                                <div className="min-w-0">
                                    <p className="text-sm font-bold leading-tight">{bookingAlerts.pending.length === 1 ? 'New booking received' : `${bookingAlerts.pending.length} new bookings received`}</p>
                                    <p className="text-[11px] text-emerald-50 leading-tight">Alarm keeps ringing until acknowledged</p>
                                </div>
                            </div>
                            <div className="max-h-56 overflow-y-auto divide-y divide-slate-100">
                                {bookingAlerts.pending.map(b => (
                                    <div key={b.bookingId} className="px-4 py-2.5">
                                        <p className="text-[13px] font-semibold text-slate-900 truncate">{b.bike} · {formatINR(b.amount)} {b.paymentMode === 'ONLINE' ? 'paid' : 'cash'}</p>
                                        <p className="text-xs text-slate-500 truncate">{b.customer} · pickup {b.pickup}</p>
                                        <p className="text-[11px] font-mono text-slate-400 truncate">{b.bookingId}</p>
                                    </div>
                                ))}
                            </div>
                            {bookingAlerts.soundBlocked && (
                                <button onClick={bookingAlerts.testSound} className="w-full px-4 py-2 text-xs font-medium text-amber-800 bg-amber-50 border-t border-amber-200 hover:bg-amber-100">
                                    Browser blocked the alarm sound. Tap here to turn sound on.
                                </button>
                            )}
                            <div className="flex gap-2 p-3 border-t border-slate-100">
                                <button onClick={() => bookingAlerts.acknowledge()} className="flex-1 h-10 rounded-xl bg-emerald-600 text-white text-sm font-semibold hover:bg-emerald-700">Acknowledge</button>
                                <button onClick={() => { bookingAlerts.acknowledge(); setActivePanel('bookings'); }} className="flex-1 h-10 rounded-xl border border-slate-200 text-slate-700 text-sm font-semibold hover:bg-slate-50">View bookings</button>
                            </div>
                        </div>
                    </div>
                )}
            </div>
        </div>
    );
};

/* ================================================================ Dashboard */

const statusToneForUnit = (status: string): { tone: Tone; label: string; bar: string } => {
    const s = (status || '').toLowerCase();
    if (s === 'ready') return { tone: 'success', label: 'Ready', bar: 'bg-emerald-500' };
    if (s === 'rented') return { tone: 'brand', label: 'On rent', bar: 'bg-brand' };
    if (s.includes('service')) return { tone: 'warning', label: 'In service', bar: 'bg-amber-400' };
    return { tone: 'neutral', label: status || 'Other', bar: 'bg-slate-300' };
};

const greeting = () => {
    const h = new Date().getHours();
    return h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening';
};

const DashboardHomePanel: React.FC<{
    user: AdminUser;
    setActivePanel: (panel: AdminPanel) => void;
    bikes: Bike[];
    bikeUnits: BikeUnit[];
    locations: PickupLocation[];
    enquiries: Enquiry[];
    reviews: Review[];
    applications: Application[];
}> = ({ user, setActivePanel, bikes, bikeUnits, locations, enquiries, reviews, applications }) => {
    const [stats, setStats] = useState({ totalBookings: 0, totalRevenue: 0 });
    const [bookings, setBookings] = useState<AdminBooking[]>([]);
    const [loadingBookings, setLoadingBookings] = useState(true);
    const [scheduleTab, setScheduleTab] = useState<'pickups' | 'returns'>('pickups');

    const now = new Date();
    const monthLabel = now.toLocaleString('en-IN', { month: 'long' });

    // Month-to-date KPIs (cash bookings + Razorpay settlements, as computed by the API)
    useEffect(() => {
        api.admin.getDashboardStats({ year: now.getFullYear(), month: now.getMonth() + 1 })
            .then((data: any) => { if (data) setStats({ totalBookings: data.totalBookings || 0, totalRevenue: data.totalRevenue || 0 }); })
            .catch(console.error);
    }, []);

    // Bookings from the last 6 months power the live operational widgets
    useEffect(() => {
        let cancelled = false;
        const load = async () => {
            const since = new Date(now.getFullYear(), now.getMonth() - 5, 1).toISOString();
            const { data, error } = await supabase
                .from('bookings')
                .select('*')
                .gte('created_at', since)
                .order('created_at', { ascending: false })
                .limit(1000);
            if (cancelled) return;
            if (error) console.error('Overview bookings fetch failed:', error);
            setBookings((data || []).map(normaliseBooking));
            setLoadingBookings(false);
        };
        load();
        const interval = setInterval(load, 30000);
        return () => { cancelled = true; clearInterval(interval); };
    }, []);

    const ops = useMemo(() => {
        const t = new Date();
        const todayKey = `${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, '0')}-${String(t.getDate()).padStart(2, '0')}`;
        const live = bookings.filter(b => (b.status || '').toLowerCase() !== 'cancelled');
        const active = live.filter(b => {
            const { start, end } = bookingWindow(b);
            return start && end && start <= t && t < end;
        });
        const pickupsToday = live.filter(b => b.pickup_date === todayKey).sort((a, b) => (a.pickup_time || '').localeCompare(b.pickup_time || ''));
        const returnsToday = live.filter(b => b.drop_date === todayKey).sort((a, b) => (a.drop_time || '').localeCompare(b.drop_time || ''));
        const unpaid = live.filter(b => !isPaidStatus(b.payment_status));
        return { active, pickupsToday, returnsToday, unpaid, unpaidValue: unpaid.reduce((s, b) => s + b.total_fare, 0) };
    }, [bookings]);

    const revenueTrend = useMemo(() => {
        const months: { key: string; month: string; revenue: number; bookings: number }[] = [];
        for (let i = 5; i >= 0; i--) {
            const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
            months.push({ key: `${d.getFullYear()}-${d.getMonth()}`, month: d.toLocaleString('en-IN', { month: 'short' }), revenue: 0, bookings: 0 });
        }
        const index = new Map(months.map((m, i) => [m.key, i]));
        bookings.forEach(b => {
            const d = new Date(b.created_at);
            const i = index.get(`${d.getFullYear()}-${d.getMonth()}`);
            if (i === undefined) return;
            months[i].bookings += 1;
            if (isPaidStatus(b.payment_status)) months[i].revenue += b.total_fare;
        });
        return months;
    }, [bookings]);
    const hasTrend = revenueTrend.some(m => m.revenue > 0 || m.bookings > 0);

    const fleet = useMemo(() => {
        const groups = new Map<string, { label: string; tone: Tone; bar: string; count: number }>();
        bikeUnits.forEach(u => {
            const meta = statusToneForUnit(u.status);
            const g = groups.get(meta.label) || { ...meta, count: 0 };
            g.count += 1;
            groups.set(meta.label, g);
        });
        const order = ['Ready', 'On rent', 'In service'];
        const list = [...groups.values()].sort((a, b) => (order.indexOf(a.label) + 1 || 99) - (order.indexOf(b.label) + 1 || 99));
        const ready = groups.get('Ready')?.count || 0;
        const rented = groups.get('On rent')?.count || 0;
        return { list, total: bikeUnits.length, ready, rented };
    }, [bikeUnits]);

    const activeHubs = locations.filter(l => l.status === 'active' || l.status === 'busy' || l.status === 'Live').length;

    const attention = [
        { label: 'New enquiries', count: enquiries.filter(e => e.status === 'New').length, panel: 'enquiries' as AdminPanel, icon: <ChatGlyph />, tone: 'info' as Tone },
        { label: 'Reviews awaiting approval', count: reviews.filter(r => r.status === 'Pending').length, panel: 'reviews' as AdminPanel, icon: <StarGlyph />, tone: 'warning' as Tone },
        { label: 'New partner applications', count: applications.filter(a => a.status === 'New').length, panel: 'applications' as AdminPanel, icon: <BriefcaseGlyph />, tone: 'brand' as Tone },
        { label: 'Unpaid bookings', count: ops.unpaid.length, detail: ops.unpaid.length ? `${formatINR(ops.unpaidValue)} outstanding` : undefined, panel: 'bookings' as AdminPanel, icon: <RupeeGlyph />, tone: 'danger' as Tone },
    ];
    const attentionTotal = attention.reduce((s, a) => s + a.count, 0);

    const schedule = scheduleTab === 'pickups' ? ops.pickupsToday : ops.returnsToday;

    return (
        <div className="space-y-6">
            <PageHeader
                title={`${greeting()}, ${user.name}`}
                description={`${now.toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })} · here's what's happening across your fleet today.`}
                actions={<>
                    <Button variant="secondary" icon={<ChartGlyph />} onClick={() => setActivePanel('reports')}>Reports</Button>
                    <Button icon={<CalendarGlyph />} onClick={() => setActivePanel('bookings')}>View bookings</Button>
                </>}
            />

            {/* KPIs */}
            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
                <StatCard label={`Revenue · ${monthLabel}`} value={formatINR(stats.totalRevenue)} hint="Paid cash bookings + online settlements" icon={<RupeeGlyph />} tone="brand" onClick={() => setActivePanel('reports')} />
                <StatCard label={`Bookings · ${monthLabel}`} value={stats.totalBookings.toLocaleString('en-IN')} hint="Created this month" icon={<CalendarGlyph />} tone="info" onClick={() => setActivePanel('bookings')} />
                <StatCard label="Active rentals" value={loadingBookings ? '—' : ops.active.length} hint={loadingBookings ? 'Loading…' : `${ops.returnsToday.length} due back today`} icon={<BoltGlyph />} tone="success" onClick={() => setActivePanel('bookings')} />
                <StatCard
                    label="Bikes ready to rent"
                    value={fleet.total ? <>{fleet.ready}<span className="text-base font-semibold text-slate-400"> / {fleet.total}</span></> : 0}
                    hint={fleet.total ? `${Math.round((fleet.rented / fleet.total) * 100)}% of units on rent now` : `${bikes.length} models · no units registered`}
                    icon={<BikeGlyph />}
                    tone="warning"
                    onClick={() => setActivePanel('fleet')}
                />
            </div>

            {/* Trend + attention */}
            <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
                <Panel className="xl:col-span-8">
                    <PanelHeader title="Paid booking value" description="Last 6 months, by booking date" actions={<Button variant="ghost" size="sm" onClick={() => setActivePanel('reports')}>Full report <ArrowRightGlyph /></Button>} />
                    <div className="px-3 sm:px-4 pb-4 h-72">
                        {loadingBookings ? (
                            <div className="h-full flex items-center justify-center"><Spinner /></div>
                        ) : !hasTrend ? (
                            <EmptyState icon={<ChartGlyph />} title="No bookings in the last 6 months" description="Revenue will chart here as soon as the first bookings are paid." />
                        ) : (
                            <ResponsiveContainer width="100%" height="100%">
                                <BarChart data={revenueTrend} margin={{ top: 8, right: 12, left: 4, bottom: 0 }}>
                                    <CartesianGrid stroke="#EEF0F3" vertical={false} />
                                    <XAxis dataKey="month" tickLine={false} axisLine={false} tick={{ fill: '#64748B', fontSize: 12 }} />
                                    <YAxis tickLine={false} axisLine={false} width={64} tick={{ fill: '#64748B', fontSize: 12 }} tickFormatter={(v) => v >= 1000 ? `₹${Math.round(v / 1000)}k` : `₹${v}`} />
                                    <Tooltip
                                        cursor={{ fill: 'rgba(8,76,62,0.05)' }}
                                        contentStyle={{ borderRadius: 12, border: '1px solid #E2E8F0', boxShadow: '0 8px 24px rgba(15,23,42,0.08)', fontSize: 12 }}
                                        formatter={(value: any, _n: any, item: any) => [`${formatINR(Number(value))} · ${item?.payload?.bookings ?? 0} bookings`, 'Paid value']}
                                    />
                                    <Bar dataKey="revenue" fill="#084C3E" radius={[6, 6, 0, 0]} maxBarSize={44} />
                                </BarChart>
                            </ResponsiveContainer>
                        )}
                    </div>
                </Panel>

                <Panel className="xl:col-span-4 flex flex-col">
                    <PanelHeader title="Needs attention" description={attentionTotal ? `${attentionTotal} items waiting on you` : 'Nothing waiting on you'} />
                    <div className="px-3 pb-3 flex-1">
                        {attentionTotal === 0 ? (
                            <EmptyState compact icon={<CheckGlyph />} title="All caught up" description="New enquiries, reviews and unpaid bookings will show up here." />
                        ) : (
                            <ul className="space-y-1">
                                {attention.map(a => (
                                    <li key={a.label}>
                                        <button
                                            onClick={() => setActivePanel(a.panel)}
                                            className={`w-full flex items-center gap-3 rounded-xl px-3 py-3 text-left transition-colors hover:bg-slate-50 ${a.count === 0 ? 'opacity-50' : ''}`}
                                        >
                                            <span className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${a.count ? 'bg-slate-100 text-slate-600' : 'bg-slate-50 text-slate-400'}`}>{a.icon}</span>
                                            <span className="flex-1 min-w-0">
                                                <span className="block text-[13.5px] font-medium text-slate-800">{a.label}</span>
                                                {a.detail && <span className="block text-xs text-slate-500">{a.detail}</span>}
                                            </span>
                                            {a.count > 0 ? <Badge tone={a.tone} dot={false}>{a.count}</Badge> : <span className="text-xs text-slate-400">0</span>}
                                        </button>
                                    </li>
                                ))}
                            </ul>
                        )}
                    </div>
                </Panel>
            </div>

            {/* Schedule + fleet */}
            <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
                <Panel className="xl:col-span-7">
                    <PanelHeader
                        title="Today's schedule"
                        description="Pickups and returns booked for today"
                        actions={<Segmented
                            value={scheduleTab}
                            onChange={setScheduleTab}
                            options={[{ value: 'pickups', label: 'Pickups', count: ops.pickupsToday.length }, { value: 'returns', label: 'Returns', count: ops.returnsToday.length }]}
                        />}
                    />
                    {loadingBookings ? (
                        <div className="py-12 flex justify-center"><Spinner /></div>
                    ) : schedule.length === 0 ? (
                        <EmptyState compact icon={<ClockGlyph />} title={scheduleTab === 'pickups' ? 'No pickups today' : 'No returns today'} description="Bookings scheduled for today will be listed here with times and hubs." />
                    ) : (
                        <ul className="divide-y divide-slate-100 border-t border-slate-100">
                            {schedule.slice(0, 6).map(b => (
                                <li key={b.id} className="flex items-center gap-4 px-5 sm:px-6 py-3">
                                    <span className="w-16 shrink-0 text-sm font-semibold text-slate-900 tabular-nums">{(scheduleTab === 'pickups' ? b.pickup_time : b.drop_time) || '—'}</span>
                                    <Avatar name={b.user_name} size="sm" />
                                    <span className="flex-1 min-w-0">
                                        <span className="block text-[13.5px] font-medium text-slate-900 truncate">{b.user_name}</span>
                                        <span className="block text-xs text-slate-500 truncate">{b.bike_name}{b.pickup_location ? ` · ${b.pickup_location}` : ''}</span>
                                    </span>
                                    <Badge tone={isPaidStatus(b.payment_status) ? 'success' : 'warning'}>{isPaidStatus(b.payment_status) ? 'Paid' : 'Unpaid'}</Badge>
                                </li>
                            ))}
                        </ul>
                    )}
                    {schedule.length > 6 && (
                        <div className="px-6 py-3 border-t border-slate-100"><Button variant="ghost" size="sm" onClick={() => setActivePanel('bookings')}>View all {schedule.length} <ArrowRightGlyph /></Button></div>
                    )}
                </Panel>

                <Panel className="xl:col-span-5 flex flex-col">
                    <PanelHeader title="Fleet status" description={fleet.total ? `${fleet.total} registered units across ${bikes.length} models` : 'Live unit availability'} actions={<Button variant="ghost" size="sm" onClick={() => setActivePanel('fleet')}>Manage <ArrowRightGlyph /></Button>} />
                    <div className="px-5 sm:px-6 pb-5 flex-1 flex flex-col">
                        {fleet.total === 0 ? (
                            <EmptyState compact icon={<BikeGlyph />} title="No bike units registered" description="Add individual units (with registration numbers) to track availability here." />
                        ) : (
                            <>
                                <div className="flex h-3 rounded-full overflow-hidden bg-slate-100" role="img" aria-label="Fleet status distribution">
                                    {fleet.list.map(g => (
                                        <div key={g.label} className={g.bar} style={{ width: `${(g.count / fleet.total) * 100}%` }} title={`${g.label}: ${g.count}`} />
                                    ))}
                                </div>
                                <ul className="mt-5 space-y-3">
                                    {fleet.list.map(g => (
                                        <li key={g.label} className="flex items-center gap-3 text-sm">
                                            <span className={`w-2.5 h-2.5 rounded-full ${g.bar}`} />
                                            <span className="flex-1 text-slate-600">{g.label}</span>
                                            <span className="font-semibold text-slate-900 tabular-nums">{g.count}</span>
                                            <span className="w-12 text-right text-xs text-slate-400 tabular-nums">{Math.round((g.count / fleet.total) * 100)}%</span>
                                        </li>
                                    ))}
                                </ul>
                            </>
                        )}
                        <button onClick={() => setActivePanel('locations')} className="mt-auto pt-5 flex items-center gap-3 text-left group">
                            <span className="w-9 h-9 rounded-xl bg-brand/[0.07] text-brand flex items-center justify-center"><PinGlyph /></span>
                            <span className="flex-1">
                                <span className="block text-[13.5px] font-medium text-slate-800">Pickup hubs</span>
                                <span className="block text-xs text-slate-500">{activeHubs} of {locations.length} accepting pickups</span>
                            </span>
                            <span className="text-slate-400 group-hover:text-brand transition-colors"><ArrowRightGlyph /></span>
                        </button>
                    </div>
                </Panel>
            </div>

            {/* Recent bookings */}
            <Panel>
                <PanelHeader title="Recent bookings" description="Latest reservations across all hubs" actions={<Button variant="secondary" size="sm" onClick={() => setActivePanel('bookings')}>View all</Button>} />
                {loadingBookings ? (
                    <div className="py-12 flex justify-center"><Spinner /></div>
                ) : bookings.length === 0 ? (
                    <EmptyState icon={<CalendarGlyph />} title="No bookings yet" description="New customer bookings will appear here in real time." />
                ) : (
                    <div className={table.wrap}>
                        <table className={table.table}>
                            <thead className={table.thead}>
                                <tr>
                                    <th className={table.th}>Booking</th>
                                    <th className={table.th}>Customer</th>
                                    <th className={table.th}>Bike</th>
                                    <th className={table.th}>Pickup</th>
                                    <th className={`${table.th} text-right`}>Amount</th>
                                    <th className={table.th}>Payment</th>
                                </tr>
                            </thead>
                            <tbody className={table.tbody}>
                                {bookings.slice(0, 6).map(b => (
                                    <tr key={b.id} className={table.tr}>
                                        <td className={`${table.td} font-mono text-xs font-medium text-slate-900`}>{b.booking_id || b.id.slice(0, 8)}</td>
                                        <td className={table.td}>
                                            <div className="flex items-center gap-3">
                                                <Avatar name={b.user_name} size="sm" />
                                                <div className="min-w-0">
                                                    <p className="font-medium text-slate-900 truncate">{b.user_name}</p>
                                                    <p className="text-xs text-slate-500">{b.user_phone}</p>
                                                </div>
                                            </div>
                                        </td>
                                        <td className={table.td}>{b.bike_name}</td>
                                        <td className={`${table.td} whitespace-nowrap`}>{formatDate(b.pickup_date)}<span className="text-slate-400"> · {b.pickup_time}</span></td>
                                        <td className={`${table.td} text-right font-semibold text-slate-900 tabular-nums`}>{formatINR(b.total_fare)}</td>
                                        <td className={table.td}><Badge tone={isPaidStatus(b.payment_status) ? 'success' : 'warning'}>{isPaidStatus(b.payment_status) ? 'Paid' : 'Pending'}</Badge></td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                )}
            </Panel>
        </div>
    );
};

/* ================================================================ Fleet */

const BikeFormModal: React.FC<{ bike: Bike | null; onSave: (bikeData: Bike) => void; onClose: () => void }> = ({ bike, onSave, onClose }) => {
    const [formData, setFormData] = useState<Partial<Bike>>(bike || {
        name: '', type: 'Scooter', availability: 'Available', specs: { cc: '', transmission: 'Automatic' },
        price: { hour: 0, day: 0, week: 0, month: 0 }, deposit: 0,
        images: ['', '', ''], kmLimit: { hour: 0, day: 0, week: 0, month: 0 }, excessKmCharge: 0, minBookingDur: { hour: 0, day: 0 },
        colorVariants: []
    } as any);

    const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
        const { name, value } = e.target;
        if (name.startsWith('price.')) {
            const key = name.split('.')[1] as keyof Bike['price'];
            setFormData(prev => ({ ...prev, price: { ...prev.price!, [key]: Number(value) } }));
        } else if (name.startsWith('specs.')) {
            const key = name.split('.')[1] as keyof Bike['specs'];
            setFormData(prev => ({ ...prev, specs: { ...prev.specs!, [key]: value } }));
        } else if (name.startsWith('images.')) {
            const index = Number(name.split('.')[1]);
            const newImages = [...(formData.images || ['', '', ''])];
            newImages[index] = value;
            setFormData(prev => ({ ...prev, images: newImages }));
        } else {
            setFormData(prev => ({ ...prev, [name]: value }));
        }
    };

    return (
        <Modal
            as="form"
            size="lg"
            title={bike ? `Edit ${bike.name}` : 'Add bike model'}
            description="Model details, pricing and media shown to customers."
            onClose={onClose}
            onSubmit={(e) => { e.preventDefault(); onSave(formData as Bike); }}
            footer={<><Button variant="secondary" onClick={onClose}>Cancel</Button><Button type="submit">{bike ? 'Save changes' : 'Add model'}</Button></>}
        >
            <div className="space-y-6">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <Field label="Model name" htmlFor="bike-name"><input id="bike-name" type="text" name="name" value={formData.name} onChange={handleChange} className={inputCls} placeholder="e.g. Ather 450X" required /></Field>
                    <Field label="Type" htmlFor="bike-type"><select id="bike-type" name="type" value={formData.type} onChange={handleChange} className={inputCls}><option>Scooter</option><option>Geared</option><option>Electric</option><option>Superbike</option></select></Field>
                    <Field label="Engine / range" htmlFor="bike-cc"><input id="bike-cc" type="text" name="specs.cc" value={formData.specs?.cc} onChange={handleChange} className={inputCls} placeholder="e.g. 146 km range" /></Field>
                    <Field label="Transmission" htmlFor="bike-tx"><select id="bike-tx" name="specs.transmission" value={formData.specs?.transmission} onChange={handleChange} className={inputCls}><option>Automatic</option><option>Manual</option></select></Field>
                </div>

                <div>
                    <p className="text-sm font-semibold text-slate-900 mb-3">Pricing</p>
                    <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                        <Field label="Per hour (₹)" htmlFor="bike-hour"><input id="bike-hour" type="number" min={0} name="price.hour" value={formData.price?.hour ?? 0} onChange={handleChange} className={inputCls} /></Field>
                        <Field label="Per day (₹)" htmlFor="bike-day"><input id="bike-day" type="number" min={0} name="price.day" value={formData.price?.day ?? 0} onChange={handleChange} className={inputCls} /></Field>
                        <Field label="Per week (₹)" htmlFor="bike-week"><input id="bike-week" type="number" min={0} name="price.week" value={formData.price?.week ?? 0} onChange={handleChange} className={inputCls} /></Field>
                        <Field label="Per month (₹)" htmlFor="bike-month"><input id="bike-month" type="number" min={0} name="price.month" value={formData.price?.month ?? 0} onChange={handleChange} className={inputCls} /></Field>
                        <Field label="Quarterly (₹)" htmlFor="bike-quarterly"><input id="bike-quarterly" type="number" min={0} name="price.quarterly" value={formData.price?.quarterly ?? 0} onChange={handleChange} className={inputCls} /></Field>
                        <Field label="Yearly (₹)" htmlFor="bike-yearly"><input id="bike-yearly" type="number" min={0} name="price.yearly" value={formData.price?.yearly ?? 0} onChange={handleChange} className={inputCls} /></Field>
                        <Field label="Deposit (₹)" htmlFor="bike-dep"><input id="bike-dep" type="number" min={0} name="deposit" value={formData.deposit ?? 0} onChange={handleChange} className={inputCls} /></Field>
                        <Field label="Availability" htmlFor="bike-av"><select id="bike-av" name="availability" value={formData.availability} onChange={handleChange} className={inputCls}><option>Available</option><option>Limited</option><option>Coming Soon</option></select></Field>
                    </div>
                </div>

                <div>
                    <p className="text-sm font-semibold text-slate-900 mb-3">Images</p>
                    <div className="space-y-3">
                        <input type="text" name="images.0" value={formData.images?.[0]} onChange={handleChange} className={inputCls} placeholder="Primary image URL" aria-label="Primary image URL" />
                        <input type="text" name="images.1" value={formData.images?.[1]} onChange={handleChange} className={inputCls} placeholder="Secondary image URL" aria-label="Secondary image URL" />
                        <input type="text" name="images.2" value={formData.images?.[2]} onChange={handleChange} className={inputCls} placeholder="Thumbnail URL" aria-label="Thumbnail URL" />
                    </div>
                </div>

                <div>
                    <p className="text-sm font-semibold text-slate-900 mb-3">Colour options</p>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        {(formData.colorVariants || []).map((cv, idx) => (
                            <div key={idx} className="flex items-center gap-2 rounded-xl border border-slate-200 pl-2 pr-1 h-11">
                                <span className="w-6 h-6 rounded-md ring-1 ring-slate-200 shrink-0" style={{ backgroundColor: cv.colorName.toLowerCase() || '#eee' }} />
                                <input
                                    placeholder="Colour name"
                                    aria-label="Colour name"
                                    value={cv.colorName}
                                    onChange={(e) => {
                                        const newVariants = [...(formData.colorVariants || [])];
                                        newVariants[idx].colorName = e.target.value;
                                        setFormData(prev => ({ ...prev, colorVariants: newVariants }));
                                    }}
                                    className="flex-1 min-w-0 bg-transparent text-sm focus:outline-none"
                                />
                                <IconButton label="Remove colour" tone="danger" onClick={() => setFormData(prev => ({ ...prev, colorVariants: prev.colorVariants?.filter((_, i) => i !== idx) }))}><XIcon /></IconButton>
                            </div>
                        ))}
                        <button
                            type="button"
                            onClick={() => setFormData(prev => ({ ...prev, colorVariants: [...(prev.colorVariants || []), { colorName: '', imageUrl: '' }] }))}
                            className="h-11 rounded-xl border border-dashed border-slate-300 text-sm font-medium text-slate-500 hover:border-brand/40 hover:text-brand hover:bg-brand/[0.03] transition-colors inline-flex items-center justify-center gap-2"
                        >
                            <PlusGlyph /> Add colour
                        </button>
                    </div>
                </div>
            </div>
        </Modal>
    );
};

const availabilityTone = (a: string): Tone => a === 'Available' ? 'success' : a === 'Limited' ? 'warning' : 'info';

const BikeManagementPanel: React.FC<{ fleet: Bike[]; setFleet: React.Dispatch<React.SetStateAction<Bike[]>>; bikeUnits: BikeUnit[]; locations: PickupLocation[] }> = ({ fleet, setFleet, locations }) => {
    const [isModalOpen, setIsModalOpen] = useState(false);
    const [stockBike, setStockBike] = useState<Bike | null>(null);
    const hub = useHubFleet();
    const [editingBike, setEditingBike] = useState<Bike | null>(null);
    const [query, setQuery] = useState('');

    const handleAdd = () => { setEditingBike(null); setIsModalOpen(true); };
    const handleEdit = (bike: Bike) => { setEditingBike(bike); setIsModalOpen(true); };
    const handleDelete = async (id: number) => {
        if (window.confirm('Delete this bike model? All of its registered units will be deleted too.')) {
            const allUnits = await api.admin.getBikeUnits();
            const associatedUnits = allUnits.filter((u: any) => Number(u.bike_id) === Number(id));
            for (const unit of associatedUnits) {
                await api.admin.deleteBikeUnit(unit.id);
            }
            await api.admin.deleteBike(id);
            setFleet(currentFleet => currentFleet.filter(b => b.id !== id));
        }
    };
    const handleSave = async (bikeData: Bike) => {
        if (bikeData.id) {
            await api.admin.updateBike(bikeData.id, bikeData);
            setFleet(prev => prev.map(b => b.id === bikeData.id ? bikeData : b));
        } else {
            const response = await api.admin.createBike(bikeData);
            setFleet(prev => [...prev, { ...bikeData, id: response.id }]);
        }
        setIsModalOpen(false);
    };

    // Same server count customers see ("free right now, all hubs"), so admin and site always match.
    // Models without hub units fall back to their single shared stock until staff add hub counts.
    const slotsKey = useMemo(() => ({}), [fleet, hub.bookings, hub.repairs, hub.stock]); // new key only when bikes, bookings, repairs or units change
    const slots = useBikeAvailability(null, slotsKey);
    const unitStats = (bikeId: number) => {
        const perHub = hub.stock[bikeId] || {};
        const hubs = Object.keys(perHub).filter(k => perHub[Number(k)] > 0).length;
        const slot = slots?.[bikeId];
        const total = slot?.units ?? 0;
        const ready = slot?.available ?? 0;
        const repair = hub.live.filter(r => r.bikeId === bikeId).reduce((a, r) => a + r.inRepair, 0);
        return { total, ready, repair, rented: Math.max(0, total - ready - repair), hubs };
    };
    // Models a customer can book right now (same rule as the site's bike cards).
    const isRentable = (b: Bike) => ['Available', 'Limited'].includes(b.availability) && b.type === 'Electric';
    const rentable = fleet.filter(isRentable);
    const kpi = rentable.reduce((a, b) => { const s = unitStats(b.id); return { units: a.units + s.total, ready: a.ready + s.ready, rented: a.rented + s.rented, repair: a.repair + s.repair }; }, { units: 0, ready: 0, rented: 0, repair: 0 });
    const liveModels = fleet.filter(b => b.availability !== 'Archived').length;

    const visible = fleet.filter(b => !query || `${b.name} ${b.type}`.toLowerCase().includes(query.toLowerCase()));

    return (
        <div>
            <PageHeader title="Bike fleet" description="Models customers can book, their pricing, and how many units are ready." actions={<Button icon={<PlusGlyph />} onClick={handleAdd}>Add model</Button>} />

            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
                <StatCard label="Models" value={liveModels} hint={`${rentable.length} bookable now${fleet.length > liveModels ? ` · ${fleet.length - liveModels} archived` : ''}`} icon={<BikeGlyph />} />
                <StatCard label="Bookable units" value={kpi.units} hint="Units of models customers can book" icon={<TagGlyph />} tone="neutral" />
                <StatCard label="Ready to rent now" value={kpi.ready} hint={kpi.repair ? `Free right now · ${kpi.repair} in repair` : 'Free right now, all hubs'} icon={<CheckGlyph />} tone="success" />
                <StatCard label="On rent now" value={kpi.rented} hint="Booked for the current time" icon={<BoltGlyph />} tone="info" />
            </div>

            <Panel>
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-5 sm:px-6 py-4">
                    <p className="text-sm text-slate-500">{visible.length} of {fleet.length} models</p>
                    <SearchInput value={query} onChange={setQuery} placeholder="Search models…" />
                </div>
                {visible.length === 0 ? (
                    <EmptyState icon={<BikeGlyph />} title={fleet.length ? 'No models match your search' : 'No bike models yet'} description={fleet.length ? 'Try a different name or type.' : 'Add your first model to start taking bookings.'} action={!fleet.length && <Button icon={<PlusGlyph />} onClick={handleAdd}>Add model</Button>} />
                ) : (
                    <>
                        {/* Mobile */}
                        <ul className="md:hidden divide-y divide-slate-100 border-t border-slate-100">
                            {visible.map(bike => {
                                const s = unitStats(bike.id);
                                return (
                                    <li key={bike.id} className="p-4 flex gap-4">
                                        <img className="w-20 h-16 object-contain rounded-xl bg-slate-50 ring-1 ring-slate-100 shrink-0" src={bike.images[0]} alt={bike.name} />
                                        <div className="flex-1 min-w-0">
                                            <div className="flex items-start justify-between gap-2">
                                                <p className="font-semibold text-slate-900 truncate">{bike.name}</p>
                                                <Badge tone={availabilityTone(bike.availability)}>{bike.availability}</Badge>
                                            </div>
                                            <p className="text-xs text-slate-500 mt-0.5">{bike.type} · {formatINR(bike.price.day)}/day · {s.ready}/{s.total} free now</p>
                                            <div className="mt-2 flex gap-1">
                                                <Button size="sm" variant="secondary" onClick={() => setStockBike(bike)}>Units per hub</Button>
                                                <Button size="sm" variant="secondary" onClick={() => handleEdit(bike)}>Edit</Button>
                                                <IconButton label="Delete model" tone="danger" onClick={() => handleDelete(bike.id)}><TrashIcon /></IconButton>
                                            </div>
                                        </div>
                                    </li>
                                );
                            })}
                        </ul>

                        {/* Desktop */}
                        <div className={`hidden md:block ${table.wrap}`}>
                            <table className={table.table}>
                                <thead className={table.thead}>
                                    <tr>
                                        <th className={table.th}>Model</th>
                                        <th className={table.th}>Type</th>
                                        <th className={`${table.th} text-right`}>Day rate</th>
                                        <th className={`${table.th} text-right`}>Hourly</th>
                                        <th className={`${table.th} text-right`}>Deposit</th>
                                        <th className={table.th}>Free now / units</th>
                                        <th className={table.th}>Status</th>
                                        <th className={`${table.th} text-right`}><span className="sr-only">Actions</span></th>
                                    </tr>
                                </thead>
                                <tbody className={table.tbody}>
                                    {visible.map(bike => {
                                        const s = unitStats(bike.id);
                                        return (
                                            <tr key={bike.id} className={table.tr}>
                                                <td className={table.td}>
                                                    <div className="flex items-center gap-3">
                                                        <img className="w-14 h-10 object-contain rounded-lg bg-slate-50 ring-1 ring-slate-100" src={bike.images[0]} alt="" />
                                                        <div className="min-w-0">
                                                            <p className="font-semibold text-slate-900">{bike.name}</p>
                                                            <div className="flex items-center gap-1.5 mt-0.5">
                                                                {(bike.colorVariants || []).slice(0, 4).map((cv, i) => (
                                                                    <span key={i} className="w-2.5 h-2.5 rounded-full ring-1 ring-slate-200" title={cv.colorName} style={{ backgroundColor: cv.colorName.toLowerCase() || '#eee' }} />
                                                                ))}
                                                                <span className="text-xs text-slate-500">{bike.specs.cc}</span>
                                                            </div>
                                                        </div>
                                                    </div>
                                                </td>
                                                <td className={table.td}>{bike.type}</td>
                                                <td className={`${table.td} text-right font-semibold text-slate-900 tabular-nums`}>{formatINR(bike.price.day)}</td>
                                                <td className={`${table.td} text-right tabular-nums`}>{formatINR(bike.price.hour)}</td>
                                                <td className={`${table.td} text-right tabular-nums`}>{formatINR(bike.deposit)}</td>
                                                <td className={table.td}>
                                                    <button type="button" onClick={() => setStockBike(bike)} className="text-left group" title="Set units per pickup hub">
                                                        {s.total === 0 && s.hubs === 0 ? <span className="text-xs font-medium text-brand group-hover:underline">+ Add units per hub</span> : (
                                                            <div className="min-w-[140px]">
                                                                <div className="flex items-center gap-2.5">
                                                                    <div className="flex-1 h-1.5 rounded-full bg-slate-100 overflow-hidden"><div className="h-full bg-emerald-500 rounded-full" style={{ width: `${(s.ready / s.total) * 100}%` }} /></div>
                                                                    <span className="text-xs font-medium text-slate-600 tabular-nums">{s.ready}/{s.total}</span>
                                                                </div>
                                                                <p className="text-[11px] text-slate-400 mt-0.5 group-hover:text-brand">{s.hubs ? `${s.hubs} hub${s.hubs === 1 ? '' : 's'} · edit` : 'Shared stock · set per hub'}</p>
                                                            </div>
                                                        )}
                                                    </button>
                                                </td>
                                                <td className={table.td}><Badge tone={availabilityTone(bike.availability)}>{bike.availability}</Badge></td>
                                                <td className={`${table.td} text-right whitespace-nowrap`}>
                                                    <IconButton label={`Edit ${bike.name}`} onClick={() => handleEdit(bike)}><PencilAltIcon /></IconButton>
                                                    <IconButton label={`Delete ${bike.name}`} tone="danger" onClick={() => handleDelete(bike.id)}><TrashIcon /></IconButton>
                                                </td>
                                            </tr>
                                        );
                                    })}
                                </tbody>
                            </table>
                        </div>
                    </>
                )}
            </Panel>
            <HubAvailabilityPanel bikes={fleet} locations={locations} live={hub.live} bookings={hub.bookings} repairs={hub.repairs} error={hub.error} onChanged={hub.reload} />
            {isModalOpen && <BikeFormModal bike={editingBike} onSave={handleSave} onClose={() => setIsModalOpen(false)} />}
            {stockBike && <HubStockModal bike={stockBike} locations={locations} current={hub.stock[stockBike.id] || {}} onClose={() => setStockBike(null)} onSaved={hub.reload} />}
        </div>
    );
};

const SearchInput: React.FC<{ value: string; onChange: (v: string) => void; placeholder?: string }> = ({ value, onChange, placeholder }) => (
    <div className="relative w-full sm:w-72">
        <span className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 [&>svg]:w-4 [&>svg]:h-4"><SearchIconSmall /></span>
        <input type="search" value={value} onChange={e => onChange(e.target.value)} placeholder={placeholder} aria-label={placeholder} className={`${inputCls} pl-9`} />
    </div>
);
const SearchIconSmall = () => (<svg fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" /></svg>);

/* ================================================================ Hubs */

const hubStatusMeta = (status: PickupLocationStatus): { tone: Tone; label: string } => {
    switch (status) {
        case 'active': return { tone: 'success', label: 'Accepting pickups' };
        case 'busy': return { tone: 'warning', label: 'Busy · limited slots' };
        case 'unavailable': return { tone: 'neutral', label: 'Closed' };
        case 'Live': return { tone: 'success', label: 'Live' };
        default: return { tone: 'info', label: String(status) };
    }
};

const normaliseHubStatus = (status?: PickupLocationStatus): 'active' | 'busy' | 'unavailable' => {
    if (status === 'Live' || status === 'active') return 'active';
    if (status === 'Upcoming' || status === 'busy') return 'busy';
    if (status === 'Under Construction' || status === 'unavailable') return 'unavailable';
    return 'active';
};

const LocationFormModal: React.FC<{ location: PickupLocation | null, onSave: (location: PickupLocation, originalName?: string) => Promise<void> | void, onClose: () => void }> = ({ location, onSave, onClose }) => {
    const [name, setName] = useState(location?.name || '');
    const [status, setStatus] = useState<PickupLocationStatus>(normaliseHubStatus(location?.status));
    const [isSaving, setIsSaving] = useState(false);

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        const trimmedName = name.trim();
        if (!trimmedName || isSaving) return;
        setIsSaving(true);
        try {
            await onSave({ name: trimmedName, status }, location?.name || undefined);
        } finally {
            setIsSaving(false);
        }
    };

    return (
        <Modal
            as="form"
            title={location ? `Edit ${location.name}` : 'Add pickup hub'}
            description="Closed hubs are hidden from the customer pickup list."
            onClose={onClose}
            onSubmit={handleSubmit}
            footer={<><Button variant="secondary" onClick={onClose} disabled={isSaving}>Cancel</Button><Button type="submit" disabled={isSaving}>{isSaving ? 'Saving…' : location ? 'Save changes' : 'Add hub'}</Button></>}
        >
            <div className="space-y-4">
                <Field label="Hub name" htmlFor="hub-name"><input id="hub-name" type="text" value={name} onChange={e => setName(e.target.value)} className={inputCls} placeholder="e.g. Indiranagar" required /></Field>
                <Field label="Status" htmlFor="hub-status">
                    <select id="hub-status" value={status} onChange={e => setStatus(e.target.value as LocationStatus)} className={inputCls}>
                        <option value="active">Accepting pickups</option>
                        <option value="busy">Busy · limited slots</option>
                        <option value="unavailable">Closed</option>
                    </select>
                </Field>
            </div>
        </Modal>
    );
};

const LocationManagementPanel: React.FC<{ locations: PickupLocation[]; setLocations: React.Dispatch<React.SetStateAction<PickupLocation[]>>, bikeUnits: BikeUnit[] }> = ({ locations, setLocations }) => {
    const [isModalOpen, setIsModalOpen] = useState(false);
    const [editingLocation, setEditingLocation] = useState<PickupLocation | null>(null);

    const handleAdd = () => { setEditingLocation(null); setIsModalOpen(true); };
    const handleEdit = (loc: PickupLocation) => { setEditingLocation(loc); setIsModalOpen(true); };
    const handleDelete = async (locName: string) => {
        if (window.confirm(`Remove the ${locName} hub? Customers will no longer be able to pick it.`)) {
            try {
                await api.admin.deleteLocation(locName);
                setLocations(currentLocations => currentLocations.filter(l => l.name !== locName));
            } catch (error: any) {
                console.error('Failed to delete location', error);
                alert(error?.message || 'Failed to delete location. Please check database permissions.');
            }
        }
    };
    const handleSave = async (location: PickupLocation, originalName?: string) => {
        try {
            if (originalName) {
                await api.admin.updateLocation(originalName, location.name, location.status);
                setLocations(prev => prev.map(l => l.name === originalName ? location : l));
            } else {
                await api.admin.createLocation(location.name, location.status);
                setLocations(prev => [...prev, location]);
            }
            setIsModalOpen(false);
        } catch (error: any) {
            console.error('Failed to save location', error);
            if (error?.message?.includes('unique constraint') || error?.message?.includes('duplicate key') || error?.status === 409) {
                alert('This location name already exists. Please use a unique name.');
            } else {
                alert(error?.message || 'Failed to save location. Please try again.');
            }
        }
    };

    const open = locations.filter(l => l.status === 'active' || l.status === 'Live').length;
    const busy = locations.filter(l => l.status === 'busy').length;
    const closed = locations.length - open - busy;

    return (
        <div>
            <PageHeader title="Pickup hubs" description="Where customers collect and return bikes. Only open hubs appear in the booking flow." actions={<Button icon={<PlusGlyph />} onClick={handleAdd}>Add hub</Button>} />

            <div className="grid grid-cols-3 gap-4 mb-6">
                <StatCard label="Accepting pickups" value={open} icon={<CheckGlyph />} tone="success" />
                <StatCard label="Busy" value={busy} icon={<ClockGlyph />} tone="warning" />
                <StatCard label="Closed" value={closed} icon={<PinGlyph />} tone="neutral" />
            </div>

            <Panel>
                {locations.length === 0 ? (
                    <EmptyState icon={<PinGlyph />} title="No pickup hubs yet" description="Add a hub so customers can choose where to collect their bike." action={<Button icon={<PlusGlyph />} onClick={handleAdd}>Add hub</Button>} />
                ) : (
                    <div className={table.wrap}>
                        <table className={table.table}>
                            <thead className={`${table.thead} border-t-0`}>
                                <tr>
                                    <th className={table.th}>Hub</th>
                                    <th className={table.th}>Status</th>
                                    <th className={`${table.th} text-right`}><span className="sr-only">Actions</span></th>
                                </tr>
                            </thead>
                            <tbody className={table.tbody}>
                                {locations.map(location => {
                                    const meta = hubStatusMeta(location.status);
                                    return (
                                        <tr key={location.name} className={table.tr}>
                                            <td className={table.td}>
                                                <div className="flex items-center gap-3">
                                                    <span className={`w-9 h-9 rounded-xl flex items-center justify-center ${meta.tone === 'success' ? 'bg-emerald-50 text-emerald-600' : meta.tone === 'warning' ? 'bg-amber-50 text-amber-600' : 'bg-slate-100 text-slate-400'}`}><PinGlyph /></span>
                                                    <span className="font-semibold text-slate-900">{location.name}</span>
                                                </div>
                                            </td>
                                            <td className={table.td}><Badge tone={meta.tone}>{meta.label}</Badge></td>
                                            <td className={`${table.td} text-right whitespace-nowrap`}>
                                                <IconButton label={`Edit ${location.name}`} onClick={() => handleEdit(location)}><PencilAltIcon /></IconButton>
                                                <IconButton label={`Remove ${location.name}`} tone="danger" onClick={() => handleDelete(location.name)}><TrashIcon /></IconButton>
                                            </td>
                                        </tr>
                                    );
                                })}
                            </tbody>
                        </table>
                    </div>
                )}
            </Panel>
            {isModalOpen && <LocationFormModal location={editingLocation} onSave={handleSave} onClose={() => setIsModalOpen(false)} />}
        </div>
    );
};

/* ================================================================ Promotions */

const OfferFormModal: React.FC<{ offer: Partial<Offer> | null, onSave: (offer: Offer) => void, onClose: () => void }> = ({ offer, onSave, onClose }) => {
    const [formData, setFormData] = useState<Partial<Offer>>(offer || { status: 'Active', usageLimitPerUser: 1, type: 'seasonal' } as any);

    useEffect(() => {
        setFormData(offer || { status: 'Active', usageLimitPerUser: 1, type: 'seasonal', title: '', code: '' } as any);
    }, [offer]);

    const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
        const { name, value } = e.target;
        setFormData(prev => ({ ...prev, [name]: value }));
    };

    return (
        <Modal
            as="form"
            title={offer?.id ? 'Edit promotion' : 'New promotion'}
            description="Use either a percentage or a flat amount."
            onClose={onClose}
            onSubmit={(e) => { e.preventDefault(); onSave(formData as Offer); }}
            footer={<><Button variant="secondary" onClick={onClose}>Cancel</Button><Button type="submit">{offer?.id ? 'Save changes' : 'Create promotion'}</Button></>}
        >
            <div className="space-y-4">
                <Field label="Title" htmlFor="offer-title"><input id="offer-title" type="text" name="title" value={(formData as any).title || ''} onChange={handleChange} className={inputCls} placeholder="e.g. Flat 20% off weekend rentals" required /></Field>
                <Field label="Coupon code" htmlFor="offer-code" hint="Customers enter this at checkout. Leave blank for automatic offers."><input id="offer-code" type="text" name="code" value={formData.code || ''} onChange={handleChange} className={`${inputCls} font-mono uppercase`} placeholder="WEEKEND20" /></Field>
                <div className="grid grid-cols-2 gap-4">
                    <Field label="Discount (%)" htmlFor="offer-pct"><input id="offer-pct" type="number" min={0} max={100} name="discountPercent" value={formData.discountPercent || ''} onChange={handleChange} className={inputCls} /></Field>
                    <Field label="Flat amount (₹)" htmlFor="offer-flat"><input id="offer-flat" type="number" min={0} name="flatAmount" value={formData.flatAmount || ''} onChange={handleChange} className={inputCls} /></Field>
                </div>
                <div className="grid grid-cols-2 gap-4">
                    <Field label="Status" htmlFor="offer-status"><select id="offer-status" name="status" value={(formData as any).status} onChange={handleChange} className={inputCls}><option value="Active">Active</option><option value="Disabled">Disabled</option></select></Field>
                    <Field label="Uses per customer" htmlFor="offer-limit"><input id="offer-limit" type="number" min={1} name="usageLimitPerUser" value={(formData as any).usageLimitPerUser || 1} onChange={handleChange} className={inputCls} /></Field>
                </div>
            </div>
        </Modal>
    );
};

const OfferManagementPanel: React.FC<{ offers: Offer[]; setOffers: React.Dispatch<React.SetStateAction<Offer[]>> }> = ({ offers, setOffers }) => {
    const [isModalOpen, setIsModalOpen] = useState(false);
    const [editingOffer, setEditingOffer] = useState<Offer | null>(null);

    const handleAdd = () => { setEditingOffer(null); setIsModalOpen(true); };
    const handleEdit = (offer: Offer) => { setEditingOffer(offer); setIsModalOpen(true); };
    const handleDelete = async (id: string) => {
        if (window.confirm('Delete this promotion? Customers will no longer be able to use it.')) {
            await api.admin.deleteOffer(id);
            setOffers(currentOffers => currentOffers.filter(o => o.id !== id));
        }
    };
    const handleSave = async (offer: Offer) => {
        if (offer.id) {
            await api.admin.updateOffer(offer.id, offer);
            setOffers(prev => prev.map(o => o.id === offer.id ? offer : o));
        } else {
            const newId = `o${Date.now()}`;
            const newOffer = { ...offer, id: newId, totalUses: 0, descriptionBullets: [], imagePlaceholder: 'https://picsum.photos/seed/new-offer/600/400', applicableCities: ['All'] } as Offer;
            await api.admin.createOffer(newOffer);
            setOffers(prev => [...prev, newOffer]);
        }
        setIsModalOpen(false);
    };
    const handleToggleStatus = async (id: string) => {
        const offer: any = offers.find(o => o.id === id);
        if (offer) {
            const newStatus = offer.status === 'Active' ? 'Disabled' : 'Active';
            await api.admin.updateOffer(id, { ...offer, status: newStatus });
            setOffers(prev => prev.map(o => o.id === id ? { ...o, status: newStatus } as any : o));
        }
    };

    const discountText = (o: Offer) => o.discountPercent ? `${o.discountPercent}% off` : o.flatAmount ? `${formatINR(o.flatAmount)} off` : '—';
    const activeCount = offers.filter((o: any) => o.status === 'Active').length;
    const totalUses = offers.reduce((s, o: any) => s + (Number(o.totalUses) || 0), 0);

    return (
        <div>
            <PageHeader title="Promotions" description="Coupon codes and discounts available at checkout." actions={<Button icon={<PlusGlyph />} onClick={handleAdd}>New promotion</Button>} />

            <div className="grid grid-cols-3 gap-4 mb-6">
                <StatCard label="Active promotions" value={activeCount} icon={<TagGlyph />} tone="success" />
                <StatCard label="Disabled" value={offers.length - activeCount} icon={<BanIconSmall />} tone="neutral" />
                <StatCard label="Total redemptions" value={totalUses.toLocaleString('en-IN')} icon={<CheckGlyph />} />
            </div>

            <Panel>
                {offers.length === 0 ? (
                    <EmptyState icon={<TagGlyph />} title="No promotions yet" description="Create a coupon to reward first-time or repeat riders." action={<Button icon={<PlusGlyph />} onClick={handleAdd}>New promotion</Button>} />
                ) : (
                    <div className={table.wrap}>
                        <table className={table.table}>
                            <thead className={`${table.thead} border-t-0`}>
                                <tr>
                                    <th className={table.th}>Promotion</th>
                                    <th className={table.th}>Code</th>
                                    <th className={table.th}>Discount</th>
                                    <th className={`${table.th} text-right`}>Uses</th>
                                    <th className={table.th}>Status</th>
                                    <th className={`${table.th} text-right`}><span className="sr-only">Actions</span></th>
                                </tr>
                            </thead>
                            <tbody className={table.tbody}>
                                {offers.map((offer: any) => (
                                    <tr key={offer.id} className={table.tr}>
                                        <td className={`${table.td} font-medium text-slate-900 max-w-xs`}>{offer.title}</td>
                                        <td className={table.td}>{offer.code ? <span className="font-mono text-xs font-semibold text-slate-800 bg-slate-100 rounded-md px-2 py-1">{offer.code}</span> : <span className="text-xs text-slate-400">Automatic</span>}</td>
                                        <td className={`${table.td} font-semibold text-slate-900`}>{discountText(offer)}</td>
                                        <td className={`${table.td} text-right tabular-nums`}>{offer.totalUses ?? 0}</td>
                                        <td className={table.td}>
                                            <button onClick={() => handleToggleStatus(offer.id)} title="Click to toggle" className="rounded-full focus:outline-none focus-visible:ring-2 focus-visible:ring-brand/40">
                                                <Badge tone={offer.status === 'Active' ? 'success' : 'neutral'}>{offer.status}</Badge>
                                            </button>
                                        </td>
                                        <td className={`${table.td} text-right whitespace-nowrap`}>
                                            <IconButton label="Edit promotion" onClick={() => handleEdit(offer)}><PencilAltIcon /></IconButton>
                                            <IconButton label="Delete promotion" tone="danger" onClick={() => handleDelete(offer.id)}><TrashIcon /></IconButton>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                )}
            </Panel>
            {isModalOpen && <OfferFormModal offer={editingOffer} onSave={handleSave} onClose={() => setIsModalOpen(false)} />}
        </div>
    );
};
const BanIconSmall = () => <BanIcon className="w-5 h-5" />;

/* ================================================================ Enquiries */

const enquiryTone = (s: Enquiry['status']): Tone => s === 'New' ? 'info' : s === 'Read' ? 'neutral' : 'success';

const EnquiryManagementPanel: React.FC<{ enquiries: Enquiry[]; setEnquiries: React.Dispatch<React.SetStateAction<Enquiry[]>> }> = ({ enquiries, setEnquiries }) => {
    const [viewingEnquiry, setViewingEnquiry] = useState<Enquiry | null>(null);
    const [filter, setFilter] = useState<'all' | Enquiry['status']>('all');

    const handleDelete = async (id: string) => {
        if (window.confirm('Delete this enquiry? This cannot be undone.')) {
            await api.admin.deleteEnquiry(id);
            setEnquiries(currentEnquiries => currentEnquiries.filter(e => e.id !== id));
            setViewingEnquiry(v => (v?.id === id ? null : v));
        }
    };

    const visible = enquiries.filter(e => filter === 'all' || e.status === filter);
    const count = (s: Enquiry['status']) => enquiries.filter(e => e.status === s).length;

    return (
        <div>
            <PageHeader title="Enquiries" description="Messages sent through the website contact form." />

            <Panel>
                <div className="px-5 sm:px-6 py-4">
                    <Segmented
                        value={filter}
                        onChange={setFilter}
                        options={[{ value: 'all', label: 'All', count: enquiries.length }, { value: 'New', label: 'New', count: count('New') }, { value: 'Read', label: 'Read', count: count('Read') }, { value: 'Archived', label: 'Archived', count: count('Archived') }]}
                    />
                </div>
                {visible.length === 0 ? (
                    <EmptyState icon={<ChatGlyph />} title={enquiries.length ? 'No enquiries in this view' : 'No enquiries yet'} description="Messages from the contact form will appear here." />
                ) : (
                    <ul className="divide-y divide-slate-100 border-t border-slate-100">
                        {visible.map(enquiry => (
                            <li key={enquiry.id}>
                                <div className="flex items-start gap-4 px-5 sm:px-6 py-4 hover:bg-slate-50/70 transition-colors">
                                    <Avatar name={enquiry.name} />
                                    <button className="flex-1 min-w-0 text-left" onClick={() => setViewingEnquiry(enquiry)}>
                                        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                                            <span className={`text-sm ${enquiry.status === 'New' ? 'font-semibold text-slate-900' : 'font-medium text-slate-800'}`}>{enquiry.name}</span>
                                            <span className="text-xs text-slate-500">{enquiry.email}</span>
                                            {enquiry.city && <span className="text-xs text-slate-400">· {enquiry.city}</span>}
                                        </div>
                                        <p className="mt-1 text-[13.5px] text-slate-600 line-clamp-2">{enquiry.message}</p>
                                    </button>
                                    <div className="flex flex-col items-end gap-2 shrink-0">
                                        <span className="text-xs text-slate-400 whitespace-nowrap">{formatDate(enquiry.receivedAt)}</span>
                                        <div className="flex items-center gap-1">
                                            <Badge tone={enquiryTone(enquiry.status)}>{enquiry.status}</Badge>
                                            <IconButton label="View enquiry" onClick={() => setViewingEnquiry(enquiry)}><EyeIcon /></IconButton>
                                            <IconButton label="Delete enquiry" tone="danger" onClick={() => handleDelete(enquiry.id)}><TrashIcon /></IconButton>
                                        </div>
                                    </div>
                                </div>
                            </li>
                        ))}
                    </ul>
                )}
            </Panel>

            {viewingEnquiry && (
                <Modal
                    title={viewingEnquiry.name}
                    description={`Received ${formatDate(viewingEnquiry.receivedAt, true)}`}
                    onClose={() => setViewingEnquiry(null)}
                    footer={<>
                        <Button variant="secondary" onClick={() => setViewingEnquiry(null)}>Close</Button>
                        {viewingEnquiry.email && <a href={`mailto:${viewingEnquiry.email}`} className="inline-flex items-center justify-center gap-2 h-10 px-4 rounded-xl bg-brand text-white text-sm font-semibold hover:bg-brand-dark transition-colors">Reply by email</a>}
                    </>}
                >
                    <dl className="grid grid-cols-2 gap-4 mb-5">
                        <div className="rounded-xl bg-slate-50 p-3.5"><dt className="text-xs text-slate-500">Email</dt><dd className="mt-0.5 text-sm font-medium text-slate-900 break-all">{viewingEnquiry.email || '—'}</dd></div>
                        <div className="rounded-xl bg-slate-50 p-3.5"><dt className="text-xs text-slate-500">Phone</dt><dd className="mt-0.5 text-sm font-medium text-slate-900">{viewingEnquiry.phone ? <a className="hover:text-brand" href={`tel:${viewingEnquiry.phone}`}>{viewingEnquiry.phone}</a> : '—'}</dd></div>
                    </dl>
                    <p className="text-xs font-medium text-slate-500 mb-2">Message</p>
                    <p className="text-sm leading-relaxed text-slate-800 whitespace-pre-wrap rounded-xl border border-slate-200 p-4">{viewingEnquiry.message}</p>
                </Modal>
            )}
        </div>
    );
};

/* ================================================================ Reviews */

const reviewTone = (s: Review['status']): Tone => s === 'Approved' ? 'success' : s === 'Rejected' ? 'danger' : 'warning';

const ReviewManagementPanel: React.FC<{ reviews: Review[]; setReviews: React.Dispatch<React.SetStateAction<Review[]>> }> = ({ reviews, setReviews }) => {
    const [filter, setFilter] = useState<'all' | Review['status']>('all');

    const handleStatusChange = async (id: string, status: Review['status']) => {
        await api.admin.updateReview(id, { status });
        setReviews(prev => prev.map(r => r.id === id ? { ...r, status } : r));
    };

    const handleDelete = async (id: string) => {
        if (window.confirm('Permanently delete this review?')) {
            await api.admin.deleteReview(id);
            setReviews(currentReviews => currentReviews.filter(r => r.id !== id));
        }
    };

    const handleBlockUser = (userId?: string) => {
        if (!userId) {
            alert('Cannot block user: No User ID associated.');
            return;
        }
        if (window.confirm(`Block this user (ID: ${userId})? All of their reviews will be removed.`)) {
            setReviews(currentReviews => currentReviews.filter(r => r.userId !== userId));
            alert(`User ${userId} blocked and their reviews have been removed.`);
        }
    };

    const visible = reviews.filter(r => filter === 'all' || r.status === filter);
    const count = (s: Review['status']) => reviews.filter(r => r.status === s).length;
    const avg = reviews.length ? (reviews.reduce((s, r) => s + (Number(r.rating) || 0), 0) / reviews.length) : 0;

    return (
        <div>
            <PageHeader title="Reviews" description="Approve customer reviews before they appear on the website." />

            <div className="grid grid-cols-3 gap-4 mb-6">
                <StatCard label="Average rating" value={reviews.length ? <span className="inline-flex items-center gap-2">{avg.toFixed(1)}<Stars rating={avg} /></span> : '—'} icon={<StarGlyph />} tone="warning" />
                <StatCard label="Awaiting approval" value={count('Pending')} icon={<ClockGlyph />} tone="info" onClick={() => setFilter('Pending')} />
                <StatCard label="Published" value={count('Approved')} icon={<CheckGlyph />} tone="success" onClick={() => setFilter('Approved')} />
            </div>

            <Panel>
                <div className="px-5 sm:px-6 py-4">
                    <Segmented value={filter} onChange={setFilter} options={[{ value: 'all', label: 'All', count: reviews.length }, { value: 'Pending', label: 'Pending', count: count('Pending') }, { value: 'Approved', label: 'Approved', count: count('Approved') }, { value: 'Rejected', label: 'Rejected', count: count('Rejected') }]} />
                </div>
                {visible.length === 0 ? (
                    <EmptyState icon={<StarGlyph />} title={reviews.length ? 'No reviews in this view' : 'No reviews yet'} description="Customer reviews submitted after a ride will appear here." />
                ) : (
                    <ul className="divide-y divide-slate-100 border-t border-slate-100">
                        {visible.map(review => (
                            <li key={review.id} className="flex flex-col sm:flex-row sm:items-start gap-4 px-5 sm:px-6 py-4">
                                <Avatar name={review.name} />
                                <div className="flex-1 min-w-0">
                                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                                        <span className="text-sm font-semibold text-slate-900">{review.name}</span>
                                        <Stars rating={review.rating} />
                                        <Badge tone={reviewTone(review.status)}>{review.status}</Badge>
                                    </div>
                                    <p className="mt-1.5 text-[13.5px] leading-relaxed text-slate-600">{review.text}</p>
                                </div>
                                <div className="flex items-center gap-1 shrink-0">
                                    {review.status !== 'Approved' && <Button size="sm" variant="secondary" icon={<CheckCircleIcon />} onClick={() => handleStatusChange(review.id, 'Approved')}>Approve</Button>}
                                    {review.status !== 'Rejected' && <IconButton label="Reject review" tone="warning" onClick={() => handleStatusChange(review.id, 'Rejected')}><BanIcon /></IconButton>}
                                    <IconButton label="Delete review" tone="danger" onClick={() => handleDelete(review.id)}><TrashIcon /></IconButton>
                                    <IconButton label="Block user" tone="danger" onClick={() => handleBlockUser(review.userId)}><XIcon /></IconButton>
                                </div>
                            </li>
                        ))}
                    </ul>
                )}
            </Panel>
        </div>
    );
};

/* ================================================================ Website content */

const ContentManagementPanel: React.FC<{ siteContent: SiteContent, setSiteContent: React.Dispatch<React.SetStateAction<SiteContent>>, locations?: PickupLocation[] }> = ({ siteContent, setSiteContent, locations = [] }) => {
    const [content, setContent] = useState<SiteContent>(() => mergeSiteContent(siteContent));
    const [activeSection, setActiveSection] = useState<'hero' | 'sections' | 'header' | 'footer' | 'social' | 'hubs' | 'contact'>('hero');
    const [isSaving, setIsSaving] = useState(false);
    const [saveStatus, setSaveStatus] = useState<'idle' | 'success' | 'error'>('idle');

    useEffect(() => {
        setContent(mergeSiteContent(siteContent));
    }, [siteContent]);

    const normalizedBaseline = useMemo(() => mergeSiteContent(siteContent), [siteContent]);
    const isDirty = JSON.stringify(content) !== JSON.stringify(normalizedBaseline);
    const dirtyTabs = useMemo(() => ({
        hero: JSON.stringify(content.home) !== JSON.stringify(normalizedBaseline.home),
        sections: JSON.stringify(content.homeSections) !== JSON.stringify(normalizedBaseline.homeSections),
        header: JSON.stringify(content.header) !== JSON.stringify(normalizedBaseline.header),
        footer: JSON.stringify(content.footer) !== JSON.stringify(normalizedBaseline.footer),
        social: JSON.stringify(content.social) !== JSON.stringify(normalizedBaseline.social),
        hubs: JSON.stringify(content.hubAddresses) !== JSON.stringify(normalizedBaseline.hubAddresses),
        contact: JSON.stringify(content.contact) !== JSON.stringify(normalizedBaseline.contact),
    }), [content, normalizedBaseline]);

    const handleSave = async () => {
        setIsSaving(true);
        setSaveStatus('idle');
        try {
            await api.admin.updateSiteContent(content);
            setSiteContent(content);
            setSaveStatus('success');
            setTimeout(() => setSaveStatus('idle'), 3000);
        } catch (error) {
            console.error("Failed to save content", error);
            setSaveStatus('error');
        } finally {
            setIsSaving(false);
        }
    };

    const handleHomeChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
        const { name, value } = e.target;
        setContent(prev => ({ ...prev, home: { ...prev.home, [name]: value } }));
    };

    const updateNavList = (
        section: 'header' | 'footer',
        key: 'navLinks' | 'riderLinks' | 'companyLinks' | 'legalLinks',
        id: string,
        patch: Partial<SiteNavLinkConfig>
    ) => {
        setContent(prev => {
            const list = (prev[section] as any)[key] as SiteNavLinkConfig[];
            return {
                ...prev,
                [section]: {
                    ...prev[section],
                    [key]: list.map(item => (item.id === id ? { ...item, ...patch } : item)),
                },
            };
        });
    };

    const renderNavEditor = (
        title: string,
        items: SiteNavLinkConfig[],
        section: 'header' | 'footer',
        key: 'navLinks' | 'riderLinks' | 'companyLinks' | 'legalLinks'
    ) => (
        <div className="space-y-2.5">
            <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500">{title}</h4>
            <div className="divide-y divide-slate-100 rounded-xl border border-slate-200 bg-slate-50/40">
                {items.map(link => (
                    <div key={link.id} className="flex items-center gap-3 px-3.5 py-2.5">
                        <span className="w-24 shrink-0 font-mono text-[11px] text-slate-400 truncate">{link.id}</span>
                        <input
                            type="text"
                            value={link.label}
                            onChange={(e) => updateNavList(section, key, link.id, { label: e.target.value })}
                            className={`${inputCls} !py-1.5 !text-xs flex-1`}
                            placeholder="Link label"
                        />
                        <label className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 cursor-pointer shrink-0">
                            <input
                                type="checkbox"
                                checked={link.visible}
                                onChange={(e) => updateNavList(section, key, link.id, { visible: e.target.checked })}
                                className="rounded border-slate-300 text-brand focus:ring-brand"
                            />
                            Show
                        </label>
                    </div>
                ))}
            </div>
        </div>
    );

    const subtitleLength = content.home.heroSubtitle?.length || 0;

    return (
        <div className="max-w-6xl space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                <PageHeader
                    title="Website content"
                    description="Control hero copy, header navigation, footer links, social media, and contact details across the entire site."
                />
                <Button
                    variant="ghost"
                    onClick={() => setContent(initialSiteContent)}
                    disabled={isSaving}
                >
                    Reset to defaults
                </Button>
            </div>

            {/* Section Tabs */}
            <div className="flex flex-wrap gap-2 border-b border-slate-200 pb-3">
                {[
                    { id: 'hero', label: 'Home Hero' },
                    { id: 'sections', label: 'Home Sections' },
                    { id: 'header', label: 'Header & Navigation' },
                    { id: 'footer', label: 'Footer & Links' },
                    { id: 'social', label: 'Social Media' },
                    { id: 'hubs', label: 'Hub Addresses' },
                    { id: 'contact', label: 'Contact Info' },
                ].map(tab => {
                    const hasChanges = dirtyTabs[tab.id as keyof typeof dirtyTabs];
                    return (
                        <button
                            key={tab.id}
                            type="button"
                            onClick={() => setActiveSection(tab.id as any)}
                            className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-all ${
                                activeSection === tab.id
                                    ? 'bg-brand text-white shadow-sm'
                                    : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-50'
                            }`}
                        >
                            <span>{tab.label}</span>
                            {hasChanges && (
                                <span
                                    className={`w-2 h-2 rounded-full ${activeSection === tab.id ? 'bg-emerald-300' : 'bg-amber-500'}`}
                                    title="Unpublished changes"
                                />
                            )}
                        </button>
                    );
                })}
            </div>

            {activeSection === 'hero' && (
                <div className="grid grid-cols-1 lg:grid-cols-5 gap-6">
                    <Panel className="lg:col-span-3">
                        <PanelHeader title="Home page hero" description="The first thing visitors read." />
                        <div className="px-5 sm:px-6 pb-6 space-y-5">
                            <Field label="Headline" htmlFor="content-title" hint={<>Use <code className="font-mono text-[11px] bg-slate-100 text-slate-700 rounded px-1 py-0.5">[city]</code> to insert the visitor's city.</>}>
                                <input type="text" id="content-title" name="heroTitleTemplate" value={content.home.heroTitleTemplate} onChange={handleHomeChange} className={inputCls} placeholder="Rent a bike in [city]" />
                            </Field>
                            <Field label="Subtitle" htmlFor="content-subtitle" hint={<span className={subtitleLength > 150 ? 'text-amber-600' : ''}>{subtitleLength} characters · aim for under 150</span>}>
                                <textarea id="content-subtitle" name="heroSubtitle" rows={4} value={content.home.heroSubtitle} onChange={handleHomeChange} className={textareaCls} placeholder="Hourly, daily and monthly rentals…" />
                            </Field>
                        </div>
                    </Panel>

                    <Panel className="lg:col-span-2 overflow-hidden">
                        <PanelHeader title="Preview" description="Approximate look on the home page" />
                        <div className="mx-5 sm:mx-6 mb-6 rounded-xl bg-gradient-to-br from-brand to-brand-dark p-6 text-white">
                            <p className="font-heading text-xl font-bold leading-snug">{(content.home.heroTitleTemplate || 'Your headline').replace(/\[city\]/gi, 'Bangalore')}</p>
                            <p className="mt-2 text-sm text-white/75 leading-relaxed">{content.home.heroSubtitle || 'Your subtitle'}</p>
                            <span className="mt-4 inline-flex h-9 items-center rounded-lg bg-white px-3.5 text-xs font-semibold text-brand">Find a bike</span>
                        </div>
                    </Panel>
                </div>
            )}

            {activeSection === 'sections' && (
                <div className="space-y-6">
                    <Panel>
                        <PanelHeader title="Why Ride With Us (Value Props)" description="Edit the middle feature section heading and the 4 highlight cards." />
                        <div className="px-5 sm:px-6 pb-6 space-y-5">
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                <Field label="Section Badge" htmlFor="vp-badge">
                                    <input id="vp-badge" type="text" value={content.homeSections.valuePropsBadge} onChange={(e) => setContent(prev => ({ ...prev, homeSections: { ...prev.homeSections, valuePropsBadge: e.target.value } }))} className={inputCls} />
                                </Field>
                                <Field label="Section Heading" htmlFor="vp-title">
                                    <input id="vp-title" type="text" value={content.homeSections.valuePropsTitle} onChange={(e) => setContent(prev => ({ ...prev, homeSections: { ...prev.homeSections, valuePropsTitle: e.target.value } }))} className={inputCls} />
                                </Field>
                            </div>
                            <Field label="Section Subtitle" htmlFor="vp-sub">
                                <input id="vp-sub" type="text" value={content.homeSections.valuePropsSubtitle} onChange={(e) => setContent(prev => ({ ...prev, homeSections: { ...prev.homeSections, valuePropsSubtitle: e.target.value } }))} className={inputCls} />
                            </Field>

                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-1">
                                {content.homeSections.valuePropsCards.map((card, idx) => (
                                    <div key={card.id} className="rounded-xl border border-slate-200 bg-slate-50/50 p-4 space-y-3">
                                        <div className="flex items-center justify-between">
                                            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Card {idx + 1}</span>
                                            <span className="font-mono text-[11px] text-slate-400">{card.id}</span>
                                        </div>
                                        <div className="grid grid-cols-2 gap-2.5">
                                            <input
                                                type="text"
                                                value={card.title}
                                                onChange={(e) => setContent(prev => ({
                                                    ...prev,
                                                    homeSections: {
                                                        ...prev.homeSections,
                                                        valuePropsCards: prev.homeSections.valuePropsCards.map((c, i) => i === idx ? { ...c, title: e.target.value } : c),
                                                    },
                                                }))}
                                                placeholder="Card title"
                                                className={`${inputCls} !py-1.5 !text-xs`}
                                            />
                                            <input
                                                type="text"
                                                value={card.tag}
                                                onChange={(e) => setContent(prev => ({
                                                    ...prev,
                                                    homeSections: {
                                                        ...prev.homeSections,
                                                        valuePropsCards: prev.homeSections.valuePropsCards.map((c, i) => i === idx ? { ...c, tag: e.target.value } : c),
                                                    },
                                                }))}
                                                placeholder="Badge tag"
                                                className={`${inputCls} !py-1.5 !text-xs`}
                                            />
                                        </div>
                                        <textarea
                                            rows={2}
                                            value={card.description}
                                            onChange={(e) => setContent(prev => ({
                                                ...prev,
                                                homeSections: {
                                                    ...prev.homeSections,
                                                    valuePropsCards: prev.homeSections.valuePropsCards.map((c, i) => i === idx ? { ...c, description: e.target.value } : c),
                                                },
                                            }))}
                                            placeholder="Card description"
                                            className={`${textareaCls} !text-xs`}
                                        />
                                    </div>
                                ))}
                            </div>
                        </div>
                    </Panel>

                    <Panel>
                        <PanelHeader title="Mobile App Promo Banner" description="Control visibility, copy, and store download links for the mobile app banner." />
                        <div className="px-5 sm:px-6 pb-6 space-y-5">
                            <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-700 cursor-pointer">
                                <input
                                    type="checkbox"
                                    checked={content.homeSections.showAppPromo}
                                    onChange={(e) => setContent(prev => ({ ...prev, homeSections: { ...prev.homeSections, showAppPromo: e.target.checked } }))}
                                    className="rounded border-slate-300 text-brand focus:ring-brand"
                                />
                                Show Mobile App Promo Section on Home Page
                            </label>
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                <Field label="Badge Label" htmlFor="app-badge">
                                    <input id="app-badge" type="text" value={content.homeSections.appPromoBadge} onChange={(e) => setContent(prev => ({ ...prev, homeSections: { ...prev.homeSections, appPromoBadge: e.target.value } }))} className={inputCls} />
                                </Field>
                                <Field label="Banner Title" htmlFor="app-title">
                                    <input id="app-title" type="text" value={content.homeSections.appPromoTitle} onChange={(e) => setContent(prev => ({ ...prev, homeSections: { ...prev.homeSections, appPromoTitle: e.target.value } }))} className={inputCls} />
                                </Field>
                            </div>
                            <Field label="Banner Description" htmlFor="app-sub">
                                <textarea id="app-sub" rows={2} value={content.homeSections.appPromoSubtitle} onChange={(e) => setContent(prev => ({ ...prev, homeSections: { ...prev.homeSections, appPromoSubtitle: e.target.value } }))} className={textareaCls} />
                            </Field>
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                <Field label="Google Play URL (optional)" htmlFor="app-play" hint="Leave empty for Coming Soon alert.">
                                    <input id="app-play" type="url" value={content.homeSections.playStoreUrl} onChange={(e) => setContent(prev => ({ ...prev, homeSections: { ...prev.homeSections, playStoreUrl: e.target.value } }))} placeholder="https://play.google.com/store/apps/..." className={inputCls} />
                                </Field>
                                <Field label="Apple App Store URL (optional)" htmlFor="app-ios" hint="Leave empty for Coming Soon alert.">
                                    <input id="app-ios" type="url" value={content.homeSections.appStoreUrl} onChange={(e) => setContent(prev => ({ ...prev, homeSections: { ...prev.homeSections, appStoreUrl: e.target.value } }))} placeholder="https://apps.apple.com/app/..." className={inputCls} />
                                </Field>
                            </div>
                        </div>
                    </Panel>
                </div>
            )}

            {activeSection === 'header' && (
                <div className="grid grid-cols-1 lg:grid-cols-5 gap-6">
                    <Panel className="lg:col-span-3">
                        <PanelHeader title="Header & Navigation" description="Customize top-bar branding, buttons, and visible menu items." />
                        <div className="px-5 sm:px-6 pb-6 space-y-5">
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                <Field label="Brand Name" htmlFor="hdr-brand">
                                    <input id="hdr-brand" type="text" value={content.header.brandName} onChange={(e) => setContent(prev => ({ ...prev, header: { ...prev.header, brandName: e.target.value } }))} className={inputCls} />
                                </Field>
                                <Field label="Brand Tagline" htmlFor="hdr-tagline">
                                    <input id="hdr-tagline" type="text" value={content.header.brandTagline} onChange={(e) => setContent(prev => ({ ...prev, header: { ...prev.header, brandTagline: e.target.value } }))} className={inputCls} />
                                </Field>
                                <Field label="Primary CTA Button" htmlFor="hdr-cta">
                                    <input id="hdr-cta" type="text" value={content.header.ctaLabel} onChange={(e) => setContent(prev => ({ ...prev, header: { ...prev.header, ctaLabel: e.target.value } }))} className={inputCls} />
                                </Field>
                                <Field label="Portal Button Label" htmlFor="hdr-portal">
                                    <input id="hdr-portal" type="text" value={content.header.portalLabel} onChange={(e) => setContent(prev => ({ ...prev, header: { ...prev.header, portalLabel: e.target.value } }))} className={inputCls} />
                                </Field>
                            </div>

                            <div className="flex flex-wrap gap-6 pt-1">
                                <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-700 cursor-pointer">
                                    <input
                                        type="checkbox"
                                        checked={content.header.showCitySelector}
                                        onChange={(e) => setContent(prev => ({ ...prev, header: { ...prev.header, showCitySelector: e.target.checked } }))}
                                        className="rounded border-slate-300 text-brand focus:ring-brand"
                                    />
                                    Show City Selector in Header
                                </label>
                                <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-700 cursor-pointer">
                                    <input
                                        type="checkbox"
                                        checked={content.header.showPortalAccess}
                                        onChange={(e) => setContent(prev => ({ ...prev, header: { ...prev.header, showPortalAccess: e.target.checked } }))}
                                        className="rounded border-slate-300 text-brand focus:ring-brand"
                                    />
                                    Show Portal Access Button
                                </label>
                            </div>

                            {renderNavEditor('Top Navigation Links', content.header.navLinks, 'header', 'navLinks')}
                        </div>
                    </Panel>

                    <Panel className="lg:col-span-2">
                        <PanelHeader title="Header Preview" description="Live top-bar layout preview" />
                        <div className="mx-5 sm:mx-6 mb-6 rounded-xl border border-slate-200 bg-white p-4 space-y-3">
                            <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-3">
                                <div>
                                    <div className="text-sm font-extrabold text-slate-900">{content.header.brandName}</div>
                                    <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">{content.header.brandTagline}</div>
                                </div>
                                <div className="flex items-center gap-1.5">
                                    {content.header.showCitySelector && <span className="px-2 py-1 rounded-full bg-slate-100 text-[10px] font-bold text-slate-700">Bangalore</span>}
                                    {content.header.showPortalAccess && <span className="px-2 py-1 rounded-full border border-slate-200 text-[10px] font-bold text-slate-700">{content.header.portalLabel}</span>}
                                    <span className="px-2.5 py-1 rounded-full bg-brand text-white text-[10px] font-bold">{content.header.ctaLabel} →</span>
                                </div>
                            </div>
                            <div className="flex flex-wrap gap-1.5">
                                {content.header.navLinks.filter(l => l.visible).map(l => (
                                    <span key={l.id} className="px-2.5 py-1 rounded-full bg-slate-50 border border-slate-200 text-[11px] font-semibold text-slate-700">{l.label}</span>
                                ))}
                            </div>
                        </div>
                    </Panel>
                </div>
            )}

            {activeSection === 'footer' && (
                <div className="space-y-6">
                    <Panel>
                        <PanelHeader title="Footer Banner & Brand Details" description="Control the bottom call-to-action banner, company bio, address, and legal notice." />
                        <div className="px-5 sm:px-6 pb-6 space-y-5">
                            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                                <Field label="CTA Banner Title" htmlFor="ftr-cta-title">
                                    <input id="ftr-cta-title" type="text" value={content.footer.ctaTitle} onChange={(e) => setContent(prev => ({ ...prev, footer: { ...prev.footer, ctaTitle: e.target.value } }))} className={inputCls} />
                                </Field>
                                <Field label="CTA Button Label" htmlFor="ftr-cta-btn">
                                    <input id="ftr-cta-btn" type="text" value={content.footer.ctaButtonLabel} onChange={(e) => setContent(prev => ({ ...prev, footer: { ...prev.footer, ctaButtonLabel: e.target.value } }))} className={inputCls} />
                                </Field>
                                <Field label="Brand Tagline" htmlFor="ftr-tagline">
                                    <input id="ftr-tagline" type="text" value={content.footer.brandTagline} onChange={(e) => setContent(prev => ({ ...prev, footer: { ...prev.footer, brandTagline: e.target.value } }))} className={inputCls} />
                                </Field>
                            </div>
                            <Field label="CTA Banner Subtitle" htmlFor="ftr-cta-sub" hint="Leave empty to automatically list active Bangalore pickup hubs.">
                                <input id="ftr-cta-sub" type="text" value={content.footer.ctaSubtitle} onChange={(e) => setContent(prev => ({ ...prev, footer: { ...prev.footer, ctaSubtitle: e.target.value } }))} className={inputCls} />
                            </Field>
                            <Field label="Footer Brand Description" htmlFor="ftr-desc">
                                <textarea id="ftr-desc" rows={3} value={content.footer.description} onChange={(e) => setContent(prev => ({ ...prev, footer: { ...prev.footer, description: e.target.value } }))} className={textareaCls} />
                            </Field>
                            <Field label="Registered Address" htmlFor="ftr-addr">
                                <input id="ftr-addr" type="text" value={content.footer.address} onChange={(e) => setContent(prev => ({ ...prev, footer: { ...prev.footer, address: e.target.value } }))} className={inputCls} />
                            </Field>
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                <Field label="Copyright Text" htmlFor="ftr-copy">
                                    <input id="ftr-copy" type="text" value={content.footer.copyrightText} onChange={(e) => setContent(prev => ({ ...prev, footer: { ...prev.footer, copyrightText: e.target.value } }))} className={inputCls} />
                                </Field>
                                <Field label="GSTIN Number" htmlFor="ftr-gst">
                                    <input id="ftr-gst" type="text" value={content.footer.gstNumber} onChange={(e) => setContent(prev => ({ ...prev, footer: { ...prev.footer, gstNumber: e.target.value } }))} className={inputCls} />
                                </Field>
                            </div>
                            <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-700 cursor-pointer">
                                <input
                                    type="checkbox"
                                    checked={content.footer.showAdminLinks}
                                    onChange={(e) => setContent(prev => ({ ...prev, footer: { ...prev.footer, showAdminLinks: e.target.checked } }))}
                                    className="rounded border-slate-300 text-brand focus:ring-brand"
                                />
                                Show Admin & Manager login links in footer bar
                            </label>
                        </div>
                    </Panel>

                    <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                        <Panel>
                            <div className="p-5">
                                {renderNavEditor('For Riders Links', content.footer.riderLinks, 'footer', 'riderLinks')}
                            </div>
                        </Panel>
                        <Panel>
                            <div className="p-5">
                                {renderNavEditor('Company Links', content.footer.companyLinks, 'footer', 'companyLinks')}
                            </div>
                        </Panel>
                        <Panel>
                            <div className="p-5">
                                {renderNavEditor('Legal Links', content.footer.legalLinks, 'footer', 'legalLinks')}
                            </div>
                        </Panel>
                    </div>

                    <Panel>
                        <PanelHeader title="Live Footer Preview" description="Approximate appearance of your dark footer bar" />
                        <div className="mx-5 sm:mx-6 mb-6 rounded-2xl bg-[#04241C] text-slate-200 p-6 space-y-5">
                            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-white/10 pb-4">
                                <div>
                                    <p className="text-base font-extrabold text-white">{content.footer.ctaTitle}</p>
                                    <p className="text-xs text-slate-300 mt-0.5">{content.footer.ctaSubtitle || 'Auto-lists active pickup hubs'}</p>
                                </div>
                                <span className="inline-flex items-center px-4 py-2 rounded-full bg-emerald-500 text-[#04241C] text-xs font-bold shrink-0">
                                    {content.footer.ctaButtonLabel} →
                                </span>
                            </div>
                            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
                                <div>
                                    <p className="font-bold text-emerald-300 uppercase tracking-wider text-[10px] mb-1.5">{content.footer.brandTagline}</p>
                                    <p className="text-slate-300 line-clamp-2">{content.footer.description}</p>
                                </div>
                                <div>
                                    <p className="font-bold text-emerald-300 uppercase tracking-wider text-[10px] mb-1.5">For Riders</p>
                                    <p className="text-slate-300">{content.footer.riderLinks.filter(l => l.visible).map(l => l.label).join(' · ') || 'None'}</p>
                                </div>
                                <div>
                                    <p className="font-bold text-emerald-300 uppercase tracking-wider text-[10px] mb-1.5">Company</p>
                                    <p className="text-slate-300">{content.footer.companyLinks.filter(l => l.visible).map(l => l.label).join(' · ') || 'None'}</p>
                                </div>
                            </div>
                            <div className="border-t border-white/10 pt-3 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-400">
                                <span>© {new Date().getFullYear()} {content.footer.copyrightText}{content.footer.gstNumber ? ` · GSTIN ${content.footer.gstNumber}` : ''}</span>
                                <span>{content.footer.legalLinks.filter(l => l.visible).map(l => l.label).join(' · ')}{content.footer.showAdminLinks ? ' | Admin · Manager' : ''}</span>
                            </div>
                        </div>
                    </Panel>
                </div>
            )}

            {activeSection === 'social' && (
                <Panel>
                    <PanelHeader title="Social Media Links" description="Manage your official social profiles and toggle visibility in the footer." />
                    <div className="px-5 sm:px-6 pb-6 space-y-4">
                        {([
                            { key: 'facebook', label: 'Facebook URL', placeholder: 'https://facebook.com/roadrobos' },
                            { key: 'instagram', label: 'Instagram URL', placeholder: 'https://instagram.com/roadrobos' },
                            { key: 'youtube', label: 'YouTube URL', placeholder: 'https://youtube.com/@roadrobos' },
                            { key: 'whatsapp', label: 'WhatsApp URL (optional)', placeholder: 'Leave blank to use Contact Phone' },
                        ] as const).map(item => (
                            <div key={item.key} className="flex flex-col sm:flex-row sm:items-center gap-3 p-3.5 rounded-xl border border-slate-200 bg-slate-50/40">
                                <div className="w-40 shrink-0">
                                    <span className="text-xs font-bold text-slate-700">{item.label}</span>
                                </div>
                                <input
                                    type="url"
                                    value={content.social[item.key].url}
                                    onChange={(e) => setContent(prev => ({
                                        ...prev,
                                        social: {
                                            ...prev.social,
                                            [item.key]: { ...prev.social[item.key], url: e.target.value },
                                        },
                                    }))}
                                    placeholder={item.placeholder}
                                    className={`${inputCls} flex-1`}
                                />
                                <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-600 cursor-pointer shrink-0">
                                    <input
                                        type="checkbox"
                                        checked={content.social[item.key].enabled}
                                        onChange={(e) => setContent(prev => ({
                                            ...prev,
                                            social: {
                                                ...prev.social,
                                                [item.key]: { ...prev.social[item.key], enabled: e.target.checked },
                                            },
                                        }))}
                                        className="rounded border-slate-300 text-brand focus:ring-brand"
                                    />
                                    Enabled
                                </label>
                            </div>
                        ))}
                    </div>
                </Panel>
            )}

            {activeSection === 'hubs' && (
                <Panel>
                    <PanelHeader
                        title="Pickup Hub Addresses & Map Directions"
                        description="Update the street address or Google Maps link for each pickup hub. Changes automatically reflect on Booking Confirmation, Billing/Receipt PDFs, and Get Directions (Google Maps & Apple Maps)."
                    />
                    <div className="px-5 sm:px-6 pb-6 space-y-4">
                        {(() => {
                            const existingNames = new Set(content.hubAddresses.map(h => h.hubName.trim().toLowerCase()));
                            const missingLocations = locations
                                .map(l => l.name)
                                .filter(n => n && !existingNames.has(n.trim().toLowerCase()));

                            return missingLocations.length > 0 ? (
                                <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 flex flex-wrap items-center justify-between gap-3">
                                    <p className="text-xs text-amber-800">
                                        New pickup hubs found without a saved address: <strong>{missingLocations.join(', ')}</strong>
                                    </p>
                                    <button
                                        type="button"
                                        onClick={() => setContent(prev => ({
                                            ...prev,
                                            hubAddresses: [
                                                ...prev.hubAddresses,
                                                ...missingLocations.map(name => ({
                                                    hubName: name,
                                                    address: `RoAd RoBo's ${name} Hub, Bengaluru, Karnataka`,
                                                    mapsUrl: '',
                                                })),
                                            ],
                                        }))}
                                        className="px-3 py-1.5 rounded-lg bg-brand text-white text-xs font-bold hover:opacity-90"
                                    >
                                        + Add Missing Hubs
                                    </button>
                                </div>
                            ) : null;
                        })()}

                        <div className="space-y-4">
                            {content.hubAddresses.map((hub, idx) => (
                                <div key={`${hub.hubName}-${idx}`} className="rounded-xl border border-slate-200 bg-slate-50/50 p-4 space-y-3">
                                    <div className="flex flex-wrap items-center justify-between gap-2">
                                        <div className="flex items-center gap-2">
                                            <span className="text-brand"><PinGlyph /></span>
                                            <input
                                                type="text"
                                                value={hub.hubName}
                                                onChange={(e) => setContent(prev => ({
                                                    ...prev,
                                                    hubAddresses: prev.hubAddresses.map((item, i) => i === idx ? { ...item, hubName: e.target.value } : item),
                                                }))}
                                                placeholder="Hub Name (e.g. Shivajinagar)"
                                                className={`${inputCls} !py-1.5 !text-xs font-bold w-56`}
                                            />
                                        </div>
                                        <button
                                            type="button"
                                            onClick={() => setContent(prev => ({
                                                ...prev,
                                                hubAddresses: prev.hubAddresses.filter((_, i) => i !== idx),
                                            }))}
                                            className="text-xs font-semibold text-rose-600 hover:underline"
                                        >
                                            Remove
                                        </button>
                                    </div>

                                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
                                        <Field label="Full Street Address (shown on Booking & Receipt PDF)">
                                            <input
                                                type="text"
                                                value={hub.address}
                                                onChange={(e) => setContent(prev => ({
                                                    ...prev,
                                                    hubAddresses: prev.hubAddresses.map((item, i) => i === idx ? { ...item, address: e.target.value } : item),
                                                }))}
                                                placeholder="e.g. No. 42, 100 Feet Road, Koramangala, Bengaluru 560034"
                                                className={inputCls}
                                            />
                                        </Field>
                                        <Field label="Google Maps / Directions Link (optional)" hint="Leave empty to auto-navigate using the street address above.">
                                            <input
                                                type="url"
                                                value={hub.mapsUrl || ''}
                                                onChange={(e) => setContent(prev => ({
                                                    ...prev,
                                                    hubAddresses: prev.hubAddresses.map((item, i) => i === idx ? { ...item, mapsUrl: e.target.value } : item),
                                                }))}
                                                placeholder="https://maps.google.com/?q=..."
                                                className={inputCls}
                                            />
                                        </Field>
                                    </div>
                                </div>
                            ))}
                        </div>

                        <button
                            type="button"
                            onClick={() => setContent(prev => ({
                                ...prev,
                                hubAddresses: [...prev.hubAddresses, { hubName: '', address: '', mapsUrl: '' }],
                            }))}
                            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-dashed border-slate-300 text-xs font-bold text-slate-700 hover:bg-slate-50"
                        >
                            + Add Hub Address
                        </button>
                    </div>
                </Panel>
            )}

            {activeSection === 'contact' && (
                <Panel>
                    <PanelHeader title="Contact Information" description="Public support email and phone number shown in the footer and contact pages." />
                    <div className="px-5 sm:px-6 pb-6 grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <Field label="Support Email" htmlFor="cnt-email">
                            <input
                                id="cnt-email"
                                type="email"
                                value={content.contact.email}
                                onChange={(e) => setContent(prev => ({ ...prev, contact: { ...prev.contact, email: e.target.value } }))}
                                className={inputCls}
                            />
                        </Field>
                        <Field label="Support Phone" htmlFor="cnt-phone">
                            <input
                                id="cnt-phone"
                                type="text"
                                value={content.contact.phone}
                                onChange={(e) => setContent(prev => ({ ...prev, contact: { ...prev.contact, phone: e.target.value } }))}
                                className={inputCls}
                            />
                        </Field>
                    </div>
                </Panel>
            )}

            <div className="sticky bottom-4 z-10 mt-6 flex items-center justify-between gap-4 rounded-2xl border border-slate-200 bg-white/95 backdrop-blur px-5 py-3.5 shadow-lg">
                <p className="text-sm">
                    {saveStatus === 'success' && <span className="text-emerald-700 font-medium">Published — website content updated live.</span>}
                    {saveStatus === 'error' && <span className="text-rose-600 font-medium">Couldn't publish. Check your admin permissions and try again.</span>}
                    {saveStatus === 'idle' && <span className="text-slate-500">{isDirty ? 'You have unpublished changes.' : 'Everything is published.'}</span>}
                </p>
                <div className="flex gap-2">
                    {isDirty && <Button variant="ghost" onClick={() => setContent(mergeSiteContent(siteContent))} disabled={isSaving}>Discard</Button>}
                    <Button onClick={handleSave} disabled={isSaving || !isDirty}>{isSaving ? <><Spinner className="w-4 h-4 border-white/30 border-t-white" /> Publishing…</> : 'Publish changes'}</Button>
                </div>
            </div>
        </div>
    );
};

/* ================================================================ Admin users */

// Staff sign in with Google only, so adding someone needs their Google email and a role.
// Changes go through the staff-users Edge Function (server checks who may do what).
const STAFF_ROLES: Array<{ id: string; name: string; portal: string }> = [
    { id: 'super_admin', name: 'Super Admin', portal: 'Admin portal, can manage staff incl. Super Admins' },
    { id: 'manager', name: 'Admin', portal: 'Admin portal, can manage staff' },
    { id: 'generalmanager', name: 'General Manager', portal: 'Manager portal' },
    { id: 'servicemanager', name: 'Service Manager', portal: 'Manager portal (service desk)' },
];

interface StaffRow { userId: string; role: string; roleName: string; name: string; email: string; googleLinked: boolean; lastSignIn: string | null }

async function staffCall(body: Record<string, unknown>): Promise<any> {
    const { data, error } = await supabase.functions.invoke('staff-users', { body });
    if (!error) return data;
    let message = error.message;
    const ctx = (error as { context?: Response }).context;
    if (ctx && typeof ctx.json === 'function') {
        try { const p = await ctx.json(); if (p?.error) message = p.error; } catch { /* keep message */ }
    }
    throw new Error(message);
}

const StaffFormModal: React.FC<{ staff: StaffRow | null; onDone: () => void; onClose: () => void }> = ({ staff, onDone, onClose }) => {
    const [email, setEmail] = useState(staff?.email || '');
    const [name, setName] = useState(staff?.name || '');
    const [role, setRole] = useState(staff?.role || 'generalmanager');
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState<string | null>(null);

    const save = async (e: React.FormEvent) => {
        e.preventDefault();
        setBusy(true); setError(null);
        try {
            if (staff) await staffCall({ action: 'set-role', userId: staff.userId, role });
            else await staffCall({ action: 'add', email: email.trim(), name: name.trim(), role });
            onDone();
        } catch (err: any) {
            setError(err?.message || 'Could not save.');
        } finally {
            setBusy(false);
        }
    };

    return (
        <Modal
            as="form"
            title={staff ? `Change role · ${staff.name || staff.email}` : 'Add staff member'}
            description={staff ? staff.email : 'They sign in with this Google account at /admin-login or /manager-login. No password is needed.'}
            onClose={onClose}
            onSubmit={save}
            footer={<><Button variant="secondary" onClick={onClose}>Cancel</Button><Button type="submit" disabled={busy}>{busy ? 'Saving…' : staff ? 'Save role' : 'Add staff'}</Button></>}
        >
            <div className="space-y-4">
                {!staff && (
                    <>
                        <Field label="Google email" htmlFor="s-email"><input id="s-email" type="email" value={email} onChange={e => setEmail(e.target.value)} placeholder="name@gmail.com" className={inputCls} required /></Field>
                        <Field label="Name (optional)" htmlFor="s-name"><input id="s-name" type="text" value={name} onChange={e => setName(e.target.value)} className={inputCls} /></Field>
                    </>
                )}
                <Field label="Role" htmlFor="s-role">
                    <select id="s-role" value={role} onChange={e => setRole(e.target.value)} className={inputCls}>
                        {STAFF_ROLES.map(r => <option key={r.id} value={r.id}>{r.name} · {r.portal}</option>)}
                    </select>
                </Field>
                {error && <p className="text-sm text-rose-600">{error}</p>}
            </div>
        </Modal>
    );
};

const UserManagementPanel: React.FC<{ adminUsers: AdminUser[]; setAdminUsers: React.Dispatch<React.SetStateAction<AdminUser[]>> }> = () => {
    const [staff, setStaff] = useState<StaffRow[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const [meId, setMeId] = useState<string | null>(null);
    const [modal, setModal] = useState<{ staff: StaffRow | null } | null>(null);

    const load = async () => {
        setError(null);
        try {
            const r = await staffCall({ action: 'list' });
            setStaff(r.staff || []);
        } catch (err: any) {
            setError(err?.message || 'Could not load staff.');
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        load();
        supabase.auth.getSession().then(({ data }) => setMeId(data.session?.user.id ?? null));
    }, []);

    const removeStaff = async (s: StaffRow) => {
        if (!window.confirm(`Remove ${s.name || s.email} from staff? They will no longer be able to open the admin or manager portal.`)) return;
        try { await staffCall({ action: 'remove', userId: s.userId }); await load(); }
        catch (err: any) { alert(err?.message || 'Could not remove.'); }
    };

    const lastSeen = (iso: string | null) => iso ? new Date(iso).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit', hour12: true }) : null;

    return (
        <div>
            <PageHeader title="Admin users" description="People who can sign in to the admin and manager portals with Google, and their role." actions={<Button icon={<PlusGlyph />} onClick={() => setModal({ staff: null })}>Add staff</Button>} />
            <Panel>
                {loading ? <div className="flex justify-center py-10"><Spinner /></div>
                : error ? <p className="p-6 text-sm text-rose-600">{error}</p>
                : staff.length === 0 ? (
                    <EmptyState icon={<UsersGlyph />} title="No staff yet" action={<Button icon={<PlusGlyph />} onClick={() => setModal({ staff: null })}>Add staff</Button>} />
                ) : (
                    <div className={table.wrap}>
                        <table className={table.table}>
                            <thead className={`${table.thead} border-t-0`}>
                                <tr>
                                    <th className={table.th}>User</th>
                                    <th className={table.th}>Role</th>
                                    <th className={table.th}>Google sign-in</th>
                                    <th className={`${table.th} text-right`}><span className="sr-only">Actions</span></th>
                                </tr>
                            </thead>
                            <tbody className={table.tbody}>
                                {staff.map(s => {
                                    const me = s.userId === meId;
                                    return (
                                        <tr key={s.userId} className={table.tr}>
                                            <td className={table.td}>
                                                <div className="flex items-center gap-3">
                                                    <Avatar name={s.name || s.email} size="sm" />
                                                    <div className="min-w-0">
                                                        <p className="font-medium text-slate-900">{s.name || s.email.split('@')[0]}{me && <span className="ml-1.5 text-xs font-normal text-slate-400">(you)</span>}</p>
                                                        <p className="text-xs text-slate-500">{s.email}</p>
                                                    </div>
                                                </div>
                                            </td>
                                            <td className={table.td}><Badge tone="brand" dot={false}>{s.roleName}</Badge></td>
                                            <td className={`${table.td} text-xs`}>
                                                {s.googleLinked
                                                    ? <span className="text-slate-600">Last sign-in {lastSeen(s.lastSignIn) || '—'}</span>
                                                    : <Badge tone="warning">Not signed in with Google yet</Badge>}
                                            </td>
                                            <td className={`${table.td} text-right whitespace-nowrap`}>
                                                {!me && <>
                                                    <IconButton label={`Change role of ${s.email}`} onClick={() => setModal({ staff: s })}><PencilAltIcon /></IconButton>
                                                    <IconButton label={`Remove ${s.email}`} tone="danger" onClick={() => removeStaff(s)}><TrashIcon /></IconButton>
                                                </>}
                                            </td>
                                        </tr>
                                    );
                                })}
                            </tbody>
                        </table>
                    </div>
                )}
            </Panel>
            {modal && <StaffFormModal staff={modal.staff} onClose={() => setModal(null)} onDone={() => { setModal(null); load(); }} />}
        </div>
    );
};

/* ================================================================ Site settings */

const SiteSettingsPanel: React.FC<{ siteContent: SiteContent, setSiteContent: React.Dispatch<React.SetStateAction<SiteContent>> }> = ({ siteContent, setSiteContent }) => {
    const [settings, setSettings] = useState(siteContent.contact);
    const [isSaving, setIsSaving] = useState(false);
    const [saveStatus, setSaveStatus] = useState<'idle' | 'success' | 'error'>('idle');

    useEffect(() => {
        setSettings(siteContent.contact);
    }, [siteContent]);

    const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        setSettings(prev => ({ ...prev, [e.target.name]: e.target.value }));
    };

    const isDirty = JSON.stringify(settings) !== JSON.stringify(siteContent.contact);

    const handleSave = async () => {
        setIsSaving(true);
        setSaveStatus('idle');
        const next = { ...siteContent, contact: settings };
        try {
            await api.admin.updateSiteContent(next);
            setSiteContent(next);
            setSaveStatus('success');
            setTimeout(() => setSaveStatus('idle'), 3000);
        } catch (error) {
            console.error('Failed to save settings', error);
            setSaveStatus('error');
        } finally {
            setIsSaving(false);
        }
    };

    return (
        <div className="max-w-3xl">
            <PageHeader title="Site settings" description="Contact details shown in the website footer, contact page and booking emails." />
            <Panel>
                <PanelHeader title="Customer support contact" />
                <div className="px-5 sm:px-6 pb-6 grid grid-cols-1 md:grid-cols-2 gap-4">
                    <Field label="Support email" htmlFor="contact-email"><input type="email" id="contact-email" name="email" value={settings.email} onChange={handleChange} className={inputCls} /></Field>
                    <Field label="Support phone" htmlFor="contact-phone"><input type="tel" id="contact-phone" name="phone" value={settings.phone} onChange={handleChange} className={inputCls} /></Field>
                </div>
                <div className="flex items-center justify-between gap-4 px-5 sm:px-6 py-4 border-t border-slate-100 bg-slate-50/60 rounded-b-2xl">
                    <p className="text-sm">
                        {saveStatus === 'success' && <span className="text-emerald-700 font-medium">Saved.</span>}
                        {saveStatus === 'error' && <span className="text-rose-600 font-medium">Couldn't save. Try again.</span>}
                        {saveStatus === 'idle' && <span className="text-slate-500">{isDirty ? 'Unsaved changes' : 'Up to date'}</span>}
                    </p>
                    <Button onClick={handleSave} disabled={isSaving || !isDirty}>{isSaving ? 'Saving…' : 'Save settings'}</Button>
                </div>
            </Panel>
        </div>
    );
};

/* ================================================================ Employees */

const EmployeeFormModal: React.FC<{ employee: Employee | null; onSave: (employeeData: Employee) => void; onClose: () => void }> = ({ employee, onSave, onClose }) => {
    const [formData, setFormData] = useState<Partial<Employee>>(employee || { name: '', email: '', role: 'Support', status: 'Active' });

    const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
        setFormData(prev => ({ ...prev, [e.target.name]: e.target.value }));
    };

    return (
        <Modal
            as="form"
            title={employee ? `Edit ${employee.name}` : 'Add employee'}
            onClose={onClose}
            onSubmit={(e) => { e.preventDefault(); onSave(formData as Employee); }}
            footer={<><Button variant="secondary" onClick={onClose}>Cancel</Button><Button type="submit">{employee ? 'Save changes' : 'Add employee'}</Button></>}
        >
            <div className="space-y-4">
                <Field label="Full name" htmlFor="e-name"><input id="e-name" type="text" name="name" value={formData.name} onChange={handleChange} className={inputCls} required /></Field>
                <Field label="Email" htmlFor="e-email"><input id="e-email" type="email" name="email" value={formData.email || ''} onChange={handleChange} className={inputCls} /></Field>
                <div className="grid grid-cols-2 gap-4">
                    <Field label="Team" htmlFor="e-role"><select id="e-role" name="role" value={formData.role} onChange={handleChange} className={inputCls}><option>Operations</option><option>Support</option><option>Marketing</option><option>Tech</option></select></Field>
                    <Field label="Status" htmlFor="e-status"><select id="e-status" name="status" value={formData.status} onChange={handleChange} className={inputCls}><option>Active</option><option>Inactive</option></select></Field>
                </div>
            </div>
        </Modal>
    );
};

const EmployeesPanel: React.FC<{ employees: Employee[]; setEmployees: React.Dispatch<React.SetStateAction<Employee[]>> }> = ({ employees, setEmployees }) => {
    const [isModalOpen, setIsModalOpen] = useState(false);
    const [editingEmployee, setEditingEmployee] = useState<Employee | null>(null);
    const [query, setQuery] = useState('');

    const handleAdd = () => { setEditingEmployee(null); setIsModalOpen(true); };
    const handleEdit = (emp: Employee) => { setEditingEmployee(emp); setIsModalOpen(true); };
    const handleDelete = async (id: string) => {
        if (window.confirm('Delete this employee profile?')) {
            await api.admin.deleteEmployee(id);
            setEmployees(currentEmployees => currentEmployees.filter(e => e.id !== id));
        }
    };
    const handleSave = async (employee: Employee) => {
        if (employee.id) {
            await api.admin.updateEmployee(employee.id, employee);
            setEmployees(prev => prev.map(e => e.id === employee.id ? employee : e));
        } else {
            const newId = `e${Date.now()}`;
            const newEmployee = { ...employee, id: newId };
            await api.admin.createEmployee(newEmployee);
            setEmployees(prev => [...prev, newEmployee]);
        }
        setIsModalOpen(false);
    };

    const visible = employees.filter(e => !query || `${e.name} ${e.email || ''} ${e.role}`.toLowerCase().includes(query.toLowerCase()));
    const activeCount = employees.filter(e => e.status === 'Active').length;

    return (
        <div>
            <PageHeader title="Employees" description={`${employees.length} people · ${activeCount} active`} actions={<Button icon={<PlusGlyph />} onClick={handleAdd}>Add employee</Button>} />
            <Panel>
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-5 sm:px-6 py-4">
                    <p className="text-sm text-slate-500">{visible.length} shown</p>
                    <SearchInput value={query} onChange={setQuery} placeholder="Search name, email or team…" />
                </div>
                {visible.length === 0 ? (
                    <EmptyState icon={<UsersGlyph />} title={employees.length ? 'No one matches your search' : 'No employees yet'} action={!employees.length && <Button icon={<PlusGlyph />} onClick={handleAdd}>Add employee</Button>} />
                ) : (
                    <div className={table.wrap}>
                        <table className={table.table}>
                            <thead className={table.thead}>
                                <tr>
                                    <th className={table.th}>Name</th>
                                    <th className={table.th}>Team</th>
                                    <th className={table.th}>Status</th>
                                    <th className={`${table.th} text-right`}><span className="sr-only">Actions</span></th>
                                </tr>
                            </thead>
                            <tbody className={table.tbody}>
                                {visible.map(employee => (
                                    <tr key={employee.id} className={table.tr}>
                                        <td className={table.td}>
                                            <div className="flex items-center gap-3">
                                                <Avatar name={employee.name} size="sm" />
                                                <div className="min-w-0">
                                                    <p className="font-medium text-slate-900">{employee.name}</p>
                                                    <p className="text-xs text-slate-500">{employee.email || 'No email'}</p>
                                                </div>
                                            </div>
                                        </td>
                                        <td className={table.td}>{employee.role}</td>
                                        <td className={table.td}><Badge tone={employee.status === 'Active' ? 'success' : 'neutral'}>{employee.status}</Badge></td>
                                        <td className={`${table.td} text-right whitespace-nowrap`}>
                                            <IconButton label={`Edit ${employee.name}`} onClick={() => handleEdit(employee)}><PencilAltIcon /></IconButton>
                                            <IconButton label={`Delete ${employee.name}`} tone="danger" onClick={() => handleDelete(employee.id)}><TrashIcon /></IconButton>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                )}
            </Panel>
            {isModalOpen && <EmployeeFormModal employee={editingEmployee} onSave={handleSave} onClose={() => setIsModalOpen(false)} />}
        </div>
    );
};

/* ================================================================ Applications */

const applicationTone = (s: Application['status']): Tone => {
    switch (s) {
        case 'Hired': return 'success';
        case 'Interviewing': return 'info';
        case 'Under Review': return 'brand';
        case 'Rejected': return 'danger';
        default: return 'warning';
    }
};

const ApplicationsPanel: React.FC<{ applications: Application[], setApplications: React.Dispatch<React.SetStateAction<Application[]>> }> = ({ applications, setApplications }) => {
    const [filter, setFilter] = useState<'all' | Application['status']>('all');

    const handleStatusChange = async (id: string, newStatus: Application['status']) => {
        await api.admin.updateApplication(id, newStatus);
        setApplications(prev => prev.map(app => app.id === id ? { ...app, status: newStatus } : app));
    };

    const handleDelete = async (id: string) => {
        if (window.confirm('Delete this application? This cannot be undone.')) {
            try {
                await api.admin.deleteApplication(id);
                setApplications(prev => prev.filter(app => app.id !== id));
            } catch (error) {
                console.error('Failed to delete application:', error);
                alert('Failed to delete application');
            }
        }
    };

    const handleDownloadResume = (app: Application) => {
        const link = document.createElement('a');
        link.href = app.resumeFileContent; // base64 data URL
        link.download = app.resumeFileName;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
    };

    const statuses: Application['status'][] = ['New', 'Under Review', 'Interviewing', 'Hired', 'Rejected'];
    const visible = applications.filter(a => filter === 'all' || a.status === filter);

    return (
        <div>
            <PageHeader title="Partner applications" description="Applications submitted from the careers and partner pages." />
            <Panel>
                <div className="px-5 sm:px-6 py-4 overflow-x-auto">
                    <Segmented
                        value={filter}
                        onChange={setFilter}
                        options={[{ value: 'all' as const, label: 'All', count: applications.length }, ...statuses.map(s => ({ value: s, label: s, count: applications.filter(a => a.status === s).length }))]}
                    />
                </div>
                {visible.length === 0 ? (
                    <EmptyState icon={<BriefcaseGlyph />} title={applications.length ? 'No applications in this view' : 'No applications yet'} />
                ) : (
                    <div className={table.wrap}>
                        <table className={table.table}>
                            <thead className={table.thead}>
                                <tr>
                                    <th className={table.th}>Applicant</th>
                                    <th className={table.th}>Position</th>
                                    <th className={table.th}>Submitted</th>
                                    <th className={table.th}>Stage</th>
                                    <th className={`${table.th} text-right`}><span className="sr-only">Actions</span></th>
                                </tr>
                            </thead>
                            <tbody className={table.tbody}>
                                {visible.map(app => (
                                    <tr key={app.id} className={table.tr}>
                                        <td className={table.td}>
                                            <div className="flex items-center gap-3">
                                                <Avatar name={app.applicantName} size="sm" />
                                                <div className="min-w-0">
                                                    <p className="font-medium text-slate-900">{app.applicantName}</p>
                                                    <p className="text-xs text-slate-500">{app.applicantEmail}</p>
                                                </div>
                                            </div>
                                        </td>
                                        <td className={table.td}>{app.job?.title || '—'}</td>
                                        <td className={`${table.td} whitespace-nowrap`}>{formatDate(app.submittedAt)}</td>
                                        <td className={table.td}>
                                            <div className="flex items-center gap-2">
                                                <span className={`w-2 h-2 rounded-full ${applicationTone(app.status) === 'success' ? 'bg-emerald-500' : applicationTone(app.status) === 'danger' ? 'bg-rose-500' : applicationTone(app.status) === 'info' ? 'bg-sky-500' : applicationTone(app.status) === 'brand' ? 'bg-brand' : 'bg-amber-500'}`} />
                                                <select
                                                    value={app.status}
                                                    onChange={(e) => handleStatusChange(app.id, e.target.value as Application['status'])}
                                                    aria-label={`Stage for ${app.applicantName}`}
                                                    className="h-8 rounded-lg border border-slate-200 bg-white pl-2.5 pr-7 text-[13px] font-medium text-slate-700 focus:outline-none focus:border-brand focus:ring-4 focus:ring-brand/10"
                                                >
                                                    {statuses.map(s => <option key={s}>{s}</option>)}
                                                </select>
                                            </div>
                                        </td>
                                        <td className={`${table.td} text-right whitespace-nowrap`}>
                                            <IconButton label="Download resume" onClick={() => handleDownloadResume(app)}><DocumentDownloadIcon /></IconButton>
                                            <IconButton label="Delete application" tone="danger" onClick={() => handleDelete(app.id)}><TrashIcon /></IconButton>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                )}
            </Panel>
        </div>
    );
};

export default AdminDashboard;
