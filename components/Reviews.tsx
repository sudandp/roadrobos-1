import React from 'react';
import { StarIcon } from './icons/Icons';
import Card from './Card';
import { type Review } from '../types';

// Import logos
import ampupLogo from '../src/assets/logos/ampuplogo.png';
import mindmeshLogo from '../src/assets/logos/mindmeshlogo.png';
import zelioLogo from '../src/assets/logos/zeliologo.png';
import flowattLogo from '../src/assets/logos/flowattlogo.webp';
import razorpayLogo from '../src/assets/logos/razorpaylogo.png';
import zomatoLogoLocal from '../src/assets/logos/zomato.png';
import swiggyLogoLocal from '../src/assets/logos/swiggy.png';

// Removed inline SVGs to restore original GitHub logos

interface ReviewsProps {
  reviews: Review[];
}

const riderAvatars = [
  {
    name: 'Aarav Sharma',
    role: 'Tech Consultant & Daily Commuter',
    avatar: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?q=80&w=200&auto=format&fit=crop',
    rating: 5,
    bikeRented: '⚡ Ather 450X Gen 3 (Whitefield Hub)',
    text: "Seamless experience! The bike was fully charged and in top-notch condition. Pickup at the Babusapalya hub took under 2 minutes with digital OTP. Will definitely rent from RoAd RoBo's again."
  },
  {
    name: 'Priya Patel',
    role: 'Product Designer & Weekend Explorer',
    avatar: 'https://images.unsplash.com/photo-1544005313-94ddf0286df2?q=80&w=200&auto=format&fit=crop',
    rating: 5,
    bikeRented: '🛵 Zelio Eeva E (Koramangala Hub)',
    text: "Affordable rates and super transparent pricing with zero hidden fees. The mobile booking experience and key handover was exceptionally smooth. Perfect for navigating Bangalore traffic!"
  },
  {
    name: 'Vikram Singh',
    role: 'Automotive Enthusiast & Touring Rider',
    avatar: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?q=80&w=200&auto=format&fit=crop',
    rating: 5,
    bikeRented: '🏍️ BMW G310 R (Nandi Hills Trip)',
    text: "Took a BMW G310 R for a sunrise ride to Nandi Hills. The bike was fully serviced, helmets were clean, and having 24/7 roadside assistance gave complete peace of mind throughout the highway ride."
  }
];

