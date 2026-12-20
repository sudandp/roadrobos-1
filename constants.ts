import { type Bike, type FAQItem, type City, type Offer, type CaseStudy, type PartnerFAQ, type AdminUser, type Role, type Employee, type Enquiry, type Review, type Transaction, type SiteContent, type PressRelease, type JobOpening, type Application, type PickupLocation } from './types';
import { bikeImages } from './src/assets/bikeImports';

export const bikes: Bike[] = [
  // --- Zelio Eeva E Color Variants ---
  {
    id: 801,
    name: 'Zelio Eeva E (Silver)',
    images: bikeImages.zeeoneevasilver, // Silver variant
    type: 'Electric',
    specs: { cc: 'Unlimited km', transmission: 'Automatic' },
    price: { hour: 45, day: 450, week: 1850, month: 6999, quarterly: 35000, yearly: 70000 },
    minBookingDur: { hour: 10, day: 1 },
    kmLimit: { hour: 10, day: 120, week: 700, month: 2500 },
    excessKmCharge: 4,
    deposit: 2000,
    availability: 'Available',
    totalStock: 15,
    bookedCount: 5,
    availableCount: 10,
  },
  {
    id: 802,
    name: 'Zelio Eeva E (Red)',
    images: bikeImages.zeeoneevaered, // Red variant
    type: 'Electric',
    specs: { cc: 'Unlimited km', transmission: 'Automatic' },
    price: { hour: 45, day: 450, week: 1850, month: 6999, quarterly: 35000, yearly: 70000 },
    minBookingDur: { hour: 10, day: 1 },
    kmLimit: { hour: 10, day: 120, week: 700, month: 2500 },
    excessKmCharge: 4,
    deposit: 2000,
    availability: 'Available',
    totalStock: 10,
    bookedCount: 3,
    availableCount: 7,
  },
  {
    id: 803,
    name: 'Zelio Eeva E (Blue)',
    images: bikeImages.zeeoneevaeblue, // Blue variant
    type: 'Electric',
    specs: { cc: 'Unlimited km', transmission: 'Automatic' },
    price: { hour: 45, day: 450, week: 1850, month: 6999, quarterly: 35000, yearly: 70000 },
    minBookingDur: { hour: 10, day: 1 },
    kmLimit: { hour: 10, day: 120, week: 700, month: 2500 },
    excessKmCharge: 4,
    deposit: 2000,
    availability: 'Available',
    totalStock: 12,
    bookedCount: 4,
    availableCount: 8,
  },
  {
    id: 804,
    name: 'Zelio Eeva E (White)',
    images: bikeImages.zeeoneevaewhite, // White variant
    type: 'Electric',
    specs: { cc: 'Unlimited km', transmission: 'Automatic' },
    price: { hour: 45, day: 450, week: 1850, month: 6999, quarterly: 35000, yearly: 70000 },
    minBookingDur: { hour: 10, day: 1 },
    kmLimit: { hour: 10, day: 120, week: 700, month: 2500 },
    excessKmCharge: 4,
    deposit: 2000,
    availability: 'Available',
    totalStock: 5,
    bookedCount: 2,
    availableCount: 3,
  },
  {
    id: 805,
    name: 'Zelio Eeva E (Black)',
    images: bikeImages.zeeoneevaeblack, // Black variant
    type: 'Electric',
    specs: { cc: 'Unlimited km', transmission: 'Automatic' },
    price: { hour: 45, day: 450, week: 1850, month: 6999, quarterly: 35000, yearly: 70000 },
    minBookingDur: { hour: 10, day: 1 },
    kmLimit: { hour: 10, day: 120, week: 700, month: 2500 },
    excessKmCharge: 4,
    deposit: 2000,
    availability: 'Available',
    totalStock: 20,
    bookedCount: 8,
    availableCount: 12,
  },
  {
    id: 6,
    name: 'Ather 450X',
    images: bikeImages.ather450x,
    type: 'Electric',
    specs: { cc: 'Unlimited km', transmission: 'Automatic' },
    price: { hour: 40, day: 443, week: 3100, month: 6999, quarterly: 35000, yearly: 159600 },
    minBookingDur: { hour: 10, day: 1 },
    kmLimit: { hour: 10, day: 120, week: 700, month: 2500 },
    excessKmCharge: 4,
    deposit: 2000,
    availability: 'Coming Soon',
  },
  // --- Petrol Bikes ---
  {
    id: 1,
    name: 'Honda Activa 6G',
    images: bikeImages.hondaactiva,
    type: 'Scooter',
    specs: { cc: '110cc', transmission: 'Automatic' },
    price: { hour: 40, day: 443, week: 3100, month: 6999, quarterly: 35000, yearly: 159600 },
    minBookingDur: { hour: 10, day: 1 },
    kmLimit: { hour: 10, day: 100, week: 600, month: 2000 },
    excessKmCharge: 4,
    deposit: 1000,
    availability: 'Coming Soon',
  },
  {
    id: 2,
    name: 'Royal Enfield Classic 350',
    images: bikeImages.royalenfieldclassic,
    type: 'Gear',
    specs: { cc: '350cc', transmission: 'Manual' },
    price: { hour: 120, day: 1800, week: 10000, month: 6999, quarterly: 35000, yearly: 288000 },
    minBookingDur: { hour: 10, day: 1 },
    kmLimit: { hour: 10, day: 150, week: 900, month: 3000 },
    excessKmCharge: 8,
    deposit: 2500,
    availability: 'Coming Soon',
  },
  {
    id: 3,
    name: 'BMW G310 R',
    images: bikeImages.bmwg310r,
    type: 'Superbike',
    specs: { cc: '313cc', transmission: 'Manual' },
    price: { hour: 160, day: 1890, week: 13200, month: 6999, quarterly: 35000, yearly: 681600 },
    minBookingDur: { hour: 10, day: 1 },
    kmLimit: { hour: 10, day: 200, week: 1200, month: 4000 },
    excessKmCharge: 12,
    deposit: 3000,
    availability: 'Coming Soon',
  },
  {
    id: 4,
    name: 'TVS Jupiter 125',
    images: bikeImages.tvsjupiter125,
    type: 'Scooter',
    specs: { cc: '125cc', transmission: 'Automatic' },
    price: { hour: 40, day: 443, week: 3100, month: 6999, quarterly: 35000, yearly: 159600 },
    minBookingDur: { hour: 10, day: 1 },
    kmLimit: { hour: 10, day: 100, week: 600, month: 2000 },
    excessKmCharge: 4,
    deposit: 1000,
    availability: 'Coming Soon',
  },
  {
    id: 5,
    name: 'Yamaha MT-15',
    images: bikeImages.yamahamt15,
    type: 'Gear',
    specs: { cc: '155cc', transmission: 'Manual' },
    price: { hour: 40, day: 443, week: 3100, month: 6999, quarterly: 35000, yearly: 159600 },
    minBookingDur: { hour: 10, day: 1 },
    kmLimit: { hour: 10, day: 150, week: 900, month: 3000 },
    excessKmCharge: 6,
    deposit: 2000,
    availability: 'Coming Soon',
  },
];


