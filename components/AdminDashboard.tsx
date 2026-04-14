import React, { useState, useEffect } from 'react';
import { type AdminUser, type Bike, type BikeUnit, type Offer, type Enquiry, AvailabilityStatus, type Review, type Transaction, type Employee, type SiteContent, type Role, type Application, type PickupLocation, type LocationStatus } from '../types';
import { CogIcon, LogoutIcon, PencilAltIcon, UsersIcon, ViewGridIcon, XIcon, MenuAlt2Icon, ClipboardListIcon, LocationMarkerIcon, TagIcon, MailIcon, TrashIcon, PlusIcon, StarIcon, CreditCardIcon, DocumentCheckIcon, DocumentDownloadIcon, ChartBarIcon, ShieldCheckIcon, EyeIcon, CheckCircleIcon, BanIcon } from './icons/Icons';
import Card from './Card';
import { GradientStatCard, OutlinedStatCard } from './shared/GradientStatCard';
import { adminRoles } from '../constants';
import api from '../src/api';
import ReportsPanel from './ReportsPanel';
import TransactionManagementPanel from './TransactionManagementPanel';
import BookingManagementPanel from './BookingManagementPanel';
import RevenueTicker from './RevenueTicker';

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

type AdminPanel = 'dashboard' | 'bookings' | 'fleet' | 'locations' | 'offers' | 'enquiries' | 'reviews' | 'transactions' | 'content' | 'users' | 'settings' | 'employees' | 'applications' | 'reports';

const AdminDashboard: React.FC<AdminDashboardProps> = (props) => {
    const { user, onLogout, reviews, setReviews, bikes, setBikes, locations, setLocations, offers, setOffers, enquiries, setEnquiries, transactions, setTransactions, employees, setEmployees, siteContent, setSiteContent, adminUsers, setAdminUsers, applications, setApplications, bikeUnits, setBikeUnits } = props;

    // Restore active panel from localStorage or default to 'applications'
    const [activePanel, setActivePanel] = useState<AdminPanel>(() => {
        const saved = localStorage.getItem('adminActivePanel');
        return (saved as AdminPanel) || 'applications';
    });
    const [isSidebarOpen, setIsSidebarOpen] = useState(false);
    const [isRefreshing, setIsRefreshing] = useState(false);

    // Save active panel to localStorage whenever it changes
    useEffect(() => {
        localStorage.setItem('adminActivePanel', activePanel);
    }, [activePanel]);

    // Refresh data function
    const refreshData = async () => {
        setIsRefreshing(true);
        try {
            // Fetch latest data based on current panel
            const [bikesData, offersData, enquiriesData, reviewsData, employeesData, applicationsData, transactionsData, unitsData] = await Promise.all([
                api.admin.getBikes(),
                api.admin.getOffers(),
                api.admin.getEnquiries(),
                api.admin.getReviews(),
                api.admin.getEmployees(),
                api.admin.getApplications(),
                api.admin.getTransactions(),
                api.admin.getBikeUnits()
            ]);

            setBikes(bikesData);
            setOffers(offersData);
            setEnquiries(enquiriesData);
            setReviews(reviewsData);
            setEmployees(employeesData);
            setApplications(applicationsData);
            setTransactions(transactionsData);
            setBikeUnits(unitsData);
        } catch (error) {
            console.error('Error refreshing data:', error);
        } finally {
            setIsRefreshing(false);
        }
    };

    // Auto-refresh every 30 seconds
    useEffect(() => {
        const interval = setInterval(refreshData, 30000); // 30 seconds
        return () => clearInterval(interval);
    }, []);

    // Refresh data on manual browser refresh (page load)
    useEffect(() => {
        refreshData();
    }, []);

    const navItems = [
        { id: 'dashboard', label: 'Dashboard', icon: <ViewGridIcon className="w-5 h-5" /> },
        { id: 'bookings', label: 'Bookings', icon: <ClipboardListIcon className="w-5 h-5" /> },
        { id: 'fleet', label: 'Model Catalog', icon: <ClipboardListIcon className="w-5 h-5" /> },
        { id: 'locations', label: 'Pickup Locations', icon: <LocationMarkerIcon className="w-5 h-5" /> },
        { id: 'offers', label: 'Offers', icon: <TagIcon className="w-5 h-5" /> },
        { id: 'enquiries', label: 'Enquiries', icon: <MailIcon className="w-5 h-5" /> },
        { id: 'applications', label: 'Applications', icon: <DocumentCheckIcon className="w-5 h-5" /> },
        { id: 'reviews', label: 'Reviews', icon: <StarIcon className="w-5 h-5" /> },
        { id: 'transactions', label: 'Transactions', icon: <CreditCardIcon className="w-5 h-5" /> },
        { id: 'content', label: 'Content', icon: <PencilAltIcon className="w-5 h-5" /> },
        { id: 'users', label: 'Users & Roles', icon: <UsersIcon className="w-5 h-5" /> },
        { id: 'settings', label: 'Site Settings', icon: <CogIcon className="w-5 h-5" /> },
        { id: 'employees', label: 'Employees', icon: <UsersIcon className="w-5 h-5" /> },
        { id: 'reports', label: 'Reports', icon: <ChartBarIcon className="w-5 h-5" /> },
    ];

    const handleNavClick = (panel: AdminPanel) => {
        setActivePanel(panel);
        setIsSidebarOpen(false);
    }

    const renderPanel = () => {
        switch (activePanel) {
            case 'bookings': return <BookingManagementPanel />;
            case 'fleet': return <BikeManagementPanel fleet={bikes} setFleet={setBikes} bikeUnits={bikeUnits} />;
            case 'locations': return <LocationManagementPanel locations={locations} setLocations={setLocations} bikeUnits={bikeUnits} />;
            case 'offers': return <OfferManagementPanel offers={offers} setOffers={setOffers} />;
            case 'enquiries': return <EnquiryManagementPanel enquiries={enquiries} setEnquiries={setEnquiries} />;
            case 'reviews': return <ReviewManagementPanel reviews={reviews} setReviews={setReviews} />;
            case 'transactions': return <TransactionManagementPanel transactions={transactions} setTransactions={setTransactions} />;
            case 'content': return <ContentManagementPanel siteContent={siteContent} setSiteContent={setSiteContent} />;
            case 'users': return <UserManagementPanel adminUsers={adminUsers} setAdminUsers={setAdminUsers} />;
            case 'settings': return <SiteSettingsPanel siteContent={siteContent} setSiteContent={setSiteContent} />;
            case 'employees': return <EmployeesPanel employees={employees} setEmployees={setEmployees} />;
            case 'applications': return <ApplicationsPanel applications={applications} setApplications={setApplications} />;
            case 'reports': return <ReportsPanel transactions={transactions} />;
            case 'dashboard':
            default:
                return <DashboardHomePanel user={user} setActivePanel={setActivePanel} transactions={transactions} bikes={bikes} bikeUnits={bikeUnits} enquiries={enquiries} reviews={reviews} applications={applications} />;
        }
    };

    const SidebarContent = () => (
        <>
            <div className="p-6 text-center border-b border-white/20">
                <h1 className="text-2xl font-bold text-white leading-tight">RoAd RoBo's</h1>
                <p className="text-sm opacity-80 text-white/80">Admin Panel</p>
            </div>
            <nav className="flex-grow p-3 overflow-y-auto scrollbar-hide">
                {navItems.map(item => (
                    <button
                        key={item.id}
                        onClick={() => handleNavClick(item.id as AdminPanel)}
                        className={`w-full flex items-center gap-3 px-4 py-3 text-sm font-medium transition mb-1 ${activePanel === item.id
                            ? 'bg-white/20 text-white'
                            : 'text-white/70 hover:bg-white/10 hover:text-white'
                            }`}
                    >
                        <div className="shrink-0">{item.icon}</div>
                        <span>{item.label}</span>
                    </button>
                ))}
            </nav>
            <div className="p-4 border-t border-white/20 bg-black/10">
                <div className="flex items-center gap-3 mb-3">
                    <div className="w-10 h-10 rounded-full bg-white/10 flex items-center justify-center text-white font-bold border border-white/10">
                        {user.name.charAt(0).toUpperCase()}
                    </div>
                    <div className="flex-1">
                        <p className="text-sm font-semibold text-white leading-tight">{user.name}</p>
                        <p className="text-xs text-green-200/70 font-medium uppercase tracking-wider">Administrator</p>
                    </div>
                </div>
                <button onClick={onLogout} className="w-full flex items-center justify-center gap-2 bg-white/10 hover:bg-white/20 text-white font-semibold py-2.5 rounded-lg text-sm transition-all duration-200">
                    <LogoutIcon className="w-5 h-5" /> Logout
                </button>
            </div>
        </>
    );

    return (
        <div className="flex min-h-screen bg-accent relative overflow-hidden">
            {/* Ambient Background Elements */}
            <div className="fixed inset-0 pointer-events-none -z-10 overflow-hidden">
                <div className="absolute top-[-15%] right-[-10%] w-[60%] h-[60%] bg-primary/5 rounded-full blur-[160px]" />
                <div className="absolute bottom-[5%] left-[-5%] w-[45%] h-[45%] bg-primary-light/5 rounded-full blur-[140px]" />
            </div>

            {/* Sidebar (Desktop) */}
            <aside className="hidden lg:flex w-64 bg-primary text-white flex-col shadow-xl">
                <SidebarContent />
            </aside>

            {/* Mobile Sidebar */}
            <div className={`
                fixed inset-0 bg-black/50 z-40 transition-opacity lg:hidden
                ${isSidebarOpen ? 'opacity-100 pointer-events-auto' : 'opacity-0 pointer-events-none'}
            `} onClick={() => setIsSidebarOpen(false)}></div>

            <aside className={`
                fixed inset-y-0 left-0 w-64 bg-primary text-white flex flex-col z-50 transform transition-transform lg:hidden
                ${isSidebarOpen ? 'translate-x-0' : '-translate-x-full'}
            `}>
                <SidebarContent />
            </aside>

            <div className="flex-1 flex flex-col min-w-0">
                {/* Topbar (Mobile) */}
                <header className="lg:hidden flex items-center justify-between p-4 bg-primary text-white sticky top-0 z-30 shadow-md">
                    <button onClick={() => setIsSidebarOpen(true)}>
                        <MenuAlt2Icon className="w-6 h-6" />
                    </button>
                    <h1 className="text-xl font-bold italic">RoAd RoBo's</h1>
                    <div className="w-6"></div>
                </header>

                <main className="p-4 md:px-5 md:py-8 flex-grow">
                    {renderPanel()}
                </main>
            </div>
        </div>
    );
};

// --- Panel Components ---

// --- Shared Dashboard Components ---