const Reviews: React.FC<ReviewsProps> = ({ reviews }) => {
  const approvedReviews = reviews.filter(r => r.status === 'Approved');

  const averageRating = approvedReviews.length > 0
    ? (approvedReviews.reduce((sum, r) => sum + r.rating, 0) / approvedReviews.length).toFixed(1)
    : '4.9';

  return (
    <section className="py-24 bg-[#FAF7F2] relative overflow-hidden font-sans">
      {/* Background Glow */}
      <div className="absolute top-1/3 left-1/2 -translate-x-1/2 w-[600px] h-[600px] bg-primary/5 rounded-full blur-3xl pointer-events-none"></div>

      <div className="container mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
        
        {/* Section Heading */}
        <div className="text-center max-w-2xl mx-auto mb-16">
          <div className="inline-flex items-center gap-2 px-3.5 py-1 rounded-full bg-primary/10 text-primary text-xs font-bold mb-3 border border-primary/20 shadow-2xs">
            <span className="w-2 h-2 rounded-full bg-primary animate-ping"></span>
            <span>VERIFIED RIDER TESTIMONIALS</span>
          </div>
          <h2 className="text-2xl sm:text-3xl lg:text-4xl font-extrabold text-[#2A3547] tracking-tight font-heading">
            Trusted by Thousands of Riders
          </h2>
          <div className="mt-3.5 flex items-center justify-center gap-2">
            <div className="flex items-center text-amber-400">
              {[...Array(5)].map((_, i) => (
                <StarIcon key={i} className="h-5 w-5 fill-amber-400 text-amber-400" />
              ))}
            </div>
            <span className="text-sm font-extrabold text-[#2A3547]">{averageRating} / 5.0</span>
            <span className="text-xs text-[#7C8FAC] font-medium">• from 2,400+ verified rentals in Bangalore</span>
          </div>
        </div>

        {/* Testimonial Cards Grid */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 lg:gap-8 mb-20">
          {riderAvatars.map((review, index) => (
            <div
              key={index}
              className="bg-white rounded-3xl p-7 lg:p-8 border border-[#EAEFF4] shadow-[0_8px_30px_rgb(0,0,0,0.04)] hover:shadow-[0_20px_45px_rgba(8,76,62,0.1)] hover:border-emerald-500/30 transition-all duration-300 transform hover:-translate-y-1.5 flex flex-col justify-between relative group"
            >
              {/* Quote icon watermark */}
              <div className="absolute top-6 right-6 text-slate-100 text-5xl font-serif font-black pointer-events-none select-none group-hover:text-emerald-100/50 transition-colors">
                “
              </div>

              <div>
                <div className="flex items-center justify-between mb-4">
                  <div className="flex items-center gap-1 text-amber-400">
                    {[...Array(5)].map((_, i) => (
                      <StarIcon 
                        key={i} 
                        className={`h-4 w-4 ${i < review.rating ? 'fill-amber-400 text-amber-400' : 'text-slate-200'}`} 
                      />
                    ))}
                  </div>
                  <span className="text-[10px] font-extrabold uppercase tracking-wider text-emerald-700 bg-emerald-50 px-2.5 py-0.5 rounded-full border border-emerald-200/60 flex items-center gap-1">
                    <span>✓</span>
                    <span>Verified Trip</span>
                  </span>
                </div>

                <div className="mb-4">
                  <span className="inline-block text-[11px] font-bold text-primary bg-primary/10 px-2.5 py-1 rounded-md">
                    {review.bikeRented}
                  </span>
                </div>

                <p className="text-xs sm:text-sm text-[#475569] leading-relaxed italic mb-6">
                  "{review.text}"
                </p>
              </div>

              {/* Rider Profile Row with Real Portrait Avatar */}
              <div className="flex items-center gap-3.5 pt-4 border-t border-slate-100">
                <div className="relative">
                  <img
                    src={review.avatar}
                    alt={review.name}
                    className="w-11 h-11 rounded-full object-cover border-2 border-emerald-500/40 shadow-xs group-hover:scale-105 transition-transform"
                  />
                  <span className="absolute -bottom-0.5 -right-0.5 w-3.5 h-3.5 bg-emerald-500 border-2 border-white rounded-full flex items-center justify-center text-[7px] text-white font-bold">
                    ✓
                  </span>
                </div>
                <div>
                  <h4 className="text-xs font-bold text-[#2A3547]">{review.name}</h4>
                  <p className="text-[11px] text-[#7C8FAC] font-medium">{review.role}</p>
                </div>
              </div>
            </div>
          ))}
        </div>

        {/* Trust, Security & Partners Bento Box */}
        <div className="max-w-5xl mx-auto">
          <div className="text-center mb-8">
            <h3 className="text-xl font-extrabold text-[#2A3547] font-heading">Peace of Mind, Guaranteed</h3>
            <p className="text-xs text-[#7C8FAC] mt-1 font-medium">Enterprise-grade safety, insured vehicles, and leading infrastructure partners</p>
          </div>

          <Card className="p-0 overflow-hidden border border-[#EAEFF4] shadow-sm rounded-3xl">
            <div className="grid grid-cols-1 lg:grid-cols-12">
              {/* Partners Showcase */}
              <div className="lg:col-span-7 p-8 border-b lg:border-b-0 lg:border-r border-[#EAEFF4] bg-white">
                <span className="text-[11px] font-bold uppercase tracking-wider text-primary block mb-1">Ecosystem Partners</span>
                <h4 className="text-base font-extrabold text-[#2A3547] mb-2">Our Technology & Mobility Network</h4>
                <p className="text-xs text-[#7C8FAC] mb-6 font-medium">Collaborating with top electric charging, hardware, and digital payment providers.</p>

                <div className="flex flex-col items-center gap-5">
                  <div className="w-full flex justify-center p-3.5 rounded-2xl bg-[#F8FAFC] border border-[#EAEFF4]">
                    <img src={ampupLogo} alt="AmpUp Logo" className="h-12 object-contain hover:scale-105 transition-transform duration-200" />
                  </div>

                  <div className="grid grid-cols-3 sm:grid-cols-6 gap-3 w-full items-center">
                    <div className="p-2.5 rounded-xl bg-[#F8FAFC] border border-[#EAEFF4] flex items-center justify-center hover:bg-white transition-colors">
                      <img src={mindmeshLogo} alt="Mindmesh" className="h-6 object-contain" />
                    </div>
                    <div className="p-2.5 rounded-xl bg-[#F8FAFC] border border-[#EAEFF4] flex items-center justify-center hover:bg-white transition-colors">
                      <img src={zelioLogo} alt="Zeelio" className="h-6 object-contain" />
                    </div>
                    <div className="p-2.5 rounded-xl bg-[#F8FAFC] border border-[#EAEFF4] flex items-center justify-center hover:bg-white transition-colors">
                      <img src={flowattLogo} alt="Flowatt" className="h-5 object-contain invert" />
                    </div>
                    <div className="p-2.5 rounded-xl bg-[#F8FAFC] border border-[#EAEFF4] flex items-center justify-center hover:bg-white transition-colors">
                      <img src={razorpayLogo} alt="Razorpay" className="h-5 object-contain" />
                    </div>
                    <div className="p-2.5 rounded-xl bg-[#F8FAFC] border border-[#EAEFF4] flex items-center justify-center hover:bg-white transition-colors">
                      <img src={swiggyLogoLocal} alt="Swiggy" className="h-5 object-contain" />
                    </div>
                    <div className="p-2.5 rounded-xl bg-[#F8FAFC] border border-[#EAEFF4] flex items-center justify-center hover:bg-white transition-colors">
                      <img src={zomatoLogoLocal} alt="Zomato" className="h-5 object-contain" />
                    </div>
                  </div>
                </div>
              </div>

              {/* Safety & Compliance Checklist */}
              <div className="lg:col-span-5 p-8 bg-[#F8FAFC] flex flex-col justify-center">
                <span className="text-[11px] font-bold uppercase tracking-wider text-emerald-600 block mb-1">Rider Security</span>
                <h4 className="text-base font-extrabold text-[#2A3547] mb-5 font-heading">Your Safety is Our Top Priority</h4>
                
                <ul className="space-y-4 text-xs">
                  <li className="flex items-start gap-3">
                    <div className="w-5 h-5 rounded-full bg-emerald-100 text-emerald-600 flex items-center justify-center shrink-0 mt-0.5 font-bold text-[10px]">
                      ✓
                    </div>
                    <div>
                      <strong className="text-[#2A3547] block font-bold">100% KYC Verified Fleet</strong>
                      <span className="text-[#7C8FAC]">Instant digital Aadhaar & DL verification for safe community riders.</span>
                    </div>
                  </li>

                  <li className="flex items-start gap-3">
                    <div className="w-5 h-5 rounded-full bg-emerald-100 text-emerald-600 flex items-center justify-center shrink-0 mt-0.5 font-bold text-[10px]">
                      ✓
                    </div>
                    <div>
                      <strong className="text-[#2A3547] block font-bold">256-Bit Encrypted Payments</strong>
                      <span className="text-[#7C8FAC]">Processed safely through PCI-DSS compliant Razorpay gateway.</span>
                    </div>
                  </li>

                  <li className="flex items-start gap-3">
                    <div className="w-5 h-5 rounded-full bg-emerald-100 text-emerald-600 flex items-center justify-center shrink-0 mt-0.5 font-bold text-[10px]">
                      ✓
                    </div>
                    <div>
                      <strong className="text-[#2A3547] block font-bold">Full Comprehensive Insurance</strong>
                      <span className="text-[#7C8FAC]">Third-party cover and roadside assistance included with every booking.</span>
                    </div>
                  </li>
                </ul>
              </div>
            </div>
          </Card>
        </div>

      </div>
    </section>
  );
};

export default React.memo(Reviews);