export const faqData: FAQItem[] = [
  {
    question: 'What documents are required?',
    answer: 'You will need a valid driving license, and a government-issued ID proof (like Aadhaar card, Voter ID, or Passport). For international visitors, a valid international driving permit is required.'
  },
  {
    question: 'How is the deposit handled?',
    answer: 'A refundable security deposit is collected at the time of pickup. The amount varies depending on the bike model. It will be refunded to your original payment method within 5-7 business days after the bike is returned in good condition.'
  },
  {
    question: 'Can I extend my booking?',
    answer: 'Yes, you can extend your booking subject to availability. Please contact our support team at least 4 hours before your scheduled drop-off time. Extension charges will be applicable as per the standard rates.'
  },
  {
    question: 'Are helmets included?',
    answer: 'Yes, one helmet is provided complimentary with every booking. A second helmet can be availed for a nominal fee. We strongly advise all riders to wear a helmet for their safety.'
  },
  {
    question: 'What if a bike breaks down?',
    answer: 'We provide 24/7 roadside assistance. In the unfortunate event of a breakdown, please contact our support helpline immediately. We will arrange for assistance or a replacement vehicle at the earliest.'
  },
  {
    question: 'How do refunds work?',
    answer: 'For cancellations made up to 24 hours before pickup, a full refund is provided. For cancellations within 24 hours, a cancellation fee may apply. The refund for the security deposit is processed after the trip ends and the bike is inspected.'
  }
];

