import { type Bike, type SearchParams } from '../types';
import { getSeoPageByPath } from './seo/seoPages';
import { getLocalizedSeoByPath } from './seo/i18nSeo';

export type View = 
  | 'home' 
  | 'searchResults' 
  | 'bikeDetail' 
  | 'booking' 
  | 'confirmation' 
  | 'about' 
  | 'tariff' 
  | 'faq' 
  | 'terms' 
  | 'contact' 
  | 'offers' 
  | 'partner' 
  | 'howItWorks' 
  | 'login' 
  | 'managerLogin' 
  | 'portalAccess'
  | 'adminDashboard' 
  | 'managerDashboard'
  | 'serviceManagerDashboard'
  | 'privacyPolicy' 
  | 'cancellationPolicy' 
  | 'press' 
  | 'careers' 
  | 'fleet'
  | 'seoLanding'
  | 'notFound';

export const ROUTE_MAP: Record<string, View> = {
  '/': 'home',
  '': 'home',
  '/privacy-policy': 'privacyPolicy',
  '/privacy': 'privacyPolicy',
  '/privacy-policy.html': 'privacyPolicy',
  '/terms-of-service': 'terms',
  '/terms': 'terms',
  '/terms-and-conditions': 'terms',
  '/terms-conditions': 'terms',
  '/cancellation-policy': 'cancellationPolicy',
  '/cancellation': 'cancellationPolicy',
  '/cancellation-terms': 'cancellationPolicy',
  '/about': 'about',
  '/about-us': 'about',
  '/pricing': 'tariff',
  '/bike-rental-pricing': 'tariff',
  '/tariff': 'tariff',
  '/rates': 'tariff',
  '/faq': 'faq',
  '/faqs': 'faq',
  '/contact': 'contact',
  '/contact-us': 'contact',
  '/deals': 'offers',
  '/offers': 'offers',
  '/deals-and-offers': 'offers',
  '/become-a-partner': 'partner',
  '/partner': 'partner',
  '/how-it-works': 'howItWorks',
  '/howitworks': 'howItWorks',
  '/press': 'press',
  '/press-and-media': 'press',
  '/careers': 'careers',
  '/careers-and-hiring': 'careers',
  '/fleet': 'fleet',
  '/our-fleet': 'fleet',
  '/admin-login': 'login',
  '/login': 'login',
  '/admin/login': 'login',
  '/manager-login': 'managerLogin',
  '/manager/login': 'managerLogin',
  '/manager': 'managerLogin',
  '/portal-access': 'portalAccess',
  '/portals': 'portalAccess',
  '/admin': 'adminDashboard',
  '/admin-dashboard': 'adminDashboard',
  '/admin/dashboard': 'adminDashboard',
  '/search': 'searchResults',
  '/booking': 'booking',
  '/confirmation': 'confirmation',
};

export const VIEW_TO_PATH: Record<View, string> = {
  home: '/',
  privacyPolicy: '/privacy-policy',
  terms: '/terms-of-service',
  cancellationPolicy: '/cancellation-policy',
  about: '/about',
  tariff: '/pricing',
  faq: '/faq',
  contact: '/contact',
  offers: '/deals',
  partner: '/become-a-partner',
  howItWorks: '/how-it-works',
  press: '/press',
  careers: '/careers',
  fleet: '/fleet',
  seoLanding: '/',
  notFound: '/404',
  login: '/admin-login',
  managerLogin: '/manager-login',
  portalAccess: '/portal-access',
  adminDashboard: '/admin',
  managerDashboard: '/manager',
  serviceManagerDashboard: '/service',
  searchResults: '/search',
  bikeDetail: '/bike',
  booking: '/booking',
  confirmation: '/confirmation',
};

