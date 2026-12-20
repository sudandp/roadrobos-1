export type SeoSegment = 'ev' | 'petrol' | 'delivery' | 'duration' | 'corporate' | 'location' | 'guide';

export interface SeoPageConfig {
  path: string;
  title: string;
  description: string;
  h1: string;
  badge: string;
  intro: string;
  segment: SeoSegment;
  filterType?: 'Electric' | 'Petrol' | 'Scooter';
  areaName?: string;
  hubName?: string;
  isPhysicalHub?: boolean;
  sections?: { heading: string; body: string }[];
  highlights: string[];
  faqs: { q: string; a: string }[];
  isDelivery?: boolean;
}

export const SERVICE_SEO_PAGES: SeoPageConfig[] = [
  {
    path: '/electric-bike-rental-bangalore',
    title: "Electric Bike & EV Scooter Rental in Bangalore | RoAd RoBo's",
    description: 'Rent EV bikes and electric scooters in Bangalore with flexible hourly, daily, weekly, and monthly plans. Zero fuel cost and doorstep/hub pickup across Bengaluru.',
    h1: 'Electric Bike & EV Scooter Rental in Bangalore',
    badge: 'EV & ELECTRIC MOBILITY',
    intro: 'Save on daily fuel costs with verified electric scooters across Bengaluru. Ideal for office commutes, college rides, and full-day city errands.',
    segment: 'ev',
    filterType: 'Electric',
    highlights: ['Zero petrol expense & low running cost', 'Flexible hourly, daily, weekly & monthly plans', 'Pickup from Babusapalya, Shivajinagar & Bangalore hubs'],
    faqs: [
      { q: 'How much does it cost to rent an EV bike in Bangalore?', a: 'Hourly, daily, weekly, and monthly EV scooter plans start from ₹45/hour with transparent pricing shown upfront before booking.' },
      { q: 'Do I need a driving licence for low-speed electric scooters?', a: 'Low-speed electric scooters do not require a driving licence — valid Aadhaar and PAN verification is sufficient.' },
    ],
  },
  {
    path: '/petrol-bike-rental-bangalore',
    title: "Petrol Bike & Scooter Rental in Bangalore | RoAd RoBo's",
    description: 'Rent petrol bikes and scooters in Bangalore including Activa, Jupiter, Royal Enfield, and Yamaha models on daily, weekly, and monthly plans.',
    h1: 'Petrol Bike & Scooter Rental in Bangalore',
    badge: 'PETROL TWO-WHEELERS',
    intro: 'Long-range petrol scooters and motorcycles across Bengaluru for highway commutes, weekend rides, and heavy daily travel.',
    segment: 'petrol',
    filterType: 'Petrol',
    highlights: ['Activa, Jupiter, MT-15, Classic 350 & BMW G 310 R', '25-point safety inspection before every handover', 'Free helmet included with every rental'],
    faqs: [
      { q: 'What documents are needed for petrol bike rental in Bangalore?', a: 'You need a valid Driving Licence, Aadhaar Card, and PAN Card for all petrol scooters and motorcycles.' },
      { q: 'Can I book a petrol bike for a week or a full month?', a: 'Yes, you can switch between hourly, daily, weekly, and monthly rates right from the booking calculator.' },
    ],
  },
  {
    path: '/scooter-rental-bangalore',
    title: "Scooter & Scooty Rental in Bangalore | RoAd RoBo's",
    description: 'Easy-to-ride EV and petrol scooters on rent in Bangalore. Book Activa, Jupiter, Ather 450X, or Zelio Eeva E online in under 2 minutes.',
    h1: 'Scooter & Scooty Rental in Bangalore',
    badge: 'CITY SCOOTERS',
    intro: 'Automatic EV and petrol scooters ready for quick pickup across Bengaluru neighborhoods — comfortable for daily traffic and errands.',
    segment: 'ev',
    filterType: 'Scooter',
    highlights: ['EV & petrol automatic scooters', 'Sanitized & serviced before pickup', 'Instant digital KYC & booking'],
    faqs: [
      { q: 'Which scooters are available on rent in Bengaluru?', a: 'We offer Zelio Eeva E, Ather 450X, Honda Activa 6G, and TVS Jupiter 125 across our Bangalore pickup hubs.' },
    ],
  },
  {
    path: '/delivery-bike-rental-bangalore',
    title: "Delivery Bike Rental in Bangalore for Gig Riders | RoAd RoBo's",
    description: 'Affordable weekly and monthly EV & petrol delivery bike rentals in Bangalore for food, grocery, and last-mile delivery riders.',
    h1: 'Delivery Bike Rental in Bangalore',
    badge: 'DELIVERY RIDER PLANS',
    intro: 'High-uptime EV and petrol two-wheelers built for last-mile delivery riders in Bengaluru, with transparent weekly and monthly pricing.',
    segment: 'delivery',
    isDelivery: true,
    highlights: ['Weekly & monthly plans tailored for gig riders', 'Low-cost EV options to maximize daily earnings', 'Quick pickup in Babusapalya, Shivajinagar & Bengaluru hubs'],
    faqs: [
      { q: 'Can gig workers rent EV bikes on a weekly or monthly basis?', a: 'Yes, our weekly and monthly plans let delivery partners keep the same vehicle continuously with predictable fixed costs.' },
    ],
  },
  {
    path: '/swiggy-delivery-bike-rental',
    title: "Bike Rental for Swiggy Delivery Riders in Bangalore | RoAd RoBo's",
    description: 'Looking for a rental bike for Swiggy delivery in Bangalore? Book affordable EV scooters and petrol bikes on weekly and monthly plans.',
    h1: 'Bike Rental for Swiggy Delivery Partners in Bangalore',
    badge: 'FOOD DELIVERY MOBILITY',
    intro: 'Reliable EV and petrol two-wheelers in Bengaluru suited for food delivery shifts with low running costs and roadside support.',
    segment: 'delivery',
    isDelivery: true,
    highlights: ['Zero-fuel EV scooters & fuel-efficient petrol bikes', 'Weekly & monthly rider-friendly pricing', '24/7 roadside assistance across Bengaluru'],
    faqs: [
      { q: 'Which bike is best for Swiggy delivery shifts in Bangalore?', a: 'Electric scooters like Zelio Eeva E and Ather 450X cut fuel expenses, while Honda Activa and TVS Jupiter suit longer multi-zone shifts.' },
    ],
  },
  {
    path: '/zomato-delivery-bike-rental',
    title: "Bike Rental for Zomato Delivery Riders in Bangalore | RoAd RoBo's",
    description: 'Rent EV or petrol bikes for Zomato delivery in Bengaluru. Weekly and monthly plans with fast pickup from Babusapalya, Shivajinagar & nearby hubs.',
    h1: 'Bike Rental for Zomato Delivery Partners in Bangalore',
    badge: 'DELIVERY RIDER FLEET',
    intro: 'Start riding immediately with inspected EV scooters and petrol two-wheelers designed for high-uptime Bengaluru delivery routes.',
    segment: 'delivery',
    isDelivery: true,
    highlights: ['Instant online booking & digital verification', 'EV & petrol options available', 'Transparent weekly and monthly tariffs'],
    faqs: [
      { q: 'How quickly can I pick up a bike for delivery work?', a: 'Complete your booking online in minutes and pick up your verified bike from your selected Bengaluru hub.' },
    ],
  },
  {
    path: '/zepto-delivery-bike-rental',
    title: "Bike Rental for Zepto Delivery Riders in Bangalore | RoAd RoBo's",
    description: 'Affordable EV and petrol bikes on rent for Zepto quick-commerce delivery riders in Bangalore with weekly and monthly plans.',
    h1: 'Bike Rental for Zepto Delivery Partners in Bangalore',
    badge: 'QUICK-COMMERCE MOBILITY',
    intro: 'Nimble EV and petrol scooters ideal for 10-minute dark-store delivery loops across Bengaluru.',
    segment: 'delivery',
    isDelivery: true,
    highlights: ['Compact EV scooters for tight Bengaluru streets', 'Predictable weekly & monthly rates', 'Serviced fleet with roadside backup'],
    faqs: [
      { q: 'Are electric scooters good for quick-commerce dark-store shifts?', a: 'Yes, EV scooters have instant torque, minimal maintenance, and eliminate daily petrol expenses.' },
    ],
  },
  {
    path: '/blinkit-delivery-bike-rental',
    title: "Bike Rental for Blinkit Delivery Riders in Bangalore | RoAd RoBo's",
    description: 'Rent electric scooters and petrol bikes for Blinkit delivery in Bangalore. Flexible weekly & monthly rentals from local Bengaluru hubs.',
    h1: 'Bike Rental for Blinkit Delivery Partners in Bangalore',
    badge: 'LAST-MILE DELIVERY',
    intro: 'Dependable EV and petrol two-wheelers across Bengaluru for grocery and instant-delivery partners.',
    segment: 'delivery',
    isDelivery: true,
    highlights: ['Weekly & monthly subscription-style pricing', 'Babusapalya, Shivajinagar & South/East Bangalore hubs', 'Helmet included with every booking'],
    faqs: [
      { q: 'Can I extend my weekly rental if needed?', a: 'Yes, contact your pickup hub or book your next weekly/monthly cycle online without hassle.' },
    ],
  },
  {
    path: '/instamart-delivery-bike-rental',
    title: "Bike Rental for Instamart Delivery Riders in Bangalore | RoAd RoBo's",
    description: 'Rent EV scooters and petrol bikes for Instamart grocery delivery in Bangalore. Flexible weekly and monthly rental plans.',
    h1: 'Bike Rental for Instamart Delivery Partners in Bangalore',
    badge: 'QUICK-COMMERCE DELIVERY',
    intro: 'High-efficiency EV and petrol two-wheelers across Bengaluru hubs for instant grocery delivery riders.',
    segment: 'delivery',
    isDelivery: true,
    highlights: ['Zero-fuel EV scooters & reliable petrol scooters', 'Weekly & monthly rider plans', 'Pickup from Babusapalya, Shivajinagar & Bengaluru hubs'],
    faqs: [
      { q: 'Are EV scooters suitable for Instamart shifts?', a: 'Yes, electric scooters cut daily fuel spending and require minimal upkeep for frequent short-distance trips.' },
    ],
  },
  {
    path: '/amazon-delivery-bike-rental',
    title: "Bike Rental for Amazon Delivery Riders in Bangalore | RoAd RoBo's",
    description: 'Affordable EV and petrol two-wheeler rentals for e-commerce parcel and Amazon Flex delivery riders in Bangalore.',
    h1: 'Bike Rental for Amazon Delivery Partners in Bangalore',
    badge: 'E-COMMERCE PARCEL DELIVERY',
    intro: 'Dependable EV scooters and petrol bikes in Bengaluru suited for parcel and last-mile e-commerce deliveries.',
    segment: 'delivery',
    isDelivery: true,
    highlights: ['Comfortable seating & cargo-friendly scooters', 'Weekly & monthly fixed pricing', '24/7 roadside assistance included'],
    faqs: [
      { q: 'Which bikes work best for parcel delivery in Bangalore?', a: 'Scooters like Honda Activa, TVS Jupiter, and Zelio Eeva E offer flat footboards ideal for parcel bags.' },
    ],
  },
  {
    path: '/flipkart-delivery-bike-rental',
    title: "Bike Rental for Flipkart Delivery Riders in Bangalore | RoAd RoBo's",
    description: 'Rent EV or petrol bikes for Flipkart last-mile delivery in Bangalore with weekly and monthly plans across Bengaluru hubs.',
    h1: 'Bike Rental for Flipkart Delivery Partners in Bangalore',
    badge: 'LAST-MILE E-COMMERCE',
    intro: 'Reliable, serviced two-wheelers on weekly and monthly plans for e-commerce and grocery delivery riders in Bengaluru.',
    segment: 'delivery',
    isDelivery: true,
    highlights: ['EV & petrol scooters with flat floorboard space', 'Predictable weekly & monthly rates', 'Fast online booking & KYC verification'],
    faqs: [
      { q: 'Do I get a helmet with my rental bike?', a: 'Yes, every RoAd RoBo’s rental includes a sanitized helmet at no extra charge.' },
    ],
  },
  {
    path: '/monthly-bike-rental-bangalore',
    title: "Monthly Bike Rental & Subscription in Bangalore | RoAd RoBo's",
    description: 'Best monthly bike rental in Bangalore for commuters, students, and delivery riders. Save up to 40% compared to daily rates on EV and petrol bikes.',
    h1: 'Monthly Bike Rental in Bangalore',
    badge: 'LONG-TERM & SUBSCRIPTION',
    intro: 'Skip the EMI and maintenance headaches with a 30-day EV or petrol bike subscription across Bengaluru.',
    segment: 'duration',
    highlights: ['Lowest per-day cost with 30-day pricing', 'Routine servicing & support included', 'Ideal for commuters, students & gig workers'],
    faqs: [
      { q: 'What is included in a monthly bike rental?', a: 'Your monthly plan covers vehicle usage, scheduled maintenance, comprehensive insurance, and 24/7 roadside assistance.' },
    ],
  },
  {
    path: '/weekly-bike-rental-bangalore',
    title: "Weekly Bike Rental in Bangalore | RoAd RoBo's",
    description: 'Flexible 7-day weekly bike and scooter rentals in Bangalore. Ideal for short work stays, delivery trials, and weekly commuters.',
    h1: 'Weekly Bike Rental in Bangalore',
    badge: '7-DAY FLEXIBLE PLANS',
    intro: 'Rent an EV scooter or petrol bike for a full week in Bengaluru with discounted 7-day pricing.',
    segment: 'duration',
    highlights: ['Discounted 7-day rates vs daily rentals', 'Fast online booking & instant confirmation', 'Pickup across Bengaluru hubs'],
    faqs: [
      { q: 'Can I upgrade from a weekly plan to a monthly plan?', a: 'Yes, you can easily book monthly extensions at discounted long-term rates.' },
    ],
  },
  {
    path: '/daily-bike-rental-bangalore',
    title: "Daily & Hourly Bike Rental in Bangalore | RoAd RoBo's",
    description: 'Rent a bike in Bangalore by the hour or day starting ₹45/hour. Instant pickup across Babusapalya, Shivajinagar, and Bengaluru hubs.',
    h1: 'Daily & Hourly Bike Rental in Bangalore',
    badge: 'HOURLY & DAILY RIDES',
    intro: 'Need a bike for a few hours, a client meeting, or a weekend trip? Book hourly or 24-hour rentals in Bengaluru instantly.',
    segment: 'duration',
    highlights: ['Starts from ₹45/hour with clear daily caps', 'No surge pricing', 'Free helmet included'],
    faqs: [
      { q: 'Is there a minimum booking duration?', a: 'You can book for as little as 1 hour or choose 24-hour daily packages.' },
    ],
  },
  {
    path: '/corporate-bike-rental-bangalore',
    title: "Corporate & Delivery Fleet Bike Rental in Bangalore | RoAd RoBo's",
    description: 'Dedicated EV and petrol two-wheeler fleet rentals for businesses, last-mile logistics, and corporate teams in Bangalore.',
    h1: 'Corporate & Delivery Fleet Rental in Bangalore',
    badge: 'B2B & FLEET MOBILITY',
    intro: 'Scale your Bengaluru last-mile delivery or field-sales operations with dedicated multi-bike EV and petrol fleets.',
    segment: 'corporate',
    highlights: ['Bulk EV & petrol fleet deployment in Bengaluru', 'GST invoicing & centralized fleet maintenance', 'Dedicated account & service hub support'],
    faqs: [
      { q: 'Do you provide GST invoices for corporate fleet rentals?', a: 'Yes, all corporate and business rentals include GST-compliant invoices.' },
    ],
  },
];