export const cities: City[] = [
  // Karnataka Cities (30)
  { name: 'Bangalore North', image: '' },
  { name: 'Bangalore South', image: '' },
  { name: 'Bangalore West', image: '' },
  { name: 'Bangalore East', image: '' },
  { name: 'Bangalore Central', image: '' },
  { name: 'Bangalore Airport', image: '' },
  { name: 'Mysore', image: 'https://source.unsplash.com/200x200/?Mysore' },
  { name: 'Mangalore', image: 'https://source.unsplash.com/200x200/?Mangalore' },
  { name: 'Hubli-Dharwad', image: 'https://source.unsplash.com/200x200/?Hubli' },
  { name: 'Gulbarga', image: 'https://source.unsplash.com/200x200/?Gulbarga' },
  { name: 'Davanagere', image: 'https://source.unsplash.com/200x200/?Davanagere' },
  { name: 'Belagavi', image: 'https://source.unsplash.com/200x200/?Belagavi' },
  { name: 'Bellary', image: 'https://source.unsplash.com/200x200/?Bellary' },
  { name: 'Tumkur', image: 'https://source.unsplash.com/200x200/?Tumkur' },
  { name: 'Bijapur', image: 'https://source.unsplash.com/200x200/?Bijapur' },
  { name: 'Shimoga', image: 'https://source.unsplash.com/200x200/?Shimoga' },
  { name: 'Raichur', image: 'https://source.unsplash.com/200x200/?Raichur' },
  { name: 'Bidar', image: 'https://source.unsplash.com/200x200/?Bidar' },
  { name: 'Hospet', image: 'https://source.unsplash.com/200x200/?Hospet' },
  { name: 'Gadag-Betageri', image: 'https://source.unsplash.com/200x200/?Gadag' },
  { name: 'Chitradurga', image: 'https://source.unsplash.com/200x200/?Chitradurga' },
  { name: 'Kolar', image: 'https://source.unsplash.com/200x200/?Kolar' },
  { name: 'Mandya', image: 'https://source.unsplash.com/200x200/?Mandya' },
  { name: 'Hassan', image: 'https://source.unsplash.com/200x200/?Hassan' },
  { name: 'Karwar', image: 'https://source.unsplash.com/200x200/?Karwar' },
  { name: 'Udupi', image: 'https://source.unsplash.com/200x200/?Udupi' },
  { name: 'Bagalkot', image: 'https://source.unsplash.com/200x200/?Bagalkot' },
  { name: 'Chikkaballapur', image: 'https://source.unsplash.com/200x200/?Chikkaballapur' },
  { name: 'Ramanagara', image: 'https://source.unsplash.com/200x200/?Ramanagara' },
  { name: 'Yadgir', image: 'https://source.unsplash.com/200x200/?Yadgir' },
  { name: 'Koppal', image: 'https://source.unsplash.com/200x200/?Koppal' },
  { name: 'Chikmagalur', image: 'https://source.unsplash.com/200x200/?Chikmagalur' },
  { name: 'Coorg', image: 'https://source.unsplash.com/200x200/?Coorg' },
  { name: 'Hampi', image: 'https://source.unsplash.com/200x200/?Hampi' },
  // Other Specified Cities
  { name: 'Agra', image: 'https://source.unsplash.com/200x200/?Agra,India' },
  { name: 'Ahmedabad', image: 'https://source.unsplash.com/200x200/?Ahmedabad' },
  { name: 'Bhubaneswar', image: 'https://source.unsplash.com/200x200/?Bhubaneswar' },
  { name: 'Calicut', image: 'https://source.unsplash.com/200x200/?Calicut,India' },
  { name: 'Chandigarh', image: 'https://source.unsplash.com/200x200/?Chandigarh' },
  { name: 'Cochin', image: 'https://source.unsplash.com/200x200/?Cochin' },
  { name: 'Delhi', image: 'https://source.unsplash.com/200x200/?Delhi,India' },
  { name: 'Gandhinagar', image: 'https://source.unsplash.com/200x200/?Gandhinagar' },
  { name: 'Guntur', image: 'https://source.unsplash.com/200x200/?Guntur' },
  { name: 'Gurugram', image: 'https://source.unsplash.com/200x200/?Gurugram' },
  { name: 'Guwahati', image: 'https://source.unsplash.com/200x200/?Guwahati' },
  { name: 'Hyderabad', image: 'https://source.unsplash.com/200x200/?Hyderabad,India' },
  { name: 'Chennai', image: 'https://source.unsplash.com/200x200/?Chennai' },
  { name: 'Mumbai', image: 'https://source.unsplash.com/200x200/?Mumbai' },
];

