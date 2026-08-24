import React from 'react';
import { FacebookIcon, InstagramIcon, YoutubeIcon } from './icons/Icons';

interface FooterProps {
    onGoToAbout: () => void;
    onGoToTariff: () => void;
    onGoToHowItWorks: () => void;
    onGoToFAQ: () => void;
    onGoToTerms: () => void;
    onGoToPrivacyPolicy: () => void;
    onGoToCancellationPolicy: () => void;
    onGoToContact: () => void;
    onGoToPress: () => void;
    onGoToCareers: () => void;
    onGoToFleet: () => void;
    onGoToLogin?: () => void;
    onGoToManagerLogin?: () => void;
    contactEmail: string;
    contactPhone: string;
}

const Footer: React.FC<FooterProps> = ({ 
    onGoToAbout, onGoToTariff, onGoToHowItWorks, onGoToFAQ, onGoToTerms, onGoToPrivacyPolicy, 
    onGoToCancellationPolicy, onGoToContact, onGoToPress, onGoToCareers, onGoToFleet, 
    onGoToLogin, onGoToManagerLogin, contactEmail, contactPhone 
}) => {
    const handleLink = (e: React.MouseEvent<HTMLAnchorElement>, callback?: () => void) => {
        if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) {
            return;
        }
        e.preventDefault();
        callback?.();
    };

    return (
        <footer className="bg-[#04241C] text-slate-400 pt-20 pb-12 border-t border-emerald-950/60 relative overflow-hidden">
            {/* Ambient Background Glow */}
            <div className="absolute top-0 left-1/4 w-96 h-96 bg-primary/10 rounded-full blur-3xl pointer-events-none"></div>

            <div className="container mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-10 lg:gap-8 pb-16 border-b border-white/10">
                    {/* Brand Column */}
                    <div className="lg:col-span-2 space-y-4">
                        <div className="flex items-center gap-3">
                            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-primary via-emerald-600 to-primary-light flex items-center justify-center shadow-md">
                                <span className="text-white font-black text-base">RR</span>
                            </div>
                            <div>
                                <span className="text-xl font-extrabold text-white tracking-tight block">
                                    RoAd <span className="text-emerald-400">RoBo's</span>
                                </span>
                                <span className="text-[10px] font-bold uppercase tracking-widest text-emerald-300/70">
                                    Ride Smart, Rent Easy
                                </span>
                            </div>
                        </div>

                        <p className="text-xs text-slate-400 leading-relaxed max-w-sm">
                            India's leading smart bike and EV rental ecosystem. Instant online booking, verified sanitized fleet, and seamless doorstep delivery across Bangalore.
                        </p>

                        {/* Social Icons */}
                        <div className="flex space-x-3 pt-2">
                            <a href="#" aria-label="Facebook" className="w-9 h-9 rounded-full bg-white/5 border border-white/10 flex items-center justify-center text-slate-300 hover:text-white hover:bg-white/15 transition-colors">
                                <FacebookIcon className="h-4 w-4" />
                            </a>
                            <a href="#" aria-label="Instagram" className="w-9 h-9 rounded-full bg-white/5 border border-white/10 flex items-center justify-center text-slate-300 hover:text-white hover:bg-white/15 transition-colors">
                                <InstagramIcon className="h-4 w-4" />
                            </a>
                            <a href="#" aria-label="YouTube" className="w-9 h-9 rounded-full bg-white/5 border border-white/10 flex items-center justify-center text-slate-300 hover:text-white hover:bg-white/15 transition-colors">
                                <YoutubeIcon className="h-4 w-4" />
                            </a>
                        </div>
                    </div>

                    {/* Company Navigation */}
                    <div>
                        <h3 className="text-xs font-bold uppercase tracking-wider text-white mb-4">Company</h3>
                        <ul className="space-y-2.5 text-xs">
                            <li><a href="/about" onClick={(e) => handleLink(e, onGoToAbout)} className="hover:text-white transition-colors">About Us</a></li>
                            <li><a href="/press" onClick={(e) => handleLink(e, onGoToPress)} className="hover:text-white transition-colors">Press & Media</a></li>
                            <li><a href="/careers" onClick={(e) => handleLink(e, onGoToCareers)} className="hover:text-white transition-colors">Careers & Hiring</a></li>
                            <li><a href="/contact" onClick={(e) => handleLink(e, onGoToContact)} className="hover:text-white transition-colors">Contact Support</a></li>
                        </ul>
                    </div>

                    {/* Rider Hub */}
                    <div>
                        <h3 className="text-xs font-bold uppercase tracking-wider text-white mb-4">For Riders</h3>
                        <ul className="space-y-2.5 text-xs">
                            <li><a href="/how-it-works" onClick={(e) => handleLink(e, onGoToHowItWorks)} className="hover:text-white transition-colors">How It Works</a></li>
                            <li><a href="/pricing" onClick={(e) => handleLink(e, onGoToTariff)} className="hover:text-white transition-colors">Tariff & Pricing</a></li>
                            <li><a href="/fleet" onClick={(e) => handleLink(e, onGoToFleet)} className="hover:text-white transition-colors">Vehicle Fleet</a></li>
                            <li><a href="/faq" onClick={(e) => handleLink(e, onGoToFAQ)} className="hover:text-white transition-colors">FAQs & Help Desk</a></li>
                            <li><a href="/cancellation-policy" onClick={(e) => handleLink(e, onGoToCancellationPolicy)} className="hover:text-white transition-colors">Cancellation Terms</a></li>
                        </ul>
                    </div>

                    {/* Legal & Staff Portals */}
                    <div>
                        <h3 className="text-xs font-bold uppercase tracking-wider text-white mb-4">Legal & Staff</h3>
                        <ul className="space-y-2.5 text-xs">
                            <li><a href="/terms-of-service" onClick={(e) => handleLink(e, onGoToTerms)} className="hover:text-white transition-colors">Terms of Service</a></li>
                            <li><a href="/privacy-policy" onClick={(e) => handleLink(e, onGoToPrivacyPolicy)} className="hover:text-white transition-colors">Privacy Policy</a></li>
                            {onGoToLogin && (
                                <li><a href="/admin-login" onClick={(e) => handleLink(e, onGoToLogin)} className="hover:text-white transition-colors">Admin Portal</a></li>
                            )}
                            {onGoToManagerLogin && (
                                <li><a href="/manager-login" onClick={(e) => handleLink(e, onGoToManagerLogin)} className="hover:text-white transition-colors">Manager Portal</a></li>
                            )}
                        </ul>
                    </div>
                </div>

                {/* Bottom Bar */}
                <div className="pt-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-400">
                    <p>
                        Support: <a href={`mailto:${contactEmail}`} className="text-slate-300 hover:text-white underline">{contactEmail}</a> | <a href={`tel:${contactPhone}`} className="text-slate-300 hover:text-white">{contactPhone}</a>
                    </p>
                    <p>© {new Date().getFullYear()} Sebchris Mobility Pvt. Ltd. All rights reserved.</p>
                </div>
            </div>
        </footer>
    );
};

export default React.memo(Footer);