const BANGALORE_AREAS: { slug: string; name: string; hubName: string; isPhysicalHub: boolean; nearbyNote: string }[] = [
  { slug: 'babusapalya', name: 'Babusapalya', hubName: 'Babusapalya', isPhysicalHub: true, nearbyNote: 'Verified physical pickup hub at 13 & 14, Post, K.R. Puram Hobli, Horamavu Agara, Kalyan Nagar, Bengaluru 560113.' },
  { slug: 'shivajinagar', name: 'Shivajinagar', hubName: 'Shivajinagar', isPhysicalHub: true, nearbyNote: 'Verified physical pickup hub near Commercial Street & Russell Market, Shivajinagar, Bengaluru 560001.' },
  { slug: 'koramangala', name: 'Koramangala', hubName: 'Koramangala', isPhysicalHub: false, nearbyNote: 'Service coverage area in South-East Bengaluru with nearby hub pickup & doorstep coordination.' },
  { slug: 'jayanagar', name: 'Jayanagar', hubName: 'Jayanagar', isPhysicalHub: false, nearbyNote: 'Service coverage area for South Bengaluru riders around Jayanagar 4th Block.' },
  { slug: 'ejipura', name: 'Ejipura', hubName: 'Ejipura', isPhysicalHub: false, nearbyNote: 'Service coverage area for Inner Ring Road, Ejipura, and Embassy GolfLinks commuters.' },
  { slug: 'kanakapura-road', name: 'Kanakapura Road', hubName: 'Kanakapura Road', isPhysicalHub: false, nearbyNote: 'Service coverage area for South Bengaluru & Yelachenahalli Metro commuters along Kanakapura Road.' },
  { slug: 'kr-puram', name: 'KR Puram', hubName: 'Babusapalya', isPhysicalHub: false, nearbyNote: 'Service coverage area minutes from our physical Babusapalya / K.R. Puram Hobli hub.' },
  { slug: 'kalyan-nagar', name: 'Kalyan Nagar', hubName: 'Babusapalya', isPhysicalHub: false, nearbyNote: 'Service coverage area directly adjacent to our physical Babusapalya hub (560113).' },
  { slug: 'whitefield', name: 'Whitefield', hubName: 'Babusapalya', isPhysicalHub: false, nearbyNote: 'Service coverage area for ITPL, Whitefield commuters, and east Bengaluru delivery riders via our Babusapalya hub.' },
  { slug: 'marathahalli', name: 'Marathahalli', hubName: 'Shivajinagar', isPhysicalHub: false, nearbyNote: 'Service coverage area for Outer Ring Road & Marathahalli commuters.' },
  { slug: 'indiranagar', name: 'Indiranagar', hubName: 'Shivajinagar', isPhysicalHub: false, nearbyNote: 'Service coverage area served by our nearby physical Shivajinagar hub.' },
  { slug: 'hsr-layout', name: 'HSR Layout', hubName: 'Shivajinagar', isPhysicalHub: false, nearbyNote: 'Service coverage area for HSR Layout Sectors 1–7 commuters and delivery riders.' },
  { slug: 'btm-layout', name: 'BTM Layout', hubName: 'Shivajinagar', isPhysicalHub: false, nearbyNote: 'Service coverage area for BTM 1st & 2nd Stage students, professionals, and riders.' },
  { slug: 'electronic-city', name: 'Electronic City', hubName: 'Shivajinagar', isPhysicalHub: false, nearbyNote: 'Service coverage area for Electronic City Phase 1 & 2 weekly and monthly riders.' },
  { slug: 'hebbal', name: 'Hebbal', hubName: 'Babusapalya', isPhysicalHub: false, nearbyNote: 'Service coverage area for North Bengaluru & Hebbal Ring Road via our Babusapalya hub.' },
  { slug: 'yelahanka', name: 'Yelahanka', hubName: 'Babusapalya', isPhysicalHub: false, nearbyNote: 'Service coverage area for North Bengaluru & Yelahanka commuters via our Babusapalya hub.' },
  { slug: 'bellandur', name: 'Bellandur', hubName: 'Shivajinagar', isPhysicalHub: false, nearbyNote: 'Service coverage area for Bellandur & ORR tech-park riders.' },
  { slug: 'mahadevapura', name: 'Mahadevapura', hubName: 'Babusapalya', isPhysicalHub: false, nearbyNote: 'Service coverage area for Mahadevapura & Bagmane tech corridor commuters.' },
  { slug: 'cv-raman-nagar', name: 'CV Raman Nagar', hubName: 'Shivajinagar', isPhysicalHub: false, nearbyNote: 'Service coverage area for CV Raman Nagar & DRDO township commuters.' },
  { slug: 'mg-road', name: 'MG Road', hubName: 'Shivajinagar', isPhysicalHub: false, nearbyNote: 'Service coverage area 5 minutes from our physical Shivajinagar pickup hub.' },
  { slug: 'silk-board', name: 'Silk Board', hubName: 'Shivajinagar', isPhysicalHub: false, nearbyNote: 'Service coverage area for Silk Board Junction & Hosur Road daily riders.' },
  { slug: 'bommanahalli', name: 'Bommanahalli', hubName: 'Shivajinagar', isPhysicalHub: false, nearbyNote: 'Service coverage area for Bommanahalli & Hongasandra commuters and delivery riders.' },
  { slug: 'banashankari', name: 'Banashankari', hubName: 'Shivajinagar', isPhysicalHub: false, nearbyNote: 'Service coverage area for Banashankari 2nd & 3rd Stage riders.' },
  { slug: 'hoodi', name: 'Hoodi', hubName: 'Babusapalya', isPhysicalHub: false, nearbyNote: 'Service coverage area for Hoodi Junction & Graphite India commuters via our Babusapalya hub.' },
  { slug: 'brookefield', name: 'Brookefield', hubName: 'Babusapalya', isPhysicalHub: false, nearbyNote: 'Service coverage area for Brookefield & AECS Layout commuters via our Babusapalya hub.' },
];