export const offersData: Offer[] = [
  {
    id: 'o1',
    title: 'Flat 20% off on Gear Bikes (2+ days)',
    type: 'seasonal',
    code: 'GEAR20',
    discountPercent: 20,
    validityDate: '2025-11-30',
    applicableCities: ['Bangalore', 'Chennai'],
    minBooking: '2 days',
    imagePlaceholder: 'https://picsum.photos/seed/offer1/600/400',
    descriptionBullets: ['Minimum booking of 48 hours required.', 'Applicable on Royal Enfield, Yamaha, and BMW models.', 'Cannot be combined with other offers.'],
    endsIn: 30,
    status: 'Active',
    usageLimitPerUser: 1,
    totalUses: 112,
  },
  {
    id: 'o_welcome10',
    title: 'Welcome Offer — 10% off',
    type: 'first',
    code: 'WELCOME10',
    discountPercent: 10,
    validityDate: '2025-12-31',
    applicableCities: ['All'],
    minBooking: '₹500',
    imagePlaceholder: 'https://picsum.photos/seed/offer_welcome10/600/400',
    descriptionBullets: ['Valid for new users.', 'Get 10% off on your first booking.', 'No maximum discount limit.'],
    status: 'Active',
    usageLimitPerUser: 1,
    totalUses: 0,
  },
  {
    id: 'o2',
    title: 'First Ride Special — ₹250 off',
    type: 'first',
    code: 'WELCOME250',
    flatAmount: 250,
    validityDate: '2025-12-31',
    applicableCities: ['All'],
    minBooking: '₹1000',
    imagePlaceholder: 'https://picsum.photos/seed/offer2/600/400',
    descriptionBullets: ['Valid only for first-time users.', 'Minimum booking value of ₹1000.', 'Applicable on all bike models.'],
    status: 'Active',
    usageLimitPerUser: 1,
    totalUses: 258,
  },
  {
    id: 'o3',
    title: 'App Exclusive — 10% off',
    type: 'app',
    code: null,
    discountPercent: 10,
    validityDate: 'Ongoing',
    autoApplied: true,
    applicableCities: ['All'],
    imagePlaceholder: 'https://picsum.photos/seed/offer3/600/400',
    descriptionBullets: ['Offer automatically applied on app bookings.', 'Maximum discount of ₹150.', 'Valid on all bookings made via the RoAd RoBo’s app.'],
    status: 'Active',
    usageLimitPerUser: 99,
    totalUses: 1045,
  },
  {
    id: 'o4',
    title: 'Weekend Saver — Free Helmet + Insurance',
    type: 'seasonal',
    code: 'WKNDSAFE',
    flatAmount: 0,
    validityDate: 'Recurring (weekends)',
    applicableCities: ['Bangalore'],
    imagePlaceholder: 'https://picsum.photos/seed/offer4/600/400',
    descriptionBullets: ['Get a complimentary second helmet and basic insurance.', 'Valid for bookings on Saturday & Sunday.', 'Applicable only in Bangalore.'],
    endsIn: 2,
    status: 'Active',
    usageLimitPerUser: 1,
    totalUses: 76,
  },
  {
    id: 'o5',
    title: 'Refer & Earn — ₹200 each',
    type: 'referral',
    code: null,
    flatAmount: 200,
    validityDate: 'Ongoing',
    applicableCities: ['All'],
    imagePlaceholder: 'https://picsum.photos/seed/offer5/600/400',
    descriptionBullets: ['Share your referral code with friends.', 'You both get ₹200 in your wallet after their first ride.', 'No limit on referrals.'],
    status: 'Disabled',
    usageLimitPerUser: 99,
    totalUses: 310,
  },
  {
    id: 'o6',
    title: 'Corporate Monthly Plan',
    type: 'corporate',
    code: null,
    validityDate: 'Ongoing',
    applicableCities: ['All'],
    imagePlaceholder: 'https://picsum.photos/seed/offer6/600/400',
    descriptionBullets: ['Special discounted rates for businesses.', 'Flexible monthly plans.', 'Contact our sales team for a custom quote.'],
    status: 'Active',
    usageLimitPerUser: 99,
    totalUses: 45,
  },
  {
    id: 'o7',
    title: 'Festive Ride Sale — Up to 25% Off',
    type: 'seasonal',
    code: 'FEST25',
    discountPercent: 25,
    validityDate: '2025-11-15',
    applicableCities: ['All'],
    imagePlaceholder: 'https://picsum.photos/seed/offer7/600/400',
    descriptionBullets: ['Offer valid during the festive season.', 'Discount varies by bike model.', 'Check bike details for exact discount.'],
    endsIn: 15,
    status: 'Active',
    usageLimitPerUser: 1,
    totalUses: 189,
  },
  {
    id: 'o8',
    title: 'Electric Bike Week — 15% off EVs',
    type: 'seasonal',
    code: 'ECO15',
    discountPercent: 15,
    applicableCities: ['All'],
    validityDate: '2025-10-31',
    imagePlaceholder: 'https://picsum.photos/seed/offer8/600/400',
    descriptionBullets: ['Promoting green rides!', 'Flat 15% off on all electric bikes.', 'Help us build a sustainable future.'],
    endsIn: 20,
    status: 'Active',
    usageLimitPerUser: 1,
    totalUses: 98,
  },
];

export const caseStudies: CaseStudy[] = [
  {
    id: 'cs1',
    partnerName: 'Bangalore Bike Bros',
    metric: '+40%',
    metricLabel: 'Monthly Revenue',
    quote: 'Partnering with RoAd RoBo’s was the best decision for our business. Our fleet utilization has never been higher.',
    image: 'https://picsum.photos/seed/partner_cs1/400/400',
  },
  {
    id: 'cs2',
    partnerName: 'Chennai Moto Hub',
    metric: '2.5x',
    metricLabel: 'Booking Growth in 6 months',
    quote: 'The technology and marketing support are top-notch. We can focus on what we do best: maintaining our bikes.',
    image: 'https://picsum.photos/seed/partner_cs2/400/400',
  },
  {
    id: 'cs3',
    partnerName: 'Hyderabad Wheels',
    metric: '95%',
    metricLabel: 'Fleet Utilization',
    quote: 'Consistent bookings and fast payouts have transformed our operations. The partner dashboard is incredibly easy to use.',
    image: 'https://picsum.photos/seed/partner_cs3/400/400',
  },
];

