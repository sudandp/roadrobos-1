import React, { useState, useEffect } from 'react';
import { MenuIcon, XIcon, ChevronDownIcon, LocationMarkerIcon, LogoutIcon, SearchIcon, ShieldCheckIcon } from './icons/Icons';
import { cities, initialSiteContent } from '../constants';
import { type City, type SiteContent } from '../types';
import CustomerProfileMenu from './CustomerProfileMenu';

interface HeaderProps {
    selectedCity: string;
    onCityChange: (city: string) => void;
    currentView: string;
    onGoHome?: () => void;
    onBookNowRedirect?: () => void;
    onShowAndScrollToSearchForm?: () => void;
    onGoToTariff?: () => void;
    onGoToOffers?: () => void;
    onGoToPartner?: () => void;
    onGoToHowItWorks?: () => void;
    onGoToContact?: () => void;
    onGoToLogin?: () => void;
    onGoToManagerLogin?: () => void;
    onGoToPortalAccess?: () => void;
    onGoToFleet?: () => void;
    isAdminLoggedIn?: boolean;
    onLogout?: () => void;
    siteContent?: SiteContent;
}

const Header: React.FC<HeaderProps> = ({
    selectedCity, onCityChange, currentView, onGoHome, onBookNowRedirect, onShowAndScrollToSearchForm, onGoToTariff, onGoToOffers, onGoToPartner,
    onGoToHowItWorks, onGoToContact, onGoToLogin, onGoToManagerLogin, onGoToPortalAccess, onGoToFleet, isAdminLoggedIn, onLogout,
    siteContent
}) => {
    const headerConfig = siteContent?.header || initialSiteContent.header;
    const [isMenuOpen, setIsMenuOpen] = useState(false);
    const [isCityDropdownOpen, setIsCityDropdownOpen] = useState(false);
    const [citySearch, setCitySearch] = useState('');
    const [isScrolled, setIsScrolled] = useState(false);
    const isHomePage = currentView === 'home';

    useEffect(() => {
        const handleScroll = () => {
            setIsScrolled(window.scrollY > 10);
        };
        handleScroll();
        window.addEventListener('scroll', handleScroll);
        return () => window.removeEventListener('scroll', handleScroll);
    }, []);

    useEffect(() => {
        const handleEscape = (e: KeyboardEvent) => {
            if (e.key === 'Escape') {
                setIsMenuOpen(false);
                setIsCityDropdownOpen(false);
            }
        };
        const handleClickOutside = (e: MouseEvent) => {
            if (isCityDropdownOpen && !(e.target as Element).closest('.city-dropdown-container')) {
                setIsCityDropdownOpen(false);
            }
        };
        if (isMenuOpen || isCityDropdownOpen) {
            document.addEventListener('keydown', handleEscape);
        }
        document.addEventListener('mousedown', handleClickOutside);
        return () => {
            document.removeEventListener('keydown', handleEscape);
            document.removeEventListener('mousedown', handleClickOutside);
        };
    }, [isMenuOpen, isCityDropdownOpen]);

    const navConfigMap = new Map(headerConfig.navLinks.map(item => [item.id, item]));
    const isNavVisible = (id: string) => navConfigMap.get(id)?.visible ?? true;
    const navLabel = (id: string, fallback: string) => navConfigMap.get(id)?.label || fallback;

    const allDesktopNavLinks = [
        { id: 'how-it-works', name: navLabel('how-it-works', 'How It Works'), action: onGoToHowItWorks, viewId: 'howItWorks', href: '/how-it-works' },
        { id: 'fleet', name: navLabel('fleet', 'Our Fleet'), action: onGoToFleet, viewId: 'fleet', href: '/fleet' },
        { id: 'tariff', name: navLabel('tariff', 'Pricing'), action: onGoToTariff, viewId: 'tariff', href: '/pricing' },
        { id: 'offers', name: navLabel('offers', 'Deals & Offers'), action: onGoToOffers, viewId: 'offers', href: '/deals' },
        { id: 'partner', name: navLabel('partner', 'Become a Partner'), action: onGoToPartner, viewId: 'partner', href: '/become-a-partner' },
        { id: 'contact', name: navLabel('contact', 'Contact'), action: onGoToContact, viewId: 'contact', href: '/contact' },
    ];
    const desktopNavLinks = allDesktopNavLinks.filter(link => isNavVisible(link.id));

    const allMobileNavLinks = [
        { 
            id: 'home',
            name: 'Home', 
            subtitle: 'Explore & Instant Booking', 
            action: onGoHome, 
            viewId: 'home', 
            href: '/',
            iconBg: 'bg-emerald-50 text-emerald-600 border-emerald-200/60',
            badge: null,
            icon: (
                <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6" />
                </svg>
            )
        },
        { 
            id: 'how-it-works',
            name: navLabel('how-it-works', 'How It Works'), 
            subtitle: '3-Step Easy Rental Process', 
            action: onGoToHowItWorks, 
            viewId: 'howItWorks', 
            href: '/how-it-works',
            iconBg: 'bg-cyan-50 text-cyan-600 border-cyan-200/60',
            badge: null,
            icon: (
                <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 10V3L4 14h7v7l9-11h-7z" />
                </svg>
            )
        },
        { 
            id: 'fleet',
            name: navLabel('fleet', 'Our Fleet'), 
            subtitle: 'EVs, Scooters & Superbikes', 
            action: onGoToFleet, 
            viewId: 'fleet', 
            href: '/fleet',
            iconBg: 'bg-indigo-50 text-indigo-600 border-indigo-200/60',
            badge: '⚡ ALL BIKES',
            icon: (
                <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 11H5m14 0a2 2 0 012 2v6a2 2 0 01-2 2H5a2 2 0 01-2-2v-6a2 2 0 012-2m14 0V9a2 2 0 00-2-2M5 11V9a2 2 0 012-2m0 0V5a2 2 0 012-2h6a2 2 0 012 2v2M7 7h10" />
                </svg>
            )
        },
        { 
            id: 'tariff',
            name: navLabel('tariff', 'Pricing & Tariffs'), 
            subtitle: 'Hourly, Daily & Monthly Rates', 
            action: onGoToTariff, 
            viewId: 'tariff', 
            href: '/pricing',
            iconBg: 'bg-amber-50 text-amber-600 border-amber-200/60',
            badge: null,
            icon: (
                <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 7h.01M7 3h5c.512 0 1.024.195 1.414.586l7 7a2 2 0 010 2.828l-7 7a2 2 0 01-2.828 0l-7-7A1.994 1.994 0 013 12V7a4 4 0 014-4z" />
                </svg>
            )
        },
        { 
            id: 'offers',
            name: navLabel('offers', 'Deals & Offers'), 
            subtitle: 'Cashbacks & Student Passes', 
            action: onGoToOffers, 
            viewId: 'offers', 
            href: '/deals',
            iconBg: 'bg-rose-50 text-rose-600 border-rose-200/60',
            badge: '🔥 OFFERS',
            icon: (
                <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v13m0-13V6a2 2 0 112 2h-2zm0 0V5.5A2.5 2.5 0 109.5 8H12zm-7 4h14M5 12a2 2 0 110-4h14a2 2 0 110 4M5 12v7a2 2 0 002 2h10a2 2 0 002-2v-7" />
                </svg>
            )
        },
        { 
            id: 'partner',
            name: navLabel('partner', 'Become a Partner'), 
            subtitle: 'Attach Fleet & Earn Revenue', 
            action: onGoToPartner, 
            viewId: 'partner', 
            href: '/become-a-partner',
            iconBg: 'bg-teal-50 text-teal-600 border-teal-200/60',
            badge: null,
            icon: (
                <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 13.255A23.931 23.931 0 0112 15c-3.183 0-6.22-.62-9-1.745M16 6V4a2 2 0 00-2-2h-4a2 2 0 00-2 2v2m4 6h.01M5 20h14a2 2 0 002-2V8a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
                </svg>
            )
        },
        { 
            id: 'contact',
            name: navLabel('contact', 'Contact Support'), 
            subtitle: '24/7 Road Assistance & Desk', 
            action: onGoToContact, 
            viewId: 'contact', 
            href: '/contact',
            iconBg: 'bg-emerald-50 text-emerald-600 border-emerald-200/60',
            badge: null,
            icon: (
                <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 5a2 2 0 012-2h3.28a1 1 0 01.948.684l1.498 4.493a1 1 0 01-.502 1.21l-2.257 1.13a11.042 11.042 0 005.516 5.516l1.13-2.257a1 1 0 011.21-.502l4.493 1.498a1 1 0 01.684.949V19a2 2 0 01-2 2h-1C9.716 21 3 14.284 3 6V5z" />
                </svg>
            )
        },
    ];
    const mobileNavLinks = allMobileNavLinks.filter(link => link.id === 'home' || isNavVisible(link.id));

    const handleSelectCity = (city: City) => {
        onCityChange(city.name);
        setIsCityDropdownOpen(false);
        setCitySearch('');
    };

    const filteredCities = cities.filter(c =>
        c.name.toLowerCase().includes(citySearch.toLowerCase())
    );

    const handleNavLinkClick = (e: React.MouseEvent, action?: () => void, isMobile: boolean = false) => {
        if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || (e as any).button !== 0) {
            if (isMobile) setIsMenuOpen(false);
            return;
        }
        if (action) {
            e.preventDefault();
            action();
        }
        if (isMobile) setIsMenuOpen(false);
    };

    const handleBookNowClick = () => {
        if (isHomePage && onShowAndScrollToSearchForm) {
            onShowAndScrollToSearchForm();
        } else if (onBookNowRedirect) {
            onBookNowRedirect();
        } else if (onGoHome) {
            onGoHome();
        }
    };

    const isTransparent = isHomePage && !isScrolled;

    return (
        <>
            <div className="fixed top-0 left-0 right-0 z-50 transition-all duration-300">
                <header className={`transition-all duration-300 ${
                    isTransparent 
                        ? 'bg-transparent text-white' 
                        : 'bg-white/95 backdrop-blur-md border-b border-[#EAEFF4] shadow-[0_4px_20px_-2px_rgba(0,0,0,0.05)] text-[#2A3547]'
                }`}>
                    <div className="container mx-auto px-4 sm:px-6 lg:px-8">
                        <div className="flex items-center justify-between h-20">
                            {/* Brand Logo */}
                            <div className="flex items-center">
                                <a 
                                    href="/" 
                                    onClick={(e) => handleNavLinkClick(e, onGoHome)} 
                                    className="flex items-center gap-3 group"
                                >
                                    <img
                                        src="/logo-mark.png"
                                        alt="RoAd RoBo's logo"
                                        width={48}
                                        height={48}
                                        className="w-12 h-12 object-contain shrink-0 group-hover:scale-105 transition-transform duration-200"
                                    />
                                    <div className="text-left">
                                        <span className={`text-xl font-extrabold tracking-tight block leading-none ${isTransparent ? 'text-white' : 'text-[#2A3547]'}`}>
                                            {headerConfig.brandName === "RoAd RoBo's" ? (
                                                <>RoAd <span className={isTransparent ? 'text-emerald-400' : 'text-primary'}>RoBo's</span></>
                                            ) : (
                                                headerConfig.brandName
                                            )}
                                        </span>
                                        <span className={`text-[10px] font-bold uppercase tracking-widest ${isTransparent ? 'text-emerald-200/80' : 'text-[#7C8FAC]'}`}>
                                            {headerConfig.brandTagline}
                                        </span>
                                    </div>
                                </a>
                            </div>

                            {/* Desktop Navigation Links */}
                            <nav className="hidden lg:flex items-center space-x-1">
                                {desktopNavLinks.map((link) => {
                                    const isActive = currentView === link.viewId;
                                    return (
                                        <a
                                            key={link.name}
                                            href={link.href}
                                            onClick={(e) => handleNavLinkClick(e, link.action)}
                                            className={`px-3.5 py-2 rounded-full text-xs font-bold transition-all duration-200 ${
                                                isActive
                                                    ? isTransparent 
                                                        ? 'bg-white/20 text-white font-bold backdrop-blur-sm shadow-xs' 
                                                        : 'bg-primary/10 text-primary font-bold'
                                                    : isTransparent
                                                        ? 'text-white/85 hover:text-white hover:bg-white/10'
                                                        : 'text-[#7C8FAC] hover:text-[#2A3547] hover:bg-[#F4F7FB]'
                                            }`}
                                        >
                                            {link.name}
                                        </a>
                                    );
                                })}
                            </nav>
                            
                            {/* Right Actions (Desktop) / Mobile Toggle */}
                            <div className="flex items-center gap-3">
                                {/* City Selector Dropdown */}
                                {headerConfig.showCitySelector && (
                                <div className="relative city-dropdown-container hidden sm:block">
                                    <button
                                        onClick={() => setIsCityDropdownOpen(!isCityDropdownOpen)}
                                        className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full text-xs font-bold border transition-all duration-200 shadow-2xs ${
                                            isTransparent 
                                                ? 'bg-white/10 border-white/20 text-white hover:bg-white/20 backdrop-blur-sm' 
                                                : 'bg-[#F8FAFC] border-[#EAEFF4] text-[#2A3547] hover:border-slate-300 hover:bg-white'
                                        }`}
                                    >
                                        <LocationMarkerIcon className={`h-3.5 w-3.5 ${isTransparent ? 'text-emerald-300' : 'text-primary'}`} />
                                        <span className="max-w-[100px] truncate">{selectedCity}</span>
                                        <ChevronDownIcon className={`h-3.5 w-3.5 opacity-60 transition-transform ${isCityDropdownOpen ? 'rotate-180' : ''}`} />
                                    </button>

                                    {isCityDropdownOpen && (
                                        <div className="absolute top-full right-0 mt-2 w-72 bg-white rounded-2xl shadow-xl border border-[#EAEFF4] overflow-hidden z-50">
                                            <div className="p-3 border-b border-slate-100 bg-[#F8FAFC]">
                                                <div className="relative">
                                                    <SearchIcon className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-400" />
                                                    <input
                                                        type="text"
                                                        placeholder="Search your city..."
                                                        value={citySearch}
                                                        onChange={(e) => setCitySearch(e.target.value)}
                                                        className="w-full pl-8 pr-3 py-1.5 bg-white border border-slate-200 rounded-xl text-xs focus:outline-none focus:ring-1 focus:ring-primary focus:border-primary text-slate-800"
                                                        autoFocus
                                                    />
                                                </div>
                                            </div>
                                            <div className="max-h-60 overflow-y-auto p-1.5 space-y-0.5">
                                                {filteredCities.map((city) => (
                                                    <button
                                                        key={city.name}
                                                        onClick={() => handleSelectCity(city)}
                                                        className={`w-full text-left px-3 py-2 rounded-xl text-xs font-semibold transition-colors flex items-center justify-between ${
                                                            selectedCity === city.name 
                                                                ? 'bg-primary text-white font-bold' 
                                                                : 'text-slate-700 hover:bg-[#F4F7FB]'
                                                        }`}
                                                    >
                                                        <span>{city.name}</span>
                                                        {selectedCity === city.name && <div className="w-1.5 h-1.5 rounded-full bg-white" />}
                                                    </button>
                                                ))}
                                                {filteredCities.length === 0 && (
                                                    <div className="py-6 text-center text-slate-400 text-xs italic">
                                                        No cities found...
                                                    </div>
                                                )}
                                            </div>
                                        </div>
                                    )}
                                </div>
                                )}

                                {isAdminLoggedIn ? (
                                    <button 
                                        onClick={onLogout} 
                                        className="text-xs font-bold px-4 py-2 rounded-full bg-rose-50 text-rose-600 hover:bg-rose-100 transition-colors flex items-center gap-1.5"
                                    >
                                        <LogoutIcon className="h-3.5 w-3.5" />
                                        <span>Logout</span>
                                    </button>
                                ) : (
                                    <div className="hidden sm:flex items-center gap-2">
                                        {headerConfig.showPortalAccess && (
                                        <a 
                                            href="#portal" 
                                            onClick={(e) => handleNavLinkClick(e, onGoToPortalAccess || onGoToLogin)} 
                                            className={`text-xs font-bold px-3.5 py-2 rounded-full border transition-all flex items-center gap-1.5 ${
                                                isTransparent 
                                                    ? 'border-white/20 text-white hover:bg-white/15' 
                                                    : 'border-[#EAEFF4] text-[#2A3547] hover:bg-[#F4F7FB]'
                                            }`}
                                        >
                                            <ShieldCheckIcon className="w-3.5 h-3.5 text-secondary" />
                                            <span>{headerConfig.portalLabel}</span>
                                        </a>
                                        )}

                                        <button 
                                            onClick={handleBookNowClick} 
                                            className="bg-primary hover:bg-primary-dark text-white font-bold text-xs px-5 py-2.5 rounded-full shadow-sm hover:shadow-md hover:scale-105 active:scale-95 transition-all flex items-center gap-1.5"
                                        >
                                            <span>{headerConfig.ctaLabel}</span>
                                            <span>→</span>
                                        </button>

                                        <CustomerProfileMenu isTransparent={isTransparent} onGoToFleet={onGoToFleet} />
                                    </div>
                                )}

                                {/* Mobile Profile + Menu Button */}
                                <div className="lg:hidden flex items-center gap-2">
                                    {!isAdminLoggedIn && <CustomerProfileMenu isTransparent={isTransparent} onGoToFleet={onGoToFleet} />}
                                    <button 
                                        onClick={() => setIsMenuOpen(true)} 
                                        aria-label="Open menu"
                                        className={`p-2 rounded-xl border transition-colors ${
                                            isTransparent 
                                                ? 'border-white/20 text-white hover:bg-white/10' 
                                                : 'border-[#EAEFF4] text-[#2A3547] hover:bg-[#F8FAFC]'
                                        }`}
                                    >
                                        <MenuIcon className="h-5 w-5" />
                                    </button>
                                </div>
                            </div>
                        </div>
                    </div>
                </header>
            </div>

            {/* Mobile Side Drawer & Overlay */}
            <div className={`fixed inset-0 z-[60] lg:hidden ${isMenuOpen ? 'block' : 'hidden'}`} role="dialog" aria-modal="true" aria-labelledby="mobile-menu-title">
                <div className="fixed inset-0 bg-slate-950/70 backdrop-blur-xs transition-opacity" aria-hidden="true" onClick={() => setIsMenuOpen(false)}></div>
                <div className={`fixed top-0 right-0 h-full w-[85%] max-w-sm bg-white shadow-2xl transition-transform duration-300 ease-in-out ${isMenuOpen ? 'translate-x-0' : 'translate-x-full'} flex flex-col`}>
                    {/* Drawer Header */}
                    <div className="flex items-center justify-between p-5 border-b border-[#EAEFF4] bg-white">
                        <div className="flex items-center gap-3">
                            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-primary to-primary-light text-white font-black flex items-center justify-center text-xs shadow-md shadow-primary/20">
                                RR
                            </div>
                            <div>
                                <h2 id="mobile-menu-title" className="text-sm font-black text-[#2A3547] leading-none">RoAd RoBo's</h2>
                                <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Smart Rentals</span>
                            </div>
                        </div>
                        <button 
                            onClick={() => setIsMenuOpen(false)} 
                            aria-label="Close menu" 
                            className="w-8 h-8 rounded-full bg-slate-100 hover:bg-slate-200 text-[#7C8FAC] hover:text-[#2A3547] flex items-center justify-center transition-colors"
                        >
                            <XIcon className="h-4 w-4" />
                        </button>
                    </div>

                    {/* City Selector in Drawer */}
                    <div className="p-4 border-b border-[#EAEFF4] bg-[#F8FAFC]">
                        <button
                            onClick={() => setIsCityDropdownOpen(!isCityDropdownOpen)}
                            className="w-full bg-white border border-[#EAEFF4] rounded-2xl px-4 py-3 flex items-center justify-between text-xs font-extrabold text-[#2A3547] hover:border-emerald-400 hover:shadow-xs transition-all"
                        >
                            <div className="flex items-center gap-2.5">
                                <div className="w-6 h-6 rounded-lg bg-emerald-50 text-emerald-600 flex items-center justify-center">
                                    <LocationMarkerIcon className="h-3.5 w-3.5" />
                                </div>
                                <div className="text-left">
                                    <span className="block leading-tight">{selectedCity}</span>
                                    <span className="text-[10px] font-semibold text-emerald-600 flex items-center gap-1">
                                        <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse"></span>
                                        <span>Active Station Hubs</span>
                                    </span>
                                </div>
                            </div>
                            <ChevronDownIcon className={`h-4 w-4 text-[#7C8FAC] transition-transform ${isCityDropdownOpen ? 'rotate-180' : ''}`} />
                        </button>

                        {isCityDropdownOpen && (
                            <div className="mt-2 bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-sm">
                                <div className="p-2 border-b border-slate-100">
                                    <input
                                        type="text"
                                        placeholder="Search city..."
                                        value={citySearch}
                                        onChange={(e) => setCitySearch(e.target.value)}
                                        className="w-full px-3 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-1 focus:ring-primary"
                                    />
                                </div>
                                <div className="max-h-48 overflow-y-auto p-1.5 space-y-0.5">
                                    {filteredCities.map((city) => (
                                        <button
                                            key={city.name}
                                            onClick={() => handleSelectCity(city)}
                                            className={`w-full text-left px-3 py-2 rounded-xl text-xs font-semibold ${
                                                selectedCity === city.name
                                                    ? 'bg-primary text-white'
                                                    : 'text-slate-700 hover:bg-slate-50'
                                            }`}
                                        >
                                            {city.name}
                                        </button>
                                    ))}
                                </div>
                            </div>
                        )}
                    </div>

                    {/* Drawer Navigation Links */}
                    <div className="flex-grow p-4 overflow-y-auto space-y-2">
                        <div className="px-2 pb-1">
                            <span className="text-[10px] font-black uppercase tracking-wider text-slate-400">
                                Menu & Services
                            </span>
                        </div>

                        {mobileNavLinks.map(link => {
                            const isActive = currentView === link.viewId;
                            return (
                                <a 
                                    key={link.name} 
                                    href={link.href} 
                                    onClick={(e) => handleNavLinkClick(e, link.action, true)} 
                                    className={`flex items-center justify-between p-3 rounded-2xl border transition-all duration-200 group ${
                                        isActive
                                            ? 'bg-emerald-50/80 border-emerald-200 text-primary shadow-xs ring-1 ring-primary/20'
                                            : 'bg-white hover:bg-[#F8FAFC] border-slate-100 text-[#2A3547] hover:border-slate-200'
                                    }`}
                                >
                                    <div className="flex items-center gap-3">
                                        <div className={`w-9 h-9 rounded-xl flex items-center justify-center border transition-transform group-hover:scale-110 ${link.iconBg}`}>
                                            {link.icon}
                                        </div>
                                        <div>
                                            <div className="flex items-center gap-2">
                                                <span className="text-xs font-extrabold block leading-tight">
                                                    {link.name}
                                                </span>
                                                {link.badge && (
                                                    <span className="text-[9px] font-black uppercase px-2 py-0.5 rounded-full bg-rose-50 text-rose-600 border border-rose-200/60">
                                                        {link.badge}
                                                    </span>
                                                )}
                                            </div>
                                            <span className="text-[10px] font-medium text-[#7C8FAC] block mt-0.5">
                                                {link.subtitle}
                                            </span>
                                        </div>
                                    </div>

                                    <span className="text-slate-300 group-hover:text-primary group-hover:translate-x-1 transition-all text-xs font-bold">
                                        →
                                    </span>
                                </a>
                            );
                        })}
                    </div>

                    {/* Drawer Footer Actions */}
                    <div className="p-5 border-t border-[#EAEFF4] space-y-3 bg-[#F8FAFC]">
                        {isAdminLoggedIn ? (
                            <button 
                                onClick={(e) => handleNavLinkClick(e, onLogout, true)} 
                                className="w-full text-center text-xs font-bold text-rose-600 bg-rose-50 py-3.5 rounded-2xl hover:bg-rose-100 transition-colors"
                            >
                                Logout
                            </button>
                        ) : (
                            <>
                                <button 
                                    onClick={handleBookNowClick} 
                                    className="w-full text-center bg-[#084C3E] hover:bg-[#05362B] text-white font-bold text-xs py-3.5 rounded-2xl shadow-md shadow-primary/20 active:scale-[0.98] transition-all flex items-center justify-center gap-1.5"
                                >
                                    <span>Rent Bikes Now</span>
                                    <span>→</span>
                                </button>
                                
                                {headerConfig.showPortalAccess && (
                                <div className="flex items-center justify-center gap-3 pt-1">
                                    <a 
                                        href="#portal" 
                                        onClick={(e) => handleNavLinkClick(e, onGoToPortalAccess || onGoToLogin, true)} 
                                        className="text-[11px] font-extrabold text-[#7C8FAC] hover:text-primary transition-colors"
                                    >
                                        {headerConfig.portalLabel}
                                    </a>
                                </div>
                                )}
                            </>
                        )}
                    </div>
                </div>
            </div>

            {/* Mobile persistent bottom search bar */}
            {!isAdminLoggedIn && currentView === 'home' && (
                <div className="sm:hidden fixed bottom-0 left-0 right-0 bg-white/95 backdrop-blur-md p-3 border-t border-[#EAEFF4] shadow-lg z-40">
                    <button 
                        onClick={handleBookNowClick} 
                        className="w-full text-center bg-primary text-white font-bold text-xs py-3 rounded-full shadow-md hover:bg-primary-dark transition-all flex items-center justify-center gap-2"
                    >
                        <span>Search & Book Bikes</span>
                        <span>→</span>
                    </button>
                </div>
            )}

        </>
    );
};

export default Header;