export const LOCATION_SEO_PAGES: SeoPageConfig[] = BANGALORE_AREAS.map(area => ({
  path: `/bike-rental/${area.slug}`,
  title: `Bike Rental in ${area.name}, Bangalore | EV & Petrol Bikes — RoAd RoBo's`,
  description: `Rent EV scooters and petrol bikes in ${area.name}, Bengaluru from ₹45/hour. ${area.isPhysicalHub ? 'Direct physical hub pickup' : `Served via ${area.hubName} hub`} with daily, weekly & monthly plans.`,
  h1: `Bike Rental in ${area.name}, Bangalore`,
  badge: area.isPhysicalHub ? `PHYSICAL HUB · ${area.name.toUpperCase()}` : `COVERAGE AREA · ${area.name.toUpperCase()}`,
  intro: `${area.nearbyNote} Book electric scooters or petrol bikes online in minutes with transparent hourly, daily, weekly, and monthly pricing.`,
  segment: 'location',
  areaName: area.name,
  hubName: area.hubName,
  isPhysicalHub: area.isPhysicalHub,
  highlights: [
    area.isPhysicalHub
      ? `Physical RoAd RoBo's branch in ${area.name}, Bengaluru`
      : `Service coverage area — vehicle pickup from our ${area.hubName} physical hub`,
    'EV scooters & petrol bikes inspected before every ride',
    'Daily, weekly & monthly plans for commuters and delivery riders',
  ],
  faqs: [
    {
      q: `Where can I pick up a rental bike for ${area.name}, Bangalore?`,
      a: area.isPhysicalHub
        ? `Pick up directly at our physical ${area.name} hub in Bengaluru after completing your online booking.`
        : `${area.name} is a service coverage area; your booked bike is picked up from our nearest physical hub (${area.hubName}).`,
    },
    {
      q: `Are both EV and petrol bikes available for ${area.name} riders?`,
      a: `Yes, choose between electric scooters (Zelio Eeva E, Ather 450X) and petrol models (Activa, Jupiter, Classic 350, MT-15) based on live availability.`,
    },
  ],
}));