export const partnerFaqs: PartnerFAQ[] = [
  {
    question: 'How long does the onboarding process take?',
    answer: 'Once your application is submitted and documents are verified, the entire onboarding process typically takes 5-7 business days. This includes a quality check of your fleet and integration with our platform.',
  },
  {
    question: 'How and when do I get paid?',
    answer: 'We process partner payouts on a weekly basis. Earnings are transferred directly to your registered bank account. You can track all your earnings and payout statements in the partner dashboard.',
  },
  {
    question: 'What kind of support can I expect?',
    answer: 'You will have a dedicated Partner Success Manager to assist you. Additionally, our 24/7 support team is available for any operational queries, and our tech team provides support for platform-related issues.',
  },
  {
    question: 'What happens if a customer damages a bike?',
    answer: 'Our comprehensive damage policy covers such incidents. We handle the customer-side process, including collecting damage fees. Repair costs are assessed transparently, and we work with you to get the bike back on the road quickly.',
  },
];

export const adminRoles: { [key: string]: Role } = {
  superAdmin: { id: 'super_admin', name: 'Super Admin', permissions: ['*'] },
  generalManager: { id: 'generalmanager', name: 'General Manager', permissions: ['view_dashboard', 'manage_fleet', 'manage_users'] },
  serviceManager: { id: 'servicemanager', name: 'Service Manager', permissions: ['view_dashboard', 'manage_service'] },
  contentEditor: { id: 'content_editor', name: 'Content Editor', permissions: ['edit_content', 'edit_settings'] },
  supportStaff: { id: 'staff', name: 'Support Staff', permissions: ['view_bookings'] },
};

// Staff accounts live only in Supabase (admin_users). Nothing is built in.
export const initialAdminUsers: AdminUser[] = [];

export const initialEmployees: Employee[] = [
  { id: 'e1', name: 'Rohan Sharma', email: 'rohan.s@roadrobos.com', role: 'Operations', status: 'Active' },
  { id: 'e2', name: 'Priya Verma', email: 'priya.v@roadrobos.com', role: 'Support', status: 'Active' },
  { id: 'e3', name: 'Amit Kumar', email: 'amit.k@roadrobos.com', role: 'Marketing', status: 'Inactive' },
  { id: 'e4', name: 'Sunita Menon', email: 'sunita.m@roadrobos.com', role: 'Tech', status: 'Active' },
  { id: 'e5', name: 'Chris Evans', email: 'chris.e@roadrobos.com', role: 'Operations', status: 'Active' },
];

export const pickupLocations: PickupLocation[] = [
  { name: 'Babusapalya', status: 'Live' },
  { name: 'Shivajinagar', status: 'Live' },
  { name: 'Jayanagar', status: 'Upcoming' },
  { name: 'Koramangala', status: 'Upcoming' },
  { name: 'Ejipura', status: 'Under Construction' },
  { name: 'Kanakapura Road', status: 'Under Construction' },
];

export const enquiriesData: Enquiry[] = [
  { id: 'enq1', name: 'Ravi Kumar', email: 'ravi.k@example.com', phone: '9876543210', message: 'I am interested in a long-term rental for 3 months. Can you provide a custom quote for a Honda Activa?', city: 'Bangalore', receivedAt: new Date(Date.now() - 1 * 24 * 60 * 60 * 1000).toISOString(), status: 'New' },
  { id: 'enq2', name: 'Anjali Desai', email: 'anjali.d@example.com', phone: '9123456780', message: 'Do you offer any corporate plans for a team of 15 employees for daily commute?', city: 'Pune', receivedAt: new Date(Date.now() - 2 * 24 * 60 * 60 * 1000).toISOString(), status: 'Read' },
  { id: 'enq3', name: 'Sanjay Singh', email: 'sanjay.s@example.com', phone: '9988776655', message: 'I faced an issue with payment. The amount was debited but the booking was not confirmed. Please check.', city: 'Delhi', receivedAt: new Date(Date.now() - 3 * 24 * 60 * 60 * 1000).toISOString(), status: 'Archived' },
];

