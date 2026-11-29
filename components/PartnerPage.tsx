import React, { useState, useCallback, useEffect, useMemo } from 'react';
import { type PartnerApplication, type CaseStudy, type PartnerFAQ } from '../types';
import { cities, caseStudies, partnerFaqs } from '../constants';
import { ArrowRightIcon, ChevronDownIcon, CheckCircleIcon, CpuChipIcon, DocumentDownloadIcon, TrendingUpIcon, SupportIcon } from './icons/Icons';
import Card from './Card';

// --- Analytics Stub ---
const trackEvent = (eventName: string, properties: Record<string, any> = {}) => {
    console.log(`ANALYTICS EVENT: ${eventName}`, properties);
};

const initialFormState: PartnerApplication = {
    partnershipType: '',
    fullName: '',
    businessName: '',
    email: '',
    phone: '',
    city: 'Bangalore',
    locality: '',
    fleetSize: '',
    vehicleTypes: { scooter: false, geared: false, electric: false },
    contactMethod: 'Phone',
    message: '',
};

const PartnerPage: React.FC = () => {
    const [formState, setFormState] = useState<PartnerApplication>(initialFormState);
    const [errors, setErrors] = useState<Partial<Record<keyof PartnerApplication | 'vehicleTypes' | 'terms', string>>>({});
    const [uploadedFiles, setUploadedFiles] = useState<File[]>([]);
    const [termsAccepted, setTermsAccepted] = useState(false);
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [isSuccess, setIsSuccess] = useState(false);
    const [applicationId, setApplicationId] = useState('');

    // -- Calculator State --
    const [calcFleetSize, setCalcFleetSize] = useState(10);
    const [calcUtilization, setCalcUtilization] = useState(70);
    const estimatedEarnings = useMemo(() => {
        const avgDailyRent = 800;
        const revenueShare = 0.85;
        return (calcFleetSize * (calcUtilization / 100) * avgDailyRent * 30 * revenueShare).toLocaleString('en-IN', { style: 'currency', currency: 'INR', minimumFractionDigits: 0 });
    }, [calcFleetSize, calcUtilization]);

    useEffect(() => {
        trackEvent('partner_page_view');
    }, []);

    const handleInputChange = useCallback((e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => {
        const { name, value } = e.target;
        setFormState(prev => ({ ...prev, [name]: value }));
    }, []);

    const handleCheckboxChange = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
        const { name, checked } = e.target;
        setFormState(prev => ({
            ...prev,
            vehicleTypes: { ...prev.vehicleTypes, [name]: checked }
        }));
    }, []);

    const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        if (e.target.files) {
            const files = Array.from(e.target.files);
            // Basic file size check (5MB)
            const validFiles = files.filter((file: File) => file.size <= 5 * 1024 * 1024);
            if (validFiles.length < files.length) {
                alert('Some files were too large (max 5MB) and were not added.');
            }
            setUploadedFiles(prev => [...prev, ...validFiles]);
        }
    };

    const validateForm = (): boolean => {
        const newErrors: typeof errors = {};
        if (!formState.partnershipType) newErrors.partnershipType = 'Please select a partnership type.';
        if (!formState.fullName.trim()) newErrors.fullName = 'Full name is required.';
        if (!formState.email || !/\S+@\S+\.\S+/.test(formState.email)) newErrors.email = 'A valid email is required.';
        if (!formState.phone || !/^\d{10}$/.test(formState.phone)) newErrors.phone = 'A 10-digit phone number is required.';
        if (!formState.city) newErrors.city = 'Please select your city.';
        if (!formState.fleetSize || Number(formState.fleetSize) <= 0) newErrors.fleetSize = 'Please enter a valid fleet size.';
        if (!formState.vehicleTypes.scooter && !formState.vehicleTypes.geared && !formState.vehicleTypes.electric) {
            newErrors.vehicleTypes = 'Please select at least one vehicle type.';
        }
        if (!termsAccepted) newErrors.terms = 'You must agree to the terms.';

        setErrors(newErrors);
        return Object.keys(newErrors).length === 0;
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        trackEvent('partner_apply_click');
        if (!validateForm()) return;

        setIsSubmitting(true);
        // --- API Call Stub ---
        await new Promise(resolve => setTimeout(resolve, 1500));
        const generatedId = `PART-${Math.floor(10000 + Math.random() * 90000)}`;
        setApplicationId(generatedId);
        console.log('SUBMITTING PAYLOAD:', { ...formState, files: uploadedFiles.map(f => f.name) });
        trackEvent('partner_form_submit', { applicationId: generatedId, partnershipType: formState.partnershipType });
        // --- End Stub ---
        setIsSubmitting(false);
        setIsSuccess(true);
    };

    const handleScrollToForm = (e: React.MouseEvent) => {
        e.preventDefault();
        trackEvent('partner_hero_apply_click');
        document.getElementById('partner-form')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    };

    const handleDownloadPartnerPack = async () => {
        trackEvent('partner_pack_download');

        const { jsPDF } = await import('jspdf');
        const { default: autoTable } = await import('jspdf-autotable');

        const doc = new jsPDF();
        const pageHeight = doc.internal.pageSize.height;
        let y = 20;

        // --- Header ---
        doc.setFontSize(22);
        doc.setFont('helvetica', 'bold');
        doc.setTextColor(8, 76, 62); // Primary color
        doc.text("RoAd RoBo's Partner Pack", doc.internal.pageSize.getWidth() / 2, y, { align: 'center' });
        y += 10;
        doc.setFontSize(11);
        doc.setFont('helvetica', 'normal');
        doc.setTextColor(15, 23, 42); // text-body color
        doc.text("Your Guide to Growing Your Fleet Business", doc.internal.pageSize.getWidth() / 2, y, { align: 'center' });
        y += 15;

        const addSection = (title: string, body: string | string[]) => {
            if (y > pageHeight - 40) { // check for page break
                doc.addPage();
                y = 20;
            }
            doc.setFontSize(16);
            doc.setFont('helvetica', 'bold');
            doc.setTextColor(8, 76, 62);
            doc.text(title, 14, y);
            y += 8;

            doc.setFontSize(11);
            doc.setFont('helvetica', 'normal');
            doc.setTextColor(71, 85, 105); // text-muted-color

            const textToRender = Array.isArray(body) ? body.join('\n') : body;
            const splitBody = doc.splitTextToSize(textToRender, 180);
            doc.text(splitBody, 14, y);
            y += splitBody.length * 5 + 5;
        };

        // --- Introduction ---
        addSection("Introduction", "Welcome! This document provides an overview of the RoAd RoBo's partnership program. We're excited to explore how we can grow together. Our mission is to build a reliable and extensive network of rental bikes across India, and our partners are crucial to this vision.");

        // --- Why Partner With Us? ---
        addSection("Why Partner With Us?", [
            "- Reliable Demand: Get a consistent stream of bookings from our large user base.",
            "- Integrated Tech: Use our partner app for seamless fleet management, booking tracking, and analytics.",
            "- Fast Payouts: Receive your earnings on a reliable weekly or bi-weekly schedule.",
            "- Operations Support: Our dedicated team assists with onboarding, training, and day-to-day operational queries."
        ]);

        // --- How It Works ---
        addSection("The Onboarding Process", [
            "1. Apply & Qualify: Submit your application through our website. Our team reviews your profile.",
            "2. Onboard & Integrate: Complete KYC verification, sign our partnership agreement, and list your bikes on our platform.",
            "3. Receive Bookings: Once your fleet is live, you'll start receiving bookings from our customers.",
            "4. Earn & Scale: Manage your bookings, get timely payouts, and scale your business with our support."
        ]);

        // --- Estimated Earnings Table ---
        if (y > pageHeight - 60) {
            doc.addPage();
            y = 20;
        }
        doc.setFontSize(16);
        doc.setFont('helvetica', 'bold');
        doc.setTextColor(8, 76, 62);
        doc.text("Estimated Earnings Potential", 14, y);
        y += 10;
        autoTable(doc, {
            startY: y,
            head: [['Fleet Size', 'Utilization', 'Avg. Daily Rate', 'Estimated Monthly Revenue']],
            body: [
                ['10 Bikes', '70%', '₹800', '₹1,78,500'],
                ['25 Bikes', '75%', '₹800', '₹4,78,125'],
                ['50 Bikes', '80%', '₹800', '₹10,20,000'],
            ],
            theme: 'striped',
            headStyles: { fillColor: [8, 76, 62] },
        });
        y = (doc as any).lastAutoTable.finalY + 10;
        doc.setFontSize(8);
        doc.setTextColor(100);
        doc.text("*Figures are estimates based on an 85% revenue share for partners. Actuals may vary based on location, bike model, and demand.", 14, y);
        y += 15;

        // --- Contact Info ---
        addSection("Next Steps & Contact", "Ready to join? Fill out the application form on our website. If you have any questions, please don't hesitate to reach out to our partnerships team.");

        doc.setFontSize(11);
        doc.setFont('helvetica', 'bold');
        doc.setTextColor(71, 85, 105);
        doc.text("Email: partners@roadrobos.com", 14, y);
        y += 6;
        doc.text("Phone: +91-9844991225", 14, y);

        doc.save('RoAd_RoBos_Partner_Pack.pdf');
    };

    const [showHeroText, setShowHeroText] = useState(true);
    const [userInteracted, setUserInteracted] = useState(false);

    useEffect(() => {
        const timer = setTimeout(() => {
            if (!userInteracted) {
                setShowHeroText(false);
            }
        }, 4500);
        return () => clearTimeout(timer);
    }, [userInteracted]);

    return (
        <div className="bg-white">
            {/* Hero with Riding Illusion Animation & Disappearing Text */}
            <section
                onMouseEnter={() => setShowHeroText(true)}
                onMouseMove={() => setShowHeroText(true)}
                className="relative min-h-[480px] md:min-h-[520px] flex items-center justify-center text-white py-20 overflow-hidden group"
            >
                {/* Animated Moving Background with Riding Illusion */}
                <div
                    className="absolute inset-0 bg-cover bg-center animate-riding-motion"
                    style={{
                        backgroundImage: "url('https://images.unsplash.com/photo-1568772585407-9361f9bf3a87?q=80&w=1920&auto=format&fit=crop')"
                    }}
                />

                {/* Speed Wind Flow Layer */}
                <div className="absolute inset-0 bg-gradient-to-r from-transparent via-white/5 to-transparent animate-wind-flow pointer-events-none"></div>

                {/* Dynamic Contrast Overlay */}
                <div
                    className={`absolute inset-0 bg-gradient-to-t from-black/90 via-black/75 to-black/60 transition-opacity duration-1000 ${
                        showHeroText ? 'opacity-100' : 'opacity-20'
                    }`}
                />

                {/* Hero Text Content */}
                <div
                    className={`relative z-10 container mx-auto px-4 sm:px-6 lg:px-8 text-center transition-all duration-700 transform ${
                        showHeroText ? 'opacity-100 translate-y-0 scale-100 pointer-events-auto' : 'opacity-0 -translate-y-4 scale-95 pointer-events-none'
                    }`}
                >
                    <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-black/60 backdrop-blur-md text-emerald-400 border border-emerald-400/40 text-xs font-black uppercase tracking-widest mb-4 shadow-lg">
                        <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse shadow-[0_0_8px_#34d399]"></span>
                        <span className="text-white font-extrabold tracking-wider">EV & TWO-WHEELER FLEET PARTNERSHIP</span>
                    </div>

                    <h1 className="text-3xl sm:text-4xl md:text-5xl lg:text-6xl font-heading font-black uppercase tracking-widest text-white drop-shadow-[0_4px_12px_rgba(0,0,0,0.8)] leading-tight">
                        Become a RoAd RoBo’s Partner
                    </h1>
                    <p className="mt-4 text-base sm:text-lg md:text-xl text-white font-medium max-w-3xl mx-auto leading-relaxed drop-shadow-[0_2px_8px_rgba(0,0,0,0.8)]">
                        Grow your fleet, earn steady revenue. We provide bookings, IoT telematics tech & marketing — you provide bikes and local hub operations.
                    </p>
                    <div className="mt-8 flex flex-col sm:flex-row justify-center items-center gap-4">
                        <a
                            href="#partner-form"
                            onClick={handleScrollToForm}
                            className="bg-accent-warm hover:bg-[#ff5722] text-white font-bold py-3.5 px-8 rounded-xl text-base shadow-lg hover:shadow-orange-500/25 transition-all transform hover:-translate-y-0.5 active:translate-y-0"
                        >
                            Apply Now
                        </a>
                        <button
                            onClick={handleDownloadPartnerPack}
                            className="border-2 border-white/80 hover:border-white text-white font-semibold py-3.5 px-8 rounded-xl text-base bg-white/10 hover:bg-white/20 backdrop-blur-md transition-all flex items-center gap-2 transform hover:-translate-y-0.5"
                        >
                            <DocumentDownloadIcon className="w-5 h-5" />
                            <span>Download Partner Pack</span>
                        </button>
                    </div>
                </div>

                {/* Corner Toggle Pill — top-right so it never collides with the value cards overlapping the hero's bottom */}
                <div className="absolute top-4 right-4 z-20">
                    <button
                        onClick={() => {
                            setUserInteracted(true);
                            setShowHeroText(prev => !prev);
                        }}
                        className="px-3.5 py-1.5 rounded-full bg-black/60 hover:bg-black/80 backdrop-blur-md border border-white/20 text-[11px] font-bold text-white shadow-lg transition-all flex items-center gap-1.5 hover:scale-105"
                    >
                        <span>{showHeroText ? '🏍️ View Full Bike' : '📄 Show Info'}</span>
                    </button>
                </div>
            </section>

            <main className="py-16 md:py-24 bg-accent">
                <div className="container mx-auto px-4 sm:px-6 lg:px-8">
                    {/* Value Props */}
                    <section aria-label="Why partner with RoAd RoBo's" className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5 lg:gap-6 -mt-28 relative z-20">
                        {[
                            {
                                icon: <TrendingUpIcon className="h-6 w-6" />,
                                title: 'Reliable Demand',
                                stat: 'Steady booking flow',
                                desc: 'Your bikes go live on our booking platform and get a steady stream of riders across Bangalore.',
                            },
                            {
                                icon: <CpuChipIcon className="h-6 w-6" />,
                                title: 'Integrated Tech',
                                stat: 'IoT + partner app',
                                desc: 'Track every bike, booking and rupee in real time with telematics and fleet analytics.',
                            },
                            {
                                icon: <span className="text-xl font-black leading-none" aria-hidden="true">₹</span>,
                                title: 'Fast Payouts',
                                stat: '85% revenue share',
                                desc: 'Earnings settled to your bank account on a weekly or bi-weekly schedule — no chasing.',
                            },
                            {
                                icon: <SupportIcon className="h-6 w-6" />,
                                title: 'Operations Support',
                                stat: 'Dedicated partner team',
                                desc: 'Onboarding, training and day-to-day help so your hub runs smoothly from the start.',
                            },
                        ].map(prop => (
                            <article
                                key={prop.title}
                                className="group relative bg-white p-6 rounded-2xl border border-slate-100 shadow-[0_10px_30px_-12px_rgba(4,36,28,0.18)] hover:shadow-[0_20px_40px_-12px_rgba(4,36,28,0.28)] hover:-translate-y-1 hover:border-emerald-200 transition-all duration-300 overflow-hidden"
                            >
                                {/* Accent bar that grows on hover */}
                                <span className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-primary to-emerald-400 scale-x-0 group-hover:scale-x-100 origin-left transition-transform duration-300" aria-hidden="true" />
                                <div className="flex items-center justify-center h-12 w-12 rounded-xl bg-emerald-50 text-primary ring-1 ring-emerald-100 group-hover:bg-primary group-hover:text-white group-hover:ring-primary transition-colors duration-300">
                                    {prop.icon}
                                </div>
                                <h3 className="mt-5 text-lg font-bold text-slate-900 tracking-tight">{prop.title}</h3>
                                <p className="mt-1 text-sm font-bold text-emerald-600">{prop.stat}</p>
                                <p className="mt-2.5 text-sm text-slate-600 leading-relaxed">{prop.desc}</p>
                            </article>
                        ))}
                    </section>

                    <div className="lg:grid lg:grid-cols-3 lg:gap-12 mt-20">
                        {/* Main Content */}
                        <div className="lg:col-span-2 space-y-20">
                            {/* How It Works */}
                            <section>
                                <h2 className="text-2xl md:text-3xl font-heading font-extrabold uppercase tracking-widest text-center mb-12">How Partnership Works</h2>
                                <div className="grid grid-cols-1 md:grid-cols-4 gap-8 text-center">
                                    {[
                                        { title: 'Apply & Qualify', desc: 'Submit your application. Our team reviews your profile.' },
                                        { title: 'Onboard & Integrate', desc: 'Complete KYC, sign agreement, and list your bikes.' },
                                        { title: 'Receive Bookings', desc: 'Go live on our platform and get instant bookings.' },
                                        { title: 'Earn & Scale', desc: 'Get weekly payouts and grow your business with us.' }
                                    ].map((step, i) => (
                                        <div key={step.title} className="relative">
                                            <div className="flex items-center justify-center h-16 w-16 mx-auto bg-secondary text-white rounded-full text-2xl font-bold">
                                                {i + 1}
                                            </div>
                                            <h3 className="text-base font-heading font-extrabold uppercase tracking-widest mt-4">{step.title}</h3>
                                            <p className="text-sm text-gray-600 mt-1">{step.desc}</p>
                                        </div>
                                    ))}
                                </div>
                            </section>

                            {/* Earnings Calculator */}
                            <section className="bg-white p-8 rounded-xl shadow-subtle">
                                <h2 className="text-2xl font-heading font-extrabold uppercase tracking-widest text-center mb-6">Estimate Your Earnings</h2>
                                <div className="grid grid-cols-1 md:grid-cols-2 gap-6 items-center">
                                    <div className="space-y-4">
                                        <div>
                                            <label htmlFor="calc-fleet-size" className="block text-sm font-medium text-gray-700">Your Fleet Size</label>
                                            <input type="range" id="calc-fleet-size" min="1" max="100" value={calcFleetSize} onChange={e => setCalcFleetSize(Number(e.target.value))} className="w-full h-2 bg-gray-200 rounded-lg appearance-none cursor-pointer" />
                                            <div className="text-center font-bold mt-1">{calcFleetSize} bikes</div>
                                        </div>
                                        <div>
                                            <label htmlFor="calc-utilization" className="block text-sm font-medium text-gray-700">Estimated Utilization</label>
                                            <input type="range" id="calc-utilization" min="10" max="95" step="5" value={calcUtilization} onChange={e => setCalcUtilization(Number(e.target.value))} className="w-full h-2 bg-gray-200 rounded-lg appearance-none cursor-pointer" />
                                            <div className="text-center font-bold mt-1">{calcUtilization}%</div>
                                        </div>
                                    </div>
                                    <div className="text-center bg-primary/10 p-6 rounded-lg">
                                        <p className="text-sm font-semibold uppercase tracking-wider text-primary">Estimated Monthly Earnings</p>
                                        <p className="text-4xl font-bold text-primary mt-2">{estimatedEarnings}</p>
                                        <p className="text-xs text-gray-500 mt-2">*This is an estimate. Actual earnings may vary.</p>
                                    </div>
                                </div>
                            </section>
                        </div>

                        {/* Onboarding Form */}
                        <aside id="partner-form" className="lg:sticky top-24 h-fit mt-16 lg:mt-0">
                            <Card className="p-0">
                                <form onSubmit={handleSubmit} noValidate className="space-y-4">
                                    <div className="p-6">
                                        <h3 className="text-xl font-heading font-extrabold uppercase tracking-widest text-center">Let's Get Started!</h3>
                                        <p className="text-center text-sm text-gray-600 pb-2">Fill out the form to begin your partnership journey.</p>
                                    </div>
                                    <div className="px-6 space-y-4">
                                        <div>
                                            <select name="partnershipType" value={formState.partnershipType} onChange={handleInputChange} className={`w-full p-3 bg-white border rounded-lg focus:outline-none focus:ring-2 focus:ring-secondary/50 focus:border-input-focus ${errors.partnershipType ? 'border-error' : 'border-input'}`}>
                                                <option value="" disabled>Select Partnership Type</option>
                                                <option>Fleet Owner</option>
                                                <option>Dealer</option>
                                                <option>Service Center</option>
                                                <option>Corporate</option>
                                                <option>Other</option>
                                            </select>
                                            {errors.partnershipType && <p className="text-error text-xs mt-1">{errors.partnershipType}</p>}
                                        </div>

                                        <div>
                                            <input type="text" name="fullName" placeholder="Full Name" value={formState.fullName} onChange={handleInputChange} className={`w-full p-3 bg-white border rounded-lg focus:outline-none focus:ring-2 focus:ring-secondary/50 focus:border-input-focus ${errors.fullName ? 'border-error' : 'border-input'}`} />
                                            {errors.fullName && <p className="text-error text-xs mt-1">{errors.fullName}</p>}
                                        </div>

                                        <div>
                                            <input type="email" name="email" placeholder="Email Address" value={formState.email} onChange={handleInputChange} className={`w-full p-3 bg-white border rounded-lg focus:outline-none focus:ring-2 focus:ring-secondary/50 focus:border-input-focus ${errors.email ? 'border-error' : 'border-input'}`} />
                                            {errors.email && <p className="text-error text-xs mt-1">{errors.email}</p>}
                                        </div>

                                        <div>
                                            <input type="tel" name="phone" placeholder="10-digit Phone Number" value={formState.phone} onChange={handleInputChange} className={`w-full p-3 bg-white border rounded-lg focus:outline-none focus:ring-2 focus:ring-secondary/50 focus:border-input-focus ${errors.phone ? 'border-error' : 'border-input'}`} />
                                            {errors.phone && <p className="text-error text-xs mt-1">{errors.phone}</p>}
                                        </div>

                                        <div className="grid grid-cols-2 gap-4">
                                            <div>
                                                <select name="city" value={formState.city} onChange={handleInputChange} className={`w-full p-3 bg-white border rounded-lg focus:outline-none focus:ring-2 focus:ring-secondary/50 focus:border-input-focus ${errors.city ? 'border-error' : 'border-input'}`}>
                                                    {cities.slice(0, 5).map(c => <option key={c.name} value={c.name}>{c.name}</option>)}
                                                </select>
                                                {errors.city && <p className="text-error text-xs mt-1">{errors.city}</p>}
                                            </div>
                                            <div>
                                                <input type="number" name="fleetSize" placeholder="Fleet Size" value={formState.fleetSize} onChange={handleInputChange} className={`w-full p-3 bg-white border rounded-lg focus:outline-none focus:ring-2 focus:ring-secondary/50 focus:border-input-focus ${errors.fleetSize ? 'border-error' : 'border-input'}`} />
                                                {errors.fleetSize && <p className="text-error text-xs mt-1">{errors.fleetSize}</p>}
                                            </div>
                                        </div>

                                        <div>
                                            <p className="text-sm font-medium text-gray-700 mb-2">Primary Vehicle Types</p>
                                            <div className="flex flex-wrap gap-4">
                                                {Object.keys(formState.vehicleTypes).map(type => (
                                                    <label key={type} className="flex items-center">
                                                        <input type="checkbox" name={type} checked={formState.vehicleTypes[type as keyof typeof formState.vehicleTypes]} onChange={handleCheckboxChange} className="h-4 w-4 focus:ring-secondary border-gray-300 rounded" />
                                                        <span className="ml-2 text-sm text-gray-700 capitalize">{type}</span>
                                                    </label>
                                                ))}
                                            </div>
                                            {errors.vehicleTypes && <p className="text-error text-xs mt-1">{errors.vehicleTypes}</p>}
                                        </div>

                                        <div className="flex items-start pt-2">
                                            <input id="terms" type="checkbox" checked={termsAccepted} onChange={() => setTermsAccepted(p => !p)} className={`mt-1 h-4 w-4 focus:ring-secondary border-gray-300 rounded ${errors.terms ? 'border-error' : ''}`} />
                                            <div className="ml-3 text-sm">
                                                <label htmlFor="terms" className="text-gray-700">I agree to the <a href="#" className="font-semibold text-primary hover:underline">Partner Terms</a></label>
                                                {errors.terms && <p className="text-error text-xs">{errors.terms}</p>}
                                            </div>
                                        </div>
                                    </div>

                                    <div className="p-6 bg-gray-50/50 rounded-b-card mt-4">
                                        <button type="submit" disabled={isSubmitting} className="w-full bg-secondary text-white font-bold py-3 rounded-lg hover:bg-opacity-90 transition-all disabled:opacity-50">
                                            {isSubmitting ? 'Submitting...' : 'Submit Application'}
                                        </button>
                                    </div>
                                </form>
                            </Card>
                        </aside>
                    </div>

                    {/* Case Studies */}
                    <section className="mt-20">
                        <h2 className="text-2xl md:text-3xl font-heading font-extrabold uppercase tracking-widest text-center mb-12">Success Stories from Our Partners</h2>
                        <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
                            {caseStudies.map(cs => (
                                <div key={cs.id} className="bg-white rounded-xl shadow-subtle p-6 text-center">
                                    <img src={cs.image} alt={cs.partnerName} className="w-24 h-24 rounded-full mx-auto object-cover border-4 border-white shadow-md -mt-12" />
                                    <p className="text-4xl font-bold text-secondary mt-4">{cs.metric}</p>
                                    <p className="text-sm font-semibold text-gray-600">{cs.metricLabel}</p>
                                    <blockquote className="text-gray-700 mt-4 italic">"{cs.quote}"</blockquote>
                                    <p className="font-bold mt-4">- {cs.partnerName}</p>
                                </div>
                            ))}
                        </div>
                    </section>

                    {/* FAQs */}
                    <section className="mt-20 max-w-4xl mx-auto">
                        <h2 className="text-2xl md:text-3xl font-heading font-extrabold uppercase tracking-widest text-center mb-12">Frequently Asked Questions</h2>
                        <div className="space-y-3">
                            {partnerFaqs.map(faq => (
                                <details key={faq.question} className="bg-white p-4 rounded-lg shadow-sm group">
                                    <summary className="flex justify-between items-center font-medium cursor-pointer list-none">
                                        <span>{faq.question}</span>
                                        <ChevronDownIcon className="h-5 w-5 text-gray-500 transition-transform duration-300 group-open:rotate-180" />
                                    </summary>
                                    <div className="text-gray-600 mt-3 text-sm">{faq.answer}</div>
                                </details>
                            ))}
                        </div>
                    </section>
                </div>
            </main>

            {/* Success Modal */}
            {isSuccess && (
                <div className="fixed inset-0 bg-black/60 z-[70] flex items-center justify-center p-4">
                    <div className="bg-white rounded-xl shadow-lg w-full max-w-md text-center p-8">
                        <CheckCircleIcon className="w-16 h-16 text-secondary mx-auto" />
                        <h2 className="text-xl font-heading font-extrabold uppercase tracking-widest mt-4">Application Received!</h2>
                        <p className="text-gray-600 mt-2">Our Partnerships team will contact you within 48 hours.</p>
                        <div className="mt-4 bg-accent p-3 rounded-lg">
                            <p className="text-sm uppercase tracking-wider">Application ID</p>
                            <p className="text-xl font-mono font-bold tracking-widest">{applicationId}</p>
                        </div>
                        <button onClick={() => { setIsSuccess(false); setFormState(initialFormState); setTermsAccepted(false); }} className="mt-6 w-full bg-primary text-white font-semibold py-2.5 rounded-lg hover:bg-opacity-90">
                            Close
                        </button>
                    </div>
                </div>
            )}
        </div>
    );
};

export default PartnerPage;