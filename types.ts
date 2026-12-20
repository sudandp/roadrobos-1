export type AvailabilityStatus = 'Available' | 'Limited' | 'Coming Soon' | 'Maintenance' | 'Service' | 'In Service' | 'Critical Fix' | 'Booked' | 'Archived' | 'awaitingApproval' | 'Unavailable';

export type LocationStatus = 'active' | 'busy' | 'unavailable' | 'Live' | 'Upcoming' | 'Under Construction';
export type PickupLocationStatus = 'Live' | 'Upcoming' | 'Under Construction' | LocationStatus;

export interface PickupLocation {
  id?: number;
  name: string;
  status: PickupLocationStatus;
}

/** Units of a model and how many are free for a customer's hub and time window. */
export interface BikeSlot {
  units: number;
  available: number;
}

/** Admin view: one model at one hub right now. */
export interface HubAvailability {
  bikeId: number;
  locationId: number;
  units: number;
  onRent: number;
  inRepair: number;
  free: number;
}

/** Units of a model at a hub taken out of service. */
export interface BikeRepair {
  id: string;
  bike_id: number;
  location_id: number;
  units: number;
  reason: string;
  notes: string | null;
  expected_back: string | null;
  status: 'in_repair' | 'fixed';
  opened_at: string;
  opened_by: string | null;
  closed_at: string | null;
  closed_by: string | null;
  close_note: string | null;
}

/** One line of the fleet history. */
export interface FleetEvent {
  id: number;
  at: string;
  event: string;
  bike_id: number | null;
  location_id: number | null;
  booking_ref: string | null;
  quantity: number | null;
  actor: string;
  details: Record<string, any>;
}

export interface Bike {
  id: number;
  name: string;
  images: string[];
  type: 'Scooter' | 'Gear' | 'Electric' | 'Superbike';
  specs: {
    cc: string;
    transmission: string;
  };
  price: {
    hour: number;
    day: number;
    week: number;
    month: number;
    quarterly?: number;
    yearly?: number;
  };
  minBookingDur: {
    hour: number;
    day: number;
  };
  kmLimit: {
    hour: number;
    day: number;
    week: number;
    month: number;
  };
  excessKmCharge: number;
  deposit: number;
  availability: AvailabilityStatus;
  service_status?: 'none' | 'pending' | 'in_progress' | 'completed';
  currentStatus?: string;
  checks?: Record<string, any>;
  assignedTech?: string;
  spareParts?: SparePart[];
  partsReport?: string;
  availableCount?: number;
  totalStock?: number;
  bookedCount?: number;
  colorVariants?: { colorName: string; imageIndex?: number; imageUrl?: string }[];
  healthScore?: number;
  technicianAvatar?: string;
  technicianName?: string;
}

// Helper function to display user-friendly bike type names
export const getBikeTypeDisplay = (type: string): string => {
  return type === 'Gear' ? 'Fuel' : type;
};

export interface FAQItem {
  question: string;
  answer: string;
}

export interface City {
  name: string;
  image: string;
}

export interface SparePart {
  id: string;
  name: string;
  cost: number;
  tax: number;
  total: number;
}

export interface SearchParams {
  pickupLocation: string;
  pickupDate: string;
  pickupTime: string;
  dropDate: string;
  dropTime: string;
  city: string;
}

// Company Information Constants
export const COMPANY_INFO = {
  name: "RoAd RoBo's - Bike Rentals",
  address: "13 & 14, Horamavu Agara Village, \nKalyan Nagar,Babusapalya,\n Bengaluru - 560043",
  gstNumber: "29ABRCS0299J1ZH"
};

// Rider Information for enhanced booking form
export interface RiderInformation {
  // Application & Identity
  userId?: string;
  applicationNumber: string;
  userName: string;
  idProof: 'Aadhaar Card' | 'PAN Card';
  idNumber: string;