export const reviewsData: Review[] = [
  {
    id: 'rev1',
    name: 'Aarav Sharma',
    rating: 5,
    text: "Seamless experience! The bike was in great condition and the doorstep delivery was a huge plus. Will definitely rent from RoAd RoBo’s again.",
    status: 'Approved',
    userId: 'user123',
  },
  {
    id: 'rev2',
    name: 'Priya Patel',
    rating: 4,
    text: "Good service and affordable pricing. The app is easy to use. The helmet provided could have been cleaner, but overall a positive experience.",
    status: 'Approved',
    userId: 'user456',
  },
  {
    id: 'rev3',
    name: 'Vikram Singh',
    rating: 5,
    text: "Took a Royal Enfield for a weekend trip. The process was smooth, and the support team was very helpful. Highly recommended for bike rentals in Bangalore.",
    status: 'Approved',
    userId: 'user789',
  },
  {
    id: 'rev4',
    name: 'Neha Reddy',
    rating: 3,
    text: 'The booking was easy, but the pickup was a bit delayed. Bike was good though.',
    status: 'Pending',
    userId: 'user101',
  },
];

export const transactionsData: Transaction[] = [
  { id: 'txn_123abc', bookingId: "RRS-1672531200000", customerName: 'Aarav Sharma', amount: 1800, status: 'Paid', date: new Date(Date.now() - 2 * 24 * 60 * 60 * 1000).toISOString() },
  { id: 'txn_456def', bookingId: "RRS-1672617600000", customerName: 'Priya Patel', amount: 550, status: 'Paid', date: new Date(Date.now() - 1 * 24 * 60 * 60 * 1000).toISOString() },
];

export const initialSiteContent: SiteContent = {
  home: {
    heroTitleTemplate: 'Rent Bikes in [city] — From ₹45/hour',
    heroSubtitle: 'Hourly, daily & monthly rentals. Doorstep pickup, verified bikes & optional insurance.'
  },
  homeSections: {
    valuePropsBadge: "WHY RIDE WITH ROAD ROBO'S",
    valuePropsTitle: 'Tier-1 Two-Wheeler Mobility Experience',
    valuePropsSubtitle: 'Engineered for urban commuters, students, and weekend road trippers with instant digital bookings.',
    valuePropsCards: [
      {
        id: 'rates',
        title: 'Affordable Rates',
        tag: 'Starting ₹25/hr',
        description: 'Transparent hourly, daily, and monthly pricing with zero hidden charges and flexible extensions.'
      },
      {
        id: 'delivery',
        title: 'Doorstep Delivery',
        tag: 'Anywhere in Bangalore',
        description: 'Get your sanitized bike delivered right to your home, office, or airport terminal in minutes.'
      },
      {
        id: 'verified',
        title: 'Verified & Insured',
        tag: '100% Inspected',
        description: 'Every two-wheeler undergoes a 25-point safety inspection with comprehensive insurance included.'
      },
      {
        id: 'support',
        title: '24/7 Road Support',
        tag: 'Round-the-Clock RSA',
        description: 'Ride with total confidence. Instant roadside assistance, free helmet, and live support whenever you need.'
      }
    ],
    showAppPromo: true,
    appPromoBadge: "ROAD ROBO'S MOBILE APP",
    appPromoTitle: 'Book Faster, Unlock Keyless with the RoAd RoBo’s App',
    appPromoSubtitle: 'Experience instant 1-tap bookings, live vehicle telemetry, battery swap locator, and exclusive app-only discounts across Bangalore.',
    playStoreUrl: '',
    appStoreUrl: ''
  },
  hubAddresses: [
    {
      hubName: 'Babusapalya',
      address: '13 & 14, Post, K.R. Puram Hobli, Horamavu Agara, Kalyan Nagar, Bengaluru, Karnataka 560113',
      mapsUrl: 'https://www.google.com/maps?cid=15554281883558881439'
    },
    {
      hubName: 'Shivajinagar',
      address: 'Near Commercial Street & Russell Market, Shivajinagar, Bengaluru, Karnataka 560001',
      mapsUrl: 'https://www.google.com/maps?q=12.9898133,77.6084483&z=17&hl=en'
    },
    {
      hubName: 'Koramangala',
      address: 'No. 42, 100 Feet Road, Koramangala 4th Block, Bengaluru, Karnataka 560034',
      mapsUrl: ''
    },
    {
      hubName: 'Jayanagar',
      address: '4th Block, near Cool Joint & 10th Main, Jayanagar, Bengaluru, Karnataka 560011',
      mapsUrl: ''
    },
    {
      hubName: 'Ejipura',
      address: 'Inner Ring Road, near Embassy GolfLinks (EGL), Ejipura, Bengaluru, Karnataka 560047',
      mapsUrl: ''
    },
    {
      hubName: 'Kanakapura Road',
      address: 'Near Metro Cash & Carry & Judicial Layout, Kanakapura Road, Bengaluru, Karnataka 560062',
      mapsUrl: ''
    }
  ],
  seo: {
    gaMeasurementId: '',
    googleSiteVerification: '',
    bingSiteVerification: '',
    pageOverrides: [],
    redirects: []
  },
  contact: {
    email: 'chris@roadrobos.com',
    phone: '+91-9844991225'
  },
  header: {
    brandName: "RoAd RoBo's",
    brandTagline: 'Smart Rentals',
    ctaLabel: 'Rent Now',
    portalLabel: 'Portal Access',
    showCitySelector: true,
    showPortalAccess: true,
    navLinks: [
      { id: 'fleet', label: 'Fleet', visible: true },
      { id: 'tariff', label: 'Tariff', visible: true },
      { id: 'offers', label: 'Offers', visible: true },
      { id: 'how-it-works', label: 'How It Works', visible: true },
      { id: 'partner', label: 'Partner', visible: true },
      { id: 'contact', label: 'Contact', visible: true }
    ]
  },
  footer: {
    ctaTitle: 'Ready to ride?',
    ctaSubtitle: 'Book in under 60 seconds. No hidden deposits or surge pricing.',
    ctaButtonLabel: 'Explore Bikes',
    brandTagline: 'Ride Smart, Rent Easy',
    description: "RoAd RoBo's offers safe, reliable, and affordable two-wheeler rentals across Bangalore. Ride at your own pace with flexible hourly, daily, and monthly plans.",
    address: '13 & 14, Horamavu Agara Village, Kalyan Nagar, Babusapalya, Bengaluru - 560043',
    copyrightText: "Sebchris Mobility Pvt. Ltd. (RoAd RoBo's). All rights reserved.",
    gstNumber: '29ABRCS0299J1ZH',
    showAdminLinks: true,
    riderLinks: [
      { id: 'fleet', label: 'Browse Fleet', visible: true },
      { id: 'tariff', label: 'Pricing & Tariff', visible: true },
      { id: 'how-it-works', label: 'How It Works', visible: true },
      { id: 'faq', label: 'FAQs', visible: true },
      { id: 'terms', label: 'Rental Terms', visible: true }
    ],
    companyLinks: [
      { id: 'about', label: 'About Us', visible: true },
      { id: 'careers', label: 'Careers', visible: true },
      { id: 'press', label: 'Press & Media', visible: true },
      { id: 'contact', label: 'Contact Us', visible: true }
    ],
    legalLinks: [
      { id: 'privacy', label: 'Privacy', visible: true },
      { id: 'terms', label: 'Terms', visible: true },
      { id: 'cancellation', label: 'Cancellation', visible: true }
    ]
  },
  social: {
    facebook: { url: 'https://facebook.com/roadrobos', enabled: true },
    instagram: { url: 'https://instagram.com/roadrobos', enabled: true },
    youtube: { url: 'https://youtube.com/@roadrobos', enabled: true },
    whatsapp: { url: '', enabled: true }
  }
};