export const GUIDE_SEO_PAGES: SeoPageConfig[] = [
  {
    path: '/guides/ev-vs-petrol-rental-bikes-bangalore',
    title: "EV vs Petrol Rental Bikes in Bangalore — Cost Guide | RoAd RoBo's",
    description: 'Compare electric scooters vs petrol rental bikes in Bangalore on monthly rent, fuel/charging cost, licence rules, and range.',
    h1: 'EV vs Petrol Rental Bikes in Bangalore: Complete Cost Comparison',
    badge: 'AEO COMPARISON GUIDE',
    intro: 'A factual breakdown of electric scooters (Zelio Eeva E, Ather 450X) versus petrol two-wheelers (Activa, Jupiter, Classic 350) in Bengaluru.',
    segment: 'guide',
    sections: [
      { heading: 'Running Cost: Charging vs Petrol', body: 'Electric scooters eliminate daily petrol expenses (~₹0.25/km home charging vs ~₹2.20+/km petrol at ₹102/L and 45 km/L), making EVs cheaper for high-mileage city commutes and short-loop deliveries.' },
      { heading: 'Range & Highway Travel', body: 'Petrol scooters and motorcycles offer rapid 2-minute refueling and unlimited highway range, making them ideal for long multi-zone commutes or weekend trips.' },
    ],
    highlights: ['Side-by-side live fleet pricing below', 'No driving licence required for low-speed EVs', 'Petrol bikes suit 100+ km/day highway routes'],
    faqs: [{ q: 'Which is cheaper per month in Bangalore: EV or petrol?', a: 'When riding 40+ km/day, EV scooters generally have lower total monthly cost (rent + charging) than petrol bikes (rent + fuel).' }],
  },
  {
    path: '/guides/monthly-bike-rental-cost-bangalore',
    title: "Monthly Bike Rental Cost in Bangalore (2026 Guide) | RoAd RoBo's",
    description: 'Understand hourly, daily, weekly, and monthly bike rental pricing in Bangalore with transparent deposits and zero hidden fees.',
    h1: 'Monthly Bike Rental Cost in Bangalore: Pricing & Breakdown',
    badge: 'PRICING GUIDE',
    intro: 'How two-wheeler rental pricing works in Bengaluru across hourly, daily, weekly, and 30-day monthly plans.',
    segment: 'guide',
    sections: [
      { heading: 'Why Monthly Plans Save Money', body: 'Daily rates are priced for short-term flexibility, whereas weekly and 30-day monthly plans reduce your effective per-day cost significantly for regular commuters and delivery riders.' },
      { heading: 'What Is Included', body: 'Every rental includes scheduled maintenance, comprehensive vehicle insurance, a sanitized helmet, and 24/7 roadside assistance.' },
    ],
    highlights: ['Transparent rates starting ₹45/hour', 'Weekly & 30-day monthly discounts', 'Zero surge pricing or hidden fees'],
    faqs: [{ q: 'Is there any hidden charge on monthly rentals?', a: 'No. Your exact rental fare, GST/platform fee (if applicable), and refundable security deposit are displayed upfront before payment.' }],
  },
  {
    path: '/guides/best-bikes-for-delivery-work-bangalore',
    title: "Best Bikes for Delivery Work in Bangalore | RoAd RoBo's",
    description: 'Compare EV scooters and petrol scooters for Swiggy, Zomato, Zepto, Blinkit, Instamart, Amazon, and Flipkart delivery riders in Bengaluru.',
    h1: 'Best Rental Bikes for Delivery Work in Bangalore',
    badge: 'DELIVERY RIDER GUIDE',
    intro: 'Choosing between low-speed EVs, high-performance EVs, and petrol scooters for food, grocery, and parcel deliveries in Bengaluru.',
    segment: 'guide',
    isDelivery: true,
    sections: [
      { heading: 'For Quick-Commerce & Short Loops (Zepto, Blinkit, Instamart)', body: 'Lightweight EV scooters like Zelio Eeva E offer flat floorboard space for delivery bags and zero fuel cost on frequent 2–5 km loops.' },
      { heading: 'For Multi-Zone Food & Parcel Shifts (Swiggy, Zomato, Amazon, Flipkart)', body: 'Ather 450X, Honda Activa 6G, and TVS Jupiter 125 provide higher sustained speed and longer range across large delivery zones.' },
    ],
    highlights: ['Flat floorboard scooters for delivery bags', 'Weekly & monthly rental plans', 'Independent service compatible with major apps'],
    faqs: [{ q: 'Do I need my own helmet for delivery shifts?', a: 'Every RoAd RoBo’s rental includes a free sanitized helmet at pickup.' }],
  },
  {
    path: '/guides/swiggy-zomato-delivery-bike-rental-requirements',
    title: "Swiggy & Zomato Delivery Bike Rental Requirements | RoAd RoBo's",
    description: 'Documents, KYC, age, and vehicle rules for renting a bike in Bangalore for Swiggy and Zomato delivery work.',
    h1: 'Delivery Rider Bike Rental Requirements in Bangalore',
    badge: 'KYC & ELIGIBILITY',
    intro: 'Everything independent delivery riders need to rent an EV or petrol two-wheeler in Bengaluru.',
    segment: 'guide',
    isDelivery: true,
    sections: [
      { heading: 'Required Documents', body: 'All riders must provide valid Aadhaar Card and PAN Card verification. A valid Driving Licence is required for all petrol bikes/scooters and high-speed EVs, while low-speed EVs do not require a DL.' },
      { heading: 'Local Address Proof', body: 'If your Aadhaar address is outside Bengaluru, simply provide your current Bengaluru stay address and local proof (such as a rental agreement or utility bill) during booking.' },
    ],
    highlights: ['100% digital KYC during booking', 'Original Aadhaar & PAN verification at pickup', 'Low-speed EVs available without Driving Licence'],
    faqs: [{ q: 'Can outstation riders rent a delivery bike in Bangalore?', a: 'Yes, just enter your local Bengaluru address and upload a local proof document during checkout.' }],
  },
  {
    path: '/guides/ev-charging-and-operating-costs-bangalore',
    title: "EV Scooter Charging & Operating Costs in Bangalore | RoAd RoBo's",
    description: 'Real-world electricity cost, charging time, and maintenance savings of renting an electric scooter in Bengaluru.',
    h1: 'EV Scooter Charging & Operating Costs in Bangalore',
    badge: 'EV OPERATIONS',
    intro: 'Practical charging tips and cost-per-km math for electric scooter renters in Bengaluru.',
    segment: 'guide',
    sections: [
      { heading: 'Home & Hub Charging Costs', body: 'A typical 2–3 kWh electric scooter battery costs roughly ₹18–₹25 per full charge on residential BESCOM tariffs, delivering ~₹0.25/km running cost.' },
    ],
    highlights: ['Standard 3-pin home socket compatible', 'Zero engine oil or clutch maintenance', 'Calculator available below'],
    faqs: [{ q: 'How long does an EV scooter take to charge?', a: 'Most EV scooters charge from 20% to 100% in 3.5 to 5 hours using a standard household 3-pin plug.' }],
  },
  {
    path: '/guides/delivery-rider-earnings-and-rental-expenses',
    title: "Delivery Rider Earnings vs Bike Rental Expenses | RoAd RoBo's",
    description: 'Estimate your net weekly take-home as a delivery rider in Bangalore after factoring in EV or petrol bike rent and fuel.',
    h1: 'Delivery Rider Earnings & Rental Expense Planning',
    badge: 'RIDER FINANCE',
    intro: 'Use transparent weekly/monthly rental math to compare your expected shift payouts against vehicle rent and fuel/charging costs.',
    segment: 'guide',
    isDelivery: true,
    sections: [
      { heading: 'Controlling Fixed Costs', body: 'Switching from daily rentals to weekly or monthly plans lowers fixed vehicle cost, while EV scooters remove daily petrol price fluctuations.' },
    ],
    highlights: ['Interactive rider estimator below', 'Weekly & monthly fixed tariffs', 'No platform commission deducted by RoAd RoBo’s'],
    faqs: [{ q: 'Does RoAd RoBo’s guarantee delivery app earnings?', a: 'No — delivery earnings depend entirely on your platform, shift hours, and completed orders. Our calculator helps you estimate net take-home from your own expected payouts.' }],
  },
  {
    path: '/guides/bike-rental-documents-and-eligibility-bangalore',
    title: "Bike Rental Documents & Eligibility in Bangalore | RoAd RoBo's",
    description: 'Checklist of documents (Aadhaar, PAN, Driving Licence, Local Proof) required to rent a bike or EV scooter in Bengaluru.',
    h1: 'Bike Rental Documents & Eligibility in Bangalore',
    badge: 'DOCUMENTATION CHECKLIST',
    intro: 'Prepare your Aadhaar, PAN, and Driving Licence (for petrol bikes) for 2-minute digital verification.',
    segment: 'guide',
    sections: [
      { heading: 'Mandatory KYC', body: 'Every booking requires Aadhaar (front & back or e-Aadhaar PDF) and PAN card upload, with originals verified at vehicle handover.' },
    ],
    highlights: ['On-device OCR auto-fills your details', 'Documents encrypted before storage', 'Original IDs verified at hub pickup'],
    faqs: [{ q: 'Why do I need to bring original Aadhaar and PAN at pickup?', a: 'Physical verification of original IDs protects against identity fraud before vehicle handover.' }],
  },
  {
    path: '/guides/bike-rental-insurance-maintenance-rsa-support',
    title: "Bike Rental Insurance, Maintenance & RSA Support | RoAd RoBo's",
    description: 'Learn what insurance, 25-point safety checks, and 24/7 roadside assistance cover when you rent from RoAd RoBo’s in Bangalore.',
    h1: 'Insurance, Maintenance & Roadside Assistance Explained',
    badge: 'SAFETY & SUPPORT',
    intro: 'How RoAd RoBo’s keeps every EV and petrol bike inspected, insured, and supported across Bengaluru.',
    segment: 'guide',
    sections: [
      { heading: '25-Point Inspection & RSA', body: 'Brakes, tyres, lights, battery health, and engine fluids are checked before handover, backed by 24/7 phone & WhatsApp roadside support.' },
    ],
    highlights: ['Comprehensive insurance included', 'Routine servicing covered by RoAd RoBo’s', '24/7 breakdown & RSA support (+91-9844991225)'],
    faqs: [{ q: 'Who pays for regular servicing on monthly rentals?', a: 'Routine scheduled servicing and wear-and-tear maintenance are covered by RoAd RoBo’s.' }],
  },
];

export const ALL_SEO_PAGES: SeoPageConfig[] = [...SERVICE_SEO_PAGES, ...LOCATION_SEO_PAGES, ...GUIDE_SEO_PAGES];

const SEO_MAP = new Map<string, SeoPageConfig>(ALL_SEO_PAGES.map(p => [p.path, p]));

export const getSeoPageByPath = (pathname: string): SeoPageConfig | null => {
  const clean = (pathname || '/').toLowerCase().replace(/\/$/, '') || '/';
  return SEO_MAP.get(clean) || null;
};