export const VIEW_TITLES: Record<View, string> = {
  home: "Bike Rental in Bangalore | EV, Petrol & Delivery Bikes",
  privacyPolicy: "Privacy Policy | RoAd RoBo's",
  terms: "Terms of Service | RoAd RoBo's",
  cancellationPolicy: "Cancellation Policy | RoAd RoBo's",
  about: "About Us | RoAd RoBo's",
  tariff: "Tariff & Pricing | RoAd RoBo's",
  faq: "FAQs & Help Desk | RoAd RoBo's",
  contact: "Contact Support | RoAd RoBo's",
  offers: "Deals & Offers | RoAd RoBo's",
  partner: "Become a Partner | RoAd RoBo's",
  howItWorks: "How It Works | RoAd RoBo's",
  press: "Press & Media | RoAd RoBo's",
  careers: "Careers & Hiring | RoAd RoBo's",
  fleet: "Our Fleet | RoAd RoBo's",
  seoLanding: "Bike Rental in Bangalore | EV, Petrol & Delivery Bikes",
  notFound: "Page Not Found | RoAd RoBo's",
  login: "Admin Portal | RoAd RoBo's",
  managerLogin: "Manager Portal | RoAd RoBo's",
  portalAccess: "Portal Access | RoAd RoBo's",
  adminDashboard: "Admin Dashboard | RoAd RoBo's",
  managerDashboard: "Manager Dashboard | RoAd RoBo's",
  serviceManagerDashboard: "Service Hub | RoAd RoBo's",
  searchResults: "Available Bikes | RoAd RoBo's",
  bikeDetail: "Bike Details | RoAd RoBo's",
  booking: "Book Your Ride | RoAd RoBo's",
  confirmation: "Booking Confirmed | RoAd RoBo's",
};

export const getViewFromPath = (pathname: string, hash: string = ''): View => {
  if (typeof window === 'undefined') return 'home';
  
  const cleanPath = (pathname || '/').toLowerCase().replace(/\/$/, '') || '/';
  if (ROUTE_MAP[cleanPath]) {
    return ROUTE_MAP[cleanPath];
  }
  if (getSeoPageByPath(cleanPath) || getLocalizedSeoByPath(cleanPath)) {
    return 'seoLanding';
  }
  
  // Check hash fallback (e.g., #privacy, #terms, etc.)
  if (hash) {
    const cleanHash = hash.replace(/^#\/?/, '').toLowerCase();
    if (cleanHash === 'privacy' || cleanHash === 'privacy-policy') return 'privacyPolicy';
    if (cleanHash === 'terms' || cleanHash === 'terms-of-service' || cleanHash === 'terms-and-conditions') return 'terms';
    if (cleanHash === 'cancellation' || cleanHash === 'cancellation-policy') return 'cancellationPolicy';
    if (cleanHash === 'about' || cleanHash === 'about-us') return 'about';
    if (cleanHash === 'pricing' || cleanHash === 'tariff') return 'tariff';
    if (cleanHash === 'faq' || cleanHash === 'faqs') return 'faq';
    if (cleanHash === 'contact' || cleanHash === 'contact-us') return 'contact';
    if (cleanHash === 'deals' || cleanHash === 'offers') return 'offers';
    if (cleanHash === 'partner' || cleanHash === 'become-a-partner') return 'partner';
    if (cleanHash === 'howitworks' || cleanHash === 'how-it-works') return 'howItWorks';
    if (cleanHash === 'fleet' || cleanHash === 'our-fleet') return 'fleet';
    if (cleanHash === 'press') return 'press';
    if (cleanHash === 'careers') return 'careers';
    if (cleanHash === 'adminlogin' || cleanHash === 'login' || cleanHash === 'admin-login') return 'login';
    if (cleanHash === 'managerlogin' || cleanHash === 'manager-login') return 'managerLogin';
    if (cleanHash === 'portals' || cleanHash === 'portal-access') return 'portalAccess';
  }
  
  return cleanPath === '/' || cleanPath === '' ? 'home' : 'notFound';
};