export function mergeSiteContent(raw?: Partial<SiteContent> | null): SiteContent {
  if (!raw) return initialSiteContent;
  return {
    home: { ...initialSiteContent.home, ...(raw.home || {}) },
    homeSections: {
      ...initialSiteContent.homeSections,
      ...(raw.homeSections || {}),
      valuePropsCards: raw.homeSections?.valuePropsCards?.length
        ? raw.homeSections.valuePropsCards
        : initialSiteContent.homeSections.valuePropsCards
    },
    hubAddresses: (() => {
      const saved = raw.hubAddresses || [];
      if (!saved.length) return initialSiteContent.hubAddresses;
      const seen = new Set(saved.map(h => h.hubName.trim().toLowerCase()));
      const missingDefaults = initialSiteContent.hubAddresses.filter(h => !seen.has(h.hubName.trim().toLowerCase()));
      return [...saved, ...missingDefaults];
    })(),
    seo: {
      gaMeasurementId: raw.seo?.gaMeasurementId || '',
      googleSiteVerification: raw.seo?.googleSiteVerification || '',
      bingSiteVerification: raw.seo?.bingSiteVerification || '',
      pageOverrides: raw.seo?.pageOverrides || [],
      redirects: raw.seo?.redirects || [],
    },
    contact: { ...initialSiteContent.contact, ...(raw.contact || {}) },
    header: {
      ...initialSiteContent.header,
      ...(raw.header || {}),
      navLinks: raw.header?.navLinks?.length ? raw.header.navLinks : initialSiteContent.header.navLinks
    },
    footer: {
      ...initialSiteContent.footer,
      ...(raw.footer || {}),
      riderLinks: raw.footer?.riderLinks?.length ? raw.footer.riderLinks : initialSiteContent.footer.riderLinks,
      companyLinks: raw.footer?.companyLinks?.length ? raw.footer.companyLinks : initialSiteContent.footer.companyLinks,
      legalLinks: raw.footer?.legalLinks?.length ? raw.footer.legalLinks : initialSiteContent.footer.legalLinks
    },
    social: {
      facebook: { ...initialSiteContent.social.facebook, ...(raw.social?.facebook || {}) },
      instagram: { ...initialSiteContent.social.instagram, ...(raw.social?.instagram || {}) },
      youtube: { ...initialSiteContent.social.youtube, ...(raw.social?.youtube || {}) },
      whatsapp: { ...initialSiteContent.social.whatsapp, ...(raw.social?.whatsapp || {}) }
    }
  };
}

