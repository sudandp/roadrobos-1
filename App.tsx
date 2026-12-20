import React, { useState, useCallback, useMemo, lazy, Suspense, useEffect } from 'react';
import { supabase } from './src/supabaseClient';
import { PORTAL_PENDING_KEY } from './components/PortalGoogleSignIn';
import Header from './components/Header';
import Hero from './components/Hero';
import ValueProps from './components/ValueProps';
import FeaturedFleet from './components/FeaturedFleet';
import Locations from './components/Locations';
import Reviews from './components/Reviews';
import AppPromo from './components/AppPromo';
import Footer from './components/Footer';
import LoadingSpinner from './components/LoadingSpinner';
import WelcomeModal from './components/WelcomeModal';
import ErrorBoundary from './components/ErrorBoundary';

import { type Bike, type BikeUnit, type SearchParams, type BookingDetails, type AdminUser, type Offer, type Review, type Enquiry, type Transaction, type Employee, type SiteContent, type Application, type PickupLocation } from './types';
import { getDeposit } from './src/utils/pricing';
import { initialSiteContent, mergeSiteContent, jobOpenings, initialAdminUsers, offersData, bikes as constantsBikes, pickupLocations as constantsLocations } from './constants';
import api from './src/api';
import { type View, getViewFromPath, VIEW_TO_PATH, VIEW_TITLES } from './src/routes';
import { getSeoPageByPath } from './src/seo/seoPages';
import { getLocalizedSeoByPath } from './src/seo/i18nSeo';
import { initAnalytics, trackPageView, trackConversionEvent } from './src/utils/analytics';
import {
  readGuestRiderProfile,
  saveGuestBookingRecord,
  saveGuestRiderProfile,
  upsertUserRiderProfile,
  claimGuestBookings,
  isCustomerGoogleUser,
} from './src/utils/savedRiderProfile';

// --- Lazy-loaded Page Components ---
const SearchResultsPage = lazy(() => import('./components/SearchResultsPage'));
const BikeDetailPage = lazy(() => import('./components/BikeDetailPage'));
const BookingPage = lazy(() => import('./components/BookingPage'));
const ConfirmationPage = lazy(() => import('./components/ConfirmationPage'));
const AboutPage = lazy(() => import('./components/AboutPage'));
const TariffPage = lazy(() => import('./components/TariffPage'));
const FAQPage = lazy(() => import('./components/FAQPage'));
const TermsPage = lazy(() => import('./components/TermsPage'));
const ContactPage = lazy(() => import('./components/ContactPage'));
const OffersPage = lazy(() => import('./components/OffersPage'));
const PartnerPage = lazy(() => import('./components/PartnerPage'));
const HowItWorksPage = lazy(() => import('./components/HowItWorksPage'));
const LoginPage = lazy(() => import('./components/LoginPage'));
const ManagerLoginPage = lazy(() => import('./components/ManagerLoginPage'));
const PrivacyPolicyPage = lazy(() => import('./components/PrivacyPolicyPage'));
const CancellationPolicyPage = lazy(() => import('./components/CancellationPolicyPage'));
const PressPage = lazy(() => import('./components/PressPage'));
const AdminDashboard = lazy(() => import('./components/AdminDashboard'));
const ManagerDashboard = lazy(() => import('./components/ManagerDashboard'));
const ServiceManagerDashboard = lazy(() => import('./components/ServiceManagerDashboard'));
const CareersPage = lazy(() => import('./components/CareersPage'));
const FleetPage = lazy(() => import('./components/FleetPage'));
const SeoLandingPage = lazy(() => import('./components/SeoLandingPage'));
const PortalAccessPage = lazy(() => import('./components/PortalAccessPage'));

// Older Zelio rows stored the top speed in the cc field; show "Unlimited km" instead.
const sanitizeBikes = (list: Bike[]): Bike[] => list.map((bike: any) => {
  if (bike.specs?.cc && (bike.specs.cc.includes('Top Speed') || bike.specs.cc.includes('50 km'))) {
    return { ...bike, specs: { ...bike.specs, cc: 'Unlimited km' } };
  }
  return bike;
});

const STORAGE_TTL_MS = 24 * 60 * 60 * 1000;

const readSessionState = <T,>(key: string): T | null => {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed === 'object' && 'savedAt' in parsed && 'value' in parsed) {
      if (Date.now() - Number(parsed.savedAt) > STORAGE_TTL_MS) {
        localStorage.removeItem(key);
        return null;
      }
      return parsed.value as T;
    }
    return parsed as T;
  } catch {
    return null;
  }
};

const writeSessionState = (key: string, value: unknown) => {
  try {
    if (value == null) localStorage.removeItem(key);
    else localStorage.setItem(key, JSON.stringify({ savedAt: Date.now(), value }));
  } catch {
    // ignore storage quota / privacy mode errors
  }
};