const DashboardHomePanel: React.FC<{
    user: AdminUser;
    setActivePanel: (panel: AdminPanel) => void;
    transactions: Transaction[];
    bikes: Bike[];
    bikeUnits: BikeUnit[];
    enquiries: Enquiry[];
    reviews: Review[];
    applications: Application[];
}> = ({ user, setActivePanel, transactions, bikes, bikeUnits, enquiries, reviews, applications }) => {

    // Calculate stats
    const stats = {
        totalRevenue: transactions
            .filter(t => t.status?.toLowerCase() === 'paid' || t.status?.toLowerCase() === 'completed')
            .reduce((sum, t) => sum + t.amount, 0),
        totalBookings: transactions.length,
        bikeCount: bikeUnits.length,
        fleetUtilization: bikeUnits.length > 0
            ? Math.round((bikeUnits.filter(u => u.status === 'Rented').length / bikeUnits.length) * 100)
            : 0,
        pendingEnquiries: enquiries.filter(e => e.status === 'New').length,
        pendingReviews: reviews.filter(r => r.status === 'Pending').length,
        newPartners: applications.filter(a => a.status === 'New').length
    };

    return (
        <div className="animate-fade-in space-y-8">
            <div>
                <h1 className="text-3xl font-black uppercase tracking-widest bg-gradient-to-r from-primary to-emerald-400 bg-clip-text text-transparent drop-shadow-sm leading-none mb-1">Welcome back, {user.name}!</h1>
                <p className="text-gray-500 font-bold text-xs uppercase tracking-[0.2em] mt-1">Here's a quick overview of your business.</p>
            </div>

            <RevenueTicker transactions={transactions} />

            {/* Main Stats Row */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
                <GradientStatCard
                    label="Total Revenue"
                    value={`₹${stats.totalRevenue.toLocaleString()}`}
                    color="green"
                    icon={CreditCardIcon}
                    sublabel="Verified Payments"
                    onClick={() => setActivePanel('reports')}
                />
                <GradientStatCard
                    label="Total Bookings"
                    value={stats.totalBookings}
                    color="blue"
                    icon={ClipboardListIcon}
                    sublabel="All platforms"
                    onClick={() => setActivePanel('bookings')}
                />
                <GradientStatCard
                    label="Active Fleet Units"
                    value={stats.bikeCount}
                    color="purple"
                    icon={ViewGridIcon}
                    sublabel="Deployed Assets"
                    onClick={() => setActivePanel('fleet')}
                />
                <GradientStatCard
                    label="Fleet Utilization"
                    value={`${stats.fleetUtilization}%`}
                    color="orange"
                    icon={ChartBarIcon}
                    sublabel="Current deployment"
                    onClick={() => setActivePanel('reports')}
                />
            </div>

            {/* Pending Items Row */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                <OutlinedStatCard
                    label="Pending Enquiries"
                    value={stats.pendingEnquiries}
                    color="yellow"
                    icon={MailIcon}
                    onClick={() => setActivePanel('enquiries')}
                />
                <OutlinedStatCard
                    label="Pending Reviews"
                    value={stats.pendingReviews}
                    color="blue"
                    icon={StarIcon}
                    onClick={() => setActivePanel('reviews')}
                />
                <OutlinedStatCard
                    label="New Applications"
                    value={stats.newPartners}
                    color="green"
                    icon={UsersIcon}
                    onClick={() => setActivePanel('applications')}
                />
            </div>

            {/* Quick Actions */}
            <Card className="p-8 border border-input/30 bg-white shadow-card rounded-[32px] relative overflow-hidden group">
                <div className="absolute top-0 right-0 p-8 opacity-5 group-hover:scale-110 transition-transform duration-700">
                    <CogIcon className="w-32 h-32" />
                </div>
                <div className="relative z-10">
                    <div className="flex items-center justify-between mb-8">
                        <div>
                            <h2 className="text-2xl font-black text-text-body tracking-tight uppercase italic leading-none">Strategic Operations</h2>
                            <p className="text-gray-500 text-xs mt-1 font-bold uppercase tracking-widest">Rapid Command Center</p>
                        </div>
                        <span className="px-3 py-1 bg-primary/10 text-primary text-[10px] font-bold uppercase tracking-widest rounded-md">Pro Console</span>
                    </div>
                    <div className="flex flex-wrap gap-4">
                        <button
                            onClick={() => setActivePanel('reports')}
                            className="bg-primary text-white font-black py-4 px-8 rounded-2xl hover:bg-black transition-all flex items-center gap-3 shadow-lg shadow-primary/20 active:scale-95 text-xs uppercase tracking-widest group/btn"
                        >
                            <ChartBarIcon className="w-5 h-5 group-hover/btn:rotate-12 transition-transform" /> 
                            <span>View Intel Reports</span>
                        </button>
                        <button
                            onClick={() => setActivePanel('fleet')}
                            className="bg-secondary text-white font-black py-4 px-8 rounded-2xl hover:bg-secondary-light transition-all flex items-center gap-3 shadow-lg shadow-secondary/20 active:scale-95 text-xs uppercase tracking-widest group/btn"
                        >
                            <PlusIcon className="w-5 h-5 group-hover/btn:scale-125 transition-transform" /> 
                            <span>Expand Inventory</span>
                        </button>
                    </div>
                </div>
            </Card>
        </div>
    );
};

const BikeFormModal: React.FC<{ bike: Bike | null; onSave: (bikeData: Bike) => void; onClose: () => void }> = ({ bike, onSave, onClose }) => {
    const [formData, setFormData] = useState<Partial<Bike>>(bike || {
        name: '', type: 'Scooter', availability: 'Available', specs: { cc: '', transmission: 'Automatic' },
        price: { hour: 0, day: 0, week: 0, month: 0 }, deposit: 0,
        images: ['', '', ''], kmLimit: { hour: 0, day: 0, week: 0, month: 0 }, excessKmCharge: 0, minBookingDur: { hour: 0, day: 0 },
        colorVariants: []
    });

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
        }
        else {
            setFormData(prev => ({ ...prev, [name]: value }));
        }
    };

    const handleSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        onSave(formData as Bike);
    };

    const inputClass = "w-full p-2.5 bg-gray-50 border border-gray-100 rounded-xl mt-1 focus:outline-none focus:ring-2 focus:ring-secondary/20 focus:border-secondary transition-all text-sm font-medium";

    return (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-[100] flex items-center justify-center p-4">
            <Card className="w-full max-w-2xl flex flex-col shadow-2xl rounded-[32px] overflow-hidden border-none">
                <form onSubmit={handleSubmit}>
                    <div className="p-8 border-b border-gray-50 flex justify-between items-center bg-white">
                        <div>
                            <h2 className="text-2xl font-black text-text-body tracking-tight uppercase italic leading-none">{bike ? 'Edit' : 'Create'} Model Variant</h2>
                            <p className="text-[10px] font-black text-gray-400 uppercase tracking-[0.2em] mt-2">Master Inventory Data</p>
                        </div>
                        <button type="button" onClick={onClose} className="p-2 hover:bg-gray-100 rounded-full transition-colors"><XIcon className="w-6 h-6 text-gray-400" /></button>
                    </div>
                    <div className="p-6 sm:p-8 space-y-6 max-h-[65vh] overflow-y-auto overflow-x-hidden bg-white custom-scrollbar">
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                            <div><label className="text-[10px] font-black uppercase tracking-widest ml-1">Name</label><input type="text" name="name" value={formData.name} onChange={handleChange} className={inputClass} placeholder="e.g. Eeva G1" /></div>
                            <div><label className="text-[10px] font-black uppercase tracking-widest ml-1">Type</label><select name="type" value={formData.type} onChange={handleChange} className={`${inputClass} bg-gray-50`}><option>Scooter</option><option>Geared</option><option>Electric</option><option>Superbike</option></select></div>
                            <div><label className="text-[10px] font-black uppercase tracking-widest ml-1">CC / Range</label><input type="text" name="specs.cc" value={formData.specs?.cc} onChange={handleChange} className={inputClass} placeholder="e.g. 100km Range" /></div>
                            <div><label className="text-[10px] font-black uppercase tracking-widest ml-1">Transmission</label><select name="specs.transmission" value={formData.specs?.transmission} onChange={handleChange} className={`${inputClass} bg-gray-50`}><option>Automatic</option><option>Manual</option></select></div>
                            <div><label className="text-[10px] font-black uppercase tracking-widest ml-1">Day Rate (₹)</label><input type="number" name="price.day" value={formData.price?.day} onChange={handleChange} className={inputClass} /></div>
                            <div><label className="text-[10px] font-black uppercase tracking-widest ml-1">Hour Rate (₹)</label><input type="number" name="price.hour" value={formData.price?.hour} onChange={handleChange} className={inputClass} /></div>
                            <div><label className="text-[10px] font-black uppercase tracking-widest ml-1">Deposit (₹)</label><input type="number" name="deposit" value={formData.deposit} onChange={handleChange} className={inputClass} /></div>
                            <div><label className="text-[10px] font-black uppercase tracking-widest ml-1">Availability</label><select name="availability" value={formData.availability} onChange={handleChange} className={`${inputClass} bg-gray-50`}><option>Available</option><option>Limited</option><option>Coming Soon</option></select></div>
                        </div>
                        <div className="pt-4 space-y-4">
                            <label className="text-[11px] font-black text-primary uppercase tracking-[0.2em] block">Asset Media</label>
                            <div className="grid grid-cols-1 gap-3">
                                <input type="text" name="images.0" value={formData.images?.[0]} onChange={handleChange} className={inputClass} placeholder="Primary Image URL" />
                                <input type="text" name="images.1" value={formData.images?.[1]} onChange={handleChange} className={inputClass} placeholder="Secondary Image URL" />
                                <input type="text" name="images.2" value={formData.images?.[2]} onChange={handleChange} className={inputClass} placeholder="Thumbnail/Icon URL" />
                            </div>
                        </div>

                        <div className="pt-6 border-t border-gray-50">
                            <label className="text-[11px] font-black text-secondary uppercase tracking-[0.2em] block mb-4">Color Palette</label>
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                {(formData.colorVariants || []).map((cv, idx) => (
                                    <div key={idx} className="flex gap-2 items-center bg-gray-50 p-2 rounded-xl group/color">
                                        <div className="w-8 h-8 rounded-lg shadow-inner shrink-0" style={{ backgroundColor: cv.colorName.toLowerCase() || '#eee' }} />
                                        <input
                                            placeholder="Color Name"
                                            value={cv.colorName}
                                            onChange={(e) => {
                                                const newVariants = [...(formData.colorVariants || [])];
                                                newVariants[idx].colorName = e.target.value;
                                                setFormData(prev => ({ ...prev, colorVariants: newVariants }));
                                            }}
                                            className="bg-transparent border-none text-xs font-bold w-full focus:ring-0 min-w-0"
                                        />
                                        <button
                                            type="button"
                                            onClick={() => {
                                                setFormData(prev => ({
                                                    ...prev,
                                                    colorVariants: prev.colorVariants?.filter((_, i) => i !== idx)
                                                }));
                                            }}
                                            className="p-1.5 text-gray-400 hover:text-red-500 hover:bg-red-50 rounded-lg transition-all"
                                        >
                                            <XIcon className="w-4 h-4" />
                                        </button>
                                    </div>
                                ))}
                                <button
                                    type="button"
                                    onClick={() => {
                                        setFormData(prev => ({
                                            ...prev,
                                            colorVariants: [...(prev.colorVariants || []), { colorName: '', imageUrl: '' }]
                                        }));
                                    }}
                                    className="border-2 border-dashed border-gray-100 text-[10px] font-black text-secondary uppercase tracking-widest hover:border-secondary/30 hover:bg-secondary/5 p-4 rounded-xl transition-all flex items-center justify-center gap-2"
                                >
                                    <PlusIcon className="w-4 h-4" /> Add Color
                                </button>
                            </div>
                        </div>
                    </div>
                    <div className="p-6 bg-gray-50 flex justify-end gap-3">
                        <button type="button" onClick={onClose} className="bg-white text-gray-500 font-bold py-3 px-8 rounded-xl text-xs uppercase tracking-widest hover:bg-gray-100 transition-all">Cancel</button>
                        <button type="submit" className="bg-secondary text-white font-bold py-3 px-8 rounded-xl text-xs uppercase tracking-widest shadow-lg shadow-secondary/20 hover:bg-secondary-light transition-all active:scale-95">Save Changes</button>
                    </div>
                </form>
            </Card>
        </div>
    );
};