export function resolveHubLocation(siteContent: SiteContent | undefined, hubName: string): { address: string; mapsUrl: string } {
  const cleanHub = (hubName || '').trim();
  const entry = siteContent?.hubAddresses?.find(
    h => h.hubName.trim().toLowerCase() === cleanHub.toLowerCase()
  );
  const address = entry?.address?.trim() || (cleanHub ? `RoAd RoBo's ${cleanHub}, Bengaluru, Karnataka` : siteContent?.footer?.address || '');
  const mapsUrl = entry?.mapsUrl?.trim() || '';
  return { address, mapsUrl };
}

export function buildHubDirectionsUrl(siteContent: SiteContent | undefined, hubName: string, isIOS: boolean): string {
  const { address, mapsUrl } = resolveHubLocation(siteContent, hubName);
  const coordMatch = /[?&]q=([-+]?\d+(?:\.\d+)?,\s*[-+]?\d+(?:\.\d+)?)/.exec(mapsUrl);
  const target = coordMatch ? coordMatch[1].replace(/\s+/g, '') : address;
  const encoded = encodeURIComponent(target);
  if (isIOS) {
    return `https://maps.apple.com/?daddr=${encoded}&dirflg=d`;
  }
  if (mapsUrl && !coordMatch && /\/maps\/dir\//i.test(mapsUrl)) {
    return mapsUrl;
  }
  return `https://www.google.com/maps/dir/?api=1&destination=${encoded}&travelmode=driving`;
}

export const pressReleases: PressRelease[] = [
  {
    id: 'pr1',
    title: 'RoAd RoBo’s Launches in Chennai and Hyderabad, Expanding its Green Footprint',
    date: '2024-10-15T10:00:00Z',
    summary: 'SebChris Mobility today announced the expansion of its popular electric scooter rental service, RoAd RoBo’s, to two new major metropolitan areas: Chennai and Hyderabad. This move marks a significant step in the company’s mission to provide sustainable last-mile logistics solutions across India.',
    link: '#',
  },
  {
    id: 'pr2',
    title: 'SebChris Mobility Secures Seed Funding to Accelerate EV Adoption in Last-Mile Delivery',
    date: '2024-09-01T09:00:00Z',
    summary: 'The funding will be used to double the fleet size, enhance the proprietary IoT technology for better vehicle management, and expand operations to five more cities by the end of 2025.',
    link: '#',
  },
  {
    id: 'pr3',
    title: 'RoAd RoBo’s Partners with Major Food Delivery Platforms',
    date: '2024-07-20T11:30:00Z',
    summary: 'In a strategic partnership, RoAd RoBo’s will now offer exclusive, highly-subsidized electric scooter rental plans for delivery executives associated with top food delivery aggregators, reducing their operational costs and carbon emissions.',
    link: '#',
  }
];

export const jobOpenings: JobOpening[] = [
  { id: 'job1', title: 'Operations Manager', location: 'Bangalore, IN', type: 'Full-time', department: 'Operations' },
  { id: 'job2', title: 'Customer Support Executive', location: 'Bangalore, IN', type: 'Full-time', department: 'Support' },
  { id: 'job3', title: 'Service Engineer', location: 'Bangalore, IN', type: 'Full-time', department: 'Operations' },
  { id: 'job4', title: 'Digital Marketing Intern', location: 'Bangalore, IN', type: 'Internship', department: 'Marketing' },
];

export const initialApplications: Application[] = [
  {
    id: 'app1',
    job: jobOpenings[2], // Service Engineer
    applicantName: 'Jane Doe',
    applicantEmail: 'jane.doe@example.com',
    applicantPhone: '9876543210',
    resumeFileName: 'JaneDoe_Resume.pdf',
    resumeFileContent: 'data:application/pdf;base64,U2ltdWxhdGVkIFBERiBjb250ZW50', // Simulated base64
    submittedAt: new Date(Date.now() - 2 * 24 * 60 * 60 * 1000).toISOString(),
    status: 'New',
  },
  {
    id: 'app2',
    job: jobOpenings[0], // Operations Manager
    applicantName: 'John Smith',
    applicantEmail: 'john.smith@example.com',
    applicantPhone: '8765432109',
    resumeFileName: 'JSmith_CV.pdf',
    resumeFileContent: 'data:application/pdf;base64,U2ltdWxhdGVkIFBERiBjb250ZW50IDIK', // Simulated base64
    submittedAt: new Date(Date.now() - 5 * 24 * 60 * 60 * 1000).toISOString(),
    status: 'Under Review',
  },
];
// Razorpay Public Key for Frontend Use — loaded from environment variable
export const RAZORPAY_KEY_ID = import.meta.env.VITE_RAZORPAY_KEY_ID || '';