const App: React.FC = () => {
  const [view, setView] = useState<View>(() => {
    if (typeof window !== 'undefined') {
      return getViewFromPath(window.location.pathname, window.location.hash);
    }
    return 'home';
  });
  const [currentPath, setCurrentPath] = useState<string>(() =>
    typeof window !== 'undefined' ? (window.location.pathname || '/') : '/'
  );
  const [selectedCity, setSelectedCity] = useState('Bangalore');
  const [searchParams, setSearchParams] = useState<SearchParams | null>(() => readSessionState<SearchParams>('rr_searchParams'));
  const [selectedBike, setSelectedBike] = useState<Bike | null>(() => readSessionState<Bike>('rr_selectedBike'));
  const [bookingDetails, setBookingDetails] = useState<Omit<BookingDetails, 'user' | 'bookingId' | 'transactionId'> | null>(() => readSessionState('rr_bookingDetails'));
  const [confirmedBooking, setConfirmedBooking] = useState<BookingDetails | null>(() => readSessionState<BookingDetails>('rr_confirmedBooking'));
  useEffect(() => { writeSessionState('rr_searchParams', searchParams); }, [searchParams]);
  useEffect(() => { writeSessionState('rr_selectedBike', selectedBike); }, [selectedBike]);
  useEffect(() => { writeSessionState('rr_bookingDetails', bookingDetails); }, [bookingDetails]);
  useEffect(() => { writeSessionState('rr_confirmedBooking', confirmedBooking); }, [confirmedBooking]);

  const [isSearchFormVisible, setIsSearchFormVisible] = useState(false);
  const [isWelcomeModalOpen, setIsWelcomeModalOpen] = useState(false);

  // --- Centralized App State (loads constants.ts defaults to show UI immediately, then overridden by DB) ---
  const [bikes, setBikes] = useState<Bike[]>(constantsBikes);
  const [bikeUnits, setBikeUnits] = useState<BikeUnit[]>([]);
  const [locations, setLocations] = useState<PickupLocation[]>(constantsLocations);
  // Hubs currently in service (shown in the footer); memoised so the memoised Footer doesn't re-render
  const liveHubNames = useMemo(
    () => locations.filter(l => l.status === 'Live' || l.status === 'active').map(l => l.name),
    [locations]
  );
  const [offers, setOffers] = useState<Offer[]>(offersData);
  const [enquiries, setEnquiries] = useState<Enquiry[]>([]);
  const [reviews, setReviews] = useState<Review[]>([]);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [siteContent, setSiteContent] = useState<SiteContent>(initialSiteContent);
  const [adminUsers, setAdminUsers] = useState<AdminUser[]>(initialAdminUsers);
  const [applications, setApplications] = useState<Application[]>([]);

  // Admin/Manager/Service State
  const [isAdminLoggedIn, setIsAdminLoggedIn] = useState(false);
  const [isManagerLoggedIn, setIsManagerLoggedIn] = useState(false);
  const [isServiceManagerLoggedIn, setIsServiceManagerLoggedIn] = useState(false);
  const [loggedInUser, setLoggedInUser] = useState<AdminUser | null>(null);

  // Coupon State (simulates per-session user usage)
  const [usedCoupons, setUsedCoupons] = useState<string[]>([]);

  // Reload bikes (availability changes when anyone books or returns a bike).
  const refreshBikes = useCallback(async () => {
    try {
      const updated = await api.bike.getAll();
      if (updated && updated.length > 0) setBikes(sanitizeBikes(updated));
    } catch (err) {
      console.error('Failed to sync bikes', err);
    }
  }, []);

  // Fetch Public Data on Mount
  useEffect(() => {
    const fetchPublicData = async () => {
      try {
        const [
          fetchedBikes,
          fetchedLocations,
          fetchedOffers,
          fetchedReviews,
          fetchedSiteContent
        ] = await Promise.all([
          api.bike.getAll(),
          api.admin.getLocations(),
          api.admin.getOffers(),
          api.admin.getReviews(),
          api.admin.getSiteContent()
        ]);

        if (fetchedBikes && fetchedBikes.length > 0) {
          setBikes(sanitizeBikes(fetchedBikes));
        }
        if (fetchedLocations && fetchedLocations.length > 0) {
          setLocations(fetchedLocations);
        }
        if (fetchedOffers && fetchedOffers.length > 0) {
          setOffers(prev => {
            const combined = [...prev, ...fetchedOffers];
            const unique = Array.from(new Map(combined.map(item => [item.id, item])).values());
            return unique;
          });
        }
        if (fetchedReviews) setReviews(fetchedReviews);
        if (fetchedSiteContent && Object.keys(fetchedSiteContent).length > 0) {
          setSiteContent(mergeSiteContent(fetchedSiteContent));
        }
      } catch (error) {
        console.error("Failed to fetch public data", error);
      }
    };

    fetchPublicData();

    const locationsChannel = supabase
      .channel('public-pickup-locations')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'pickup_locations' }, async () => {
        try {
          const updatedLocations = await api.admin.getLocations();
          if (updatedLocations && updatedLocations.length > 0) {
            setLocations(updatedLocations);
          }
        } catch (err) {
          console.error('Failed to sync pickup locations', err);
        }
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'bikes' }, () => { refreshBikes(); })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'site_content' }, async () => {
        try {
          const updatedContent = await api.admin.getSiteContent();
          if (updatedContent && Object.keys(updatedContent).length > 0) {
            setSiteContent(mergeSiteContent(updatedContent));
          }
        } catch (err) {
          console.error('Failed to sync site content', err);
        }
      })
      .subscribe();

    // Backup for when Realtime is disconnected: re-check every minute and
    // whenever the visitor comes back to the tab, so "Booked" shows for everyone.
    const bikeTimer = setInterval(() => {
      if (document.visibilityState === 'visible') refreshBikes();
    }, 60_000);
    const onVisible = () => { if (document.visibilityState === 'visible') refreshBikes(); };
    document.addEventListener('visibilitychange', onVisible);

    return () => {
      supabase.removeChannel(locationsChannel);
      clearInterval(bikeTimer);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [refreshBikes]);

  // Fetch Admin Data on Login
  useEffect(() => {
    if (isAdminLoggedIn || isManagerLoggedIn || isServiceManagerLoggedIn) {
      const fetchAdminData = async () => {
        try {
          const [
            fetchedEnquiries,
            fetchedAdminUsers,
            fetchedApplications,
            fetchedTransactions,
            fetchedParts,
            fetchedUnits,
            fetchedEmployees
          ] = await Promise.all([
            api.admin.getEnquiries(),
            api.admin.getAdminUsers(),
            api.admin.getApplications(),
            api.admin.getTransactions(),
            api.admin.getPartsInventory(),
            api.admin.getBikeUnits(),
            api.admin.getEmployees()
          ]);

          setEnquiries(fetchedEnquiries);
          setAdminUsers(fetchedAdminUsers);
          setApplications(fetchedApplications);
          setTransactions(fetchedTransactions);
          setBikeUnits(fetchedUnits);
          setEmployees(fetchedEmployees);
        } catch (error) {
          console.error("Failed to fetch admin data", error);
        }
      };
      fetchAdminData();
    }
  }, [isAdminLoggedIn, isManagerLoggedIn, isServiceManagerLoggedIn]);

  // Sync URL history and title
  const navigateTo = useCallback((targetView: View, updateHistory = true) => {
    setView(targetView);
    const newPath = VIEW_TO_PATH[targetView] || '/';
    setCurrentPath(newPath);
    if (updateHistory && typeof window !== 'undefined') {
      if (window.location.pathname !== newPath) {
        window.history.pushState({ view: targetView }, '', newPath);
      }
      document.title = VIEW_TITLES[targetView] || "Bike Rental in Bangalore | EV, Petrol & Delivery Bikes";
    }
    window.scrollTo(0, 0);
  }, []);

  const navigateToPath = useCallback((path: string) => {
    const clean = path.startsWith('/') ? path : `/${path}`;
    const targetView = getViewFromPath(clean);
    setCurrentPath(clean);
    setView(targetView);
    if (typeof window !== 'undefined') {
      if (window.location.pathname !== clean) {
        window.history.pushState({ view: targetView, path: clean }, '', clean);
      }
    }
    window.scrollTo(0, 0);
  }, []);

  // Initialize GA4 & webmaster verification tags when configured
  useEffect(() => {
    const seo = siteContent.seo;
    initAnalytics(seo?.gaMeasurementId);
    const setMeta = (name: string, val?: string) => {
      const clean = (val || '').trim();
      if (!clean) return;
      let el = document.querySelector(`meta[name="${name}"]`) as HTMLMetaElement | null;
      if (!el) {
        el = document.createElement('meta');
        el.name = name;
        document.head.appendChild(el);
      }
      el.content = clean;
    };
    setMeta('google-site-verification', seo?.googleSiteVerification);
    setMeta('msvalidate.01', seo?.bingSiteVerification);
  }, [siteContent.seo]);

  // Keep <title>, <meta name="description">, robots, canonical, and <html lang> in sync
  useEffect(() => {
    const PRIVATE_VIEWS: View[] = ['login', 'managerLogin', 'portalAccess', 'adminDashboard', 'managerDashboard', 'serviceManagerDashboard', 'booking', 'confirmation', 'searchResults', 'notFound'];
    const cleanPath = (currentPath || '/').toLowerCase().replace(/\/$/, '') || '/';
    const redirectMatch = siteContent.seo?.redirects?.find(r => r.from.trim().toLowerCase() === cleanPath);
    if (redirectMatch && redirectMatch.to && redirectMatch.to !== cleanPath) {
      navigateToPath(redirectMatch.to);
      return;
    }

    const seoPage = view === 'seoLanding' ? (getSeoPageByPath(currentPath) || getLocalizedSeoByPath(currentPath)) : null;
    const override = siteContent.seo?.pageOverrides?.find(o => o.path.trim().toLowerCase() === (seoPage?.path || VIEW_TO_PATH[view] || '/'));
    const nextTitle = override?.title?.trim() || seoPage?.title || VIEW_TITLES[view] || "Bike Rental in Bangalore | EV, Petrol & Delivery Bikes";
    document.title = nextTitle;

    if (seoPage && 'htmlLang' in seoPage) {
      document.documentElement.lang = seoPage.htmlLang;
    } else {
      document.documentElement.lang = 'en';
    }

    const robotsEl = document.querySelector('meta[name="robots"]') as HTMLMetaElement | null;
    if (robotsEl) {
      const isPrivate = PRIVATE_VIEWS.includes(view) || !!override?.noindex;
      robotsEl.content = isPrivate ? 'noindex, nofollow' : 'index, follow';
    }

    const canonicalPath = seoPage ? seoPage.path : (VIEW_TO_PATH[view] || '/');
    let canonicalEl = document.querySelector('link[rel="canonical"]') as HTMLLinkElement | null;
    if (!canonicalEl) {
      canonicalEl = document.createElement('link');
      canonicalEl.rel = 'canonical';
      document.head.appendChild(canonicalEl);
    }
    canonicalEl.href = `https://roadrobos.com${canonicalPath}`;

    const nextDesc = override?.description?.trim() || seoPage?.description;
    if (nextDesc) {
      const descEl = document.querySelector('meta[name="description"]') as HTMLMetaElement | null;
      if (descEl) descEl.content = nextDesc;
    }

    trackPageView(canonicalPath, nextTitle);
  }, [view, currentPath, siteContent.seo, navigateToPath]);

  // Listen for browser back / forward navigation
  useEffect(() => {
    const handlePopState = (event: PopStateEvent) => {
      const path = event.state?.path || window.location.pathname || '/';
      const targetView = event.state?.view || getViewFromPath(path, window.location.hash);
      setCurrentPath(path);
      setView(targetView);
      window.scrollTo(0, 0);
    };

    window.addEventListener('popstate', handlePopState);

    const currentView = getViewFromPath(window.location.pathname, window.location.hash);
    const expectedPath = VIEW_TO_PATH[currentView];
    // Keep ?query and #hash: after Google sign-in they carry the login tokens,
    // which Supabase reads (and then clears) a moment later.
    const keep = window.location.search + window.location.hash;
    if (expectedPath && window.location.pathname !== expectedPath && currentView !== 'home') {
      window.history.replaceState({ view: currentView }, '', expectedPath + keep);
    } else if (!window.history.state) {
      window.history.replaceState({ view: currentView }, '', window.location.pathname + keep);
    }
    document.title = VIEW_TITLES[currentView] || "RoAd RoBo's - Ride Smart, Rent Easy";

    return () => {
      window.removeEventListener('popstate', handlePopState);
    };
  }, []);

  const handleSearch = (params: Omit<SearchParams, 'city'>) => {
    trackConversionEvent('search', { pickup_location: params.pickupLocation, city: selectedCity });
    setSearchParams({ ...params, city: selectedCity });
    setSelectedBike(null);
    navigateTo('searchResults');
    setIsSearchFormVisible(false);
  };

  const resetToHome = useCallback((options: { scrollToTop?: boolean } = {}) => {
    const { scrollToTop = true } = options;
    setSearchParams(null);
    setSelectedBike(null);
    navigateTo('home');
    setIsSearchFormVisible(false);
    if (scrollToTop) {
      window.scrollTo(0, 0);
    }
  }, [navigateTo]);

  const handleGoHome = useCallback(() => resetToHome(), [resetToHome]);
  const handleBookNowRedirect = useCallback(() => {
    navigateTo('home');
    setSearchParams(null);
    setSelectedBike(null);
    setIsSearchFormVisible(true);
  }, [navigateTo]);
  const handleGoToAbout = useCallback(() => navigateTo('about'), [navigateTo]);
  const handleGoToTariff = useCallback(() => navigateTo('tariff'), [navigateTo]);
  const handleGoToOffers = useCallback(() => navigateTo('offers'), [navigateTo]);
  const handleGoToPartner = useCallback(() => navigateTo('partner'), [navigateTo]);
  const handleGoToHowItWorks = useCallback(() => navigateTo('howItWorks'), [navigateTo]);
  const handleGoToFAQ = useCallback(() => navigateTo('faq'), [navigateTo]);
  const handleGoToTerms = useCallback(() => navigateTo('terms'), [navigateTo]);
  const handleGoToContact = useCallback(() => navigateTo('contact'), [navigateTo]);
  const handleGoToLogin = useCallback(() => navigateTo('login'), [navigateTo]);
  const handleGoToManagerLogin = useCallback(() => navigateTo('managerLogin'), [navigateTo]);
  const handleGoToPortalAccess = useCallback(() => navigateTo('portalAccess'), [navigateTo]);
  const handleGoToPrivacyPolicy = useCallback(() => navigateTo('privacyPolicy'), [navigateTo]);
  const handleGoToCancellationPolicy = useCallback(() => navigateTo('cancellationPolicy'), [navigateTo]);
  const handleGoToPress = useCallback(() => navigateTo('press'), [navigateTo]);
  const handleGoToCareers = useCallback(() => navigateTo('careers'), [navigateTo]);
  const handleGoToFleet = useCallback(() => navigateTo('fleet'), [navigateTo]);

  const showAndScrollToSearchForm = useCallback(() => {
    setIsSearchFormVisible(true);
    setTimeout(() => {
      const searchForm = document.getElementById('hero-search-form');
      if (searchForm) {
        searchForm.scrollIntoView({ behavior: 'smooth', block: 'center' });
        const firstInput = searchForm.querySelector('input');
        firstInput?.focus();
      }
    }, 100);
  }, []);

  const handleSelectBike = (bike: Bike) => {
    trackConversionEvent('view_item', { item_id: bike.id, item_name: bike.name, item_category: bike.type, value: bike.price.day, currency: 'INR' });
    setSelectedBike(bike);
    navigateTo('bikeDetail');
  };

  const handleBackToSearch = () => {
    setSelectedBike(null);
    if (searchParams) {
      navigateTo('searchResults');
    } else {
      navigateTo('home');
    }
  };

  const handleBookNow = (bike: Bike, searchParams?: SearchParams) => {
    const defaultSearchParams: SearchParams = searchParams || {
      pickupLocation: 'Babusapalya (Main Hub)',
      pickupDate: new Date().toISOString().split('T')[0],
      pickupTime: '09:00',
      dropDate: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString().split('T')[0],
      dropTime: '09:00',
      city: 'Bangalore'
    };

    const bookingInfo: Omit<BookingDetails, 'user' | 'bookingId' | 'transactionId'> = {
      bike: bike,
      searchParams: defaultSearchParams,
      addons: {
        helmet: false,
        insurance: true
      },
      paymentMode: 'ONLINE',
      baseFare: bike.price.day,
      platformFee: 0,
      totalFare: bike.price.day + getDeposit(bike),
      totalPayable: bike.price.day + getDeposit(bike),
      paymentStatus: 'PENDING',
    };
    setBookingDetails(bookingInfo);
    trackConversionEvent('begin_checkout', { item_id: bike.id, item_name: bike.name, item_category: bike.type, value: bookingInfo.totalPayable, currency: 'INR' });
    navigateTo('booking');
  };

  // Sync saved guest rider profile & guest bookings to Google/Supabase account upon customer Google sign-in
  useEffect(() => {
    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
      // Staff coming back from Google sign-in: return to portal access, which checks the role directly without showing the old login page.
      const portal = sessionStorage.getItem(PORTAL_PENDING_KEY);
      if (portal && session?.user && (event === 'SIGNED_IN' || event === 'INITIAL_SESSION')) {
        navigateTo('portalAccess');
        return;
      }
      if ((event === 'SIGNED_IN' || event === 'INITIAL_SESSION') && isCustomerGoogleUser(session?.user)) {
        const userId = session!.user!.id;
        const saved = readGuestRiderProfile();
        // Run after the auth callback returns: Supabase calls made inside it can stall sign-in.
        setTimeout(() => {
          if (saved) upsertUserRiderProfile(userId, saved);
          // Server links bookings made with this Google email, or saved on this device (ID + phone).
          claimGuestBookings(saved?.contactNumber);
        }, 0);
      }
    });
    return () => {
      subscription.unsubscribe();
    };
  }, [navigateTo]);

  const handlePaymentSuccess = (confirmedDetails: BookingDetails) => {
    saveGuestBookingRecord(confirmedDetails);
    if (confirmedDetails.user) {
      saveGuestRiderProfile(confirmedDetails.user);
    }
    setConfirmedBooking(confirmedDetails);
    if (confirmedDetails.couponCode && !usedCoupons.includes(confirmedDetails.couponCode)) {
      setUsedCoupons(prev => [...prev, confirmedDetails.couponCode!]);
    }
    const isPaid = confirmedDetails.paymentStatus === 'PAID' || confirmedDetails.paymentMode === 'CASH';
    if (isPaid) {
      trackConversionEvent('purchase', {
        transaction_id: confirmedDetails.bookingId,
        value: confirmedDetails.totalPayable,
        currency: 'INR',
        item_id: confirmedDetails.bike.id,
        item_name: confirmedDetails.bike.name,
        payment_mode: confirmedDetails.paymentMode,
      }, confirmedDetails.bookingId);
      trackConversionEvent('booking_completed', {
        booking_id: confirmedDetails.bookingId,
        pickup_location: confirmedDetails.searchParams.pickupLocation,
        payment_mode: confirmedDetails.paymentMode,
      }, confirmedDetails.bookingId);
    }
    navigateTo('confirmation');
  };

  const handleLoginSuccess = (user: AdminUser) => {
    setLoggedInUser(user);
    if (user.role.id === 'generalmanager') {
      setIsManagerLoggedIn(true);
      navigateTo('managerDashboard');
    } else if (user.role.id === 'servicemanager') {
      setIsServiceManagerLoggedIn(true);
      navigateTo('serviceManagerDashboard');
    } else {
      setIsAdminLoggedIn(true);
      navigateTo('adminDashboard');
    }
  };

  const handleLogout = () => {
    supabase.auth.signOut().catch(() => {});
    setIsAdminLoggedIn(false);
    setIsManagerLoggedIn(false);
    setIsServiceManagerLoggedIn(false);
    setLoggedInUser(null);
    handleGoHome();
  };

  const handleReviewSubmit = async (newReview: Omit<Review, 'id' | 'status'>) => {
    try {
      const createdReview = await api.admin.createReview(newReview);
      setReviews(prev => [createdReview, ...prev]);
    } catch (error) {
      console.error("Failed to submit review", error);
    }
  };

  const handleApplicationSubmit = async (applicationData: Omit<Application, 'id' | 'submittedAt' | 'status'>) => {
    try {
      const newApp = await api.admin.createApplication(applicationData);
      setApplications(prev => [newApp, ...prev]);
    } catch (error) {
      console.error("Failed to submit application", error);
    }
  };

  const handleCloseWelcomeModal = () => {
    setIsWelcomeModalOpen(false);
    sessionStorage.setItem('welcomeModalDismissed', 'true');
  };

  const handleWelcomeModalBookNow = () => {
    setIsWelcomeModalOpen(false);
    sessionStorage.setItem('welcomeModalDismissed', 'true');
    showAndScrollToSearchForm();
  };

  const renderPublicContent = () => {
    switch (view) {
      case 'about': return <AboutPage />;
      case 'tariff': return <TariffPage bikes={bikes} onSelectBike={handleSelectBike} city={selectedCity} />;
      case 'faq': return <FAQPage />;
      case 'terms': return <TermsPage />;
      case 'contact': return <ContactPage contactEmail={siteContent.contact.email} contactPhone={siteContent.contact.phone} />;
      case 'offers': return <OffersPage offers={offers} />;
      case 'partner': return <PartnerPage />;
      case 'howItWorks': return <HowItWorksPage />;
      case 'privacyPolicy': return <PrivacyPolicyPage />;
      case 'cancellationPolicy': return <CancellationPolicyPage />;
      case 'press': return <PressPage contactEmail={siteContent.contact.email} contactPhone={siteContent.contact.phone} />;
      case 'careers': return <CareersPage jobOpenings={jobOpenings} onApplicationSubmit={handleApplicationSubmit} />;
      case 'fleet': return <FleetPage bikes={bikes} onSelectBike={(bike) => { trackConversionEvent('select_item', { item_name: bike.name, item_category: bike.type }); handleSelectBike(bike); }} />;
      case 'notFound':
        return (
          <section className="py-20 bg-[#FAF7F2] min-h-[60vh] flex items-center justify-center px-4">
            <div className="max-w-lg w-full bg-white rounded-3xl border border-[#EAEFF4] p-8 text-center shadow-sm space-y-4">
              <span className="inline-block px-3 py-1 rounded-full bg-rose-50 text-rose-700 text-xs font-bold">404 · Page Not Found</span>
              <h1 className="text-2xl font-extrabold text-[#2A3547]">We couldn&apos;t find that page</h1>
              <p className="text-sm text-[#7C8FAC]">The link may be outdated or moved. Explore our live Bengaluru fleet or return home.</p>
              <div className="flex flex-wrap justify-center gap-3 pt-2">
                <button type="button" onClick={handleGoHome} className="px-5 py-2.5 rounded-full bg-primary text-white text-xs font-bold">Go to Home</button>
                <button type="button" onClick={handleGoToFleet} className="px-5 py-2.5 rounded-full border border-primary text-primary text-xs font-bold">Browse Fleet</button>
              </div>
            </div>
          </section>
        );
      case 'seoLanding': {
        const seoPage = getSeoPageByPath(currentPath) || getLocalizedSeoByPath(currentPath);
        if (seoPage) {
          return (
            <SeoLandingPage
              page={seoPage}
              bikes={bikes}
              siteContent={siteContent}
              onSelectBike={(bike) => {
                trackConversionEvent('select_item', { item_name: bike.name, item_category: bike.type });
                handleSelectBike(bike);
              }}
              onNavigatePath={navigateToPath}
              onGoHome={handleGoHome}
            />
          );
        }
        return <FleetPage bikes={bikes} onSelectBike={handleSelectBike} />;
      }
      case 'confirmation': return confirmedBooking ? <ConfirmationPage bookingDetails={confirmedBooking} onBookAnother={handleGoHome} onReviewSubmit={handleReviewSubmit} contactEmail={siteContent.contact.email} contactPhone={siteContent.contact.phone} siteContent={siteContent} /> : <FleetPage bikes={bikes} onSelectBike={handleSelectBike} />;
      case 'booking': return bookingDetails ? <BookingPage bookingDetails={bookingDetails} onConfirmBooking={handlePaymentSuccess} onBack={() => setView('bikeDetail')} onBikeUnavailable={() => { refreshBikes(); setView('bikeDetail'); }} offers={offers} usedCoupons={usedCoupons} /> : <FleetPage bikes={bikes} onSelectBike={handleSelectBike} />;
      case 'bikeDetail': return selectedBike ? <BikeDetailPage bike={bikes.find(b => b.id === selectedBike.id) ?? selectedBike} allBikes={bikes} searchParams={searchParams} pickupLocations={locations} onBack={handleBackToSearch} onBookNow={handleBookNow} onSelectBike={handleSelectBike} /> : <FleetPage bikes={bikes} onSelectBike={handleSelectBike} />;
      case 'searchResults': return <SearchResultsPage searchParams={searchParams || { pickupLocation: locations.find(l => l.status === 'Live' || l.status === 'active')?.name || 'Babusapalya', pickupDate: new Date().toISOString().split('T')[0], pickupTime: '09:00', dropDate: new Date(Date.now() + 86400000).toISOString().split('T')[0], dropTime: '09:00', city: selectedCity }} bikes={bikes} onSelectBike={handleSelectBike} />;
      case 'home':
      default:
        return (
          <>
            <Hero
              onSearch={handleSearch}
              city={selectedCity}
              isSearchFormVisible={isSearchFormVisible}
              onCloseSearchForm={() => setIsSearchFormVisible(false)}
              pickupLocations={locations}
              bikes={bikes}
              heroTitleTemplate={siteContent.home.heroTitleTemplate}
              heroSubtitle={siteContent.home.heroSubtitle}
            />
            <ValueProps content={siteContent.homeSections} />
            <FeaturedFleet bikes={bikes} onSelectBike={handleSelectBike} city={selectedCity} />
            <Locations pickupLocations={locations} siteContent={siteContent} />
            <Reviews reviews={reviews} />
            <AppPromo content={siteContent.homeSections} />
          </>
        );
    }
  };

  const renderContent = () => {
    if (typeof window !== 'undefined' && window.location.pathname === '/loading') {
      return <LoadingSpinner />;
    }

    if (view === 'login') {
      return (
        <LoginPage
          onLoginSuccess={handleLoginSuccess}
          onBackToHome={handleGoHome}
          adminUsers={adminUsers}
          onGoToManagerLogin={handleGoToManagerLogin}
        />
      );
    }

    if (view === 'managerLogin') {
      return (
        <ManagerLoginPage
          onLoginSuccess={handleLoginSuccess}
          onBackToHome={handleGoHome}
          onGoToAdminLogin={handleGoToLogin}
        />
      );
    }

    if (view === 'portalAccess') {
      return (
        <PortalAccessPage
          onGoToAdminLogin={handleGoToLogin}
          onGoToManagerLogin={handleGoToManagerLogin}
          onBackToHome={handleGoHome}
          onLoginSuccess={handleLoginSuccess}
        />
      );
    }

    if (view === 'adminDashboard' && isAdminLoggedIn && loggedInUser) {
      return (
        <AdminDashboard
          user={loggedInUser}
          onLogout={handleLogout}
          bikes={bikes} setBikes={setBikes}
          bikeUnits={bikeUnits} setBikeUnits={setBikeUnits}
          locations={locations} setLocations={setLocations}
          offers={offers} setOffers={setOffers}
          enquiries={enquiries} setEnquiries={setEnquiries}
          reviews={reviews} setReviews={setReviews}
          transactions={transactions} setTransactions={setTransactions}
          employees={employees} setEmployees={setEmployees}
          siteContent={siteContent} setSiteContent={setSiteContent}
          adminUsers={adminUsers} setAdminUsers={setAdminUsers}
          applications={applications} setApplications={setApplications}
        />
      );
    }

    if (view === 'managerDashboard' && isManagerLoggedIn && loggedInUser) {
      return (
        <ManagerDashboard
          user={loggedInUser}
          onLogout={handleLogout}
          bikes={bikes} setBikes={setBikes}
          bikeUnits={bikeUnits} setBikeUnits={setBikeUnits}
          locations={locations} setLocations={setLocations}
          offers={offers} setOffers={setOffers}
          enquiries={enquiries} setEnquiries={setEnquiries}
          reviews={reviews} setReviews={setReviews}
          transactions={transactions} setTransactions={setTransactions}
          employees={employees} setEmployees={setEmployees}
          siteContent={siteContent} setSiteContent={setSiteContent}
          adminUsers={adminUsers} setAdminUsers={setAdminUsers}
          applications={applications} setApplications={setApplications}
        />
      );
    }

    if (view === 'serviceManagerDashboard' && isServiceManagerLoggedIn && loggedInUser) {
      return (
        <ServiceManagerDashboard
          user={loggedInUser}
          onLogout={handleGoHome}
          bikes={bikes}
          bikeUnits={bikeUnits}
          onUpdateBike={async (id, data) => {
            try {
              const updated = await api.admin.updateBike(id, data);
              setBikes(prev => prev.map(b => b.id === id ? { ...b, ...updated } : b));
            } catch (error) {
              console.error('Failed to update bike from service hub:', error);
            }
          }}
          onUpdateUnit={async (id, data) => {
            try {
              const updated = await api.admin.updateBikeUnit(id, data);
              setBikeUnits(prev => prev.map(u => u.id === id ? { ...u, ...updated } : u));
            } catch (error) {
              console.error('Failed to update unit from service hub:', error);
            }
          }}
        />
      );
    }

    return (
      <>
        <Header
          selectedCity={selectedCity}
          onCityChange={setSelectedCity}
          currentView={view}
          onGoHome={view !== 'home' ? handleGoHome : undefined}
          onBookNowRedirect={handleBookNowRedirect}
          onShowAndScrollToSearchForm={showAndScrollToSearchForm}
          onGoToTariff={handleGoToTariff}
          onGoToOffers={handleGoToOffers}
          onGoToPartner={handleGoToPartner}
          onGoToHowItWorks={handleGoToHowItWorks}
          onGoToContact={handleGoToContact}
          onGoToLogin={handleGoToLogin}
          onGoToManagerLogin={handleGoToManagerLogin}
          onGoToPortalAccess={handleGoToPortalAccess}
          onGoToFleet={handleGoToFleet}
          isAdminLoggedIn={isAdminLoggedIn || isManagerLoggedIn || isServiceManagerLoggedIn}
          onLogout={handleLogout}
          siteContent={siteContent}
        />
        <main className={view !== 'home' ? 'pt-20 min-h-[70vh]' : ''}>
          {renderPublicContent()}
        </main>
        <Footer
          onGoToAbout={handleGoToAbout}
          onGoToTariff={handleGoToTariff}
          onGoToHowItWorks={handleGoToHowItWorks}
          onGoToFAQ={handleGoToFAQ}
          onGoToTerms={handleGoToTerms}
          onGoToContact={handleGoToContact}
          onGoToPrivacyPolicy={handleGoToPrivacyPolicy}
          onGoToCancellationPolicy={handleGoToCancellationPolicy}
          onGoToPress={handleGoToPress}
          onGoToCareers={handleGoToCareers}
          onGoToFleet={handleGoToFleet}
          onGoToLogin={handleGoToLogin}
          onGoToManagerLogin={handleGoToManagerLogin}
          contactEmail={siteContent.contact.email}
          contactPhone={siteContent.contact.phone}
          pickupHubs={liveHubNames}
          siteContent={siteContent}
        />

        <WelcomeModal
          isOpen={isWelcomeModalOpen && view === 'home'}
          onClose={handleCloseWelcomeModal}
          onBookNow={handleWelcomeModalBookNow}
        />
      </>
    );
  };

  return (
    <ErrorBoundary>
      <div className="bg-white font-sans text-primary overflow-x-hidden">
        <Suspense fallback={<LoadingSpinner />}>
          {renderContent()}
        </Suspense>
      </div>
    </ErrorBoundary>
  );
};

export default App;