  // Contact Information
  contactNumber: string;
  alternateNumber?: string;
  emailId: string;

  // Address Information
  localAddress: string;
  localAddressProof?: string;
  permanentAddress: string;
  permanentAddressProof: string;

  // Optional fields
  deliveryExecutive?: boolean;
  deliveryId?: string;

  // Rental Period
  rentalPeriodCommencementDate: string;
  startedDate: string;
  returnDate: string;

  // Vehicle Details
  vehicleName: string;
  vehicleType: string;
  vehicleCategory: string;
  vehicleColor: string;
  vehicleIdNumber: string;
  aadhaarDocument: string;
  aadhaarNumber: string; // New
  panCardDocument: string;
  panNumber: string; // New
}

export interface BookingDetails {
  bookingId: string;
  bike: Bike;
  searchParams: SearchParams;
  user: RiderInformation;
  addons: {
    helmet: boolean;
    insurance: boolean;
  };
  paymentMode: 'CASH' | 'ONLINE';
  baseFare: number;
  platformFee: number;
  totalFare: number; // Keeping this for backward compatibility if needed, but totalPayable is the main one now
  totalPayable: number;
  paymentStatus: 'PENDING' | 'PAID' | 'FAILED';
  transactionId?: string;
  couponCode?: string;
  /** Server-side price breakup returned by the booking function (source of truth). */
  quote?: {
    baseFare: number;
    weekendSurcharge: number;
    discount: number;
    platformFee: number;
    totalPayable: number;
    offerCode: string | null;
  };
  /** When the booking was confirmed (ISO time). */
  confirmedAt?: string;
}

export interface Offer {
  id: string;
  title: string;
  type: 'app' | 'first' | 'seasonal' | 'referral' | 'corporate';
  code: string | null;
  discountPercent?: number | null;
  flatAmount?: number | null;
  validityDate: string;
  applicableCities: string[];
  minBooking?: string;
  imagePlaceholder: string;
  descriptionBullets: string[];
  endsIn?: number;
  autoApplied?: boolean;
  status: 'Active' | 'Disabled';
  usageLimitPerUser: number; // e.g., 1 for once per day
  totalUses: number;
}

export interface PartnerApplication {
  partnershipType: 'Fleet Owner' | 'Dealer' | 'Service Center' | 'Corporate' | 'Other' | '';
  fullName: string;
  businessName?: string;
  email: string;
  phone: string;
  city: string;
  locality?: string;
  fleetSize: number | '';
  vehicleTypes: {
    scooter: boolean;
    geared: boolean;
    electric: boolean;
  };
  contactMethod: 'Phone' | 'Email';
  message?: string;
}

export interface CaseStudy {
  id: string;
  partnerName: string;
  metric: string;
  metricLabel: string;
  quote: string;
  image: string;
}

export interface PartnerFAQ {
  question: string;
  answer: string;
}

export interface Role {
  id: string;
  name: 'Super Admin' | 'Content Editor' | 'Support Staff' | 'Manager' | 'Service Manager' | 'General Manager';
  permissions: string[];
}

export interface AdminUser {
  id: string;
  user_id?: string;
  name: string;
  email: string;
  passwordHash?: string; // NOTE: In a real app, this would be a hash, not plain text.
  role: Role;
}

export interface Employee {
  id: string;
  name: string;
  email: string;
  role: 'Operations' | 'Support' | 'Marketing' | 'Tech';
  status: 'Active' | 'Inactive';
}

export interface Enquiry {
  id: string;
  name: string;
  email: string;
  phone: string;
  message: string;
  city?: string;
  receivedAt: string;
  status: 'New' | 'Read' | 'Archived';
}

export interface Review {
  id: string;
  name: string;
  rating: number;
  text: string;
  status: 'Pending' | 'Approved' | 'Rejected';
  userId?: string;
}

