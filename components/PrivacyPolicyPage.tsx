import React from 'react';
import { ShieldCheckIcon, MailIcon, LocationMarkerIcon } from './icons/Icons';

const PrivacyPolicyPage: React.FC = () => {
    const lastUpdated = new Date().toLocaleDateString('en-US', { 
        month: 'long', 
        day: 'numeric', 
        year: 'numeric' 
    });

    return (
        <div className="bg-[#F8FAFC] py-12 md:py-16 min-h-screen">
            <div className="container mx-auto px-4 sm:px-6 lg:px-8 max-w-4xl">
                {/* Header Banner */}
                <div className="bg-white rounded-3xl p-8 md:p-12 border border-[#EAEFF4] shadow-xs mb-10 text-center relative overflow-hidden">
                    <div className="absolute top-0 right-0 w-64 h-64 bg-emerald-500/5 rounded-full blur-3xl pointer-events-none"></div>
                    <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-primary/10 text-primary text-xs font-bold uppercase tracking-wider mb-4">
                        <ShieldCheckIcon className="w-4 h-4" />
                        <span>Legal & Compliance</span>
                    </div>
                    <h1 className="text-3xl md:text-5xl font-extrabold text-[#2A3547] tracking-tight">
                        Privacy <span className="text-primary">Policy</span>
                    </h1>
                    <p className="mt-3 text-sm md:text-base text-slate-500 max-w-2xl mx-auto">
                        RoAd RoBo’s is committed to protecting your privacy and ensuring your personal data is handled responsibly and securely.
                    </p>
                    <div className="mt-4 inline-flex items-center gap-2 text-xs font-medium text-slate-400 bg-slate-50 px-3 py-1 rounded-full border border-slate-100">
                        <span>Last updated: {lastUpdated}</span>
                    </div>
                </div>

                {/* Main Content Sections */}
                <div className="bg-white rounded-3xl p-8 md:p-12 border border-[#EAEFF4] shadow-xs space-y-10 text-slate-700 leading-relaxed text-sm md:text-base">
                    <section className="space-y-3">
                        <h2 className="text-xl md:text-2xl font-bold text-[#2A3547] flex items-center gap-2">
                            <span className="w-7 h-7 rounded-lg bg-primary/10 text-primary text-xs font-black flex items-center justify-center">1</span>
                            Introduction
                        </h2>
                        <p>
                            SebChris Mobility Pvt Ltd. (<strong>"RoAd RoBo’s"</strong>, <strong>"we"</strong>, <strong>"us"</strong>, <strong>"our"</strong>) is committed to protecting your privacy. This Privacy Policy explains how we collect, use, disclose, and safeguard your information when you use our website, mobile application, and bike rental services (collectively, the <strong>"Services"</strong>).
                        </p>
                    </section>

                    <hr className="border-slate-100" />

                    <section className="space-y-4">
                        <h2 className="text-xl md:text-2xl font-bold text-[#2A3547] flex items-center gap-2">
                            <span className="w-7 h-7 rounded-lg bg-primary/10 text-primary text-xs font-black flex items-center justify-center">2</span>
                            Information We Collect
                        </h2>
                        <p>We collect information about you in a variety of ways to provide high-quality and reliable rental services:</p>
                        
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2">
                            <div className="p-4 rounded-2xl bg-[#F8FAFC] border border-slate-100">
                                <h3 className="font-bold text-slate-900 mb-1.5 flex items-center gap-1.5 text-sm">
                                    <span className="text-primary">●</span> Personal Data
                                </h3>
                                <p className="text-xs text-slate-600 leading-normal">
                                    Personally identifiable information, such as your full name, email address, phone number, driving license details, and identity documents voluntarily provided during registration or booking.
                                </p>
                            </div>

                            <div className="p-4 rounded-2xl bg-[#F8FAFC] border border-slate-100">
                                <h3 className="font-bold text-slate-900 mb-1.5 flex items-center gap-1.5 text-sm">
                                    <span className="text-primary">●</span> Financial Data
                                </h3>
                                <p className="text-xs text-slate-600 leading-normal">
                                    Payment details (card types, UPI handles, transaction IDs). We do not store sensitive credit card numbers; all payments are processed securely via RBI-compliant payment gateways.
                                </p>
                            </div>

                            <div className="p-4 rounded-2xl bg-[#F8FAFC] border border-slate-100">
                                <h3 className="font-bold text-slate-900 mb-1.5 flex items-center gap-1.5 text-sm">
                                    <span className="text-primary">●</span> Derivative Data
                                </h3>
                                <p className="text-xs text-slate-600 leading-normal">
                                    Information collected automatically when you visit the platform, such as your IP address, browser type, operating system, access timestamps, and visited pages.
                                </p>
                            </div>

                            <div className="p-4 rounded-2xl bg-[#F8FAFC] border border-slate-100">
                                <h3 className="font-bold text-slate-900 mb-1.5 flex items-center gap-1.5 text-sm">
                                    <span className="text-primary">●</span> Device & Location Data
                                </h3>
                                <p className="text-xs text-slate-600 leading-normal">
                                    Mobile device model, OS version, and geographic location permissions when you search for nearby hub pickup points or vehicle availability.
                                </p>
                            </div>
                        </div>
                    </section>

                    <hr className="border-slate-100" />

                    <section className="space-y-3">
                        <h2 className="text-xl md:text-2xl font-bold text-[#2A3547] flex items-center gap-2">
                            <span className="w-7 h-7 rounded-lg bg-primary/10 text-primary text-xs font-black flex items-center justify-center">3</span>
                            How We Use Your Information
                        </h2>
                        <p>Having accurate information about you permits us to provide a seamless rental experience. We use collected information to:</p>
                        <ul className="space-y-2 text-slate-600 list-disc list-inside ml-2">
                            <li>Create and manage your user account and verify driving eligibility.</li>
                            <li>Process your bike rental reservations, security deposits, and payments.</li>
                            <li>Send instant booking confirmations, trip updates, and invoices.</li>
                            <li>Facilitate doorstep vehicle delivery and pickup coordination.</li>
                            <li>Monitor vehicle health, security, and prevent fraudulent activities.</li>
                            <li>Resolve customer service enquiries and support tickets promptly.</li>
                            <li>Comply with applicable legal, transport, and insurance requirements.</li>
                        </ul>
                    </section>

                    <hr className="border-slate-100" />

                    <section className="space-y-3">
                        <h2 className="text-xl md:text-2xl font-bold text-[#2A3547] flex items-center gap-2">
                            <span className="w-7 h-7 rounded-lg bg-primary/10 text-primary text-xs font-black flex items-center justify-center">4</span>
                            Disclosure of Your Information
                        </h2>
                        <p>We never sell your personal data. We may share information only in specific circumstances:</p>
                        <ul className="space-y-2 text-slate-600 list-disc list-inside ml-2">
                            <li><strong>By Law or to Protect Rights:</strong> If required to respond to legal process, investigate potential violations, or safeguard rights, property, and safety under applicable Indian laws.</li>
                            <li><strong>Authorized Service Providers:</strong> Trusted third parties that perform services on our behalf, including payment processing, SMS notifications, cloud hosting, and roadside assistance partners.</li>
                        </ul>
                    </section>

                    <hr className="border-slate-100" />

                    <section className="space-y-3">
                        <h2 className="text-xl md:text-2xl font-bold text-[#2A3547] flex items-center gap-2">
                            <span className="w-7 h-7 rounded-lg bg-primary/10 text-primary text-xs font-black flex items-center justify-center">5</span>
                            Security of Your Information
                        </h2>
                        <p>
                            We employ administrative, technical, and physical security measures (including SSL encryption and tokenized authentication) to protect your personal information. New identity documents uploaded during booking are encrypted before storage and are available only to authorized staff for verification. While we strive to use commercially acceptable means of protecting your data, please note that no transmission over the internet is completely infallible.
                        </p>
                    </section>

                    <hr className="border-slate-100" />

                    {/* Contact Us Card */}
                    <section className="space-y-4">
                        <h2 className="text-xl md:text-2xl font-bold text-[#2A3547] flex items-center gap-2">
                            <span className="w-7 h-7 rounded-lg bg-primary/10 text-primary text-xs font-black flex items-center justify-center">6</span>
                            Contact & Grievances
                        </h2>
                        <p>If you have any questions, comments, or data privacy requests regarding this Privacy Policy, please reach out to us:</p>
                        
                        <div className="bg-[#04241C] text-slate-300 p-6 md:p-8 rounded-2xl space-y-4">
                            <div className="flex items-center gap-3">
                                <div className="w-8 h-8 rounded-lg bg-emerald-500/20 text-emerald-400 flex items-center justify-center font-bold text-xs">
                                    RR
                                </div>
                                <div>
                                    <h4 className="font-extrabold text-white text-base">SebChris Mobility Pvt. Ltd.</h4>
                                    <p className="text-xs text-emerald-400">RoAd RoBo's Privacy & Compliance Desk</p>
                                </div>
                            </div>

                            <div className="space-y-2 text-xs md:text-sm text-slate-300">
                                <div className="flex items-start gap-2.5">
                                    <LocationMarkerIcon className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                                    <span>13 & 14, Horamavu Agara Village, K.R. Puram Hobli, Kalyan Nagar Post, Bengaluru, Karnataka - 560043</span>
                                </div>
                                <div className="flex items-center gap-2.5">
                                    <MailIcon className="w-4 h-4 text-emerald-400 shrink-0" />
                                    <span>
                                        Email:{' '}
                                        <a href="mailto:privacy@roadrobos.com" className="text-emerald-400 hover:text-emerald-300 underline font-medium">
                                            privacy@roadrobos.com
                                        </a>
                                    </span>
                                </div>
                            </div>
                        </div>
                    </section>
                </div>

                {/* Back to Home Navigation */}
                <div className="mt-8 text-center">
                    <a 
                        href="/" 
                        className="inline-flex items-center gap-2 text-xs md:text-sm font-bold text-primary hover:text-primary-dark transition-colors px-5 py-2.5 rounded-full bg-white border border-[#EAEFF4] shadow-2xs hover:shadow-xs"
                    >
                        <span>← Back to RoAd RoBo's Home</span>
                    </a>
                </div>
            </div>
        </div>
    );
};

export default PrivacyPolicyPage;