const BikeManagementPanel: React.FC<{ fleet: Bike[]; setFleet: React.Dispatch<React.SetStateAction<Bike[]>>; bikeUnits: BikeUnit[] }> = ({ fleet, setFleet, bikeUnits }) => {
    const [isModalOpen, setIsModalOpen] = useState(false);
    const [editingBike, setEditingBike] = useState<Bike | null>(null);

    const handleAdd = () => { setEditingBike(null); setIsModalOpen(true); };
    const handleEdit = (bike: Bike) => { setEditingBike(bike); setIsModalOpen(true); };
    const handleDelete = async (id: number) => {
        if (window.confirm('Are you sure you want to delete this bike?')) {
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

    return (
        <div>
            <div className="flex justify-between items-center mb-6">
                <div>
                    <h1 className="text-3xl font-black uppercase tracking-widest bg-gradient-to-r from-primary to-emerald-400 bg-clip-text text-transparent drop-shadow-sm">Vehicle Catalog</h1>
                    <p className="text-gray-600 mt-1">Define bike variants and master data.</p>
                </div>
                <button
                    onClick={handleAdd}
                    className="bg-secondary text-white font-bold py-3 px-6 rounded-xl flex items-center gap-2 shadow-lg shadow-secondary/20 hover:bg-secondary-light transition-all active:scale-95 text-xs uppercase tracking-widest whitespace-nowrap"
                >
                    <PlusIcon className="w-5 h-5" /> New Variant
                </button>
            </div>

            {/* Mobile Card View (optimized) */}
            <div className="lg:hidden grid grid-cols-1 sm:grid-cols-2 gap-6">
                {fleet.map(bike => (
                    <Card key={bike.id} className="p-0 overflow-hidden group hover:shadow-2xl transition-all duration-500 border-none bg-white relative rounded-[28px]">
                        <div className="absolute inset-0 bg-gradient-to-br from-primary/5 via-transparent to-primary/5 opacity-0 group-hover:opacity-100 transition-opacity duration-500" />

                        <div className="h-44 bg-gray-50 flex items-center justify-center p-8 relative overflow-hidden">
                            <div className="absolute inset-0 bg-[radial-gradient(circle_at_center,theme(colors.gray.200)_0%,transparent_70%)] opacity-30" />
                            <img className="h-full w-full object-contain drop-shadow-2xl group-hover:scale-110 transition-transform duration-700 relative z-10" src={bike.images[0]} alt={bike.name} />
                            <div className="absolute top-4 right-4 flex flex-wrap gap-1.5 max-w-[100px] justify-end">
                                {(bike.colorVariants || []).map((cv, i) => (
                                    <div key={i} className="w-4 h-4 rounded-full border-2 border-white shadow-md" title={cv.colorName} style={{ backgroundColor: cv.colorName.toLowerCase() || '#ccc' }} />
                                ))}
                            </div>
                        </div>

                        <div className="p-6 flex flex-col gap-6 relative z-10">
                            <div className="flex justify-between items-start">
                                <div>
                                    <h3 className="text-2xl font-black text-[#0A2540] tracking-tight uppercase italic leading-none mb-2">{bike.name}</h3>
                                    <p className="text-[10px] font-black text-gray-400 uppercase tracking-[0.2em]">{bike.specs.cc} &bull; {bike.type}</p>
                                </div>
                                <span className={`px-3 py-1 text-[9px] font-black rounded-lg border-2 uppercase tracking-widest ${bike.availability === 'Available' ? 'border-emerald-100 bg-emerald-50 text-emerald-600' :
                                    bike.availability === 'Limited' ? 'border-amber-100 bg-amber-50 text-amber-600' : 'border-blue-100 bg-blue-50 text-blue-600'
                                    }`}>{bike.availability}</span>
                            </div>

                            <div className="grid grid-cols-2 gap-6 py-4 border-y border-gray-50">
                                <div>
                                    <span className="text-[9px] font-black text-gray-400 uppercase tracking-widest block mb-1">Base Day Rate</span>
                                    <span className="text-lg font-black text-[#0A2540] italic tracking-tighter">₹{bike.price.day}</span>
                                </div>
                                <div>
                                    <span className="text-[9px] font-black text-gray-400 uppercase tracking-widest block mb-1">Security Deposit</span>
                                    <span className="text-lg font-black text-[#0A2540] italic tracking-tighter">₹{bike.deposit}</span>
                                </div>
                            </div>

                            <div className="space-y-3">
                                <span className="text-[10px] font-black text-gray-400 uppercase tracking-widest block">Operational Metrics</span>
                                <div className="grid grid-cols-3 gap-3">
                                    <div className="bg-gray-50 rounded-2xl p-3 flex flex-col items-center">
                                        <span className="text-[8px] font-black text-primary uppercase tracking-widest mb-1">Total</span>
                                        <span className="text-base font-black text-primary">{bikeUnits.filter(u => Number(u.bike_id) === Number(bike.id)).length}</span>
                                    </div>
                                    <div className="bg-emerald-50 rounded-2xl p-3 flex flex-col items-center">
                                        <span className="text-[8px] font-black text-emerald-600 uppercase tracking-widest mb-1">Ready</span>
                                        <span className="text-base font-black text-emerald-600">{bikeUnits.filter(u => Number(u.bike_id) === Number(bike.id) && u.status === 'Ready').length}</span>
                                    </div>
                                    <div className="bg-red-50 rounded-2xl p-3 flex flex-col items-center">
                                        <span className="text-[8px] font-black text-error uppercase tracking-widest mb-1">Active</span>
                                        <span className="text-base font-black text-error">{bikeUnits.filter(u => Number(u.bike_id) === Number(bike.id) && u.status === 'Rented').length}</span>
                                    </div>
                                </div>
                            </div>

                            <div className="flex gap-3 pt-2">
                                <button onClick={() => handleEdit(bike)} className="flex-1 bg-primary text-white text-[10px] font-black uppercase tracking-widest py-3.5 rounded-xl hover:bg-black transition-all shadow-md shadow-primary/10">Configure Asset</button>
                                <button onClick={() => handleDelete(bike.id)} className="p-3.5 text-error bg-red-50 rounded-xl hover:bg-red-100 transition-colors"><TrashIcon className="w-5 h-5" /></button>
                            </div>
                        </div>
                    </Card>
                ))}
            </div>

            {/* Desktop Table View */}
            <div className="hidden md:block">
                <Card className="overflow-hidden">
                    <div className="overflow-x-auto">
                        <table className="min-w-full text-sm divide-y divide-card">
                            <thead className="bg-gray-50/50">
                                <tr>
                                    <th scope="col" className="px-3 py-3 text-left text-[11px] font-black text-text-muted uppercase tracking-widest">Model</th>
                                    <th scope="col" className="px-2 py-3 text-center text-[11px] font-black text-text-muted uppercase tracking-widest whitespace-nowrap">Type</th>
                                    <th scope="col" className="px-2 py-3 text-center text-[11px] font-black text-text-muted uppercase tracking-widest whitespace-nowrap">Rental Rate</th>
                                    <th scope="col" className="px-2 py-3 text-center text-[11px] font-black text-text-muted uppercase tracking-widest whitespace-nowrap">Deposit</th>
                                    <th scope="col" className="px-2 py-3 text-center text-[11px] font-black text-text-muted uppercase tracking-widest whitespace-nowrap">Inventory</th>
                                    <th scope="col" className="px-2 py-3 text-center text-[11px] font-black text-text-muted uppercase tracking-widest whitespace-nowrap">Status</th>
                                    <th scope="col" className="px-3 py-3 text-right text-[11px] font-black text-text-muted uppercase tracking-widest"></th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-gray-50">
                                {fleet.map(bike => (
                                    <tr key={bike.id}>
                                        <td className="px-3 py-3 whitespace-nowrap">
                                            <div className="flex items-center">
                                                <div className="flex-shrink-0 h-9 w-12">
                                                    <img className="h-9 w-12 object-cover rounded shadow-sm bg-gray-100" src={bike.images[0]} alt={bike.name} />
                                                </div>
                                                <div className="ml-2.5">
                                                    <div className="text-sm font-black text-text-body italic tracking-tighter leading-none mb-0.5">{bike.name}</div>
                                                    <div className="flex items-center gap-1.5 leading-none">
                                                        <div className="flex -space-x-1">
                                                            {(bike.colorVariants || []).slice(0, 3).map((cv, i) => (
                                                                <div key={i} className="w-2 h-2 rounded-full border border-white shadow-sm" style={{ backgroundColor: cv.colorName.toLowerCase() || '#eee' }} />
                                                            ))}
                                                        </div>
                                                        <span className="text-[9px] font-black text-gray-400 uppercase tracking-widest">{bike.specs.cc}</span>
                                                    </div>
                                                </div>
                                            </div>
                                        </td>
                                        <td className="px-2 py-3 whitespace-nowrap text-center text-text-muted font-bold text-xs">{bike.type}</td>
                                        <td className="px-2 py-3 whitespace-nowrap text-center">
                                            <div className="text-text-body font-black italic tracking-tighter leading-none text-sm">₹{bike.price.day}</div>
                                            <div className="text-[9px] text-gray-400 font-bold mt-0.5 tracking-tighter">₹{bike.price.hour}/HR</div>
                                        </td>
                                        <td className="px-2 py-3 whitespace-nowrap text-center text-text-muted font-bold text-xs">₹{bike.deposit}</td>
                                        <td className="px-2 py-3 whitespace-nowrap text-center">
                                            <div className="flex items-center justify-center gap-1.5">
                                                <div className="flex flex-col items-center">
                                                    <span className="text-[9px] font-black text-primary leading-none">{bikeUnits.filter(u => Number(u.bike_id) === Number(bike.id)).length}</span>
                                                    <span className="text-[7px] font-black text-gray-400 uppercase tracking-tighter">TTL</span>
                                                </div>
                                                <div className="w-[1px] h-3 bg-gray-100" />
                                                <div className="flex flex-col items-center">
                                                    <span className="text-[9px] font-black text-emerald-600 leading-none">{bikeUnits.filter(u => Number(u.bike_id) === Number(bike.id) && u.status === 'Ready').length}</span>
                                                    <span className="text-[7px] font-black text-gray-400 uppercase tracking-tighter">RDY</span>
                                                </div>
                                                <div className="w-[1px] h-3 bg-gray-100" />
                                                <div className="flex flex-col items-center">
                                                    <span className="text-[9px] font-black text-error leading-none">{bikeUnits.filter(u => Number(u.bike_id) === Number(bike.id) && u.status === 'Rented').length}</span>
                                                    <span className="text-[7px] font-black text-gray-400 uppercase tracking-tighter">ACT</span>
                                                </div>
                                            </div>
                                        </td>
                                        <td className="px-2 py-3 whitespace-nowrap text-center">
                                            <span className={`px-2 inline-flex text-[8px] font-black leading-4 rounded-md border-2 uppercase tracking-widest ${bike.availability === 'Available' ? 'bg-emerald-50 text-emerald-600 border-emerald-100/50' :
                                                bike.availability === 'Limited' ? 'bg-amber-50 text-amber-600 border-amber-100/50' : 'bg-blue-50 text-blue-600 border-blue-100/50'
                                                }`}>{bike.availability}</span>
                                        </td>
                                        <td className="px-3 py-3 whitespace-nowrap text-right">
                                            <div className="flex justify-end gap-0.5">
                                                <button onClick={() => handleEdit(bike)} className="p-1.5 text-primary hover:bg-primary/5 rounded-lg transition-all" title="Edit Model"><PencilAltIcon className="w-4 h-4" /></button>
                                                <button onClick={() => handleDelete(bike.id)} className="p-1.5 text-error hover:bg-red-50 rounded-lg transition-all" title="Delete Model"><TrashIcon className="w-4 h-4" /></button>
                                            </div>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                </Card>
            </div>
            {isModalOpen && <BikeFormModal bike={editingBike} onSave={handleSave} onClose={() => setIsModalOpen(false)} />}
        </div>
    );
};

const LocationFormModal: React.FC<{ location: PickupLocation | null, onSave: (location: PickupLocation, originalName?: string) => void, onClose: () => void }> = ({ location, onSave, onClose }) => {
    const [name, setName] = useState(location?.name || '');
    const [status, setStatus] = useState<LocationStatus>(location?.status || 'active');

    const inputClass = "w-full p-2.5 bg-gray-50 border border-gray-100 rounded-xl mt-1 focus:outline-none focus:ring-2 focus:ring-secondary/20 focus:border-secondary transition-all text-sm font-medium";

    return (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-[100] flex items-center justify-center p-4">
            <Card className="w-full max-w-md shadow-2xl rounded-[32px] overflow-hidden border-none">
                <form onSubmit={(e) => { e.preventDefault(); onSave({ name, status }, location?.name || undefined); }}>
                    <div className="p-8 border-b border-gray-50 flex justify-between items-center bg-white">
                        <div>
                            <h2 className="text-2xl font-black text-text-body tracking-tight uppercase italic leading-none">{location ? 'Edit' : 'Add'} Location</h2>
                            <p className="text-[10px] font-black text-gray-400 uppercase tracking-[0.2em] mt-2">Operational Hub Registry</p>
                        </div>
                        <button type="button" onClick={onClose} className="p-2 hover:bg-gray-100 rounded-full transition-colors"><XIcon className="w-6 h-6 text-gray-400" /></button>
                    </div>
                    <div className="p-6 sm:p-8 space-y-6 bg-white overflow-x-hidden">
                        <div>
                            <label className="text-[10px] font-black uppercase tracking-widest ml-1">Location Name</label>
                            <input type="text" value={name} onChange={e => setName(e.target.value)} className={inputClass} placeholder="e.g. MG Road Hub" />
                        </div>
                        <div>
                            <label className="text-[10px] font-black uppercase tracking-widest ml-1">Live Status</label>
                            <select value={status} onChange={e => setStatus(e.target.value as LocationStatus)} className={inputClass}>
                                <option value="active">Active (Full Service)</option>
                                <option value="busy">Busy (Limited Slots)</option>
                                <option value="unavailable">Unavailable (Temporarily Closed)</option>
                            </select>
                        </div>
                    </div>
                    <div className="p-6 bg-gray-50 flex justify-end gap-3">
                        <button type="button" onClick={onClose} className="bg-white text-gray-400 font-bold py-3 px-8 rounded-xl text-xs uppercase tracking-widest hover:bg-gray-100 transition-all">Cancel</button>
                        <button type="submit" className="bg-secondary text-white font-bold py-3 px-8 rounded-xl text-xs uppercase tracking-widest shadow-lg shadow-secondary/20 hover:bg-secondary-light transition-all active:scale-95">Save Location</button>
                    </div>
                </form>
            </Card>
        </div>
    );
};

const LocationManagementPanel: React.FC<{ locations: PickupLocation[]; setLocations: React.Dispatch<React.SetStateAction<PickupLocation[]>>, bikeUnits: BikeUnit[] }> = ({ locations, setLocations, bikeUnits }) => {
    const [isModalOpen, setIsModalOpen] = useState(false);
    const [editingLocation, setEditingLocation] = useState<PickupLocation | null>(null);

    const handleAdd = () => { setEditingLocation(null); setIsModalOpen(true); };
    const handleEdit = (loc: PickupLocation) => { setEditingLocation(loc); setIsModalOpen(true); };
    const handleDelete = async (locName: string) => {
        if (window.confirm('Are you sure you want to retire this location node?')) {
            await api.admin.deleteLocation(locName);
            setLocations(currentLocations => currentLocations.filter(l => l.name !== locName));
        }
    };
    const handleSave = async (location: PickupLocation, originalName?: string) => {
        try {
            if (originalName) {
                await api.admin.updateLocation(originalName, location.name);
                setLocations(prev => prev.map(l => l.name === originalName ? location : l));
            } else {
                await api.admin.createLocation(location.name);
                setLocations(prev => [...prev, location]);
            }
            setIsModalOpen(false);
        } catch (error: any) {
            console.error('Failed to save location', error);
            if (error?.message?.includes('unique constraint') || error?.status === 409) {
                alert('This location name already exists. Please use a unique name.');
            } else {
                alert('Failed to save location. Please try again.');
            }
        }
    };

    return (
        <div className="animate-fade-in">
            <div className="flex justify-between items-end mb-8">
                <div>
                    <h1 className="text-3xl font-black uppercase tracking-widest bg-gradient-to-r from-primary to-emerald-400 bg-clip-text text-transparent drop-shadow-sm">Pickup Hubs</h1>
                    <p className="text-gray-500 mt-2 text-sm font-medium">Coordinate logistics nodes and fleet distribution.</p>
                </div>
                <button
                    onClick={handleAdd}
                    className="bg-secondary text-white font-black py-3 px-6 rounded-xl flex items-center gap-2 shadow-lg shadow-secondary/20 hover:bg-secondary-light transition-all active:scale-95 text-[10px] uppercase tracking-[0.2em]"
                >
                    <PlusIcon className="w-4 h-4" /> Initialize Node
                </button>
            </div>

            <Card className="overflow-hidden border border-gray-100 shadow-premium">
                <div className="overflow-x-auto">
                    <table className="min-w-full text-sm divide-y divide-gray-100">
                        <thead className="bg-gray-50/50">
                            <tr>
                                <th className="px-5 py-4 text-left text-[11px] font-black text-text-muted uppercase tracking-[0.15em]">Hub Node</th>
                                <th className="px-4 py-4 text-center text-[11px] font-black text-text-muted uppercase tracking-[0.15em]">Status</th>
                                <th className="px-5 py-4 text-right text-[11px] font-black text-text-muted uppercase tracking-[0.15em]">Ops</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-gray-50 bg-white">
                            {locations.map((location, idx) => {
                                return (
                                    <tr key={location.name} className="hover:bg-gray-50/30 transition-colors group">
                                        <td className="px-5 py-4 whitespace-nowrap">
                                            <div className="flex items-center gap-4">
                                                <div className={`w-10 h-10 rounded-xl flex items-center justify-center border shadow-sm transition-all group-hover:rotate-12 ${location.status === 'active' ? 'bg-emerald-50 border-emerald-100 text-emerald-600' :
                                                    location.status === 'busy' ? 'bg-orange-50 border-orange-100 text-orange-600' :
                                                        'bg-gray-50 border-gray-100 text-gray-400'
                                                    }`}>
                                                    <LocationMarkerIcon className="w-5 h-5" />
                                                </div>
                                                <div>
                                                    <div className="text-base font-black text-text-body italic tracking-tighter leading-none uppercase">{location.name}</div>
                                                </div>
                                            </div>
                                        </td>
                                        <td className="px-4 py-4 whitespace-nowrap text-center">
                                            <span className={`px-2.5 py-1 inline-flex text-[9px] font-black leading-none rounded border-2 uppercase tracking-[0.1em] ${location.status === 'active' ? 'bg-emerald-50 text-emerald-600 border-emerald-100/50' :
                                                location.status === 'busy' ? 'bg-orange-50 text-orange-600 border-orange-100/50' : 'bg-gray-50 text-gray-400 border-gray-100/50'
                                                }`}>
                                                {location.status === 'active' ? 'Operational' : location.status === 'busy' ? 'At Capacity' : 'Offline'}
                                            </span>
                                        </td>
                                        <td className="px-5 py-4 whitespace-nowrap text-right">
                                            <div className="flex justify-end gap-1">
                                                <button onClick={() => handleEdit(location)} className="p-2 text-primary hover:bg-primary/5 rounded-lg transition-all" title="Edit Hub Configuration"><PencilAltIcon className="w-5 h-5" /></button>
                                                <button onClick={() => handleDelete(location.name)} className="p-2 text-error hover:bg-red-50 rounded-lg transition-all" title="Retire Node"><TrashIcon className="w-5 h-5" /></button>
                                            </div>
                                        </td>
                                    </tr>
                                );
                            })}
                        </tbody>
                    </table>
                </div>
            </Card>
            {isModalOpen && <LocationFormModal location={editingLocation} onSave={handleSave} onClose={() => setIsModalOpen(false)} />}
        </div>
    );
};

const OfferFormModal: React.FC<{ offer: Partial<Offer> | null, onSave: (offer: Offer) => void, onClose: () => void }> = ({ offer, onSave, onClose }) => {
    const [formData, setFormData] = useState<Partial<Offer>>(offer || { status: 'Active', usageLimitPerUser: 1, type: 'seasonal' });
    const inputClass = "w-full p-2 bg-white border border-input rounded-lg mt-1 focus:outline-none focus:ring-2 focus:ring-secondary/50 focus:border-input-focus";

    useEffect(() => {
        setFormData(offer || { status: 'Active', usageLimitPerUser: 1, type: 'seasonal', title: '', code: '' });
    }, [offer]);

    const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
        const { name, value } = e.target;
        setFormData(prev => ({ ...prev, [name]: value }));
    };

    const handleSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        onSave(formData as Offer);
    };

    return (
        <div className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center p-4">
            <Card className="w-full max-w-lg">
                <form onSubmit={handleSubmit}>
                    <div className="p-6 border-b flex justify-between items-center">
                        <h2 className="text-xl font-bold">{offer?.id ? 'Edit' : 'Add'} Offer</h2>
                        <button type="button" onClick={onClose}><XIcon className="w-6 h-6" /></button>
                    </div>
                    <div className="p-6 space-y-4 max-h-[70vh] overflow-y-auto overflow-x-hidden">
                        <div><label>Title</label><input type="text" name="title" value={formData.title || ''} onChange={handleChange} className={inputClass} /></div>
                        <div><label>Code</label><input type="text" name="code" value={formData.code || ''} onChange={handleChange} className={inputClass} /></div>
                        <div className="grid grid-cols-2 gap-4">
                            <div><label>Discount %</label><input type="number" name="discountPercent" value={formData.discountPercent || ''} onChange={handleChange} className={inputClass} /></div>
                            <div><label>Flat Amount (₹)</label><input type="number" name="flatAmount" value={formData.flatAmount || ''} onChange={handleChange} className={inputClass} /></div>
                        </div>
                        <div className="grid grid-cols-2 gap-4">
                            <div><label>Status</label><select name="status" value={formData.status} onChange={handleChange} className={`${inputClass} bg-white`}><option value="Active">Active</option><option value="Disabled">Disabled</option></select></div>
                            <div><label>Usage Limit/User</label><input type="number" name="usageLimitPerUser" value={formData.usageLimitPerUser || 1} onChange={handleChange} className={inputClass} /></div>
                        </div>
                    </div>
                    <div className="p-4 bg-gray-50 flex justify-end gap-4">
                        <button type="button" onClick={onClose} className="border border-gray-300 font-semibold py-2 px-4 rounded-lg">Cancel</button>
                        <button type="submit" className="bg-secondary text-white font-semibold py-2 px-4 rounded-lg">Save Offer</button>
                    </div>
                </form>
            </Card>
        </div>
    )
};

const OfferManagementPanel: React.FC<{ offers: Offer[]; setOffers: React.Dispatch<React.SetStateAction<Offer[]>> }> = ({ offers, setOffers }) => {
    const [isModalOpen, setIsModalOpen] = useState(false);
    const [editingOffer, setEditingOffer] = useState<Offer | null>(null);

    const handleAdd = () => { setEditingOffer(null); setIsModalOpen(true); };
    const handleEdit = (offer: Offer) => { setEditingOffer(offer); setIsModalOpen(true); };
    const handleDelete = async (id: string) => {
        if (window.confirm('Are you sure you want to delete this offer?')) {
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
            const newOffer = { ...offer, id: newId, totalUses: 0, descriptionBullets: [], imagePlaceholder: 'https://picsum.photos/seed/new-offer/600/400', applicableCities: ['All'] };
            await api.admin.createOffer(newOffer);
            setOffers(prev => [...prev, newOffer]);
        }
        setIsModalOpen(false);
    };
    const handleToggleStatus = async (id: string) => {
        const offer = offers.find(o => o.id === id);
        if (offer) {
            const newStatus = offer.status === 'Active' ? 'Disabled' : 'Active';
            await api.admin.updateOffer(id, { ...offer, status: newStatus });
            setOffers(prev => prev.map(o => o.id === id ? { ...o, status: newStatus } : o));
        }
    };

    return (
        <div>
            <div className="flex justify-between items-center mb-6">
                <div>
                    <h1 className="text-3xl font-black uppercase tracking-widest bg-gradient-to-r from-primary to-emerald-400 bg-clip-text text-transparent drop-shadow-sm">Promos & Deals</h1>
                    <p className="text-gray-600 mt-1">Create and manage discounts.</p>
                </div>
                <button onClick={handleAdd} className="bg-secondary text-white font-semibold py-2 px-4 rounded-lg flex items-center gap-2">
                    <PlusIcon className="w-5 h-5" /> Add Offer
                </button>
            </div>

            {/* Mobile Card View */}
            <div className="md:hidden space-y-4">
                {offers.map(offer => (
                    <Card key={offer.id} className="p-4 space-y-3">
                        <div className="flex justify-between items-start">
                            <div className="font-medium text-text-body pr-4">{offer.title}</div>
                            <button onClick={() => handleToggleStatus(offer.id)} className={`flex-shrink-0 px-2 inline-flex text-xs leading-5 font-semibold rounded-full ${offer.status === 'Active' ? 'bg-green-100 text-green-800' : 'bg-gray-100 text-gray-800'}`}>
                                {offer.status}
                            </button>
                        </div>
                        <div className="border-t border-card pt-2 space-y-1 text-sm">
                            <div className="flex justify-between"><span className="text-text-muted">Code:</span><span className="font-mono text-secondary">{offer.code || 'N/A'}</span></div>
                            <div className="flex justify-between"><span className="text-text-muted">Discount:</span><span className="font-semibold text-text-body">{offer.discountPercent ? `${offer.discountPercent}% OFF` : offer.flatAmount ? `₹${offer.flatAmount} OFF` : '—'}</span></div>
                            <div className="flex justify-between"><span className="text-text-muted">Total Uses:</span><span className="font-medium text-text-body">{offer.totalUses}</span></div>
                        </div>
                        <div className="pt-2 border-t border-card flex justify-end gap-4">
                            <button onClick={() => handleEdit(offer)} className="text-primary hover:underline font-medium text-sm">Edit</button>
                            <button onClick={() => handleDelete(offer.id)} className="text-error hover:underline font-medium text-sm">Delete</button>
                        </div>
                    </Card>
                ))}
            </div>

            {/* Desktop Table View */}
            <div className="hidden md:block">
                <Card className="overflow-hidden">
                    <div className="overflow-x-auto">
                        <table className="w-full text-sm">
                            <thead className="bg-gray-50/50">
                                <tr >
                                    <th className="px-6 py-3 text-left text-xs font-semibold text-text-muted uppercase tracking-wider">Title</th>
                                    <th className="px-6 py-3 text-left text-xs font-semibold text-text-muted uppercase tracking-wider">Code</th>
                                    <th className="px-6 py-3 text-left text-xs font-semibold text-text-muted uppercase tracking-wider">Discount</th>
                                    <th className="px-6 py-3 text-left text-xs font-semibold text-text-muted uppercase tracking-wider">Status</th>
                                    <th className="px-6 py-3 text-left text-xs font-semibold text-text-muted uppercase tracking-wider">Total Uses</th>
                                    <th className="px-6 py-3 text-center text-xs font-semibold text-text-muted uppercase tracking-wider min-w-[150px]">Actions</th>
                                </tr>
                            </thead>
                            <tbody className="bg-white divide-y divide-card">
                                {offers.map(offer => (
                                    <tr key={offer.id}>
                                        <td className="px-6 py-4 whitespace-nowrap font-medium text-text-body">{offer.title}</td>
                                        <td className="px-6 py-4 whitespace-nowrap font-mono text-secondary">{offer.code || 'N/A'}</td>
                                        <td className="px-6 py-4 whitespace-nowrap font-semibold text-text-body">
                                            {offer.discountPercent ? `${offer.discountPercent}% OFF` : offer.flatAmount ? `₹${offer.flatAmount} OFF` : '—'}
                                        </td>
                                        <td className="px-6 py-4 whitespace-nowrap">
                                            <button onClick={() => handleToggleStatus(offer.id)} className={`px-2 inline-flex text-xs leading-5 font-semibold rounded-full ${offer.status === 'Active' ? 'bg-green-100 text-green-800' : 'bg-gray-100 text-gray-800'}`}>
                                                {offer.status}
                                            </button>
                                        </td>
                                        <td className="px-6 py-4 whitespace-nowrap text-text-muted">{offer.totalUses}</td>
                                        <td className="px-6 py-4 whitespace-nowrap text-center font-medium">
                                            <div className="flex justify-center items-center gap-2">
                                                <button onClick={() => handleEdit(offer)} className="p-2 text-primary hover:bg-primary/5 rounded-lg transition-all" title="Edit Offer"><PencilAltIcon className="w-5 h-5" /></button>
                                                <button onClick={() => handleDelete(offer.id)} className="p-2 text-error hover:bg-red-50 rounded-lg transition-all" title="Delete Offer"><TrashIcon className="w-5 h-5" /></button>
                                            </div>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                </Card>
            </div>
            {isModalOpen && <OfferFormModal offer={editingOffer} onSave={handleSave} onClose={() => setIsModalOpen(false)} />}
        </div>
    );
};

const EnquiryManagementPanel: React.FC<{ enquiries: Enquiry[]; setEnquiries: React.Dispatch<React.SetStateAction<Enquiry[]>> }> = ({ enquiries, setEnquiries }) => {
    const [viewingEnquiry, setViewingEnquiry] = useState<Enquiry | null>(null);

    const handleDelete = async (id: string) => {
        if (window.confirm('Are you sure you want to delete this enquiry?')) {
            await api.admin.deleteEnquiry(id);
            setEnquiries(currentEnquiries => currentEnquiries.filter(e => e.id !== id));
        }
    };

    return (
        <div className="animate-in fade-in duration-500 max-w-full">
            <div className="flex justify-between items-center mb-10">
                <div>
                    <h1 className="text-3xl font-black uppercase tracking-widest bg-gradient-to-r from-primary to-emerald-400 bg-clip-text text-transparent drop-shadow-sm">Customer Messages</h1>
                    <p className="text-gray-500 font-medium text-sm">Customer incoming enquries and outreach tracking.</p>
                </div>
            </div>


            {/* Desktop Table View */}
            <div className="hidden md:block mt-8">
                <Card className="overflow-hidden">
                    <div className="overflow-x-auto">
                        <table className="w-full text-sm">
                            <thead className="bg-gray-50/50">
                                <tr >
                                    <th className="px-6 py-3 text-left text-xs font-semibold text-text-muted uppercase tracking-wider">From</th>
                                    <th className="px-6 py-3 text-left text-xs font-semibold text-text-muted uppercase tracking-wider">Message</th>
                                    <th className="px-6 py-3 text-left text-xs font-semibold text-text-muted uppercase tracking-wider">Status</th>
                                    <th className="px-6 py-3 text-right text-xs font-semibold text-text-muted uppercase tracking-wider">Actions</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-gray-50">
                                {enquiries.map(enquiry => (
                                    <tr key={enquiry.id} className="hover:bg-gray-50/30 transition-colors group">
                                        <td className="px-8 py-5 whitespace-nowrap">
                                            <div className="flex items-center gap-4">
                                                <div className="w-12 h-12 rounded-2xl bg-primary/5 flex items-center justify-center text-primary font-black text-base italic border border-primary/10">
                                                    {enquiry.name.charAt(0).toUpperCase()}
                                                </div>
                                                <div>
                                                    <div className="text-base font-black text-text-body italic tracking-tight">{enquiry.name}</div>
                                                    <div className="text-[10px] text-gray-400 font-bold">{enquiry.email}</div>
                                                </div>
                                            </div>
                                        </td>
                                        <td className="px-8 py-5 max-w-sm">
                                            <p className="text-gray-500 text-xs font-medium truncate italic leading-relaxed">"{enquiry.message}"</p>
                                        </td>
                                        <td className="px-8 py-5 whitespace-nowrap">
                                            <span className={`px-3 py-1 text-[9px] font-black rounded-lg border-2 uppercase tracking-widest ${enquiry.status === 'New' ? 'border-primary/20 bg-primary/10 text-primary' :
                                                enquiry.status === 'Read' ? 'border-gray-100 bg-gray-50 text-gray-400' : 'border-emerald-100 bg-emerald-50 text-emerald-600'
                                                }`}>{enquiry.status}</span>
                                        </td>
                                        <td className="px-6 py-4 whitespace-nowrap text-right font-medium">
                                            <div className="flex justify-end gap-1">
                                                <button onClick={() => setViewingEnquiry(enquiry)} className="p-2 text-primary hover:bg-primary/5 rounded-lg transition-all" title="View Payload"><EyeIcon className="w-5 h-5" /></button>
                                                <button onClick={() => handleDelete(enquiry.id)} className="p-2 text-error hover:bg-red-50 rounded-lg transition-all" title="Delete Message"><TrashIcon className="w-5 h-5" /></button>
                                            </div>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                </Card>
            </div>

            {/* Mobile Cards */}
            <div className="lg:hidden grid grid-cols-1 md:grid-cols-2 gap-4">
                {enquiries.map(enquiry => (
                    <Card key={enquiry.id} className="p-6 border-none shadow-lg rounded-[28px] group hover:shadow-2xl transition-all duration-500 bg-white" onClick={() => setViewingEnquiry(enquiry)}>
                        <div className="flex justify-between items-start mb-6">
                            <div className="flex items-center gap-4">
                                <div className="w-12 h-12 rounded-2xl bg-primary shadow-lg shadow-primary/20 flex items-center justify-center text-white font-black text-lg italic">
                                    {enquiry.name.charAt(0).toUpperCase()}
                                </div>
                                <div>
                                    <h4 className="text-lg font-black text-text-body italic tracking-tight leading-none mb-1">{enquiry.name}</h4>
                                    <p className="text-[10px] text-gray-400 font-bold truncate max-w-[140px]">{enquiry.email}</p>
                                </div>
                            </div>
                            <span className={`text-[9px] font-black px-2.5 py-1 rounded-lg border-2 uppercase tracking-widest ${enquiry.status === 'New' ? 'border-primary/20 bg-primary/10 text-primary' : 'border-gray-100 bg-gray-50 text-gray-400'}`}>{enquiry.status}</span>
                        </div>
                        <div className="bg-gray-50 p-4 rounded-2xl mb-6 border border-gray-100/50">
                            <p className="text-xs text-gray-500 line-clamp-3 italic leading-relaxed">"{enquiry.message}"</p>
                        </div>
                        <div className="flex gap-3">
                            <button className="flex-1 bg-primary text-white text-[10px] font-black uppercase tracking-[0.2em] py-4 rounded-xl shadow-lg shadow-primary/10 active:scale-95 transition-all">Interrogate</button>
                            <button onClick={(e) => { e.stopPropagation(); handleDelete(enquiry.id); }} className="p-4 bg-red-50 text-error rounded-xl hover:bg-red-100 transition-colors"><TrashIcon className="w-5 h-5" /></button>
                        </div>
                    </Card>
                ))}
            </div>

            {viewingEnquiry && (
                <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-[100] flex items-center justify-center p-4">
                    <Card className="w-full max-w-lg shadow-2xl rounded-[32px] overflow-hidden border-none animate-in zoom-in-95 duration-300">
                        <div className="p-8 border-b border-gray-50 flex justify-between items-center bg-white">
                            <div>
                                <h2 className="text-2xl font-black text-text-body tracking-tight uppercase italic leading-none">Transmission Intel</h2>
                                <p className="text-[10px] font-black text-gray-400 uppercase tracking-[0.2em] mt-2">Source Origin: {viewingEnquiry.name}</p>
                            </div>
                            <button onClick={() => setViewingEnquiry(null)} className="p-2 hover:bg-gray-100 rounded-full transition-colors"><XIcon className="w-6 h-6 text-gray-400" /></button>
                        </div>
                        <div className="p-6 sm:p-8 space-y-6 bg-white overflow-x-hidden">
                            <div className="grid grid-cols-2 gap-4">
                                <div className="bg-gray-50 p-5 rounded-2xl border border-gray-100">
                                    <span className="text-[9px] font-black text-gray-400 uppercase tracking-widest block mb-1">Electronic Mail</span>
                                    <span className="text-sm font-bold text-text-body break-all">{viewingEnquiry.email}</span>
                                </div>
                                <div className="bg-gray-50 p-5 rounded-2xl border border-gray-100">
                                    <span className="text-[9px] font-black text-gray-400 uppercase tracking-widest block mb-1">Secure Comms Alias</span>
                                    <span className="text-sm font-bold text-text-body">{viewingEnquiry.phone}</span>
                                </div>
                            </div>
                            <div>
                                <span className="text-[10px] font-black text-primary uppercase tracking-widest block mb-3 ml-1">Encrypted Payload</span>
                                <div className="bg-gray-50 p-8 rounded-[28px] border-2 border-dashed border-gray-200">
                                    <p className="text-sm text-gray-600 italic leading-relaxed whitespace-pre-wrap font-medium">"{viewingEnquiry.message}"</p>
                                </div>
                            </div>
                        </div>
                        <div className="p-6 bg-gray-50 flex justify-end">
                            <button onClick={() => setViewingEnquiry(null)} className="bg-primary text-white font-bold py-4 px-12 rounded-xl text-[10px] uppercase tracking-[0.2em] shadow-xl shadow-primary/20 transition-all active:scale-95">Declassify</button>
                        </div>
                    </Card>
                </div>
            )}
        </div>
    );
};

const ReviewManagementPanel: React.FC<{ reviews: Review[]; setReviews: React.Dispatch<React.SetStateAction<Review[]>> }> = ({ reviews, setReviews }) => {

    const handleStatusChange = async (id: string, status: Review['status']) => {
        await api.admin.updateReview(id, { status });
        setReviews(prev => prev.map(r => r.id === id ? { ...r, status } : r));
    };

    const handleDelete = async (id: string) => {
        if (window.confirm('Are you sure you want to permanently delete this review?')) {
            await api.admin.deleteReview(id);
            setReviews(currentReviews => currentReviews.filter(r => r.id !== id));
        }
    };

    const handleBlockUser = (userId?: string) => {
        if (!userId) {
            alert('Cannot block user: No User ID associated.');
            return;
        }
        if (window.confirm(`Are you sure you want to block this user (ID: ${userId})? This will delete all their reviews.`)) {
            // In a real app, you'd add the user ID to a blocklist.
            // Here, we'll just remove all their reviews for simulation.
            setReviews(currentReviews => currentReviews.filter(r => r.userId !== userId));
            alert(`User ${userId} blocked and their reviews have been removed.`);
        }
    };

    const getStatusColor = (status: Review['status']) => {
        switch (status) {
            case 'Approved': return 'bg-green-100 text-green-800';
            case 'Rejected': return 'bg-red-100 text-red-800';
            case 'Pending':
            default: return 'bg-yellow-100 text-yellow-800';
        }
    };

    return (
        <div>
            <h1 className="text-3xl font-black uppercase tracking-widest bg-gradient-to-r from-primary to-emerald-400 bg-clip-text text-transparent drop-shadow-sm">Customer Reviews</h1>
            <p className="text-gray-600 mt-1">Approve, reject, or delete customer feedback.</p>

            {/* Mobile Card View */}
            <div className="md:hidden space-y-4 mt-8">
                {reviews.map(review => (
                    <Card key={review.id} className="p-4 space-y-3">
                        <div className="flex justify-between items-start">
                            <div>
                                <div className="font-medium text-text-body">{review.name}</div>
                                <div className="flex items-center text-sm">
                                    {review.rating} <StarIcon className="w-4 h-4 text-yellow-400 ml-1" />
                                </div>
                            </div>
                            <span className={`px-2 inline-flex text-xs leading-5 font-semibold rounded-full ${getStatusColor(review.status)}`}>
                                {review.status}
                            </span>
                        </div>
                        <p className="text-sm text-text-muted pt-2 border-t border-card">{review.text}</p>
                        <div className="pt-2 border-t border-card flex flex-wrap justify-end gap-x-4 gap-y-2">
                            {review.status !== 'Approved' && <button onClick={() => handleStatusChange(review.id, 'Approved')} className="text-green-600 hover:underline font-medium text-sm">Approve</button>}
                            {review.status !== 'Rejected' && <button onClick={() => handleStatusChange(review.id, 'Rejected')} className="text-yellow-600 hover:underline font-medium text-sm">Reject</button>}
                            <button onClick={() => handleDelete(review.id)} className="text-error hover:underline font-medium text-sm">Delete</button>
                            <button onClick={() => handleBlockUser(review.userId)} className="text-error hover:underline font-medium text-sm">Block User</button>
                        </div>
                    </Card>
                ))}
            </div>

            {/* Desktop Table View */}
            <div className="hidden md:block mt-8">
                <Card className="overflow-hidden">
                    <div className="overflow-x-auto">
                        <table className="w-full text-sm">
                            <thead className="bg-gray-50/50">
                                <tr >
                                    <th className="px-6 py-3 text-left text-xs font-semibold text-text-muted uppercase tracking-wider">Reviewer</th>
                                    <th className="px-6 py-3 text-left text-xs font-semibold text-text-muted uppercase tracking-wider">Review</th>
                                    <th className="px-6 py-3 text-left text-xs font-semibold text-text-muted uppercase tracking-wider">Rating</th>
                                    <th className="px-6 py-3 text-left text-xs font-semibold text-text-muted uppercase tracking-wider">Status</th>
                                    <th className="px-6 py-3 text-center text-xs font-semibold text-text-muted uppercase tracking-wider min-w-[200px]">Actions</th>
                                </tr>
                            </thead>
                            <tbody className="bg-white divide-y divide-card">
                                {reviews.map(review => (
                                    <tr key={review.id}>
                                        <td className="px-6 py-4 whitespace-nowrap font-medium text-text-body">{review.name}</td>
                                        <td className="px-6 py-4 max-w-sm text-text-muted truncate">
                                            {review.text}
                                        </td>
                                        <td className="px-6 py-4 whitespace-nowrap">
                                            <div className="flex items-center">
                                                {review.rating} <StarIcon className="w-4 h-4 text-yellow-400 ml-1" />
                                            </div>
                                        </td>
                                        <td className="px-6 py-4 whitespace-nowrap">
                                            <span className={`px-2 inline-flex text-xs leading-5 font-semibold rounded-full ${getStatusColor(review.status)}`}>
                                                {review.status}
                                            </span>
                                        </td>
                                        <td className="px-6 py-4 whitespace-nowrap text-center font-medium">
                                            <div className="flex justify-center items-center gap-1">
                                                {review.status !== 'Approved' && (
                                                    <button onClick={() => handleStatusChange(review.id, 'Approved')} className="p-1.5 text-emerald-600 hover:bg-emerald-50 rounded-lg transition-all" title="Approve Review"><CheckCircleIcon className="w-5 h-5" /></button>
                                                )}
                                                {review.status !== 'Rejected' && (
                                                    <button onClick={() => handleStatusChange(review.id, 'Rejected')} className="p-1.5 text-amber-600 hover:bg-amber-50 rounded-lg transition-all" title="Reject Review"><BanIcon className="w-5 h-5" /></button>
                                                )}
                                                <button onClick={() => handleDelete(review.id)} className="p-1.5 text-error hover:bg-red-50 rounded-lg transition-all" title="Delete Review"><TrashIcon className="w-5 h-5" /></button>
                                                <button onClick={() => handleBlockUser(review.userId)} className="p-1.5 text-red-800 hover:bg-red-100 rounded-lg transition-all" title="Block User"><XIcon className="w-5 h-5" /></button>
                                            </div>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                </Card>
            </div>
        </div>
    );
};


const ContentManagementPanel: React.FC<{ siteContent: SiteContent, setSiteContent: React.Dispatch<React.SetStateAction<SiteContent>> }> = ({ siteContent, setSiteContent }) => {
    const [content, setContent] = useState(siteContent);
    const [isSaving, setIsSaving] = useState(false);
    const [saveStatus, setSaveStatus] = useState<'idle' | 'success' | 'error'>('idle');

    useEffect(() => {
        setContent(siteContent);
    }, [siteContent]);

    const handleSave = async () => {
        setIsSaving(true);
        setSaveStatus('idle');
        try {
            await api.admin.updateSiteContent(content);
            setSiteContent(content);
            setSaveStatus('success');
            setTimeout(() => setSaveStatus('idle'), 3000); // Clear success message after 3s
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

    return (
        <div className="animate-fade-in max-w-4xl">
            <div className="mb-8">
                <h1 className="text-3xl font-black uppercase tracking-widest bg-gradient-to-r from-primary to-emerald-400 bg-clip-text text-transparent drop-shadow-sm">Website Content</h1>
                <p className="text-gray-500 mt-2 text-sm leading-relaxed max-w-2xl">
                    Manage the text content displayed across your website. Changes made here will be reflected instantly on the public-facing pages.
                </p>
            </div>

            <div className="space-y-6">
                {/* Home Page Section */}
                <Card className="overflow-hidden border border-gray-100 shadow-sm hover:shadow-md transition-shadow duration-300">
                    <div className="bg-gray-50/50 border-b border-gray-100 px-6 py-4">
                        <h2 className="text-lg font-bold text-gray-800 flex items-center gap-2">
                            <DocumentCheckIcon className="w-5 h-5 text-primary" />
                            Home Page Content
                        </h2>
                        <p className="text-xs text-gray-500 mt-1">Configure the main headlines and introductory text.</p>
                    </div>

                    <div className="p-6 space-y-6">
                        {/* Hero Title */}
                        <div className="group">
                            <label htmlFor="content-title" className="block text-xs font-black uppercase tracking-widest text-gray-700 mb-2 transition-colors group-focus-within:text-primary">
                                Hero Title Template
                            </label>
                            <div className="relative">
                                <input
                                    type="text"
                                    id="content-title"
                                    name="heroTitleTemplate"
                                    value={content.home.heroTitleTemplate}
                                    onChange={handleHomeChange}
                                    className="w-full px-4 py-3 bg-white border border-gray-200 rounded-xl text-gray-800 text-sm font-medium focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all pr-12"
                                    placeholder="Enter hero title..."
                                />
                                <div className="absolute right-3 top-1/2 -translate-y-1/2 opacity-0 group-focus-within:opacity-100 transition-opacity">
                                    <PencilAltIcon className="w-4 h-4 text-primary" />
                                </div>
                            </div>
                            <p className="text-[11px] text-gray-400 mt-2 font-medium">Tip: Use <code className="bg-gray-100 text-primary px-1.5 py-0.5 rounded text-[10px] mx-1">[city]</code> as a dynamic placeholder for the user's location.</p>
                        </div>

                        {/* Hero Subtitle */}
                        <div className="group">
                            <label htmlFor="content-subtitle" className="block text-xs font-black uppercase tracking-widest text-gray-700 mb-2 transition-colors group-focus-within:text-primary">
                                Hero Subtitle Description
                            </label>
                            <textarea
                                id="content-subtitle"
                                name="heroSubtitle"
                                rows={4}
                                value={content.home.heroSubtitle}
                                onChange={handleHomeChange}
                                className="w-full px-4 py-3 bg-white border border-gray-200 rounded-xl text-gray-800 text-sm leading-relaxed focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all resize-none"
                                placeholder="Write a compelling subtitle that describes your service..."
                            />
                            <div className="flex justify-between items-center mt-2">
                                <p className="text-[11px] text-gray-400 font-medium">Keep it concise and engaging. Supported on all devices.</p>
                                <span className={`text-[10px] font-bold ${content.home.heroSubtitle.length > 150 ? 'text-amber-500' : 'text-gray-400'}`}>
                                    {content.home.heroSubtitle.length} chars
                                </span>
                            </div>
                        </div>
                    </div>
                </Card>

                {/* Save Bar */}
                <div className="sticky bottom-4 z-10 flex items-center justify-between p-4 bg-white/90 backdrop-blur-xl border border-gray-200 rounded-2xl shadow-premium animate-in slide-in-from-bottom-4">
                    <div className="flex items-center gap-3">
                        {saveStatus === 'success' && (
                            <div className="flex items-center gap-2 text-emerald-600 bg-emerald-50 px-3 py-1.5 rounded-lg text-sm font-bold animate-in fade-in zoom-in duration-300">
                                <DocumentCheckIcon className="w-4 h-4" />
                                Content successfully published
                            </div>
                        )}
                        {saveStatus === 'error' && (
                            <div className="flex items-center gap-2 text-red-600 bg-red-50 px-3 py-1.5 rounded-lg text-sm font-bold animate-in fade-in zoom-in duration-300">
                                <XIcon className="w-4 h-4" />
                                Save failed. Check permissions (RLS).
                            </div>
                        )}
                        {saveStatus === 'idle' && !isSaving && (
                            <span className="text-gray-400 text-xs font-medium pl-2 hidden sm:block">All changes are drafted locally until saved.</span>
                        )}
                    </div>

                    <button
                        onClick={handleSave}
                        disabled={isSaving}
                        className={`
                            flex items-center gap-2 py-2.5 px-6 rounded-xl font-bold text-sm tracking-wide transition-all active:scale-95
                            ${isSaving ? 'bg-primary/70 cursor-wait text-white select-none' : 'bg-primary text-white hover:shadow-lg hover:shadow-primary/30'}
                        `}
                    >
                        {isSaving ? (
                            <>
                                <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                                Saving...
                            </>
                        ) : (
                            <>
                                <DocumentCheckIcon className="w-4 h-4" />
                                Publish Changes
                            </>
                        )}
                    </button>
                </div>
            </div>
        </div>
    );
};

const UserFormModal: React.FC<{ user: Partial<AdminUser> | null; onSave: (userData: AdminUser) => void; onClose: () => void }> = ({ user, onSave, onClose }) => {
    const [formData, setFormData] = useState<Partial<AdminUser>>(user || { name: '', email: '', role: adminRoles.supportStaff });
    const inputClass = "w-full p-2 bg-white border border-input rounded-lg mt-1 focus:outline-none focus:ring-2 focus:ring-secondary/50 focus:border-input-focus";

    const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
        const { name, value } = e.target;
        if (name === "role") {
            const roleKey = Object.keys(adminRoles).find(key => adminRoles[key].name === value) || 'supportStaff';
            setFormData(prev => ({ ...prev, role: adminRoles[roleKey] }));
        } else {
            setFormData(prev => ({ ...prev, [name]: value }));
        }
    };

    const handleSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        onSave(formData as AdminUser);
    };

    return (
        <div className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center p-4">
            <Card className="w-full max-w-lg">
                <form onSubmit={handleSubmit}>
                    <div className="p-6 border-b flex justify-between items-center"><h2 className="text-xl font-bold">{user?.id ? 'Edit' : 'Add'} User</h2><button type="button" onClick={onClose}><XIcon className="w-6 h-6" /></button></div>
                    <div className="p-6 space-y-4">
                        <div><label>Full Name</label><input type="text" name="name" value={formData.name} onChange={handleChange} className={inputClass} /></div>
                        <div><label>Email</label><input type="email" name="email" value={formData.email} onChange={handleChange} className={inputClass} /></div>
                        <div><label>Password</label><input type="password" name="passwordHash" placeholder={user?.id ? "Enter new password to change" : "Enter password"} onChange={handleChange} className={inputClass} /></div>
                        <div><label>Role</label><select name="role" value={formData.role?.name} onChange={handleChange} className={`${inputClass} bg-white`}>{Object.values(adminRoles).map(r => <option key={r.id}>{r.name}</option>)}</select></div>
                    </div>
                    <div className="p-4 bg-gray-50 flex justify-end gap-4"><button type="button" onClick={onClose} className="border border-gray-300 font-semibold py-2 px-4 rounded-lg">Cancel</button><button type="submit" className="bg-secondary text-white font-semibold py-2 px-4 rounded-lg">Save User</button></div>
                </form>
            </Card>
        </div>
    );
};


const UserManagementPanel: React.FC<{ adminUsers: AdminUser[]; setAdminUsers: React.Dispatch<React.SetStateAction<AdminUser[]>> }> = ({ adminUsers, setAdminUsers }) => {
    const [isModalOpen, setIsModalOpen] = useState(false);
    const [editingUser, setEditingUser] = useState<AdminUser | null>(null);

    const handleAdd = () => { setEditingUser(null); setIsModalOpen(true); };
    const handleEdit = (user: AdminUser) => { setEditingUser(user); setIsModalOpen(true); };
    const handleDelete = (id: string) => {
        if (window.confirm('Are you sure you want to delete this user?')) {
            setAdminUsers(currentUsers => currentUsers.filter(u => u.id !== id));
        }
    };
    const handleSave = async (user: AdminUser) => {
        try {
            if (user.id) {
                // Update role? We don't have update user endpoint yet fully fleshed out for name/email change in auth
                // But we can update role?
                // For now, let's just handle password reset if provided
                if (user.passwordHash) {
                    await api.admin.resetUserPassword(user.user_id || user.id, user.passwordHash); // passwordHash field here holds plain text new password
                    alert('Password updated successfully');
                }

                // Refresh list
                const users = await api.admin.getAdminUsers();
                setAdminUsers(users);
            } else {
                // Create New
                const res = await api.admin.createAdminUser({
                    email: user.email,
                    password: user.passwordHash, // temporary holding plain password
                    name: user.name,
                    role: user.role.id
                });

                // Refresh list
                const users = await api.admin.getAdminUsers();
                setAdminUsers(users);
            }
            setIsModalOpen(false);
        } catch (err: any) {
            alert('Operation failed: ' + (err.message || 'Unknown error'));
        }
    };

    return (
        <div>
            <div className="flex justify-between items-center mb-6">
                <div>
                    <h1 className="text-3xl font-black uppercase tracking-widest bg-gradient-to-r from-primary to-emerald-400 bg-clip-text text-transparent drop-shadow-sm">Staff Access</h1>
                    <p className="text-gray-600 mt-1">Manage administrators and their permissions.</p>
                </div>
                <button onClick={handleAdd} className="bg-secondary text-white font-semibold py-2 px-4 rounded-lg flex items-center gap-2"><PlusIcon className="w-5 h-5" /> Add New User</button>
            </div>

            {/* Mobile Card View */}
            <div className="md:hidden space-y-4 mt-8">
                {adminUsers.map(u => (
                    <Card key={u.id} className="p-4 space-y-3">
                        <div className="flex justify-between items-start">
                            <div>
                                <div className="text-text-body font-medium">{u.name}</div>
                                <div className="text-text-muted text-sm">{u.email}</div>
                            </div>
                            <span className="bg-primary/10 text-primary px-2 py-1 rounded-full text-xs font-medium">{u.role.name}</span>
                        </div>
                        <div className="pt-2 border-t border-card flex justify-end gap-4">
                            <button onClick={() => handleEdit(u)} className="text-primary hover:underline font-medium text-sm">Edit</button>
                            <button onClick={() => handleDelete(u.id)} className="text-error hover:underline font-medium text-sm">Delete</button>
                        </div>
                    </Card>
                ))}
            </div>

            {/* Desktop Table View */}
            <div className="hidden md:block mt-8">
                <Card className="overflow-hidden">
                    <div className="overflow-x-auto">
                        <table className="w-full text-sm">
                            <thead className="bg-gray-50/50">
                                <tr >
                                    <th scope="col" className="px-6 py-3 text-left text-xs font-semibold text-text-muted uppercase tracking-wider">Name</th>
                                    <th scope="col" className="px-6 py-3 text-left text-xs font-semibold text-text-muted uppercase tracking-wider">Email</th>
                                    <th scope="col" className="px-6 py-3 text-left text-xs font-semibold text-text-muted uppercase tracking-wider">Role</th>
                                    <th scope="col" className="px-6 py-3 text-center text-xs font-semibold text-text-muted uppercase tracking-wider min-w-[150px]">Actions</th>
                                </tr>
                            </thead>
                            <tbody className="bg-white divide-y divide-card">
                                {adminUsers.map(u => (
                                    <tr key={u.id}>
                                        <td className="px-6 py-4 whitespace-nowrap text-text-body font-medium">{u.name}</td>
                                        <td className="px-6 py-4 whitespace-nowrap text-text-muted">{u.email}</td>
                                        <td className="px-6 py-4 whitespace-nowrap">
                                            <span className="bg-primary/10 text-primary px-2 py-1 rounded-full text-xs font-medium">{u.role.name}</span>
                                        </td>
                                        <td className="px-6 py-4 whitespace-nowrap text-center font-medium">
                                            <div className="flex justify-center items-center gap-2">
                                                <button onClick={() => handleEdit(u)} className="p-2 text-primary hover:bg-primary/5 rounded-lg transition-all" title="Edit User"><PencilAltIcon className="w-5 h-5" /></button>
                                                <button onClick={() => handleDelete(u.id)} className="p-2 text-error hover:bg-red-50 rounded-lg transition-all" title="Delete User"><TrashIcon className="w-5 h-5" /></button>
                                            </div>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                </Card>
            </div>
            {isModalOpen && <UserFormModal user={editingUser} onSave={handleSave} onClose={() => setIsModalOpen(false)} />}
        </div>
    )
};


const SiteSettingsPanel: React.FC<{ siteContent: SiteContent, setSiteContent: React.Dispatch<React.SetStateAction<SiteContent>> }> = ({ siteContent, setSiteContent }) => {
    const [settings, setSettings] = useState(siteContent.contact);

    useEffect(() => {
        setSettings(siteContent.contact);
    }, [siteContent]);

    const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        setSettings(prev => ({ ...prev, [e.target.name]: e.target.value }));
    }

    const handleSave = () => {
        setSiteContent(prev => ({ ...prev, contact: settings }));
        alert('Settings Saved!');
    }

    return (
        <div>
            <h1 className="text-3xl font-black uppercase tracking-widest bg-gradient-to-r from-primary to-emerald-400 bg-clip-text text-transparent drop-shadow-sm">Site Settings</h1>
            <p className="text-gray-600 mt-1">Update global site information.</p>
            <Card className="mt-8 p-6 space-y-6">
                <div>
                    <h3 className="text-lg font-semibold mb-2">Contact Information</h3>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div>
                            <label htmlFor="contact-email" className="block text-sm font-medium mb-1">Support Email</label>
                            <input type="email" id="contact-email" name="email" value={settings.email} onChange={handleChange} className="w-full p-3 bg-white border border-input rounded-lg focus:outline-none focus:ring-2 focus:ring-secondary/50 focus:border-input-focus" />
                        </div>
                        <div>
                            <label htmlFor="contact-phone" className="block text-sm font-medium mb-1">Support Phone</label>
                            <input type="tel" id="contact-phone" name="phone" value={settings.phone} onChange={handleChange} className="w-full p-3 bg-white border border-input rounded-lg focus:outline-none focus:ring-2 focus:ring-secondary/50 focus:border-input-focus" />
                        </div>
                    </div>
                </div>
                <div>
                    <h3 className="text-lg font-semibold mb-2">Branding</h3>
                    <div>
                        <label htmlFor="logo-upload" className="block text-sm font-medium mb-1">Upload New Logo</label>
                        <input type="file" id="logo-upload" className="block w-full text-sm text-gray-500 file:mr-4 file:py-2 file:px-4 file:rounded-lg file:border-0 file:text-sm file:font-semibold file:bg-primary/10 file:text-primary hover:file:bg-primary/20" />
                        <p className="text-xs text-gray-500 mt-1">Recommended format: SVG or PNG. Max size: 1MB.</p>
                    </div>
                </div>
                <div className="mt-6 text-right border-t pt-6">
                    <button onClick={handleSave} className="bg-secondary text-white font-bold py-2 px-6 rounded-lg">Save Settings</button>
                </div>
            </Card>
        </div>
    );
};

const EmployeeFormModal: React.FC<{ employee: Employee | null; onSave: (employeeData: Employee) => void; onClose: () => void }> = ({ employee, onSave, onClose }) => {
    const [formData, setFormData] = useState<Partial<Employee>>(employee || { name: '', email: '', role: 'Support', status: 'Active' });
    const inputClass = "w-full p-2 bg-white border border-input rounded-lg mt-1 focus:outline-none focus:ring-2 focus:ring-secondary/50 focus:border-input-focus";

    const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
        setFormData(prev => ({ ...prev, [e.target.name]: e.target.value }));
    };

    const handleSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        onSave(formData as Employee);
    };

    return (
        <div className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center p-4">
            <Card className="w-full max-w-lg">
                <form onSubmit={handleSubmit}>
                    <div className="p-6 border-b flex justify-between items-center"><h2 className="text-xl font-bold">{employee ? 'Edit' : 'Add'} Employee</h2><button type="button" onClick={onClose}><XIcon className="w-6 h-6" /></button></div>
                    <div className="p-6 space-y-4">
                        <div><label>Full Name</label><input type="text" name="name" value={formData.name} onChange={handleChange} className={inputClass} /></div>
                        <div><label>Email</label><input type="email" name="email" value={formData.email} onChange={handleChange} className={inputClass} /></div>
                        <div className="grid grid-cols-2 gap-4">
                            <div><label>Role</label><select name="role" value={formData.role} onChange={handleChange} className={`${inputClass} bg-white`}><option>Operations</option><option>Support</option><option>Marketing</option><option>Tech</option></select></div>
                            <div><label>Status</label><select name="status" value={formData.status} onChange={handleChange} className={`${inputClass} bg-white`}><option>Active</option><option>Inactive</option></select></div>
                        </div>
                    </div>
                    <div className="p-4 bg-gray-50 flex justify-end gap-4"><button type="button" onClick={onClose} className="border border-gray-300 font-semibold py-2 px-4 rounded-lg">Cancel</button><button type="submit" className="bg-secondary text-white font-semibold py-2 px-4 rounded-lg">Save</button></div>
                </form>
            </Card>
        </div>
    );
};

const EmployeesPanel: React.FC<{ employees: Employee[]; setEmployees: React.Dispatch<React.SetStateAction<Employee[]>> }> = ({ employees, setEmployees }) => {
    const [isModalOpen, setIsModalOpen] = useState(false);
    const [editingEmployee, setEditingEmployee] = useState<Employee | null>(null);

    const handleAdd = () => { setEditingEmployee(null); setIsModalOpen(true); };
    const handleEdit = (emp: Employee) => { setEditingEmployee(emp); setIsModalOpen(true); };
    const handleDelete = async (id: string) => {
        if (window.confirm('Are you sure you want to delete this employee?')) {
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

    return (
        <div>
            <div className="flex justify-between items-center mb-6">
                <div>
                    <h1 className="text-3xl font-black uppercase tracking-widest bg-gradient-to-r from-primary to-emerald-400 bg-clip-text text-transparent drop-shadow-sm">Team Directory</h1>
                    <p className="text-gray-600 mt-1">Add, edit, and manage employee profiles and access levels.</p>
                </div>
                <button onClick={handleAdd} className="bg-secondary text-white font-semibold py-2 px-4 rounded-lg flex items-center gap-2"><PlusIcon className="w-5 h-5" /> Add Employee</button>
            </div>

            {/* Mobile Card View */}
            <div className="md:hidden space-y-4 mt-8">
                {employees.map(employee => (
                    <Card key={employee.id} className="p-4 space-y-3">
                        <div className="flex justify-between items-start">
                            <div>
                                <div className="text-text-body font-medium">{employee.name}</div>
                                <div className="text-text-muted text-sm">{employee.email}</div>
                            </div>
                            <span className={`px-2 inline-flex text-xs leading-5 font-semibold rounded-full ${employee.status === 'Active' ? 'bg-green-100 text-green-800' : 'bg-red-100 text-red-800'}`}>
                                {employee.status}
                            </span>
                        </div>
                        <div className="text-sm pt-2 border-t border-card">
                            <span className="text-text-muted">Role: </span>
                            <span className="font-medium text-text-body">{employee.role}</span>
                        </div>
                        <div className="pt-2 border-t border-card flex justify-end gap-4">
                            <button onClick={() => handleEdit(employee)} className="text-primary hover:underline font-medium text-sm">Edit</button>
                            <button onClick={() => handleDelete(employee.id)} className="text-error hover:underline font-medium text-sm">Delete</button>
                        </div>
                    </Card>
                ))}
            </div>

            {/* Desktop Table View */}
            <div className="hidden md:block mt-8">
                <Card className="overflow-hidden">
                    <div className="overflow-x-auto">
                        <table className="w-full text-sm">
                            <thead className="bg-gray-50/50">
                                <tr >
                                    <th scope="col" className="px-6 py-3 text-left text-xs font-semibold text-text-muted uppercase tracking-wider">Name</th>
                                    <th scope="col" className="px-6 py-3 text-left text-xs font-semibold text-text-muted uppercase tracking-wider">Email</th>
                                    <th scope="col" className="px-6 py-3 text-left text-xs font-semibold text-text-muted uppercase tracking-wider">Role</th>
                                    <th scope="col" className="px-6 py-3 text-left text-xs font-semibold text-text-muted uppercase tracking-wider">Status</th>
                                    <th scope="col" className="px-6 py-3 text-center text-xs font-semibold text-text-muted uppercase tracking-wider min-w-[150px]">Actions</th>
                                </tr>
                            </thead>
                            <tbody className="bg-white divide-y divide-card">
                                {employees.map(employee => (
                                    <tr key={employee.id}>
                                        <td className="px-6 py-4 whitespace-nowrap text-text-body font-medium">{employee.name}</td>
                                        <td className="px-6 py-4 whitespace-nowrap text-text-muted">{employee.email}</td>
                                        <td className="px-6 py-4 whitespace-nowrap text-text-muted">{employee.role}</td>
                                        <td className="px-6 py-4 whitespace-nowrap">
                                            <span className={`px-2 inline-flex text-xs leading-5 font-semibold rounded-full ${employee.status === 'Active' ? 'bg-green-100 text-green-800' : 'bg-red-100 text-red-800'
                                                }`}>
                                                {employee.status}
                                            </span>
                                        </td>
                                        <td className="px-6 py-4 whitespace-nowrap text-center font-medium">
                                            <div className="flex justify-center items-center gap-2">
                                                <button onClick={() => handleEdit(employee)} className="p-2 text-primary hover:bg-primary/5 rounded-lg transition-all" title="Edit Employee"><PencilAltIcon className="w-5 h-5" /></button>
                                                <button onClick={() => handleDelete(employee.id)} className="p-2 text-error hover:bg-red-50 rounded-lg transition-all" title="Delete Employee"><TrashIcon className="w-5 h-5" /></button>
                                            </div>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                </Card>
            </div>
            {isModalOpen && <EmployeeFormModal employee={editingEmployee} onSave={handleSave} onClose={() => setIsModalOpen(false)} />}
        </div>
    );
};

const ApplicationsPanel: React.FC<{ applications: Application[], setApplications: React.Dispatch<React.SetStateAction<Application[]>> }> = ({ applications, setApplications }) => {

    const handleStatusChange = async (id: string, newStatus: Application['status']) => {
        await api.admin.updateApplication(id, newStatus);
        setApplications(prev => prev.map(app => app.id === id ? { ...app, status: newStatus } : app));
    };

    const handleDelete = async (id: string) => {
        if (window.confirm('Are you sure you want to delete this application? This action cannot be undone.')) {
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
        link.href = app.resumeFileContent; // Assumes base64 data URL
        link.download = app.resumeFileName;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
    };

    const getStatusColor = (status: Application['status']) => {
        switch (status) {
            case 'Hired': return 'bg-green-100 text-green-800';
            case 'Interviewing': return 'bg-blue-100 text-blue-800';
            case 'Under Review': return 'bg-purple-100 text-purple-800';
            case 'Rejected': return 'bg-red-100 text-red-800';
            case 'New': default: return 'bg-yellow-100 text-yellow-800';
        }
    };

    return (
        <div>
            <h1 className="text-3xl font-black uppercase tracking-widest bg-gradient-to-r from-primary to-emerald-400 bg-clip-text text-transparent drop-shadow-sm">Job Applications</h1>
            <p className="text-gray-600 mt-1">Review and manage candidate applications.</p>

            <div className="mt-8">
                <Card className="overflow-hidden">
                    <div className="overflow-x-auto">
                        <table className="w-full text-sm">
                            <thead className="bg-gray-50/50">
                                <tr>
                                    <th className="px-6 py-3 text-left text-xs font-semibold text-text-muted uppercase tracking-wider">Applicant</th>
                                    <th className="px-6 py-3 text-left text-xs font-semibold text-text-muted uppercase tracking-wider">Position</th>
                                    <th className="px-6 py-3 text-left text-xs font-semibold text-text-muted uppercase tracking-wider">Submitted</th>
                                    <th className="px-6 py-3 text-left text-xs font-semibold text-text-muted uppercase tracking-wider">Status</th>
                                    <th className="px-6 py-3 text-center text-xs font-semibold text-text-muted uppercase tracking-wider min-w-[180px]">Actions</th>
                                </tr>
                            </thead>
                            <tbody className="bg-white divide-y divide-card">
                                {applications.map(app => (
                                    <tr key={app.id}>
                                        <td className="px-6 py-4 whitespace-nowrap">
                                            <div className="font-medium text-text-body">{app.applicantName}</div>
                                            <div className="text-text-muted text-xs">{app.applicantEmail}</div>
                                        </td>
                                        <td className="px-6 py-4 whitespace-nowrap text-text-muted">{app.job.title}</td>
                                        <td className="px-6 py-4 whitespace-nowrap text-text-muted">{new Date(app.submittedAt).toLocaleDateString()}</td>
                                        <td className="px-6 py-4 whitespace-nowrap">
                                            <select
                                                value={app.status}
                                                onChange={(e) => handleStatusChange(app.id, e.target.value as Application['status'])}
                                                className={`p-1 rounded-md text-xs border-gray-300 focus:outline-none focus:ring-2 focus:ring-secondary/50 ${getStatusColor(app.status).replace('bg-', 'bg-opacity-50 border-2 border-')}`}
                                                style={{ backgroundColor: 'transparent' }}
                                            >
                                                <option>New</option>
                                                <option>Under Review</option>
                                                <option>Interviewing</option>
                                                <option>Hired</option>
                                                <option>Rejected</option>
                                            </select>
                                        </td>
                                        <td className="px-6 py-4 whitespace-nowrap text-center font-medium">
                                            <div className="flex justify-center items-center gap-2">
                                                <button onClick={() => handleDownloadResume(app)} className="p-2 text-primary hover:bg-primary/5 rounded-lg transition-all" title="Download Resume"><DocumentDownloadIcon className="w-5 h-5" /></button>
                                                <button onClick={() => handleDelete(app.id)} className="p-2 text-error hover:bg-red-50 rounded-lg transition-all" title="Delete Application"><TrashIcon className="w-5 h-5" /></button>
                                            </div>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                </Card>
            </div>
        </div>
    );
};


export default AdminDashboard;