export interface Transaction {
  id: string;
  bookingId: string;
  customerName: string;
  email?: string;
  amount: number;
  fee?: number;
  tax?: number;
  status: 'Paid' | 'Pending' | 'Failed';
  date: string;
  razorpay_order_id?: string;
  razorpay_payment_id?: string;
  razorpay_signature?: string;
  payment_method?: string;
  created_at?: string;
  updated_at?: string;
  utr?: string;
}

export interface SiteNavLinkConfig {
  id: string;
  label: string;
  visible: boolean;
}

export interface SiteSocialLinkConfig {
  url: string;
  enabled: boolean;
}

export interface SiteValuePropCard {
  id: string;
  title: string;
  tag: string;
  description: string;
}

export interface SiteHubAddressConfig {
  hubName: string;
  address: string;
  mapsUrl?: string;
}

export interface SiteSeoPageOverride {
  path: string;
  title?: string;
  description?: string;
  noindex?: boolean;
}

export interface SiteSeoRedirect {
  from: string;
  to: string;
}

export interface SiteSeoConfig {
  gaMeasurementId?: string;
  googleSiteVerification?: string;
  bingSiteVerification?: string;
  pageOverrides: SiteSeoPageOverride[];
  redirects: SiteSeoRedirect[];
}

export interface SiteContent {
  home: {
    heroTitleTemplate: string;
    heroSubtitle: string;
  };
  homeSections: {
    valuePropsBadge: string;
    valuePropsTitle: string;
    valuePropsSubtitle: string;
    valuePropsCards: SiteValuePropCard[];
    showAppPromo: boolean;
    appPromoBadge: string;
    appPromoTitle: string;
    appPromoSubtitle: string;
    playStoreUrl: string;
    appStoreUrl: string;
  };
  hubAddresses: SiteHubAddressConfig[];
  seo?: SiteSeoConfig;
  contact: {
    email: string;
    phone: string;
  };
  header: {
    brandName: string;
    brandTagline: string;
    ctaLabel: string;
    portalLabel: string;
    showCitySelector: boolean;
    showPortalAccess: boolean;
    navLinks: SiteNavLinkConfig[];
  };
  footer: {
    ctaTitle: string;
    ctaSubtitle: string;
    ctaButtonLabel: string;
    brandTagline: string;
    description: string;
    address: string;
    copyrightText: string;
    gstNumber: string;
    showAdminLinks: boolean;
    riderLinks: SiteNavLinkConfig[];
    companyLinks: SiteNavLinkConfig[];
    legalLinks: SiteNavLinkConfig[];
  };
  social: {
    facebook: SiteSocialLinkConfig;
    instagram: SiteSocialLinkConfig;
    youtube: SiteSocialLinkConfig;
    whatsapp: SiteSocialLinkConfig;
  };
}

export interface PressRelease {
  id: string;
  title: string;
  date: string;
  summary: string;
  link: string;
}

export interface JobOpening {
  id: string;
  title: string;
  location: string;
  type: 'Full-time' | 'Part-time' | 'Internship' | string;
  department: 'Operations' | 'Tech' | 'Marketing' | 'Support' | string;
}

export interface Application {
  id: string;
  job: JobOpening;
  applicantName: string;
  applicantEmail: string;
  applicantPhone: string;
  resumeFileName: string;
  resumeFileContent: string; // In a real app, this would be a URL to a file in storage.
  submittedAt: string;
  status: 'New' | 'Under Review' | 'Interviewing' | 'Rejected' | 'Hired';
}
export interface BikeUnit {
  id: string;
  bike_id: number;
  unit_number: string;
  color_name: string;
  registration_number: string;
  chassis_number: string;
  status: 'Ready' | 'In Service' | 'Rented' | string;
  last_service_km?: number;
  created_at?: string;
  rrs_id?: string;
  model_name?: string;
  checks?: Record<string, any>;
  spare_parts?: SparePart[];
  assigned_tech?: string;
  assignedTech?: string;
  bikes?: { name: string; type: string };
}
